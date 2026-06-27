-- Migration: Pricing Enhancements Phase 1
-- Description: Add quantity tier pricing, promotion system, and enhanced condition operators
-- Date: 2026-01-15

-- ============================================
-- Part 1: Add quantity tiers to Product model
-- ============================================

-- Add quantity tier pricing fields to products
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "quantity_tiers" JSONB;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "quantity_tier_mode" VARCHAR(20) DEFAULT 'per_unit';

-- ============================================
-- Part 2: Create Promotion System
-- ============================================

-- Create PromotionType enum
DO $$ BEGIN
    CREATE TYPE "PromotionType" AS ENUM ('percentage', 'fixed_amount');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Create promotions table (using TEXT for IDs to match existing schema pattern)
CREATE TABLE IF NOT EXISTS "promotions" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "type" "PromotionType" NOT NULL,
    "value" DECIMAL(15,2) NOT NULL,
    "min_purchase" DECIMAL(15,2),
    "max_discount" DECIMAL(15,2),
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3),
    "usage_limit" INTEGER,
    "usage_count" INTEGER NOT NULL DEFAULT 0,
    "per_customer_limit" INTEGER,
    "product_ids" TEXT[] NOT NULL DEFAULT '{}',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "promotions_pkey" PRIMARY KEY ("id")
);

-- Create promotion usages table
CREATE TABLE IF NOT EXISTS "promotion_usages" (
    "id" TEXT NOT NULL,
    "promotion_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "contact_id" TEXT,
    "quote_id" TEXT,
    "invoice_id" TEXT,
    "booking_id" TEXT,
    "discount_amount" DECIMAL(15,2) NOT NULL,
    "used_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "promotion_usages_pkey" PRIMARY KEY ("id")
);

-- Add unique constraint for promotions
DO $$ BEGIN
    ALTER TABLE "promotions" ADD CONSTRAINT "promotions_tenant_id_code_key" UNIQUE ("tenant_id", "code");
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Add indexes for promotions
CREATE INDEX IF NOT EXISTS "promotions_tenant_id_idx" ON "promotions"("tenant_id");
CREATE INDEX IF NOT EXISTS "promotions_tenant_id_is_active_idx" ON "promotions"("tenant_id", "is_active");
CREATE INDEX IF NOT EXISTS "promotions_code_idx" ON "promotions"("code");

-- Add indexes for promotion_usages
CREATE INDEX IF NOT EXISTS "promotion_usages_promotion_id_idx" ON "promotion_usages"("promotion_id");
CREATE INDEX IF NOT EXISTS "promotion_usages_tenant_contact_idx" ON "promotion_usages"("tenant_id", "contact_id");

-- Add foreign key constraints
DO $$ BEGIN
    ALTER TABLE "promotions" ADD CONSTRAINT "promotions_tenant_id_fkey"
        FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE "promotion_usages" ADD CONSTRAINT "promotion_usages_promotion_id_fkey"
        FOREIGN KEY ("promotion_id") REFERENCES "promotions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
