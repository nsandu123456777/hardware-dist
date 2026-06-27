-- AlterTable
ALTER TABLE "contractor_profiles" ADD COLUMN     "deleted_at" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "contractor_profiles_tenant_id_deleted_at_idx" ON "contractor_profiles"("tenant_id", "deleted_at");
