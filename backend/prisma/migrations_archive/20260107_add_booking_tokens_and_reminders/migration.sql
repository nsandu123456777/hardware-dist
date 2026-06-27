-- Add guest self-service tokens to bookings
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "cancel_token" TEXT;
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "reschedule_token" TEXT;

-- Add reminder tracking fields
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "reminder_24h_sent_at" TIMESTAMP(3);
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "reminder_1h_sent_at" TIMESTAMP(3);

-- Add unique constraints for tokens (only if they don't exist)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_cancel_token_key'
  ) THEN
    ALTER TABLE "bookings" ADD CONSTRAINT "bookings_cancel_token_key" UNIQUE ("cancel_token");
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_reschedule_token_key'
  ) THEN
    ALTER TABLE "bookings" ADD CONSTRAINT "bookings_reschedule_token_key" UNIQUE ("reschedule_token");
  END IF;
END $$;

-- Add indexes for token lookups
CREATE INDEX IF NOT EXISTS "bookings_cancel_token_idx" ON "bookings"("cancel_token");
CREATE INDEX IF NOT EXISTS "bookings_reschedule_token_idx" ON "bookings"("reschedule_token");

-- Add new notification types to enum
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'meeting_cancelled';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'meeting_rescheduled';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'meeting_reminder';
