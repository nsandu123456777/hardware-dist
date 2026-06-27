-- Add deal_event and booking_event to ActivityType enum
ALTER TYPE "ActivityType" ADD VALUE IF NOT EXISTS 'deal_event';
ALTER TYPE "ActivityType" ADD VALUE IF NOT EXISTS 'booking_event';

-- Create DealEventType enum
DO $$ BEGIN
    CREATE TYPE "DealEventType" AS ENUM ('created', 'stage_changed', 'won', 'lost');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Create BookingEventType enum
DO $$ BEGIN
    CREATE TYPE "BookingEventType" AS ENUM ('scheduled', 'completed', 'cancelled', 'no_show');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Add dealEventType column to activities table
ALTER TABLE "activities" ADD COLUMN IF NOT EXISTS "deal_event_type" "DealEventType";

-- Add bookingEventType column to activities table
ALTER TABLE "activities" ADD COLUMN IF NOT EXISTS "booking_event_type" "BookingEventType";
