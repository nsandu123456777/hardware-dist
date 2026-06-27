-- Migration: Multi-Window Availability
-- Created: 2026-01-08
-- Description: Redesigns availability to support multiple time windows per day
--              and adds slot interval to meeting types

-- Step 1: Add new columns to meeting_types
ALTER TABLE "meeting_types" ADD COLUMN IF NOT EXISTS "slot_interval" INTEGER NOT NULL DEFAULT 15;
ALTER TABLE "meeting_types" ADD COLUMN IF NOT EXISTS "availability_override" JSONB;

-- Step 2: Create new user_availability table with JSON schedule
-- First create new table structure

-- Create temporary table to hold transformed data (using TEXT for IDs to match Prisma's String type)
CREATE TABLE IF NOT EXISTS "user_availability_new" (
  "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "tenant_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "timezone" TEXT NOT NULL DEFAULT 'Africa/Johannesburg',
  "schedule" JSONB NOT NULL DEFAULT '{}',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Migrate existing data: aggregate multiple rows per user into single JSON schedule
-- Handle case where user might have multiple slots per day
INSERT INTO "user_availability_new" ("tenant_id", "user_id", "timezone", "schedule", "created_at")
SELECT
  tenant_id,
  user_id,
  MAX(timezone) as timezone,
  jsonb_object_agg(
    day_of_week::text,
    COALESCE(windows, '[]'::jsonb)
  ) as schedule,
  MIN(created_at) as created_at
FROM (
  SELECT
    tenant_id,
    user_id,
    timezone,
    day_of_week,
    CASE
      WHEN bool_or(is_available) THEN
        jsonb_agg(
          jsonb_build_object('start', start_time, 'end', end_time)
          ORDER BY start_time
        ) FILTER (WHERE is_available)
      ELSE '[]'::jsonb
    END as windows,
    MIN(created_at) as created_at
  FROM "user_availability"
  GROUP BY tenant_id, user_id, day_of_week, timezone
) subq
GROUP BY tenant_id, user_id
ON CONFLICT DO NOTHING;

-- Drop old table and indexes
DROP TABLE IF EXISTS "user_availability" CASCADE;

-- Rename new table
ALTER TABLE "user_availability_new" RENAME TO "user_availability";

-- Add unique constraint (one record per user per tenant)
ALTER TABLE "user_availability" ADD CONSTRAINT "user_availability_tenant_id_user_id_key" UNIQUE ("tenant_id", "user_id");

-- Add indexes
CREATE INDEX IF NOT EXISTS "user_availability_tenant_id_idx" ON "user_availability"("tenant_id");

-- Add comment for documentation
COMMENT ON TABLE "user_availability" IS 'User availability schedule with multiple time windows per day. Schedule format: { "0": [], "1": [{"start":"09:00","end":"12:00"}, {"start":"13:00","end":"17:00"}], ... } where key is day of week (0=Sunday).';
