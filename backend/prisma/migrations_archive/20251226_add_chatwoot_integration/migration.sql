-- Migration: Add Chatwoot Integration
-- Created: 2025-12-26
-- Description: Adds support for Chatwoot multi-channel messaging integration
-- Note: This is the first migration, so it also creates foundational tables

-- ============================================
-- FOUNDATIONAL ENUMS (required by core tables)
-- ============================================

DO $$ BEGIN
    CREATE TYPE "TenantType" AS ENUM ('platform', 'partner', 'client');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "ConversationStatus" AS ENUM ('pending', 'open', 'closed', 'archived');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "MessageDirection" AS ENUM ('inbound', 'outbound');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ============================================
-- FOUNDATIONAL TABLES (required by this migration)
-- ============================================

-- Tenants table
CREATE TABLE IF NOT EXISTS "tenants" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "parent_tenant_id" UUID,
    "type" "TenantType" NOT NULL DEFAULT 'client',
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "custom_domain" TEXT,
    "is_reseller" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "settings" JSONB NOT NULL DEFAULT '{}',
    "branding" JSONB NOT NULL DEFAULT '{}',
    "feature_flags" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),
    "company_name" TEXT,
    "data_retention_days" INTEGER NOT NULL DEFAULT 365,
    "physical_address" TEXT,
    "privacy_policy_url" TEXT,
    "require_double_opt_in" BOOLEAN NOT NULL DEFAULT false,
    "tracking_disclosure" TEXT,
    "unsubscribe_url" TEXT,
    "company_size" TEXT,
    "industry" TEXT,
    "website" TEXT
);

-- Add unique constraints if they don't exist
DO $$ BEGIN
    ALTER TABLE "tenants" ADD CONSTRAINT "tenants_slug_key" UNIQUE ("slug");
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "tenants" ADD CONSTRAINT "tenants_custom_domain_key" UNIQUE ("custom_domain");
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Users table (minimal, needed for FKs)
CREATE TABLE IF NOT EXISTS "users" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "email" TEXT NOT NULL,
    "password_hash" TEXT,
    "first_name" TEXT,
    "last_name" TEXT,
    "avatar" TEXT,
    "phone" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "email_verified_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

DO $$ BEGIN
    ALTER TABLE "users" ADD CONSTRAINT "users_email_key" UNIQUE ("email");
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Contacts table (minimal, needed for conversations FK)
CREATE TABLE IF NOT EXISTS "contacts" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "owner_id" UUID,
    "email" TEXT,
    "phone" TEXT,
    "first_name" TEXT,
    "last_name" TEXT,
    "source" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3)
);

DO $$ BEGIN
    ALTER TABLE "contacts" ADD CONSTRAINT "contacts_tenant_id_fkey"
        FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ============================================
-- CHATWOOT-SPECIFIC ENUMS
-- ============================================

DO $$ BEGIN
    CREATE TYPE "ConversationChannel" AS ENUM ('email', 'sms', 'whatsapp', 'chat', 'facebook', 'instagram', 'telegram', 'line', 'api');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TYPE "ConversationChannel" ADD VALUE IF NOT EXISTS 'facebook';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TYPE "ConversationChannel" ADD VALUE IF NOT EXISTS 'instagram';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TYPE "ConversationChannel" ADD VALUE IF NOT EXISTS 'telegram';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TYPE "ConversationChannel" ADD VALUE IF NOT EXISTS 'line';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TYPE "ConversationChannel" ADD VALUE IF NOT EXISTS 'api';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "ExternalProvider" AS ENUM ('chatwoot');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "ChatwootConnectionStatus" AS ENUM ('active', 'error', 'disconnected', 'pending');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "ChatwootInboxType" AS ENUM ('web_widget', 'api', 'email', 'facebook', 'twitter', 'telegram', 'whatsapp', 'sms', 'line', 'instagram');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ============================================
-- CONVERSATIONS TABLE (with Chatwoot fields)
-- ============================================

CREATE TABLE IF NOT EXISTS "conversations" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "contact_id" UUID,
    "assigned_to" UUID,
    "channel" "ConversationChannel" NOT NULL DEFAULT 'email',
    "status" "ConversationStatus" NOT NULL DEFAULT 'open',
    "subject" TEXT,
    "last_message_at" TIMESTAMP(3),
    "external_provider" "ExternalProvider",
    "external_conversation_id" TEXT,
    "external_inbox_id" TEXT,
    "chatwoot_connection_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

DO $$ BEGIN
    ALTER TABLE "conversations" ADD CONSTRAINT "conversations_tenant_id_fkey"
        FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "conversations" ADD CONSTRAINT "conversations_contact_id_fkey"
        FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "conversations" ADD CONSTRAINT "conversations_assigned_to_fkey"
        FOREIGN KEY ("assigned_to") REFERENCES "users"("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Add Chatwoot columns if table already exists without them
DO $$ BEGIN
    ALTER TABLE "conversations" ADD COLUMN "external_provider" "ExternalProvider";
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "conversations" ADD COLUMN "external_conversation_id" TEXT;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "conversations" ADD COLUMN "external_inbox_id" TEXT;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "conversations" ADD COLUMN "chatwoot_connection_id" UUID;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- ============================================
-- MESSAGES TABLE (with Chatwoot fields)
-- ============================================

CREATE TABLE IF NOT EXISTS "messages" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "conversation_id" UUID NOT NULL,
    "sender_id" UUID,
    "direction" "MessageDirection" NOT NULL,
    "content" TEXT,
    "html_content" TEXT,
    "metadata" JSONB,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "external_message_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

DO $$ BEGIN
    ALTER TABLE "messages" ADD CONSTRAINT "messages_conversation_id_fkey"
        FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "messages" ADD CONSTRAINT "messages_sender_id_fkey"
        FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Add Chatwoot column if table already exists without it
DO $$ BEGIN
    ALTER TABLE "messages" ADD COLUMN "external_message_id" TEXT;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- ============================================
-- CHATWOOT TABLES
-- ============================================

CREATE TABLE IF NOT EXISTS "chatwoot_connections" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "base_url" TEXT NOT NULL,
    "account_id" INTEGER NOT NULL,
    "api_access_token" TEXT NOT NULL,
    "webhook_secret" TEXT,
    "webhook_url" TEXT,
    "webhook_configured" BOOLEAN NOT NULL DEFAULT false,
    "status" "ChatwootConnectionStatus" NOT NULL DEFAULT 'pending',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_sync_at" TIMESTAMP(3),
    "last_error" TEXT,
    "error_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,

    CONSTRAINT "chatwoot_connections_tenant_id_fkey"
        FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

DO $$ BEGIN
    ALTER TABLE "chatwoot_connections" ADD CONSTRAINT "chatwoot_connections_tenant_id_key" UNIQUE ("tenant_id");
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "chatwoot_connections" ADD CONSTRAINT "chatwoot_connections_tenant_id_account_id_key" UNIQUE ("tenant_id", "account_id");
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "chatwoot_inboxes" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "connection_id" UUID NOT NULL,
    "external_inbox_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "channel_type" "ChatwootInboxType" NOT NULL,
    "channel_identifier" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "config" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "auto_assign" BOOLEAN NOT NULL DEFAULT false,
    "default_assignee_id" UUID,
    "last_message_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chatwoot_inboxes_connection_id_fkey"
        FOREIGN KEY ("connection_id") REFERENCES "chatwoot_connections"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

DO $$ BEGIN
    ALTER TABLE "chatwoot_inboxes" ADD CONSTRAINT "chatwoot_inboxes_connection_id_external_inbox_id_key"
        UNIQUE ("connection_id", "external_inbox_id");
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Add FK for chatwoot_connection_id in conversations
DO $$ BEGIN
    ALTER TABLE "conversations"
        ADD CONSTRAINT "conversations_chatwoot_connection_id_fkey"
        FOREIGN KEY ("chatwoot_connection_id") REFERENCES "chatwoot_connections"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ============================================
-- INDEXES
-- ============================================

CREATE INDEX IF NOT EXISTS "tenants_slug_idx" ON "tenants"("slug");
CREATE INDEX IF NOT EXISTS "users_email_idx" ON "users"("email");
CREATE INDEX IF NOT EXISTS "contacts_tenant_id_idx" ON "contacts"("tenant_id");
CREATE INDEX IF NOT EXISTS "conversations_tenant_id_idx" ON "conversations"("tenant_id");
CREATE INDEX IF NOT EXISTS "conversations_contact_id_idx" ON "conversations"("contact_id");
CREATE INDEX IF NOT EXISTS "messages_conversation_id_idx" ON "messages"("conversation_id");
CREATE INDEX IF NOT EXISTS "chatwoot_connections_tenant_id_status_idx" ON "chatwoot_connections"("tenant_id", "status");
CREATE INDEX IF NOT EXISTS "chatwoot_inboxes_connection_id_idx" ON "chatwoot_inboxes"("connection_id");
CREATE INDEX IF NOT EXISTS "conversations_external_conversation_id_idx" ON "conversations"("external_conversation_id");
CREATE INDEX IF NOT EXISTS "messages_external_message_id_idx" ON "messages"("external_message_id");

CREATE UNIQUE INDEX IF NOT EXISTS "conversations_tenant_external_provider_external_id_key"
    ON "conversations"("tenant_id", "external_provider", "external_conversation_id")
    WHERE "external_provider" IS NOT NULL AND "external_conversation_id" IS NOT NULL;
