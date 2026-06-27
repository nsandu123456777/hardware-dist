import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/services/api'
import type { Activity, ApiResponse, ActivityType, Priority, CompletionType, RecurrenceFrequency, RecurrenceUnit } from '@/types/api'

// Activity list params
export interface ActivityListParams {
  page?: number
  limit?: number
  type?: ActivityType
  contactId?: string
  companyId?: string
  dealId?: string
  conversationId?: string
  ownerId?: string
  assignedToId?: string
  completed?: 'true' | 'false'
  overdue?: 'true' | 'false'
  sortBy?: 'createdAt' | 'dueDate' | 'subject' | 'type'
  sortOrder?: 'asc' | 'desc'
}

// Create activity data
export interface CreateActivityData {
  type: ActivityType
  subject: string
  description?: string
  dueDate?: string
  priority?: Priority
  contactId?: string
  companyId?: string
  dealId?: string
  assignedToId?: string
  // Completion criteria fields
  completionType?: CompletionType
  requiredDocumentLabel?: string
  completionEmailTo?: string
  // Recurrence fields
  recurrenceFrequency?: RecurrenceFrequency
  recurrenceDayOfWeek?: number
  recurrenceDayOfMonth?: number
  recurrenceInterval?: number
  recurrenceUnit?: RecurrenceUnit
  recurrenceEndDate?: string
}

// Update activity data
export interface UpdateActivityData extends Partial<CreateActivityData> {
  completedAt?: string | null
}

// Query keys
export const activityKeys = {
  all: ['activities'] as const,
  lists: () => [...activityKeys.all, 'list'] as const,
  list: (params: ActivityListParams) => [...activityKeys.lists(), params] as const,
  details: () => [...activityKeys.all, 'detail'] as const,
  detail: (id: string) => [...activityKeys.details(), id] as const,
}

// API response structure
interface ActivitiesApiResponse {
  success: boolean
  data: Activity[]
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

// List activities
export function useActivities(params: ActivityListParams = {}) {
  return useQuery({
    queryKey: activityKeys.list(params),
    queryFn: async () => {
      const response = await api.get<ActivitiesApiResponse>('/activities', { params })
      return {
        data: response.data.data,
        pagination: {
          offset: (response.data.meta.page - 1) * response.data.meta.limit,
          limit: response.data.meta.limit,
          total: response.data.meta.total,
          hasMore: response.data.meta.hasNextPage,
        },
      }
    },
  })
}

// Get single activity
export function useActivity(id: string) {
  return useQuery({
    queryKey: activityKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<ApiResponse<Activity>>(`/activities/${id}`)
      return response.data.data
    },
    enabled: !!id,
  })
}

// Create activity
export function useCreateActivity() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateActivityData) => {
      const response = await api.post<ApiResponse<{ activity: Activity }>>('/activities', data)
      return response.data.data.activity
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: activityKeys.lists() })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

// Update activity
export function useUpdateActivity() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateActivityData }) => {
      const response = await api.patch<ApiResponse<{ activity: Activity }>>(`/activities/${id}`, data)
      return response.data.data.activity
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: activityKeys.lists() })
      queryClient.invalidateQueries({ queryKey: activityKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

// Delete activity
export function useDeleteActivity() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/activities/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: activityKeys.lists() })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

// Complete task
export function useCompleteTask() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<ApiResponse<{ activity: Activity }>>(`/activities/${id}/complete`)
      return response.data.data.activity
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: activityKeys.lists() })
      queryClient.invalidateQueries({ queryKey: activityKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

// Uncomplete task
export function useUncompleteTask() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<ApiResponse<{ activity: Activity }>>(`/activities/${id}/uncomplete`)
      return response.data.data.activity
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: activityKeys.lists() })
      queryClient.invalidateQueries({ queryKey: activityKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

// Stop recurrence
export function useStopRecurrence() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<ApiResponse<{ activity: Activity }>>(`/activities/${id}/stop-recurrence`)
      return response.data.data.activity
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: activityKeys.lists() })
      queryClient.invalidateQueries({ queryKey: activityKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}
