-- AlterTable
ALTER TABLE "contractor_assignments" ADD COLUMN     "actual_end_at" TIMESTAMP(3),
ADD COLUMN     "actual_start_at" TIMESTAMP(3),
ADD COLUMN     "cancellation_reason" TEXT,
ADD COLUMN     "no_show_flag" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "contractor_profiles" ADD COLUMN     "date_of_birth" TIMESTAMP(3),
ADD COLUMN     "drivers_license_expiry_at" TIMESTAMP(3),
ADD COLUMN     "firearm_competency_expiry_at" TIMESTAMP(3),
ADD COLUMN     "first_aid_expiry_at" TIMESTAMP(3),
ADD COLUMN     "id_document_expiry_at" TIMESTAMP(3),
ADD COLUMN     "id_number" TEXT,
ADD COLUMN     "medical_expiry_at" TIMESTAMP(3),
ADD COLUMN     "psira_expiry_at" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "contractor_profiles_tenant_id_psira_expiry_at_idx" ON "contractor_profiles"("tenant_id", "psira_expiry_at");

-- CreateIndex
CREATE INDEX "contractor_profiles_tenant_id_firearm_competency_expiry_at_idx" ON "contractor_profiles"("tenant_id", "firearm_competency_expiry_at");

-- CreateIndex
CREATE INDEX "contractor_profiles_tenant_id_first_aid_expiry_at_idx" ON "contractor_profiles"("tenant_id", "first_aid_expiry_at");

-- CreateIndex
CREATE INDEX "contractor_profiles_tenant_id_medical_expiry_at_idx" ON "contractor_profiles"("tenant_id", "medical_expiry_at");

-- CreateIndex
CREATE INDEX "contractor_profiles_tenant_id_id_document_expiry_at_idx" ON "contractor_profiles"("tenant_id", "id_document_expiry_at");

-- CreateIndex
CREATE INDEX "contractor_profiles_tenant_id_drivers_license_expiry_at_idx" ON "contractor_profiles"("tenant_id", "drivers_license_expiry_at");
