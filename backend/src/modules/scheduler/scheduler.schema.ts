import { z } from 'zod'

// Day of week (0 = Sunday, 6 = Saturday)
export const dayOfWeekSchema = z.number().int().min(0).max(6)

// Time format (HH:mm)
export const timeSchema = z.string().regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:mm)')

// Location types
export const locationTypeSchema = z.enum(['video', 'phone', 'in_person'])

// Booking status
export const bookingStatusSchema = z.enum(['pending', 'confirmed', 'cancelled', 'completed', 'no_show'])

// Paid Appointments - Booking mode
export const bookingModeSchema = z.enum(['meeting', 'appointment'])

// Paid Appointments - Deposit type
export const depositTypeSchema = z.enum(['none', 'fixed', 'percentage'])

// Paid Appointments - Payment status
export const paymentStatusSchema = z.enum([
  'not_required',
  'pending',
  'deposit_paid',
  'paid_in_full',
  'refunded',
  'failed',
])

// Booking page background theme options
// These control the background appearance of public booking pages
export const backgroundThemeSchema = z.enum(['light', 'dark', 'grey', 'slate', 'warm', 'blue'])
export type BackgroundTheme = z.infer<typeof backgroundThemeSchema>

// Duration option for customizable appointment lengths
export const durationOptionSchema = z.object({
  duration: z.number().int().min(5).max(480),
  label: z.string().min(1).max(50),
})

// ============================================
// User Availability Schemas (defined first for use in MeetingType)
// ============================================

// Single time window within a day (e.g., 9:00-12:00)
export const timeWindowSchema = z
  .object({
    start: timeSchema,
    end: timeSchema,
  })
  .refine((data) => data.start < data.end, { message: 'End time must be after start time' })

// Helper function to check for overlapping windows
function hasOverlappingWindows(windows: { start: string; end: string }[]): boolean {
  if (windows.length < 2) return false
  const sorted = [...windows].sort((a, b) => a.start.localeCompare(b.start))
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].start < sorted[i - 1].end) {
      return true
    }
  }
  return false
}

// Array of non-overlapping time windows for a single day
export const dayScheduleSchema = z
  .array(timeWindowSchema)
  .max(5, 'Maximum 5 time windows per day')
  .refine((windows) => !hasOverlappingWindows(windows), { message: 'Time windows cannot overlap' })

// Day of week key type
const dayKeySchema = z.enum(['0', '1', '2', '3', '4', '5', '6'])

// Full weekly schedule - key is day of week (0-6), value is array of time windows
// Using Record type for proper indexing
export const weeklyScheduleSchema = z.record(dayKeySchema, dayScheduleSchema).default({
  '0': [],
  '1': [],
  '2': [],
  '3': [],
  '4': [],
  '5': [],
  '6': [],
})

// Conflict action type - what to do with bookings that conflict with new availability
export const conflictActionSchema = z.enum(['none', 'cancel', 'request_reschedule'])
export type ConflictAction = z.infer<typeof conflictActionSchema>

// Set availability input (new JSON-based format)
export const setAvailabilitySchema = z.object({
  schedule: weeklyScheduleSchema,
  timezone: z.string().default('Africa/Johannesburg'),
  // If true, proceed with availability update even if bookings conflict
  // If false (default), return conflict info without updating
  force: z.boolean().default(false),
  // What to do with conflicting bookings when force=true
  // 'none' = just update availability (legacy behavior)
  // 'cancel' = cancel all conflicting bookings and notify guests
  // 'request_reschedule' = send reschedule request emails to guests
  conflictAction: conflictActionSchema.default('none'),
})

// Booking conflict info returned when availability change affects existing bookings
export const bookingConflictSchema = z.object({
  id: z.string(),
  startTime: z.string(),
  endTime: z.string(),
  guestName: z.string(),
  guestEmail: z.string(),
  meetingTypeName: z.string(),
})

export type BookingConflict = z.infer<typeof bookingConflictSchema>

// User-level scheduler defaults (applied as defaults when creating new meeting types)
export const updateUserSchedulerDefaultsSchema = z.object({
  defaultBufferBefore: z.number().int().min(0).max(120).optional(),
  defaultBufferAfter: z.number().int().min(0).max(120).optional(),
  defaultMinNotice: z.number().int().min(0).max(10080).optional(), // Max 7 days in minutes
  defaultMaxAdvance: z.number().int().min(1).max(365).optional(), // 1-365 days
  brandColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Invalid hex color format')
    .optional(),
  backgroundTheme: backgroundThemeSchema.optional(), // Booking page background theme
})

export type UpdateUserSchedulerDefaultsInput = z.infer<typeof updateUserSchedulerDefaultsSchema>

// ============================================
// Meeting Type Schemas
// ============================================

// Slot interval options (minutes between slot starts)
export const slotIntervalSchema = z
  .number()
  .int()
  .refine((val) => [15, 30, 60].includes(val), { message: 'Slot interval must be 15, 30, or 60 minutes' })

export const createMeetingTypeSchema = z
  .object({
    name: z.string().min(1, 'Name is required').max(100),
    slug: z
      .string()
      .min(1)
      .max(50)
      .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
    description: z.string().max(500).optional().nullable(),
    duration: z.number().int().min(5).max(480).default(30),
    color: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .default('#3b82f6'),
    bufferBefore: z.number().int().min(0).max(120).default(0),
    bufferAfter: z.number().int().min(0).max(120).default(0),
    maxBookingsPerDay: z.number().int().min(1).max(50).optional().nullable(),
    minNotice: z.number().int().min(0).max(10080).default(60), // Max 1 week in minutes
    maxAdvance: z.number().int().min(1).max(365).default(60), // Days in advance
    slotInterval: slotIntervalSchema.default(15), // Minutes between slot starts
    locationType: locationTypeSchema.default('video'),
    locationDetails: z.string().max(500).optional().nullable(),
    isActive: z.boolean().default(true),
    // Per-meeting-type availability override (replaces base availability if set)
    // Same format as WeeklySchedule: { "0": [], "1": [{"start":"09:00","end":"17:00"}], ... }
    availabilityOverride: weeklyScheduleSchema.optional().nullable(),

    // ========================================
    // Paid Appointments Fields
    // ========================================

    // Mode & Pricing
    bookingMode: bookingModeSchema.default('meeting'),
    productId: z.string().uuid().optional().nullable(),

    // Payment Settings
    paymentRequired: z.boolean().default(false),
    depositType: depositTypeSchema.default('none'),
    depositAmount: z.number().min(0).max(1000000).optional().nullable(), // Fixed amount OR percentage value
    allowPayLater: z.boolean().default(false),

    // Attendee Settings
    minAttendees: z.number().int().min(1).max(100).default(1),
    maxAttendees: z.number().int().min(1).max(100).default(1),
    perAttendeeVariable: z.string().max(50).optional().nullable(), // Product variable name for per-person pricing

    // Duration Customization
    allowCustomDuration: z.boolean().default(false),
    durationOptions: z.array(durationOptionSchema).max(10).optional().nullable(),
  })
  .refine(
    (data) => {
      // If bookingMode is 'appointment', productId is required
      if (data.bookingMode === 'appointment' && !data.productId) {
        return false
      }
      return true
    },
    { message: 'Product is required for paid appointments' }
  )
  .refine(
    (data) => {
      // If depositType is 'fixed' or 'percentage', depositAmount should be provided
      if (data.depositType !== 'none' && !data.depositAmount) {
        return false
      }
      return true
    },
    { message: 'Deposit amount is required when deposit type is set' }
  )
  .refine(
    (data) => {
      // Validate percentage deposit is 0-100
      if (data.depositType === 'percentage' && data.depositAmount) {
        return data.depositAmount >= 0 && data.depositAmount <= 100
      }
      return true
    },
    { message: 'Percentage deposit must be between 0 and 100' }
  )
  .refine((data) => data.minAttendees <= data.maxAttendees, {
    message: 'Min attendees cannot be greater than max attendees',
  })
  .refine(
    (data) => {
      // If custom duration is enabled, duration options should be provided
      if (data.allowCustomDuration && (!data.durationOptions || data.durationOptions.length === 0)) {
        return false
      }
      return true
    },
    { message: 'Duration options are required when custom duration is enabled' }
  )

// For update, we need a base schema without refine() to allow partial()
const meetingTypeBaseSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  slug: z
    .string()
    .min(1)
    .max(50)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
  description: z.string().max(500).optional().nullable(),
  duration: z.number().int().min(5).max(480),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  bufferBefore: z.number().int().min(0).max(120),
  bufferAfter: z.number().int().min(0).max(120),
  maxBookingsPerDay: z.number().int().min(1).max(50).optional().nullable(),
  minNotice: z.number().int().min(0).max(10080),
  maxAdvance: z.number().int().min(1).max(365),
  slotInterval: slotIntervalSchema,
  locationType: locationTypeSchema,
  locationDetails: z.string().max(500).optional().nullable(),
  isActive: z.boolean(),
  availabilityOverride: weeklyScheduleSchema.optional().nullable(),
  // Paid Appointments
  bookingMode: bookingModeSchema,
  productId: z.string().uuid().optional().nullable(),
  paymentRequired: z.boolean(),
  depositType: depositTypeSchema,
  depositAmount: z.number().min(0).max(1000000).optional().nullable(),
  allowPayLater: z.boolean(),
  minAttendees: z.number().int().min(1).max(100),
  maxAttendees: z.number().int().min(1).max(100),
  perAttendeeVariable: z.string().max(50).optional().nullable(),
  allowCustomDuration: z.boolean(),
  durationOptions: z.array(durationOptionSchema).max(10).optional().nullable(),
})

export const updateMeetingTypeSchema = meetingTypeBaseSchema.partial()

export const listMeetingTypesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  isActive: z.coerce.boolean().optional(),
  bookingMode: bookingModeSchema.optional(), // Filter by meeting or appointment
})

// Legacy schemas for backward compatibility (deprecated)
export const availabilitySlotSchema = z.object({
  dayOfWeek: dayOfWeekSchema,
  startTime: timeSchema,
  endTime: timeSchema,
  isAvailable: z.boolean().default(true),
  timezone: z.string().default('Africa/Johannesburg'),
})

export const bulkSetAvailabilitySchema = z.object({
  schedule: z.array(
    z.object({
      dayOfWeek: dayOfWeekSchema,
      startTime: timeSchema,
      endTime: timeSchema,
      isAvailable: z.boolean().default(true),
    })
  ),
  timezone: z.string().default('Africa/Johannesburg'),
})

// ============================================
// Booking Schemas
// ============================================

// Attendee detail schema for paid appointments with multiple attendees
export const attendeeDetailSchema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email(),
  phone: z.string().max(20).optional().nullable(),
})

export const createBookingSchema = z.object({
  meetingTypeId: z.string().uuid('Invalid meeting type ID'),
  startTime: z.string().datetime(),
  guestName: z.string().min(1, 'Name is required').max(100),
  guestEmail: z.string().email('Invalid email'),
  guestPhone: z.string().max(20).optional().nullable(),
  guestNotes: z.string().max(1000).optional().nullable(),
  timezone: z.string().default('Africa/Johannesburg'),

  // ========================================
  // Entity Linking (optional)
  // ========================================
  contactId: z.string().uuid().optional().nullable(),
  companyId: z.string().uuid().optional().nullable(),
  dealId: z.string().uuid().optional().nullable(),

  // ========================================
  // Paid Appointments Fields
  // ========================================
  numberOfAttendees: z.number().int().min(1).max(100).optional().default(1),
  attendeeDetails: z.array(attendeeDetailSchema).max(100).optional().nullable(),
  actualDuration: z.number().int().min(5).max(480).optional().nullable(), // Custom duration if allowed
  productVariableValues: z.record(z.any()).optional().nullable(), // Variable values for price calculation
})

export const updateBookingSchema = z.object({
  status: bookingStatusSchema.optional(),
  startTime: z.string().datetime().optional(),
  guestNotes: z.string().max(1000).optional().nullable(),
  meetingLink: z.string().url().optional().nullable(),
  location: z.string().max(500).optional().nullable(),
  // Entity Linking (can be updated)
  contactId: z.string().uuid().optional().nullable(),
  companyId: z.string().uuid().optional().nullable(),
  dealId: z.string().uuid().optional().nullable(),
  // Paid Appointments - payment updates
  paymentStatus: paymentStatusSchema.optional(),
  paidAmount: z.number().min(0).optional().nullable(),
})

// Schema for recording payments on a booking
export const recordPaymentSchema = z.object({
  amount: z.number().min(0.01, 'Amount must be positive'),
  paymentStatus: paymentStatusSchema.optional(), // If not provided, will be calculated based on amount vs total
})

// Schema for calculating price preview (public endpoint)
export const calculateBookingPriceSchema = z.object({
  numberOfAttendees: z.number().int().min(1).max(100).default(1),
  duration: z.number().int().min(5).max(480).optional(), // Custom duration
  productVariableValues: z.record(z.any()).optional(), // Additional variable values
})

export const cancelBookingSchema = z.object({
  cancellationReason: z.string().max(500).optional(),
  cancelledBy: z.enum(['host', 'guest']).default('host'),
})

export const listBookingsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  status: bookingStatusSchema.optional(),
  meetingTypeId: z.string().uuid().optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  guestEmail: z.string().email().optional(),
})

// Get available slots query
export const getAvailableSlotsSchema = z.object({
  meetingTypeId: z.string().uuid('Invalid meeting type ID'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),
  timezone: z.string().optional().default('Africa/Johannesburg'),
  duration: z.coerce.number().int().min(5).max(480).optional(), // Custom duration for slot generation
})

// Public booking page query (by slug)
export const publicMeetingTypeSchema = z.object({
  tenantSlug: z.string(),
  userSlug: z.string(), // User's URL-friendly identifier
  meetingSlug: z.string(),
})

// Public booking schema (meetingTypeId is resolved from URL params)
export const publicBookingSchema = z.object({
  startTime: z.string().datetime(),
  guestName: z.string().min(1, 'Name is required').max(100),
  guestEmail: z.string().email('Invalid email'),
  guestPhone: z.string().max(20).optional().nullable(),
  guestNotes: z.string().max(1000).optional().nullable(),
  timezone: z.string().default('Africa/Johannesburg'),
  // Paid Appointments
  numberOfAttendees: z.number().int().min(1).max(100).optional().default(1),
  attendeeDetails: z.array(attendeeDetailSchema).max(100).optional().nullable(),
  actualDuration: z.number().int().min(5).max(480).optional().nullable(),
  productVariableValues: z.record(z.any()).optional().nullable(),
})

// Calendar bookings query (optimized for calendar view with contact info)
export const calendarBookingsQuerySchema = z.object({
  startDate: z.string().datetime('Start date must be ISO datetime'),
  endDate: z.string().datetime('End date must be ISO datetime'),
  status: bookingStatusSchema.optional(),
})

// ============================================
// Types
// ============================================

export type CalendarBookingsQuery = z.infer<typeof calendarBookingsQuerySchema>
export type CreateMeetingTypeInput = z.infer<typeof createMeetingTypeSchema>
export type UpdateMeetingTypeInput = z.infer<typeof updateMeetingTypeSchema>
export type ListMeetingTypesQuery = z.infer<typeof listMeetingTypesQuerySchema>
export type TimeWindow = z.infer<typeof timeWindowSchema>
export type DaySchedule = z.infer<typeof dayScheduleSchema>
export type WeeklySchedule = z.infer<typeof weeklyScheduleSchema>
export type SetAvailabilityInput = z.infer<typeof setAvailabilitySchema>
// Legacy types (deprecated)
export type AvailabilitySlot = z.infer<typeof availabilitySlotSchema>
export type BulkSetAvailabilityInput = z.infer<typeof bulkSetAvailabilitySchema>
// Booking types
export type CreateBookingInput = z.infer<typeof createBookingSchema>
export type UpdateBookingInput = z.infer<typeof updateBookingSchema>
export type CancelBookingInput = z.infer<typeof cancelBookingSchema>
export type ListBookingsQuery = z.infer<typeof listBookingsQuerySchema>
export type GetAvailableSlotsInput = z.infer<typeof getAvailableSlotsSchema>
export type PublicBookingInput = z.infer<typeof publicBookingSchema>
// Paid Appointments types
export type BookingMode = z.infer<typeof bookingModeSchema>
export type DepositType = z.infer<typeof depositTypeSchema>
export type PaymentStatus = z.infer<typeof paymentStatusSchema>
export type DurationOption = z.infer<typeof durationOptionSchema>
export type AttendeeDetail = z.infer<typeof attendeeDetailSchema>
export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>
export type CalculateBookingPriceInput = z.infer<typeof calculateBookingPriceSchema>
