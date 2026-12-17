-- Migration 005: Server-side OTP Verification, Attempt Limit & Lockout Table
-- Stores hashed OTPs (never plain text), creation/expiry/resend timestamps,
-- attempt counts, resend rate limits, and lockout timestamps enforced using server time.

BEGIN;

CREATE TABLE IF NOT EXISTS otp_verifications (
  phone_key VARCHAR(40) PRIMARY KEY,
  otp_hash VARCHAR(256) NOT NULL DEFAULT '',
  otp_created_at TIMESTAMPTZ,
  otp_expires_at TIMESTAMPTZ,
  attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  locked_until TIMESTAMPTZ,
  last_sent_at TIMESTAMPTZ,
  last_resend_at TIMESTAMPTZ,
  resend_count INTEGER NOT NULL DEFAULT 0 CHECK (resend_count >= 0),
  resend_window_start TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_otp_verifications_locked_until
  ON otp_verifications (locked_until);

ALTER TABLE otp_verifications ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON TABLE otp_verifications TO service_role;

COMMIT;
