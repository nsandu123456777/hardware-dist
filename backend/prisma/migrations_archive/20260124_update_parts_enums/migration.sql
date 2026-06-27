-- Migration: Update Parts Module Enums
-- Created: 2026-01-24
-- Description: Updates PartClassification and PartStatus enums with proper values

-- First, add new enum values to PartClassification
ALTER TYPE "PartClassification" ADD VALUE IF NOT EXISTS 'AFTERMARKET_BRANDED';
ALTER TYPE "PartClassification" ADD VALUE IF NOT EXISTS 'AFTERMARKET_GENERIC';
ALTER TYPE "PartClassification" ADD VALUE IF NOT EXISTS 'REMANUFACTURED';
ALTER TYPE "PartClassification" ADD VALUE IF NOT EXISTS 'USED';

-- Add new enum values to PartStatus
ALTER TYPE "PartStatus" ADD VALUE IF NOT EXISTS 'PENDING_DISCONTINUATION';
ALTER TYPE "PartStatus" ADD VALUE IF NOT EXISTS 'SUPERSEDED';
ALTER TYPE "PartStatus" ADD VALUE IF NOT EXISTS 'OUT_OF_STOCK';

-- Note: We're keeping the old values (KEY_VALUE, AFTERMARKET, OBSOLETE) for backwards compatibility
-- They won't be used by new code but existing data won't break
-- If you need to migrate existing data, run these updates:
-- UPDATE parts SET part_classification = 'AFTERMARKET_GENERIC' WHERE part_classification = 'AFTERMARKET';
-- UPDATE parts SET part_classification = 'AFTERMARKET_BRANDED' WHERE part_classification = 'KEY_VALUE';
-- UPDATE parts SET status = 'DISCONTINUED' WHERE status = 'OBSOLETE';
