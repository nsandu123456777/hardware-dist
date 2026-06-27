import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import { useAuthStore } from '@/store/auth'
import type { ApiResponse } from '@/types/api'

// Types
// Time window for a single availability block (e.g., 09:00-12:00)
export interface TimeWindow {
  start: string // HH:mm format
  end: string // HH:mm format
}

// Day of week keys (0 = Sunday, 6 = Saturday)
export type DayKey = '0' | '1' | '2' | '3' | '4' | '5' | '6'

// Weekly schedule with multiple time windows per day
export type WeeklySchedule = Record<DayKey, TimeWindow[]>

// ============================================
// Paid Appointments Types
// ============================================

export type BookingMode = 'meeting' | 'appointment'
export type DepositType = 'none' | 'fixed' | 'percentage'
export type PaymentStatus = 'not_required' | 'pending' | 'deposit_paid' | 'paid_in_full' | 'refunded' | 'failed'

export interface DurationOption {
  duration: number
  label: string
}

export interface AttendeeDetail {
  name: string
  email: string
  phone?: string | null
}

// Linked product info (subset returned by API)
export interface LinkedProduct {
  id: string
  name: string
  basePrice: number | string
  currency: string
}

export interface MeetingType {
  id: string
  tenantId: string
  userId: string
  name: string
  slug: string
  description: string | null
  duration: number
  color: string
  bufferBefore: number
  bufferAfter: number
  maxBookingsPerDay: number | null
  minNotice: number
  maxAdvance: number
  slotInterval: number // 15, 30, or 60 minutes
  locationType: 'video' | 'phone' | 'in_person'
  locationDetails: string | null
  availabilityOverride: WeeklySchedule | null // Per-meeting-type override
  isActive: boolean
  createdAt: string
  updatedAt: string
  _count?: {
    bookings: number
  }
  // ========================================
  // Paid Appointments Fields
  // ========================================
  bookingMode: BookingMode
  productId: string | null
  product?: LinkedProduct | null
  paymentRequired: boolean
  depositType: DepositType
  depositAmount: number | null
  allowPayLater: boolean
  minAttendees: number
  maxAttendees: number
  perAttendeeVariable: string | null
  allowCustomDuration: boolean
  durationOptions: DurationOption[] | null
}

// Background theme options for public booking pages
export type BackgroundTheme = 'light' | 'dark' | 'grey' | 'slate' | 'warm' | 'blue'

export interface UserAvailability {
  id: string | null
  tenantId: string
  userId: string
  timezone: string
  schedule: WeeklySchedule
  createdAt: string | null
  updatedAt: string | null
  // User-level scheduler defaults
  defaultBufferBefore: number
  defaultBufferAfter: number
  defaultMinNotice: number
  defaultMaxAdvance: number
  brandColor: string
  backgroundTheme: BackgroundTheme
}

// Input for updating user scheduler defaults
export interface UpdateUserSchedulerDefaultsData {
  defaultBufferBefore?: number
  defaultBufferAfter?: number
  defaultMinNotice?: number
  defaultMaxAdvance?: number
  brandColor?: string
  backgroundTheme?: BackgroundTheme
}

export interface Booking {
  id: string
  tenantId: string
  meetingTypeId: string
  hostUserId: string
  status: 'pending' | 'confirmed' | 'cancelled' | 'completed' | 'no_show'
  startTime: string
  endTime: string
  timezone: string
  guestName: string
  guestEmail: string
  guestPhone: string | null
  guestNotes: string | null
  meetingLink: string | null
  location: string | null
  cancelledAt: string | null
  cancelledBy: 'host' | 'guest' | null
  cancellationReason: string | null
  googleEventId: string | null
  createdAt: string
  updatedAt: string
  meetingType?: MeetingType
  contact?: {
    id: string
    firstName: string
    lastName: string
    email: string | null
    phone: string | null
  } | null
  contactId?: string | null
  company?: {
    id: string
    name: string
  } | null
  companyId?: string | null
  deal?: {
    id: string
    name: string
    value: number
  } | null
  dealId?: string | null
  // ========================================
  // Paid Appointments Fields
  // ========================================
  bookingMode: BookingMode
  calculatedPrice: number | string | null
  depositAmount: number | string | null
  paidAmount: number | string | null
  currency: string
  paymentStatus: PaymentStatus
  numberOfAttendees: number
  attendeeDetails: AttendeeDetail[] | null
  actualDuration: number | null
  productVariableValues: Record<string, unknown> | null
  quoteId: string | null
}

export interface CreateMeetingTypeData {
  name: string
  slug: string
  description?: string | null
  duration?: number
  color?: string
  bufferBefore?: number
  bufferAfter?: number
  maxBookingsPerDay?: number | null
  minNotice?: number
  maxAdvance?: number
  slotInterval?: number // 15, 30, or 60 minutes
  locationType?: 'video' | 'phone' | 'in_person'
  locationDetails?: string | null
  availabilityOverride?: WeeklySchedule | null
  isActive?: boolean
  // ========================================
  // Paid Appointments Fields
  // ========================================
  bookingMode?: BookingMode
  productId?: string | null
  paymentRequired?: boolean
  depositType?: DepositType
  depositAmount?: number | null
  allowPayLater?: boolean
  minAttendees?: number
  maxAttendees?: number
  perAttendeeVariable?: string | null
  allowCustomDuration?: boolean
  durationOptions?: DurationOption[] | null
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- Semantic Partial<T> alias for update operations
export interface UpdateMeetingTypeData extends Partial<CreateMeetingTypeData> {}

// Booking conflict info when availability change affects existing bookings
export interface BookingConflict {
  id: string
  startTime: string
  endTime: string
  guestName: string
  guestEmail: string
  meetingTypeName: string
}

// Conflict action type - what to do with bookings that conflict with new availability
export type ConflictAction = 'none' | 'cancel' | 'request_reschedule'

// New JSON-based availability format
export interface SetAvailabilityData {
  schedule: WeeklySchedule
  timezone: string
  force?: boolean // If true, update even if bookings conflict
  // What to do with conflicting bookings when force=true
  // 'none' = just update availability (legacy behavior)
  // 'cancel' = cancel all conflicting bookings and notify guests
  // 'request_reschedule' = send reschedule request emails to guests
  conflictAction?: ConflictAction
}

// Response when availability update has conflicts
export interface AvailabilityConflictResponse {
  success: false
  error: string
  conflicts: BookingConflict[]
}

export interface SetAvailabilityResult {
  availability: UserAvailability
  conflicts: BookingConflict[]
}

export interface CreateBookingData {
  meetingTypeId: string
  startTime: string
  guestName: string
  guestEmail: string
  guestPhone?: string | null
  guestNotes?: string | null
  timezone?: string
  // ========================================
  // Entity Linking Fields (optional)
  // ========================================
  contactId?: string | null
  companyId?: string | null
  dealId?: string | null
  // ========================================
  // Paid Appointments Fields
  // ========================================
  numberOfAttendees?: number
  attendeeDetails?: AttendeeDetail[] | null
  actualDuration?: number | null
  productVariableValues?: Record<string, unknown> | null
}

export interface UpdateBookingData {
  status?: 'pending' | 'confirmed' | 'cancelled' | 'completed' | 'no_show'
  startTime?: string
  guestNotes?: string | null
  meetingLink?: string | null
  location?: string | null
}

export interface CancelBookingData {
  cancellationReason?: string
  cancelledBy?: 'host' | 'guest'
}

export interface AvailableSlot {
  startTime: string
  endTime: string
}

// Query keys
export const schedulerKeys = {
  all: ['scheduler'] as const,
  meetingTypes: () => [...schedulerKeys.all, 'meeting-types'] as const,
  meetingTypesList: (params?: { isActive?: boolean }) => [...schedulerKeys.meetingTypes(), 'list', params] as const,
  meetingType: (id: string) => [...schedulerKeys.meetingTypes(), id] as const,
  availability: () => [...schedulerKeys.all, 'availability'] as const,
  bookings: () => [...schedulerKeys.all, 'bookings'] as const,
  bookingsList: (params?: { status?: string; meetingTypeId?: string }) =>
    [...schedulerKeys.bookings(), 'list', params] as const,
  bookingsCalendar: (startDate: string, endDate: string) =>
    [...schedulerKeys.bookings(), 'calendar', startDate, endDate] as const,
  booking: (id: string) => [...schedulerKeys.bookings(), id] as const,
  slots: (meetingTypeId: string, date: string) => [...schedulerKeys.all, 'slots', meetingTypeId, date] as const,
}

// ============================================
// Meeting Types Hooks
// ============================================

interface MeetingTypesListResponse {
  success: boolean
  data: {
    meetingTypes: MeetingType[]
    pagination: {
      page: number
      limit: number
      total: number
      totalPages: number
    }
  }
}

export function useMeetingTypes(params?: { isActive?: boolean }) {
  return useQuery({
    queryKey: schedulerKeys.meetingTypesList(params),
    queryFn: async () => {
      const response = await api.get<MeetingTypesListResponse>('/scheduler/meeting-types', { params })
      return {
        meetingTypes: response.data.data.meetingTypes,
        pagination: response.data.data.pagination,
      }
    },
  })
}

export function useMeetingType(id: string) {
  return useQuery({
    queryKey: schedulerKeys.meetingType(id),
    queryFn: async () => {
      const response = await api.get<ApiResponse<{ meetingType: MeetingType }>>(`/scheduler/meeting-types/${id}`)
      return response.data.data.meetingType
    },
    enabled: !!id,
  })
}

export function useCreateMeetingType() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateMeetingTypeData) => {
      const response = await api.post<ApiResponse<{ meetingType: MeetingType }>>('/scheduler/meeting-types', data)
      return response.data.data.meetingType
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: schedulerKeys.meetingTypes() })
    },
  })
}

export function useUpdateMeetingType() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateMeetingTypeData }) => {
      const response = await api.patch<ApiResponse<{ meetingType: MeetingType }>>(
        `/scheduler/meeting-types/${id}`,
        data
      )
      return response.data.data.meetingType
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: schedulerKeys.meetingTypes() })
      queryClient.invalidateQueries({ queryKey: schedulerKeys.meetingType(id) })
    },
  })
}

export function useDeleteMeetingType() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/scheduler/meeting-types/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: schedulerKeys.meetingTypes() })
    },
  })
}

// ============================================
// Availability Hooks
// ============================================

interface AvailabilityResponse {
  success: boolean
  data: {
    availability: UserAvailability
  }
}

interface SetAvailabilityResponse {
  success: boolean
  data: SetAvailabilityResult
}

export function useAvailability() {
  return useQuery({
    queryKey: schedulerKeys.availability(),
    queryFn: async () => {
      const response = await api.get<AvailabilityResponse>('/scheduler/availability')
      return response.data.data.availability
    },
  })
}

/**
 * Custom error class for availability conflicts.
 * Thrown when trying to update availability and existing bookings would conflict.
 */
export class AvailabilityConflictError extends Error {
  conflicts: BookingConflict[]

  constructor(message: string, conflicts: BookingConflict[]) {
    super(message)
    this.name = 'AvailabilityConflictError'
    this.conflicts = conflicts
  }
}

/**
 * Set user availability with booking conflict detection.
 *
 * If the new availability would conflict with existing bookings:
 * - With force=false (default): Throws AvailabilityConflictError with conflict details
 * - With force=true: Updates anyway and returns the conflicts for info
 *
 * Usage:
 * ```
 * const mutation = useSetAvailability()
 *
 * try {
 *   await mutation.mutateAsync({ schedule, timezone })
 * } catch (error) {
 *   if (error instanceof AvailabilityConflictError) {
 *     // Show conflicts to user, ask for confirmation
 *     const confirmed = await showConflictDialog(error.conflicts)
 *     if (confirmed) {
 *       await mutation.mutateAsync({ schedule, timezone, force: true })
 *     }
 *   }
 * }
 * ```
 */
export function useSetAvailability() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: SetAvailabilityData): Promise<SetAvailabilityResult> => {
      try {
        const response = await api.put<SetAvailabilityResponse>('/scheduler/availability', data)
        return response.data.data
      } catch (error: unknown) {
        // Check if this is a 409 Conflict response with booking conflicts
        if (
          error &&
          typeof error === 'object' &&
          'response' in error &&
          error.response &&
          typeof error.response === 'object' &&
          'status' in error.response &&
          error.response.status === 409 &&
          'data' in error.response &&
          error.response.data &&
          typeof error.response.data === 'object' &&
          'conflicts' in error.response.data
        ) {
          const responseData = error.response.data as { error: string; conflicts: BookingConflict[] }
          throw new AvailabilityConflictError(responseData.error, responseData.conflicts)
        }
        throw error
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: schedulerKeys.availability() })
    },
  })
}

/**
 * Update user-level scheduler defaults.
 *
 * These defaults are used when creating new meeting types:
 * - defaultBufferBefore/After: Minutes of buffer around meetings
 * - defaultMinNotice: Minimum minutes before a slot can be booked
 * - defaultMaxAdvance: Maximum days in advance slots can be booked
 * - brandColor: Hex color for public booking page branding
 */
export function useUpdateUserSchedulerDefaults() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: UpdateUserSchedulerDefaultsData): Promise<UserAvailability> => {
      const response = await api.patch<AvailabilityResponse>('/scheduler/availability/defaults', data)
      return response.data.data.availability
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: schedulerKeys.availability() })
    },
  })
}

// ============================================
// Bookings Hooks
// ============================================

interface BookingsListResponse {
  success: boolean
  data: {
    bookings: Booking[]
    pagination: {
      page: number
      limit: number
      total: number
      totalPages: number
    }
  }
}

export function useBookings(params?: {
  status?: string
  meetingTypeId?: string
  startDate?: string
  endDate?: string
}) {
  return useQuery({
    queryKey: schedulerKeys.bookingsList(params),
    queryFn: async () => {
      const response = await api.get<BookingsListResponse>('/scheduler/bookings', { params })
      return {
        bookings: response.data.data.bookings,
        pagination: response.data.data.pagination,
      }
    },
  })
}

export function useBooking(id: string) {
  return useQuery({
    queryKey: schedulerKeys.booking(id),
    queryFn: async () => {
      const response = await api.get<ApiResponse<{ booking: Booking }>>(`/scheduler/bookings/${id}`)
      return response.data.data.booking
    },
    enabled: !!id,
  })
}

export function useCreateBooking() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateBookingData) => {
      const response = await api.post<ApiResponse<{ booking: Booking }>>('/scheduler/bookings', data)
      return response.data.data.booking
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: schedulerKeys.bookings() })
    },
  })
}

export function useUpdateBooking() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateBookingData }) => {
      const response = await api.patch<ApiResponse<{ booking: Booking }>>(`/scheduler/bookings/${id}`, data)
      return response.data.data.booking
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: schedulerKeys.bookings() })
      queryClient.invalidateQueries({ queryKey: schedulerKeys.booking(id) })
    },
  })
}

export function useCancelBooking() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data?: CancelBookingData }) => {
      const response = await api.post<ApiResponse<{ booking: Booking }>>(`/scheduler/bookings/${id}/cancel`, data || {})
      return response.data.data.booking
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: schedulerKeys.bookings() })
      queryClient.invalidateQueries({ queryKey: schedulerKeys.booking(id) })
    },
  })
}

// ============================================
// Available Slots Hook
// ============================================

interface AvailableSlotsResponse {
  success: boolean
  data: {
    slots: AvailableSlot[]
    meetingType: MeetingType
  }
}

export function useAvailableSlots(meetingTypeId: string, date: string, timezone?: string) {
  return useQuery({
    queryKey: schedulerKeys.slots(meetingTypeId, date),
    queryFn: async () => {
      const response = await api.get<AvailableSlotsResponse>('/scheduler/available-slots', {
        params: { meetingTypeId, date, timezone },
      })
      return {
        slots: response.data.data.slots,
        meetingType: response.data.data.meetingType,
      }
    },
    enabled: !!meetingTypeId && !!date,
  })
}

// ============================================
// Calendar Bookings Hook
// ============================================

interface CalendarBookingsResponse {
  success: boolean
  data: {
    bookings: Booking[]
  }
}

/**
 * Fetch bookings for calendar view with contact details.
 * Optimized for calendar display - returns all bookings in date range.
 */
export function useCalendarBookings(startDate: string, endDate: string, status?: string) {
  return useQuery({
    queryKey: schedulerKeys.bookingsCalendar(startDate, endDate),
    queryFn: async () => {
      const response = await api.get<CalendarBookingsResponse>('/scheduler/bookings/calendar', {
        params: { startDate, endDate, status },
      })
      return response.data.data.bookings
    },
    enabled: !!startDate && !!endDate,
  })
}

// ============================================
// Paid Appointments - Payment Hooks
// ============================================

export interface RecordPaymentData {
  amount: number
  paymentStatus?: PaymentStatus
}

export interface CalculateBookingPriceData {
  numberOfAttendees?: number
  duration?: number
  productVariableValues?: Record<string, unknown>
}

export interface PaymentStatusResult {
  bookingId: string
  bookingMode: BookingMode
  totalPrice: number
  depositAmount: number
  paidAmount: number
  balanceRemaining: number
  paymentStatus: PaymentStatus
  currency: string
  meetingType: {
    name: string
    paymentRequired: boolean
    depositType: DepositType
    allowPayLater: boolean
  }
}

export interface BookingPricePreviewResult {
  calculatedPrice: number
  depositAmount: number | null
  currency: string
  breakdown: Record<string, unknown>
  productName: string | null
}

interface PaymentStatusResponse {
  success: boolean
  data: PaymentStatusResult
}

interface BookingPricePreviewResponse {
  success: boolean
  data: BookingPricePreviewResult
}

/**
 * Get payment status for a booking.
 */
export function useBookingPaymentStatus(bookingId: string) {
  return useQuery({
    queryKey: [...schedulerKeys.booking(bookingId), 'payment'],
    queryFn: async () => {
      const response = await api.get<PaymentStatusResponse>(`/scheduler/bookings/${bookingId}/payment`)
      return response.data.data
    },
    enabled: !!bookingId,
  })
}

/**
 * Record a payment for a booking.
 */
export function useRecordBookingPayment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ bookingId, data }: { bookingId: string; data: RecordPaymentData }) => {
      const response = await api.post<ApiResponse<{ booking: Booking }>>(
        `/scheduler/bookings/${bookingId}/payment`,
        data
      )
      return response.data.data.booking
    },
    onSuccess: (_, { bookingId }) => {
      queryClient.invalidateQueries({ queryKey: schedulerKeys.bookings() })
      queryClient.invalidateQueries({ queryKey: schedulerKeys.booking(bookingId) })
    },
  })
}

/**
 * Calculate price preview for a public booking (paid appointments).
 */
export function usePublicBookingPricePreview() {
  return useMutation({
    mutationFn: async ({
      tenantSlug,
      meetingSlug,
      data,
    }: {
      tenantSlug: string
      meetingSlug: string
      data: CalculateBookingPriceData
    }) => {
      const response = await api.post<BookingPricePreviewResponse>(
        `/scheduler/public/${tenantSlug}/${meetingSlug}/price`,
        data
      )
      return response.data.data
    },
  })
}

// ============================================
// Booking URL Utility Hook
// ============================================

/**
 * Hook to generate public booking URLs.
 * Uses the current tenant's slug from auth state.
 */
export function useBookingUrl() {
  const currentTenant = useAuthStore((state) => state.currentTenant)
  const tenantSlug = currentTenant?.slug
  const baseUrl = typeof window !== 'undefined' ? window.location.origin : ''

  return {
    /** Base URL for the tenant's booking page (e.g., /book/acme-corp) */
    tenantBookingUrl: tenantSlug ? `${baseUrl}/book/${tenantSlug}` : null,
    /** Generate full URL for a specific meeting type */
    getMeetingUrl: (meetingSlug: string) => (tenantSlug ? `${baseUrl}/book/${tenantSlug}/${meetingSlug}` : null),
    /** The tenant slug, or null if not available */
    tenantSlug,
    /** Whether the booking URL can be generated */
    isReady: !!tenantSlug,
  }
}
