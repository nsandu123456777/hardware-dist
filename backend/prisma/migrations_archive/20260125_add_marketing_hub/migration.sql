-- Marketing Hub Tables Migration
-- This migration adds all Marketing Hub tables for the AI-powered closed-loop marketing system

-- CreateTable: marketing_hub_insights
CREATE TABLE IF NOT EXISTS "marketing_hub_insights" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "type" TEXT NOT NULL,
    "priority" TEXT NOT NULL DEFAULT 'medium',
    "status" TEXT NOT NULL DEFAULT 'new',
    "target_type" TEXT NOT NULL,
    "target_id" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "reasoning" TEXT,
    "confidence" DOUBLE PRECISION NOT NULL,
    "suggested_action" JSONB,
    "source_agent_id" TEXT NOT NULL,
    "source_run_id" TEXT,
    "data_points" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_at" TIMESTAMP(3),
    "reviewed_by" TEXT,
    "actioned_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3),
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "marketing_hub_insights_pkey" PRIMARY KEY ("id")
);

-- CreateTable: marketing_hub_promotional_offers
CREATE TABLE IF NOT EXISTS "marketing_hub_promotional_offers" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "target_audience" JSONB NOT NULL DEFAULT '{}',
    "target_vehicles" JSONB,
    "target_contacts" JSONB,
    "discount_type" TEXT,
    "discount_value" DECIMAL(10,2),
    "discount_percent" DECIMAL(5,2),
    "min_purchase" DECIMAL(10,2),
    "max_discount" DECIMAL(10,2),
    "valid_from" TIMESTAMP(3) NOT NULL,
    "valid_until" TIMESTAMP(3) NOT NULL,
    "terms_conditions" TEXT,
    "redemption_limit" INTEGER,
    "redemption_count" INTEGER NOT NULL DEFAULT 0,
    "source_insight_id" TEXT,
    "source_type" TEXT NOT NULL DEFAULT 'manual',
    "requires_approval" BOOLEAN NOT NULL DEFAULT false,
    "approved_at" TIMESTAMP(3),
    "approved_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "marketing_hub_promotional_offers_pkey" PRIMARY KEY ("id")
);

-- CreateTable: marketing_hub_creatives
CREATE TABLE IF NOT EXISTS "marketing_hub_creatives" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "promotional_offer_id" TEXT,
    "name" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "format" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "content" JSONB NOT NULL,
    "variants" JSONB NOT NULL DEFAULT '[]',
    "winning_variant_id" TEXT,
    "ai_model" TEXT,
    "ai_prompt_used" TEXT,
    "generation_params" JSONB,
    "brand_compliance_score" DOUBLE PRECISION,
    "brand_compliance_issues" JSONB,
    "compliance_checked_at" TIMESTAMP(3),
    "requires_approval" BOOLEAN NOT NULL DEFAULT true,
    "approved_at" TIMESTAMP(3),
    "approved_by" TEXT,
    "rejection_reason" TEXT,
    "total_sends" INTEGER NOT NULL DEFAULT 0,
    "total_opens" INTEGER NOT NULL DEFAULT 0,
    "total_clicks" INTEGER NOT NULL DEFAULT 0,
    "total_conversions" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "marketing_hub_creatives_pkey" PRIMARY KEY ("id")
);

-- CreateTable: marketing_hub_campaigns
CREATE TABLE IF NOT EXISTS "marketing_hub_campaigns" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "type" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "promotional_offer_id" TEXT,
    "creative_id" TEXT,
    "target_audience" JSONB NOT NULL,
    "estimated_reach" INTEGER,
    "scheduled_at" TIMESTAMP(3),
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "settings" JSONB NOT NULL DEFAULT '{}',
    "budget_limit" DECIMAL(10,2),
    "budget_spent" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "total_recipients" INTEGER NOT NULL DEFAULT 0,
    "total_sent" INTEGER NOT NULL DEFAULT 0,
    "total_delivered" INTEGER NOT NULL DEFAULT 0,
    "total_bounced" INTEGER NOT NULL DEFAULT 0,
    "total_opened" INTEGER NOT NULL DEFAULT 0,
    "total_clicked" INTEGER NOT NULL DEFAULT 0,
    "total_converted" INTEGER NOT NULL DEFAULT 0,
    "total_unsubscribed" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "marketing_hub_campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateTable: marketing_hub_campaign_recipients
CREATE TABLE IF NOT EXISTS "marketing_hub_campaign_recipients" (
    "id" TEXT NOT NULL,
    "campaign_id" TEXT NOT NULL,
    "contact_id" TEXT NOT NULL,
    "variant_id" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "sent_at" TIMESTAMP(3),
    "delivered_at" TIMESTAMP(3),
    "bounced_at" TIMESTAMP(3),
    "bounce_reason" TEXT,
    "opened_at" TIMESTAMP(3),
    "open_count" INTEGER NOT NULL DEFAULT 0,
    "clicked_at" TIMESTAMP(3),
    "click_count" INTEGER NOT NULL DEFAULT 0,
    "clicks" JSONB NOT NULL DEFAULT '[]',
    "converted_at" TIMESTAMP(3),
    "conversion_value" DECIMAL(10,2),
    "unsubscribed_at" TIMESTAMP(3),
    "unsubscribe_reason" TEXT,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marketing_hub_campaign_recipients_pkey" PRIMARY KEY ("id")
);

-- CreateTable: marketing_hub_inquiries
CREATE TABLE IF NOT EXISTS "marketing_hub_inquiries" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "source" TEXT NOT NULL,
    "source_id" TEXT,
    "channel" TEXT NOT NULL,
    "contact_id" TEXT,
    "contact_email" TEXT,
    "contact_phone" TEXT,
    "contact_name" TEXT,
    "vehicle_id" TEXT,
    "vehicle_interest" JSONB,
    "subject" TEXT,
    "message" TEXT NOT NULL,
    "raw_data" JSONB,
    "intent" TEXT,
    "intent_confidence" DOUBLE PRECISION,
    "sentiment" TEXT,
    "urgency" TEXT,
    "classification_model" TEXT,
    "classification_reasoning" TEXT,
    "status" TEXT NOT NULL DEFAULT 'new',
    "auto_responded" BOOLEAN NOT NULL DEFAULT false,
    "auto_response_id" TEXT,
    "assigned_to" TEXT,
    "assigned_at" TIMESTAMP(3),
    "resolved_at" TIMESTAMP(3),
    "resolved_by" TEXT,
    "resolution_notes" TEXT,
    "resolution_outcome" TEXT,
    "deal_id" TEXT,
    "converted_at" TIMESTAMP(3),
    "campaign_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "marketing_hub_inquiries_pkey" PRIMARY KEY ("id")
);

-- CreateTable: marketing_hub_email_logs
CREATE TABLE IF NOT EXISTS "marketing_hub_email_logs" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "campaign_id" TEXT,
    "recipient_id" TEXT,
    "message_id" TEXT NOT NULL,
    "recipients" TEXT[],
    "subject" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "sent_at" TIMESTAMP(3) NOT NULL,
    "delivered_at" TIMESTAMP(3),
    "bounced_at" TIMESTAMP(3),
    "bounce_type" TEXT,
    "bounce_sub_type" TEXT,
    "complained_at" TIMESTAMP(3),
    "opened_at" TIMESTAMP(3),
    "open_count" INTEGER NOT NULL DEFAULT 0,
    "clicked_at" TIMESTAMP(3),
    "click_count" INTEGER NOT NULL DEFAULT 0,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marketing_hub_email_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable: marketing_hub_ai_usage_logs
CREATE TABLE IF NOT EXISTS "marketing_hub_ai_usage_logs" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "component" TEXT NOT NULL,
    "operation" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "input_tokens" INTEGER NOT NULL,
    "output_tokens" INTEGER NOT NULL,
    "estimated_cost" DECIMAL(10,6) NOT NULL,
    "latency_ms" INTEGER NOT NULL,
    "success" BOOLEAN NOT NULL DEFAULT true,
    "error_message" TEXT,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marketing_hub_ai_usage_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable: marketing_hub_audit_logs
CREATE TABLE IF NOT EXISTS "marketing_hub_audit_logs" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "user_id" TEXT,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "details" JSONB NOT NULL DEFAULT '{}',
    "ip_address" TEXT,
    "user_agent" TEXT,
    "trace_id" TEXT,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marketing_hub_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable: marketing_hub_consents
CREATE TABLE IF NOT EXISTS "marketing_hub_consents" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "contact_id" TEXT NOT NULL,
    "consent_type" TEXT NOT NULL,
    "granted" BOOLEAN NOT NULL,
    "granted_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),
    "source" TEXT NOT NULL,
    "source_details" TEXT,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "marketing_hub_consents_pkey" PRIMARY KEY ("id")
);

-- CreateTable: marketing_hub_configs
CREATE TABLE IF NOT EXISTS "marketing_hub_configs" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "config" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "marketing_hub_configs_pkey" PRIMARY KEY ("id")
);

-- =====================================================
-- INDEXES
-- =====================================================

-- Indexes for marketing_hub_insights
CREATE INDEX IF NOT EXISTS "marketing_hub_insights_tenant_id_branch_id_status_idx" ON "marketing_hub_insights"("tenant_id", "branch_id", "status");
CREATE INDEX IF NOT EXISTS "marketing_hub_insights_tenant_id_type_priority_idx" ON "marketing_hub_insights"("tenant_id", "type", "priority");
CREATE INDEX IF NOT EXISTS "marketing_hub_insights_tenant_id_target_type_target_id_idx" ON "marketing_hub_insights"("tenant_id", "target_type", "target_id");

-- Indexes for marketing_hub_promotional_offers
CREATE INDEX IF NOT EXISTS "marketing_hub_promotional_offers_tenant_id_branch_id_status_idx" ON "marketing_hub_promotional_offers"("tenant_id", "branch_id", "status");
CREATE INDEX IF NOT EXISTS "marketing_hub_promotional_offers_tenant_id_type_idx" ON "marketing_hub_promotional_offers"("tenant_id", "type");
CREATE INDEX IF NOT EXISTS "marketing_hub_promotional_offers_valid_until_idx" ON "marketing_hub_promotional_offers"("valid_until");

-- Indexes for marketing_hub_creatives
CREATE INDEX IF NOT EXISTS "marketing_hub_creatives_tenant_id_branch_id_status_idx" ON "marketing_hub_creatives"("tenant_id", "branch_id", "status");
CREATE INDEX IF NOT EXISTS "marketing_hub_creatives_promotional_offer_id_idx" ON "marketing_hub_creatives"("promotional_offer_id");
CREATE INDEX IF NOT EXISTS "marketing_hub_creatives_tenant_id_channel_status_idx" ON "marketing_hub_creatives"("tenant_id", "channel", "status");

-- Indexes for marketing_hub_campaigns
CREATE INDEX IF NOT EXISTS "marketing_hub_campaigns_tenant_id_branch_id_status_idx" ON "marketing_hub_campaigns"("tenant_id", "branch_id", "status");
CREATE INDEX IF NOT EXISTS "marketing_hub_campaigns_scheduled_at_idx" ON "marketing_hub_campaigns"("scheduled_at");
CREATE INDEX IF NOT EXISTS "marketing_hub_campaigns_promotional_offer_id_idx" ON "marketing_hub_campaigns"("promotional_offer_id");
CREATE INDEX IF NOT EXISTS "marketing_hub_campaigns_creative_id_idx" ON "marketing_hub_campaigns"("creative_id");

-- Indexes for marketing_hub_campaign_recipients
CREATE INDEX IF NOT EXISTS "marketing_hub_campaign_recipients_contact_id_created_at_idx" ON "marketing_hub_campaign_recipients"("contact_id", "created_at" DESC);
CREATE INDEX IF NOT EXISTS "marketing_hub_campaign_recipients_campaign_id_status_idx" ON "marketing_hub_campaign_recipients"("campaign_id", "status");
CREATE INDEX IF NOT EXISTS "marketing_hub_campaign_recipients_campaign_id_variant_id_st_idx" ON "marketing_hub_campaign_recipients"("campaign_id", "variant_id", "status");

-- Indexes for marketing_hub_inquiries
CREATE INDEX IF NOT EXISTS "marketing_hub_inquiries_tenant_id_branch_id_status_idx" ON "marketing_hub_inquiries"("tenant_id", "branch_id", "status");
CREATE INDEX IF NOT EXISTS "marketing_hub_inquiries_tenant_id_source_created_at_idx" ON "marketing_hub_inquiries"("tenant_id", "source", "created_at" DESC);
CREATE INDEX IF NOT EXISTS "marketing_hub_inquiries_contact_id_idx" ON "marketing_hub_inquiries"("contact_id");
CREATE INDEX IF NOT EXISTS "marketing_hub_inquiries_vehicle_id_idx" ON "marketing_hub_inquiries"("vehicle_id");
CREATE INDEX IF NOT EXISTS "marketing_hub_inquiries_tenant_id_branch_id_urgency_created_idx" ON "marketing_hub_inquiries"("tenant_id", "branch_id", "urgency", "created_at");

-- Indexes for marketing_hub_email_logs
CREATE UNIQUE INDEX IF NOT EXISTS "marketing_hub_email_logs_message_id_key" ON "marketing_hub_email_logs"("message_id");
CREATE INDEX IF NOT EXISTS "marketing_hub_email_logs_tenant_id_branch_id_status_idx" ON "marketing_hub_email_logs"("tenant_id", "branch_id", "status");
CREATE INDEX IF NOT EXISTS "marketing_hub_email_logs_campaign_id_idx" ON "marketing_hub_email_logs"("campaign_id");
CREATE INDEX IF NOT EXISTS "marketing_hub_email_logs_message_id_idx" ON "marketing_hub_email_logs"("message_id");

-- Indexes for marketing_hub_ai_usage_logs
CREATE INDEX IF NOT EXISTS "marketing_hub_ai_usage_logs_tenant_id_branch_id_timestamp_idx" ON "marketing_hub_ai_usage_logs"("tenant_id", "branch_id", "timestamp");
CREATE INDEX IF NOT EXISTS "marketing_hub_ai_usage_logs_tenant_id_component_timestamp_idx" ON "marketing_hub_ai_usage_logs"("tenant_id", "component", "timestamp");

-- Indexes for marketing_hub_audit_logs
CREATE INDEX IF NOT EXISTS "marketing_hub_audit_logs_tenant_id_branch_id_timestamp_idx" ON "marketing_hub_audit_logs"("tenant_id", "branch_id", "timestamp");
CREATE INDEX IF NOT EXISTS "marketing_hub_audit_logs_tenant_id_entity_type_entity_id_idx" ON "marketing_hub_audit_logs"("tenant_id", "entity_type", "entity_id");
CREATE INDEX IF NOT EXISTS "marketing_hub_audit_logs_tenant_id_action_timestamp_idx" ON "marketing_hub_audit_logs"("tenant_id", "action", "timestamp");

-- Indexes for marketing_hub_consents
CREATE INDEX IF NOT EXISTS "marketing_hub_consents_tenant_id_consent_type_granted_idx" ON "marketing_hub_consents"("tenant_id", "consent_type", "granted");
CREATE UNIQUE INDEX IF NOT EXISTS "marketing_hub_consents_contact_id_tenant_id_consent_type_key" ON "marketing_hub_consents"("contact_id", "tenant_id", "consent_type");

-- Indexes for marketing_hub_configs
CREATE UNIQUE INDEX IF NOT EXISTS "marketing_hub_configs_tenant_id_branch_id_key" ON "marketing_hub_configs"("tenant_id", "branch_id");

-- =====================================================
-- FOREIGN KEYS
-- =====================================================

-- Foreign keys for marketing_hub_insights
ALTER TABLE "marketing_hub_insights" ADD CONSTRAINT "marketing_hub_insights_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "marketing_hub_insights" ADD CONSTRAINT "marketing_hub_insights_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "marketing_hub_insights" ADD CONSTRAINT "marketing_hub_insights_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Foreign keys for marketing_hub_promotional_offers
ALTER TABLE "marketing_hub_promotional_offers" ADD CONSTRAINT "marketing_hub_promotional_offers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "marketing_hub_promotional_offers" ADD CONSTRAINT "marketing_hub_promotional_offers_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "marketing_hub_promotional_offers" ADD CONSTRAINT "marketing_hub_promotional_offers_source_insight_id_fkey" FOREIGN KEY ("source_insight_id") REFERENCES "marketing_hub_insights"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "marketing_hub_promotional_offers" ADD CONSTRAINT "marketing_hub_promotional_offers_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "marketing_hub_promotional_offers" ADD CONSTRAINT "marketing_hub_promotional_offers_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Foreign keys for marketing_hub_creatives
ALTER TABLE "marketing_hub_creatives" ADD CONSTRAINT "marketing_hub_creatives_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "marketing_hub_creatives" ADD CONSTRAINT "marketing_hub_creatives_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "marketing_hub_creatives" ADD CONSTRAINT "marketing_hub_creatives_promotional_offer_id_fkey" FOREIGN KEY ("promotional_offer_id") REFERENCES "marketing_hub_promotional_offers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "marketing_hub_creatives" ADD CONSTRAINT "marketing_hub_creatives_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "marketing_hub_creatives" ADD CONSTRAINT "marketing_hub_creatives_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Foreign keys for marketing_hub_campaigns
ALTER TABLE "marketing_hub_campaigns" ADD CONSTRAINT "marketing_hub_campaigns_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "marketing_hub_campaigns" ADD CONSTRAINT "marketing_hub_campaigns_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "marketing_hub_campaigns" ADD CONSTRAINT "marketing_hub_campaigns_promotional_offer_id_fkey" FOREIGN KEY ("promotional_offer_id") REFERENCES "marketing_hub_promotional_offers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "marketing_hub_campaigns" ADD CONSTRAINT "marketing_hub_campaigns_creative_id_fkey" FOREIGN KEY ("creative_id") REFERENCES "marketing_hub_creatives"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "marketing_hub_campaigns" ADD CONSTRAINT "marketing_hub_campaigns_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Foreign keys for marketing_hub_campaign_recipients
ALTER TABLE "marketing_hub_campaign_recipients" ADD CONSTRAINT "marketing_hub_campaign_recipients_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "marketing_hub_campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "marketing_hub_campaign_recipients" ADD CONSTRAINT "marketing_hub_campaign_recipients_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Foreign keys for marketing_hub_inquiries
ALTER TABLE "marketing_hub_inquiries" ADD CONSTRAINT "marketing_hub_inquiries_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "marketing_hub_inquiries" ADD CONSTRAINT "marketing_hub_inquiries_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "marketing_hub_inquiries" ADD CONSTRAINT "marketing_hub_inquiries_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "marketing_hub_inquiries" ADD CONSTRAINT "marketing_hub_inquiries_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "marketing_hub_inquiries" ADD CONSTRAINT "marketing_hub_inquiries_assigned_to_fkey" FOREIGN KEY ("assigned_to") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "marketing_hub_inquiries" ADD CONSTRAINT "marketing_hub_inquiries_resolved_by_fkey" FOREIGN KEY ("resolved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "marketing_hub_inquiries" ADD CONSTRAINT "marketing_hub_inquiries_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "deals"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "marketing_hub_inquiries" ADD CONSTRAINT "marketing_hub_inquiries_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "marketing_hub_campaigns"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Foreign keys for marketing_hub_email_logs
ALTER TABLE "marketing_hub_email_logs" ADD CONSTRAINT "marketing_hub_email_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "marketing_hub_email_logs" ADD CONSTRAINT "marketing_hub_email_logs_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Foreign keys for marketing_hub_ai_usage_logs
ALTER TABLE "marketing_hub_ai_usage_logs" ADD CONSTRAINT "marketing_hub_ai_usage_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "marketing_hub_ai_usage_logs" ADD CONSTRAINT "marketing_hub_ai_usage_logs_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Foreign keys for marketing_hub_audit_logs
ALTER TABLE "marketing_hub_audit_logs" ADD CONSTRAINT "marketing_hub_audit_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "marketing_hub_audit_logs" ADD CONSTRAINT "marketing_hub_audit_logs_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "marketing_hub_audit_logs" ADD CONSTRAINT "marketing_hub_audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Foreign keys for marketing_hub_consents
ALTER TABLE "marketing_hub_consents" ADD CONSTRAINT "marketing_hub_consents_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "marketing_hub_consents" ADD CONSTRAINT "marketing_hub_consents_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Foreign keys for marketing_hub_configs
ALTER TABLE "marketing_hub_configs" ADD CONSTRAINT "marketing_hub_configs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "marketing_hub_configs" ADD CONSTRAINT "marketing_hub_configs_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- =====================================================
-- GIN INDEXES FOR JSONB COLUMNS (for efficient JSON queries)
-- =====================================================

CREATE INDEX IF NOT EXISTS "marketing_hub_insights_suggested_action_gin" ON "marketing_hub_insights" USING GIN ("suggested_action");
CREATE INDEX IF NOT EXISTS "marketing_hub_insights_data_points_gin" ON "marketing_hub_insights" USING GIN ("data_points");

CREATE INDEX IF NOT EXISTS "marketing_hub_promotional_offers_target_audience_gin" ON "marketing_hub_promotional_offers" USING GIN ("target_audience");
CREATE INDEX IF NOT EXISTS "marketing_hub_promotional_offers_target_vehicles_gin" ON "marketing_hub_promotional_offers" USING GIN ("target_vehicles");

CREATE INDEX IF NOT EXISTS "marketing_hub_creatives_content_gin" ON "marketing_hub_creatives" USING GIN ("content");
CREATE INDEX IF NOT EXISTS "marketing_hub_creatives_variants_gin" ON "marketing_hub_creatives" USING GIN ("variants");

CREATE INDEX IF NOT EXISTS "marketing_hub_campaigns_target_audience_gin" ON "marketing_hub_campaigns" USING GIN ("target_audience");
CREATE INDEX IF NOT EXISTS "marketing_hub_campaigns_settings_gin" ON "marketing_hub_campaigns" USING GIN ("settings");

CREATE INDEX IF NOT EXISTS "marketing_hub_inquiries_raw_data_gin" ON "marketing_hub_inquiries" USING GIN ("raw_data");
CREATE INDEX IF NOT EXISTS "marketing_hub_inquiries_vehicle_interest_gin" ON "marketing_hub_inquiries" USING GIN ("vehicle_interest");

-- =====================================================
-- FULL-TEXT SEARCH INDEXES
-- =====================================================

CREATE INDEX IF NOT EXISTS "marketing_hub_insights_search_idx" ON "marketing_hub_insights" USING GIN (
    to_tsvector('english', title || ' ' || description)
);

CREATE INDEX IF NOT EXISTS "marketing_hub_inquiries_search_idx" ON "marketing_hub_inquiries" USING GIN (
    to_tsvector('english', COALESCE(subject, '') || ' ' || message)
);
