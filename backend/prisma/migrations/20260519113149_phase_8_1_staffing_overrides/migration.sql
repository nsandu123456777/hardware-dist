-- AlterTable
ALTER TABLE "contractor_assignments" ADD COLUMN     "is_override" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "override_reason" TEXT,
ADD COLUMN     "slot_index" INTEGER;

-- CreateTable
CREATE TABLE "deal_staffing_requirements" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "deal_id" TEXT NOT NULL,
    "role" "ContractorRole" NOT NULL,
    "required_count" INTEGER NOT NULL,
    "notes" TEXT,
    "slot_details" JSONB,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "deal_staffing_requirements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "deal_staffing_requirements_tenant_id_idx" ON "deal_staffing_requirements"("tenant_id");

-- CreateIndex
CREATE INDEX "deal_staffing_requirements_deal_id_idx" ON "deal_staffing_requirements"("deal_id");

-- CreateIndex
CREATE INDEX "contractor_assignments_deal_id_slot_index_idx" ON "contractor_assignments"("deal_id", "slot_index");

-- AddForeignKey
ALTER TABLE "deal_staffing_requirements" ADD CONSTRAINT "deal_staffing_requirements_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_staffing_requirements" ADD CONSTRAINT "deal_staffing_requirements_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "deals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_staffing_requirements" ADD CONSTRAINT "deal_staffing_requirements_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
