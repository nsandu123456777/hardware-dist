-- CreateEnum: Vehicle status for automotive inventory
CREATE TYPE "VehicleStatus" AS ENUM ('IN_STOCK', 'RESERVED', 'SOLD', 'IN_TRANSIT', 'IN_WORKSHOP');

-- CreateEnum: Vehicle fuel type
CREATE TYPE "FuelType" AS ENUM ('PETROL', 'DIESEL', 'HYBRID', 'ELECTRIC', 'PLUGIN_HYBRID', 'OTHER');

-- CreateEnum: Vehicle transmission type
CREATE TYPE "TransmissionType" AS ENUM ('MANUAL', 'AUTOMATIC', 'CVT', 'DCT', 'OTHER');

-- CreateEnum: Vehicle drivetrain type
CREATE TYPE "DrivetrainType" AS ENUM ('FWD', 'RWD', 'AWD', 'FOUR_WD');

-- CreateTable: Vehicle - Core inventory entity for automotive tenants
CREATE TABLE "vehicles" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "vin" TEXT,
    "stock_number" TEXT NOT NULL,
    "registration_no" TEXT,
    "make" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "variant" TEXT,
    "year" INTEGER NOT NULL,
    "body_type" TEXT,
    "engine_size" TEXT,
    "engine_code" TEXT,
    "fuel_type" "FuelType",
    "transmission" "TransmissionType",
    "drivetrain" "DrivetrainType",
    "seats" INTEGER,
    "doors" INTEGER,
    "mileage" INTEGER NOT NULL DEFAULT 0,
    "mileage_unit" TEXT NOT NULL DEFAULT 'km',
    "exterior_color" TEXT,
    "interior_color" TEXT,
    "cost_price" DECIMAL(12,2),
    "list_price" DECIMAL(12,2),
    "sale_price" DECIMAL(12,2),
    "currency" TEXT NOT NULL DEFAULT 'ZAR',
    "status" "VehicleStatus" NOT NULL DEFAULT 'IN_STOCK',
    "condition" TEXT,
    "features" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "description" TEXT,
    "notes" TEXT,
    "purchase_date" TIMESTAMP(3),
    "sold_date" TIMESTAMP(3),
    "arrival_date" TIMESTAMP(3),
    "source" TEXT,
    "source_id" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "vehicles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "vehicles_tenant_id_stock_number_key" ON "vehicles"("tenant_id", "stock_number");

-- CreateIndex
CREATE UNIQUE INDEX "vehicles_tenant_id_vin_key" ON "vehicles"("tenant_id", "vin");

-- CreateIndex
CREATE INDEX "vehicles_tenant_id_idx" ON "vehicles"("tenant_id");

-- CreateIndex
CREATE INDEX "vehicles_tenant_id_branch_id_idx" ON "vehicles"("tenant_id", "branch_id");

-- CreateIndex
CREATE INDEX "vehicles_tenant_id_status_idx" ON "vehicles"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "vehicles_tenant_id_make_model_year_idx" ON "vehicles"("tenant_id", "make", "model", "year");

-- CreateIndex
CREATE INDEX "vehicles_tenant_id_branch_id_status_idx" ON "vehicles"("tenant_id", "branch_id", "status");

-- CreateIndex
CREATE INDEX "vehicles_branch_id_idx" ON "vehicles"("branch_id");

-- CreateIndex
CREATE INDEX "vehicles_created_by_idx" ON "vehicles"("created_by");

-- AddForeignKey
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
