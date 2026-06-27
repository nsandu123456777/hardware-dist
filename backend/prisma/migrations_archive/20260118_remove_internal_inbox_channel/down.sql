-- Restore Internal Inbox Channel Feature (rollback)

-- Step 1: Add 'internal' back to ConversationChannel enum
-- Create new enum with 'internal'
CREATE TYPE "ConversationChannel_new" AS ENUM ('email', 'sms', 'whatsapp', 'chat', 'facebook', 'instagram', 'telegram', 'line', 'api', 'internal');

-- Update the column to use the new enum
ALTER TABLE "conversations"
  ALTER COLUMN "channel" TYPE "ConversationChannel_new"
  USING ("channel"::text::"ConversationChannel_new");

-- Drop the old enum
DROP TYPE "ConversationChannel";

-- Rename new enum to original name
ALTER TYPE "ConversationChannel_new" RENAME TO "ConversationChannel";

-- Step 2: Add recipient_user_id column back
ALTER TABLE "conversations" ADD COLUMN "recipient_user_id" UUID;

-- Step 3: Add foreign key constraint
ALTER TABLE "conversations"
  ADD CONSTRAINT "conversations_recipient_user_id_fkey"
  FOREIGN KEY ("recipient_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Step 4: Recreate the index
CREATE INDEX "conversations_tenant_id_recipient_user_id_idx" ON "conversations"("tenant_id", "recipient_user_id");
