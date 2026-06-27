-- Rollback: Product & Catalog Merge Migration
-- This migration reverses the merge and restores separate Products and CatalogItem systems.
--
-- WARNING: This will cause data loss. All data in the merged products table will be cleared.

-- ============================================
-- PHASE 1: Drop Foreign Key Constraints
-- ============================================

-- Drop FK from quote_line_items to products (merged)
ALTER TABLE "quote_line_items" DROP CONSTRAINT IF EXISTS "quote_line_items_product_id_fkey";

-- Drop FK from deals to products (merged)
ALTER TABLE "deals" DROP CONSTRAINT IF EXISTS "deals_product_id_fkey";

-- Drop FK from product_variables to products
ALTER TABLE "product_variables" DROP CONSTRAINT IF EXISTS "product_variables_product_id_fkey";

-- ============================================
-- PHASE 2: Clear Data
-- ============================================

-- Clear quote line items
TRUNCATE TABLE "quote_line_items" CASCADE;

-- Clear quotes
TRUNCATE TABLE "quotes" CASCADE;

-- Clear deals product reference
UPDATE "deals" SET "product_id" = NULL;

-- Clear merged products and variables
TRUNCATE TABLE "product_variables" CASCADE;
TRUNCATE TABLE "products" CASCADE;

-- ============================================
-- PHASE 3: Drop Indexes
-- ============================================

-- Drop merged products indexes
DROP INDEX IF EXISTS "products_tenant_id_idx";
DROP INDEX IF EXISTS "products_tenant_id_category_idx";
DROP INDEX IF EXISTS "products_tenant_id_is_active_idx";
DROP INDEX IF EXISTS "quote_line_items_product_id_idx";

-- Drop merged product_variables indexes
DROP INDEX IF EXISTS "product_variables_product_id_idx";
DROP INDEX IF EXISTS "product_variables_product_id_display_order_idx";

-- Drop unique constraints
ALTER TABLE "products" DROP CONSTRAINT IF EXISTS "products_tenant_id_sku_key";
ALTER TABLE "product_variables" DROP CONSTRAINT IF EXISTS "product_variables_product_id_name_key";

-- ============================================
-- PHASE 4: Update Column Names (Reverse)
-- ============================================

-- In quote_line_items: rename product_id back to catalog_item_id
ALTER TABLE "quote_line_items" RENAME COLUMN "product_id" TO "catalog_item_id";

-- In product_variables: rename product_id back to catalog_item_id
ALTER TABLE "product_variables" RENAME COLUMN "product_id" TO "catalog_item_id";

-- ============================================
-- PHASE 5: Rename Tables (Reverse)
-- ============================================

-- Rename products back to catalog_items
ALTER TABLE "products" RENAME TO "catalog_items";

-- Rename product_variables back to catalog_item_variables
ALTER TABLE "product_variables" RENAME TO "catalog_item_variables";

-- ============================================
-- PHASE 6: Recreate Old Products Table
-- ============================================

-- Recreate the old products table structure
CREATE TABLE "products" (
  "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "tenant_id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "category" "ProductCategory" NOT NULL DEFAULT 'other',
  "billing_type" "ProductBillingType" NOT NULL DEFAULT 'one_time',
  "price" DECIMAL(15,2) NOT NULL DEFAULT 0,
  "cost" DECIMAL(15,2) NOT NULL DEFAULT 0,
  "tax_rate" DECIMAL(5,2) NOT NULL DEFAULT 15,
  "currency" TEXT NOT NULL DEFAULT 'ZAR',
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "custom_fields" JSONB NOT NULL DEFAULT '{}',
  "created_by" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMP(3),
  CONSTRAINT "products_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Create indexes for old products table
CREATE INDEX "products_tenant_id_idx" ON "products"("tenant_id");
CREATE INDEX "products_tenant_id_category_idx" ON "products"("tenant_id", "category");
CREATE INDEX "products_tenant_id_is_active_idx" ON "products"("tenant_id", "is_active");

-- ============================================
-- PHASE 7: Recreate Indexes for Catalog Tables
-- ============================================

-- Create indexes for catalog_items
CREATE INDEX "catalog_items_tenant_id_idx" ON "catalog_items"("tenant_id");
CREATE INDEX "catalog_items_tenant_id_category_idx" ON "catalog_items"("tenant_id", "category");
CREATE INDEX "catalog_items_tenant_id_is_active_idx" ON "catalog_items"("tenant_id", "is_active");
CREATE UNIQUE INDEX "catalog_items_tenant_id_sku_key" ON "catalog_items"("tenant_id", "sku") WHERE "sku" IS NOT NULL;

-- Create indexes for catalog_item_variables
CREATE INDEX "catalog_item_variables_catalog_item_id_idx" ON "catalog_item_variables"("catalog_item_id");
CREATE INDEX "catalog_item_variables_catalog_item_id_display_order_idx" ON "catalog_item_variables"("catalog_item_id", "display_order");
CREATE UNIQUE INDEX "catalog_item_variables_catalog_item_id_name_key" ON "catalog_item_variables"("catalog_item_id", "name");

-- Create index for quote_line_items.catalog_item_id
CREATE INDEX "quote_line_items_catalog_item_id_idx" ON "quote_line_items"("catalog_item_id");

-- ============================================
-- PHASE 8: Restore Column to quote_line_items
-- ============================================

-- Add back product_id column to quote_line_items (for old products table)
ALTER TABLE "quote_line_items" ADD COLUMN "product_id" TEXT;

-- ============================================
-- PHASE 9: Recreate Foreign Keys
-- ============================================

-- FK from catalog_item_variables to catalog_items
ALTER TABLE "catalog_item_variables"
ADD CONSTRAINT "catalog_item_variables_catalog_item_id_fkey"
FOREIGN KEY ("catalog_item_id") REFERENCES "catalog_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- FK from quote_line_items to catalog_items
ALTER TABLE "quote_line_items"
ADD CONSTRAINT "quote_line_items_catalog_item_id_fkey"
FOREIGN KEY ("catalog_item_id") REFERENCES "catalog_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- FK from quote_line_items to old products
ALTER TABLE "quote_line_items"
ADD CONSTRAINT "quote_line_items_product_id_fkey"
FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- FK from deals to old products
ALTER TABLE "deals"
ADD CONSTRAINT "deals_product_id_fkey"
FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;
