-- Phase 5: Group-Based Automations Migration
-- Verified against existing schema: all ID columns are TEXT
-- APPLIED: 2026-01-14

-- ============================================================================
-- PHASE 1: Create enum types
-- ============================================================================

DO $$ BEGIN
    CREATE TYPE "AutomationTrigger" AS ENUM ('on_group_enter', 'on_group_leave');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "AutomationAction" AS ENUM ('start_sequence', 'send_notification', 'update_field', 'webhook');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "AutomationExecutionStatus" AS ENUM ('pending', 'running', 'success', 'failed', 'skipped');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- ============================================================================
-- PHASE 2: Create tables
-- ============================================================================

CREATE TABLE IF NOT EXISTS "group_automations" (
    "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
    "tenant_id" TEXT NOT NULL,
    "group_id" TEXT NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "trigger_type" "AutomationTrigger" NOT NULL,
    "action_type" "AutomationAction" NOT NULL,
    "action_config" JSONB NOT NULL,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "group_automations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "automation_executions" (
    "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
    "automation_id" TEXT NOT NULL,
    "contact_id" TEXT NOT NULL,
    "status" "AutomationExecutionStatus" NOT NULL DEFAULT 'pending',
    "error_message" TEXT,
    "executed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),
    "metadata" JSONB,

    CONSTRAINT "automation_executions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "smart_group_membership_cache" (
    "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
    "group_id" TEXT NOT NULL,
    "contact_id" TEXT NOT NULL,
    "cached_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "smart_group_membership_cache_pkey" PRIMARY KEY ("id")
);

-- ============================================================================
-- PHASE 3: Create indexes
-- ============================================================================

CREATE INDEX IF NOT EXISTS "group_automations_tenant_id_idx" ON "group_automations"("tenant_id");
CREATE INDEX IF NOT EXISTS "group_automations_group_id_idx" ON "group_automations"("group_id");
CREATE INDEX IF NOT EXISTS "group_automations_tenant_id_group_id_idx" ON "group_automations"("tenant_id", "group_id");

CREATE INDEX IF NOT EXISTS "automation_executions_automation_id_idx" ON "automation_executions"("automation_id");
CREATE INDEX IF NOT EXISTS "automation_executions_automation_id_status_idx" ON "automation_executions"("automation_id", "status");
CREATE INDEX IF NOT EXISTS "automation_executions_contact_id_idx" ON "automation_executions"("contact_id");

CREATE UNIQUE INDEX IF NOT EXISTS "smart_group_membership_cache_group_id_contact_id_key" ON "smart_group_membership_cache"("group_id", "contact_id");
CREATE INDEX IF NOT EXISTS "smart_group_membership_cache_group_id_idx" ON "smart_group_membership_cache"("group_id");
CREATE INDEX IF NOT EXISTS "smart_group_membership_cache_contact_id_idx" ON "smart_group_membership_cache"("contact_id");

-- ============================================================================
-- PHASE 4: Add foreign key constraints
-- ============================================================================

ALTER TABLE "group_automations"
    ADD CONSTRAINT "group_automations_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "group_automations"
    ADD CONSTRAINT "group_automations_group_id_fkey"
    FOREIGN KEY ("group_id") REFERENCES "public"."contact_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "group_automations"
    ADD CONSTRAINT "group_automations_created_by_fkey"
    FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "automation_executions"
    ADD CONSTRAINT "automation_executions_automation_id_fkey"
    FOREIGN KEY ("automation_id") REFERENCES "public"."group_automations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "automation_executions"
    ADD CONSTRAINT "automation_executions_contact_id_fkey"
    FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "smart_group_membership_cache"
    ADD CONSTRAINT "smart_group_membership_cache_group_id_fkey"
    FOREIGN KEY ("group_id") REFERENCES "public"."contact_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "smart_group_membership_cache"
    ADD CONSTRAINT "smart_group_membership_cache_contact_id_fkey"
    FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ============================================================================
-- PHASE 5: Add trigger for updated_at timestamp
-- ============================================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

DROP TRIGGER IF EXISTS update_group_automations_updated_at ON group_automations;
CREATE TRIGGER update_group_automations_updated_at
    BEFORE UPDATE ON group_automations
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
