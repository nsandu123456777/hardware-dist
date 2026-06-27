-- Product & Catalog Merge Migration
-- This migration merges the separate Products and CatalogItem systems into a single unified Product system.
-- See docs/PRODUCT_CATALOG_MERGE.md for full technical specification.
--
-- IMPORTANT: This migration drops all test data. Do not run in production with real data.

-- ============================================
-- PHASE 1: Drop Foreign Key Constraints
-- ============================================

-- Drop FK from quote_line_items to products (old)
ALTER TABLE "quote_line_items" DROP CONSTRAINT IF EXISTS "quote_line_items_product_id_fkey";

-- Drop FK from quote_line_items to catalog_items
ALTER TABLE "quote_line_items" DROP CONSTRAINT IF EXISTS "quote_line_items_catalog_item_id_fkey";

-- Drop FK from deals to products (old)
ALTER TABLE "deals" DROP CONSTRAINT IF EXISTS "deals_product_id_fkey";

-- Drop FK from catalog_item_variables to catalog_items
ALTER TABLE "catalog_item_variables" DROP CONSTRAINT IF EXISTS "catalog_item_variables_catalog_item_id_fkey";

-- ============================================
-- PHASE 2: Clear Test Data
-- ============================================

-- Clear quote line items (depends on products/catalog_items)
TRUNCATE TABLE "quote_line_items" CASCADE;

-- Clear quotes
TRUNCATE TABLE "quotes" CASCADE;

-- Clear deals (has product reference)
UPDATE "deals" SET "product_id" = NULL;

-- Clear old products table
TRUNCATE TABLE "products" CASCADE;

-- Clear catalog items and related
TRUNCATE TABLE "catalog_item_variables" CASCADE;
TRUNCATE TABLE "catalog_items" CASCADE;

-- ============================================
-- PHASE 3: Drop Old Products Table
-- ============================================

-- Drop the old products table entirely
DROP TABLE IF EXISTS "products";

-- ============================================
-- PHASE 4: Rename Tables
-- ============================================

-- Rename catalog_items to products
ALTER TABLE "catalog_items" RENAME TO "products";

-- Rename catalog_item_variables to product_variables
ALTER TABLE "catalog_item_variables" RENAME TO "product_variables";

-- ============================================
-- PHASE 5: Update Column Names
-- ============================================

-- Rename catalog_item_id to product_id in product_variables
ALTER TABLE "product_variables" RENAME COLUMN "catalog_item_id" TO "product_id";

-- Update quote_line_items:
-- 1. Drop the old product_id column (was pointing to old products table)
ALTER TABLE "quote_line_items" DROP COLUMN IF EXISTS "product_id";

-- 2. Rename catalog_item_id to product_id
ALTER TABLE "quote_line_items" RENAME COLUMN "catalog_item_id" TO "product_id";

-- ============================================
-- PHASE 6: Update Indexes
-- ============================================

-- Drop old indexes
DROP INDEX IF EXISTS "catalog_items_tenant_id_idx";
DROP INDEX IF EXISTS "catalog_items_tenant_id_category_idx";
DROP INDEX IF EXISTS "catalog_items_tenant_id_is_active_idx";
DROP INDEX IF EXISTS "catalog_items_tenant_id_sku_key";
DROP INDEX IF EXISTS "catalog_item_variables_catalog_item_id_idx";
DROP INDEX IF EXISTS "catalog_item_variables_catalog_item_id_display_order_idx";
DROP INDEX IF EXISTS "catalog_item_variables_catalog_item_id_name_key";
DROP INDEX IF EXISTS "quote_line_items_catalog_item_id_idx";

-- Create new indexes for products
CREATE INDEX IF NOT EXISTS "products_tenant_id_idx" ON "products"("tenant_id");
CREATE INDEX IF NOT EXISTS "products_tenant_id_category_idx" ON "products"("tenant_id", "category");
CREATE INDEX IF NOT EXISTS "products_tenant_id_is_active_idx" ON "products"("tenant_id", "is_active");

-- Create unique constraint for SKU (if not exists)
ALTER TABLE "products" ADD CONSTRAINT "products_tenant_id_sku_key" UNIQUE ("tenant_id", "sku");

-- Create new indexes for product_variables
CREATE INDEX IF NOT EXISTS "product_variables_product_id_idx" ON "product_variables"("product_id");
CREATE INDEX IF NOT EXISTS "product_variables_product_id_display_order_idx" ON "product_variables"("product_id", "display_order");

-- Create unique constraint for variable name per product
ALTER TABLE "product_variables" ADD CONSTRAINT "product_variables_product_id_name_key" UNIQUE ("product_id", "name");

-- Create index for quote_line_items.product_id
CREATE INDEX IF NOT EXISTS "quote_line_items_product_id_idx" ON "quote_line_items"("product_id");

-- ============================================
-- PHASE 7: Recreate Foreign Keys
-- ============================================

-- FK from product_variables to products
ALTER TABLE "product_variables"
ADD CONSTRAINT "product_variables_product_id_fkey"
FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- FK from quote_line_items to products
ALTER TABLE "quote_line_items"
ADD CONSTRAINT "quote_line_items_product_id_fkey"
FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- FK from deals to products (new products table)
ALTER TABLE "deals"
ADD CONSTRAINT "deals_product_id_fkey"
FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ============================================
-- VERIFICATION
-- ============================================

-- Verify tables exist
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'products') THEN
    RAISE EXCEPTION 'Migration failed: products table does not exist';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'product_variables') THEN
    RAISE EXCEPTION 'Migration failed: product_variables table does not exist';
  END IF;

  -- Verify catalog_items no longer exists
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'catalog_items') THEN
    RAISE EXCEPTION 'Migration failed: catalog_items table still exists';
  END IF;
END $$;
