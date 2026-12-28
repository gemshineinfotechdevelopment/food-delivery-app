-- Migration 007: Dynamic Coupons Table for Settings Page & Checkout Discounts
BEGIN;

CREATE TABLE IF NOT EXISTS coupons (
  id VARCHAR(120) PRIMARY KEY,
  code VARCHAR(40) NOT NULL UNIQUE,
  title VARCHAR(160) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  discount_type VARCHAR(20) NOT NULL DEFAULT 'percentage' CHECK (
    discount_type IN ('percentage', 'flat')
  ),
  discount_percent NUMERIC(5, 2) NOT NULL DEFAULT 10 CHECK (
    discount_percent > 0 AND discount_percent <= 100
  ),
  max_discount NUMERIC(10, 2) NOT NULL DEFAULT 100 CHECK (max_discount > 0),
  min_order NUMERIC(10, 2) NOT NULL DEFAULT 200 CHECK (min_order >= 0),
  badge_text VARCHAR(40) NOT NULL DEFAULT 'OFFER',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_coupons_code ON coupons (code);
CREATE INDEX IF NOT EXISTS idx_coupons_active ON coupons (is_active);

INSERT INTO coupons (
  id, code, title, description, discount_type, discount_percent, max_discount, min_order, badge_text, is_active
) VALUES
  ('coupon_save20', 'SAVE20', '20% OFF Above ₹200', 'Spend more than ₹200 and get 20% off (up to ₹100)', 'percentage', 20, 100, 200, 'SAVE BIG', TRUE),
  ('coupon_first20', 'FIRST20', '20% OFF First Order', 'Get up to ₹120 off on orders above ₹249', 'percentage', 20, 120, 249, 'WELCOME', TRUE),
  ('coupon_feast150', 'FEAST150', 'Flat ₹150 OFF', 'Valid on orders above ₹599 from SpiceCraft', 'flat', 100, 150, 599, 'MEGA DEAL', TRUE),
  ('coupon_sweet15', 'SWEET15', '15% OFF Combos', 'Save up to ₹90 on snacks, beverages & desserts', 'percentage', 15, 90, 199, 'COMBO', TRUE)
ON CONFLICT (code) DO NOTHING;

ALTER TABLE coupons ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE policyname = 'Public read coupons' AND tablename = 'coupons'
  ) THEN
    CREATE POLICY "Public read coupons" ON coupons FOR SELECT USING (true);
  END IF;
END $$;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT ON TABLE coupons TO anon, authenticated;
GRANT ALL ON TABLE coupons TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
