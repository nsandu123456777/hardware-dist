-- Drop columns first
ALTER TABLE "Activity" DROP COLUMN IF EXISTS "deal_event_type";
ALTER TABLE "Activity" DROP COLUMN IF EXISTS "booking_event_type";

-- Drop enums
DROP TYPE IF EXISTS "DealEventType";
DROP TYPE IF EXISTS "BookingEventType";

-- Note: Cannot remove enum values from ActivityType in PostgreSQL
-- Values 'deal_event' and 'booking_event' will remain but be unused after rollback
