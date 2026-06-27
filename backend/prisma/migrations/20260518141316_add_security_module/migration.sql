-- CreateEnum
CREATE TYPE "PsiraGrade" AS ENUM ('A', 'B', 'C', 'D', 'E');

-- CreateEnum
CREATE TYPE "ContractorRole" AS ENUM ('armed_guard', 'unarmed_guard', 'close_protection', 'tactical', 'driver', 'escort');

-- CreateEnum
CREATE TYPE "ContractorAssignmentStatus" AS ENUM ('assigned', 'confirmed', 'on_site', 'completed', 'cancelled');

-- CreateEnum
CREATE TYPE "QuoteRequestStatus" AS ENUM ('parsed', 'reviewed', 'quoted', 'rejected');

-- DropForeignKey
ALTER TABLE "activities" DROP CONSTRAINT "activities_company_id_fkey";

-- DropForeignKey
ALTER TABLE "bookings" DROP CONSTRAINT "bookings_company_id_fkey";

-- DropForeignKey
ALTER TABLE "contacts" DROP CONSTRAINT "contacts_company_id_fkey";

-- DropForeignKey
ALTER TABLE "deals" DROP CONSTRAINT "deals_company_id_fkey";

-- DropForeignKey
ALTER TABLE "invoices" DROP CONSTRAINT "invoices_company_id_fkey";

-- DropForeignKey
ALTER TABLE "quotes" DROP CONSTRAINT "quotes_company_id_fkey";

-- DropIndex
DROP INDEX "activities_tenant_id_company_id_idx";

-- DropIndex
DROP INDEX "bookings_company_id_idx";

-- DropIndex
DROP INDEX "contacts_tenant_id_company_id_idx";

-- DropIndex
DROP INDEX "deals_company_id_idx";

-- DropIndex
DROP INDEX "invoices_tenant_id_company_id_idx";

-- DropIndex
DROP INDEX "quotes_company_id_idx";

-- DropIndex
DROP INDEX "tenants_default_invoice_template_id_idx";

-- DropIndex
DROP INDEX "tenants_default_quote_template_id_idx";

-- CreateTable
CREATE TABLE "contractor_profiles" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "contact_id" TEXT NOT NULL,
    "psira_grade" "PsiraGrade",
    "psira_number" TEXT,
    "firearm_competent" BOOLEAN NOT NULL DEFAULT false,
    "first_aid_certified" BOOLEAN NOT NULL DEFAULT false,
    "defensive_driving" BOOLEAN NOT NULL DEFAULT false,
    "documents" JSONB NOT NULL DEFAULT '[]',
    "notes" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "contractor_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contractor_assignments" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "contractor_id" TEXT NOT NULL,
    "deal_id" TEXT NOT NULL,
    "role" "ContractorRole" NOT NULL,
    "start_at" TIMESTAMP(3) NOT NULL,
    "end_at" TIMESTAMP(3) NOT NULL,
    "status" "ContractorAssignmentStatus" NOT NULL DEFAULT 'assigned',
    "notes" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "contractor_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "security_quote_requests" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "conversation_id" TEXT,
    "message_id" TEXT,
    "source_text" TEXT NOT NULL,
    "client_name" TEXT,
    "client_email" TEXT,
    "client_phone" TEXT,
    "personnel_count" INTEGER,
    "role_type" "ContractorRole",
    "hours" INTEGER,
    "start_date" TIMESTAMP(3),
    "end_date" TIMESTAMP(3),
    "location" TEXT,
    "notes" TEXT,
    "ai_model" TEXT,
    "ai_confidence" DOUBLE PRECISION,
    "ai_raw_response" JSONB,
    "status" "QuoteRequestStatus" NOT NULL DEFAULT 'parsed',
    "quote_id" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "security_quote_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "contractor_profiles_contact_id_key" ON "contractor_profiles"("contact_id");

-- CreateIndex
CREATE INDEX "contractor_profiles_tenant_id_idx" ON "contractor_profiles"("tenant_id");

-- CreateIndex
CREATE INDEX "contractor_profiles_tenant_id_active_idx" ON "contractor_profiles"("tenant_id", "active");

-- CreateIndex
CREATE INDEX "contractor_profiles_tenant_id_psira_grade_idx" ON "contractor_profiles"("tenant_id", "psira_grade");

-- CreateIndex
CREATE INDEX "contractor_assignments_tenant_id_idx" ON "contractor_assignments"("tenant_id");

-- CreateIndex
CREATE INDEX "contractor_assignments_tenant_id_contractor_id_start_at_end_idx" ON "contractor_assignments"("tenant_id", "contractor_id", "start_at", "end_at");

-- CreateIndex
CREATE INDEX "contractor_assignments_deal_id_idx" ON "contractor_assignments"("deal_id");

-- CreateIndex
CREATE INDEX "contractor_assignments_start_at_end_at_idx" ON "contractor_assignments"("start_at", "end_at");

-- CreateIndex
CREATE UNIQUE INDEX "security_quote_requests_quote_id_key" ON "security_quote_requests"("quote_id");

-- CreateIndex
CREATE INDEX "security_quote_requests_tenant_id_idx" ON "security_quote_requests"("tenant_id");

-- CreateIndex
CREATE INDEX "security_quote_requests_tenant_id_status_idx" ON "security_quote_requests"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "security_quote_requests_conversation_id_idx" ON "security_quote_requests"("conversation_id");

-- AddForeignKey
ALTER TABLE "contractor_profiles" ADD CONSTRAINT "contractor_profiles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contractor_profiles" ADD CONSTRAINT "contractor_profiles_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contractor_profiles" ADD CONSTRAINT "contractor_profiles_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contractor_assignments" ADD CONSTRAINT "contractor_assignments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contractor_assignments" ADD CONSTRAINT "contractor_assignments_contractor_id_fkey" FOREIGN KEY ("contractor_id") REFERENCES "contacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contractor_assignments" ADD CONSTRAINT "contractor_assignments_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "deals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contractor_assignments" ADD CONSTRAINT "contractor_assignments_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "security_quote_requests" ADD CONSTRAINT "security_quote_requests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "security_quote_requests" ADD CONSTRAINT "security_quote_requests_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "security_quote_requests" ADD CONSTRAINT "security_quote_requests_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "security_quote_requests" ADD CONSTRAINT "security_quote_requests_quote_id_fkey" FOREIGN KEY ("quote_id") REFERENCES "quotes"("id") ON DELETE SET NULL ON UPDATE CASCADE;
