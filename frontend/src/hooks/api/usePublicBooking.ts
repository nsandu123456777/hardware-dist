/**
 * Public Booking API Hooks
 *
 * These hooks are used on the public booking page and do NOT require authentication.
 * They use a separate axios instance without auth headers to prevent
 * any potential data leakage or auth conflicts.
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

export interface PublicTenant {
  name: string
  slug: string
  branding: Record<string, unknown> | null
}

export interface DurationOption {
  duration: number
  label: string
}

export interface PublicMeetingType {
  id: string
  name: string
  slug: string
  description: string | null
  duration: number
  color: string
  locationType: 'video' | 'phone' | 'in_person'
  locationDetails: string | null
  // Custom duration fields
  allowCustomDuration: boolean
  durationOptions: DurationOption[] | null
  // Attendee fields
  minAttendees: number
  maxAttendees: number
  // Booking mode
  bookingMode: 'meeting' | 'appointment'
  // Whether a product is linked for pricing
  hasProduct: boolean
  // Booking constraints
  maxAdvance: number // Maximum days in advance that can be booked
}

// Background theme type for booking pages
export type BookingBackgroundTheme = 'light' | 'dark' | 'grey' | 'slate' | 'warm' | 'blue'

export interface PublicHost {
  name: string
  brandColor: string // User's accent color for buttons, links, highlights
  backgroundTheme: BookingBackgroundTheme // User's background theme for booking page
}

export interface PublicMeetingTypeResponse {
  tenant: PublicTenant
  meetingType: PublicMeetingType
  host: PublicHost | null
}

export interface TimeSlot {
  startTime: string // ISO datetime
  endTime: string // ISO datetime
}

export interface AvailableSlotsResponse {
  slots: TimeSlot[]
  meetingType: PublicMeetingType
}

export interface AttendeeDetail {
  name: string
  email: string
  phone?: string | null
}

export interface CreatePublicBookingInput {
  guestName: string
  guestEmail: string
  guestPhone?: string
  guestNotes?: string
  startTime: string // ISO datetime
  timezone: string
  // Paid appointment fields
  actualDuration?: number | null // Custom duration if allowed
  numberOfAttendees?: number // Number of attendees (default: 1)
  attendeeDetails?: AttendeeDetail[] | null // Details for each attendee
  productVariableValues?: Record<string, unknown> | null // Product pricing variables
}

export interface BookingConfirmation {
  id: string
  status: string
  startTime: string
  endTime: string
  timezone: string
  guestName: string
  guestEmail: string
  guestPhone: string | null
  guestNotes: string | null
  meetingType: {
    id: string
    name: string
    duration: number
    color: string
  }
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

export const publicBookingKeys = {
  all: ['public-booking'] as const,
  tenantPage: (tenantSlug: string) => [...publicBookingKeys.all, 'tenant-page', tenantSlug] as const,
  meetingType: (tenantSlug: string, meetingSlug: string) =>
    [...publicBookingKeys.all, 'meeting-type', tenantSlug, meetingSlug] as const,
  slots: (tenantSlug: string, meetingSlug: string, date: string, duration?: number) =>
    [...publicBookingKeys.all, 'slots', tenantSlug, meetingSlug, date, duration?.toString() || 'default'] as const,
  pricePreview: (tenantSlug: string, meetingSlug: string, duration: number, attendees: number) =>
    [
      ...publicBookingKeys.all,
      'price-preview',
      tenantSlug,
      meetingSlug,
      duration.toString(),
      attendees.toString(),
    ] as const,
}

// =============================================================================
// Tenant Booking Page Types
// =============================================================================

export interface PublicMeetingTypeListItem {
  id: string
  name: string
  slug: string
  description: string | null
  duration: number
  color: string
  locationType: 'video' | 'phone' | 'in_person'
  hostName: string
  hostBrandColor: string // Host's accent color for styling
  hostBackgroundTheme: BookingBackgroundTheme // Host's background theme
}

export interface TenantBookingPageResponse {
  tenant: PublicTenant
  meetingTypes: PublicMeetingTypeListItem[]
}

// =============================================================================
// Hooks
// =============================================================================

/**
 * Fetch tenant booking page with all active meeting types.
 * Used when guest visits /book/:tenantSlug without a specific meeting type.
 */
export function usePublicTenantBookingPage(tenantSlug: string) {
  return useQuery({
    queryKey: publicBookingKeys.tenantPage(tenantSlug),
    queryFn: async (): Promise<TenantBookingPageResponse> => {
      const response = await publicApi.get<ApiResponse<TenantBookingPageResponse>>(`/scheduler/public/${tenantSlug}`)
      return response.data.data
    },
    enabled: !!tenantSlug,
    retry: 1,
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  })
}

/**
 * Fetch public meeting type details for the booking page header.
 * Returns tenant info, meeting type details, and host name.
 */
export function usePublicMeetingType(tenantSlug: string, meetingSlug: string) {
  return useQuery({
    queryKey: publicBookingKeys.meetingType(tenantSlug, meetingSlug),
    queryFn: async (): Promise<PublicMeetingTypeResponse> => {
      const response = await publicApi.get<ApiResponse<PublicMeetingTypeResponse>>(
        `/scheduler/public/${tenantSlug}/${meetingSlug}`
      )
      return response.data.data
    },
    enabled: !!tenantSlug && !!meetingSlug,
    retry: 1, // Don't retry too many times on public pages
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  })
}

/**
 * Fetch available time slots for a specific date.
 * Returns array of available slots and meeting type info.
 * @param duration - Optional custom duration for slot generation (must be one of allowed durations)
 */
export function usePublicAvailableSlots(
  tenantSlug: string,
  meetingSlug: string,
  date: string | null, // YYYY-MM-DD format
  timezone?: string,
  duration?: number // Custom duration for slot generation
) {
  return useQuery({
    queryKey: publicBookingKeys.slots(tenantSlug, meetingSlug, date || '', duration),
    queryFn: async (): Promise<AvailableSlotsResponse> => {
      const params: Record<string, string | number> = { date: date! }
      if (timezone) {
        params.timezone = timezone
      }
      if (duration) {
        params.duration = duration
      }
      const response = await publicApi.get<ApiResponse<AvailableSlotsResponse>>(
        `/scheduler/public/${tenantSlug}/${meetingSlug}/slots`,
        { params }
      )
      return response.data.data
    },
    enabled: !!tenantSlug && !!meetingSlug && !!date,
    retry: 1,
    staleTime: 1 * 60 * 1000, // Cache for 1 minute (slots change more frequently)
  })
}

/**
 * Create a booking via the public API.
 * Returns booking confirmation details.
 */
export function useCreatePublicBooking(tenantSlug: string, meetingSlug: string) {
  return useMutation({
    mutationFn: async (data: CreatePublicBookingInput): Promise<BookingConfirmation> => {
      const response = await publicApi.post<ApiResponse<{ booking: BookingConfirmation }>>(
        `/scheduler/public/${tenantSlug}/${meetingSlug}/book`,
        data
      )
      return response.data.data.booking
    },
  })
}

// =============================================================================
// Price Preview Types and Hook
// =============================================================================

export interface PricePreviewInput {
  duration?: number
  numberOfAttendees: number
  productVariableValues?: Record<string, unknown>
}

export interface PricePreviewResponse {
  calculatedPrice: number
  depositAmount: number | null
  currency: string
  breakdown: Record<string, unknown>
  productName: string | null
}

/**
 * Get price preview for a public booking.
 * Only relevant for appointment-mode meeting types with linked products.
 */
export function usePublicBookingPricePreview(
  tenantSlug: string,
  meetingSlug: string,
  input: PricePreviewInput,
  enabled: boolean = true
) {
  return useQuery({
    queryKey: publicBookingKeys.pricePreview(tenantSlug, meetingSlug, input.duration || 0, input.numberOfAttendees),
    queryFn: async (): Promise<PricePreviewResponse> => {
      const response = await publicApi.post<ApiResponse<PricePreviewResponse>>(
        `/scheduler/public/${tenantSlug}/${meetingSlug}/calculate`,
        input
      )
      return response.data.data
    },
    enabled: enabled && !!tenantSlug && !!meetingSlug,
    staleTime: 30 * 1000, // Cache for 30 seconds
    retry: 1,
  })
}

// =============================================================================
// Guest Self-Service Cancel/Reschedule Types
// =============================================================================

export interface BookingDetails {
  id: string
  startTime: string
  endTime: string
  timezone: string
  guestName: string
  guestEmail: string
  status: string
  meetingType: {
    name: string
    duration: number
    locationType: 'video' | 'phone' | 'in_person'
    locationDetails: string | null
    slug?: string
    id?: string
  }
}

export interface CancelBookingResponse {
  booking: BookingDetails
  tenant: PublicTenant | null
  host: PublicHost | null
}

export interface RescheduleBookingResponse {
  booking: BookingDetails
  tenant: PublicTenant | null
  host: {
    id: string
    name: string
    brandColor: string
    backgroundTheme: BookingBackgroundTheme
  } | null
}

export interface RescheduleAvailableSlotsResponse {
  slots: TimeSlot[]
  meetingType: {
    id: string
    name: string
    slug: string
    duration: number
    locationType: string
    locationDetails: string | null
    bufferBefore: number
    bufferAfter: number
    minNotice: number
  }
}

// =============================================================================
// Guest Self-Service Query Keys
// =============================================================================

export const guestSelfServiceKeys = {
  all: ['guest-self-service'] as const,
  cancelBooking: (token: string) => [...guestSelfServiceKeys.all, 'cancel', token] as const,
  rescheduleBooking: (token: string) => [...guestSelfServiceKeys.all, 'reschedule', token] as const,
  rescheduleSlots: (token: string, date: string) =>
    [...guestSelfServiceKeys.all, 'reschedule-slots', token, date] as const,
}

// =============================================================================
// Guest Self-Service Cancel Hooks
// =============================================================================

/**
 * Fetch booking details by cancel token.
 * Used on the public cancel booking page.
 */
export function useBookingByCancelToken(token: string) {
  return useQuery({
    queryKey: guestSelfServiceKeys.cancelBooking(token),
    queryFn: async (): Promise<CancelBookingResponse> => {
      const response = await publicApi.get<ApiResponse<CancelBookingResponse>>(`/scheduler/public/cancel/${token}`)
      return response.data.data
    },
    enabled: !!token,
    retry: 1,
    staleTime: 5 * 60 * 1000,
  })
}

/**
 * Cancel a booking using the cancel token.
 */
export function useCancelBookingByToken(token: string) {
  return useMutation({
    mutationFn: async (reason?: string): Promise<{ booking: BookingDetails; message: string }> => {
      const response = await publicApi.post<ApiResponse<{ booking: BookingDetails; message: string }>>(
        `/scheduler/public/cancel/${token}`,
        { reason }
      )
      return response.data.data
    },
  })
}

// =============================================================================
// Guest Self-Service Reschedule Hooks
// =============================================================================

/**
 * Fetch booking details by reschedule token.
 * Used on the public reschedule booking page.
 */
export function useBookingByRescheduleToken(token: string) {
  return useQuery({
    queryKey: guestSelfServiceKeys.rescheduleBooking(token),
    queryFn: async (): Promise<RescheduleBookingResponse> => {
      const response = await publicApi.get<ApiResponse<RescheduleBookingResponse>>(
        `/scheduler/public/reschedule/${token}`
      )
      return response.data.data
    },
    enabled: !!token,
    retry: 1,
    staleTime: 5 * 60 * 1000,
  })
}

/**
 * Fetch available slots for rescheduling.
 */
export function useRescheduleAvailableSlots(token: string, date: string | null, timezone?: string) {
  return useQuery({
    queryKey: guestSelfServiceKeys.rescheduleSlots(token, date || ''),
    queryFn: async (): Promise<RescheduleAvailableSlotsResponse> => {
      const params: Record<string, string> = { date: date! }
      if (timezone) {
        params.timezone = timezone
      }
      const response = await publicApi.get<ApiResponse<RescheduleAvailableSlotsResponse>>(
        `/scheduler/public/reschedule/${token}/slots`,
        { params }
      )
      return response.data.data
    },
    enabled: !!token && !!date,
    retry: 1,
    staleTime: 1 * 60 * 1000,
  })
}

/**
 * Reschedule a booking using the reschedule token.
 */
export function useRescheduleBookingByToken(token: string) {
  return useMutation({
    mutationFn: async (data: {
      startTime: string
      timezone?: string
    }): Promise<{ booking: BookingDetails; message: string }> => {
      const response = await publicApi.post<ApiResponse<{ booking: BookingDetails; message: string }>>(
        `/scheduler/public/reschedule/${token}`,
        data
      )
      return response.data.data
    },
  })
}
