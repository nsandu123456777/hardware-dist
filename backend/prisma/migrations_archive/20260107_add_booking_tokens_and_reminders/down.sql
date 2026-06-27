-- Rollback: Add booking tokens and reminders
-- Created: 2026-01-16
-- Description: Reverses all changes from the booking tokens and reminders migration

-- Drop indexes
DROP INDEX IF EXISTS "bookings_reschedule_token_idx";
DROP INDEX IF EXISTS "bookings_cancel_token_idx";

-- Drop unique constraints
ALTER TABLE "bookings" DROP CONSTRAINT IF EXISTS "bookings_reschedule_token_key";
ALTER TABLE "bookings" DROP CONSTRAINT IF EXISTS "bookings_cancel_token_key";

-- Remove columns from bookings table
ALTER TABLE "bookings" DROP COLUMN IF EXISTS "reminder_1h_sent_at";
ALTER TABLE "bookings" DROP COLUMN IF EXISTS "reminder_24h_sent_at";
ALTER TABLE "bookings" DROP COLUMN IF EXISTS "reschedule_token";
ALTER TABLE "bookings" DROP COLUMN IF EXISTS "cancel_token";

-- Note: Cannot remove enum values from NotificationType (meeting_cancelled, meeting_rescheduled, meeting_reminder)
-- PostgreSQL does not support removing enum values. These will remain but unused.
-- To fully remove these, you would need to:
-- 1. Create a new enum without these values
-- 2. Migrate all data to the new enum
-- 3. Drop the old enum and rename the new one
