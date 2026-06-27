-- Rollback: P1 Catalog Pricing Enhancements
-- Removes: Price locking fields from quotes table

-- Remove price locking fields from quotes table
ALTER TABLE "quotes" DROP COLUMN IF EXISTS "price_locked_by";
ALTER TABLE "quotes" DROP COLUMN IF EXISTS "price_locked_at";
ALTER TABLE "quotes" DROP COLUMN IF EXISTS "price_locked";
