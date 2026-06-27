-- Rollback: Remove background theme from booking pages
-- This reverses the addition of background_theme column and its constraint

-- Drop comment
COMMENT ON COLUMN "user_availability"."background_theme" IS NULL;

-- Drop check constraint
ALTER TABLE "user_availability" DROP CONSTRAINT IF EXISTS "user_availability_background_theme_check";

-- Drop column
ALTER TABLE "user_availability" DROP COLUMN IF EXISTS "background_theme";
