-- CreateEnum (if not exists)
DO $$ BEGIN
    CREATE TYPE "DataSubjectRequestType" AS ENUM ('access', 'rectification', 'deletion', 'portability', 'restriction', 'objection');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "DataSubjectRequestStatus" AS ENUM ('pending', 'verifying', 'processing', 'completed', 'rejected', 'cancelled');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "DataSubjectRequestPriority" AS ENUM ('low', 'normal', 'high', 'urgent');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "data_subject_requests" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "contact_id" TEXT NOT NULL,
    "request_type" "DataSubjectRequestType" NOT NULL,
    "status" "DataSubjectRequestStatus" NOT NULL DEFAULT 'pending',
    "priority" "DataSubjectRequestPriority" NOT NULL DEFAULT 'normal',
    "requested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "request_source" TEXT NOT NULL,
    "request_method" TEXT,
    "requester_name" TEXT,
    "requester_email" TEXT,
    "requester_phone" TEXT,
    "identity_verified" BOOLEAN NOT NULL DEFAULT false,
    "identity_verified_at" TIMESTAMP(3),
    "identity_verified_by" TEXT,
    "verification_method" TEXT,
    "assigned_to" TEXT,
    "due_at" TIMESTAMP(3) NOT NULL,
    "responded_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "rejected_at" TIMESTAMP(3),
    "rejection_reason" TEXT,
    "deletion_scope" JSONB,
    "deletion_details" TEXT,
    "export_format" TEXT,
    "export_url" TEXT,
    "export_expires_at" TIMESTAMP(3),
    "rectification_details" JSONB,
    "internal_notes" TEXT,
    "response_notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" TEXT,

    CONSTRAINT "data_subject_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "data_subject_request_logs" (
    "id" TEXT NOT NULL,
    "request_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "details" TEXT,
    "metadata" JSONB,
    "performed_by" TEXT,
    "performed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "data_subject_request_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "compliance_action_logs" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "action_type" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT,
    "details" JSONB,
    "affected_count" INTEGER,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "performed_by" TEXT,
    "performed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "compliance_action_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex (if not exists)
CREATE INDEX IF NOT EXISTS "data_subject_requests_tenant_id_idx" ON "data_subject_requests"("tenant_id");
CREATE INDEX IF NOT EXISTS "data_subject_requests_tenant_id_status_idx" ON "data_subject_requests"("tenant_id", "status");
CREATE INDEX IF NOT EXISTS "data_subject_requests_tenant_id_request_type_idx" ON "data_subject_requests"("tenant_id", "request_type");
CREATE INDEX IF NOT EXISTS "data_subject_requests_tenant_id_due_at_idx" ON "data_subject_requests"("tenant_id", "due_at");
CREATE INDEX IF NOT EXISTS "data_subject_requests_contact_id_idx" ON "data_subject_requests"("contact_id");
CREATE INDEX IF NOT EXISTS "data_subject_requests_assigned_to_idx" ON "data_subject_requests"("assigned_to");

CREATE INDEX IF NOT EXISTS "data_subject_request_logs_request_id_idx" ON "data_subject_request_logs"("request_id");
CREATE INDEX IF NOT EXISTS "data_subject_request_logs_performed_by_idx" ON "data_subject_request_logs"("performed_by");

CREATE INDEX IF NOT EXISTS "compliance_action_logs_tenant_id_idx" ON "compliance_action_logs"("tenant_id");
CREATE INDEX IF NOT EXISTS "compliance_action_logs_tenant_id_action_type_idx" ON "compliance_action_logs"("tenant_id", "action_type");
CREATE INDEX IF NOT EXISTS "compliance_action_logs_tenant_id_entity_type_entity_id_idx" ON "compliance_action_logs"("tenant_id", "entity_type", "entity_id");
CREATE INDEX IF NOT EXISTS "compliance_action_logs_performed_by_idx" ON "compliance_action_logs"("performed_by");
CREATE INDEX IF NOT EXISTS "compliance_action_logs_performed_at_idx" ON "compliance_action_logs"("performed_at");

-- AddForeignKey (with IF NOT EXISTS pattern)
DO $$ BEGIN
    ALTER TABLE "data_subject_requests" ADD CONSTRAINT "data_subject_requests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE "data_subject_requests" ADD CONSTRAINT "data_subject_requests_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE "data_subject_requests" ADD CONSTRAINT "data_subject_requests_assigned_to_fkey" FOREIGN KEY ("assigned_to") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE "data_subject_requests" ADD CONSTRAINT "data_subject_requests_identity_verified_by_fkey" FOREIGN KEY ("identity_verified_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE "data_subject_requests" ADD CONSTRAINT "data_subject_requests_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE "data_subject_request_logs" ADD CONSTRAINT "data_subject_request_logs_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "data_subject_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE "data_subject_request_logs" ADD CONSTRAINT "data_subject_request_logs_performed_by_fkey" FOREIGN KEY ("performed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE "compliance_action_logs" ADD CONSTRAINT "compliance_action_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE "compliance_action_logs" ADD CONSTRAINT "compliance_action_logs_performed_by_fkey" FOREIGN KEY ("performed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
