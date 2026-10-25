-- Sample products for trying the app locally:
--   npx wrangler d1 execute sili-sili-db --local --file scripts/sample-data.sql
-- Don't run this against the live database unless you want these sample items.
INSERT INTO categories (id, name, sort_order) VALUES
  ('cat-bags', 'Shopping bags', 1),
  ('cat-garbage', 'Garbage bags', 2),
  ('cat-wrap', 'Wraps and rolls', 3),
  ('cat-food', 'Food packaging', 4);

INSERT INTO products (id, name, category_id, unit, retail_price, wholesale_price, wholesale_min_qty, cost_price, stock, low_stock_level) VALUES
  ('p01', 'Shopping bag 10 × 14 (100 pcs)', 'cat-bags', 'packet', 32000, 28000, 10, 24000, 120, 20),
  ('p02', 'Shopping bag 12 × 18 (100 pcs)', 'cat-bags', 'packet', 45000, 39500, 10, 34000, 85, 20),
  ('p03', 'Shopping bag 15 × 20 (50 pcs)', 'cat-bags', 'packet', 38000, 33000, 10, 28500, 12, 15),
  ('p04', 'Printed handle bag, medium', 'cat-bags', 'bundle', 120000, 105000, 5, 90000, 0, 5),
  ('p05', 'Garbage bag large black (10 pcs)', 'cat-garbage', 'packet', 25000, 21000, 12, 17500, 60, 10),
  ('p06', 'Garbage bag extra large (10 pcs)', 'cat-garbage', 'packet', 35000, 30000, 12, 25000, 8, 10),
  ('p07', 'Cling wrap 30 cm × 300 m', 'cat-wrap', 'roll', 185000, 165000, 6, 145000, 14, 4),
  ('p08', 'Polythene sheet clear', 'cat-wrap', 'kg', 75000, 68000, 25, 60000, 140.5, 25),
  ('p09', 'Lunch sheet (500 pcs)', 'cat-food', 'packet', 42000, 37000, 10, 32000, 200, 30),
  ('p10', 'Rice packet bag 5 kg', 'cat-food', 'bundle', 95000, 86000, 5, 78000, 40, 10),
  ('p11', 'Ice packet bag small', 'cat-food', 'packet', 15000, 12500, 20, 10000, 3, 10);

-- A few products sold only one way, to try the Retail / Wholesale tabs
UPDATE products SET sale_type = 'retail', wholesale_price = retail_price, wholesale_min_qty = 0 WHERE id IN ('p11');
UPDATE products SET sale_type = 'wholesale', retail_price = wholesale_price, wholesale_min_qty = 0 WHERE id IN ('p04', 'p10');

-- Example barcodes, to try scanning (type them fast + Enter, or use a scanner)
UPDATE products SET barcode = '4792081000011' WHERE id = 'p01';
UPDATE products SET barcode = '4792081000028' WHERE id = 'p02';
UPDATE products SET barcode = '4792081000059' WHERE id = 'p05';
UPDATE products SET barcode = '4792081000097' WHERE id = 'p09';
UPDATE products SET barcode = '4792081000103' WHERE id = 'p10';

INSERT INTO customers (id, name, phone, shop_name, type) VALUES
  ('c01', 'Nimal Perera', '0771234567', 'Perera Stores', 'wholesale'),
  ('c02', 'Kamala', '0719876543', NULL, 'retail');

INSERT INTO customer_prices (id, customer_id, product_id, price) VALUES
  ('cp01', 'c01', 'p02', 38000);
