import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import { dashboardKeys } from './useDashboard'
import type {
  Activity,
  CreateActivityData,
  UpdateActivityData,
  ActivityListParams,
  PaginatedResponse,
  ApiResponse,
} from '@/types/api'

// Query keys
export const activityKeys = {
  all: ['activities'] as const,
  lists: () => [...activityKeys.all, 'list'] as const,
  list: (params: ActivityListParams) => [...activityKeys.lists(), params] as const,
  details: () => [...activityKeys.all, 'detail'] as const,
  detail: (id: string) => [...activityKeys.details(), id] as const,
  byConversation: (conversationId: string) => [...activityKeys.all, 'conversation', conversationId] as const,
}

// Backend response shape for activities list (uses paginated() helper)
interface ActivitiesListResponse {
  success: boolean
  data: Activity[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

/**
 * Fetch activities data (shared between query and prefetch)
 */
async function fetchActivities(params?: ActivityListParams): Promise<PaginatedResponse<Activity>> {
  const response = await api.get<ActivitiesListResponse>('/activities', { params })
  return {
    success: response.data.success,
    data: response.data.data,
    pagination: response.data.meta,
  } as PaginatedResponse<Activity>
}

// Fetch activities list
export function useActivities(params?: ActivityListParams) {
  return useQuery({
    queryKey: activityKeys.list(params || {}),
    queryFn: () => fetchActivities(params),
  })
}

/**
 * prefetchActivities - Prefetch activities list for smoother pagination
 */
export async function prefetchActivities(queryClient: QueryClient, params?: ActivityListParams): Promise<void> {
  await queryClient.prefetchQuery({
    queryKey: activityKeys.list(params || {}),
    queryFn: () => fetchActivities(params),
  })
}

// Fetch single activity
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
    onSuccess: (activity) => {
      queryClient.invalidateQueries({ queryKey: activityKeys.lists() })
      // Dashboard v2 shows tasks - invalidate when activities change
      queryClient.invalidateQueries({ queryKey: dashboardKeys.v2() })
      // Invalidate conversation tasks if this activity is linked to a conversation
      if (activity.conversationId) {
        queryClient.invalidateQueries({ queryKey: activityKeys.byConversation(activity.conversationId) })
      }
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
      // Dashboard v2 shows tasks - invalidate when activities change
      queryClient.invalidateQueries({ queryKey: dashboardKeys.v2() })
    },
  })
}

// Delete activity with optimistic update
export function useDeleteActivity() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/activities/${id}`)
    },
    // Optimistic update - immediately remove from lists
    onMutate: async (id) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: activityKeys.lists() })

      // Snapshot all list queries for rollback
      const previousData = queryClient.getQueriesData({ queryKey: activityKeys.lists() })

      // Optimistically update all list queries to remove the deleted item
      queryClient.setQueriesData({ queryKey: activityKeys.lists() }, (old: PaginatedResponse<Activity> | undefined) => {
        if (!old?.data) return old
        return {
          ...old,
          data: old.data.filter((activity) => activity.id !== id),
          pagination: old.pagination
            ? {
                ...old.pagination,
                total: old.pagination.total - 1,
              }
            : old.pagination,
        }
      })

      return { previousData }
    },
    onError: (_err, _id, context) => {
      // Rollback on error
      if (context?.previousData) {
        context.previousData.forEach(([queryKey, data]) => {
          queryClient.setQueryData(queryKey, data)
        })
      }
    },
    onSettled: () => {
      // Refetch to ensure consistency
      queryClient.invalidateQueries({ queryKey: activityKeys.lists() })
      // Dashboard v2 shows tasks - invalidate when activities change
      queryClient.invalidateQueries({ queryKey: dashboardKeys.v2() })
    },
  })
}

// Complete task with optimistic update
export function useCompleteTask() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<ApiResponse<{ activity: Activity }>>(`/activities/${id}/complete`)
      return response.data.data.activity
    },
    // Optimistic update - immediately update the completedAt field in all queries
    onMutate: async (id) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: activityKeys.lists() })

      // Get all current list queries for rollback
      const previousData = queryClient.getQueriesData<PaginatedResponse<Activity>>({
        queryKey: activityKeys.lists(),
      })

      // Update all activity list queries
      queryClient.setQueriesData<PaginatedResponse<Activity>>({ queryKey: activityKeys.lists() }, (old) => {
        if (!old?.data) return old

        // Update the completedAt field for the task
        const updatedData = old.data.map((activity) =>
          activity.id === id ? { ...activity, completedAt: new Date().toISOString() } : activity
        )

        // Filter out completed tasks from queries that have completed=false filter
        // We can't know the filter here, so we just update completedAt
        // The UI component should handle hiding completed tasks
        return {
          ...old,
          data: updatedData,
        }
      })

      return { previousData }
    },
    onError: (_err, _id, context) => {
      // Rollback on error
      if (context?.previousData) {
        context.previousData.forEach(([queryKey, data]) => {
          queryClient.setQueryData(queryKey, data)
        })
      }
    },
    onSettled: (_, _err, id) => {
      // Refetch to ensure data consistency
      queryClient.invalidateQueries({ queryKey: activityKeys.lists() })
      queryClient.invalidateQueries({ queryKey: activityKeys.detail(id) })
      // Dashboard v2 shows tasks - invalidate when tasks are completed
      queryClient.invalidateQueries({ queryKey: dashboardKeys.v2() })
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
      // Dashboard v2 shows tasks - invalidate when tasks are uncompleted
      queryClient.invalidateQueries({ queryKey: dashboardKeys.v2() })
    },
  })
}

/**
 * Get tasks linked to a specific conversation
 */
export function useConversationTasks(conversationId: string | null) {
  return useQuery({
    queryKey: activityKeys.byConversation(conversationId || ''),
    queryFn: async () => {
      const response = await api.get<ActivitiesListResponse>('/activities', {
        params: {
          conversationId,
          type: 'task',
          limit: 100,
        },
      })
      return response.data.data
    },
    enabled: !!conversationId,
  })
}

/**
 * Upload an attachment to an activity (3-step signed URL flow)
 * Returns the updated activity with auto-complete applied if criteria met
 */
export function useUploadActivityAttachment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ activityId, file }: { activityId: string; file: File }) => {
      // Step 1: Get signed upload URL
      const urlResponse = await api.post<ApiResponse<{ uploadUrl: string; key: string; expiresIn: number }>>(
        `/activities/${activityId}/attachments/upload-url`,
        { filename: file.name, contentType: file.type }
      )
      const { uploadUrl, key } = urlResponse.data.data

      // Step 2: Upload directly to storage
      await fetch(uploadUrl, {
        method: 'PUT',
        body: file,
        headers: { 'Content-Type': file.type },
      })

      // Step 3: Confirm upload with backend (triggers auto-complete if criteria met)
      const confirmResponse = await api.post<ApiResponse<{ activity: Activity }>>(
        `/activities/${activityId}/attachments/confirm`,
        { key, filename: file.name, contentType: file.type, size: file.size }
      )
      return confirmResponse.data.data.activity
    },
    onSuccess: (activity) => {
      queryClient.invalidateQueries({ queryKey: activityKeys.lists() })
      queryClient.invalidateQueries({ queryKey: activityKeys.detail(activity.id) })
      queryClient.invalidateQueries({ queryKey: dashboardKeys.v2() })
    },
  })
}

/**
 * Remove an attachment from an activity
 */
export function useRemoveActivityAttachment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ activityId, attachmentKey }: { activityId: string; attachmentKey: string }) => {
      const response = await api.delete<ApiResponse<{ activity: Activity }>>(
        `/activities/${activityId}/attachments/${encodeURIComponent(attachmentKey)}`
      )
      return response.data.data.activity
    },
    onSuccess: (activity) => {
      queryClient.invalidateQueries({ queryKey: activityKeys.lists() })
      queryClient.invalidateQueries({ queryKey: activityKeys.detail(activity.id) })
    },
  })
}

/**
 * Stop recurrence for a recurring task
 */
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
      queryClient.invalidateQueries({ queryKey: dashboardKeys.v2() })
    },
  })
}
