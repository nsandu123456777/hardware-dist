-- AlterTable: Add original_quantity and primary_unit columns to quote_line_items
-- These fields store metadata for dynamic products that was previously embedded in variable_values JSON.
--
-- original_quantity: The user-entered quantity before the configured package pattern (qty=1) is applied
-- primary_unit: The unit type from the product (e.g., "hour", "guard", "day")
--
-- Both fields are nullable to maintain backward compatibility with existing data.
-- Existing quotes can be identified as dynamic products when:
-- 1. variableValues is not null AND has keys (excluding _ prefixed metadata)
-- 2. Or when originalQuantity is not null (new records)

ALTER TABLE "quote_line_items" ADD COLUMN "original_quantity" DECIMAL(15,2);
ALTER TABLE "quote_line_items" ADD COLUMN "primary_unit" TEXT;

-- Optional: Migrate existing data from variableValues JSON to the new columns
-- This should be run manually after verifying the migration works
--
-- UPDATE "quote_line_items"
-- SET
--   original_quantity = (variable_values->>'_originalQuantity')::DECIMAL(15,2),
--   primary_unit = variable_values->>'_primaryUnit'
-- WHERE
--   variable_values IS NOT NULL
--   AND variable_values->>'_originalQuantity' IS NOT NULL;
