-- Rollback: 20260115_pricing_enhancements_phase1
-- Removes quantity tier pricing and promotion system

-- ============================================================================
-- PHASE 1: Drop foreign key constraints
-- ============================================================================

ALTER TABLE "promotion_usages" DROP CONSTRAINT IF EXISTS "promotion_usages_promotion_id_fkey";
ALTER TABLE "promotions" DROP CONSTRAINT IF EXISTS "promotions_tenant_id_fkey";

-- ============================================================================
-- PHASE 2: Drop indexes
-- ============================================================================

-- Promotion usages indexes
DROP INDEX IF EXISTS "promotion_usages_tenant_contact_idx";
DROP INDEX IF EXISTS "promotion_usages_promotion_id_idx";

-- Promotions indexes
DROP INDEX IF EXISTS "promotions_code_idx";
DROP INDEX IF EXISTS "promotions_tenant_id_is_active_idx";
DROP INDEX IF EXISTS "promotions_tenant_id_idx";

-- ============================================================================
-- PHASE 3: Drop unique constraints
-- ============================================================================

ALTER TABLE "promotions" DROP CONSTRAINT IF EXISTS "promotions_tenant_id_code_key";

-- ============================================================================
-- PHASE 4: Drop tables
-- ============================================================================

DROP TABLE IF EXISTS "promotion_usages";
DROP TABLE IF EXISTS "promotions";

-- ============================================================================
-- PHASE 5: Drop enum types
-- ============================================================================

DROP TYPE IF EXISTS "PromotionType";

-- ============================================================================
-- PHASE 6: Drop product quantity tier columns
-- ============================================================================

ALTER TABLE "products" DROP COLUMN IF EXISTS "quantity_tier_mode";
ALTER TABLE "products" DROP COLUMN IF EXISTS "quantity_tiers";
