# Paid Appointments Feature Documentation

## Overview

This document describes the Scheduler Paid Appointments system, which extends the existing scheduler to support selling time slots and appointments with integrated product pricing.

## Feature Summary

The scheduler now supports two modes:
- **Meeting Mode**: Free scheduling (original behavior)
- **Appointment Mode**: Paid bookings linked to products with dynamic pricing

## Database Schema

### New Enums

```prisma
// Booking mode determines if pricing is applied
enum BookingMode {
  meeting     // Free scheduling (no pricing)
  appointment // Paid with product pricing
}

// Deposit configuration type
enum DepositType {
  none       // No deposit required
  fixed      // Fixed R amount
  percentage // Percentage of total
}

// Payment tracking status
enum PaymentStatus {
  not_required  // Free meeting, no payment needed
  pending       // Awaiting payment
  deposit_paid  // Deposit received, balance outstanding
  paid_in_full  // Fully paid
  refunded      // Cancelled and refunded
  failed        // Payment attempt failed
}
```

### MeetingType Model Extensions

| Field | Type | Description |
|-------|------|-------------|
| `bookingMode` | `BookingMode` | `meeting` (free) or `appointment` (paid) |
| `productId` | `String?` | Link to Product for pricing |
| `paymentRequired` | `Boolean` | Whether payment is required to confirm |
| `depositType` | `DepositType` | How deposit is calculated |
| `depositAmount` | `Decimal?` | Fixed amount or percentage value |
| `allowPayLater` | `Boolean` | Allow booking without immediate payment |
| `minAttendees` | `Int` | Minimum attendees allowed |
| `maxAttendees` | `Int` | Maximum attendees allowed |
| `perAttendeeVariable` | `String?` | Product variable name for per-attendee pricing |
| `allowCustomDuration` | `Boolean` | Allow guests to choose duration |
| `durationOptions` | `Json?` | Available duration choices `[{ duration, label }]` |

### Booking Model Extensions

| Field | Type | Description |
|-------|------|-------------|
| `bookingMode` | `BookingMode` | Denormalized for query efficiency |
| `calculatedPrice` | `Decimal?` | Total price at booking time |
| `depositAmount` | `Decimal?` | Required deposit amount |
| `paidAmount` | `Decimal?` | Amount actually paid |
| `currency` | `String` | Currency code (default: ZAR) |
| `paymentStatus` | `PaymentStatus` | Current payment state |
| `numberOfAttendees` | `Int` | Number of attendees |
| `attendeeDetails` | `Json?` | `[{ name, email, phone? }]` |
| `actualDuration` | `Int?` | Actual duration if customizable |
| `productVariableValues` | `Json?` | Snapshot of pricing variables |
| `quoteId` | `String?` | Link to Quote for invoicing |

### Relations

```
MeetingType -> Product (optional, for pricing)
Booking -> Quote (optional, unique, for invoicing)
Product -> MeetingType[] (reverse relation)
Quote -> Booking? (reverse relation)
```

## Pricing Flow

### 1. Admin Configuration

Admin creates a MeetingType in appointment mode:

```typescript
const appointmentType = {
  name: "Strategy Consultation",
  bookingMode: "appointment",
  productId: "prod_123",           // Links to a Product with dynamic pricing
  duration: 60,
  paymentRequired: true,
  depositType: "percentage",
  depositAmount: 50,               // 50% deposit
  minAttendees: 1,
  maxAttendees: 5,
  perAttendeeVariable: "attendees", // Product variable for per-person pricing
  allowCustomDuration: true,
  durationOptions: [
    { duration: 30, label: "30 min - Quick Chat" },
    { duration: 60, label: "1 hour - Standard" },
    { duration: 120, label: "2 hours - Deep Dive" }
  ]
}
```

### 2. Public Booking Flow

Guest visits booking page:
1. Selects date/time slot
2. Chooses duration (if customizable)
3. Specifies number of attendees
4. Sees calculated price breakdown
5. Pays deposit (if required)
6. Receives confirmation

### 3. Price Calculation

```typescript
// Example calculation using Product pricing engine
const priceInput = {
  productId: meetingType.productId,
  quantity: selectedDuration / 60,  // Hours as quantity
  variableValues: {
    attendees: numberOfAttendees,
    // ... other variables from product
  }
}

const result = await calculatePrice(priceInput)
// Returns: { subtotal, tax, total, breakdown }
```

### 4. Quote Generation (Optional)

When booking is confirmed, optionally generate a Quote:
- Pre-populates with booking details
- Links booking to quote for invoicing
- Enables full quote workflow (send, track, accept)

## API Endpoints

### Meeting Types (Extended)

```
GET    /meeting-types?mode=appointment    # Filter by booking mode
POST   /meeting-types                      # Include new paid appointment fields
PATCH  /meeting-types/:id                  # Update with pricing config
```

### Bookings (Extended)

```
POST   /bookings                           # Create with price calculation
GET    /bookings?paymentStatus=pending     # Filter by payment status
PATCH  /bookings/:id/payment               # Record payment
POST   /bookings/:id/generate-quote        # Generate linked quote
```

### Public Booking (New)

```
GET    /scheduler/public/:tenantSlug/:meetingSlug      # Public meeting type data (includes allowCustomDuration, durationOptions)
GET    /scheduler/public/:tenantSlug/:meetingSlug/slots?date=YYYY-MM-DD&duration=60 # Get available slots (duration optional)
POST   /scheduler/public/:tenantSlug/:meetingSlug/book  # Create public booking (accepts actualDuration)
POST   /scheduler/public/:tenantSlug/:meetingSlug/calculate # Preview price
```

## Custom Duration Feature

### How It Works

When a meeting type has `allowCustomDuration: true` and `durationOptions` configured:

1. **Public Booking Page**: Shows a duration picker before date selection
2. **Slot Generation**: The selected duration determines which time slots are available
   - Slots are filtered to only show times where the full duration fits within availability windows
   - Buffers are applied as outer wrappers around the full duration
3. **Booking Creation**: The `actualDuration` field stores the selected duration
   - `endTime` is calculated as `startTime + actualDuration`
   - Existing bookings block the exact time range they occupy

### Slot Blocking Logic

When a 60-minute booking is created at 9:00:
- Booking occupies: 9:00 - 10:00
- With 15min buffers: Blocked range is 8:45 - 10:15
- A 30-minute slot at 9:30 would not be available (conflicts with 9:00-10:00)
- A 30-minute slot at 10:15 would be available (after buffer)

### Buffer Handling

Buffers are applied as outer wrappers:
- `bufferBefore`: Added before the start time for availability checking
- `bufferAfter`: Added after the end time for availability checking
- These do NOT extend the booking itself, only the "blocked" range for conflict detection

## UI Components

### Admin Side

1. **MeetingType Editor** - Toggle between meeting/appointment mode
2. **Product Selector** - Choose linked product for pricing
3. **Payment Settings** - Configure deposits, pay-later options
4. **Attendee Settings** - Min/max with variable mapping
5. **Duration Options** - Customizable duration choices

### Public Booking Side

1. **Service/Meeting Selector** - Intro screen for public bookings
2. **Attendee Counter** - With live price updates
3. **Duration Picker** - If customizable
4. **Price Summary** - Real-time calculation display
5. **Payment Form** - Deposit or full payment

## Migration Status

### Phase 1: Database Schema (Complete)
- [x] Added BookingMode, DepositType, PaymentStatus enums
- [x] Extended MeetingType model with 12 new fields
- [x] Extended Booking model with 13 new fields
- [x] Added MeetingType→Product relation
- [x] Added Booking→Quote relation
- [x] Created migration SQL
- [x] Generated Prisma client
- [x] Run migration against database (January 2026)

### Phase 2: Backend Services (Complete)
- [x] Update scheduler.schema.ts with new fields (booking mode, deposit type, payment status, attendee details)
- [x] Update scheduler.service.ts with pricing logic (createBooking, calculateBookingPrice)
- [x] Add price calculation service (calculateBookingPrice, getPublicBookingPricePreview)
- [x] Add payment recording service (recordBookingPayment, getBookingPaymentStatus)
- [x] Update scheduler.routes.ts with new endpoints
- [x] Update scheduler.controller.ts with new handlers
- [ ] Update quote.service.ts with booking link (deferred)

### Phase 3: Frontend (Complete)
- [x] Update useScheduler.ts with paid appointment types
  - Added BookingMode, DepositType, PaymentStatus types
  - Extended MeetingType interface with paid appointment fields
  - Extended Booking interface with payment/pricing fields
  - Added hooks: useBookingPaymentStatus, useRecordBookingPayment, usePublicBookingPricePreview
- [x] Update MeetingTypeForm component
  - Toggle between free meeting and paid appointment modes
  - Product selector for appointment pricing
  - Payment settings (paymentRequired, depositType, depositAmount, allowPayLater)
  - Attendee settings (minAttendees, maxAttendees, perAttendeeVariable)
  - Duration customization (allowCustomDuration, durationOptions)
- [x] Update BookingDetailPanel with payment info display
  - Payment status badge
  - Price breakdown (total, deposit, paid, balance)
  - Attendee count display
  - Quote link if applicable
- [x] Public booking custom duration support (January 2026)
  - Duration picker in PublicBookingPage when meeting type has allowCustomDuration=true
  - Slots API accepts duration parameter to filter available slots by selected duration
  - Booking creation includes actualDuration for custom duration bookings
- [x] Public booking attendee UI (January 2026)
  - AttendeeCountSelector component with stepper controls (respects min/max limits)
  - AttendeeDetailsForm for additional attendee name/email collection
  - PriceSummary component showing real-time price preview (with per-attendee pricing)
  - Confirmation screen shows attendee count and price summary
  - usePublicBookingPricePreview hook for live price calculation
- [ ] Add payment gateway integration (deferred)

## File References

### Created Files
- `prisma/migrations/20260110_add_paid_appointments/migration.sql`
- `docs/PAID_APPOINTMENTS.md` (this file)

### Modified Files (Backend)
- `prisma/schema.prisma` - Added enums and model fields
- `src/modules/scheduler/scheduler.schema.ts` - Added paid appointment Zod schemas
- `src/modules/scheduler/scheduler.service.ts` - Added price calculation and payment logic
- `src/modules/scheduler/scheduler.controller.ts` - Added payment handlers
- `src/modules/scheduler/scheduler.routes.ts` - Added payment and price preview endpoints

### Modified Files (Frontend)
- `frontend/src/hooks/api/useScheduler.ts` - Added paid appointment types and hooks
- `frontend/src/hooks/api/usePublicBooking.ts` - Added duration parameter to slots hook, extended types
- `frontend/src/components/scheduler/MeetingTypeForm.tsx` - Added paid appointment configuration UI
- `frontend/src/components/scheduler/BookingDetailPanel.tsx` - Added payment info display
- `frontend/src/components/scheduler/types.ts` - Re-exported paid appointment types
- `frontend/src/pages/public/PublicBookingPage.tsx` - Added duration picker for custom duration meeting types

### To Be Created (Future)
- Payment gateway integration for deposit/full payment collection

---

Last Updated: January 2026 (Attendee UI added to public booking page)
