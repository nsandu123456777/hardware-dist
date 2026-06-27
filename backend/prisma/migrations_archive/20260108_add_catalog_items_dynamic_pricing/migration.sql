-- Migration: Catalog Items & Dynamic Pricing Engine
-- Created: 2026-01-08
-- Description: Adds CatalogItem and CatalogItemVariable models for configurable pricing
--              with the formula: (Base × Quantity × Modifiers) + Per-Unit Costs + Add-Ons + Percentages

-- Step 1: Create enums for catalog variable types
CREATE TYPE "CatalogVariableType" AS ENUM ('number', 'select', 'boolean');
CREATE TYPE "CatalogImpactType" AS ENUM ('modifier', 'per_unit_cost', 'addon', 'percentage');

-- Step 2: Create catalog_items table
CREATE TABLE "catalog_items" (
  "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "tenant_id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "sku" TEXT,
  "description" TEXT,
  "category" "ProductCategory" NOT NULL DEFAULT 'other',
  "billing_type" "ProductBillingType" NOT NULL DEFAULT 'one_time',

  -- Base pricing
  "base_price" DECIMAL(15,2) NOT NULL DEFAULT 0,
  "cost" DECIMAL(15,2) NOT NULL DEFAULT 0,
  "tax_rate" DECIMAL(5,2) NOT NULL DEFAULT 15,
  "currency" TEXT NOT NULL DEFAULT 'ZAR',

  -- Unit configuration
  "primary_unit" TEXT NOT NULL DEFAULT 'unit',
  "per_unit" TEXT,
  "minimum_quantity" DECIMAL(15,2) NOT NULL DEFAULT 1,
  "maximum_quantity" DECIMAL(15,2),
  "quantity_step" DECIMAL(15,2) NOT NULL DEFAULT 1,

  -- Pricing limits
  "minimum_total" DECIMAL(15,2),
  "maximum_total" DECIMAL(15,2),

  -- Status and metadata
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "custom_fields" JSONB NOT NULL DEFAULT '{}',
  "image_url" TEXT,

  -- Audit
  "created_by" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMP(3),

  CONSTRAINT "catalog_items_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Unique constraint on tenant + sku (allows NULL sku)
CREATE UNIQUE INDEX "catalog_items_tenant_id_sku_key" ON "catalog_items"("tenant_id", "sku") WHERE "sku" IS NOT NULL;

-- Indexes for catalog_items
CREATE INDEX "catalog_items_tenant_id_idx" ON "catalog_items"("tenant_id");
CREATE INDEX "catalog_items_tenant_id_category_idx" ON "catalog_items"("tenant_id", "category");
CREATE INDEX "catalog_items_tenant_id_is_active_idx" ON "catalog_items"("tenant_id", "is_active");

-- Step 3: Create catalog_item_variables table
CREATE TABLE "catalog_item_variables" (
  "id" TEXT NOT NULL PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "catalog_item_id" TEXT NOT NULL,

  -- Variable identification
  "name" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "description" TEXT,

  -- Variable type and configuration
  "variable_type" "CatalogVariableType" NOT NULL,
  "impact_type" "CatalogImpactType" NOT NULL,
  "is_required" BOOLEAN NOT NULL DEFAULT true,

  -- Value configuration (type-dependent)
  "default_value" JSONB,
  "options" JSONB,
  "validation_rules" JSONB,

  -- Impact configuration
  "impact_value" DECIMAL(15,4),
  "is_quantity_multiplier" BOOLEAN NOT NULL DEFAULT false,

  -- Display configuration
  "display_order" INTEGER NOT NULL DEFAULT 0,
  "help_text" TEXT,
  "placeholder" TEXT,

  -- Audit
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "catalog_item_variables_catalog_item_id_fkey" FOREIGN KEY ("catalog_item_id") REFERENCES "catalog_items"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Unique constraint on catalog_item + name
CREATE UNIQUE INDEX "catalog_item_variables_catalog_item_id_name_key" ON "catalog_item_variables"("catalog_item_id", "name");

-- Indexes for catalog_item_variables
CREATE INDEX "catalog_item_variables_catalog_item_id_idx" ON "catalog_item_variables"("catalog_item_id");
CREATE INDEX "catalog_item_variables_catalog_item_id_display_order_idx" ON "catalog_item_variables"("catalog_item_id", "display_order");

-- Step 4: Update quote_line_items to support catalog items and decimal quantity
-- Add catalog_item_id column
ALTER TABLE "quote_line_items" ADD COLUMN "catalog_item_id" TEXT;

-- Add foreign key constraint
ALTER TABLE "quote_line_items" ADD CONSTRAINT "quote_line_items_catalog_item_id_fkey"
  FOREIGN KEY ("catalog_item_id") REFERENCES "catalog_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Add index for catalog_item_id
CREATE INDEX "quote_line_items_catalog_item_id_idx" ON "quote_line_items"("catalog_item_id");

-- Add variable_values column to store variable selections at quote time
ALTER TABLE "quote_line_items" ADD COLUMN "variable_values" JSONB;

-- Add calculation_breakdown column for pricing transparency
ALTER TABLE "quote_line_items" ADD COLUMN "calculation_breakdown" JSONB;

-- Change quantity from INT to DECIMAL (allows fractional quantities)
-- PostgreSQL doesn't allow direct type change from INT to DECIMAL, so we:
-- 1. Add a new column
-- 2. Copy data
-- 3. Drop old column
-- 4. Rename new column
ALTER TABLE "quote_line_items" ADD COLUMN "quantity_new" DECIMAL(15,2) NOT NULL DEFAULT 1;
UPDATE "quote_line_items" SET "quantity_new" = "quantity"::DECIMAL(15,2);
ALTER TABLE "quote_line_items" DROP COLUMN "quantity";
ALTER TABLE "quote_line_items" RENAME COLUMN "quantity_new" TO "quantity";

-- Add comments for documentation
COMMENT ON TABLE "catalog_items" IS 'Catalog items with configurable dynamic pricing using formula: (Base × Quantity × Modifiers) + Per-Unit Costs + Add-Ons + Percentages';
COMMENT ON TABLE "catalog_item_variables" IS 'Configurable variables for catalog items that affect pricing calculations';
COMMENT ON COLUMN "catalog_items"."per_unit" IS 'Secondary unit for compound pricing (e.g., "guard" in "$250/hour/guard")';
COMMENT ON COLUMN "catalog_item_variables"."is_quantity_multiplier" IS 'When true, this variable multiplies the base quantity in calculations';
COMMENT ON COLUMN "catalog_item_variables"."impact_type" IS 'How this variable affects pricing: modifier (multiplies base), per_unit_cost (added per unit), addon (fixed), percentage (of subtotal)';
COMMENT ON COLUMN "quote_line_items"."variable_values" IS 'Snapshot of variable values at quote creation time';
COMMENT ON COLUMN "quote_line_items"."calculation_breakdown" IS 'Detailed breakdown of price calculation for transparency';
