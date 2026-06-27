-- Migration: Catalog Pricing P0 Enhancements
-- Created: 2026-01-09
-- Description: Adds discount impact type and cost tracking for variables
--
-- Changes:
-- 1. Add 'discount' value to CatalogImpactType enum
-- 2. Add 'cost' column to catalog_item_variables for margin calculation

-- Step 1: Add 'discount' to CatalogImpactType enum
-- PostgreSQL requires special handling for adding enum values
ALTER TYPE "CatalogImpactType" ADD VALUE IF NOT EXISTS 'discount';

-- Step 2: Add cost field to catalog_item_variables
-- This allows tracking the cost associated with each variable for margin calculation
ALTER TABLE "catalog_item_variables" ADD COLUMN IF NOT EXISTS "cost" DECIMAL(15,4);

-- Add comment for documentation
COMMENT ON COLUMN "catalog_item_variables"."cost" IS 'Cost associated with this variable for margin calculation (e.g., equipment addon costs R300 but charges R500)';
