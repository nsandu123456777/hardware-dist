-- CreateEnum (if not exists)
DO $$ BEGIN
    CREATE TYPE "FIClaimType" AS ENUM ('ACCIDENT', 'THEFT', 'PROPERTY_DAMAGE', 'FIRE', 'WARRANTY', 'MECHANICAL', 'OTHER');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- CreateEnum (if not exists)
DO $$ BEGIN
    CREATE TYPE "FIClaimDocumentCategory" AS ENUM ('DRIVER_LICENSE', 'THIRD_PARTY_LICENSE', 'CLAIM_FORM', 'POLICE_REPORT', 'ACCIDENT_PHOTOS', 'VEHICLE_DOCUMENTS', 'THEFT_DOCUMENTATION', 'OTHER');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Add new values to FIClaimStatus enum (if not exists)
DO $$ BEGIN
    ALTER TYPE "FIClaimStatus" ADD VALUE 'DRAFT';
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TYPE "FIClaimStatus" ADD VALUE 'CLOSED';
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- CreateTable (if not exists)
CREATE TABLE IF NOT EXISTS "fi_claims" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "deal_fi_product_id" TEXT,
    "contact_id" TEXT,
    "claim_number" TEXT,
    "claim_type" "FIClaimType" NOT NULL,
    "claim_date" TIMESTAMP(3) NOT NULL,
    "description" TEXT,
    "estimated_amount" DECIMAL(12,2),
    "approved_amount" DECIMAL(12,2),
    "status" "FIClaimStatus" NOT NULL DEFAULT 'DRAFT',
    "currency" TEXT NOT NULL DEFAULT 'ZAR',
    "customer_first_name" TEXT,
    "customer_last_name" TEXT,
    "customer_email" TEXT,
    "customer_phone" TEXT,
    "claim_token" TEXT,
    "submitted_via_public" BOOLEAN NOT NULL DEFAULT false,
    "resolved_at" TIMESTAMP(3),
    "resolved_by" TEXT,
    "resolution_notes" TEXT,
    "paid_amount" DECIMAL(12,2),
    "paid_at" TIMESTAMP(3),
    "paid_by" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "fi_claims_pkey" PRIMARY KEY ("id")
);

-- CreateTable (if not exists)
CREATE TABLE IF NOT EXISTS "fi_claim_documents" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "claim_id" TEXT NOT NULL,
    "category" "FIClaimDocumentCategory" NOT NULL,
    "filename" TEXT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "thumbnail_key" TEXT,
    "width" INTEGER,
    "height" INTEGER,
    "description" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "uploaded_by" TEXT,
    "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "fi_claim_documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex (if not exists)
CREATE UNIQUE INDEX IF NOT EXISTS "fi_claims_claim_number_key" ON "fi_claims"("claim_number");
CREATE UNIQUE INDEX IF NOT EXISTS "fi_claims_claim_token_key" ON "fi_claims"("claim_token");
CREATE INDEX IF NOT EXISTS "fi_claims_tenant_id_branch_id_idx" ON "fi_claims"("tenant_id", "branch_id");
CREATE INDEX IF NOT EXISTS "fi_claims_tenant_id_status_idx" ON "fi_claims"("tenant_id", "status");
CREATE INDEX IF NOT EXISTS "fi_claims_tenant_id_claim_type_idx" ON "fi_claims"("tenant_id", "claim_type");
CREATE INDEX IF NOT EXISTS "fi_claims_tenant_id_claim_date_idx" ON "fi_claims"("tenant_id", "claim_date");
CREATE INDEX IF NOT EXISTS "fi_claims_contact_id_idx" ON "fi_claims"("contact_id");
CREATE INDEX IF NOT EXISTS "fi_claims_deal_fi_product_id_idx" ON "fi_claims"("deal_fi_product_id");
CREATE INDEX IF NOT EXISTS "fi_claims_claim_token_idx" ON "fi_claims"("claim_token");
CREATE INDEX IF NOT EXISTS "fi_claim_documents_tenant_id_claim_id_idx" ON "fi_claim_documents"("tenant_id", "claim_id");
CREATE INDEX IF NOT EXISTS "fi_claim_documents_category_idx" ON "fi_claim_documents"("category");

-- AddForeignKey (if not exists)
DO $$ BEGIN
    ALTER TABLE "fi_claims" ADD CONSTRAINT "fi_claims_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE "fi_claims" ADD CONSTRAINT "fi_claims_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE "fi_claims" ADD CONSTRAINT "fi_claims_deal_fi_product_id_fkey" FOREIGN KEY ("deal_fi_product_id") REFERENCES "deal_fi_products"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE "fi_claims" ADD CONSTRAINT "fi_claims_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE "fi_claims" ADD CONSTRAINT "fi_claims_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE "fi_claims" ADD CONSTRAINT "fi_claims_resolved_by_fkey" FOREIGN KEY ("resolved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE "fi_claims" ADD CONSTRAINT "fi_claims_paid_by_fkey" FOREIGN KEY ("paid_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE "fi_claim_documents" ADD CONSTRAINT "fi_claim_documents_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE "fi_claim_documents" ADD CONSTRAINT "fi_claim_documents_claim_id_fkey" FOREIGN KEY ("claim_id") REFERENCES "fi_claims"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE "fi_claim_documents" ADD CONSTRAINT "fi_claim_documents_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
