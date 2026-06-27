-- Rollback: Remove paid appointments support
-- This reverses all changes for scheduler paid appointments

-- ============================================================================
-- PHASE 1: Drop Booking columns and constraints (reverse order)
-- ============================================================================

-- Drop indexes
DROP INDEX IF EXISTS "bookings_tenant_id_payment_status_idx";
DROP INDEX IF EXISTS "bookings_tenant_id_booking_mode_idx";

-- Drop foreign key constraint
ALTER TABLE "bookings" DROP CONSTRAINT IF EXISTS "bookings_quote_id_fkey";

-- Drop unique constraint
ALTER TABLE "bookings" DROP CONSTRAINT IF EXISTS "bookings_quote_id_key";

-- Drop columns
ALTER TABLE "bookings" DROP COLUMN IF EXISTS "quote_id";
ALTER TABLE "bookings" DROP COLUMN IF EXISTS "product_variable_values";
ALTER TABLE "bookings" DROP COLUMN IF EXISTS "actual_duration";
ALTER TABLE "bookings" DROP COLUMN IF EXISTS "attendee_details";
ALTER TABLE "bookings" DROP COLUMN IF EXISTS "number_of_attendees";
ALTER TABLE "bookings" DROP COLUMN IF EXISTS "payment_status";
ALTER TABLE "bookings" DROP COLUMN IF EXISTS "currency";
ALTER TABLE "bookings" DROP COLUMN IF EXISTS "paid_amount";
ALTER TABLE "bookings" DROP COLUMN IF EXISTS "deposit_amount";
ALTER TABLE "bookings" DROP COLUMN IF EXISTS "calculated_price";
ALTER TABLE "bookings" DROP COLUMN IF EXISTS "booking_mode";


-- ============================================================================
-- PHASE 2: Drop MeetingType columns and constraints (reverse order)
-- ============================================================================

-- Drop index
DROP INDEX IF EXISTS "meeting_types_tenant_id_booking_mode_idx";

-- Drop foreign key constraint
ALTER TABLE "meeting_types" DROP CONSTRAINT IF EXISTS "meeting_types_product_id_fkey";

-- Drop columns
ALTER TABLE "meeting_types" DROP COLUMN IF EXISTS "duration_options";
ALTER TABLE "meeting_types" DROP COLUMN IF EXISTS "allow_custom_duration";
ALTER TABLE "meeting_types" DROP COLUMN IF EXISTS "per_attendee_variable";
ALTER TABLE "meeting_types" DROP COLUMN IF EXISTS "max_attendees";
ALTER TABLE "meeting_types" DROP COLUMN IF EXISTS "min_attendees";
ALTER TABLE "meeting_types" DROP COLUMN IF EXISTS "allow_pay_later";
ALTER TABLE "meeting_types" DROP COLUMN IF EXISTS "deposit_amount";
ALTER TABLE "meeting_types" DROP COLUMN IF EXISTS "deposit_type";
ALTER TABLE "meeting_types" DROP COLUMN IF EXISTS "payment_required";
ALTER TABLE "meeting_types" DROP COLUMN IF EXISTS "product_id";
ALTER TABLE "meeting_types" DROP COLUMN IF EXISTS "booking_mode";


-- ============================================================================
-- PHASE 3: Drop ENUM types
-- ============================================================================

DROP TYPE IF EXISTS "PaymentStatus";
DROP TYPE IF EXISTS "DepositType";
DROP TYPE IF EXISTS "BookingMode";
