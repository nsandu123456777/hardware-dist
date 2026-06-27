-- Rollback: Add Chatwoot Integration
-- Created: 2026-01-16
-- Description: Reverses all changes from the Chatwoot integration migration

-- Drop indexes
DROP INDEX IF EXISTS "conversations_tenant_external_provider_external_id_key";
DROP INDEX IF EXISTS "messages_external_message_id_idx";
DROP INDEX IF EXISTS "conversations_external_conversation_id_idx";
DROP INDEX IF EXISTS "chatwoot_inboxes_connection_id_idx";
DROP INDEX IF EXISTS "chatwoot_connections_tenant_id_status_idx";

-- Drop foreign key from conversations
ALTER TABLE "conversations" DROP CONSTRAINT IF EXISTS "conversations_chatwoot_connection_id_fkey";

-- Drop tables
DROP TABLE IF EXISTS "chatwoot_inboxes";
DROP TABLE IF EXISTS "chatwoot_connections";

-- Remove columns from messages table
ALTER TABLE "messages" DROP COLUMN IF EXISTS "external_message_id";

-- Remove columns from conversations table
ALTER TABLE "conversations" DROP COLUMN IF EXISTS "chatwoot_connection_id";
ALTER TABLE "conversations" DROP COLUMN IF EXISTS "external_inbox_id";
ALTER TABLE "conversations" DROP COLUMN IF EXISTS "external_conversation_id";
ALTER TABLE "conversations" DROP COLUMN IF EXISTS "external_provider";

-- Drop enums
DROP TYPE IF EXISTS "ChatwootInboxType";
DROP TYPE IF EXISTS "ChatwootConnectionStatus";
DROP TYPE IF EXISTS "ExternalProvider";

-- Note: Cannot remove enum values from ConversationChannel (facebook, instagram, telegram, line, api)
-- PostgreSQL does not support removing enum values. These will remain but unused.
-- To fully remove these, you would need to:
-- 1. Create a new enum without these values
-- 2. Migrate all data to the new enum
-- 3. Drop the old enum and rename the new one
