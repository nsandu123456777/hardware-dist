-- Add sender fields to conversations for manual contact creation flow
-- These fields store the original sender info so users can create contacts later
-- instead of auto-creating contacts on every inbound message

-- Add sender email and name columns to conversations
ALTER TABLE "conversations" ADD COLUMN "sender_email" TEXT;
ALTER TABLE "conversations" ADD COLUMN "sender_name" TEXT;

-- Index for searching conversations by sender email
CREATE INDEX "conversations_sender_email_idx" ON "conversations"("sender_email");
