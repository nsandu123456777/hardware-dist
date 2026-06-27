-- Market Intelligence Tables
-- MarketListing: Cached listings from external marketplaces
-- VehicleMarketComparison: Comparison results for vehicles

-- CreateTable
CREATE TABLE IF NOT EXISTS "market_listings" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "external_id" TEXT NOT NULL,
    "source_url" TEXT NOT NULL,
    "make" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "variant" TEXT,
    "year" INTEGER NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,
    "mileage" INTEGER,
    "transmission" TEXT,
    "fuel_type" TEXT,
    "body_type" TEXT,
    "color" TEXT,
    "condition" TEXT,
    "seller_type" TEXT NOT NULL DEFAULT 'dealer',
    "seller_name" TEXT,
    "location" TEXT,
    "listing_date" TIMESTAMP(3),
    "image_url" TEXT,
    "description" TEXT,
    "scraped_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "market_listings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "vehicle_market_comparisons" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "vehicle_id" TEXT NOT NULL,
    "vehicle_price" DECIMAL(12,2) NOT NULL,
    "market_average" DECIMAL(12,2) NOT NULL,
    "market_median" DECIMAL(12,2) NOT NULL,
    "market_low" DECIMAL(12,2) NOT NULL,
    "market_high" DECIMAL(12,2) NOT NULL,
    "listings_count" INTEGER NOT NULL,
    "price_deviation" DECIMAL(8,2) NOT NULL,
    "price_position" TEXT NOT NULL,
    "matched_listings" JSONB NOT NULL DEFAULT '[]',
    "ai_analysis" TEXT,
    "ai_recommendation" TEXT,
    "suggested_price" DECIMAL(12,2),
    "ai_confidence" DOUBLE PRECISION,
    "compared_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "valid_until" TIMESTAMP(3) NOT NULL,
    "source_run_id" TEXT,

    CONSTRAINT "vehicle_market_comparisons_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "market_listings_source_external_id_key" ON "market_listings"("source", "external_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "market_listings_tenant_id_idx" ON "market_listings"("tenant_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "market_listings_make_model_idx" ON "market_listings"("make", "model");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "market_listings_is_active_expires_at_idx" ON "market_listings"("is_active", "expires_at");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "vehicle_market_comparisons_tenant_id_idx" ON "vehicle_market_comparisons"("tenant_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "vehicle_market_comparisons_vehicle_id_idx" ON "vehicle_market_comparisons"("vehicle_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "vehicle_market_comparisons_valid_until_idx" ON "vehicle_market_comparisons"("valid_until");

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'market_listings_tenant_id_fkey') THEN
        ALTER TABLE "market_listings" ADD CONSTRAINT "market_listings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END
$$;

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'vehicle_market_comparisons_tenant_id_fkey') THEN
        ALTER TABLE "vehicle_market_comparisons" ADD CONSTRAINT "vehicle_market_comparisons_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END
$$;

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'vehicle_market_comparisons_vehicle_id_fkey') THEN
        ALTER TABLE "vehicle_market_comparisons" ADD CONSTRAINT "vehicle_market_comparisons_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END
$$;
