import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const ROOT = process.cwd();
const ENV_PATH = path.join(ROOT, ".env");
const ENV_LOCAL_PATH = path.join(ROOT, ".env.local");
const DATA_DIR = path.join(ROOT, ".data");
const ADMIN_USERS_FILE = path.join(DATA_DIR, "admin-users.json");

function loadEnvFile(filePath, override = false) {
  if (!fs.existsSync(filePath)) return "";
  const raw = fs.readFileSync(filePath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let val = trimmed.slice(eqIndex + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (override || !(key in process.env)) {
      process.env[key] = val;
    }
  }
  return raw;
}

function ensureAuthEnvKeys(targetPath, existingRaw) {
  const defaults = [
    ["SUPER_ADMIN_EMAIL", "superadmin@spicecraft.in"],
    ["SUPER_ADMIN_PASSWORD", "SuperAdmin@123"],
    ["ADMIN_EMAIL", "admin@spicecraft.in"],
    ["ADMIN_PASSWORD", "Admin@123"],
    ["ADMIN_AUTH_SECRET", "spicecraft-kitchen-local-dev-secret-2026"],
  ];

  const existingKeys = new Set();
  for (const line of existingRaw.split(/\r?\n/)) {
    const match = line.trim().match(/^([A-Z0-9_]+)=/);
    if (match) existingKeys.add(match[1]);
  }

  const missing = defaults.filter(([k]) => !existingKeys.has(k));
  if (missing.length === 0) return false;

  const prefix =
    existingRaw.length > 0 && !existingRaw.endsWith("\n") ? "\n" : "";
  const block = [
    "",
    "# Panel Authentication (Super Admin & Admin)",
    ...missing.map(([k, v]) => `${k}=${v}`),
    "",
  ].join("\n");

  fs.writeFileSync(targetPath, existingRaw + prefix + block);
  for (const [k, v] of missing) {
    process.env[k] = v;
  }
  return true;
}

function hashPassword(password, salt) {
  const derived = crypto
    .pbkdf2Sync(password, salt, 100_000, 32, "sha256")
    .toString("hex");
  return `pbkdf2$100000$${salt}$${derived}`;
}

async function main() {
  const rawEnv = loadEnvFile(ENV_PATH, false);
  const rawLocalEnv = loadEnvFile(ENV_LOCAL_PATH, true);
  const targetEnvPath = fs.existsSync(ENV_PATH) ? ENV_PATH : ENV_LOCAL_PATH;
  const targetRaw = fs.existsSync(ENV_PATH) ? rawEnv : rawLocalEnv;
  const isProd =
    process.env.NODE_ENV === "production" ||
    process.env.APP_ENV?.trim().toLowerCase() === "production";
  const envUpdated = !isProd && ensureAuthEnvKeys(targetEnvPath, targetRaw);

  const now = new Date().toISOString();
  const seededUsers = [
    {
      id: "u_super_admin",
      name: "SpiceCraft Super Admin",
      email: (
        process.env.SUPER_ADMIN_EMAIL?.trim() || "superadmin@spicecraft.in"
      ).toLowerCase(),
      passwordHash: hashPassword(
        process.env.SUPER_ADMIN_PASSWORD?.trim() || "SuperAdmin@123",
        "sc_super_2026_salt",
      ),
      role: "super-admin",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "u_admin",
      name: "SpiceCraft Kitchen Admin",
      email: (
        process.env.ADMIN_EMAIL?.trim() || "admin@spicecraft.in"
      ).toLowerCase(),
      passwordHash: hashPassword(
        process.env.ADMIN_PASSWORD?.trim() || "Admin@123",
        "sc_admin_2026_salt",
      ),
      role: "admin",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
  ];

  // 1. Seed local JSON store (.data/admin-users.json)
  fs.mkdirSync(DATA_DIR, { recursive: true });
  let existingLocal = [];
  if (fs.existsSync(ADMIN_USERS_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(ADMIN_USERS_FILE, "utf8"));
      if (Array.isArray(parsed)) existingLocal = parsed;
    } catch {
      existingLocal = [];
    }
  }

  const byId = new Map(existingLocal.map((u) => [u.id, u]));
  for (const user of seededUsers) {
    byId.set(user.id, user);
  }
  fs.writeFileSync(
    ADMIN_USERS_FILE,
    JSON.stringify(Array.from(byId.values()), null, 2),
  );

  console.log("Local admin-users store seeded:", ADMIN_USERS_FILE);
  if (envUpdated) {
    console.log(`Updated ${path.basename(targetEnvPath)} with Super Admin & Admin credentials.`);
  }

  // 2. Seed Supabase admin_users table if configured
  const url = (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ""
  ).trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();

  if (
    /^https?:\/\//i.test(url) &&
    key.length > 0 &&
    !url.includes("<your-") &&
    !key.includes("<your-")
  ) {
    const supabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { error } = await supabase.from("admin_users").upsert(
      seededUsers.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        password_hash: u.passwordHash,
        role: u.role,
        is_active: u.isActive,
        created_at: u.createdAt,
        updated_at: u.updatedAt,
      })),
      { onConflict: "id" },
    );

    if (error) {
      console.warn(
        "Supabase admin_users seed skipped/failed:",
        error.message,
        "\nRun backend/supabase/migrations/003_admin_users.sql in Supabase SQL Editor, then re-run `npm run seed`.",
      );
    } else {
      console.log("Supabase admin_users table seeded successfully.");
    }

    // 3. Provision accounts in Supabase Auth (auth.users) with app_metadata.role
    const { data: listData, error: listErr } = await supabase.auth.admin.listUsers({
      page: 1,
      perPage: 200,
    });
    if (listErr) {
      console.warn("Supabase Auth listUsers failed:", listErr.message);
    } else {
      const existingByEmail = new Map(
        (listData?.users ?? [])
          .filter((u) => u.email)
          .map((u) => [u.email.trim().toLowerCase(), u]),
      );

      for (const account of [
        {
          email: seededUsers[0].email,
          password:
            process.env.SUPER_ADMIN_PASSWORD?.trim() || "SuperAdmin@123",
          name: seededUsers[0].name,
          role: "super-admin",
        },
        {
          email: seededUsers[1].email,
          password: process.env.ADMIN_PASSWORD?.trim() || "Admin@123",
          name: seededUsers[1].name,
          role: "admin",
        },
      ]) {
        const existing = existingByEmail.get(account.email);
        if (existing) {
          const { error: updErr } = await supabase.auth.admin.updateUserById(
            existing.id,
            {
              password: account.password,
              email_confirm: true,
              app_metadata: {
                ...(existing.app_metadata ?? {}),
                role: account.role,
              },
              user_metadata: {
                ...(existing.user_metadata ?? {}),
                name: account.name,
              },
            },
          );
          if (updErr) {
            console.warn(
              `Supabase Auth update failed for ${account.email}:`,
              updErr.message,
            );
          }
        } else {
          const { error: createErr } = await supabase.auth.admin.createUser({
            email: account.email,
            password: account.password,
            email_confirm: true,
            app_metadata: { role: account.role },
            user_metadata: { name: account.name },
          });
          if (createErr) {
            console.warn(
              `Supabase Auth createUser failed for ${account.email}:`,
              createErr.message,
            );
          }
        }
      }
      console.log("Supabase Auth users provisioned (super-admin & admin).");
    }
  } else {
    console.log(
      "Supabase env keys not set; local store seeded. Run backend/supabase/migrations/003_admin_users.sql (or seed.sql) when connecting Supabase.",
    );
  }

  console.log("\nSeeded accounts:");
  console.log(
    `  - Super Admin: ${seededUsers[0].email} (route: /)`,
  );
  console.log(
    `  - Admin:       ${seededUsers[1].email} (route: /admin)`,
  );
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
