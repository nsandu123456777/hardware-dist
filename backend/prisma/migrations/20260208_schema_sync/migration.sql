-- Schema Sync Migration
-- This migration reconciles the database with schema.prisma
-- All statements use IF EXISTS/IF NOT EXISTS for safety

-- ============================================================================
-- 1. Drop orphaned enums (exist in DB but not in schema)
-- ============================================================================

DROP TYPE IF EXISTS "finance_application_status";
DROP TYPE IF EXISTS "finance_type";

-- ============================================================================
-- 2. Add missing indexes (safe - IF NOT EXISTS)
-- ============================================================================

CREATE INDEX IF NOT EXISTS "agent_conversations_context_type_context_id_idx" 
  ON "agent_conversations"("context_type", "context_id");

CREATE INDEX IF NOT EXISTS "ai_generations_created_at_idx" 
  ON "ai_generations"("created_at");

CREATE INDEX IF NOT EXISTS "ai_usage_tenant_id_idx" 
  ON "ai_usage"("tenant_id");

CREATE INDEX IF NOT EXISTS "automation_executions_executed_at_idx" 
  ON "automation_executions"("executed_at");

CREATE INDEX IF NOT EXISTS "contacts_tenant_id_email_normalized_idx" 
  ON "contacts"("tenant_id", "email_normalized");

CREATE INDEX IF NOT EXISTS "contacts_tenant_id_phone_normalized_idx" 
  ON "contacts"("tenant_id", "phone_normalized");

CREATE INDEX IF NOT EXISTS "contacts_tenant_id_mobile_normalized_idx" 
  ON "contacts"("tenant_id", "mobile_normalized");

CREATE INDEX IF NOT EXISTS "conversations_sender_phone_idx" 
  ON "conversations"("sender_phone");

CREATE INDEX IF NOT EXISTS "finance_applications_tenant_id_status_idx" 
  ON "finance_applications"("tenant_id", "status");

CREATE INDEX IF NOT EXISTS "group_automations_tenant_id_is_active_idx" 
  ON "group_automations"("tenant_id", "is_active");

CREATE INDEX IF NOT EXISTS "market_listings_tenant_id_make_model_year_idx" 
  ON "market_listings"("tenant_id", "make", "model", "year");

CREATE INDEX IF NOT EXISTS "market_listings_make_model_year_price_idx" 
  ON "market_listings"("make", "model", "year", "price");

CREATE INDEX IF NOT EXISTS "market_listings_scraped_at_idx" 
  ON "market_listings"("scraped_at");

CREATE INDEX IF NOT EXISTS "market_listings_expires_at_is_active_idx" 
  ON "market_listings"("expires_at", "is_active");

CREATE INDEX IF NOT EXISTS "vehicle_market_comparisons_tenant_id_vehicle_id_idx" 
  ON "vehicle_market_comparisons"("tenant_id", "vehicle_id");

CREATE INDEX IF NOT EXISTS "vehicle_market_comparisons_vehicle_id_compared_at_idx" 
  ON "vehicle_market_comparisons"("vehicle_id", "compared_at");

-- ============================================================================
-- 3. Add missing unique constraints (with conflict handling)
-- ============================================================================

-- These may already exist with different names, so we handle errors
DO $$ 
BEGIN
  -- fi_product_categories unique constraint
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'fi_product_categories_tenant_id_name_key'
  ) THEN
    BEGIN
      ALTER TABLE "fi_product_categories" 
        ADD CONSTRAINT "fi_product_categories_tenant_id_name_key" 
        UNIQUE ("tenant_id", "name");
    EXCEPTION WHEN duplicate_table THEN NULL;
    END;
  END IF;

  -- fi_products unique constraint
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'fi_products_tenant_id_code_key'
  ) THEN
    BEGIN
      ALTER TABLE "fi_products" 
        ADD CONSTRAINT "fi_products_tenant_id_code_key" 
        UNIQUE ("tenant_id", "code");
    EXCEPTION WHEN duplicate_table THEN NULL;
    END;
  END IF;

  -- fi_providers unique constraint
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'fi_providers_tenant_id_name_key'
  ) THEN
    BEGIN
      ALTER TABLE "fi_providers" 
        ADD CONSTRAINT "fi_providers_tenant_id_name_key" 
        UNIQUE ("tenant_id", "name");
    EXCEPTION WHEN duplicate_table THEN NULL;
    END;
  END IF;

  -- scheduled_messages unique constraint
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'scheduled_messages_message_id_key'
  ) THEN
    BEGIN
      ALTER TABLE "scheduled_messages" 
        ADD CONSTRAINT "scheduled_messages_message_id_key" 
        UNIQUE ("message_id");
    EXCEPTION WHEN duplicate_table THEN NULL;
    END;
  END IF;

  -- suppliers unique constraint
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'suppliers_tenant_id_code_key'
  ) THEN
    BEGIN
      ALTER TABLE "suppliers" 
        ADD CONSTRAINT "suppliers_tenant_id_code_key" 
        UNIQUE ("tenant_id", "code");
    EXCEPTION WHEN duplicate_table THEN NULL;
    END;
  END IF;
END $$;

-- ============================================================================
-- 4. Add missing foreign keys (with DO blocks for safety)
-- ============================================================================

DO $$ 
BEGIN
  -- automotive_positions -> automotive_departments
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'automotive_positions_department_id_fkey'
  ) THEN
    ALTER TABLE "automotive_positions" 
      ADD CONSTRAINT "automotive_positions_department_id_fkey" 
      FOREIGN KEY ("department_id") REFERENCES "automotive_departments"("id") 
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  -- campaigns -> email_templates
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'campaigns_template_id_fkey'
  ) THEN
    ALTER TABLE "campaigns" 
      ADD CONSTRAINT "campaigns_template_id_fkey" 
      FOREIGN KEY ("template_id") REFERENCES "email_templates"("id") 
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  -- chatwoot_inboxes -> automotive_departments
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chatwoot_inboxes_department_id_fkey'
  ) THEN
    ALTER TABLE "chatwoot_inboxes" 
      ADD CONSTRAINT "chatwoot_inboxes_department_id_fkey" 
      FOREIGN KEY ("department_id") REFERENCES "automotive_departments"("id") 
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  -- conversations -> automotive_departments
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'conversations_department_id_fkey'
  ) THEN
    ALTER TABLE "conversations" 
      ADD CONSTRAINT "conversations_department_id_fkey" 
      FOREIGN KEY ("department_id") REFERENCES "automotive_departments"("id") 
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  -- email_connections -> automotive_departments
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'email_connections_department_id_fkey'
  ) THEN
    ALTER TABLE "email_connections" 
      ADD CONSTRAINT "email_connections_department_id_fkey" 
      FOREIGN KEY ("department_id") REFERENCES "automotive_departments"("id") 
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  -- deal_contacts foreign keys
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'deal_contacts_deal_id_fkey'
  ) THEN
    ALTER TABLE "deal_contacts" 
      ADD CONSTRAINT "deal_contacts_deal_id_fkey" 
      FOREIGN KEY ("deal_id") REFERENCES "deals"("id") 
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'deal_contacts_contact_id_fkey'
  ) THEN
    ALTER TABLE "deal_contacts" 
      ADD CONSTRAINT "deal_contacts_contact_id_fkey" 
      FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") 
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  -- deal_assignees foreign keys
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'deal_assignees_deal_id_fkey'
  ) THEN
    ALTER TABLE "deal_assignees" 
      ADD CONSTRAINT "deal_assignees_deal_id_fkey" 
      FOREIGN KEY ("deal_id") REFERENCES "deals"("id") 
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'deal_assignees_user_id_fkey'
  ) THEN
    ALTER TABLE "deal_assignees" 
      ADD CONSTRAINT "deal_assignees_user_id_fkey" 
      FOREIGN KEY ("user_id") REFERENCES "users"("id") 
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  -- quotes -> invoices
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'quotes_invoice_id_fkey'
  ) THEN
    ALTER TABLE "quotes" 
      ADD CONSTRAINT "quotes_invoice_id_fkey" 
      FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") 
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  -- social_posts -> campaigns
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'social_posts_main_campaign_id_fkey'
  ) THEN
    ALTER TABLE "social_posts" 
      ADD CONSTRAINT "social_posts_main_campaign_id_fkey" 
      FOREIGN KEY ("main_campaign_id") REFERENCES "campaigns"("id") 
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  -- finance_applications foreign keys
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'finance_applications_deal_id_fkey'
  ) THEN
    ALTER TABLE "finance_applications" 
      ADD CONSTRAINT "finance_applications_deal_id_fkey" 
      FOREIGN KEY ("deal_id") REFERENCES "deals"("id") 
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'finance_applications_tenant_id_fkey'
  ) THEN
    ALTER TABLE "finance_applications" 
      ADD CONSTRAINT "finance_applications_tenant_id_fkey" 
      FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") 
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'finance_applications_created_by_fkey'
  ) THEN
    ALTER TABLE "finance_applications" 
      ADD CONSTRAINT "finance_applications_created_by_fkey" 
      FOREIGN KEY ("created_by") REFERENCES "users"("id") 
      ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

END $$;

-- ============================================================================
-- 5. Note: Index renames are skipped (cosmetic only, risky to change)
-- ============================================================================

-- The following index name differences exist but are NOT being changed:
-- - idx_deal_assignees_deal_id vs deal_assignees_deal_id_idx (same function)
-- - idx_test_drives_branch vs test_drives_branch_id_idx (same function)
-- etc.
-- These work identically, renaming would cause unnecessary risk.

