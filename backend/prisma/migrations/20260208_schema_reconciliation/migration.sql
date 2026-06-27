-- Schema Reconciliation Migration
-- This migration reconciles database drift with the Prisma schema
-- Generated: 2026-02-08
--
-- IMPORTANT: This migration includes:
-- 1. New contact fields for tenants and branches (phone, support_email, billing_email)
-- 2. Index renames to match schema conventions
-- 3. Column type and constraint changes
-- 4. vehicle_spotlights: renamed updated_at -> completed_at (data preserved via RENAME)

-- ============================================================================
-- Section 1: New Contact Fields (the actual feature we're adding)
-- ============================================================================

-- AlterTable
ALTER TABLE "branches" ADD COLUMN     "billing_email" TEXT,
ADD COLUMN     "support_email" TEXT;

-- AlterTable: product_variables (split RENAME CONSTRAINT from other alterations)
-- IDEMPOTENT: Constraint may already be named correctly on fresh databases
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'catalog_item_variables_pkey') THEN
    ALTER TABLE "product_variables" RENAME CONSTRAINT "catalog_item_variables_pkey" TO "product_variables_pkey";
  END IF;
END $$;
ALTER TABLE "product_variables" ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable: products (split RENAME CONSTRAINT from other alterations)
-- IDEMPOTENT: Constraint may already be named correctly on fresh databases
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'catalog_items_pkey') THEN
    ALTER TABLE "products" RENAME CONSTRAINT "catalog_items_pkey" TO "products_pkey";
  END IF;
END $$;
ALTER TABLE "products" ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "promotions" ALTER COLUMN "code" SET DATA TYPE TEXT,
ALTER COLUMN "name" SET DATA TYPE TEXT,
ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "purchase_orders" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "quotes" ALTER COLUMN "last_price_change" SET DATA TYPE TIMESTAMP(3);

-- AlterTable
ALTER TABLE "scheduled_messages" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "smart_group_membership_cache" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "stock_counts" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "suppliers" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable (MODIFIED: Set default values before SET NOT NULL to handle existing nulls)
UPDATE "tenant_billing_settings" SET "payfast_enabled" = false WHERE "payfast_enabled" IS NULL;
UPDATE "tenant_billing_settings" SET "payfast_sandbox" = false WHERE "payfast_sandbox" IS NULL;
UPDATE "tenant_billing_settings" SET "native_payment_enabled" = false WHERE "native_payment_enabled" IS NULL;
ALTER TABLE "tenant_billing_settings" ALTER COLUMN "updated_at" DROP DEFAULT,
ALTER COLUMN "payfast_enabled" SET NOT NULL,
ALTER COLUMN "payfast_sandbox" SET NOT NULL,
ALTER COLUMN "native_payment_enabled" SET NOT NULL;

-- AlterTable
ALTER TABLE "tenants" ADD COLUMN     "billing_email" TEXT,
ADD COLUMN     "phone" TEXT,
ADD COLUMN     "support_email" TEXT;

-- AlterTable (MODIFIED: Set defaults before SET NOT NULL to handle existing nulls)
UPDATE "test_drives" SET "status" = 'SCHEDULED' WHERE "status" IS NULL;
UPDATE "test_drives" SET "duration" = 60 WHERE "duration" IS NULL;
UPDATE "test_drives" SET "timezone" = 'Africa/Johannesburg' WHERE "timezone" IS NULL;
UPDATE "test_drives" SET "booked_via_public_link" = false WHERE "booked_via_public_link" IS NULL;
UPDATE "test_drives" SET "created_at" = NOW() WHERE "created_at" IS NULL;
UPDATE "test_drives" SET "updated_at" = NOW() WHERE "updated_at" IS NULL;
ALTER TABLE "test_drives" ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "status" SET NOT NULL,
ALTER COLUMN "start_time" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "end_time" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "duration" SET NOT NULL,
ALTER COLUMN "timezone" SET NOT NULL,
ALTER COLUMN "timezone" SET DATA TYPE TEXT,
ALTER COLUMN "guest_name" SET DATA TYPE TEXT,
ALTER COLUMN "guest_email" SET DATA TYPE TEXT,
ALTER COLUMN "guest_phone" SET DATA TYPE TEXT,
ALTER COLUMN "cancel_token" SET DATA TYPE TEXT,
ALTER COLUMN "reschedule_token" SET DATA TYPE TEXT,
ALTER COLUMN "cancelled_at" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "reminder_24h_sent_at" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "reminder_1h_sent_at" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "booked_via_public_link" SET NOT NULL,
ALTER COLUMN "created_at" SET NOT NULL,
ALTER COLUMN "created_at" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "updated_at" SET NOT NULL,
ALTER COLUMN "updated_at" DROP DEFAULT,
ALTER COLUMN "updated_at" SET DATA TYPE TIMESTAMP(3);

-- AlterTable
ALTER TABLE "two_factor_auth" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "user_notification_preferences" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "user_preferences" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "vehicle_market_comparisons" ALTER COLUMN "price_deviation" SET DATA TYPE DECIMAL(5,2);

-- AlterTable (MODIFIED: Use RENAME instead of DROP/ADD to preserve data)
-- IDEMPOTENT: Column may already be named correctly on fresh databases
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'vehicle_spotlights' AND column_name = 'updated_at'
  ) THEN
    ALTER TABLE "vehicle_spotlights" RENAME COLUMN "updated_at" TO "completed_at";
  END IF;
END $$;

-- CreateIndex (IF NOT EXISTS to be idempotent)
CREATE UNIQUE INDEX IF NOT EXISTS "suppliers_tenant_id_code_key" ON "suppliers"("tenant_id", "code");

-- RenameForeignKey
-- IDEMPOTENT: FK may already be named correctly on fresh databases
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'catalog_items_tenant_id_fkey') THEN
    ALTER TABLE "products" RENAME CONSTRAINT "catalog_items_tenant_id_fkey" TO "products_tenant_id_fkey";
  END IF;
END $$;

-- RenameIndex (wrapped in DO blocks for idempotency - indexes may already have correct names)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'deal_assignees_deal_user_unique') THEN
    ALTER INDEX "deal_assignees_deal_user_unique" RENAME TO "deal_assignees_deal_id_user_id_key";
  END IF;
END $$;

-- ============================================================================
-- IDEMPOTENT INDEX RENAMES
-- These indexes may already have correct names on fresh databases.
-- Using DO blocks to check existence before renaming.
-- ============================================================================

DO $$
DECLARE
  index_renames TEXT[][] := ARRAY[
    ['idx_deal_assignees_deal_id', 'deal_assignees_deal_id_idx'],
    ['idx_deal_assignees_user_id', 'deal_assignees_user_id_idx'],
    ['deal_contacts_deal_contact_unique', 'deal_contacts_deal_id_contact_id_key'],
    ['idx_deal_contacts_contact_id', 'deal_contacts_contact_id_idx'],
    ['idx_deal_contacts_deal_id', 'deal_contacts_deal_id_idx'],
    ['deal_fi_product_claims_tenant_date_idx', 'deal_fi_product_claims_tenant_id_claim_date_idx'],
    ['deal_fi_product_claims_tenant_product_idx', 'deal_fi_product_claims_tenant_id_deal_fi_product_id_idx'],
    ['deal_fi_product_claims_tenant_status_idx', 'deal_fi_product_claims_tenant_id_status_idx'],
    ['deal_fi_products_tenant_branch_idx', 'deal_fi_products_tenant_id_branch_id_idx'],
    ['deal_fi_products_tenant_branch_status_sold_idx', 'deal_fi_products_tenant_id_branch_id_status_sold_at_idx'],
    ['deal_fi_products_tenant_commission_status_idx', 'deal_fi_products_tenant_id_commission_status_idx'],
    ['deal_fi_products_tenant_deal_idx', 'deal_fi_products_tenant_id_deal_id_idx'],
    ['deal_fi_products_tenant_product_idx', 'deal_fi_products_tenant_id_fi_product_id_idx'],
    ['deal_fi_products_tenant_sold_at_idx', 'deal_fi_products_tenant_id_sold_at_idx'],
    ['deal_fi_products_tenant_soldby_sold_idx', 'deal_fi_products_tenant_id_sold_by_user_id_sold_at_idx'],
    ['deal_fi_products_tenant_status_idx', 'deal_fi_products_tenant_id_status_idx'],
    ['deal_fi_products_tenant_type_sold_idx', 'deal_fi_products_tenant_id_product_type_sold_at_idx'],
    ['deals_branchId_idx', 'deals_branch_id_idx'],
    ['deals_vehicleId_idx', 'deals_vehicle_id_idx'],
    ['fi_product_branch_overrides_unique_idx', 'fi_product_branch_overrides_tenant_id_branch_id_fi_product__key'],
    ['fi_product_categories_tenant_active_idx', 'fi_product_categories_tenant_id_is_active_idx'],
    ['fi_products_tenant_category_active_idx', 'fi_products_tenant_id_category_id_is_active_idx'],
    ['fi_products_tenant_provider_idx', 'fi_products_tenant_id_provider_id_idx'],
    ['fi_products_tenant_type_active_idx', 'fi_products_tenant_id_type_is_active_idx'],
    ['fi_providers_tenant_active_idx', 'fi_providers_tenant_id_is_active_idx'],
    ['idx_finance_applications_deal_id', 'finance_applications_deal_id_idx'],
    ['idx_finance_applications_tenant_deal', 'finance_applications_tenant_id_deal_id_idx'],
    ['idx_finance_applications_tenant_id', 'finance_applications_tenant_id_idx'],
    ['idx_mh_agent_runs_tenant_agent', 'marketing_hub_agent_runs_tenant_id_agent_id_created_at_idx'],
    ['idx_mh_agent_runs_tenant_branch', 'marketing_hub_agent_runs_tenant_id_branch_id_created_at_idx'],
    ['idx_mh_agent_runs_tenant_status', 'marketing_hub_agent_runs_tenant_id_status_idx'],
    ['idx_mh_feedback_entity', 'marketing_hub_feedback_events_entity_type_entity_id_idx'],
    ['idx_mh_feedback_tenant_recorded', 'marketing_hub_feedback_events_tenant_id_recorded_at_idx'],
    ['idx_mh_feedback_tenant_type', 'marketing_hub_feedback_events_tenant_id_type_idx'],
    ['idx_mh_schedules_active_next', 'marketing_hub_report_schedules_is_active_next_run_at_idx'],
    ['idx_mh_schedules_tenant', 'marketing_hub_report_schedules_tenant_id_idx'],
    ['idx_mh_reports_tenant_generated', 'marketing_hub_reports_tenant_id_generated_at_idx'],
    ['idx_mh_reports_tenant_template', 'marketing_hub_reports_tenant_id_template_id_idx'],
    ['promotion_usages_tenant_contact_idx', 'promotion_usages_tenant_id_contact_id_idx'],
    ['idx_social_posts_main_campaign_id', 'social_posts_main_campaign_id_idx']
  ];
  old_name TEXT;
  new_name TEXT;
BEGIN
  FOR i IN 1..array_length(index_renames, 1) LOOP
    old_name := index_renames[i][1];
    new_name := index_renames[i][2];
    IF EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = old_name) THEN
      EXECUTE format('ALTER INDEX %I RENAME TO %I', old_name, new_name);
    END IF;
  END LOOP;
END $$;

-- Test drives index renames (idempotent)
DO $$
DECLARE
  test_drive_renames TEXT[][] := ARRAY[
    ['idx_test_drives_branch', 'test_drives_branch_id_idx'],
    ['idx_test_drives_contact', 'test_drives_contact_id_idx'],
    ['idx_test_drives_sales_rep', 'test_drives_sales_rep_id_idx'],
    ['idx_test_drives_tenant', 'test_drives_tenant_id_idx'],
    ['idx_test_drives_tenant_branch_status', 'test_drives_tenant_id_branch_id_status_idx'],
    ['idx_test_drives_tenant_start', 'test_drives_tenant_id_start_time_idx'],
    ['idx_test_drives_vehicle', 'test_drives_vehicle_id_idx']
  ];
  old_name TEXT;
  new_name TEXT;
BEGIN
  FOR i IN 1..array_length(test_drive_renames, 1) LOOP
    old_name := test_drive_renames[i][1];
    new_name := test_drive_renames[i][2];
    IF EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = old_name) THEN
      EXECUTE format('ALTER INDEX %I RENAME TO %I', old_name, new_name);
    END IF;
  END LOOP;
END $$;

