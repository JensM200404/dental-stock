-- Turn products.unit from free text into the product_unit enum, so the database
-- only accepts the known unit keys. The UI translates these keys (client/src/units.ts).
--
-- Hand-edited: drizzle-kit generated only the CREATE TYPE and a bare
-- "SET DATA TYPE", which Postgres rejects (it needs a USING cast, and the old
-- text default has to be dropped first).

DO $$ BEGIN
 CREATE TYPE "public"."product_unit" AS ENUM('pcs', 'boxes', 'packs', 'bottles', 'tubes', 'rolls', 'pairs', 'sets');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
-- 1. Normalise casing/whitespace ("Boxes " → "boxes")
UPDATE "products" SET "unit" = lower(trim("unit"));
--> statement-breakpoint
-- 2. Anything still unknown becomes 'pcs'. The original value is kept in the
--    product's notes so nothing is silently lost.
UPDATE "products"
SET "notes" = trim(concat_ws(' ', "notes", '(unit was: ' || "unit" || ')')),
    "unit" = 'pcs'
WHERE "unit" NOT IN ('pcs', 'boxes', 'packs', 'bottles', 'tubes', 'rolls', 'pairs', 'sets');
--> statement-breakpoint
-- 3. Swap the column type (default must be dropped and re-added around it)
ALTER TABLE "products" ALTER COLUMN "unit" DROP DEFAULT;
--> statement-breakpoint
ALTER TABLE "products" ALTER COLUMN "unit" SET DATA TYPE "public"."product_unit" USING "unit"::"public"."product_unit";
--> statement-breakpoint
ALTER TABLE "products" ALTER COLUMN "unit" SET DEFAULT 'pcs';
