-- Add user-level scheduler defaults to UserAvailability
-- These settings serve as defaults when creating new meeting types

-- Default buffer before meeting (minutes, 0-120)
ALTER TABLE "user_availability" ADD COLUMN "default_buffer_before" INTEGER NOT NULL DEFAULT 0;

-- Default buffer after meeting (minutes, 0-120)
ALTER TABLE "user_availability" ADD COLUMN "default_buffer_after" INTEGER NOT NULL DEFAULT 0;

-- Default minimum notice required (minutes, 0-10080 = 7 days)
ALTER TABLE "user_availability" ADD COLUMN "default_min_notice" INTEGER NOT NULL DEFAULT 60;

-- Default maximum advance booking (days, 1-365)
ALTER TABLE "user_availability" ADD COLUMN "default_max_advance" INTEGER NOT NULL DEFAULT 60;

-- Brand color for public booking pages (hex color)
ALTER TABLE "user_availability" ADD COLUMN "brand_color" TEXT NOT NULL DEFAULT '#3da44a';
