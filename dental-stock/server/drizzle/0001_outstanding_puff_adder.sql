-- 1. Add the new column
ALTER TABLE products ADD COLUMN category_id INTEGER;

-- 2. Backfill it by looking up the category name in the categories table
UPDATE products p
SET category_id = c.id
FROM categories c
WHERE p.category = c.name;

-- 3. Make it not null and add the foreign key
ALTER TABLE products ALTER COLUMN category_id SET NOT NULL;
ALTER TABLE products ADD CONSTRAINT products_category_id_categories_id_fk
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT;

-- 4. Drop the old column
ALTER TABLE products DROP COLUMN category;