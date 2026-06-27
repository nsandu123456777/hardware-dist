-- Pipeline-Specific Custom Fields & Booking Entity Relations Migration
-- Enables pipeline-scoped custom fields ("List Attributes") and full booking entity linking
-- Created: 2026-01-14

-- ============================================================================
-- PHASE 1: Create pipeline_field_definitions table
-- Pipeline-specific custom field definitions (Attio "List Attributes")
-- ============================================================================

CREATE TABLE IF NOT EXISTS "pipeline_field_definitions" (
    "id" TEXT NOT NULL,
    "pipeline_id" TEXT NOT NULL,
    "field_key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "field_type" "CrmCustomFieldType" NOT NULL,
    "options" JSONB,
    "is_required" BOOLEAN NOT NULL DEFAULT false,
    "min_value" DOUBLE PRECISION,
    "max_value" DOUBLE PRECISION,
    "max_length" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 0,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pipeline_field_definitions_pkey" PRIMARY KEY ("id")
);

-- Unique constraint: one field key per pipeline
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'pipeline_field_definitions_pipeline_id_field_key_key'
    ) THEN
        ALTER TABLE "pipeline_field_definitions"
            ADD CONSTRAINT "pipeline_field_definitions_pipeline_id_field_key_key"
            UNIQUE ("pipeline_id", "field_key");
    END IF;
END $$;

-- Foreign key: PipelineFieldDefinition -> Pipeline (cascade delete)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'pipeline_field_definitions_pipeline_id_fkey'
    ) THEN
        ALTER TABLE "pipeline_field_definitions"
            ADD CONSTRAINT "pipeline_field_definitions_pipeline_id_fkey"
            FOREIGN KEY ("pipeline_id") REFERENCES "pipelines"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- Foreign key: PipelineFieldDefinition -> User (creator, nullable)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'pipeline_field_definitions_created_by_fkey'
    ) THEN
        ALTER TABLE "pipeline_field_definitions"
            ADD CONSTRAINT "pipeline_field_definitions_created_by_fkey"
            FOREIGN KEY ("created_by") REFERENCES "users"("id")
            ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

-- Index for efficient queries by pipeline
CREATE INDEX IF NOT EXISTS "pipeline_field_definitions_pipeline_id_idx"
    ON "pipeline_field_definitions"("pipeline_id");


-- ============================================================================
-- PHASE 2: Add pipeline_fields column to deals
-- Stores pipeline-specific custom field values (separate from global customFields)
-- ============================================================================

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'deals' AND column_name = 'pipeline_fields'
    ) THEN
        ALTER TABLE "deals" ADD COLUMN "pipeline_fields" JSONB NOT NULL DEFAULT '{}';
    END IF;
END $$;


-- ============================================================================
-- PHASE 3: Add booking entity relation indexes
-- The contactId, companyId, dealId columns already exist in bookings table
-- We just need to add foreign keys and indexes for efficient queries
-- ============================================================================

-- Foreign key: Booking -> Company (nullable, set null on delete)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'bookings_company_id_fkey'
    ) THEN
        ALTER TABLE "bookings"
            ADD CONSTRAINT "bookings_company_id_fkey"
            FOREIGN KEY ("company_id") REFERENCES "companies"("id")
            ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

-- Foreign key: Booking -> Deal (nullable, set null on delete)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'bookings_deal_id_fkey'
    ) THEN
        ALTER TABLE "bookings"
            ADD CONSTRAINT "bookings_deal_id_fkey"
            FOREIGN KEY ("deal_id") REFERENCES "deals"("id")
            ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

-- Indexes for entity timeline queries
CREATE INDEX IF NOT EXISTS "bookings_contact_id_idx" ON "bookings"("contact_id");
CREATE INDEX IF NOT EXISTS "bookings_company_id_idx" ON "bookings"("company_id");
CREATE INDEX IF NOT EXISTS "bookings_deal_id_idx" ON "bookings"("deal_id");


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
    'manual_migration_pipeline_fields_booking_relations',
    NOW(),
    '20260114_add_pipeline_fields_and_booking_relations',
    NULL,
    NULL,
    NOW(),
    1
WHERE NOT EXISTS (
    SELECT 1 FROM "_prisma_migrations"
    WHERE "migration_name" = '20260114_add_pipeline_fields_and_booking_relations'
);
