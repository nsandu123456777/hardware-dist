-- Smart Folders Migration
-- Adds support for dynamic inbox folders with filter-based conversation membership
-- Created: 2026-01-17

-- ============================================================================
-- PHASE 1: Create InboxFolderType enum
-- ============================================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'InboxFolderType') THEN
        CREATE TYPE "InboxFolderType" AS ENUM ('manual', 'smart');
    END IF;
END $$;


-- ============================================================================
-- PHASE 2: Add type, filter_criteria, and contact_group_id columns to inbox_folders
-- ============================================================================

-- Add type column with default 'manual' for backward compatibility
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'inbox_folders' AND column_name = 'type'
    ) THEN
        ALTER TABLE "inbox_folders" ADD COLUMN "type" "InboxFolderType" NOT NULL DEFAULT 'manual';
    END IF;
END $$;

-- Add filter_criteria JSONB column (nullable, only used for smart folders)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'inbox_folders' AND column_name = 'filter_criteria'
    ) THEN
        ALTER TABLE "inbox_folders" ADD COLUMN "filter_criteria" JSONB;
    END IF;
END $$;

-- Add contact_group_id column for simple smart folders inheriting from contact groups
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'inbox_folders' AND column_name = 'contact_group_id'
    ) THEN
        ALTER TABLE "inbox_folders" ADD COLUMN "contact_group_id" TEXT;
    END IF;
END $$;


-- ============================================================================
-- PHASE 3: Add indexes for new columns
-- ============================================================================

CREATE INDEX IF NOT EXISTS "inbox_folders_contact_group_id_idx"
    ON "inbox_folders"("contact_group_id");


-- ============================================================================
-- PHASE 4: Add foreign key constraint for contact_group_id
-- ============================================================================

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'inbox_folders_contact_group_id_fkey'
    ) THEN
        ALTER TABLE "inbox_folders"
        ADD CONSTRAINT "inbox_folders_contact_group_id_fkey"
        FOREIGN KEY ("contact_group_id")
        REFERENCES "contact_groups"("id")
        ON DELETE SET NULL
        ON UPDATE CASCADE;
    END IF;
END $$;


-- ============================================================================
-- PHASE 5: Update _prisma_migrations table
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
    'manual_migration_smart_folders',
    NOW(),
    '20260117_smart_folders',
    NULL,
    NULL,
    NOW(),
    1
WHERE NOT EXISTS (
    SELECT 1 FROM "_prisma_migrations"
    WHERE "migration_name" = '20260117_smart_folders'
);
