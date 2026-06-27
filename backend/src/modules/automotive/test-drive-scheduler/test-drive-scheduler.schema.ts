import { z } from 'zod'
import { TestDriveStatus, TestDriveAssignmentSource, MarketingSource } from '../../../generated/prisma/client.js'

// ============================================
// Enums
// ============================================

export const testDriveStatusEnum = z.nativeEnum(TestDriveStatus)
export const assignmentSourceEnum = z.nativeEnum(TestDriveAssignmentSource)
export const marketingSourceEnum = z.nativeEnum(MarketingSource)

// Marketing source labels for display
export const MARKETING_SOURCE_LABELS: Record<MarketingSource, string> = {
  GOOGLE: 'Google Search',
  FACEBOOK: 'Facebook',
  INSTAGRAM: 'Instagram',
  TIKTOK: 'TikTok',
  AUTOTRADER: 'AutoTrader',
  CARS_COZA: 'Cars.co.za',
  REFERRAL: 'Friend / Family Referral',
  WALK_IN: 'Drove Past / Walk-in',
  REPEAT_CUSTOMER: 'Previous Customer',
  RADIO: 'Radio Ad',
  TV: 'TV Ad',
  PRINT: 'Newspaper / Magazine',
  BILLBOARD: 'Billboard / Outdoor',
  EMAIL: 'Email Campaign',
  SMS: 'SMS Campaign',
  OTHER: 'Other',
}

// ============================================
// Pre-Drive Survey Schema
// ============================================

export const purchaseTimelineEnum = z.enum(['browsing', 'within_week', 'within_month', 'within_3_months', 'not_sure'])

export const financingPreferenceEnum = z.enum(['cash', 'finance', 'lease', 'undecided'])

export const vehicleConditionEnum = z.enum(['excellent', 'good', 'fair', 'poor'])

export const tradeInVehicleSchema = z.object({
  year: z
    .number()
    .int()
    .min(1900)
    .max(new Date().getFullYear() + 1),
  make: z.string().min(1).max(100),
  model: z.string().min(1).max(100),
  mileage: z.number().int().min(0).optional(),
  condition: vehicleConditionEnum.optional(),
  expectedValue: z.number().min(0).optional(),
})

export const preDriveSurveySchema = z.object({
  // Lead qualification (copied to contact profile)
  purchaseTimeline: purchaseTimelineEnum.optional(),
  financingPreference: financingPreferenceEnum.optional(),
  hasTradeIn: z.boolean().optional(),
  tradeInDetails: tradeInVehicleSchema.optional(),

  // Additional notes
  additionalNotes: z.string().max(1000).optional(),

  // Legacy field - kept for backwards compatibility during migration
  // New bookings should use marketingSource column instead
  howDidYouHear: z.string().max(200).optional(),
})

export type PreDriveSurvey = z.infer<typeof preDriveSurveySchema>

// ============================================
// Public Booking Schemas
// ============================================

// SA License code validation - must be valid South African license code
const saLicenseCodeSchema = z
  .string()
  .regex(/^(A|A1|B|C|C1|EC|EC1|EB)$/i, 'Invalid license code. Must be A, A1, B, C, C1, EC, EC1, or EB')
  .transform((s) => s.toUpperCase())

export const publicBookTestDriveSchema = z.object({
  // Slot selection
  startTime: z.coerce.date(),
  duration: z.number().int().min(15).max(120).default(30),

  // Guest info
  guestName: z.string().min(1).max(255),
  guestEmail: z.string().email(),
  guestPhone: z.string().min(10).max(20).optional(),
  guestNotes: z.string().max(1000).optional(),

  // Driver's License (SA legal requirement)
  licenseNumber: z.string().min(5).max(50),
  licenseCode: saLicenseCodeSchema,
  licenseExpiry: z.coerce
    .date()
    .refine((date) => date > new Date(), { message: 'License has expired. Please provide a valid license.' }),
  licenseDocUrl: z.string().url().optional(),
  isLearnerLicense: z.boolean().default(false),

  // Indemnity acceptance (SA legal requirement)
  indemnityAccepted: z.literal(true, {
    errorMap: () => ({ message: 'You must accept the indemnity terms to book a test drive' }),
  }),
  indemnityVersion: z.string().min(1).max(50),

  // Marketing attribution (proper enum for analytics)
  marketingSource: marketingSourceEnum.optional(),
  marketingSourceOther: z.string().max(200).optional(), // Only if marketingSource is OTHER

  // Pre-drive survey (lead qualification)
  surveyResponses: preDriveSurveySchema.optional(),

  // Timezone
  timezone: z.string().default('Africa/Johannesburg'),
})

export type PublicBookTestDriveInput = z.infer<typeof publicBookTestDriveSchema>

// Schema for getting available slots
export const getAvailableSlotsSchema = z.object({
  date: z.coerce.date(),
  duration: z.number().int().min(15).max(120).default(30),
  timezone: z.string().default('Africa/Johannesburg'),
})

export type GetAvailableSlotsInput = z.infer<typeof getAvailableSlotsSchema>

// Schema for public booking page info
export const publicBookingPageSchema = z.object({
  tenantSlug: z.string().min(1),
  branchSlug: z.string().min(1),
  vehicleSlug: z.string().min(1),
})

// Schema for rep-specific booking link
export const repBookingLinkSchema = z.object({
  tenantSlug: z.string().min(1),
  repSlug: z.string().min(1),
  vehicleId: z.string().uuid(),
})

// ============================================
// Internal Booking Schemas
// ============================================

export const createTestDriveSchedulerSchema = z.object({
  branchId: z.string().uuid(),
  vehicleId: z.string().uuid(),

  // Booking details
  startTime: z.coerce.date(),
  duration: z.number().int().min(15).max(240).default(30),

  // Customer info
  contactId: z.string().uuid().optional(),
  guestName: z.string().min(1).max(255),
  guestEmail: z.string().email(),
  guestPhone: z.string().max(50).optional(),
  guestNotes: z.string().max(1000).optional(),

  // Assignment
  salesRepId: z.string().uuid().optional(),
  assignmentSource: assignmentSourceEnum.optional(),
  dealId: z.string().uuid().optional(),

  // Legal compliance (optional for staff-initiated - can be captured later)
  licenseNumber: z.string().max(50).optional(),
  licenseCode: z.string().max(10).optional(),
  licenseExpiry: z.coerce.date().optional(),
  licenseDocUrl: z.string().url().optional(),
  isLearnerLicense: z.boolean().default(false),
  indemnityAccepted: z.boolean().default(false),
  indemnityAcceptedAt: z.coerce.date().optional(),
  indemnityVersion: z.string().max(50).optional(),

  // Marketing attribution
  marketingSource: marketingSourceEnum.optional(),
  marketingSourceOther: z.string().max(200).optional(),

  // Survey
  surveyResponses: preDriveSurveySchema.optional(),

  // Notes
  internalNotes: z.string().max(2000).optional(),
})

export type CreateTestDriveSchedulerInput = z.infer<typeof createTestDriveSchedulerSchema>

// ============================================
// List Query Schemas
// ============================================

export const listTestDriveSchedulerQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  branchId: z.string().uuid().optional(),
  vehicleId: z.string().uuid().optional(),
  contactId: z.string().uuid().optional(),
  salesRepId: z.string().uuid().optional(),
  status: z.union([testDriveStatusEnum, z.array(testDriveStatusEnum)]).optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  hasLicenseOnFile: z.coerce.boolean().optional(),
  hasIndemnity: z.coerce.boolean().optional(),
  sortBy: z.enum(['startTime', 'createdAt', 'guestName']).default('startTime'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
})

export type ListTestDriveSchedulerQuery = z.infer<typeof listTestDriveSchedulerQuerySchema>

// ============================================
// Rep Assignment Schemas
// ============================================

export const assignmentStrategyEnum = z.enum(['round_robin', 'load_balanced', 'weighted', 'manual'])

export type AssignmentStrategy = z.infer<typeof assignmentStrategyEnum>

export const assignmentPreviewSchema = z.object({
  branchId: z.string().uuid(),
  startTime: z.coerce.date(),
  duration: z.number().int().min(15).max(240).default(30),
})

export type AssignmentPreviewInput = z.infer<typeof assignmentPreviewSchema>

// ============================================
// Branch Test Drive Settings Schema
// ============================================

export const branchTestDriveSettingsSchema = z.object({
  // Booking rules
  defaultDuration: z.number().int().min(15).max(240).default(30),
  bufferBetween: z.number().int().min(0).max(60).default(15),
  minNotice: z.number().int().min(0).max(168).default(24), // Hours (up to 7 days)
  maxAdvance: z.number().int().min(1).max(90).default(30), // Days

  // Assignment
  autoAssignStrategy: assignmentStrategyEnum.default('round_robin'),

  // Legal & Compliance
  licenseCapture: z
    .object({
      requireLicenseNumber: z.boolean().default(true),
      requireLicenseCode: z.boolean().default(true),
      requireExpiryDate: z.boolean().default(true),
      requireLicenseUpload: z.boolean().default(false),
      blockExpiredLicense: z.boolean().default(true),
    })
    .default({}),

  indemnity: z
    .object({
      requireAcceptance: z.boolean().default(true),
      termsUrl: z.string().url().optional(),
      termsVersion: z.string().default('1.0'),
    })
    .default({}),

  // Pre-drive survey configuration
  preDriveSurvey: z
    .object({
      showPurchaseTimeline: z.boolean().default(true),
      showFinancingPreference: z.boolean().default(true),
      showTradeInQuestion: z.boolean().default(true),
      showVehiclePreferences: z.boolean().default(false),
      showMarketingAttribution: z.boolean().default(true),
    })
    .default({}),

  // Notifications
  sendConfirmationEmail: z.boolean().default(true),
  sendReminderSms: z.boolean().default(false),
  reminderHoursBefore: z.number().int().min(1).max(72).default(24),
})

export type BranchTestDriveSettings = z.infer<typeof branchTestDriveSettingsSchema>

// ============================================
// Generate Booking Link Schema
// ============================================

export const generateBookingLinkSchema = z.object({
  vehicleId: z.string().uuid(),
  expiresInDays: z.number().int().min(1).max(30).default(7),
  assignToSendingUser: z.boolean().default(true), // For inbox flow
})

export type GenerateBookingLinkInput = z.infer<typeof generateBookingLinkSchema>

// ============================================
// Response Types
// ============================================

export interface TestDriveSlot {
  start: string // ISO date string
  end: string // ISO date string
  availableReps: number // Number of available reps for this slot
}

export interface RepAssignmentPreview {
  rep: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  workloadScore: number
  activeTestDrives: number
  strategy: AssignmentStrategy
}

export interface BookingLinkResponse {
  url: string
  token: string
  expiresAt: string
  vehicleId: string
  vehicleInfo: {
    make: string
    model: string
    year: number
    stockNumber: string
  }
}
