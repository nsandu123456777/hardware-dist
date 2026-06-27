/**
 * Shared Test Drive Utilities
 *
 * Common functions used by both legacy test-drive and test-drive-scheduler modules.
 * Consolidates duplicated code for response transformation and branch settings.
 */

// ============================================================================
// Branch Test Drive Settings
// ============================================================================

export interface LicenseCaptureSettings {
  requireLicenseNumber: boolean
  requireLicenseCode: boolean
  requireExpiryDate: boolean
  requireLicenseUpload: boolean
  blockExpiredLicense: boolean
}

export interface IndemnitySettings {
  requireAcceptance: boolean
  termsVersion: string
  termsUrl?: string
}

export interface PreDriveSurveySettings {
  showPurchaseTimeline: boolean
  showFinancingPreference: boolean
  showTradeInQuestion: boolean
  showVehiclePreferences: boolean
  showMarketingAttribution: boolean
}

export type AssignmentStrategy = 'round_robin' | 'load_balanced' | 'weighted' | 'manual'

export interface BranchTestDriveSettings {
  defaultDuration: number
  bufferBetween: number
  minNotice: number
  maxAdvance: number
  autoAssignStrategy: AssignmentStrategy
  licenseCapture: LicenseCaptureSettings
  indemnity: IndemnitySettings
  preDriveSurvey: PreDriveSurveySettings
  sendConfirmationEmail: boolean
  sendReminderSms: boolean
  reminderHoursBefore: number
}

const DEFAULT_SETTINGS: BranchTestDriveSettings = {
  defaultDuration: 30,
  bufferBetween: 15,
  minNotice: 1, // 1 hour minimum notice by default (was 24, too restrictive)
  maxAdvance: 30,
  autoAssignStrategy: 'round_robin',
  licenseCapture: {
    requireLicenseNumber: true,
    requireLicenseCode: true,
    requireExpiryDate: true,
    requireLicenseUpload: false,
    blockExpiredLicense: true,
  },
  indemnity: {
    requireAcceptance: true,
    termsVersion: '1.0',
  },
  preDriveSurvey: {
    showPurchaseTimeline: true,
    showFinancingPreference: true,
    showTradeInQuestion: true,
    showVehiclePreferences: false,
    showMarketingAttribution: true,
  },
  sendConfirmationEmail: true,
  sendReminderSms: false,
  reminderHoursBefore: 24,
}

/**
 * Extract test drive settings from branch settings JSON with defaults
 */
export function getBranchTestDriveSettings(settings: unknown): BranchTestDriveSettings {
  if (!settings || typeof settings !== 'object') {
    return DEFAULT_SETTINGS
  }

  const s = settings as Record<string, unknown>
  const testDriveSettings = s.testDrive as Record<string, unknown> | undefined

  if (!testDriveSettings) {
    return DEFAULT_SETTINGS
  }

  return {
    defaultDuration:
      typeof testDriveSettings.defaultDuration === 'number'
        ? testDriveSettings.defaultDuration
        : DEFAULT_SETTINGS.defaultDuration,
    bufferBetween:
      typeof testDriveSettings.bufferBetween === 'number'
        ? testDriveSettings.bufferBetween
        : DEFAULT_SETTINGS.bufferBetween,
    minNotice:
      typeof testDriveSettings.minNotice === 'number' ? testDriveSettings.minNotice : DEFAULT_SETTINGS.minNotice,
    maxAdvance:
      typeof testDriveSettings.maxAdvance === 'number' ? testDriveSettings.maxAdvance : DEFAULT_SETTINGS.maxAdvance,
    autoAssignStrategy:
      (testDriveSettings.autoAssignStrategy as AssignmentStrategy) || DEFAULT_SETTINGS.autoAssignStrategy,
    licenseCapture: {
      ...DEFAULT_SETTINGS.licenseCapture,
      ...((testDriveSettings.licenseCapture as object) || {}),
    },
    indemnity: {
      ...DEFAULT_SETTINGS.indemnity,
      ...((testDriveSettings.indemnity as object) || {}),
    },
    preDriveSurvey: {
      ...DEFAULT_SETTINGS.preDriveSurvey,
      ...((testDriveSettings.preDriveSurvey as object) || {}),
    },
    sendConfirmationEmail:
      typeof testDriveSettings.sendConfirmationEmail === 'boolean'
        ? testDriveSettings.sendConfirmationEmail
        : DEFAULT_SETTINGS.sendConfirmationEmail,
    sendReminderSms:
      typeof testDriveSettings.sendReminderSms === 'boolean'
        ? testDriveSettings.sendReminderSms
        : DEFAULT_SETTINGS.sendReminderSms,
    reminderHoursBefore:
      typeof testDriveSettings.reminderHoursBefore === 'number'
        ? testDriveSettings.reminderHoursBefore
        : DEFAULT_SETTINGS.reminderHoursBefore,
  }
}

// ============================================================================
// Response Transformation
// ============================================================================

export interface TestDriveResponse {
  id: string
  tenantId: string
  branchId: string
  vehicleId: string
  status: string
  startTime: string
  endTime: string
  duration: number
  timezone: string
  contactId: string | null
  guestName: string
  guestEmail: string
  guestPhone: string | null
  guestNotes: string | null
  salesRepId: string | null
  assignmentSource: string | null
  dealId: string | null
  internalNotes: string | null
  outcome: string | null
  licenseNumber: string | null
  licenseCode: string | null
  licenseExpiry: string | null
  licenseDocUrl: string | null
  isLearnerLicense: boolean
  indemnityAccepted: boolean
  indemnityAcceptedAt: string | null
  indemnityVersion: string | null
  surveyResponses: unknown | null
  marketingSource: string | null
  marketingSourceOther: string | null
  cancelledAt: string | null
  cancelledBy: string | null
  cancellationReason: string | null
  bookedViaPublicLink: boolean
  createdBy: string
  createdAt: string
  updatedAt: string
  branch?: { id: string; name: string; code: string }
  vehicle?: {
    id: string
    stockNumber: string
    make: string
    model: string
    year: number
    variant: string | null
    exteriorColor: string | null
  }
  contact?: {
    id: string
    firstName: string
    lastName: string
    email: string | null
    phone: string | null
  }
  salesRep?: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  deal?: { id: string; name: string }
}

/**
 * Transform a Prisma test drive record to API response format
 * Handles date serialization and relation mapping
 */
export function toTestDriveResponse(testDrive: any): TestDriveResponse {
  return {
    id: testDrive.id,
    tenantId: testDrive.tenantId,
    branchId: testDrive.branchId,
    vehicleId: testDrive.vehicleId,
    status: testDrive.status,
    startTime: testDrive.startTime.toISOString(),
    endTime: testDrive.endTime.toISOString(),
    duration: testDrive.duration,
    timezone: testDrive.timezone,
    contactId: testDrive.contactId,
    guestName: testDrive.guestName,
    guestEmail: testDrive.guestEmail,
    guestPhone: testDrive.guestPhone,
    guestNotes: testDrive.guestNotes,
    salesRepId: testDrive.salesRepId,
    assignmentSource: testDrive.assignmentSource ?? null,
    dealId: testDrive.dealId,
    internalNotes: testDrive.internalNotes,
    outcome: testDrive.outcome,
    licenseNumber: testDrive.licenseNumber ?? null,
    licenseCode: testDrive.licenseCode ?? null,
    licenseExpiry: testDrive.licenseExpiry?.toISOString() ?? null,
    licenseDocUrl: testDrive.licenseDocUrl ?? null,
    isLearnerLicense: testDrive.isLearnerLicense ?? false,
    indemnityAccepted: testDrive.indemnityAccepted ?? false,
    indemnityAcceptedAt: testDrive.indemnityAcceptedAt?.toISOString() ?? null,
    indemnityVersion: testDrive.indemnityVersion ?? null,
    surveyResponses: testDrive.surveyResponses ?? null,
    marketingSource: testDrive.marketingSource ?? null,
    marketingSourceOther: testDrive.marketingSourceOther ?? null,
    cancelledAt: testDrive.cancelledAt?.toISOString() ?? null,
    cancelledBy: testDrive.cancelledBy ?? null,
    cancellationReason: testDrive.cancellationReason ?? null,
    bookedViaPublicLink: testDrive.bookedViaPublicLink ?? false,
    createdBy: testDrive.createdBy,
    createdAt: testDrive.createdAt.toISOString(),
    updatedAt: testDrive.updatedAt.toISOString(),
    branch: testDrive.branch
      ? {
          id: testDrive.branch.id,
          name: testDrive.branch.name,
          code: testDrive.branch.code,
        }
      : undefined,
    vehicle: testDrive.vehicle
      ? {
          id: testDrive.vehicle.id,
          stockNumber: testDrive.vehicle.stockNumber,
          make: testDrive.vehicle.make,
          model: testDrive.vehicle.model,
          year: testDrive.vehicle.year,
          variant: testDrive.vehicle.variant,
          exteriorColor: testDrive.vehicle.exteriorColor,
        }
      : undefined,
    contact: testDrive.contact
      ? {
          id: testDrive.contact.id,
          firstName: testDrive.contact.firstName,
          lastName: testDrive.contact.lastName,
          email: testDrive.contact.email,
          phone: testDrive.contact.phone,
        }
      : undefined,
    salesRep: testDrive.salesRep
      ? {
          id: testDrive.salesRep.id,
          firstName: testDrive.salesRep.firstName,
          lastName: testDrive.salesRep.lastName,
          email: testDrive.salesRep.email,
        }
      : undefined,
    deal: testDrive.deal
      ? {
          id: testDrive.deal.id,
          name: testDrive.deal.name,
        }
      : undefined,
  }
}

// ============================================================================
// Common Prisma Include Patterns
// ============================================================================

/**
 * Standard include pattern for test drive queries
 * Provides consistent relation loading across modules
 */
export const TEST_DRIVE_INCLUDES = {
  branch: { select: { id: true, name: true, code: true } },
  vehicle: {
    select: {
      id: true,
      stockNumber: true,
      make: true,
      model: true,
      year: true,
      variant: true,
      exteriorColor: true,
    },
  },
  contact: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
    },
  },
  salesRep: { select: { id: true, firstName: true, lastName: true, email: true } },
  deal: { select: { id: true, name: true } },
} as const

/**
 * Extended include pattern with branch details for notifications
 */
export const TEST_DRIVE_INCLUDES_WITH_BRANCH_DETAILS = {
  ...TEST_DRIVE_INCLUDES,
  branch: {
    select: {
      id: true,
      name: true,
      code: true,
      address: true,
      city: true,
      phone: true,
      settings: true,
    },
  },
} as const

// ============================================================================
// Default Business Hours
// ============================================================================

export interface BusinessHours {
  open: string
  close: string
  closed?: boolean
}

export const DEFAULT_BUSINESS_HOURS: Record<string, BusinessHours | null> = {
  monday: { open: '08:00', close: '17:00' },
  tuesday: { open: '08:00', close: '17:00' },
  wednesday: { open: '08:00', close: '17:00' },
  thursday: { open: '08:00', close: '17:00' },
  friday: { open: '08:00', close: '17:00' },
  saturday: { open: '08:00', close: '13:00' },
  sunday: null,
}

/**
 * Get day of week name from date
 */
export function getDayOfWeek(date: Date): string {
  const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
  return days[date.getDay()]
}

/**
 * Check if two time ranges overlap
 */
export function hasTimeOverlap(start1: Date, end1: Date, start2: Date, end2: Date): boolean {
  return start1 < end2 && end1 > start2
}

// ============================================================================
// Name Parsing
// ============================================================================

/**
 * Extract first name from full name string
 */
export function extractFirstName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/)
  return parts[0] || 'Guest'
}

/**
 * Extract last name from full name string
 */
export function extractLastName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/)
  return parts.slice(1).join(' ') || 'Customer'
}
