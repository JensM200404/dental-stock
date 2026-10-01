-- Finish the switch to the locations table (see 0002 for the backfill).
-- Every product now has a location_id, so the old free-text column can go.
ALTER TABLE "products" ALTER COLUMN "location_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "products" DROP COLUMN IF EXISTS "location";