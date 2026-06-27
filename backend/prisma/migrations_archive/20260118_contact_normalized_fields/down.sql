-- Rollback: Remove normalized fields and indexes

-- Drop indexes first
DROP INDEX IF EXISTS "idx_contacts_email_normalized";
DROP INDEX IF EXISTS "idx_contacts_phone_normalized";
DROP INDEX IF EXISTS "idx_contacts_mobile_normalized";
DROP INDEX IF EXISTS "idx_conversations_sender_phone";

-- Drop columns
ALTER TABLE "contacts" DROP COLUMN IF EXISTS "email_normalized";
ALTER TABLE "contacts" DROP COLUMN IF EXISTS "phone_normalized";
ALTER TABLE "contacts" DROP COLUMN IF EXISTS "mobile_normalized";
ALTER TABLE "conversations" DROP COLUMN IF EXISTS "sender_phone";
