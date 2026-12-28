-- SpiceCraft Kitchen Supabase PostgreSQL Schema
-- Run this script in Supabase Dashboard -> SQL Editor.

CREATE TABLE IF NOT EXISTS categories (
  id VARCHAR(120) PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  category_number INTEGER UNIQUE,
  subtitle TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS meal_times (
  id VARCHAR(120) PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  start_time VARCHAR(5) NOT NULL DEFAULT '07:00',
  end_time VARCHAR(5) NOT NULL DEFAULT '11:00',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  manual_override VARCHAR(20) NOT NULL DEFAULT 'auto' CHECK (
    manual_override IN ('auto', 'enabled', 'disabled')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS meal_timings (
  id VARCHAR(120) PRIMARY KEY,
  meal_name VARCHAR(120) NOT NULL UNIQUE,
  start_time VARCHAR(5) NOT NULL DEFAULT '07:00',
  end_time VARCHAR(5) NOT NULL DEFAULT '11:00',
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  manual_override VARCHAR(20) NOT NULL DEFAULT 'auto' CHECK (
    manual_override IN ('auto', 'enabled', 'disabled')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS category_meal_times (
  category_id VARCHAR(120) NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  meal_time_id VARCHAR(120) NOT NULL REFERENCES meal_times(id) ON DELETE CASCADE,
  PRIMARY KEY (category_id, meal_time_id)
);

CREATE TABLE IF NOT EXISTS products (
  id VARCHAR(120) PRIMARY KEY,
  product_number VARCHAR(40),
  name VARCHAR(180) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price NUMERIC(10, 2) NOT NULL CHECK (price > 0),
  original_price NUMERIC(10, 2),
  rating NUMERIC(3, 2) NOT NULL DEFAULT 4.8,
  category_id VARCHAR(120) NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  food_type VARCHAR(10) NOT NULL DEFAULT 'veg' CHECK (food_type IN ('veg', 'non-veg')),
  image_url TEXT NOT NULL DEFAULT '',
  prep_time VARCHAR(40) NOT NULL DEFAULT '20 mins',
  badge VARCHAR(60),
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  is_popular BOOLEAN NOT NULL DEFAULT FALSE,
  is_best_seller BOOLEAN NOT NULL DEFAULT FALSE,
  is_recommended BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_category_food_type
  ON products (category_id, food_type);

CREATE TABLE IF NOT EXISTS product_meal_times (
  product_id VARCHAR(120) NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  meal_time_id VARCHAR(120) NOT NULL REFERENCES meal_times(id) ON DELETE CASCADE,
  PRIMARY KEY (product_id, meal_time_id)
);

CREATE TABLE IF NOT EXISTS orders (
  id VARCHAR(120) PRIMARY KEY,
  customer_name VARCHAR(160) NOT NULL,
  customer_phone VARCHAR(40) NOT NULL,
  items_summary TEXT NOT NULL,
  total_amount NUMERIC(10, 2) NOT NULL CHECK (total_amount >= 0),
  status VARCHAR(30) NOT NULL DEFAULT 'placed' CHECK (
    status IN ('placed', 'confirmed', 'preparing', 'outForDelivery', 'delivered')
  ),
  payment_method VARCHAR(80) NOT NULL DEFAULT 'Cash on Delivery',
  order_date VARCHAR(80) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS restaurant_settings (
  id VARCHAR(60) PRIMARY KEY DEFAULT 'default',
  restaurant_name VARCHAR(180) NOT NULL DEFAULT 'SpiceCraft Kitchen',
  tagline VARCHAR(240) NOT NULL DEFAULT 'Artisanal Flavors • Delivered Fresh',
  support_phone VARCHAR(40) NOT NULL DEFAULT '+91 80 4123 9876',
  support_email VARCHAR(160) NOT NULL DEFAULT 'care@spicecraftkitchen.in',
  about TEXT NOT NULL DEFAULT '',
  delivery_time VARCHAR(60) NOT NULL DEFAULT '25-30 mins',
  free_delivery_min_order NUMERIC(10, 2) NOT NULL DEFAULT 299,
  delivery_fee NUMERIC(10, 2) NOT NULL DEFAULT 30,
  tax_percent NUMERIC(5, 2) NOT NULL DEFAULT 5,
  accepting_orders BOOLEAN NOT NULL DEFAULT TRUE,
  auto_confirm_orders BOOLEAN NOT NULL DEFAULT FALSE,
  show_unavailable_items BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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

-- Enable Row Level Security (Next.js server uses service_role key; anon gets public menu read access)
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE meal_times ENABLE ROW LEVEL SECURITY;
ALTER TABLE meal_timings ENABLE ROW LEVEL SECURITY;
ALTER TABLE category_meal_times ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_meal_times ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE restaurant_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_category_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupons ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Public read categories' AND tablename = 'categories') THEN
    CREATE POLICY "Public read categories" ON categories FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Public read meal_times' AND tablename = 'meal_times') THEN
    CREATE POLICY "Public read meal_times" ON meal_times FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Public read meal_timings' AND tablename = 'meal_timings') THEN
    CREATE POLICY "Public read meal_timings" ON meal_timings FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Public read category_meal_times' AND tablename = 'category_meal_times') THEN
    CREATE POLICY "Public read category_meal_times" ON category_meal_times FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Public read products' AND tablename = 'products') THEN
    CREATE POLICY "Public read products" ON products FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Public read product_meal_times' AND tablename = 'product_meal_times') THEN
    CREATE POLICY "Public read product_meal_times" ON product_meal_times FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Public read restaurant_settings' AND tablename = 'restaurant_settings') THEN
    CREATE POLICY "Public read restaurant_settings" ON restaurant_settings FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Public read coupons' AND tablename = 'coupons') THEN
    CREATE POLICY "Public read coupons" ON coupons FOR SELECT USING (true);
  END IF;
END $$;

-- Grant table permissions to Supabase API roles
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT SELECT ON TABLE
  categories,
  meal_times,
  meal_timings,
  category_meal_times,
  products,
  product_meal_times,
  restaurant_settings,
  coupons
TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
