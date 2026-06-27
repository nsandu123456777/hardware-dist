-- Add normalized fields to contacts for cross-channel matching
-- These columns store lowercase email and E.164 phone for fast indexed lookups

-- Add email_normalized column
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'contacts' AND column_name = 'email_normalized'
    ) THEN
        ALTER TABLE "contacts" ADD COLUMN "email_normalized" VARCHAR(255);
    END IF;
END $$;

-- Add phone_normalized column
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'contacts' AND column_name = 'phone_normalized'
    ) THEN
        ALTER TABLE "contacts" ADD COLUMN "phone_normalized" VARCHAR(30);
    END IF;
END $$;

-- Add mobile_normalized column
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'contacts' AND column_name = 'mobile_normalized'
    ) THEN
        ALTER TABLE "contacts" ADD COLUMN "mobile_normalized" VARCHAR(30);
    END IF;
END $$;

-- Add sender_phone to conversations
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'conversations' AND column_name = 'sender_phone'
    ) THEN
        ALTER TABLE "conversations" ADD COLUMN "sender_phone" VARCHAR(50);
    END IF;
END $$;

-- Create composite indexes for fast matching queries
-- Use partial indexes to exclude NULLs and reduce index size
CREATE INDEX IF NOT EXISTS "idx_contacts_email_normalized"
  ON "contacts" ("tenant_id", "email_normalized")
  WHERE "email_normalized" IS NOT NULL AND "deleted_at" IS NULL;

CREATE INDEX IF NOT EXISTS "idx_contacts_phone_normalized"
  ON "contacts" ("tenant_id", "phone_normalized")
  WHERE "phone_normalized" IS NOT NULL AND "deleted_at" IS NULL;

CREATE INDEX IF NOT EXISTS "idx_contacts_mobile_normalized"
  ON "contacts" ("tenant_id", "mobile_normalized")
  WHERE "mobile_normalized" IS NOT NULL AND "deleted_at" IS NULL;

CREATE INDEX IF NOT EXISTS "idx_conversations_sender_phone"
  ON "conversations" ("sender_phone")
  WHERE "sender_phone" IS NOT NULL;
