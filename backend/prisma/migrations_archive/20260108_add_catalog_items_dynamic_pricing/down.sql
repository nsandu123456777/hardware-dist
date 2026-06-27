-- Rollback: Catalog Items & Dynamic Pricing Engine
-- Removes: CatalogItem and CatalogItemVariable models and related changes

-- Step 1: Remove columns added to quote_line_items
-- First change quantity back from DECIMAL to INT
ALTER TABLE "quote_line_items" ADD COLUMN "quantity_old" INTEGER NOT NULL DEFAULT 1;
UPDATE "quote_line_items" SET "quantity_old" = FLOOR("quantity")::INTEGER;
ALTER TABLE "quote_line_items" DROP COLUMN "quantity";
ALTER TABLE "quote_line_items" RENAME COLUMN "quantity_old" TO "quantity";

-- Drop calculation_breakdown column
ALTER TABLE "quote_line_items" DROP COLUMN IF EXISTS "calculation_breakdown";

-- Drop variable_values column
ALTER TABLE "quote_line_items" DROP COLUMN IF EXISTS "variable_values";

-- Drop index and foreign key for catalog_item_id
DROP INDEX IF EXISTS "quote_line_items_catalog_item_id_idx";
ALTER TABLE "quote_line_items" DROP CONSTRAINT IF EXISTS "quote_line_items_catalog_item_id_fkey";

-- Drop catalog_item_id column
ALTER TABLE "quote_line_items" DROP COLUMN IF EXISTS "catalog_item_id";

-- Step 2: Drop catalog_item_variables table (drop table before dropping parent)
DROP INDEX IF EXISTS "catalog_item_variables_catalog_item_id_display_order_idx";
DROP INDEX IF EXISTS "catalog_item_variables_catalog_item_id_idx";
DROP INDEX IF EXISTS "catalog_item_variables_catalog_item_id_name_key";
DROP TABLE IF EXISTS "catalog_item_variables" CASCADE;

-- Step 3: Drop catalog_items table
DROP INDEX IF EXISTS "catalog_items_tenant_id_is_active_idx";
DROP INDEX IF EXISTS "catalog_items_tenant_id_category_idx";
DROP INDEX IF EXISTS "catalog_items_tenant_id_idx";
DROP INDEX IF EXISTS "catalog_items_tenant_id_sku_key";
DROP TABLE IF EXISTS "catalog_items" CASCADE;

-- Step 4: Drop enums (drop enums last)
DROP TYPE IF EXISTS "CatalogImpactType";
DROP TYPE IF EXISTS "CatalogVariableType";
