/**
 * Test Drive Scheduler API Hooks
 *
 * Hooks for the scheduler-based test drive booking system (Phase 1 backend).
 * These complement the legacy useTestDrives.ts hooks by adding scheduler-specific
 * functionality: slot computation, rep assignment, qualification profiles, and booking links.
 *
 * @module hooks/api/useTestDriveScheduler
 * @see TEST-DRIVE-SCHEDULER-INTEGRATION.md - Section 4.2 (API Structure)
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import { testDriveKeys } from './useTestDrives'
import type { TestDrive } from '@/types/test-drive'

// ============================================================================
// Types - Scheduler-specific types for slot computation and rep assignment
// ============================================================================

/**
 * Available time slot from the scheduler service
 * Includes the number of available reps for capacity display
 */
export interface SchedulerSlot {
  start: string // ISO datetime string
  end: string // ISO datetime string
  availableReps: number // Count of reps available for this slot
}

/**
 * Rep assignment preview - shows which rep would be assigned
 * based on the branch's configured assignment strategy
 */
export interface RepAssignmentPreview {
  rep: {
    id: string
    firstName: string
    lastName: string
    email: string
  } | null // null if manual assignment or no reps available
  strategy: 'round_robin' | 'load_balanced' | 'weighted' | 'manual'
  workloadScore?: number // Present for weighted strategy
  reason?: string // Explanation of assignment decision
}

/**
 * Available sales rep with workload metrics
 * Used for manual rep selection and assignment preview
 */
export interface AvailableRep {
  id: string
  firstName: string
  lastName: string
  email: string
  activeTestDrives: number // Current SCHEDULED count
  completedTestDrives: number // Last 30 days count
  conversionRate: number // Completed with dealId / total (0-1)
  isOnline: boolean // Last login within 15 minutes
  lastAssignedAt: string | null // ISO datetime for round-robin ordering
  workloadScore: number // Calculated based on strategy
}

/**
 * Generated booking link response
 * For Flow B (rep link) and Flow D (inbox sent)
 */
export interface BookingLinkResponse {
  url: string // Full public booking URL
  token: string // Unique token for tracking
  expiresAt: string // ISO datetime - link expiration
  vehicle: {
    id: string
    stockNumber: string
    make: string
    model: string
    year: number
  }
  assignedRepId?: string // Rep who will be assigned to bookings
}

// ============================================================================
// Query Keys - Extends testDriveKeys for scheduler-specific queries
// ============================================================================

export const schedulerKeys = {
  // Inherit base keys from legacy hooks
  ...testDriveKeys,

  // Scheduler-specific keys
  schedulerSlots: (params: { branchId: string; vehicleId: string; date: string }) =>
    [...testDriveKeys.all, 'scheduler-slots', params] as const,
  schedulerSlotsRange: (params: { branchId: string; vehicleId: string; startDate: string; endDate: string }) =>
    [...testDriveKeys.all, 'scheduler-slots-range', params] as const,
  assignmentPreview: (branchId: string) => [...testDriveKeys.all, 'assignment-preview', branchId] as const,
  availableReps: (branchId: string) => [...testDriveKeys.all, 'available-reps', branchId] as const,
  contactTestDrives: (contactId: string) => [...testDriveKeys.all, 'contact', contactId] as const,
}

// ============================================================================
// Response Types - API response wrappers
// ============================================================================

interface SlotsResponse {
  success: boolean
  data: {
    slots: SchedulerSlot[]
    date: string
    duration: number
    branchId: string
    vehicleId: string
  }
}

interface SlotsRangeResponse {
  success: boolean
  data: {
    slotsByDate: Record<string, SchedulerSlot[]>
    startDate: string
    endDate: string
  }
}

interface AssignmentPreviewResponse {
  success: boolean
  data: RepAssignmentPreview
}

interface AvailableRepsResponse {
  success: boolean
  data: {
    reps: AvailableRep[]
    strategy: string
  }
}

interface BookingLinkResponseWrapper {
  success: boolean
  data: BookingLinkResponse
}

interface TestDrivesListResponse {
  success: boolean
  data: TestDrive[]
  meta: { total: number; page: number; limit: number; totalPages: number }
}

// ============================================================================
// Hooks - Scheduler Slot Queries
// ============================================================================

/**
 * Get available slots for a specific date using the scheduler service
 * Uses sophisticated slot computation: branch hours ∩ vehicle availability ∩ rep availability
 *
 * @param branchId - Branch ID for location-specific hours
 * @param vehicleId - Vehicle ID to check for existing bookings
 * @param date - Date to fetch slots for (YYYY-MM-DD format)
 * @param duration - Duration in minutes (default: 30)
 * @param options - Additional query options
 */
export function useSchedulerSlots(
  branchId: string | undefined,
  vehicleId: string | undefined,
  date: string | undefined,
  duration: number = 30,
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: schedulerKeys.schedulerSlots({
      branchId: branchId || '',
      vehicleId: vehicleId || '',
      date: date || '',
    }),
    queryFn: async () => {
      const response = await api.get<SlotsResponse>('/automotive/test-drives/scheduler/slots', {
        params: { branchId, vehicleId, date, duration },
      })
      return response.data.data
    },
    enabled: options?.enabled !== false && !!branchId && !!vehicleId && !!date,
    staleTime: 30000, // 30 seconds - slots can change frequently
    gcTime: 60000, // 1 minute cache
  })
}

/**
 * Get available slots for a date range (for calendar views)
 * Useful for showing availability across multiple days
 *
 * @param branchId - Branch ID
 * @param vehicleId - Vehicle ID
 * @param startDate - Start of range (YYYY-MM-DD)
 * @param endDate - End of range (YYYY-MM-DD)
 * @param duration - Duration in minutes
 */
export function useSchedulerSlotsRange(
  branchId: string | undefined,
  vehicleId: string | undefined,
  startDate: string | undefined,
  endDate: string | undefined,
  duration: number = 30
) {
  return useQuery({
    queryKey: schedulerKeys.schedulerSlotsRange({
      branchId: branchId || '',
      vehicleId: vehicleId || '',
      startDate: startDate || '',
      endDate: endDate || '',
    }),
    queryFn: async () => {
      const response = await api.get<SlotsRangeResponse>('/automotive/test-drives/scheduler/slots/range', {
        params: { branchId, vehicleId, startDate, endDate, duration },
      })
      return response.data.data
    },
    enabled: !!branchId && !!vehicleId && !!startDate && !!endDate,
    staleTime: 60000, // 1 minute for range queries
  })
}

// ============================================================================
// Hooks - Rep Assignment Queries
// ============================================================================

/**
 * Preview which rep would be assigned based on branch strategy
 * Useful for showing assignment before confirming booking
 *
 * @param branchId - Branch ID to check assignment strategy
 */
export function useAssignmentPreview(branchId: string | undefined) {
  return useQuery({
    queryKey: schedulerKeys.assignmentPreview(branchId || ''),
    queryFn: async () => {
      const response = await api.get<AssignmentPreviewResponse>(
        '/automotive/test-drives/scheduler/assignment-preview',
        { params: { branchId } }
      )
      return response.data.data
    },
    enabled: !!branchId,
    staleTime: 15000, // 15 seconds - assignment can change with new bookings
  })
}

/**
 * Get all available reps with their workload metrics
 * For manual rep selection or displaying rep list
 *
 * @param branchId - Branch ID to filter reps by
 */
export function useAvailableReps(branchId: string | undefined) {
  return useQuery({
    queryKey: schedulerKeys.availableReps(branchId || ''),
    queryFn: async () => {
      const response = await api.get<AvailableRepsResponse>('/automotive/test-drives/scheduler/available-reps', {
        params: { branchId },
      })
      return response.data.data
    },
    enabled: !!branchId,
    staleTime: 30000, // 30 seconds
  })
}

// ============================================================================
// Hooks - Booking Link Generation
// ============================================================================

/**
 * Generate a shareable booking link for a vehicle
 * Used for Flow B (rep link) and Flow D (inbox sent)
 */
export function useGenerateBookingLink() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: {
      vehicleId: string
      branchId: string
      assignToSender?: boolean // true for inbox-sent links (Flow D)
      expiresInDays?: number // default: 7
    }) => {
      const response = await api.post<BookingLinkResponseWrapper>(
        '/automotive/test-drives/scheduler/booking-link',
        data
      )
      return response.data.data
    },
    onSuccess: () => {
      // Invalidate any related queries if needed
      queryClient.invalidateQueries({ queryKey: testDriveKeys.lists() })
    },
  })
}

// ============================================================================
// Hooks - Contact Test Drives
// ============================================================================

/**
 * Get test drives for a specific contact
 * For displaying in the Contact Detail Test Drives tab
 *
 * @param contactId - Contact ID to fetch test drives for
 * @param options - Additional options (limit, etc.)
 */
export function useContactTestDrives(contactId: string | undefined, options?: { limit?: number; status?: string }) {
  return useQuery({
    queryKey: schedulerKeys.contactTestDrives(contactId || ''),
    queryFn: async () => {
      const response = await api.get<TestDrivesListResponse>('/automotive/test-drives', {
        params: {
          contactId,
          limit: options?.limit || 20,
          status: options?.status,
          sortBy: 'startTime',
          sortOrder: 'desc',
        },
      })
      return {
        data: response.data.data,
        pagination: response.data.meta,
      }
    },
    enabled: !!contactId,
    staleTime: 30000,
  })
}

// ============================================================================
// Hooks - Internal Scheduler Booking (Staff-Initiated)
// ============================================================================

/**
 * Create a test drive booking via the scheduler (internal/staff)
 * Uses the scheduler service for proper slot validation and rep assignment
 */
export function useCreateSchedulerBooking() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: {
      branchId: string
      vehicleId: string
      startTime: string
      duration?: number
      contactId?: string
      guestName: string
      guestEmail: string
      guestPhone?: string
      guestNotes?: string
      salesRepId?: string // Optional - if not provided, uses branch strategy
      dealId?: string
      internalNotes?: string
      // Legal fields (optional for staff-initiated)
      licenseNumber?: string
      licenseCode?: string
      licenseExpiry?: string
      isLearnerLicense?: boolean
      indemnityAccepted?: boolean
      // Survey responses (optional)
      surveyResponses?: {
        purchaseTimeline?: string
        financingPreference?: string
        hasTradeIn?: boolean
        tradeInDetails?: object
        howDidYouHear?: string
      }
    }) => {
      const response = await api.post<{ success: boolean; data: { testDrive: TestDrive } }>(
        '/automotive/test-drives/scheduler',
        data
      )
      return response.data.data.testDrive
    },
    onSuccess: (result) => {
      // Invalidate all related queries
      queryClient.invalidateQueries({ queryKey: testDriveKeys.lists() })
      queryClient.invalidateQueries({ queryKey: testDriveKeys.today() })
      queryClient.invalidateQueries({ queryKey: testDriveKeys.vehicle(result.vehicleId) })
      if (result.contactId) {
        queryClient.invalidateQueries({
          queryKey: schedulerKeys.contactTestDrives(result.contactId),
        })
      }
    },
  })
}
