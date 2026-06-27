-- F&I (Finance & Insurance) Module Migration
-- This adds support for F&I products, providers, categories, and deal-level tracking

-- ============================================================================
-- ENUMS
-- ============================================================================

-- F&I Product Types (what kind of product is this)
CREATE TYPE "FIProductType" AS ENUM (
  'SERVICE_CONTRACT',
  'GAP',
  'TYRE_WHEEL',
  'PAINT_FABRIC',
  'SCRATCH_DENT',
  'TRACKER',
  'CREDIT_LIFE',
  'MECHANICAL_BREAKDOWN',
  'PREPAID_MAINTENANCE',
  'THEFT_PROTECTION',
  'OTHER'
);

-- Pricing model for the product
CREATE TYPE "FIPricingType" AS ENUM (
  'FIXED',
  'RANGE',
  'RATE_TABLE',
  'MANUAL'
);

-- Status of an F&I product on a deal
CREATE TYPE "FIProductStatus" AS ENUM (
  'QUOTED',
  'SOLD',
  'FUNDED',
  'ACTIVE',
  'CANCELLED',
  'CHARGEBACK',
  'EXPIRED',
  'CLAIMED'
);

-- Commission status for F&I sales
CREATE TYPE "FICommissionStatus" AS ENUM (
  'PENDING',
  'PAYABLE',
  'PAID',
  'CLAWED_BACK'
);

-- Claim status
CREATE TYPE "FIClaimStatus" AS ENUM (
  'SUBMITTED',
  'UNDER_REVIEW',
  'APPROVED',
  'DENIED',
  'PAID'
);

-- ============================================================================
-- F&I PROVIDERS
-- Companies that back/underwrite F&I products (Motorite, Innovation Group, etc.)
-- ============================================================================

CREATE TABLE "fi_providers" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,

  -- Identity
  "name" VARCHAR(255) NOT NULL,
  "code" VARCHAR(50),

  -- Contact
  "contact_name" VARCHAR(255),
  "contact_email" VARCHAR(255),
  "contact_phone" VARCHAR(50),
  "website" VARCHAR(500),

  -- Integration (future API connections)
  "api_endpoint" VARCHAR(500),
  "api_config" JSONB NOT NULL DEFAULT '{}',

  -- Business rules
  "chargeback_window_days" INTEGER NOT NULL DEFAULT 90,

  -- Status
  "is_active" BOOLEAN NOT NULL DEFAULT true,

  -- Audit
  "created_by" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "deleted_at" TIMESTAMPTZ,

  CONSTRAINT "fi_providers_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "fi_providers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "fi_providers_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id")
);

-- Unique constraints
CREATE UNIQUE INDEX "fi_providers_tenant_name_key" ON "fi_providers"("tenant_id", "name") WHERE "deleted_at" IS NULL;
CREATE UNIQUE INDEX "fi_providers_tenant_code_key" ON "fi_providers"("tenant_id", "code") WHERE "deleted_at" IS NULL AND "code" IS NOT NULL;

-- Indexes
CREATE INDEX "fi_providers_tenant_active_idx" ON "fi_providers"("tenant_id", "is_active");

-- ============================================================================
-- F&I PRODUCT CATEGORIES
-- Groupings like "Service Contracts", "Insurance Products", "Protection Plans"
-- ============================================================================

CREATE TABLE "fi_product_categories" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,

  -- Identity
  "name" VARCHAR(255) NOT NULL,
  "code" VARCHAR(50),
  "description" TEXT,
  "type" "FIProductType" NOT NULL,

  -- Display
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "icon" VARCHAR(100),
  "color" VARCHAR(7),

  -- Status
  "is_active" BOOLEAN NOT NULL DEFAULT true,

  -- Audit
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "deleted_at" TIMESTAMPTZ,

  CONSTRAINT "fi_product_categories_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "fi_product_categories_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

-- Unique constraints
CREATE UNIQUE INDEX "fi_product_categories_tenant_name_key" ON "fi_product_categories"("tenant_id", "name") WHERE "deleted_at" IS NULL;
CREATE UNIQUE INDEX "fi_product_categories_tenant_code_key" ON "fi_product_categories"("tenant_id", "code") WHERE "deleted_at" IS NULL AND "code" IS NOT NULL;

-- Indexes
CREATE INDEX "fi_product_categories_tenant_active_idx" ON "fi_product_categories"("tenant_id", "is_active");

-- ============================================================================
-- F&I PRODUCTS (Catalog)
-- The master list of F&I products available for sale
-- ============================================================================

CREATE TABLE "fi_products" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "category_id" TEXT NOT NULL,
  "provider_id" TEXT,

  -- Identity
  "name" VARCHAR(255) NOT NULL,
  "code" VARCHAR(50),
  "description" TEXT,
  "type" "FIProductType" NOT NULL,

  -- Pricing
  "pricing_type" "FIPricingType" NOT NULL DEFAULT 'MANUAL',
  "retail_price" DECIMAL(12,2),
  "min_price" DECIMAL(12,2),
  "max_price" DECIMAL(12,2),
  "cost_price" DECIMAL(12,2),
  "rate_table" JSONB NOT NULL DEFAULT '[]',

  -- Tax (SA context: VAT typically inclusive)
  "taxable" BOOLEAN NOT NULL DEFAULT true,
  "vat_inclusive" BOOLEAN NOT NULL DEFAULT true,

  -- Contract Terms
  "term_months_options" INTEGER[] NOT NULL DEFAULT '{}',
  "coverage_km_options" INTEGER[] NOT NULL DEFAULT '{}',
  "max_vehicle_age" INTEGER,
  "max_vehicle_mileage" INTEGER,

  -- Eligibility
  "new_vehicles_only" BOOLEAN NOT NULL DEFAULT false,
  "used_vehicles_only" BOOLEAN NOT NULL DEFAULT false,
  "eligible_makes" TEXT[] NOT NULL DEFAULT '{}',
  "excluded_makes" TEXT[] NOT NULL DEFAULT '{}',
  "eligibility_rules" JSONB NOT NULL DEFAULT '{}',

  -- Commission
  "commissionable" BOOLEAN NOT NULL DEFAULT true,
  "commission_type" VARCHAR(20),
  "commission_value" DECIMAL(12,2),
  "commission_rules" JSONB NOT NULL DEFAULT '{}',

  -- Accounting (GL integration)
  "gl_revenue_account" VARCHAR(50),
  "gl_cost_account" VARCHAR(50),

  -- Display
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "is_featured" BOOLEAN NOT NULL DEFAULT false,

  -- Audit
  "created_by" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "deleted_at" TIMESTAMPTZ,

  CONSTRAINT "fi_products_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "fi_products_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "fi_products_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "fi_product_categories"("id"),
  CONSTRAINT "fi_products_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "fi_providers"("id"),
  CONSTRAINT "fi_products_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id")
);

-- Unique constraints
CREATE UNIQUE INDEX "fi_products_tenant_code_key" ON "fi_products"("tenant_id", "code") WHERE "deleted_at" IS NULL AND "code" IS NOT NULL;

-- Indexes
CREATE INDEX "fi_products_tenant_category_active_idx" ON "fi_products"("tenant_id", "category_id", "is_active");
CREATE INDEX "fi_products_tenant_type_active_idx" ON "fi_products"("tenant_id", "type", "is_active");
CREATE INDEX "fi_products_tenant_provider_idx" ON "fi_products"("tenant_id", "provider_id");

-- ============================================================================
-- F&I PRODUCT BRANCH OVERRIDES
-- Branch-specific pricing and availability overrides
-- ============================================================================

CREATE TABLE "fi_product_branch_overrides" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "branch_id" TEXT NOT NULL,
  "fi_product_id" TEXT NOT NULL,

  -- Override availability (null = inherit)
  "is_active" BOOLEAN,

  -- Override pricing (null = inherit)
  "retail_price" DECIMAL(12,2),
  "min_price" DECIMAL(12,2),
  "max_price" DECIMAL(12,2),
  "cost_price" DECIMAL(12,2),

  -- Override commission (null = inherit)
  "commission_value" DECIMAL(12,2),

  -- Audit
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT "fi_product_branch_overrides_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "fi_product_branch_overrides_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "fi_product_branch_overrides_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id"),
  CONSTRAINT "fi_product_branch_overrides_fi_product_id_fkey" FOREIGN KEY ("fi_product_id") REFERENCES "fi_products"("id")
);

-- Unique constraint: one override per branch per product
CREATE UNIQUE INDEX "fi_product_branch_overrides_unique_idx" ON "fi_product_branch_overrides"("tenant_id", "branch_id", "fi_product_id");

-- ============================================================================
-- DEAL F&I PRODUCTS (Transaction/Line Items)
-- F&I products sold on each deal - the core table for all F&I metrics
-- ============================================================================

CREATE TABLE "deal_fi_products" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "deal_id" TEXT NOT NULL,
  "fi_product_id" TEXT NOT NULL,
  "branch_id" TEXT NOT NULL,

  -- === SNAPSHOT (frozen at time of sale for reporting accuracy) ===
  "product_name" VARCHAR(255) NOT NULL,
  "product_code" VARCHAR(50),
  "product_type" "FIProductType" NOT NULL,
  "category_name" VARCHAR(255),
  "provider_name" VARCHAR(255),

  -- === PRICING ===
  "sell_price" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "cost_price" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "gross_profit" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "vat_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,

  -- === CONTRACT DETAILS ===
  "term_months" INTEGER,
  "coverage_km" INTEGER,
  "contract_number" VARCHAR(100),
  "policy_number" VARCHAR(100),
  "contract_start_date" DATE,
  "contract_end_date" DATE,

  -- === STATUS LIFECYCLE ===
  "status" "FIProductStatus" NOT NULL DEFAULT 'QUOTED',

  -- Timestamps for each status transition
  "quoted_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "sold_at" TIMESTAMPTZ,
  "funded_at" TIMESTAMPTZ,
  "activated_at" TIMESTAMPTZ,

  -- === CANCELLATION ===
  "cancelled_at" TIMESTAMPTZ,
  "cancel_reason" TEXT,
  "cancelled_by" TEXT,
  "refund_amount" DECIMAL(12,2),
  "refund_date" DATE,

  -- === CHARGEBACK ===
  "chargeback_at" TIMESTAMPTZ,
  "chargeback_amount" DECIMAL(12,2),
  "chargeback_reason" TEXT,

  -- === CLAIMS (summary for reporting) ===
  "claim_count" INTEGER NOT NULL DEFAULT 0,
  "total_claim_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "last_claim_date" DATE,

  -- === ATTRIBUTION ===
  "sold_by_user_id" TEXT NOT NULL,

  -- === COMMISSION ===
  "commission_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "commission_status" "FICommissionStatus" NOT NULL DEFAULT 'PENDING',
  "commission_paid_at" TIMESTAMPTZ,
  "commission_clawed_at" TIMESTAMPTZ,
  "commission_clawed_amount" DECIMAL(12,2),

  -- === NOTES ===
  "notes" TEXT,

  -- === AUDIT ===
  "created_by" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "deleted_at" TIMESTAMPTZ,

  CONSTRAINT "deal_fi_products_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "deal_fi_products_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "deal_fi_products_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "deals"("id") ON DELETE CASCADE,
  CONSTRAINT "deal_fi_products_fi_product_id_fkey" FOREIGN KEY ("fi_product_id") REFERENCES "fi_products"("id"),
  CONSTRAINT "deal_fi_products_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id"),
  CONSTRAINT "deal_fi_products_sold_by_user_id_fkey" FOREIGN KEY ("sold_by_user_id") REFERENCES "users"("id"),
  CONSTRAINT "deal_fi_products_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id"),
  CONSTRAINT "deal_fi_products_cancelled_by_fkey" FOREIGN KEY ("cancelled_by") REFERENCES "users"("id")
);

-- Indexes for reporting queries
CREATE INDEX "deal_fi_products_tenant_deal_idx" ON "deal_fi_products"("tenant_id", "deal_id");
CREATE INDEX "deal_fi_products_tenant_product_idx" ON "deal_fi_products"("tenant_id", "fi_product_id");
CREATE INDEX "deal_fi_products_tenant_branch_idx" ON "deal_fi_products"("tenant_id", "branch_id");
CREATE INDEX "deal_fi_products_tenant_status_idx" ON "deal_fi_products"("tenant_id", "status");
CREATE INDEX "deal_fi_products_tenant_sold_at_idx" ON "deal_fi_products"("tenant_id", "sold_at");
CREATE INDEX "deal_fi_products_tenant_type_sold_idx" ON "deal_fi_products"("tenant_id", "product_type", "sold_at");
CREATE INDEX "deal_fi_products_tenant_soldby_sold_idx" ON "deal_fi_products"("tenant_id", "sold_by_user_id", "sold_at");
CREATE INDEX "deal_fi_products_tenant_branch_status_sold_idx" ON "deal_fi_products"("tenant_id", "branch_id", "status", "sold_at");
CREATE INDEX "deal_fi_products_tenant_commission_status_idx" ON "deal_fi_products"("tenant_id", "commission_status");

-- ============================================================================
-- DEAL F&I PRODUCT CLAIMS
-- Track individual claims made against F&I products
-- ============================================================================

CREATE TABLE "deal_fi_product_claims" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "deal_fi_product_id" TEXT NOT NULL,

  -- Claim details
  "claim_number" VARCHAR(100),
  "claim_date" DATE NOT NULL,
  "description" TEXT,
  "amount" DECIMAL(12,2) NOT NULL,
  "status" "FIClaimStatus" NOT NULL DEFAULT 'SUBMITTED',

  -- Resolution
  "resolved_at" TIMESTAMPTZ,
  "resolved_by" TEXT,
  "resolution_notes" TEXT,
  "paid_amount" DECIMAL(12,2),
  "paid_at" TIMESTAMPTZ,

  -- Audit
  "created_by" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT "deal_fi_product_claims_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "deal_fi_product_claims_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "deal_fi_product_claims_deal_fi_product_id_fkey" FOREIGN KEY ("deal_fi_product_id") REFERENCES "deal_fi_products"("id") ON DELETE CASCADE,
  CONSTRAINT "deal_fi_product_claims_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id"),
  CONSTRAINT "deal_fi_product_claims_resolved_by_fkey" FOREIGN KEY ("resolved_by") REFERENCES "users"("id")
);

-- Indexes
CREATE INDEX "deal_fi_product_claims_tenant_product_idx" ON "deal_fi_product_claims"("tenant_id", "deal_fi_product_id");
CREATE INDEX "deal_fi_product_claims_tenant_status_idx" ON "deal_fi_product_claims"("tenant_id", "status");
CREATE INDEX "deal_fi_product_claims_tenant_date_idx" ON "deal_fi_product_claims"("tenant_id", "claim_date");

-- ============================================================================
-- TRIGGER: Auto-update gross_profit on deal_fi_products
-- ============================================================================

CREATE OR REPLACE FUNCTION calculate_fi_gross_profit()
RETURNS TRIGGER AS $$
BEGIN
  NEW.gross_profit := COALESCE(NEW.sell_price, 0) - COALESCE(NEW.cost_price, 0);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER deal_fi_products_gross_profit_trigger
  BEFORE INSERT OR UPDATE OF sell_price, cost_price
  ON deal_fi_products
  FOR EACH ROW
  EXECUTE FUNCTION calculate_fi_gross_profit();

-- ============================================================================
-- TRIGGER: Update claim summary on deal_fi_products when claims change
-- ============================================================================

CREATE OR REPLACE FUNCTION update_fi_product_claim_summary()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    UPDATE deal_fi_products
    SET
      claim_count = (SELECT COUNT(*) FROM deal_fi_product_claims WHERE deal_fi_product_id = OLD.deal_fi_product_id),
      total_claim_amount = COALESCE((SELECT SUM(amount) FROM deal_fi_product_claims WHERE deal_fi_product_id = OLD.deal_fi_product_id), 0),
      last_claim_date = (SELECT MAX(claim_date) FROM deal_fi_product_claims WHERE deal_fi_product_id = OLD.deal_fi_product_id),
      updated_at = now()
    WHERE id = OLD.deal_fi_product_id;
    RETURN OLD;
  ELSE
    UPDATE deal_fi_products
    SET
      claim_count = (SELECT COUNT(*) FROM deal_fi_product_claims WHERE deal_fi_product_id = NEW.deal_fi_product_id),
      total_claim_amount = COALESCE((SELECT SUM(amount) FROM deal_fi_product_claims WHERE deal_fi_product_id = NEW.deal_fi_product_id), 0),
      last_claim_date = (SELECT MAX(claim_date) FROM deal_fi_product_claims WHERE deal_fi_product_id = NEW.deal_fi_product_id),
      updated_at = now()
    WHERE id = NEW.deal_fi_product_id;
    RETURN NEW;
  END IF;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER deal_fi_product_claims_summary_trigger
  AFTER INSERT OR UPDATE OR DELETE
  ON deal_fi_product_claims
  FOR EACH ROW
  EXECUTE FUNCTION update_fi_product_claim_summary();

-- ============================================================================
-- COMMENTS (documentation)
-- ============================================================================

COMMENT ON TABLE fi_providers IS 'F&I product providers/underwriters (e.g., Motorite, Innovation Group, Santam)';
COMMENT ON TABLE fi_product_categories IS 'F&I product category groupings (e.g., Service Contracts, Insurance Products)';
COMMENT ON TABLE fi_products IS 'Master catalog of F&I products available for sale';
COMMENT ON TABLE fi_product_branch_overrides IS 'Branch-specific pricing and availability overrides for F&I products';
COMMENT ON TABLE deal_fi_products IS 'F&I products sold on deals - core table for all F&I metrics (PVR, PPD, penetration, etc.)';
COMMENT ON TABLE deal_fi_product_claims IS 'Individual claims made against F&I products';

COMMENT ON COLUMN deal_fi_products.product_name IS 'Snapshot of product name at time of sale - do not join to fi_products for reporting';
COMMENT ON COLUMN deal_fi_products.gross_profit IS 'Auto-calculated: sell_price - cost_price';
COMMENT ON COLUMN deal_fi_products.commission_status IS 'PENDING until chargeback window passes, then PAYABLE, then PAID or CLAWED_BACK';
