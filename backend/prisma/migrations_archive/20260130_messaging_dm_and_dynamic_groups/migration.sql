-- Migration: Messaging - Direct Messages and Dynamic Groups
-- Created: 2026-01-30
-- Description: Adds support for 1:1 DMs, group chats, and corporate dynamic groups

-- Create TeamChannelType enum
DO $$ BEGIN
    CREATE TYPE "TeamChannelType" AS ENUM ('public', 'private', 'branch', 'dynamic');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Create DirectConversationType enum
DO $$ BEGIN
    CREATE TYPE "DirectConversationType" AS ENUM ('direct', 'group');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Add new notification types
DO $$ BEGIN
    ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'direct_message';
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'dynamic_group_message';
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Add new columns to team_channels table
DO $$ BEGIN
    ALTER TABLE "team_channels" ADD COLUMN "channel_type" "TeamChannelType" NOT NULL DEFAULT 'public';
EXCEPTION
    WHEN duplicate_column THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "team_channels" ADD COLUMN "branch_id" TEXT;
EXCEPTION
    WHEN duplicate_column THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "team_channels" ADD COLUMN "filter_rules" JSONB;
EXCEPTION
    WHEN duplicate_column THEN NULL;
END $$;

-- Add foreign key for branch_id in team_channels
DO $$ BEGIN
    ALTER TABLE "team_channels"
        ADD CONSTRAINT "team_channels_branch_id_fkey"
        FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Create index on branch_id for team_channels
CREATE INDEX IF NOT EXISTS "team_channels_branch_id_idx" ON "team_channels"("branch_id");

-- Create direct_conversations table
CREATE TABLE IF NOT EXISTS "direct_conversations" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "tenant_id" TEXT NOT NULL,
    "type" "DirectConversationType" NOT NULL DEFAULT 'direct',
    "name" VARCHAR(100),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "direct_conversations_tenant_id_fkey"
        FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "direct_conversations_tenant_id_idx" ON "direct_conversations"("tenant_id");

-- Create direct_conversation_participants table
CREATE TABLE IF NOT EXISTS "direct_conversation_participants" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "conversation_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_read_at" TIMESTAMP(3),

    CONSTRAINT "direct_conversation_participants_conversation_id_fkey"
        FOREIGN KEY ("conversation_id") REFERENCES "direct_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "direct_conversation_participants_user_id_fkey"
        FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "direct_conversation_participants_conversation_id_user_id_key"
        UNIQUE ("conversation_id", "user_id")
);

CREATE INDEX IF NOT EXISTS "direct_conversation_participants_conversation_id_idx" ON "direct_conversation_participants"("conversation_id");
CREATE INDEX IF NOT EXISTS "direct_conversation_participants_user_id_idx" ON "direct_conversation_participants"("user_id");

-- Create direct_messages table
CREATE TABLE IF NOT EXISTS "direct_messages" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "conversation_id" TEXT NOT NULL,
    "sender_id" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "attachments" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "edited_at" TIMESTAMP(3),
    "deleted_at" TIMESTAMP(3),
    "read_at" TIMESTAMP(3),

    CONSTRAINT "direct_messages_conversation_id_fkey"
        FOREIGN KEY ("conversation_id") REFERENCES "direct_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "direct_messages_sender_id_fkey"
        FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "direct_messages_conversation_id_created_at_idx" ON "direct_messages"("conversation_id", "created_at");
CREATE INDEX IF NOT EXISTS "direct_messages_sender_id_idx" ON "direct_messages"("sender_id");

-- Create dynamic_groups table
CREATE TABLE IF NOT EXISTS "dynamic_groups" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "tenant_id" TEXT NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" VARCHAR(500),
    "filter_rules" JSONB NOT NULL,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dynamic_groups_tenant_id_fkey"
        FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "dynamic_groups_created_by_fkey"
        FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "dynamic_groups_tenant_id_name_key"
        UNIQUE ("tenant_id", "name")
);

CREATE INDEX IF NOT EXISTS "dynamic_groups_tenant_id_idx" ON "dynamic_groups"("tenant_id");
CREATE INDEX IF NOT EXISTS "dynamic_groups_created_by_idx" ON "dynamic_groups"("created_by");

-- Create dynamic_group_members table
CREATE TABLE IF NOT EXISTS "dynamic_group_members" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "group_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "added_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_read_at" TIMESTAMP(3),

    CONSTRAINT "dynamic_group_members_group_id_fkey"
        FOREIGN KEY ("group_id") REFERENCES "dynamic_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "dynamic_group_members_user_id_fkey"
        FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "dynamic_group_members_group_id_user_id_key"
        UNIQUE ("group_id", "user_id")
);

CREATE INDEX IF NOT EXISTS "dynamic_group_members_group_id_idx" ON "dynamic_group_members"("group_id");
CREATE INDEX IF NOT EXISTS "dynamic_group_members_user_id_idx" ON "dynamic_group_members"("user_id");

-- Create dynamic_group_messages table
CREATE TABLE IF NOT EXISTS "dynamic_group_messages" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "group_id" TEXT NOT NULL,
    "sender_id" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "attachments" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "edited_at" TIMESTAMP(3),
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "dynamic_group_messages_group_id_fkey"
        FOREIGN KEY ("group_id") REFERENCES "dynamic_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "dynamic_group_messages_sender_id_fkey"
        FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "dynamic_group_messages_group_id_created_at_idx" ON "dynamic_group_messages"("group_id", "created_at");
CREATE INDEX IF NOT EXISTS "dynamic_group_messages_sender_id_idx" ON "dynamic_group_messages"("sender_id");
