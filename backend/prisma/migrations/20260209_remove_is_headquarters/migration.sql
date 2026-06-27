-- Remove the orphaned isHeadquarters column from branches table
-- This column was defined but never used for any business logic

ALTER TABLE "branches" DROP COLUMN IF EXISTS "is_headquarters";
