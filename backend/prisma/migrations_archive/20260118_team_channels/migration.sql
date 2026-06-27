-- Team Channels Migration
-- Adds support for Slack-style internal team channels

-- Create enums
CREATE TYPE "TeamChannelRole" AS ENUM ('owner', 'admin', 'member');
CREATE TYPE "ChannelNotificationPref" AS ENUM ('all', 'mentions', 'none');

-- Add notification types for channels
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'channel_message';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'channel_mention';

-- Create team_channels table
CREATE TABLE "team_channels" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "description" VARCHAR(500),
    "is_private" BOOLEAN NOT NULL DEFAULT false,
    "owner_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "team_channels_pkey" PRIMARY KEY ("id")
);

-- Create team_channel_members table
CREATE TABLE "team_channel_members" (
    "id" TEXT NOT NULL,
    "channel_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "role" "TeamChannelRole" NOT NULL DEFAULT 'member',
    "notification_pref" "ChannelNotificationPref" NOT NULL DEFAULT 'all',
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "team_channel_members_pkey" PRIMARY KEY ("id")
);

-- Create team_channel_messages table
CREATE TABLE "team_channel_messages" (
    "id" TEXT NOT NULL,
    "channel_id" TEXT NOT NULL,
    "sender_id" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "attachments" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "team_channel_messages_pkey" PRIMARY KEY ("id")
);

-- Unique constraints
CREATE UNIQUE INDEX "team_channels_tenant_id_name_key" ON "team_channels"("tenant_id", "name");
CREATE UNIQUE INDEX "team_channel_members_channel_id_user_id_key" ON "team_channel_members"("channel_id", "user_id");

-- Indexes for team_channels
CREATE INDEX "team_channels_tenant_id_idx" ON "team_channels"("tenant_id");
CREATE INDEX "team_channels_owner_id_idx" ON "team_channels"("owner_id");

-- Indexes for team_channel_members
CREATE INDEX "team_channel_members_channel_id_idx" ON "team_channel_members"("channel_id");
CREATE INDEX "team_channel_members_user_id_idx" ON "team_channel_members"("user_id");

-- Indexes for team_channel_messages
CREATE INDEX "team_channel_messages_channel_id_created_at_idx" ON "team_channel_messages"("channel_id", "created_at");
CREATE INDEX "team_channel_messages_sender_id_idx" ON "team_channel_messages"("sender_id");

-- Foreign keys for team_channels
ALTER TABLE "team_channels" ADD CONSTRAINT "team_channels_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "team_channels" ADD CONSTRAINT "team_channels_owner_id_fkey"
    FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Foreign keys for team_channel_members
ALTER TABLE "team_channel_members" ADD CONSTRAINT "team_channel_members_channel_id_fkey"
    FOREIGN KEY ("channel_id") REFERENCES "team_channels"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "team_channel_members" ADD CONSTRAINT "team_channel_members_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Foreign keys for team_channel_messages
ALTER TABLE "team_channel_messages" ADD CONSTRAINT "team_channel_messages_channel_id_fkey"
    FOREIGN KEY ("channel_id") REFERENCES "team_channels"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "team_channel_messages" ADD CONSTRAINT "team_channel_messages_sender_id_fkey"
    FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
