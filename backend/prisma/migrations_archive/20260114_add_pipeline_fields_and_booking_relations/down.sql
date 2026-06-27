-- Rollback: 20260114_add_pipeline_fields_and_booking_relations
-- Removes pipeline field definitions, booking entity relations, and pipeline_fields column

-- ============================================================================
-- PHASE 1: Remove migration record from _prisma_migrations
-- ============================================================================

DELETE FROM "_prisma_migrations"
WHERE "migration_name" = '20260114_add_pipeline_fields_and_booking_relations';

-- ============================================================================
-- PHASE 2: Drop booking entity indexes
-- ============================================================================

DROP INDEX IF EXISTS "bookings_deal_id_idx";
DROP INDEX IF EXISTS "bookings_company_id_idx";
DROP INDEX IF EXISTS "bookings_contact_id_idx";

-- ============================================================================
-- PHASE 3: Drop booking foreign key constraints
-- ============================================================================

ALTER TABLE "bookings" DROP CONSTRAINT IF EXISTS "bookings_deal_id_fkey";
ALTER TABLE "bookings" DROP CONSTRAINT IF EXISTS "bookings_company_id_fkey";

-- ============================================================================
-- PHASE 4: Drop pipeline_fields column from deals
-- ============================================================================

ALTER TABLE "deals" DROP COLUMN IF EXISTS "pipeline_fields";

-- ============================================================================
-- PHASE 5: Drop pipeline_field_definitions foreign key constraints
-- ============================================================================

ALTER TABLE "pipeline_field_definitions" DROP CONSTRAINT IF EXISTS "pipeline_field_definitions_created_by_fkey";
ALTER TABLE "pipeline_field_definitions" DROP CONSTRAINT IF EXISTS "pipeline_field_definitions_pipeline_id_fkey";

-- ============================================================================
-- PHASE 6: Drop pipeline_field_definitions indexes and constraints
-- ============================================================================

DROP INDEX IF EXISTS "pipeline_field_definitions_pipeline_id_idx";
ALTER TABLE "pipeline_field_definitions" DROP CONSTRAINT IF EXISTS "pipeline_field_definitions_pipeline_id_field_key_key";

-- ============================================================================
-- PHASE 7: Drop pipeline_field_definitions table
-- ============================================================================

DROP TABLE IF EXISTS "pipeline_field_definitions";
