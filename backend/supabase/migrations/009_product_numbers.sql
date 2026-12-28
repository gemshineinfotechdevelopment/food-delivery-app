-- Migration 009: Persist categoryNumber * 10 + seq product numbers (101..109, 110, 111...)
BEGIN;

ALTER TABLE products
  ADD COLUMN IF NOT EXISTS product_number VARCHAR(40);

CREATE INDEX IF NOT EXISTS idx_products_product_number
  ON products (product_number);

WITH ranked AS (
  SELECT
    p.id,
    c.category_number,
    ROW_NUMBER() OVER (
      PARTITION BY p.category_id
      ORDER BY p.created_at ASC, p.id ASC
    ) AS seq
  FROM products p
  JOIN categories c ON c.id = p.category_id
  WHERE c.category_number IS NOT NULL
)
UPDATE products p
SET product_number = ((ranked.category_number * 10) + ranked.seq)::text
FROM ranked
WHERE p.id = ranked.id;

NOTIFY pgrst, 'reload schema';

COMMIT;
