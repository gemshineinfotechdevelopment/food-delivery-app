-- SpiceCraft Kitchen PostgreSQL Schema
-- Veg and Non-Veg are managed at the product level via products.food_type.
-- Categories remain independent of dietary type (no duplicate Veg/Non-Veg categories).

CREATE TABLE IF NOT EXISTS categories (
  id VARCHAR(120) PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  subtitle TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
  id VARCHAR(120) PRIMARY KEY,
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

CREATE TABLE IF NOT EXISTS meal_times (
  id VARCHAR(120) PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  start_time VARCHAR(5) NOT NULL DEFAULT '08:00',
  end_time VARCHAR(5) NOT NULL DEFAULT '11:30',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS category_meal_times (
  category_id VARCHAR(120) NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  meal_time_id VARCHAR(120) NOT NULL REFERENCES meal_times(id) ON DELETE CASCADE,
  PRIMARY KEY (category_id, meal_time_id)
);

CREATE TABLE IF NOT EXISTS product_meal_times (
  product_id VARCHAR(120) NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  meal_time_id VARCHAR(120) NOT NULL REFERENCES meal_times(id) ON DELETE CASCADE,
  PRIMARY KEY (product_id, meal_time_id)
);
