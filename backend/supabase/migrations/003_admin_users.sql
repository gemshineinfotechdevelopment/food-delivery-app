-- Migration 003: Seed Admin & Super Admin Panel Users
-- Creates admin_users table (RLS protected: service_role only) and seeds default accounts.

BEGIN;

CREATE TABLE IF NOT EXISTS admin_users (
  id VARCHAR(120) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('super-admin', 'admin')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_users_email_role
  ON admin_users (email, role);

ALTER TABLE admin_users ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON TABLE admin_users TO service_role;

INSERT INTO admin_users (id, name, email, password_hash, role, is_active) VALUES
  (
    'u_super_admin',
    'SpiceCraft Super Admin',
    'superadmin@spicecraft.in',
    'pbkdf2$100000$sc_super_2026_salt$7947a640df289ddc7782ec0b8b9957b22aadb8b4b10367d02d4a5a8d8c0edbb8',
    'super-admin',
    TRUE
  ),
  (
    'u_admin',
    'SpiceCraft Kitchen Admin',
    'admin@spicecraft.in',
    'pbkdf2$100000$sc_admin_2026_salt$62bb6322ea018b0f0f77e9955ad9817ecb8ef50ea506e65f5b533ed3a7882d57',
    'admin',
    TRUE
  )
ON CONFLICT (id) DO NOTHING;

COMMIT;
