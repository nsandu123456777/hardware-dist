-- Rollback: P2 Catalog Pricing Enhancements Migration
-- Removes: Variable conditions (P2.2), percentage targeting (P2.3), quote recalculation tracking (P2.4)

-- Drop index for sent quotes price change tracking
DROP INDEX IF EXISTS "idx_quotes_sent_not_locked";

-- Remove quote recalculation tracking column
ALTER TABLE "quotes" DROP COLUMN IF EXISTS "last_price_change";

-- Remove percentage targeting column
ALTER TABLE "catalog_item_variables" DROP COLUMN IF EXISTS "applies_to";

-- Remove variable conditions column
ALTER TABLE "catalog_item_variables" DROP COLUMN IF EXISTS "conditions";
