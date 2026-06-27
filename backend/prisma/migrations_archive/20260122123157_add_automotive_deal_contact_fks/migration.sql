-- AlterTable
ALTER TABLE "contacts" ADD COLUMN     "primary_branch_id" TEXT;

-- AlterTable
ALTER TABLE "deals" ADD COLUMN     "branch_id" TEXT,
ADD COLUMN     "vehicle_id" TEXT;

-- CreateIndex
CREATE INDEX "contacts_primary_branch_id_idx" ON "contacts"("primary_branch_id");

-- CreateIndex
CREATE INDEX "deals_vehicleId_idx" ON "deals"("vehicle_id");

-- CreateIndex
CREATE INDEX "deals_branchId_idx" ON "deals"("branch_id");

-- AddForeignKey
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_primary_branch_id_fkey" FOREIGN KEY ("primary_branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deals" ADD CONSTRAINT "deals_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deals" ADD CONSTRAINT "deals_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
