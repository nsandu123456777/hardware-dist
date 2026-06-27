-- Rollback: 20260114_add_smart_groups
-- Removes smart group functionality from contact_groups

-- ============================================================================
-- PHASE 1: Remove migration record from _prisma_migrations
-- ============================================================================

DELETE FROM "_prisma_migrations"
WHERE "migration_name" = '20260114_add_smart_groups';

-- ============================================================================
-- PHASE 2: Drop index
-- ============================================================================

DROP INDEX IF EXISTS "contact_groups_tenant_id_type_idx";

-- ============================================================================
-- PHASE 3: Drop columns from contact_groups
-- ============================================================================

ALTER TABLE "contact_groups" DROP COLUMN IF EXISTS "filter_criteria";
ALTER TABLE "contact_groups" DROP COLUMN IF EXISTS "type";

-- ============================================================================
-- PHASE 4: Drop ContactGroupType enum
-- ============================================================================

DROP TYPE IF EXISTS "ContactGroupType";
