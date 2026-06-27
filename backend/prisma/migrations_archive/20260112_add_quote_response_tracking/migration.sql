-- Migration: Add quote response tracking and comments
--
-- This migration adds:
-- 1. Response tracking fields to quotes table (who responded, when, rejection reason)
-- 2. Conversation link field to quotes table (for inbox integration)
-- 3. QuoteComment table for discussions on quotes
-- 4. 'comment' value to QuoteEventType enum

-- ============================================
-- Step 1: Add response tracking fields to quotes
-- ============================================

-- Rejection tracking
ALTER TABLE "quotes" ADD COLUMN "rejection_reason" TEXT;
ALTER TABLE "quotes" ADD COLUMN "rejection_category" TEXT;

-- Response attribution (who responded)
ALTER TABLE "quotes" ADD COLUMN "responded_by_email" TEXT;
ALTER TABLE "quotes" ADD COLUMN "responded_by_name" TEXT;

-- Conversation link for inbox integration
ALTER TABLE "quotes" ADD COLUMN "conversation_id" TEXT;

-- Add unique constraint on conversation_id (one quote per conversation)
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_conversation_id_key" UNIQUE ("conversation_id");

-- Add foreign key constraint
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_conversation_id_fkey"
  FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- Add index for conversation lookup
CREATE INDEX "quotes_conversation_id_idx" ON "quotes"("conversation_id");

-- ============================================
-- Step 2: Create quote_comments table
-- ============================================

CREATE TABLE "quote_comments" (
  "id" TEXT NOT NULL,
  "quote_id" TEXT NOT NULL,
  "author_email" TEXT NOT NULL,
  "author_name" TEXT,
  "content" TEXT NOT NULL,
  "is_internal" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "quote_comments_pkey" PRIMARY KEY ("id")
);

-- Add foreign key to quotes
ALTER TABLE "quote_comments" ADD CONSTRAINT "quote_comments_quote_id_fkey"
  FOREIGN KEY ("quote_id") REFERENCES "quotes"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

-- Create indexes
CREATE INDEX "quote_comments_quote_id_idx" ON "quote_comments"("quote_id");
CREATE INDEX "quote_comments_created_at_idx" ON "quote_comments"("created_at");

-- ============================================
-- Step 3: Add 'comment' to QuoteEventType enum
-- ============================================

ALTER TYPE "QuoteEventType" ADD VALUE 'comment';
