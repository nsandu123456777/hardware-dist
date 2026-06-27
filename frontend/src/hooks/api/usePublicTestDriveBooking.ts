/**
 * Public Test Drive Booking API Hooks
 *
 * These hooks are used on the public test drive booking page and do NOT require authentication.
 * They use a separate axios instance without auth headers to prevent
 * any potential data leakage or auth conflicts.
 *
 * Route: /test-drive/:tenantSlug/:branchSlug/:vehicleSlug
 */

import { useQuery, useMutation } from '@tanstack/react-query'
import axios from 'axios'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000'

// Public API client - no auth headers, no interceptors
const publicApi = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// =============================================================================
// Types
// =============================================================================

// Re-export branding type from centralized location
export type { PublicBranding as PublicTestDriveBranding } from '@/types/branding'
import type { PublicBranding as PublicTestDriveBranding } from '@/types/branding'

export interface PublicTestDriveTenant {
  name: string
  branding: PublicTestDriveBranding | null
}

export interface PublicTestDriveBranch {
  id: string
  name: string
  code: string
  address: string | null
  city: string | null
  province: string | null
  phone: string | null
  email: string | null
  businessHours: Record<string, { open: string; close: string; closed?: boolean } | null> | null
}

export interface PublicTestDriveVehicle {
  id: string
  stockNumber: string
  make: string
  model: string
  year: number
  variant: string | null
  exteriorColor: string | null
  interiorColor: string | null
  mileage: number | null
  listPrice: number | null
  salePrice: number | null
  currency: string
  primaryImage: {
    id: string
    url: string
    thumbnailUrl: string | null
  } | null
}

export interface TestDriveLicenseSettings {
  requireLicenseNumber: boolean
  requireLicenseCode: boolean
  requireExpiryDate: boolean
  requireLicenseUpload: boolean
  blockExpiredLicense: boolean
}

export interface TestDriveIndemnitySettings {
  requireAcceptance: boolean
  termsUrl?: string
  termsVersion: string
}

export interface TestDriveSurveySettings {
  showPurchaseTimeline: boolean
  showFinancingPreference: boolean
  showTradeInQuestion: boolean
  showVehiclePreferences: boolean
  showMarketingAttribution: boolean
}

export interface TestDriveSettings {
  defaultDuration: number
  minNotice: number
  maxAdvance: number
  licenseCapture: TestDriveLicenseSettings
  indemnity: TestDriveIndemnitySettings
  preDriveSurvey: TestDriveSurveySettings
}

export interface PublicTestDrivePageResponse {
  tenantId: string
  tenant: PublicTestDriveTenant
  branch: PublicTestDriveBranch
  vehicle: PublicTestDriveVehicle
  settings: TestDriveSettings
}

export interface TestDriveTimeSlot {
  start: string // ISO datetime
  end: string // ISO datetime
  availableReps: number
}

export interface TradeInDetails {
  year: number
  make: string
  model: string
  mileage?: number
  condition?: 'excellent' | 'good' | 'fair' | 'poor'
}

// Marketing source enum - matches backend MarketingSource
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

export interface PreDriveSurveyInput {
  purchaseTimeline?: 'browsing' | 'within_week' | 'within_month' | 'within_3_months' | 'not_sure'
  financingPreference?: 'cash' | 'finance' | 'lease' | 'undecided'
  hasTradeIn?: boolean
  tradeInDetails?: TradeInDetails
  additionalNotes?: string
  // Legacy field - kept for backwards compatibility
  howDidYouHear?: string
}

export interface CreatePublicTestDriveBookingInput {
  // Slot selection
  startTime: string // ISO datetime
  duration?: number
  timezone?: string

  // Guest info
  guestName: string
  guestEmail: string
  guestPhone?: string
  guestNotes?: string

  // Driver's License (SA legal requirement)
  licenseNumber: string
  licenseCode: string
  licenseExpiry: string // ISO date
  licenseDocUrl?: string
  isLearnerLicense?: boolean

  // Indemnity acceptance (SA legal requirement)
  indemnityAccepted: true // Must be true
  indemnityVersion: string

  // Marketing attribution (proper enum for analytics)
  marketingSource?: MarketingSource
  marketingSourceOther?: string // Only when marketingSource is 'OTHER'

  // Pre-drive survey (lead qualification)
  surveyResponses?: PreDriveSurveyInput
}

export interface TestDriveBookingConfirmation {
  id: string
  status: string
  startTime: string
  endTime: string
  duration: number
  timezone: string
  guestName: string
  guestEmail: string
  guestPhone: string | null
  branch: {
    id: string
    name: string
    code: string
  }
  vehicle: {
    id: string
    stockNumber: string
    make: string
    model: string
    year: number
  }
  salesRep?: {
    id: string
    firstName: string
    lastName: string
    email: string
  } | null
}

// =============================================================================
// API Response Types
// =============================================================================

interface ApiResponse<T> {
  success: boolean
  data: T
}

// =============================================================================
// Query Keys
// =============================================================================

export const publicTestDriveKeys = {
  all: ['public-test-drive'] as const,
  page: (tenantSlug: string, branchSlug: string, vehicleSlug: string) =>
    [...publicTestDriveKeys.all, 'page', tenantSlug, branchSlug, vehicleSlug] as const,
  slots: (tenantSlug: string, branchSlug: string, vehicleSlug: string, date: string, duration?: number) =>
    [
      ...publicTestDriveKeys.all,
      'slots',
      tenantSlug,
      branchSlug,
      vehicleSlug,
      date,
      duration?.toString() || 'default',
    ] as const,
  // Rep-specific keys
  repPage: (tenantSlug: string, repId: string, vehicleId: string) =>
    [...publicTestDriveKeys.all, 'rep-page', tenantSlug, repId, vehicleId] as const,
  repSlots: (tenantSlug: string, repId: string, vehicleId: string, date: string, duration?: number) =>
    [
      ...publicTestDriveKeys.all,
      'rep-slots',
      tenantSlug,
      repId,
      vehicleId,
      date,
      duration?.toString() || 'default',
    ] as const,
}

// =============================================================================
// Hooks
// =============================================================================

/**
 * Fetch public test drive booking page data.
 * Returns tenant info, branch details, vehicle details, and booking settings.
 */
export function usePublicTestDrivePageData(tenantSlug: string, branchSlug: string, vehicleSlug: string) {
  return useQuery({
    queryKey: publicTestDriveKeys.page(tenantSlug, branchSlug, vehicleSlug),
    queryFn: async (): Promise<PublicTestDrivePageResponse> => {
      const response = await publicApi.get<ApiResponse<PublicTestDrivePageResponse>>(
        `/test-drive/public/${tenantSlug}/${branchSlug}/${vehicleSlug}`
      )
      return response.data.data
    },
    enabled: !!tenantSlug && !!branchSlug && !!vehicleSlug,
    retry: 1,
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  })
}

/**
 * Fetch available time slots for a specific date.
 * Returns array of available slots with rep count.
 */
export function usePublicTestDriveSlots(
  tenantSlug: string,
  branchSlug: string,
  vehicleSlug: string,
  date: string | null, // YYYY-MM-DD format
  timezone?: string,
  duration?: number
) {
  return useQuery({
    queryKey: publicTestDriveKeys.slots(tenantSlug, branchSlug, vehicleSlug, date || '', duration),
    queryFn: async (): Promise<TestDriveTimeSlot[]> => {
      const params: Record<string, string | number> = { date: date! }
      if (timezone) {
        params.timezone = timezone
      }
      if (duration) {
        params.duration = duration
      }
      const response = await publicApi.get<ApiResponse<TestDriveTimeSlot[]>>(
        `/test-drive/public/${tenantSlug}/${branchSlug}/${vehicleSlug}/slots`,
        { params }
      )
      return response.data.data
    },
    enabled: !!tenantSlug && !!branchSlug && !!vehicleSlug && !!date,
    retry: 1,
    staleTime: 1 * 60 * 1000, // Cache for 1 minute (slots change more frequently)
  })
}

/**
 * Create a test drive booking via the public API.
 * Returns booking confirmation details.
 */
export function useCreatePublicTestDriveBooking(tenantSlug: string, branchSlug: string, vehicleSlug: string) {
  return useMutation({
    mutationFn: async (data: CreatePublicTestDriveBookingInput): Promise<TestDriveBookingConfirmation> => {
      const response = await publicApi.post<ApiResponse<TestDriveBookingConfirmation>>(
        `/test-drive/public/${tenantSlug}/${branchSlug}/${vehicleSlug}/book`,
        data
      )
      return response.data.data
    },
  })
}

// =============================================================================
// Rep-Specific Hooks (for booking links sent by sales reps)
// =============================================================================

/**
 * Sales rep info included in rep-specific booking page data
 */
export interface PublicTestDriveSalesRep {
  id: string
  firstName: string
  lastName: string
  avatar: string | null
}

/**
 * Response type for rep-specific booking page
 * Extends the standard response with sales rep info
 */
export interface PublicRepTestDrivePageResponse extends PublicTestDrivePageResponse {
  salesRep: PublicTestDriveSalesRep
}

/**
 * Fetch rep-specific test drive booking page data.
 * Used when a sales rep sends a personalized booking link.
 */
export function usePublicRepTestDrivePageData(tenantSlug: string, repId: string, vehicleId: string) {
  return useQuery({
    queryKey: publicTestDriveKeys.repPage(tenantSlug, repId, vehicleId),
    queryFn: async (): Promise<PublicRepTestDrivePageResponse> => {
      const response = await publicApi.get<ApiResponse<PublicRepTestDrivePageResponse>>(
        `/test-drive/public/${tenantSlug}/rep/${repId}/${vehicleId}`
      )
      return response.data.data
    },
    enabled: !!tenantSlug && !!repId && !!vehicleId,
    retry: 1,
    staleTime: 5 * 60 * 1000,
  })
}

/**
 * Fetch available time slots for rep-specific booking.
 * Only returns slots when the specific rep is available.
 */
export function usePublicRepTestDriveSlots(
  tenantSlug: string,
  repId: string,
  vehicleId: string,
  date: string | null,
  timezone?: string,
  duration?: number
) {
  return useQuery({
    queryKey: publicTestDriveKeys.repSlots(tenantSlug, repId, vehicleId, date || '', duration),
    queryFn: async (): Promise<TestDriveTimeSlot[]> => {
      const params: Record<string, string | number> = { date: date! }
      if (timezone) {
        params.timezone = timezone
      }
      if (duration) {
        params.duration = duration
      }
      const response = await publicApi.get<ApiResponse<TestDriveTimeSlot[]>>(
        `/test-drive/public/${tenantSlug}/rep/${repId}/${vehicleId}/slots`,
        { params }
      )
      return response.data.data
    },
    enabled: !!tenantSlug && !!repId && !!vehicleId && !!date,
    retry: 1,
    staleTime: 1 * 60 * 1000,
  })
}

/**
 * Create a test drive booking via rep-specific link.
 * Booking is auto-assigned to the rep who sent the link.
 */
export function useCreatePublicRepTestDriveBooking(tenantSlug: string, repId: string, vehicleId: string) {
  return useMutation({
    mutationFn: async (data: CreatePublicTestDriveBookingInput): Promise<TestDriveBookingConfirmation> => {
      const response = await publicApi.post<ApiResponse<TestDriveBookingConfirmation>>(
        `/test-drive/public/${tenantSlug}/rep/${repId}/${vehicleId}/book`,
        data
      )
      return response.data.data
    },
  })
}

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * Format date for display
 */
export function formatTestDriveDate(date: Date, format: 'short' | 'long' = 'long'): string {
  if (format === 'short') {
    return date.toLocaleDateString('en-ZA', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    })
  }
  return date.toLocaleDateString('en-ZA', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

/**
 * Format time for display (from ISO string)
 */
export function formatTestDriveTime(isoString: string): string {
  return new Date(isoString).toLocaleTimeString('en-ZA', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
}

/**
 * Format date to ISO string (YYYY-MM-DD)
 */
export function formatDateISO(date: Date): string {
  return date.toISOString().split('T')[0]
}

/**
 * SA License code options
 */
export const SA_LICENSE_CODES = [
  { value: 'A', label: 'Code A - Motorcycle (unlimited)' },
  { value: 'A1', label: 'Code A1 - Motorcycle (≤125cc)' },
  { value: 'B', label: 'Code B - Light motor vehicle' },
  { value: 'C', label: 'Code C - Heavy motor vehicle' },
  { value: 'C1', label: 'Code C1 - Heavy (≤16 000kg)' },
  { value: 'EB', label: 'Code EB - B + Trailer' },
  { value: 'EC', label: 'Code EC - C + Trailer' },
  { value: 'EC1', label: 'Code EC1 - C1 + Trailer' },
]

/**
 * Purchase timeline options
 */
export const PURCHASE_TIMELINE_OPTIONS = [
  { value: 'browsing', label: 'Just browsing / researching' },
  { value: 'within_week', label: 'Ready to buy within 1 week' },
  { value: 'within_month', label: 'Ready to buy within 1 month' },
  { value: 'within_3_months', label: 'Ready to buy within 3 months' },
  { value: 'not_sure', label: 'Not sure yet' },
]

/**
 * Financing preference options
 */
export const FINANCING_PREFERENCE_OPTIONS = [
  { value: 'cash', label: 'Cash purchase' },
  { value: 'finance', label: 'Finance (installment sale)' },
  { value: 'lease', label: 'Lease / rental' },
  { value: 'undecided', label: 'Not sure yet' },
]

/**
 * Vehicle condition options (for trade-in)
 */
export const VEHICLE_CONDITION_OPTIONS = [
  { value: 'excellent', label: 'Excellent' },
  { value: 'good', label: 'Good' },
  { value: 'fair', label: 'Fair' },
  { value: 'poor', label: 'Poor' },
]

/**
 * Marketing source options - how did you hear about us?
 */
export const MARKETING_SOURCE_OPTIONS: { value: MarketingSource; label: string }[] = [
  { value: 'GOOGLE', label: 'Google Search' },
  { value: 'FACEBOOK', label: 'Facebook' },
  { value: 'INSTAGRAM', label: 'Instagram' },
  { value: 'TIKTOK', label: 'TikTok' },
  { value: 'AUTOTRADER', label: 'AutoTrader' },
  { value: 'CARS_COZA', label: 'Cars.co.za' },
  { value: 'REFERRAL', label: 'Friend / Family Referral' },
  { value: 'WALK_IN', label: 'Drove Past / Walk-in' },
  { value: 'REPEAT_CUSTOMER', label: 'Previous Customer' },
  { value: 'RADIO', label: 'Radio Ad' },
  { value: 'TV', label: 'TV Ad' },
  { value: 'PRINT', label: 'Newspaper / Magazine' },
  { value: 'BILLBOARD', label: 'Billboard / Outdoor' },
  { value: 'EMAIL', label: 'Email Campaign' },
  { value: 'SMS', label: 'SMS Campaign' },
  { value: 'OTHER', label: 'Other' },
]

/**
 * Get marketing source label from value
 */
export function getMarketingSourceLabel(source: MarketingSource | null | undefined): string {
  if (!source) return ''
  const option = MARKETING_SOURCE_OPTIONS.find((opt) => opt.value === source)
  return option?.label || source
}
