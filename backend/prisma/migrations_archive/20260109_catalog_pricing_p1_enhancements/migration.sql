-- P1 Catalog Pricing Enhancements
-- This migration adds:
-- 1. Price locking fields to quotes table

-- Add price locking fields to quotes table
ALTER TABLE "quotes" ADD COLUMN IF NOT EXISTS "price_locked" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "quotes" ADD COLUMN IF NOT EXISTS "price_locked_at" TIMESTAMP(3);
ALTER TABLE "quotes" ADD COLUMN IF NOT EXISTS "price_locked_by" TEXT;

-- Note: The following changes don't require migration as they are schema-only:
-- - cost field added to select options (JSON schema, no DB change)
-- - discount validation (service layer)
-- - discount floor (service layer)
-- - option-level cost extraction (service layer)
