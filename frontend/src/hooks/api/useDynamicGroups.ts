/**
 * Dynamic Groups API Hooks
 *
 * React Query hooks for filter-based dynamic groups (corporate-only feature).
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type { ApiResponse } from '@/types/api'
import { toast } from 'sonner'
import type {
  DynamicGroup,
  DynamicGroupMessage,
  DynamicGroupMemberUser,
  CreateDynamicGroupData,
  UpdateDynamicGroupData,
  SendDynamicGroupMessageData,
  GetDynamicGroupMessagesParams,
  DynamicGroupFilterRules,
} from '@/types/dynamic-groups'

// Re-export types
export type {
  DynamicGroup,
  DynamicGroupMessage,
  DynamicGroupMember,
  DynamicGroupMemberUser,
  FilterRule,
  DynamicGroupFilterRules,
} from '@/types/dynamic-groups'

// ============================================
// Query Keys
// ============================================

export const dynamicGroupKeys = {
  all: ['dynamic-groups'] as const,
  lists: () => [...dynamicGroupKeys.all, 'list'] as const,
  list: (params?: Record<string, unknown>) => [...dynamicGroupKeys.lists(), params] as const,
  details: () => [...dynamicGroupKeys.all, 'detail'] as const,
  detail: (id: string) => [...dynamicGroupKeys.details(), id] as const,
  messages: (groupId: string) => [...dynamicGroupKeys.all, 'messages', groupId] as const,
  members: (groupId: string) => [...dynamicGroupKeys.all, 'members', groupId] as const,
  preview: () => [...dynamicGroupKeys.all, 'preview'] as const,
}

// ============================================
// API Response Types
// ============================================

interface GroupListResponse {
  success: boolean
  data: {
    groups: DynamicGroup[]
  }
}

interface GroupDetailResponse {
  success: boolean
  data: {
    group: DynamicGroup
  }
}

interface MessagesResponse {
  success: boolean
  data: {
    messages: DynamicGroupMessage[]
  }
}

interface MembersResponse {
  success: boolean
  data: {
    members: DynamicGroupMemberUser[]
  }
}

interface PreviewResponse {
  success: boolean
  data: {
    matchedUsers: DynamicGroupMemberUser[]
    totalCount: number
  }
}

// ============================================
// Group Hooks
// ============================================

/**
 * Fetch all dynamic groups for current user (corporate only)
 */
export function useDynamicGroups() {
  return useQuery({
    queryKey: dynamicGroupKeys.lists(),
    queryFn: async () => {
      const response = await api.get<GroupListResponse>('/dynamic-groups')
      return response.data.data.groups
    },
  })
}

/**
 * Fetch a single dynamic group with members
 */
export function useDynamicGroup(groupId: string | undefined) {
  return useQuery({
    queryKey: dynamicGroupKeys.detail(groupId || ''),
    queryFn: async () => {
      const response = await api.get<GroupDetailResponse>(`/dynamic-groups/${groupId}`)
      return response.data.data.group
    },
    enabled: !!groupId,
  })
}

/**
 * Fetch members of a dynamic group
 */
export function useDynamicGroupMembers(groupId: string | undefined) {
  return useQuery({
    queryKey: dynamicGroupKeys.members(groupId || ''),
    queryFn: async () => {
      const response = await api.get<MembersResponse>(`/dynamic-groups/${groupId}/members`)
      return response.data.data.members
    },
    enabled: !!groupId,
  })
}

/**
 * Preview filter results before creating a group
 */
export function usePreviewFilterResults(filterRules: DynamicGroupFilterRules | null) {
  return useQuery({
    queryKey: [...dynamicGroupKeys.preview(), filterRules],
    queryFn: async () => {
      const response = await api.post<PreviewResponse>('/dynamic-groups/preview', {
        filterRules,
      })
      // Transform backend response to expected format
      return {
        users: response.data.data.matchedUsers,
        count: response.data.data.totalCount,
      }
    },
    enabled: !!filterRules && filterRules.rules.length > 0,
  })
}

/**
 * Create a new dynamic group (corporate only)
 */
export function useCreateDynamicGroup() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateDynamicGroupData) => {
      const response = await api.post<ApiResponse<{ group: DynamicGroup }>>('/dynamic-groups', data)
      return response.data.data.group
    },
    onSuccess: (group) => {
      queryClient.invalidateQueries({ queryKey: dynamicGroupKeys.lists() })
      queryClient.setQueryData(dynamicGroupKeys.detail(group.id), group)
      toast.success('Dynamic group created')
    },
    onError: (err: Error) => {
      toast.error('Failed to create dynamic group', { description: err.message })
    },
  })
}

/**
 * Update a dynamic group
 */
export function useUpdateDynamicGroup() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ groupId, data }: { groupId: string; data: UpdateDynamicGroupData }) => {
      const response = await api.put<ApiResponse<{ group: DynamicGroup }>>(`/dynamic-groups/${groupId}`, data)
      return response.data.data.group
    },
    onSuccess: (group) => {
      queryClient.setQueryData(dynamicGroupKeys.detail(group.id), group)
      queryClient.invalidateQueries({ queryKey: dynamicGroupKeys.lists() })
      // If filter rules changed, invalidate members
      queryClient.invalidateQueries({ queryKey: dynamicGroupKeys.members(group.id) })
      toast.success('Dynamic group updated')
    },
    onError: (err: Error) => {
      toast.error('Failed to update dynamic group', { description: err.message })
    },
  })
}

/**
 * Delete a dynamic group
 */
export function useDeleteDynamicGroup() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (groupId: string) => {
      await api.delete(`/dynamic-groups/${groupId}`)
      return groupId
    },
    onSuccess: (groupId) => {
      queryClient.invalidateQueries({ queryKey: dynamicGroupKeys.lists() })
      queryClient.removeQueries({ queryKey: dynamicGroupKeys.detail(groupId) })
      queryClient.removeQueries({ queryKey: dynamicGroupKeys.messages(groupId) })
      queryClient.removeQueries({ queryKey: dynamicGroupKeys.members(groupId) })
      toast.success('Dynamic group deleted')
    },
    onError: (err: Error) => {
      toast.error('Failed to delete dynamic group', { description: err.message })
    },
  })
}

/**
 * Sync group membership based on current filter rules
 */
export function useSyncDynamicGroupMembers() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (groupId: string) => {
      const response = await api.post<ApiResponse<{ group: DynamicGroup }>>(`/dynamic-groups/${groupId}/sync`)
      return response.data.data.group
    },
    onSuccess: (group) => {
      queryClient.setQueryData(dynamicGroupKeys.detail(group.id), group)
      queryClient.invalidateQueries({ queryKey: dynamicGroupKeys.members(group.id) })
      queryClient.invalidateQueries({ queryKey: dynamicGroupKeys.lists() })
      toast.success('Members synced')
    },
    onError: (err: Error) => {
      toast.error('Failed to sync members', { description: err.message })
    },
  })
}

/**
 * Mark group as read
 */
export function useMarkDynamicGroupAsRead() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (groupId: string) => {
      await api.post(`/dynamic-groups/${groupId}/read`)
      return groupId
    },
    onSuccess: (groupId) => {
      // Update group in list cache to clear unread count
      queryClient.setQueriesData<DynamicGroup[]>({ queryKey: dynamicGroupKeys.lists() }, (old) =>
        old?.map((g) => (g.id === groupId ? { ...g, unreadCount: 0 } : g))
      )
    },
  })
}

// ============================================
// Message Hooks
// ============================================

/**
 * Fetch messages for a dynamic group
 */
export function useDynamicGroupMessages(groupId: string | undefined, params?: GetDynamicGroupMessagesParams) {
  return useQuery({
    queryKey: [...dynamicGroupKeys.messages(groupId || ''), params],
    queryFn: async () => {
      const response = await api.get<MessagesResponse>(`/dynamic-groups/${groupId}/messages`, { params })
      return response.data.data.messages
    },
    enabled: !!groupId,
    staleTime: 30000, // WebSocket handles real-time updates
  })
}

/**
 * Send a message to a dynamic group
 */
export function useSendDynamicGroupMessage() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ groupId, data }: { groupId: string; data: SendDynamicGroupMessageData }) => {
      const response = await api.post<ApiResponse<{ message: DynamicGroupMessage }>>(
        `/dynamic-groups/${groupId}/messages`,
        data
      )
      return response.data.data.message
    },
    onSuccess: (message, { groupId }) => {
      // Optimistically add message to cache
      queryClient.setQueriesData<DynamicGroupMessage[]>({ queryKey: dynamicGroupKeys.messages(groupId) }, (old) => {
        if (!old) return [message]
        if (old.some((m) => m.id === message.id)) return old
        return [...old, message]
      })
      // Invalidate group list to update lastMessage
      queryClient.invalidateQueries({ queryKey: dynamicGroupKeys.lists() })
    },
  })
}

/**
 * Edit a dynamic group message
 */
export function useEditDynamicGroupMessage() {
  const queryClient = useQueryClient()

  return useMutation<DynamicGroupMessage, Error, { groupId: string; messageId: string; content: string }>({
    mutationFn: async ({ groupId, messageId, content }) => {
      const response = await api.put<ApiResponse<DynamicGroupMessage>>(
        `/dynamic-groups/${groupId}/messages/${messageId}`,
        { content }
      )
      return response.data.data
    },
    onMutate: async ({ groupId, messageId, content }) => {
      await queryClient.cancelQueries({ queryKey: dynamicGroupKeys.messages(groupId) })

      const previous = queryClient.getQueryData<DynamicGroupMessage[]>(dynamicGroupKeys.messages(groupId))

      queryClient.setQueryData<DynamicGroupMessage[]>(dynamicGroupKeys.messages(groupId), (old) => {
        if (!old) return old
        return old.map((m) => (m.id === messageId ? { ...m, content, editedAt: new Date().toISOString() } : m))
      })

      return { previous }
    },
    onError: (err, { groupId }, context) => {
      const ctx = context as { previous?: DynamicGroupMessage[] } | undefined
      if (ctx?.previous) {
        queryClient.setQueryData(dynamicGroupKeys.messages(groupId), ctx.previous)
      }
      toast.error('Failed to edit message', { description: err.message })
    },
  })
}

/**
 * Delete a dynamic group message
 */
export function useDeleteDynamicGroupMessage() {
  const queryClient = useQueryClient()

  return useMutation<void, Error, { groupId: string; messageId: string }>({
    mutationFn: async ({ groupId, messageId }) => {
      await api.delete(`/dynamic-groups/${groupId}/messages/${messageId}`)
    },
    onMutate: async ({ groupId, messageId }) => {
      await queryClient.cancelQueries({ queryKey: dynamicGroupKeys.messages(groupId) })

      const previous = queryClient.getQueryData<DynamicGroupMessage[]>(dynamicGroupKeys.messages(groupId))

      queryClient.setQueryData<DynamicGroupMessage[]>(dynamicGroupKeys.messages(groupId), (old) => {
        if (!old) return old
        return old.map((m) => (m.id === messageId ? { ...m, isDeleted: true } : m))
      })

      return { previous }
    },
    onError: (err, { groupId }, context) => {
      const ctx = context as { previous?: DynamicGroupMessage[] } | undefined
      if (ctx?.previous) {
        queryClient.setQueryData(dynamicGroupKeys.messages(groupId), ctx.previous)
      }
      toast.error('Failed to delete message', { description: err.message })
    },
    onSuccess: () => {
      toast('Message deleted', { duration: 2000 })
    },
  })
}
