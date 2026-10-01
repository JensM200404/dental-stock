-- Convert every `timestamp` (without time zone) column to `timestamptz`.
--
-- Hand-written: drizzle-kit generated plain "SET DATA TYPE", which would read every
-- stored value in the database's time zone. That's wrong for half the data, because
-- the old columns were filled in two different ways:
--
--   created_at  always the column default now()  → stored in the DB's local time zone
--               (Europe/Brussels on a dev machine, UTC in the Docker postgres image)
--   updated_at  now() on insert (local time), but overwritten by the app on every
--               update with a JS Date, which Drizzle sends as UTC
--
-- So created_at is read in the DB's time zone, and updated_at is read in the DB's time
-- zone only while it still equals created_at (row never updated) and as UTC otherwise.
-- Both columns of a table are converted in one ALTER so the USING expressions see the
-- original values.

ALTER TABLE "categories"
  ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone
    USING "created_at" AT TIME ZONE current_setting('TimeZone');
--> statement-breakpoint
ALTER TABLE "locations"
  ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone
    USING "created_at" AT TIME ZONE current_setting('TimeZone');
--> statement-breakpoint
ALTER TABLE "stock_movements"
  ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone
    USING "created_at" AT TIME ZONE current_setting('TimeZone');
--> statement-breakpoint
ALTER TABLE "user_pins"
  ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone
    USING "created_at" AT TIME ZONE current_setting('TimeZone');
--> statement-breakpoint
ALTER TABLE "products"
  ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone
    USING CASE
      WHEN "updated_at" = "created_at" THEN "updated_at" AT TIME ZONE current_setting('TimeZone')
      ELSE "updated_at" AT TIME ZONE 'UTC'
    END,
  ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone
    USING "created_at" AT TIME ZONE current_setting('TimeZone');
--> statement-breakpoint
ALTER TABLE "users"
  ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone
    USING CASE
      WHEN "updated_at" = "created_at" THEN "updated_at" AT TIME ZONE current_setting('TimeZone')
      ELSE "updated_at" AT TIME ZONE 'UTC'
    END,
  ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone
    USING "created_at" AT TIME ZONE current_setting('TimeZone');
