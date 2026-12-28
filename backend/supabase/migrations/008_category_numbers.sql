-- Migration 008: Unique Category Number / ID Column
BEGIN;

ALTER TABLE categories
  ADD COLUMN IF NOT EXISTS category_number INTEGER;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'categories_category_number_unique'
  ) THEN
    ALTER TABLE categories
      ADD CONSTRAINT categories_category_number_unique UNIQUE (category_number);
  END IF;
END $$;

UPDATE categories SET category_number = 10 WHERE LOWER(name) = 'rice' AND category_number IS NULL;
UPDATE categories SET category_number = 20 WHERE LOWER(name) = 'biryani' AND category_number IS NULL;
UPDATE categories SET category_number = 30 WHERE LOWER(name) = 'snacks' AND category_number IS NULL;
UPDATE categories SET category_number = 40 WHERE LOWER(name) = 'chicken' AND category_number IS NULL;
UPDATE categories SET category_number = 50 WHERE LOWER(name) = 'mutton' AND category_number IS NULL;
UPDATE categories SET category_number = 60 WHERE LOWER(name) = 'fish' AND category_number IS NULL;
UPDATE categories SET category_number = 70 WHERE LOWER(name) = 'idly' AND category_number IS NULL;
UPDATE categories SET category_number = 80 WHERE LOWER(name) = 'dosa' AND category_number IS NULL;
UPDATE categories SET category_number = 90 WHERE LOWER(name) = 'desserts' AND category_number IS NULL;
UPDATE categories SET category_number = 100 WHERE LOWER(name) = 'beverages' AND category_number IS NULL;

NOTIFY pgrst, 'reload schema';

COMMIT;
