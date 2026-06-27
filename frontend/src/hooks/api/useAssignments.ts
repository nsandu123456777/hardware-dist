import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type {
  Assignment,
  AvailabilityResult,
  CalendarFilters,
  CalendarResult,
  CalendarSummary,
  CreateAssignmentInput,
  UpdateAssignmentInput,
} from '@/types/assignment'

export const assignmentKeys = {
  all: ['assignments'] as const,
  byDeal: (dealId: string) => [...assignmentKeys.all, 'deal', dealId] as const,
  staffing: (dealId: string) => [...assignmentKeys.all, 'staffing', dealId] as const,
  detail: (id: string) => [...assignmentKeys.all, 'detail', id] as const,
  availability: (contractorId: string, from: string, to: string, exclude?: string) =>
    [...assignmentKeys.all, 'availability', contractorId, from, to, exclude ?? null] as const,
  calendar: (from: string, to: string, filters?: CalendarFilters) =>
    [...assignmentKeys.all, 'calendar', from, to, filters ?? null] as const,
  calendarSummary: (from: string, to: string, filters?: CalendarFilters) =>
    [...assignmentKeys.all, 'calendar-summary', from, to, filters ?? null] as const,
}

// Result envelopes from the backend.
interface DealAssignmentsEnvelope {
  success: boolean
  data: { assignments: Assignment[] }
}
interface AssignmentCreateUpdateEnvelope {
  success: boolean
  data: { assignment: Assignment; conflicts: Assignment[] }
}
interface AvailabilityEnvelope {
  success: boolean
  data: AvailabilityResult
}
interface CalendarEnvelope {
  success: boolean
  data: CalendarResult
}

export function useDealAssignments(dealId: string, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: assignmentKeys.byDeal(dealId),
    queryFn: async () => {
      const response = await api.get<DealAssignmentsEnvelope>(`/security/deals/${dealId}/assignments`)
      return response.data.data.assignments
    },
    enabled: options.enabled ?? !!dealId,
  })
}

export interface StaffingByRole {
  required: number
  filled: number
}
export interface StaffingStatus {
  dealId: string
  stageName: string | null
  required: number
  filled: number
  isFullyStaffed: boolean
  byRole: Record<string, StaffingByRole>
  staffedStageId: string | null
  canAdvanceToStaffed: boolean
}

/** Per-role staffing progress for a job (e.g. "2 of 6 armed guards"). */
export function useStaffingStatus(dealId: string, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: assignmentKeys.staffing(dealId),
    queryFn: async () => {
      const res = await api.get<{ success: boolean; data: StaffingStatus }>(
        `/security/deals/${dealId}/assignments/staffing`
      )
      return res.data.data
    },
    enabled: options.enabled ?? !!dealId,
  })
}

/** Manually advance a fully-staffed Confirmed job to the Staffed stage. */
export function useMoveDealToStaffed(dealId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (staffedStageId: string) => {
      const res = await api.patch(`/deals/${dealId}/stage`, { stageId: staffedStageId })
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: assignmentKeys.staffing(dealId) })
      queryClient.invalidateQueries({ queryKey: ['deals'] })
    },
  })
}

export function useCreateAssignment(dealId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (data: CreateAssignmentInput) => {
      const response = await api.post<AssignmentCreateUpdateEnvelope>(
        `/security/deals/${dealId}/assignments`,
        data
      )
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: assignmentKeys.byDeal(dealId) })
      queryClient.invalidateQueries({ queryKey: [...assignmentKeys.all, 'calendar'] })
      queryClient.invalidateQueries({ queryKey: assignmentKeys.staffing(dealId) })
      queryClient.invalidateQueries({ queryKey: ['deals'] })
    },
  })
}

export function useUpdateAssignment(dealId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateAssignmentInput }) => {
      const response = await api.patch<AssignmentCreateUpdateEnvelope>(
        `/security/assignments/${id}`,
        data
      )
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: assignmentKeys.byDeal(dealId) })
      queryClient.invalidateQueries({ queryKey: [...assignmentKeys.all, 'calendar'] })
      queryClient.invalidateQueries({ queryKey: assignmentKeys.staffing(dealId) })
      queryClient.invalidateQueries({ queryKey: ['deals'] })
    },
  })
}

export function useDeleteAssignment(dealId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/security/assignments/${id}`)
      return id
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: assignmentKeys.byDeal(dealId) })
      queryClient.invalidateQueries({ queryKey: [...assignmentKeys.all, 'calendar'] })
      queryClient.invalidateQueries({ queryKey: assignmentKeys.staffing(dealId) })
      queryClient.invalidateQueries({ queryKey: ['deals'] })
    },
  })
}

interface UseAvailabilityArgs {
  contractorId: string | null
  from: string | null
  to: string | null
  excludeAssignmentId?: string
  enabled?: boolean
}

export function useContractorAvailability({
  contractorId,
  from,
  to,
  excludeAssignmentId,
  enabled = true,
}: UseAvailabilityArgs) {
  return useQuery({
    queryKey: assignmentKeys.availability(contractorId ?? '', from ?? '', to ?? '', excludeAssignmentId),
    queryFn: async () => {
      const response = await api.get<AvailabilityEnvelope>(
        `/security/contractors/${contractorId}/availability`,
        { params: { from, to, excludeAssignmentId } }
      )
      return response.data.data
    },
    enabled: enabled && !!contractorId && !!from && !!to,
  })
}

interface CalendarSummaryEnvelope {
  success: boolean
  data: CalendarSummary
}

export function useCalendar(
  from: string,
  to: string,
  filters: CalendarFilters = {},
  options: { enabled?: boolean } = {}
) {
  return useQuery({
    queryKey: assignmentKeys.calendar(from, to, filters),
    queryFn: async () => {
      const response = await api.get<CalendarEnvelope>('/security/assignments/calendar', {
        params: { from, to, ...filters },
      })
      return response.data.data
    },
    enabled: options.enabled ?? (!!from && !!to),
  })
}

export function useCalendarSummary(
  from: string,
  to: string,
  filters: CalendarFilters = {},
  options: { enabled?: boolean } = {}
) {
  return useQuery({
    queryKey: assignmentKeys.calendarSummary(from, to, filters),
    queryFn: async () => {
      const response = await api.get<CalendarSummaryEnvelope>('/security/assignments/calendar/summary', {
        params: { from, to, ...filters },
      })
      return response.data.data
    },
    enabled: options.enabled ?? (!!from && !!to),
  })
}
