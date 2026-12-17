-- Migration 006: Ensure otp_created_at and last_resend_at exist on otp_verifications
-- for deployments that already applied Migration 005.

BEGIN;

ALTER TABLE IF EXISTS otp_verifications
  ADD COLUMN IF NOT EXISTS otp_created_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_resend_at TIMESTAMPTZ;

COMMIT;
