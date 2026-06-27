-- Remove indexes
DROP INDEX IF EXISTS "messages_deleted_at_idx";
DROP INDEX IF EXISTS "conversations_deleted_at_idx";

-- Remove columns from team_channel_messages
ALTER TABLE "team_channel_messages" DROP COLUMN IF EXISTS "edited_at";

-- Remove columns from conversations
ALTER TABLE "conversations" DROP COLUMN IF EXISTS "deleted_by";
ALTER TABLE "conversations" DROP COLUMN IF EXISTS "deleted_at";

-- Remove columns from messages
ALTER TABLE "messages" DROP COLUMN IF EXISTS "deleted_by";
ALTER TABLE "messages" DROP COLUMN IF EXISTS "deleted_at";
