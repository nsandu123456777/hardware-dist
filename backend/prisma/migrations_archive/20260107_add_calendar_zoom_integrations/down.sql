-- Rollback: Add calendar and Zoom integrations
-- Created: 2026-01-16
-- Description: Reverses all changes from the calendar and Zoom integrations migration

-- Drop foreign key constraints
ALTER TABLE "zoom_connections" DROP CONSTRAINT IF EXISTS "zoom_connections_tenant_id_fkey";
ALTER TABLE "zoom_connections" DROP CONSTRAINT IF EXISTS "zoom_connections_user_id_fkey";
ALTER TABLE "calendar_connections" DROP CONSTRAINT IF EXISTS "calendar_connections_tenant_id_fkey";
ALTER TABLE "calendar_connections" DROP CONSTRAINT IF EXISTS "calendar_connections_user_id_fkey";

-- Drop indexes
DROP INDEX IF EXISTS "zoom_connections_tenant_id_idx";
DROP INDEX IF EXISTS "calendar_connections_user_id_idx";
DROP INDEX IF EXISTS "calendar_connections_tenant_id_idx";
DROP INDEX IF EXISTS "zoom_connections_user_id_key";
DROP INDEX IF EXISTS "calendar_connections_user_id_provider_key";

-- Drop tables
DROP TABLE IF EXISTS "zoom_connections";
DROP TABLE IF EXISTS "calendar_connections";

-- Drop enum
DROP TYPE IF EXISTS "CalendarProvider";

-- Remove columns from bookings table
ALTER TABLE "bookings" DROP COLUMN IF EXISTS "zoom_meeting_id";
ALTER TABLE "bookings" DROP COLUMN IF EXISTS "google_event_id";
