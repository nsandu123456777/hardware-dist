-- Rollback: 20260117_smart_folders
-- Removes smart folder functionality from inbox_folders

-- ============================================================================
-- PHASE 1: Remove migration record from _prisma_migrations
-- ============================================================================

DELETE FROM "_prisma_migrations"
WHERE "migration_name" = '20260117_smart_folders';

-- ============================================================================
-- PHASE 2: Drop foreign key constraint
-- ============================================================================

ALTER TABLE "inbox_folders" DROP CONSTRAINT IF EXISTS "inbox_folders_contact_group_id_fkey";

-- ============================================================================
-- PHASE 3: Drop index
-- ============================================================================

DROP INDEX IF EXISTS "inbox_folders_contact_group_id_idx";

-- ============================================================================
-- PHASE 4: Drop columns from inbox_folders
-- ============================================================================

ALTER TABLE "inbox_folders" DROP COLUMN IF EXISTS "contact_group_id";
ALTER TABLE "inbox_folders" DROP COLUMN IF EXISTS "filter_criteria";
ALTER TABLE "inbox_folders" DROP COLUMN IF EXISTS "type";

-- ============================================================================
-- PHASE 5: Drop InboxFolderType enum
-- ============================================================================

DROP TYPE IF EXISTS "InboxFolderType";
