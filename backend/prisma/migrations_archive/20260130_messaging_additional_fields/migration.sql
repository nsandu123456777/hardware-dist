-- Migration: Messaging - Additional Fields
-- Created: 2026-01-30
-- Description: Adds createdBy, leftAt, and readBy fields for messaging

-- Add created_by column to direct_conversations
DO $$ BEGIN
    ALTER TABLE "direct_conversations" ADD COLUMN "created_by" TEXT;
EXCEPTION
    WHEN duplicate_column THEN NULL;
END $$;

-- Backfill created_by with first participant for existing conversations
UPDATE "direct_conversations" dc
SET "created_by" = (
    SELECT dcp."user_id"
    FROM "direct_conversation_participants" dcp
    WHERE dcp."conversation_id" = dc."id"
    ORDER BY dcp."joined_at" ASC
    LIMIT 1
)
WHERE dc."created_by" IS NULL;

-- Make created_by NOT NULL after backfill (if there are any conversations)
DO $$ BEGIN
    -- Only set NOT NULL if all rows have a value
    IF NOT EXISTS (SELECT 1 FROM "direct_conversations" WHERE "created_by" IS NULL) THEN
        ALTER TABLE "direct_conversations" ALTER COLUMN "created_by" SET NOT NULL;
    END IF;
END $$;

-- Add foreign key for created_by
DO $$ BEGIN
    ALTER TABLE "direct_conversations"
        ADD CONSTRAINT "direct_conversations_created_by_fkey"
        FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Create index on created_by
CREATE INDEX IF NOT EXISTS "direct_conversations_created_by_idx" ON "direct_conversations"("created_by");

-- Add left_at column to direct_conversation_participants
DO $$ BEGIN
    ALTER TABLE "direct_conversation_participants" ADD COLUMN "left_at" TIMESTAMP(3);
EXCEPTION
    WHEN duplicate_column THEN NULL;
END $$;

-- Add read_by column to direct_messages
DO $$ BEGIN
    ALTER TABLE "direct_messages" ADD COLUMN "read_by" TEXT[] DEFAULT '{}';
EXCEPTION
    WHEN duplicate_column THEN NULL;
END $$;

-- Remove read_at column if it exists (replaced by read_by array)
DO $$ BEGIN
    ALTER TABLE "direct_messages" DROP COLUMN IF EXISTS "read_at";
EXCEPTION
    WHEN undefined_column THEN NULL;
END $$;
