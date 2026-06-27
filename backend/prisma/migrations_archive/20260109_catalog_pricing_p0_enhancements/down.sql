-- Rollback: Catalog Pricing P0 Enhancements
-- Removes: cost tracking for variables and discount impact type
--
-- Note: PostgreSQL does NOT support removing enum values directly.
-- The 'discount' value added to CatalogImpactType enum cannot be safely removed
-- without recreating the entire enum and all dependent tables.
-- This rollback removes the cost column only.
--
-- To fully rollback the enum change, you would need to:
-- 1. Drop all tables/columns using the enum
-- 2. Drop the enum
-- 3. Recreate the enum without 'discount'
-- 4. Recreate all affected tables/columns
-- This is destructive and not recommended for production.

-- Remove cost field from catalog_item_variables
ALTER TABLE "catalog_item_variables" DROP COLUMN IF EXISTS "cost";

-- WARNING: The 'discount' value remains in CatalogImpactType enum
-- This is a PostgreSQL limitation - enum values cannot be removed without recreation
