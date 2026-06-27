-- Rollback: Remove user-level scheduler defaults from UserAvailability
-- This reverses the addition of default scheduler settings

-- Drop columns
ALTER TABLE "user_availability" DROP COLUMN IF EXISTS "brand_color";
ALTER TABLE "user_availability" DROP COLUMN IF EXISTS "default_max_advance";
ALTER TABLE "user_availability" DROP COLUMN IF EXISTS "default_min_notice";
ALTER TABLE "user_availability" DROP COLUMN IF EXISTS "default_buffer_after";
ALTER TABLE "user_availability" DROP COLUMN IF EXISTS "default_buffer_before";
