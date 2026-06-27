-- Rollback: 20260114_add_group_automations
-- Removes group-based automation tables, triggers, and enum types

-- ============================================================================
-- PHASE 1: Drop trigger and function
-- ============================================================================

DROP TRIGGER IF EXISTS update_group_automations_updated_at ON group_automations;
DROP FUNCTION IF EXISTS update_updated_at_column();

-- ============================================================================
-- PHASE 2: Drop foreign key constraints
-- ============================================================================

ALTER TABLE "smart_group_membership_cache"
    DROP CONSTRAINT IF EXISTS "smart_group_membership_cache_contact_id_fkey";

ALTER TABLE "smart_group_membership_cache"
    DROP CONSTRAINT IF EXISTS "smart_group_membership_cache_group_id_fkey";

ALTER TABLE "automation_executions"
    DROP CONSTRAINT IF EXISTS "automation_executions_contact_id_fkey";

ALTER TABLE "automation_executions"
    DROP CONSTRAINT IF EXISTS "automation_executions_automation_id_fkey";

ALTER TABLE "group_automations"
    DROP CONSTRAINT IF EXISTS "group_automations_created_by_fkey";

ALTER TABLE "group_automations"
    DROP CONSTRAINT IF EXISTS "group_automations_group_id_fkey";

ALTER TABLE "group_automations"
    DROP CONSTRAINT IF EXISTS "group_automations_tenant_id_fkey";

-- ============================================================================
-- PHASE 3: Drop indexes
-- ============================================================================

DROP INDEX IF EXISTS "smart_group_membership_cache_contact_id_idx";
DROP INDEX IF EXISTS "smart_group_membership_cache_group_id_idx";
DROP INDEX IF EXISTS "smart_group_membership_cache_group_id_contact_id_key";

DROP INDEX IF EXISTS "automation_executions_contact_id_idx";
DROP INDEX IF EXISTS "automation_executions_automation_id_status_idx";
DROP INDEX IF EXISTS "automation_executions_automation_id_idx";

DROP INDEX IF EXISTS "group_automations_tenant_id_group_id_idx";
DROP INDEX IF EXISTS "group_automations_group_id_idx";
DROP INDEX IF EXISTS "group_automations_tenant_id_idx";

-- ============================================================================
-- PHASE 4: Drop tables
-- ============================================================================

DROP TABLE IF EXISTS "smart_group_membership_cache";
DROP TABLE IF EXISTS "automation_executions";
DROP TABLE IF EXISTS "group_automations";

-- ============================================================================
-- PHASE 5: Drop enum types
-- ============================================================================

DROP TYPE IF EXISTS "AutomationExecutionStatus";
DROP TYPE IF EXISTS "AutomationAction";
DROP TYPE IF EXISTS "AutomationTrigger";
