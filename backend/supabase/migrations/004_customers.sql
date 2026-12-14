-- Migration 004: Additive Customer Management Tables
-- Stores persisted customer profile overrides (email, addresses, block status)
-- and configurable categorization rules without modifying existing tables.

BEGIN;

CREATE TABLE IF NOT EXISTS customers (
  id VARCHAR(120) PRIMARY KEY,
  phone_key VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  phone VARCHAR(40) NOT NULL,
  email VARCHAR(160) NOT NULL DEFAULT '',
  addresses JSONB NOT NULL DEFAULT '[]'::jsonb,
  account_status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (
    account_status IN ('active', 'blocked')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customers_phone_key ON customers (phone_key);
CREATE INDEX IF NOT EXISTS idx_customers_status ON customers (account_status);

CREATE TABLE IF NOT EXISTS customer_category_rules (
  id VARCHAR(60) PRIMARY KEY DEFAULT 'default',
  regular_min_orders INTEGER NOT NULL DEFAULT 2 CHECK (regular_min_orders >= 1),
  vip_min_orders INTEGER NOT NULL DEFAULT 5 CHECK (vip_min_orders >= 1),
  vip_min_spent NUMERIC(10, 2) NOT NULL DEFAULT 2000 CHECK (vip_min_spent >= 0),
  inactive_days INTEGER NOT NULL DEFAULT 30 CHECK (inactive_days >= 1),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO customer_category_rules (
  id,
  regular_min_orders,
  vip_min_orders,
  vip_min_spent,
  inactive_days
) VALUES (
  'default',
  2,
  5,
  2000,
  30
) ON CONFLICT (id) DO NOTHING;

ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_category_rules ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON TABLE customers, customer_category_rules TO service_role;

COMMIT;
