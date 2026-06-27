-- Rollback: Remove original_quantity and primary_unit columns from quote_line_items
-- This reverses the addition of dynamic product metadata fields

-- Drop columns
ALTER TABLE "quote_line_items" DROP COLUMN IF EXISTS "primary_unit";
ALTER TABLE "quote_line_items" DROP COLUMN IF EXISTS "original_quantity";
