-- AlterTable: Add notification preference fields for quotes, meetings, inbox, and sequences
ALTER TABLE "user_notification_preferences"
ADD COLUMN IF NOT EXISTS "sequence_reply" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}'::jsonb,
ADD COLUMN IF NOT EXISTS "quote_viewed" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}'::jsonb,
ADD COLUMN IF NOT EXISTS "quote_accepted" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}'::jsonb,
ADD COLUMN IF NOT EXISTS "quote_rejected" JSONB NOT NULL DEFAULT '{"email": false, "inApp": true}'::jsonb,
ADD COLUMN IF NOT EXISTS "quote_expired" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}'::jsonb,
ADD COLUMN IF NOT EXISTS "meeting_booked" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}'::jsonb,
ADD COLUMN IF NOT EXISTS "meeting_cancelled" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}'::jsonb,
ADD COLUMN IF NOT EXISTS "meeting_rescheduled" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}'::jsonb,
ADD COLUMN IF NOT EXISTS "meeting_reminder" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}'::jsonb,
ADD COLUMN IF NOT EXISTS "email_received" JSONB NOT NULL DEFAULT '{"email": false, "inApp": true}'::jsonb,
ADD COLUMN IF NOT EXISTS "conversation_assigned" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}'::jsonb,
ADD COLUMN IF NOT EXISTS "mention" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}'::jsonb;
