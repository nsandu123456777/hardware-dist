-- Rollback: 20260113230213_add_deal_product_configuration
-- Removes product configuration columns from deals table

-- Drop columns added to deals table
ALTER TABLE "deals" DROP COLUMN IF EXISTS "product_calculation";
ALTER TABLE "deals" DROP COLUMN IF EXISTS "product_variable_values";
ALTER TABLE "deals" DROP COLUMN IF EXISTS "product_quantity";
