import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type { ApiResponse } from '@/types/api'

// Types
export type SequenceStatus = 'draft' | 'active' | 'paused'
export type StepType = 'email' | 'wait'
export type EnrollmentStatus = 'active' | 'completed' | 'replied' | 'cancelled'

export interface SequenceStep {
  id: string
  sequenceId: string
  type: StepType
  order: number
  subject: string | null
  content: string | null
  waitDays: number | null
  waitHours: number | null
  workingHoursOnly: boolean
  createdAt: string
}

// Sequence settings for timezone and send window configuration
export interface SequenceSettings {
  description?: string
  timezone?: string
  sendWindowStart?: number
  sendWindowEnd?: number
}

export interface Sequence {
  id: string
  tenantId: string
  name: string
  status: SequenceStatus
  settings: SequenceSettings
  createdBy: string
  createdAt: string
  updatedAt: string
  steps: SequenceStep[]
  _count?: {
    enrollments: number
  }
}

export interface Contact {
  id: string
  firstName: string
  lastName: string
  email: string | null
  company?: {
    id: string
    name: string
  } | null
}

export interface SequenceEnrollment {
  id: string
  sequenceId: string
  contactId: string
  status: EnrollmentStatus
  currentStep: number
  enrolledAt: string
  nextStepAt: string | null
  contact: Contact
}

export interface CreateSequenceData {
  name: string
  settings?: SequenceSettings
}

export interface UpdateSequenceData {
  name?: string
  status?: SequenceStatus
  settings?: SequenceSettings
}

export interface CreateStepData {
  type: StepType
  order?: number
  subject?: string | null
  content?: string | null
  waitDays?: number | null
  waitHours?: number | null
  workingHoursOnly?: boolean
}

export interface UpdateStepData {
  type?: StepType
  order?: number
  subject?: string | null
  content?: string | null
  waitDays?: number | null
  waitHours?: number | null
  workingHoursOnly?: boolean
}

export interface EnrollContactsData {
  contactIds: string[]
}

export interface SequenceListParams {
  page?: number
  limit?: number
  status?: SequenceStatus
  search?: string
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

export interface EnrollmentListParams {
  page?: number
  limit?: number
  status?: EnrollmentStatus
}

// Stats interface
export interface SequenceStats {
  // Enrollment stats
  enrolled: number
  active: number
  completed: number
  cancelled: number
  // Email tracking stats
  sent: number
  delivered: number
  opened: number
  clicked: number
  replied: number
  bounced: number
  failed: number
  // Calculated rates (percentages)
  openRate: number
  clickRate: number
  replyRate: number
  bounceRate: number
  // Status breakdown from SequenceEmail table
  statusBreakdown: Record<string, number>
}

// Query keys
export const sequenceKeys = {
  all: ['sequences'] as const,
  lists: () => [...sequenceKeys.all, 'list'] as const,
  list: (params?: SequenceListParams) => [...sequenceKeys.lists(), params] as const,
  details: () => [...sequenceKeys.all, 'detail'] as const,
  detail: (id: string) => [...sequenceKeys.details(), id] as const,
  stats: (id: string) => [...sequenceKeys.detail(id), 'stats'] as const,
  enrollments: (id: string) => [...sequenceKeys.detail(id), 'enrollments'] as const,
  enrollmentsList: (id: string, params?: EnrollmentListParams) => [...sequenceKeys.enrollments(id), params] as const,
}

// ============================================
// Sequence Hooks
// ============================================

interface SequencesListResponse {
  success: boolean
  data: Sequence[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

async function fetchSequences(params?: SequenceListParams) {
  const response = await api.get<SequencesListResponse>('/sequences', { params })
  return {
    sequences: response.data.data,
    pagination: response.data.meta,
  }
}

export function useSequences(params?: SequenceListParams) {
  return useQuery({
    queryKey: sequenceKeys.list(params),
    queryFn: () => fetchSequences(params),
  })
}

export async function prefetchSequences(queryClient: QueryClient, params?: SequenceListParams): Promise<void> {
  await queryClient.prefetchQuery({
    queryKey: sequenceKeys.list(params),
    queryFn: () => fetchSequences(params),
  })
}

export function useSequence(id: string) {
  return useQuery({
    queryKey: sequenceKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<ApiResponse<{ sequence: Sequence }>>(`/sequences/${id}`)
      return response.data.data.sequence
    },
    enabled: !!id,
  })
}

export function useCreateSequence() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateSequenceData) => {
      const response = await api.post<ApiResponse<{ sequence: Sequence }>>('/sequences', data)
      return response.data.data.sequence
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: sequenceKeys.lists() })
    },
  })
}

export function useUpdateSequence() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateSequenceData }) => {
      const response = await api.patch<ApiResponse<{ sequence: Sequence }>>(`/sequences/${id}`, data)
      return response.data.data.sequence
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: sequenceKeys.lists() })
      queryClient.invalidateQueries({ queryKey: sequenceKeys.detail(id) })
    },
  })
}

export function useDeleteSequence() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/sequences/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: sequenceKeys.lists() })
    },
  })
}

// ============================================
// Step Hooks
// ============================================

export function useAddStep() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ sequenceId, data }: { sequenceId: string; data: CreateStepData }) => {
      const response = await api.post<ApiResponse<{ step: SequenceStep }>>(`/sequences/${sequenceId}/steps`, data)
      return response.data.data.step
    },
    onSuccess: (_, { sequenceId }) => {
      queryClient.invalidateQueries({ queryKey: sequenceKeys.detail(sequenceId) })
      queryClient.invalidateQueries({ queryKey: sequenceKeys.lists() })
    },
  })
}

export function useUpdateStep() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ sequenceId, stepId, data }: { sequenceId: string; stepId: string; data: UpdateStepData }) => {
      const response = await api.patch<ApiResponse<{ step: SequenceStep }>>(
        `/sequences/${sequenceId}/steps/${stepId}`,
        data
      )
      return response.data.data.step
    },
    onSuccess: (_, { sequenceId }) => {
      queryClient.invalidateQueries({ queryKey: sequenceKeys.detail(sequenceId) })
      queryClient.invalidateQueries({ queryKey: sequenceKeys.lists() })
    },
  })
}

export function useDeleteStep() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ sequenceId, stepId }: { sequenceId: string; stepId: string }) => {
      await api.delete(`/sequences/${sequenceId}/steps/${stepId}`)
    },
    onSuccess: (_, { sequenceId }) => {
      queryClient.invalidateQueries({ queryKey: sequenceKeys.detail(sequenceId) })
      queryClient.invalidateQueries({ queryKey: sequenceKeys.lists() })
    },
  })
}

export function useReorderSteps() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      sequenceId,
      reorderedSteps,
    }: {
      sequenceId: string
      reorderedSteps: Array<{ stepId: string; order: number }>
    }) => {
      // Update each step's order sequentially
      for (const { stepId, order } of reorderedSteps) {
        await api.patch<ApiResponse<{ step: SequenceStep }>>(`/sequences/${sequenceId}/steps/${stepId}`, { order })
      }
    },

    // Optimistic update - runs BEFORE API calls for instant UI feedback
    onMutate: async ({ sequenceId, reorderedSteps }) => {
      // Cancel any outgoing refetches to prevent overwriting optimistic update
      await queryClient.cancelQueries({ queryKey: sequenceKeys.detail(sequenceId) })

      // Snapshot previous sequence state for rollback on error
      const previousSequence = queryClient.getQueryData<Sequence>(sequenceKeys.detail(sequenceId))

      // Optimistically update the sequence cache with reordered steps
      queryClient.setQueryData<Sequence>(sequenceKeys.detail(sequenceId), (old) => {
        if (!old) return old

        // Create a map of stepId -> new order
        const orderMap = new Map(reorderedSteps.map(({ stepId, order }) => [stepId, order]))

        // Update step orders and sort by new order
        const updatedSteps = old.steps
          .map((step) => ({
            ...step,
            order: orderMap.get(step.id) ?? step.order,
          }))
          .sort((a, b) => a.order - b.order)

        return {
          ...old,
          steps: updatedSteps,
        }
      })

      // Return context for rollback
      return { previousSequence, sequenceId }
    },

    // Rollback on error
    onError: (_err, _variables, context) => {
      if (context?.previousSequence && context?.sequenceId) {
        queryClient.setQueryData(sequenceKeys.detail(context.sequenceId), context.previousSequence)
      }
    },

    // Background refetch for data consistency after mutation settles
    onSettled: (_data, _error, { sequenceId }) => {
      queryClient.invalidateQueries({ queryKey: sequenceKeys.detail(sequenceId) })
      queryClient.invalidateQueries({ queryKey: sequenceKeys.lists() })
    },
  })
}

// ============================================
// Enrollment Hooks
// ============================================

interface EnrollmentsListResponse {
  success: boolean
  data: SequenceEnrollment[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

export function useSequenceEnrollments(sequenceId: string, params?: EnrollmentListParams) {
  return useQuery({
    queryKey: sequenceKeys.enrollmentsList(sequenceId, params),
    queryFn: async () => {
      const response = await api.get<EnrollmentsListResponse>(`/sequences/${sequenceId}/enrollments`, { params })
      return {
        enrollments: response.data.data,
        pagination: response.data.meta,
      }
    },
    enabled: !!sequenceId,
  })
}

export function useEnrollContacts() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ sequenceId, data }: { sequenceId: string; data: EnrollContactsData }) => {
      const response = await api.post<ApiResponse<{ enrollments: SequenceEnrollment[]; enrolled: number }>>(
        `/sequences/${sequenceId}/enroll`,
        data
      )
      return response.data.data
    },
    onSuccess: (_, { sequenceId }) => {
      queryClient.invalidateQueries({ queryKey: sequenceKeys.enrollments(sequenceId) })
      queryClient.invalidateQueries({ queryKey: sequenceKeys.detail(sequenceId) })
      queryClient.invalidateQueries({ queryKey: sequenceKeys.lists() })
    },
  })
}

export function useCancelEnrollment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ sequenceId, enrollmentId }: { sequenceId: string; enrollmentId: string }) => {
      const response = await api.post<ApiResponse<{ enrollment: SequenceEnrollment }>>(
        `/sequences/${sequenceId}/enrollments/${enrollmentId}/cancel`
      )
      return response.data.data.enrollment
    },
    onSuccess: (_, { sequenceId }) => {
      queryClient.invalidateQueries({ queryKey: sequenceKeys.enrollments(sequenceId) })
      queryClient.invalidateQueries({ queryKey: sequenceKeys.detail(sequenceId) })
      queryClient.invalidateQueries({ queryKey: sequenceKeys.stats(sequenceId) })
    },
  })
}

// ============================================
// Stats Hooks
// ============================================

export function useSequenceStats(sequenceId: string) {
  return useQuery({
    queryKey: sequenceKeys.stats(sequenceId),
    queryFn: async (): Promise<SequenceStats> => {
      const response = await api.get<ApiResponse<SequenceStats>>(`/sequences/${sequenceId}/stats`)
      return response.data.data
    },
    enabled: !!sequenceId,
  })
}
