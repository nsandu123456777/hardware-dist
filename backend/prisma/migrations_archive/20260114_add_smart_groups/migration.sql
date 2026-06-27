-- Smart Groups Migration
-- Adds support for dynamic contact groups with filter-based membership
-- Created: 2026-01-14

-- ============================================================================
-- PHASE 1: Create ContactGroupType enum
-- ============================================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ContactGroupType') THEN
        CREATE TYPE "ContactGroupType" AS ENUM ('static', 'smart');
    END IF;
END $$;


-- ============================================================================
-- PHASE 2: Add type and filter_criteria columns to contact_groups
-- ============================================================================

-- Add type column with default 'static' for backward compatibility
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'contact_groups' AND column_name = 'type'
    ) THEN
        ALTER TABLE "contact_groups" ADD COLUMN "type" "ContactGroupType" NOT NULL DEFAULT 'static';
    END IF;
END $$;

-- Add filter_criteria JSON column (nullable, only used for smart groups)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'contact_groups' AND column_name = 'filter_criteria'
    ) THEN
        ALTER TABLE "contact_groups" ADD COLUMN "filter_criteria" JSONB;
    END IF;
END $$;


-- ============================================================================
-- PHASE 3: Add index for type column for efficient queries
-- ============================================================================

CREATE INDEX IF NOT EXISTS "contact_groups_tenant_id_type_idx"
    ON "contact_groups"("tenant_id", "type");


-- ============================================================================
-- PHASE 4: Update _prisma_migrations table
-- Required for Prisma to recognize this migration was applied
-- ============================================================================

INSERT INTO "_prisma_migrations" (
    "id",
    "checksum",
    "finished_at",
    "migration_name",
    "logs",
    "rolled_back_at",
    "started_at",
    "applied_steps_count"
)
SELECT
    gen_random_uuid()::text,
    'manual_migration_smart_groups',
    NOW(),
    '20260114_add_smart_groups',
    NULL,
    NULL,
    NOW(),
    1
WHERE NOT EXISTS (
    SELECT 1 FROM "_prisma_migrations"
    WHERE "migration_name" = '20260114_add_smart_groups'
);
