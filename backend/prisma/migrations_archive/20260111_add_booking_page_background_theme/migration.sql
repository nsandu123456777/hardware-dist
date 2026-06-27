-- Add background theme for public booking pages
-- This setting allows users to customize the background appearance of their booking pages
-- Default is 'light' for backwards compatibility

-- Add background_theme column with default value
ALTER TABLE "user_availability" ADD COLUMN "background_theme" TEXT NOT NULL DEFAULT 'light';

-- Add check constraint to ensure only valid theme values are stored
-- Valid values: light, dark, grey, slate, warm, blue
ALTER TABLE "user_availability" ADD CONSTRAINT "user_availability_background_theme_check"
CHECK ("background_theme" IN ('light', 'dark', 'grey', 'slate', 'warm', 'blue'));

-- Add comment for documentation
COMMENT ON COLUMN "user_availability"."background_theme" IS 'Background theme for public booking pages. Valid values: light, dark, grey, slate, warm, blue';
