-- Remove Internal Inbox Channel Feature
-- This removes the peer-to-peer DM feature from the Inbox (NOT the Team Channels feature)

-- Step 1: Delete any existing internal channel conversations and their messages
-- (Messages have ON DELETE CASCADE from conversation, so delete conversations first)
DELETE FROM "conversations" WHERE "channel" = 'internal';

-- Step 2: Drop the index on recipient_user_id
DROP INDEX IF EXISTS "conversations_tenant_id_recipient_user_id_idx";

-- Step 3: Remove the recipient_user_id column
ALTER TABLE "conversations" DROP COLUMN IF EXISTS "recipient_user_id";

-- Step 4: Remove 'internal' from ConversationChannel enum
-- PostgreSQL doesn't support removing enum values directly, so we need to:
-- 1. Create new enum without 'internal'
-- 2. Update column to use new enum
-- 3. Drop old enum
-- 4. Rename new enum

-- Create new enum without 'internal'
CREATE TYPE "ConversationChannel_new" AS ENUM ('email', 'sms', 'whatsapp', 'chat', 'facebook', 'instagram', 'telegram', 'line', 'api');

-- Update the column to use the new enum (all 'internal' rows already deleted above)
ALTER TABLE "conversations"
  ALTER COLUMN "channel" TYPE "ConversationChannel_new"
  USING ("channel"::text::"ConversationChannel_new");

-- Drop the old enum
DROP TYPE "ConversationChannel";

-- Rename new enum to original name
ALTER TYPE "ConversationChannel_new" RENAME TO "ConversationChannel";
