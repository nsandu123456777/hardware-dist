export type TestDriveStatus = 'SCHEDULED' | 'COMPLETED' | 'NO_SHOW' | 'CANCELLED' | 'RESCHEDULED'

// Marketing attribution source
export type MarketingSource =
  | 'GOOGLE'
  | 'FACEBOOK'
  | 'INSTAGRAM'
  | 'TIKTOK'
  | 'AUTOTRADER'
  | 'CARS_COZA'
  | 'REFERRAL'
  | 'WALK_IN'
  | 'REPEAT_CUSTOMER'
  | 'RADIO'
  | 'TV'
  | 'PRINT'
  | 'BILLBOARD'
  | 'EMAIL'
  | 'SMS'
  | 'OTHER'

// How the sales rep was assigned to the test drive
export type TestDriveAssignmentSource =
  | 'public_auto' // Public booking, auto-assigned via branch strategy
  | 'rep_link' // Rep-generated booking link
  | 'inbox_sent' // Sent via inbox conversation
  | 'staff_manual' // Staff manually created booking

export interface TestDrive {
  id: string
  tenantId: string
  branchId: string
  vehicleId: string
  status: TestDriveStatus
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
  assignmentSource: TestDriveAssignmentSource | null
  dealId: string | null
  internalNotes: string | null
  outcome: string | null
  cancelledAt: string | null
  cancelledBy: string | null
  cancellationReason: string | null
  bookedViaPublicLink: boolean
  createdBy: string
  createdAt: string
  updatedAt: string

  // Driver's License fields (SA legal requirement)
  licenseNumber: string | null
  licenseCode: string | null
  licenseExpiry: string | null
  licenseDocUrl: string | null
  isLearnerLicense: boolean

  // Indemnity acceptance fields (SA legal requirement)
  indemnityAccepted: boolean
  indemnityAcceptedAt: string | null
  indemnityVersion: string | null

  // Pre-drive survey / Lead qualification
  surveyResponses: TestDriveSurveyResponses | null

  // Marketing attribution
  marketingSource: MarketingSource | null
  marketingSourceOther: string | null

  // Relations
  branch?: {
    id: string
    name: string
    code: string
  }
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
  deal?: {
    id: string
    name: string
  }
}

// Pre-drive survey / lead qualification responses
export interface TestDriveSurveyResponses {
  purchaseTimeline?: 'browsing' | 'within_week' | 'within_month' | 'within_3_months' | 'not_sure'
  financingPreference?: 'cash' | 'finance' | 'lease' | 'undecided'
  hasTradeIn?: boolean
  tradeInDetails?: {
    year: number
    make: string
    model: string
    mileage?: number
    condition?: 'excellent' | 'good' | 'fair' | 'poor'
  }
  howDidYouHear?: string
  additionalNotes?: string
}

export interface TestDriveListParams {
  page?: number
  limit?: number
  branchId?: string
  vehicleId?: string
  contactId?: string
  salesRepId?: string
  dealId?: string // Filter by linked deal
  status?: TestDriveStatus | TestDriveStatus[]
  startDate?: string
  endDate?: string
  sortBy?: 'startTime' | 'createdAt' | 'guestName'
  sortOrder?: 'asc' | 'desc'
}

export interface CreateTestDriveInput {
  branchId: string
  vehicleId: string
  startTime: string
  duration?: number
  contactId?: string
  guestName: string
  guestEmail: string
  guestPhone?: string
  guestNotes?: string
  salesRepId?: string
  dealId?: string
  internalNotes?: string
}

export interface UpdateTestDriveInput extends Partial<CreateTestDriveInput> {
  status?: TestDriveStatus
  outcome?: string
}

export interface CompleteTestDriveInput {
  outcome?: string
  createDeal?: boolean
}

export interface CancelTestDriveInput {
  reason: string
}

export interface TimeSlot {
  start: string
  end: string
}

export const TEST_DRIVE_STATUS_LABELS: Record<TestDriveStatus, string> = {
  SCHEDULED: 'Scheduled',
  COMPLETED: 'Completed',
  NO_SHOW: 'No Show',
  CANCELLED: 'Cancelled',
  RESCHEDULED: 'Rescheduled',
}

export const TEST_DRIVE_STATUS_COLORS: Record<TestDriveStatus, string> = {
  SCHEDULED: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  COMPLETED: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  NO_SHOW: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
  CANCELLED: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  RESCHEDULED: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
}

/** Simple Tailwind status indicator colors (for dot indicators) */
export const TEST_DRIVE_STATUS_DOT_COLORS: Record<TestDriveStatus, string> = {
  SCHEDULED: 'bg-blue-500',
  COMPLETED: 'bg-green-500',
  NO_SHOW: 'bg-orange-500',
  CANCELLED: 'bg-red-500',
  RESCHEDULED: 'bg-purple-500',
}

/** Helper function to get status dot color */
export function getTestDriveStatusDotColor(status: TestDriveStatus): string {
  return TEST_DRIVE_STATUS_DOT_COLORS[status] || 'bg-gray-500'
}

export const DEFAULT_TEST_DRIVE_DURATION = 60 // minutes
export const TEST_DRIVE_DURATIONS = [30, 45, 60, 90, 120] // minutes
