import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import type { SupabaseClient, User } from "@supabase/supabase-js";

import {
  authenticateCredentials,
  isProductionEnv,
  type PanelRole,
} from "./admin-auth";
import { createSupabaseAuthClient, getSupabaseServerClient } from "./supabase";

export interface PanelUserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: PanelRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "spicecraft-data")
  : path.join(process.cwd(), ".data");
const ADMIN_USERS_FILE = path.join(DATA_DIR, "admin-users.json");

const PBKDF2_ITERATIONS = 100_000;
const PBKDF2_KEY_LEN = 32;

export function hashPassword(password: string, fixedSalt?: string): string {
  const salt = fixedSalt ?? crypto.randomBytes(16).toString("hex");
  const derived = crypto
    .pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, PBKDF2_KEY_LEN, "sha256")
    .toString("hex");
  return `pbkdf2$${PBKDF2_ITERATIONS}$${salt}$${derived}`;
}

export function verifyPasswordHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2") {
    return false;
  }
  const iterations = Number(parts[1]);
  const salt = parts[2];
  const expectedHex = parts[3];
  if (!Number.isFinite(iterations) || iterations < 1000 || !salt || !expectedHex) {
    return false;
  }

  try {
    const derived = crypto.pbkdf2Sync(
      password,
      salt,
      iterations,
      expectedHex.length / 2,
      "sha256",
    );
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function buildDefaultPanelUsers(): PanelUserRecord[] {
  const now = "2026-12-01T10:00:00.000Z";
  const superAdminEmail =
    process.env.SUPER_ADMIN_EMAIL?.trim() || "superadmin@spicecraft.in";
  const superAdminPassword =
    process.env.SUPER_ADMIN_PASSWORD?.trim() || "SuperAdmin@123";
  const adminEmail = process.env.ADMIN_EMAIL?.trim() || "admin@spicecraft.in";
  const adminPassword = process.env.ADMIN_PASSWORD?.trim() || "Admin@123";

  return [
    {
      id: "u_super_admin",
      name: "SpiceCraft Super Admin",
      email: superAdminEmail,
      passwordHash: hashPassword(superAdminPassword, "sc_super_2026_salt"),
      role: "super-admin",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "u_admin",
      name: "SpiceCraft Kitchen Admin",
      email: adminEmail,
      passwordHash: hashPassword(adminPassword, "sc_admin_2026_salt"),
      role: "admin",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function readLocalPanelUsers(): PanelUserRecord[] {
  try {
    if (!fs.existsSync(ADMIN_USERS_FILE)) {
      return [];
    }
    const raw = fs.readFileSync(ADMIN_USERS_FILE, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as PanelUserRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalPanelUsers(users: PanelUserRecord[]): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(ADMIN_USERS_FILE, JSON.stringify(users, null, 2));
  } catch {
    // Keep runtime functional even on read-only filesystems
  }
}

export function ensureLocalAdminUsersSeeded(): PanelUserRecord[] {
  const existing = readLocalPanelUsers();
  const defaults = buildDefaultPanelUsers();

  if (existing.length === 0) {
    writeLocalPanelUsers(defaults);
    return defaults;
  }

  let changed = false;
  const merged = [...existing];
  for (const def of defaults) {
    const hasMatch = merged.some(
      (u) =>
        u.id === def.id || u.email.toLowerCase() === def.email.toLowerCase(),
    );
    if (!hasMatch) {
      merged.push(def);
      changed = true;
    }
  }

  if (changed) {
    writeLocalPanelUsers(merged);
  }
  return merged;
}

export async function seedSupabaseAdminUsers(): Promise<{
  attempted: boolean;
  seeded: boolean;
  error?: string;
}> {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return { attempted: false, seeded: false };
  }

  const defaults = buildDefaultPanelUsers();
  const res = await supabase.from("admin_users").upsert(
    defaults.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email.toLowerCase(),
      password_hash: u.passwordHash,
      role: u.role,
      is_active: u.isActive,
      created_at: u.createdAt,
      updated_at: u.updatedAt,
    })),
    { onConflict: "id", ignoreDuplicates: true },
  );

  if (res.error) {
    return {
      attempted: true,
      seeded: false,
      error: res.error.message,
    };
  }

  return { attempted: true, seeded: true };
}

function parsePanelRole(value: unknown): PanelRole | null {
  if (value === "super-admin" || value === "admin") {
    return value;
  }
  return null;
}

/**
 * Authorizes a Supabase Auth user strictly from server-controlled app_metadata
 * or the admin_users table (never user_metadata).
 */
async function resolveAuthorizedPanelRole(
  supabase: SupabaseClient,
  user: User,
): Promise<
  { ok: true; role: PanelRole; email: string } | { ok: false; error: string }
> {
  const email = (user.email ?? "").trim().toLowerCase();
  if (!email) {
    return { ok: false, error: "Authenticated account has no email address." };
  }

  // Never trust user_metadata; read role only from app_metadata or admin_users DB table.
  const appMetaRole = parsePanelRole(user.app_metadata?.role);

  const { data: dbUser, error: dbError } = await supabase
    .from("admin_users")
    .select("role, is_active")
    .ilike("email", email)
    .maybeSingle();

  if (!dbError && dbUser) {
    if (dbUser.is_active === false) {
      return { ok: false, error: "This account is currently disabled." };
    }
    const resolvedRole = appMetaRole ?? parsePanelRole(dbUser.role);
    if (!resolvedRole) {
      return {
        ok: false,
        error: "Your account does not have an Admin or Super Admin role assigned.",
      };
    }
    return { ok: true, role: resolvedRole, email };
  }

  if (appMetaRole) {
    return { ok: true, role: appMetaRole, email };
  }

  return {
    ok: false,
    error:
      "Access denied. Ask a Super Admin to assign an admin role in Supabase app_metadata or admin_users.",
  };
}

export async function authenticatePanelUser(
  email: string,
  password: string,
): Promise<
  { ok: true; role: PanelRole; email: string } | { ok: false; error: string }
> {
  const normalizedEmail = email.trim().toLowerCase();
  const supabaseAdmin = getSupabaseServerClient();
  const supabaseAuth = createSupabaseAuthClient();

  // 1. Primary production path: Supabase Auth (auth.users)
  if (supabaseAdmin && supabaseAuth) {
    const { data, error } = await supabaseAuth.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });

    if (!error && data.user) {
      return resolveAuthorizedPanelRole(supabaseAdmin, data.user);
    }

    // In production, do NOT fall back to local JSON or hardcoded .env passwords.
    if (isProductionEnv()) {
      return { ok: false, error: "Invalid email or password." };
    }

    // In non-production only: check admin_users table if not yet migrated to auth.users
    const { data: tableUser, error: tableErr } = await supabaseAdmin
      .from("admin_users")
      .select("email, password_hash, role, is_active")
      .ilike("email", normalizedEmail)
      .maybeSingle();

    if (!tableErr && tableUser) {
      if (tableUser.is_active === false) {
        return { ok: false, error: "This account is currently disabled." };
      }
      if (
        typeof tableUser.password_hash === "string" &&
        verifyPasswordHash(password, tableUser.password_hash)
      ) {
        const role =
          tableUser.role === "super-admin" ? "super-admin" : "admin";
        return { ok: true, role, email: String(tableUser.email) };
      }
    }

    return { ok: false, error: "Invalid email or password." };
  }

  if (isProductionEnv()) {
    return {
      ok: false,
      error: "Supabase Auth must be configured in production.",
    };
  }

  // 2. Local development fallback when Supabase is not configured
  const localUsers = ensureLocalAdminUsersSeeded();
  const localMatch = localUsers.find(
    (u) => u.email.trim().toLowerCase() === normalizedEmail,
  );
  if (localMatch) {
    if (!localMatch.isActive) {
      return { ok: false, error: "This account is currently disabled." };
    }
    if (verifyPasswordHash(password, localMatch.passwordHash)) {
      return {
        ok: true,
        role: localMatch.role,
        email: localMatch.email,
      };
    }
  }

  // 3. Local dev env fallback
  return authenticateCredentials(email, password);
}

export async function completeSupabaseInviteOrRecovery(input: {
  accessToken?: string;
  tokenHash?: string;
  type?: string;
  password: string;
}): Promise<
  { ok: true; role: PanelRole; email: string } | { ok: false; error: string }
> {
  const supabaseAdmin = getSupabaseServerClient();
  const supabaseAuth = createSupabaseAuthClient();
  if (!supabaseAdmin || !supabaseAuth) {
    return { ok: false, error: "Supabase Auth is not configured." };
  }

  if (input.password.length < 8) {
    return {
      ok: false,
      error: "Password must be at least 8 characters long.",
    };
  }

  let verifiedUser: User | null = null;
  if (input.accessToken) {
    const { data, error } = await supabaseAdmin.auth.getUser(
      input.accessToken,
    );
    if (error || !data.user) {
      return {
        ok: false,
        error: "Invite or recovery link is invalid or expired.",
      };
    }
    verifiedUser = data.user;
  } else if (input.tokenHash) {
    const otpType =
      input.type === "recovery" || input.type === "magiclink"
        ? input.type
        : "invite";
    const { data, error } = await supabaseAuth.auth.verifyOtp({
      token_hash: input.tokenHash,
      type: otpType,
    });
    if (error || !data.user) {
      return {
        ok: false,
        error: "Invite or recovery token is invalid or expired.",
      };
    }
    verifiedUser = data.user;
  } else {
    return {
      ok: false,
      error: "Missing Supabase invite or recovery token.",
    };
  }

  const roleCheck = await resolveAuthorizedPanelRole(
    supabaseAdmin,
    verifiedUser,
  );
  if (!roleCheck.ok) {
    return roleCheck;
  }

  const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
    verifiedUser.id,
    {
      password: input.password,
      email_confirm: true,
    },
  );
  if (updateError) {
    return {
      ok: false,
      error: updateError.message || "Unable to set account password.",
    };
  }

  return roleCheck;
}
