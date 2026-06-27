-- Scheduler Paid Appointments Migration
-- Adds support for paid appointments linked to products with dynamic pricing

-- ============================================================================
-- PHASE 1: Create new ENUM types
-- ============================================================================

-- BookingMode: Determines if booking is free meeting or paid appointment
CREATE TYPE "BookingMode" AS ENUM ('meeting', 'appointment');

-- DepositType: How deposit is calculated for paid appointments
CREATE TYPE "DepositType" AS ENUM ('none', 'fixed', 'percentage');

-- PaymentStatus: Payment tracking for paid appointments
CREATE TYPE "PaymentStatus" AS ENUM ('not_required', 'pending', 'deposit_paid', 'paid_in_full', 'refunded', 'failed');


-- ============================================================================
-- PHASE 2: Add MeetingType columns for paid appointments
-- ============================================================================

-- Booking mode and product link
ALTER TABLE "meeting_types" ADD COLUMN "booking_mode" "BookingMode" NOT NULL DEFAULT 'meeting';
ALTER TABLE "meeting_types" ADD COLUMN "product_id" TEXT;

-- Payment settings
ALTER TABLE "meeting_types" ADD COLUMN "payment_required" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "meeting_types" ADD COLUMN "deposit_type" "DepositType" NOT NULL DEFAULT 'none';
ALTER TABLE "meeting_types" ADD COLUMN "deposit_amount" DECIMAL(15,2);
ALTER TABLE "meeting_types" ADD COLUMN "allow_pay_later" BOOLEAN NOT NULL DEFAULT false;

-- Attendee settings
ALTER TABLE "meeting_types" ADD COLUMN "min_attendees" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "meeting_types" ADD COLUMN "max_attendees" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "meeting_types" ADD COLUMN "per_attendee_variable" TEXT;

-- Duration customization
ALTER TABLE "meeting_types" ADD COLUMN "allow_custom_duration" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "meeting_types" ADD COLUMN "duration_options" JSONB;

-- Foreign key: MeetingType -> Product
ALTER TABLE "meeting_types" ADD CONSTRAINT "meeting_types_product_id_fkey"
  FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Index for filtering by booking mode
CREATE INDEX "meeting_types_tenant_id_booking_mode_idx" ON "meeting_types"("tenant_id", "booking_mode");


-- ============================================================================
-- PHASE 3: Add Booking columns for paid appointments
-- ============================================================================

-- Denormalized booking mode for query efficiency
ALTER TABLE "bookings" ADD COLUMN "booking_mode" "BookingMode" NOT NULL DEFAULT 'meeting';

-- Pricing columns (calculated at booking time)
ALTER TABLE "bookings" ADD COLUMN "calculated_price" DECIMAL(15,2);
ALTER TABLE "bookings" ADD COLUMN "deposit_amount" DECIMAL(15,2);
ALTER TABLE "bookings" ADD COLUMN "paid_amount" DECIMAL(15,2) DEFAULT 0;
ALTER TABLE "bookings" ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'ZAR';
ALTER TABLE "bookings" ADD COLUMN "payment_status" "PaymentStatus" NOT NULL DEFAULT 'not_required';

-- Attendee information
ALTER TABLE "bookings" ADD COLUMN "number_of_attendees" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "bookings" ADD COLUMN "attendee_details" JSONB;

-- Duration and configuration snapshot
ALTER TABLE "bookings" ADD COLUMN "actual_duration" INTEGER;
ALTER TABLE "bookings" ADD COLUMN "product_variable_values" JSONB;

-- Quote link for invoicing (unique - one quote per booking)
ALTER TABLE "bookings" ADD COLUMN "quote_id" TEXT;
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_quote_id_key" UNIQUE ("quote_id");

-- Foreign key: Booking -> Quote
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_quote_id_fkey"
  FOREIGN KEY ("quote_id") REFERENCES "quotes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Indexes for efficient querying
CREATE INDEX "bookings_tenant_id_booking_mode_idx" ON "bookings"("tenant_id", "booking_mode");
CREATE INDEX "bookings_tenant_id_payment_status_idx" ON "bookings"("tenant_id", "payment_status");
