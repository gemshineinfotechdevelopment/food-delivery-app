-- Migration 001: Move Veg / Non-Veg management to the product level
-- Safely updates an existing PostgreSQL products table with food_type ('veg' | 'non-veg')
-- while preserving the existing category_id foreign key relationship.

BEGIN;

-- 1. Add food_type column if it does not exist yet
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS food_type VARCHAR(10);

-- 2. Safely backfill any existing rows that have NULL or invalid food_type
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_name = 'products'
      AND column_name = 'is_veg'
  ) THEN
    EXECUTE $sql$
      UPDATE products
      SET food_type = CASE
        WHEN food_type IN ('veg', 'non-veg') THEN food_type
        WHEN is_veg IS FALSE THEN 'non-veg'
        ELSE 'veg'
      END
      WHERE food_type IS NULL OR food_type NOT IN ('veg', 'non-veg')
    $sql$;
  ELSE
    UPDATE products
    SET food_type = 'veg'
    WHERE food_type IS NULL OR food_type NOT IN ('veg', 'non-veg');
  END IF;
END $$;

-- 3. Enforce NOT NULL, default, and allowed values ('veg', 'non-veg')
ALTER TABLE products
  ALTER COLUMN food_type SET DEFAULT 'veg',
  ALTER COLUMN food_type SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'products_food_type_check'
  ) THEN
    ALTER TABLE products
      ADD CONSTRAINT products_food_type_check
      CHECK (food_type IN ('veg', 'non-veg'));
  END IF;
END $$;

-- 4. Index combined (category_id, food_type) queries for fast filtering
CREATE INDEX IF NOT EXISTS idx_products_category_food_type
  ON products (category_id, food_type);

COMMIT;
