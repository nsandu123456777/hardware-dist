-- Migration: Add AI Marketing Command Center
-- Created: 2026-01-25
-- Description: Adds brand identity, AI generation, A/B testing, and agent conversation tables

-- =====================================================
-- BRAND IDENTITY & ASSETS
-- =====================================================

-- CreateTable: brand_identities
CREATE TABLE "brand_identities" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "logos" JSONB NOT NULL DEFAULT '{}',
    "colors" JSONB NOT NULL DEFAULT '{}',
    "typography" JSONB NOT NULL DEFAULT '{}',
    "voice" JSONB NOT NULL DEFAULT '{}',
    "email_signature" TEXT,
    "social_handles" JSONB,
    "legal_disclaimer" TEXT,
    "privacy_notice" TEXT,
    "branch_id" TEXT,
    "logo_analysis" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" TEXT NOT NULL,

    CONSTRAINT "brand_identities_pkey" PRIMARY KEY ("id")
);

-- CreateTable: brand_assets
CREATE TABLE "brand_assets" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "brand_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "file_url" TEXT NOT NULL,
    "thumbnail_url" TEXT,
    "file_size" INTEGER,
    "mime_type" TEXT,
    "metadata" JSONB,
    "tags" TEXT[],
    "dominant_colors" JSONB,
    "analysis" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" TEXT NOT NULL,

    CONSTRAINT "brand_assets_pkey" PRIMARY KEY ("id")
);

-- =====================================================
-- AI GENERATION & CREATIVE
-- =====================================================

-- CreateTable: ai_generations
CREATE TABLE "ai_generations" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "parameters" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "result" JSONB,
    "error" TEXT,
    "cost" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "tokens" INTEGER,
    "brand_id" TEXT,
    "brand_score" INTEGER,
    "campaign_id" TEXT,
    "vehicle_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" TEXT NOT NULL,

    CONSTRAINT "ai_generations_pkey" PRIMARY KEY ("id")
);

-- CreateTable: generated_assets
CREATE TABLE "generated_assets" (
    "id" TEXT NOT NULL,
    "generation_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "variant" INTEGER NOT NULL DEFAULT 0,
    "file_url" TEXT,
    "content" TEXT,
    "metadata" JSONB,
    "rating" INTEGER,
    "feedback" TEXT,
    "saved_to_library" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "generated_assets_pkey" PRIMARY KEY ("id")
);

-- =====================================================
-- VEHICLE SPOTLIGHT
-- =====================================================

-- CreateTable: vehicle_spotlights
CREATE TABLE "vehicle_spotlights" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "vehicle_id" TEXT NOT NULL,
    "brand_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "requested_outputs" TEXT[],
    "background_style" TEXT,
    "tone_style" TEXT,
    "generated_assets" JSONB NOT NULL DEFAULT '[]',
    "total_cost" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "brand_score" INTEGER,
    "download_url" TEXT,
    "expires_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" TEXT NOT NULL,

    CONSTRAINT "vehicle_spotlights_pkey" PRIMARY KEY ("id")
);

-- =====================================================
-- A/B TESTING
-- =====================================================

-- CreateTable: ab_tests
CREATE TABLE "ab_tests" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "campaign_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "hypothesis" TEXT,
    "primary_metric" TEXT NOT NULL,
    "secondary_metrics" TEXT[],
    "confidence_level" DECIMAL(3,2) NOT NULL DEFAULT 0.95,
    "duration_type" TEXT NOT NULL DEFAULT 'until_significance',
    "duration_value" INTEGER,
    "min_sample_size" INTEGER,
    "auto_select_winner" BOOLEAN NOT NULL DEFAULT false,
    "send_winner_to_remaining" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "winner_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" TEXT NOT NULL,

    CONSTRAINT "ab_tests_pkey" PRIMARY KEY ("id")
);

-- CreateTable: ab_test_variants
CREATE TABLE "ab_test_variants" (
    "id" TEXT NOT NULL,
    "test_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "is_control" BOOLEAN NOT NULL DEFAULT false,
    "percentage" INTEGER NOT NULL,
    "subject" TEXT,
    "preview_text" TEXT,
    "content" TEXT,
    "sent" INTEGER NOT NULL DEFAULT 0,
    "delivered" INTEGER NOT NULL DEFAULT 0,
    "opened" INTEGER NOT NULL DEFAULT 0,
    "clicked" INTEGER NOT NULL DEFAULT 0,
    "converted" INTEGER NOT NULL DEFAULT 0,
    "bounced" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ab_test_variants_pkey" PRIMARY KEY ("id")
);

-- =====================================================
-- AGENT CONVERSATIONS
-- =====================================================

-- CreateTable: agent_conversations
CREATE TABLE "agent_conversations" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "context_type" TEXT NOT NULL,
    "context_id" TEXT,
    "messages" JSONB NOT NULL DEFAULT '[]',
    "total_tokens" INTEGER NOT NULL DEFAULT 0,
    "total_cost" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "agent_conversations_pkey" PRIMARY KEY ("id")
);

-- =====================================================
-- AI USAGE TRACKING
-- =====================================================

-- CreateTable: ai_usage
CREATE TABLE "ai_usage" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "period_start" TIMESTAMP(3) NOT NULL,
    "period_end" TIMESTAMP(3) NOT NULL,
    "image_generations" INTEGER NOT NULL DEFAULT 0,
    "copy_generations" INTEGER NOT NULL DEFAULT 0,
    "agent_messages" INTEGER NOT NULL DEFAULT 0,
    "image_cost" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "copy_cost" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "agent_cost" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "total_cost" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_usage_pkey" PRIMARY KEY ("id")
);

-- =====================================================
-- ADD BRAND_ID TO EXISTING TABLES
-- =====================================================

-- Add brand_id to email_templates
ALTER TABLE "email_templates" ADD COLUMN IF NOT EXISTS "brand_id" TEXT;

-- Add brand_id to campaigns
ALTER TABLE "campaigns" ADD COLUMN IF NOT EXISTS "brand_id" TEXT;

-- =====================================================
-- INDEXES
-- =====================================================

-- brand_identities indexes
CREATE INDEX "brand_identities_tenant_id_idx" ON "brand_identities"("tenant_id");
CREATE INDEX "brand_identities_branch_id_idx" ON "brand_identities"("branch_id");
CREATE UNIQUE INDEX "brand_identities_tenant_id_name_key" ON "brand_identities"("tenant_id", "name");

-- brand_assets indexes
CREATE INDEX "brand_assets_tenant_id_idx" ON "brand_assets"("tenant_id");
CREATE INDEX "brand_assets_brand_id_idx" ON "brand_assets"("brand_id");
CREATE INDEX "brand_assets_type_idx" ON "brand_assets"("type");

-- ai_generations indexes
CREATE INDEX "ai_generations_tenant_id_idx" ON "ai_generations"("tenant_id");
CREATE INDEX "ai_generations_brand_id_idx" ON "ai_generations"("brand_id");
CREATE INDEX "ai_generations_campaign_id_idx" ON "ai_generations"("campaign_id");
CREATE INDEX "ai_generations_vehicle_id_idx" ON "ai_generations"("vehicle_id");
CREATE INDEX "ai_generations_type_idx" ON "ai_generations"("type");
CREATE INDEX "ai_generations_status_idx" ON "ai_generations"("status");

-- generated_assets indexes
CREATE INDEX "generated_assets_generation_id_idx" ON "generated_assets"("generation_id");

-- vehicle_spotlights indexes
CREATE INDEX "vehicle_spotlights_tenant_id_idx" ON "vehicle_spotlights"("tenant_id");
CREATE INDEX "vehicle_spotlights_vehicle_id_idx" ON "vehicle_spotlights"("vehicle_id");
CREATE INDEX "vehicle_spotlights_brand_id_idx" ON "vehicle_spotlights"("brand_id");
CREATE INDEX "vehicle_spotlights_status_idx" ON "vehicle_spotlights"("status");

-- ab_tests indexes
CREATE INDEX "ab_tests_tenant_id_idx" ON "ab_tests"("tenant_id");
CREATE INDEX "ab_tests_campaign_id_idx" ON "ab_tests"("campaign_id");
CREATE INDEX "ab_tests_status_idx" ON "ab_tests"("status");

-- ab_test_variants indexes
CREATE INDEX "ab_test_variants_test_id_idx" ON "ab_test_variants"("test_id");

-- agent_conversations indexes
CREATE INDEX "agent_conversations_tenant_id_idx" ON "agent_conversations"("tenant_id");
CREATE INDEX "agent_conversations_user_id_idx" ON "agent_conversations"("user_id");
CREATE INDEX "agent_conversations_context_type_idx" ON "agent_conversations"("context_type");

-- ai_usage indexes
CREATE UNIQUE INDEX "ai_usage_tenant_id_period_start_key" ON "ai_usage"("tenant_id", "period_start");

-- email_templates brand_id index
CREATE INDEX IF NOT EXISTS "email_templates_brand_id_idx" ON "email_templates"("brand_id");

-- campaigns brand_id index
CREATE INDEX IF NOT EXISTS "campaigns_brand_id_idx" ON "campaigns"("brand_id");

-- =====================================================
-- FOREIGN KEYS
-- =====================================================

-- brand_identities foreign keys
ALTER TABLE "brand_identities" ADD CONSTRAINT "brand_identities_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "brand_identities" ADD CONSTRAINT "brand_identities_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- brand_assets foreign keys
ALTER TABLE "brand_assets" ADD CONSTRAINT "brand_assets_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "brand_assets" ADD CONSTRAINT "brand_assets_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "brand_identities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ai_generations foreign keys
ALTER TABLE "ai_generations" ADD CONSTRAINT "ai_generations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ai_generations" ADD CONSTRAINT "ai_generations_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "brand_identities"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ai_generations" ADD CONSTRAINT "ai_generations_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ai_generations" ADD CONSTRAINT "ai_generations_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- generated_assets foreign keys
ALTER TABLE "generated_assets" ADD CONSTRAINT "generated_assets_generation_id_fkey" FOREIGN KEY ("generation_id") REFERENCES "ai_generations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- vehicle_spotlights foreign keys
ALTER TABLE "vehicle_spotlights" ADD CONSTRAINT "vehicle_spotlights_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "vehicle_spotlights" ADD CONSTRAINT "vehicle_spotlights_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "vehicle_spotlights" ADD CONSTRAINT "vehicle_spotlights_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "brand_identities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ab_tests foreign keys
ALTER TABLE "ab_tests" ADD CONSTRAINT "ab_tests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ab_tests" ADD CONSTRAINT "ab_tests_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ab_test_variants foreign keys
ALTER TABLE "ab_test_variants" ADD CONSTRAINT "ab_test_variants_test_id_fkey" FOREIGN KEY ("test_id") REFERENCES "ab_tests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- agent_conversations foreign keys
ALTER TABLE "agent_conversations" ADD CONSTRAINT "agent_conversations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ai_usage foreign keys
ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- email_templates brand_id foreign key
ALTER TABLE "email_templates" ADD CONSTRAINT "email_templates_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "brand_identities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- campaigns brand_id foreign key
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "brand_identities"("id") ON DELETE SET NULL ON UPDATE CASCADE;
