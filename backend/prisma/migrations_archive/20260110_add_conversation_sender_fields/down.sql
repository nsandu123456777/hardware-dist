-- Rollback: Remove sender fields from conversations
-- This reverses the addition of sender_email and sender_name columns

-- Drop index
DROP INDEX IF EXISTS "conversations_sender_email_idx";

-- Drop columns
ALTER TABLE "conversations" DROP COLUMN IF EXISTS "sender_name";
ALTER TABLE "conversations" DROP COLUMN IF EXISTS "sender_email";
