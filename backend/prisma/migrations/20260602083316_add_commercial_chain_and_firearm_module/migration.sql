-- CreateEnum
CREATE TYPE "FirearmStatus" AS ENUM ('in_stock', 'allocated', 'in_service', 'decommissioned');

-- AlterEnum
ALTER TYPE "QuoteStatus" ADD VALUE 'converted';

-- AlterTable
ALTER TABLE "deals" ADD COLUMN     "source_invoice_id" TEXT;

-- CreateTable
CREATE TABLE "firearms" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "make" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "serial_number" TEXT NOT NULL,
    "calibre" TEXT NOT NULL,
    "licence_number" TEXT NOT NULL,
    "licence_holder" TEXT NOT NULL,
    "licence_expiry_at" TIMESTAMP(3) NOT NULL,
    "status" "FirearmStatus" NOT NULL DEFAULT 'in_stock',
    "storage_location" TEXT NOT NULL,
    "notes" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "firearms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "firearm_allocations" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "firearm_id" TEXT NOT NULL,
    "contractor_assignment_id" TEXT NOT NULL,
    "deal_id" TEXT NOT NULL,
    "contractor_id" TEXT NOT NULL,
    "start_at" TIMESTAMP(3) NOT NULL,
    "end_at" TIMESTAMP(3) NOT NULL,
    "is_override" BOOLEAN NOT NULL DEFAULT false,
    "override_reason" TEXT,
    "returned_at" TIMESTAMP(3),
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "firearm_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "firearm_service_events" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "firearm_id" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "recorded_by_user_id" TEXT NOT NULL,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "firearm_service_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "firearms_tenant_id_status_idx" ON "firearms"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "firearms_tenant_id_licence_expiry_at_idx" ON "firearms"("tenant_id", "licence_expiry_at");

-- CreateIndex
CREATE UNIQUE INDEX "firearms_tenant_id_serial_number_key" ON "firearms"("tenant_id", "serial_number");

-- CreateIndex
CREATE UNIQUE INDEX "firearm_allocations_contractor_assignment_id_key" ON "firearm_allocations"("contractor_assignment_id");

-- CreateIndex
CREATE INDEX "firearm_allocations_tenant_id_firearm_id_start_at_end_at_idx" ON "firearm_allocations"("tenant_id", "firearm_id", "start_at", "end_at");

-- CreateIndex
CREATE INDEX "firearm_allocations_tenant_id_contractor_assignment_id_idx" ON "firearm_allocations"("tenant_id", "contractor_assignment_id");

-- CreateIndex
CREATE INDEX "firearm_allocations_tenant_id_deal_id_idx" ON "firearm_allocations"("tenant_id", "deal_id");

-- CreateIndex
CREATE INDEX "firearm_allocations_tenant_id_contractor_id_idx" ON "firearm_allocations"("tenant_id", "contractor_id");

-- CreateIndex
CREATE INDEX "firearm_service_events_tenant_id_firearm_id_idx" ON "firearm_service_events"("tenant_id", "firearm_id");

-- CreateIndex
CREATE INDEX "deals_tenant_id_source_invoice_id_idx" ON "deals"("tenant_id", "source_invoice_id");

-- AddForeignKey
ALTER TABLE "firearms" ADD CONSTRAINT "firearms_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "firearm_allocations" ADD CONSTRAINT "firearm_allocations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "firearm_allocations" ADD CONSTRAINT "firearm_allocations_firearm_id_fkey" FOREIGN KEY ("firearm_id") REFERENCES "firearms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "firearm_allocations" ADD CONSTRAINT "firearm_allocations_contractor_assignment_id_fkey" FOREIGN KEY ("contractor_assignment_id") REFERENCES "contractor_assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "firearm_service_events" ADD CONSTRAINT "firearm_service_events_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "firearm_service_events" ADD CONSTRAINT "firearm_service_events_firearm_id_fkey" FOREIGN KEY ("firearm_id") REFERENCES "firearms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
