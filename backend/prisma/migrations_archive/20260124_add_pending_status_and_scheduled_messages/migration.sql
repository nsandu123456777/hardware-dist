-- Add pending status to ConversationStatus enum
ALTER TYPE "ConversationStatus" ADD VALUE IF NOT EXISTS 'pending' BEFORE 'open';

-- Create ScheduledMessageStatus enum
DO $$ BEGIN
    CREATE TYPE "ScheduledMessageStatus" AS ENUM ('pending', 'sent', 'cancelled', 'failed');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Create scheduled_messages table
CREATE TABLE IF NOT EXISTS "scheduled_messages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "channel" "ConversationChannel" NOT NULL,
    "content" TEXT NOT NULL,
    "html_content" TEXT,
    "attachments" JSONB,
    "scheduled_for" TIMESTAMP(3) NOT NULL,
    "status" "ScheduledMessageStatus" NOT NULL DEFAULT 'pending',
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sent_at" TIMESTAMP(3),
    "cancelled_at" TIMESTAMP(3),
    "failed_at" TIMESTAMP(3),
    "failure_reason" TEXT,
    "message_id" UUID,
    "email_connection_id" UUID,

    CONSTRAINT "scheduled_messages_pkey" PRIMARY KEY ("id")
);

-- Create indexes
CREATE INDEX IF NOT EXISTS "scheduled_messages_tenant_id_idx" ON "scheduled_messages"("tenant_id");
CREATE INDEX IF NOT EXISTS "scheduled_messages_conversation_id_idx" ON "scheduled_messages"("conversation_id");
CREATE INDEX IF NOT EXISTS "scheduled_messages_status_scheduled_for_idx" ON "scheduled_messages"("status", "scheduled_for");
CREATE INDEX IF NOT EXISTS "scheduled_messages_created_by_idx" ON "scheduled_messages"("created_by");

-- Add foreign keys
ALTER TABLE "scheduled_messages" ADD CONSTRAINT "scheduled_messages_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "scheduled_messages" ADD CONSTRAINT "scheduled_messages_conversation_id_fkey"
    FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "scheduled_messages" ADD CONSTRAINT "scheduled_messages_created_by_fkey"
    FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "scheduled_messages" ADD CONSTRAINT "scheduled_messages_message_id_fkey"
    FOREIGN KEY ("message_id") REFERENCES "messages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "scheduled_messages" ADD CONSTRAINT "scheduled_messages_email_connection_id_fkey"
    FOREIGN KEY ("email_connection_id") REFERENCES "email_connections"("id") ON DELETE SET NULL ON UPDATE CASCADE;
