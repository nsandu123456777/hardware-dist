-- CreateEnum
CREATE TYPE "ContactType" AS ENUM ('client', 'contractor', 'lead', 'vendor', 'other');

-- AlterTable
ALTER TABLE "contacts" ADD COLUMN     "contact_type" "ContactType";

-- CreateIndex
CREATE INDEX "contacts_tenant_id_contact_type_idx" ON "contacts"("tenant_id", "contact_type");
