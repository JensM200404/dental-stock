-- Index foreign keys on products (generated from schema.ts).
CREATE INDEX IF NOT EXISTS "idx_products_category_id" ON "products" ("category_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_products_location_id" ON "products" ("location_id");
--> statement-breakpoint
-- ============================================================================
-- Hand-written: repair drift between schema.ts and the real database.
-- Safe to run on any database (IF [NOT] EXISTS everywhere).
-- ============================================================================

-- schema.ts has always declared these two indexes and Drizzle's snapshot records
-- them, but the hand-written migration 0001 never created them. Because the
-- snapshot says they exist, `drizzle-kit generate` would never add them itself.
CREATE INDEX IF NOT EXISTS "idx_movements_product_id" ON "stock_movements" ("product_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_movements_user_id" ON "stock_movements" ("user_id");
--> statement-breakpoint
-- user_pins had each foreign key twice: Drizzle's "..._users_id_fk" / "..._products_id_fk"
-- plus Postgres-default "..._fkey" duplicates that were added outside the migrations.
-- Keep Drizzle's (identical: ON DELETE CASCADE), drop the duplicates.
ALTER TABLE "user_pins" DROP CONSTRAINT IF EXISTS "user_pins_user_id_fkey";
--> statement-breakpoint
ALTER TABLE "user_pins" DROP CONSTRAINT IF EXISTS "user_pins_product_id_fkey";
