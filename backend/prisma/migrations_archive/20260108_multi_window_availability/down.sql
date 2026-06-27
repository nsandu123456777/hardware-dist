-- Rollback: Multi-Window Availability Migration
-- Restores: old user_availability structure with separate rows per time window
--           and removes slot_interval from meeting_types

-- Step 1: Create old user_availability table structure
CREATE TABLE IF NOT EXISTS "user_availability_old" (
  "id" SERIAL PRIMARY KEY,
  "tenant_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "day_of_week" INTEGER NOT NULL,
  "start_time" TEXT NOT NULL,
  "end_time" TEXT NOT NULL,
  "is_available" BOOLEAN NOT NULL DEFAULT true,
  "timezone" TEXT NOT NULL DEFAULT 'Africa/Johannesburg',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Step 2: Migrate data from new JSON structure back to old row-per-window structure
INSERT INTO "user_availability_old" (
  "tenant_id",
  "user_id",
  "day_of_week",
  "start_time",
  "end_time",
  "is_available",
  "timezone",
  "created_at"
)
SELECT
  tenant_id,
  user_id,
  (day_key)::INTEGER as day_of_week,
  (window->>'start')::TEXT as start_time,
  (window->>'end')::TEXT as end_time,
  true as is_available,
  timezone,
  created_at
FROM "user_availability",
  LATERAL jsonb_each(schedule) AS day(day_key, windows),
  LATERAL jsonb_array_elements(windows) AS window
WHERE jsonb_typeof(windows) = 'array' AND jsonb_array_length(windows) > 0;

-- Step 3: Drop the new table
DROP TABLE IF EXISTS "user_availability" CASCADE;

-- Step 4: Rename old table to original name
ALTER TABLE "user_availability_old" RENAME TO "user_availability";

-- Step 5: Create indexes for old structure
CREATE INDEX IF NOT EXISTS "user_availability_tenant_id_idx" ON "user_availability"("tenant_id");
CREATE INDEX IF NOT EXISTS "user_availability_user_id_idx" ON "user_availability"("user_id");
CREATE INDEX IF NOT EXISTS "user_availability_tenant_id_user_id_day_of_week_idx"
  ON "user_availability"("tenant_id", "user_id", "day_of_week");

-- Step 6: Remove columns added to meeting_types
ALTER TABLE "meeting_types" DROP COLUMN IF EXISTS "availability_override";
ALTER TABLE "meeting_types" DROP COLUMN IF EXISTS "slot_interval";
