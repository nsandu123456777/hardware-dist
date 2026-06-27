-- CreateEnum: TradeInStatus
DO $$ BEGIN
  CREATE TYPE "TradeInStatus" AS ENUM ('PENDING', 'APPRAISED', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'COMPLETED', 'CANCELLED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- CreateEnum: ConditionRating
DO $$ BEGIN
  CREATE TYPE "ConditionRating" AS ENUM ('EXCELLENT', 'GOOD', 'FAIR', 'POOR');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- CreateEnum: TradeInMediaType
DO $$ BEGIN
  CREATE TYPE "TradeInMediaType" AS ENUM ('PHOTO', 'VIDEO', 'DOCUMENT');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- CreateTable: trade_ins
CREATE TABLE IF NOT EXISTS "trade_ins" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "vin" VARCHAR(17),
    "make" VARCHAR(50) NOT NULL,
    "model" VARCHAR(50) NOT NULL,
    "variant" VARCHAR(100),
    "year" INTEGER NOT NULL,
    "body_type" VARCHAR(50),
    "engine_size" VARCHAR(20),
    "fuel_type" "FuelType",
    "transmission" "TransmissionType",
    "drivetrain" "DrivetrainType",
    "mileage" INTEGER NOT NULL DEFAULT 0,
    "mileage_unit" VARCHAR(5) NOT NULL DEFAULT 'km',
    "exterior_color" VARCHAR(50),
    "interior_color" VARCHAR(50),
    "registration_no" VARCHAR(20),
    "exterior_condition" "ConditionRating",
    "interior_condition" "ConditionRating",
    "mechanical_condition" "ConditionRating",
    "overall_condition" "ConditionRating",
    "has_service_history" BOOLEAN NOT NULL DEFAULT false,
    "has_damage" BOOLEAN NOT NULL DEFAULT false,
    "damage_description" TEXT,
    "market_value" DECIMAL(12,2),
    "offered_value" DECIMAL(12,2),
    "accepted_value" DECIMAL(12,2),
    "currency" VARCHAR(3) NOT NULL DEFAULT 'ZAR',
    "status" "TradeInStatus" NOT NULL DEFAULT 'PENDING',
    "appraised_at" TIMESTAMP(3),
    "appraised_by" TEXT,
    "customer_notes" TEXT,
    "appraisal_notes" TEXT,
    "internal_notes" TEXT,
    "converted_vehicle_id" TEXT,
    "converted_at" TIMESTAMP(3),
    "converted_by" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "trade_ins_pkey" PRIMARY KEY ("id")
);

-- CreateTable: trade_in_contacts
CREATE TABLE IF NOT EXISTS "trade_in_contacts" (
    "id" TEXT NOT NULL,
    "trade_in_id" TEXT NOT NULL,
    "contact_id" TEXT NOT NULL,
    "role" TEXT,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "trade_in_contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable: trade_in_media_items
CREATE TABLE IF NOT EXISTS "trade_in_media_items" (
    "id" TEXT NOT NULL,
    "trade_in_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "type" "TradeInMediaType" NOT NULL DEFAULT 'PHOTO',
    "filename" VARCHAR(255) NOT NULL,
    "url" TEXT NOT NULL,
    "thumbnail_url" TEXT,
    "mime_type" VARCHAR(100) NOT NULL,
    "size" INTEGER NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "caption" VARCHAR(500),
    "alt_text" VARCHAR(200),
    "category" VARCHAR(50),
    "width" INTEGER,
    "height" INTEGER,
    "uploaded_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "trade_in_media_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable: deal_trade_ins
CREATE TABLE IF NOT EXISTS "deal_trade_ins" (
    "id" TEXT NOT NULL,
    "deal_id" TEXT NOT NULL,
    "trade_in_id" TEXT NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deal_trade_ins_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "trade_ins_tenant_id_vin_key" ON "trade_ins"("tenant_id", "vin");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "trade_ins_converted_vehicle_id_key" ON "trade_ins"("converted_vehicle_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "trade_ins_tenant_id_idx" ON "trade_ins"("tenant_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "trade_ins_tenant_id_branch_id_idx" ON "trade_ins"("tenant_id", "branch_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "trade_ins_tenant_id_status_idx" ON "trade_ins"("tenant_id", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "trade_ins_tenant_id_make_model_year_idx" ON "trade_ins"("tenant_id", "make", "model", "year");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "trade_ins_converted_vehicle_id_idx" ON "trade_ins"("converted_vehicle_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "trade_in_contacts_trade_in_id_contact_id_key" ON "trade_in_contacts"("trade_in_id", "contact_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "trade_in_contacts_trade_in_id_idx" ON "trade_in_contacts"("trade_in_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "trade_in_contacts_contact_id_idx" ON "trade_in_contacts"("contact_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "trade_in_media_items_trade_in_id_idx" ON "trade_in_media_items"("trade_in_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "trade_in_media_items_tenant_id_idx" ON "trade_in_media_items"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "deal_trade_ins_deal_id_trade_in_id_key" ON "deal_trade_ins"("deal_id", "trade_in_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "deal_trade_ins_deal_id_idx" ON "deal_trade_ins"("deal_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "deal_trade_ins_trade_in_id_idx" ON "deal_trade_ins"("trade_in_id");

-- AddForeignKey
ALTER TABLE "trade_ins" ADD CONSTRAINT "trade_ins_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trade_ins" ADD CONSTRAINT "trade_ins_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trade_ins" ADD CONSTRAINT "trade_ins_converted_vehicle_id_fkey" FOREIGN KEY ("converted_vehicle_id") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trade_in_contacts" ADD CONSTRAINT "trade_in_contacts_trade_in_id_fkey" FOREIGN KEY ("trade_in_id") REFERENCES "trade_ins"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trade_in_contacts" ADD CONSTRAINT "trade_in_contacts_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trade_in_media_items" ADD CONSTRAINT "trade_in_media_items_trade_in_id_fkey" FOREIGN KEY ("trade_in_id") REFERENCES "trade_ins"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trade_in_media_items" ADD CONSTRAINT "trade_in_media_items_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_trade_ins" ADD CONSTRAINT "deal_trade_ins_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "deals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_trade_ins" ADD CONSTRAINT "deal_trade_ins_trade_in_id_fkey" FOREIGN KEY ("trade_in_id") REFERENCES "trade_ins"("id") ON DELETE CASCADE ON UPDATE CASCADE;
