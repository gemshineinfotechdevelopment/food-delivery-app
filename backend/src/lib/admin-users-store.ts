import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { authenticateCredentials, type PanelRole } from "./admin-auth";
import { getSupabaseServerClient } from "./supabase";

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

const DATA_DIR = path.join(process.cwd(), ".data");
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

export async function authenticatePanelUser(
  email: string,
  password: string,
): Promise<
  { ok: true; role: PanelRole; email: string } | { ok: false; error: string }
> {
  const normalizedEmail = email.trim().toLowerCase();

  // 1. Try Supabase admin_users table when configured
  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("admin_users")
      .select("id, email, password_hash, role, is_active")
      .ilike("email", normalizedEmail)
      .maybeSingle();

    if (!error && data) {
      if (data.is_active === false) {
        return { ok: false, error: "This account is currently disabled." };
      }
      const role = data.role === "super-admin" ? "super-admin" : "admin";
      if (
        typeof data.password_hash === "string" &&
        verifyPasswordHash(password, data.password_hash)
      ) {
        return { ok: true, role, email: String(data.email) };
      }
      return { ok: false, error: "Invalid email or password." };
    }
  }

  // 2. Try seeded local admin-users.json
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

  // 3. Fallback to env credentials (.env.local / defaults)
  return authenticateCredentials(email, password);
}
