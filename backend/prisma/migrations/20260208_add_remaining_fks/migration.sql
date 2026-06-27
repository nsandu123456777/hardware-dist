-- Add remaining foreign key constraints
-- First, clean up orphan data, then add FKs

-- ============================================================================
-- 1. Clean up orphan data (set to NULL where referenced records don't exist)
-- ============================================================================

-- test_drives.created_by - set to NULL if user doesn't exist
UPDATE "test_drives" SET "created_by" = NULL 
WHERE "created_by" IS NOT NULL 
  AND "created_by" NOT IN (SELECT id FROM "users");

-- test_drives.sales_rep_id - set to NULL if user doesn't exist
UPDATE "test_drives" SET "sales_rep_id" = NULL 
WHERE "sales_rep_id" IS NOT NULL 
  AND "sales_rep_id" NOT IN (SELECT id FROM "users");

-- test_drives.contact_id - set to NULL if contact doesn't exist
UPDATE "test_drives" SET "contact_id" = NULL 
WHERE "contact_id" IS NOT NULL 
  AND "contact_id" NOT IN (SELECT id FROM "contacts");

-- test_drives.deal_id - set to NULL if deal doesn't exist
UPDATE "test_drives" SET "deal_id" = NULL 
WHERE "deal_id" IS NOT NULL 
  AND "deal_id" NOT IN (SELECT id FROM "deals");

-- deal_fi_products - clean orphans
UPDATE "deal_fi_products" SET "cancelled_by" = NULL 
WHERE "cancelled_by" IS NOT NULL 
  AND "cancelled_by" NOT IN (SELECT id FROM "users");

-- deal_fi_product_claims - clean orphans
UPDATE "deal_fi_product_claims" SET "resolved_by" = NULL 
WHERE "resolved_by" IS NOT NULL 
  AND "resolved_by" NOT IN (SELECT id FROM "users");

-- ============================================================================
-- 2. Add foreign key constraints
-- ============================================================================

DO $$ 
BEGIN
  -- deal_fi_product_claims
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'deal_fi_product_claims_tenant_id_fkey') THEN
    ALTER TABLE "deal_fi_product_claims" ADD CONSTRAINT "deal_fi_product_claims_tenant_id_fkey" 
      FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'deal_fi_product_claims_deal_fi_product_id_fkey') THEN
    ALTER TABLE "deal_fi_product_claims" ADD CONSTRAINT "deal_fi_product_claims_deal_fi_product_id_fkey" 
      FOREIGN KEY ("deal_fi_product_id") REFERENCES "deal_fi_products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'deal_fi_product_claims_created_by_fkey') THEN
    ALTER TABLE "deal_fi_product_claims" ADD CONSTRAINT "deal_fi_product_claims_created_by_fkey" 
      FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'deal_fi_product_claims_resolved_by_fkey') THEN
    ALTER TABLE "deal_fi_product_claims" ADD CONSTRAINT "deal_fi_product_claims_resolved_by_fkey" 
      FOREIGN KEY ("resolved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  -- deal_fi_products
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'deal_fi_products_tenant_id_fkey') THEN
    ALTER TABLE "deal_fi_products" ADD CONSTRAINT "deal_fi_products_tenant_id_fkey" 
      FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'deal_fi_products_deal_id_fkey') THEN
    ALTER TABLE "deal_fi_products" ADD CONSTRAINT "deal_fi_products_deal_id_fkey" 
      FOREIGN KEY ("deal_id") REFERENCES "deals"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'deal_fi_products_fi_product_id_fkey') THEN
    ALTER TABLE "deal_fi_products" ADD CONSTRAINT "deal_fi_products_fi_product_id_fkey" 
      FOREIGN KEY ("fi_product_id") REFERENCES "fi_products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'deal_fi_products_branch_id_fkey') THEN
    ALTER TABLE "deal_fi_products" ADD CONSTRAINT "deal_fi_products_branch_id_fkey" 
      FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'deal_fi_products_sold_by_user_id_fkey') THEN
    ALTER TABLE "deal_fi_products" ADD CONSTRAINT "deal_fi_products_sold_by_user_id_fkey" 
      FOREIGN KEY ("sold_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'deal_fi_products_created_by_fkey') THEN
    ALTER TABLE "deal_fi_products" ADD CONSTRAINT "deal_fi_products_created_by_fkey" 
      FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'deal_fi_products_cancelled_by_fkey') THEN
    ALTER TABLE "deal_fi_products" ADD CONSTRAINT "deal_fi_products_cancelled_by_fkey" 
      FOREIGN KEY ("cancelled_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  -- fi_product_branch_overrides
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fi_product_branch_overrides_tenant_id_fkey') THEN
    ALTER TABLE "fi_product_branch_overrides" ADD CONSTRAINT "fi_product_branch_overrides_tenant_id_fkey" 
      FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fi_product_branch_overrides_branch_id_fkey') THEN
    ALTER TABLE "fi_product_branch_overrides" ADD CONSTRAINT "fi_product_branch_overrides_branch_id_fkey" 
      FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fi_product_branch_overrides_fi_product_id_fkey') THEN
    ALTER TABLE "fi_product_branch_overrides" ADD CONSTRAINT "fi_product_branch_overrides_fi_product_id_fkey" 
      FOREIGN KEY ("fi_product_id") REFERENCES "fi_products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  -- fi_product_categories
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fi_product_categories_tenant_id_fkey') THEN
    ALTER TABLE "fi_product_categories" ADD CONSTRAINT "fi_product_categories_tenant_id_fkey" 
      FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  -- fi_products
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fi_products_tenant_id_fkey') THEN
    ALTER TABLE "fi_products" ADD CONSTRAINT "fi_products_tenant_id_fkey" 
      FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fi_products_category_id_fkey') THEN
    ALTER TABLE "fi_products" ADD CONSTRAINT "fi_products_category_id_fkey" 
      FOREIGN KEY ("category_id") REFERENCES "fi_product_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fi_products_provider_id_fkey') THEN
    ALTER TABLE "fi_products" ADD CONSTRAINT "fi_products_provider_id_fkey" 
      FOREIGN KEY ("provider_id") REFERENCES "fi_providers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fi_products_created_by_fkey') THEN
    ALTER TABLE "fi_products" ADD CONSTRAINT "fi_products_created_by_fkey" 
      FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  -- fi_providers
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fi_providers_tenant_id_fkey') THEN
    ALTER TABLE "fi_providers" ADD CONSTRAINT "fi_providers_tenant_id_fkey" 
      FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fi_providers_created_by_fkey') THEN
    ALTER TABLE "fi_providers" ADD CONSTRAINT "fi_providers_created_by_fkey" 
      FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  -- test_drives (using SET NULL for user refs to handle deleted users)
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'test_drives_tenant_id_fkey') THEN
    ALTER TABLE "test_drives" ADD CONSTRAINT "test_drives_tenant_id_fkey" 
      FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'test_drives_branch_id_fkey') THEN
    ALTER TABLE "test_drives" ADD CONSTRAINT "test_drives_branch_id_fkey" 
      FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'test_drives_vehicle_id_fkey') THEN
    ALTER TABLE "test_drives" ADD CONSTRAINT "test_drives_vehicle_id_fkey" 
      FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'test_drives_contact_id_fkey') THEN
    ALTER TABLE "test_drives" ADD CONSTRAINT "test_drives_contact_id_fkey" 
      FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'test_drives_sales_rep_id_fkey') THEN
    ALTER TABLE "test_drives" ADD CONSTRAINT "test_drives_sales_rep_id_fkey" 
      FOREIGN KEY ("sales_rep_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'test_drives_deal_id_fkey') THEN
    ALTER TABLE "test_drives" ADD CONSTRAINT "test_drives_deal_id_fkey" 
      FOREIGN KEY ("deal_id") REFERENCES "deals"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'test_drives_created_by_fkey') THEN
    ALTER TABLE "test_drives" ADD CONSTRAINT "test_drives_created_by_fkey"
      FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  -- marketing_hub tables
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketing_hub_insights_tenant_id_fkey') THEN
    ALTER TABLE "marketing_hub_insights" ADD CONSTRAINT "marketing_hub_insights_tenant_id_fkey" 
      FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketing_hub_promotional_offers_tenant_id_fkey') THEN
    ALTER TABLE "marketing_hub_promotional_offers" ADD CONSTRAINT "marketing_hub_promotional_offers_tenant_id_fkey" 
      FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketing_hub_creatives_tenant_id_fkey') THEN
    ALTER TABLE "marketing_hub_creatives" ADD CONSTRAINT "marketing_hub_creatives_tenant_id_fkey" 
      FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketing_hub_campaigns_tenant_id_fkey') THEN
    ALTER TABLE "marketing_hub_campaigns" ADD CONSTRAINT "marketing_hub_campaigns_tenant_id_fkey" 
      FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketing_hub_campaign_recipients_campaign_id_fkey') THEN
    ALTER TABLE "marketing_hub_campaign_recipients" ADD CONSTRAINT "marketing_hub_campaign_recipients_campaign_id_fkey" 
      FOREIGN KEY ("campaign_id") REFERENCES "marketing_hub_campaigns"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketing_hub_campaign_recipients_contact_id_fkey') THEN
    ALTER TABLE "marketing_hub_campaign_recipients" ADD CONSTRAINT "marketing_hub_campaign_recipients_contact_id_fkey" 
      FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketing_hub_inquiries_tenant_id_fkey') THEN
    ALTER TABLE "marketing_hub_inquiries" ADD CONSTRAINT "marketing_hub_inquiries_tenant_id_fkey" 
      FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketing_hub_email_logs_tenant_id_fkey') THEN
    ALTER TABLE "marketing_hub_email_logs" ADD CONSTRAINT "marketing_hub_email_logs_tenant_id_fkey" 
      FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketing_hub_ai_usage_logs_tenant_id_fkey') THEN
    ALTER TABLE "marketing_hub_ai_usage_logs" ADD CONSTRAINT "marketing_hub_ai_usage_logs_tenant_id_fkey" 
      FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketing_hub_audit_logs_tenant_id_fkey') THEN
    ALTER TABLE "marketing_hub_audit_logs" ADD CONSTRAINT "marketing_hub_audit_logs_tenant_id_fkey" 
      FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketing_hub_agent_runs_tenant_id_fkey') THEN
    ALTER TABLE "marketing_hub_agent_runs" ADD CONSTRAINT "marketing_hub_agent_runs_tenant_id_fkey" 
      FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketing_hub_agent_runs_branch_id_fkey') THEN
    ALTER TABLE "marketing_hub_agent_runs" ADD CONSTRAINT "marketing_hub_agent_runs_branch_id_fkey" 
      FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketing_hub_agent_runs_user_id_fkey') THEN
    ALTER TABLE "marketing_hub_agent_runs" ADD CONSTRAINT "marketing_hub_agent_runs_user_id_fkey" 
      FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketing_hub_consents_tenant_id_fkey') THEN
    ALTER TABLE "marketing_hub_consents" ADD CONSTRAINT "marketing_hub_consents_tenant_id_fkey" 
      FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketing_hub_consents_contact_id_fkey') THEN
    ALTER TABLE "marketing_hub_consents" ADD CONSTRAINT "marketing_hub_consents_contact_id_fkey" 
      FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketing_hub_configs_tenant_id_fkey') THEN
    ALTER TABLE "marketing_hub_configs" ADD CONSTRAINT "marketing_hub_configs_tenant_id_fkey" 
      FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketing_hub_feedback_events_tenant_id_fkey') THEN
    ALTER TABLE "marketing_hub_feedback_events" ADD CONSTRAINT "marketing_hub_feedback_events_tenant_id_fkey" 
      FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketing_hub_feedback_events_branch_id_fkey') THEN
    ALTER TABLE "marketing_hub_feedback_events" ADD CONSTRAINT "marketing_hub_feedback_events_branch_id_fkey" 
      FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketing_hub_reports_tenant_id_fkey') THEN
    ALTER TABLE "marketing_hub_reports" ADD CONSTRAINT "marketing_hub_reports_tenant_id_fkey" 
      FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketing_hub_reports_branch_id_fkey') THEN
    ALTER TABLE "marketing_hub_reports" ADD CONSTRAINT "marketing_hub_reports_branch_id_fkey" 
      FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketing_hub_report_schedules_tenant_id_fkey') THEN
    ALTER TABLE "marketing_hub_report_schedules" ADD CONSTRAINT "marketing_hub_report_schedules_tenant_id_fkey" 
      FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketing_hub_report_schedules_branch_id_fkey') THEN
    ALTER TABLE "marketing_hub_report_schedules" ADD CONSTRAINT "marketing_hub_report_schedules_branch_id_fkey" 
      FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

END $$;
