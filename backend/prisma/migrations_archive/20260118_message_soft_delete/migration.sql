-- Add soft delete fields to messages
ALTER TABLE "messages" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP(3);
ALTER TABLE "messages" ADD COLUMN IF NOT EXISTS "deleted_by" UUID;

-- Add soft delete fields to conversations
ALTER TABLE "conversations" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP(3);
ALTER TABLE "conversations" ADD COLUMN IF NOT EXISTS "deleted_by" UUID;

-- Add edited timestamp to team channel messages
ALTER TABLE "team_channel_messages" ADD COLUMN IF NOT EXISTS "edited_at" TIMESTAMP(3);

-- Index for filtering out deleted messages efficiently
CREATE INDEX IF NOT EXISTS "messages_deleted_at_idx" ON "messages"("deleted_at") WHERE "deleted_at" IS NULL;

-- Index for filtering out deleted conversations efficiently
CREATE INDEX IF NOT EXISTS "conversations_deleted_at_idx" ON "conversations"("deleted_at") WHERE "deleted_at" IS NULL;
