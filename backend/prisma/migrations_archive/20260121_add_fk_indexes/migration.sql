-- Add Missing Foreign Key Indexes
-- Based on DATABASE_SCHEMA_AUDIT.md findings
-- Adds 24 indexes across 16 models for production-ready performance

-- ============================================
-- Tenants & Users
-- ============================================

-- Tenant: Index on parent_tenant_id for hierarchy queries
CREATE INDEX IF NOT EXISTS "tenants_parent_tenant_id_idx" ON "tenants"("parent_tenant_id");

-- TenantUser: Index on role_id for permission checks
CREATE INDEX IF NOT EXISTS "tenant_users_role_id_idx" ON "tenant_users"("role_id");

-- RefreshToken: Index on user_id for token lookups
CREATE INDEX IF NOT EXISTS "refresh_tokens_user_id_idx" ON "refresh_tokens"("user_id");

-- ============================================
-- CRM Core
-- ============================================

-- Contact: Index on created_by for creator lookups
CREATE INDEX IF NOT EXISTS "contacts_created_by_idx" ON "contacts"("created_by");

-- Company: Index on created_by for creator lookups
CREATE INDEX IF NOT EXISTS "companies_created_by_idx" ON "companies"("created_by");

-- Deal: Multiple FK indexes for JOIN optimization
CREATE INDEX IF NOT EXISTS "deals_tenant_id_created_at_idx" ON "deals"("tenant_id", "created_at");
CREATE INDEX IF NOT EXISTS "deals_contact_id_idx" ON "deals"("contact_id");
CREATE INDEX IF NOT EXISTS "deals_company_id_idx" ON "deals"("company_id");
CREATE INDEX IF NOT EXISTS "deals_created_by_idx" ON "deals"("created_by");
CREATE INDEX IF NOT EXISTS "deals_product_id_idx" ON "deals"("product_id");

-- ============================================
-- Quotes & Invoices
-- ============================================

-- Quote: FK indexes for lookups
CREATE INDEX IF NOT EXISTS "quotes_company_id_idx" ON "quotes"("company_id");
CREATE INDEX IF NOT EXISTS "quotes_contact_id_idx" ON "quotes"("contact_id");
CREATE INDEX IF NOT EXISTS "quotes_template_id_idx" ON "quotes"("template_id");

-- QuoteTemplate: Index on creator
CREATE INDEX IF NOT EXISTS "quote_templates_created_by_idx" ON "quote_templates"("created_by");

-- Invoice: FK indexes
CREATE INDEX IF NOT EXISTS "invoices_deal_id_idx" ON "invoices"("deal_id");
CREATE INDEX IF NOT EXISTS "invoices_promotion_id_idx" ON "invoices"("promotion_id");
CREATE INDEX IF NOT EXISTS "invoices_template_id_idx" ON "invoices"("template_id");

-- ============================================
-- Conversations & Messages
-- ============================================

-- Conversation: FK indexes for connection lookups
CREATE INDEX IF NOT EXISTS "conversations_email_connection_id_idx" ON "conversations"("email_connection_id");
CREATE INDEX IF NOT EXISTS "conversations_chatwoot_connection_id_idx" ON "conversations"("chatwoot_connection_id");

-- Message: FK index and composite for message history
CREATE INDEX IF NOT EXISTS "messages_sent_by_idx" ON "messages"("sent_by");
CREATE INDEX IF NOT EXISTS "messages_conversation_id_created_at_idx" ON "messages"("conversation_id", "created_at");

-- ============================================
-- Email & Sequences
-- ============================================

-- EmailConnection: Index on user_id
CREATE INDEX IF NOT EXISTS "email_connections_user_id_idx" ON "email_connections"("user_id");

-- SequenceEmail: Index on step_id
CREATE INDEX IF NOT EXISTS "sequence_emails_step_id_idx" ON "sequence_emails"("step_id");

-- ============================================
-- Scheduler & Custom Fields
-- ============================================

-- MeetingType: Index on product_id for product lookups
CREATE INDEX IF NOT EXISTS "meeting_types_product_id_idx" ON "meeting_types"("product_id");

-- CrmCustomFieldDefinition: Index on creator
CREATE INDEX IF NOT EXISTS "crm_custom_field_definitions_created_by_idx" ON "crm_custom_field_definitions"("created_by");

-- PipelineFieldDefinition: Index on creator
CREATE INDEX IF NOT EXISTS "pipeline_field_definitions_created_by_idx" ON "pipeline_field_definitions"("created_by");
