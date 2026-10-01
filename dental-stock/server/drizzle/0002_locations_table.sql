CREATE TABLE IF NOT EXISTS "locations" (
	"id" serial PRIMARY KEY NOT NULL,
	"parent_id" integer,
	"name_en" varchar(100) NOT NULL,
	"name_nl" varchar(100) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "location_id" integer;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "locations" ADD CONSTRAINT "locations_parent_id_locations_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."locations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_locations_parent_id" ON "locations" ("parent_id");--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "products" ADD CONSTRAINT "products_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
-- ============================================================================
-- Data backfill (hand-written): convert free-text products.location into rows.
--
-- Old format: "Area, Spot" (e.g. "Cabinet A, Shelf 1") or just "Area" (e.g.
-- "Cleaning Cupboard"). Everything before the first comma is the area, the
-- rest is the spot. Matching is case-insensitive, so "cabinet a" and
-- "Cabinet A" end up as one area.
--
-- Existing text has no Dutch version, so name_nl starts as a copy of name_en.
-- Admins translate them afterwards on the Locations page; untranslated rows
-- are flagged there. See docs/LOCATIONS.md.
-- ============================================================================

-- 1. One area per distinct first part
INSERT INTO "locations" ("parent_id", "name_en", "name_nl")
SELECT DISTINCT ON (lower(area)) NULL, area, area
FROM (SELECT trim(split_part("location", ',', 1)) AS area FROM "products") src
WHERE area <> ''
ORDER BY lower(area), area;
--> statement-breakpoint
-- 2. One spot per distinct (area, rest-after-first-comma)
INSERT INTO "locations" ("parent_id", "name_en", "name_nl")
SELECT DISTINCT ON (a."id", lower(src.spot)) a."id", src.spot, src.spot
FROM (
  SELECT trim(split_part("location", ',', 1)) AS area,
         trim(substring("location" FROM position(',' IN "location") + 1)) AS spot
  FROM "products"
  WHERE position(',' IN "location") > 0
) src
JOIN "locations" a ON a."parent_id" IS NULL AND lower(a."name_en") = lower(src.area)
WHERE src.spot <> ''
ORDER BY a."id", lower(src.spot), src.spot;
--> statement-breakpoint
-- 3. Point every product at its area...
UPDATE "products" p
SET "location_id" = a."id"
FROM "locations" a
WHERE a."parent_id" IS NULL
  AND lower(a."name_en") = lower(trim(split_part(p."location", ',', 1)));
--> statement-breakpoint
-- 4. ...then, where the text named a spot, at that spot instead
UPDATE "products" p
SET "location_id" = s."id"
FROM "locations" s
JOIN "locations" a ON s."parent_id" = a."id"
WHERE position(',' IN p."location") > 0
  AND lower(a."name_en") = lower(trim(split_part(p."location", ',', 1)))
  AND lower(s."name_en") = lower(trim(substring(p."location" FROM position(',' IN p."location") + 1)));
--> statement-breakpoint
-- 5. Safety net: products with an empty location go to an "Unassigned" area,
--    so the NOT NULL constraint in the next migration can't fail.
INSERT INTO "locations" ("parent_id", "name_en", "name_nl")
SELECT NULL, 'Unassigned', 'Niet toegewezen'
WHERE EXISTS (SELECT 1 FROM "products" WHERE "location_id" IS NULL)
  AND NOT EXISTS (SELECT 1 FROM "locations" WHERE "parent_id" IS NULL AND "name_en" = 'Unassigned');
--> statement-breakpoint
UPDATE "products"
SET "location_id" = (SELECT "id" FROM "locations" WHERE "parent_id" IS NULL AND "name_en" = 'Unassigned' LIMIT 1)
WHERE "location_id" IS NULL;
