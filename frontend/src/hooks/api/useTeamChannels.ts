/**
 * Team Channels API Hooks
 *
 * React Query hooks for Slack-style internal team channels.
 * Includes CRUD operations, membership management, and messaging.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type { ApiResponse } from '@/types/api'
import { toast } from 'sonner'
import type {
  TeamChannel,
  TeamChannelMessage,
  CreateTeamChannelData,
  UpdateTeamChannelData,
  SendChannelMessageData,
  AddChannelMembersData,
  UpdateMemberRoleData,
  UpdateNotificationPrefData,
  GetMessagesParams,
} from '@/types/team-channels'

// Re-export types
export type {
  TeamChannel,
  TeamChannelMessage,
  TeamChannelMember,
  TeamChannelRole,
  ChannelNotificationPref,
} from '@/types/team-channels'

// ============================================
// Query Keys
// ============================================

export const teamChannelKeys = {
  all: ['team-channels'] as const,
  lists: () => [...teamChannelKeys.all, 'list'] as const,
  list: () => [...teamChannelKeys.lists()] as const,
  details: () => [...teamChannelKeys.all, 'detail'] as const,
  detail: (id: string) => [...teamChannelKeys.details(), id] as const,
  messages: (channelId: string) => [...teamChannelKeys.all, 'messages', channelId] as const,
}

// ============================================
// API Response Types
// ============================================

interface ChannelListResponse {
  success: boolean
  data: {
    channels: TeamChannel[]
  }
}

interface ChannelDetailResponse {
  success: boolean
  data: {
    channel: TeamChannel
  }
}

interface MessagesResponse {
  success: boolean
  data: {
    messages: TeamChannelMessage[]
  }
}

// ============================================
// Channel Hooks
// ============================================

/**
 * Fetch all team channels (public + private user is member of)
 */
export function useTeamChannels() {
  return useQuery({
    queryKey: teamChannelKeys.list(),
    queryFn: async () => {
      const response = await api.get<ChannelListResponse>('/team-channels')
      return response.data.data.channels
    },
  })
}

/**
 * Fetch a single team channel with members
 */
export function useTeamChannel(channelId: string | undefined) {
  return useQuery({
    queryKey: teamChannelKeys.detail(channelId || ''),
    queryFn: async () => {
      const response = await api.get<ChannelDetailResponse>(`/team-channels/${channelId}`)
      return response.data.data.channel
    },
    enabled: !!channelId,
  })
}

/**
 * Create a new team channel
 */
export function useCreateTeamChannel() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateTeamChannelData) => {
      const response = await api.post<ApiResponse<{ channel: TeamChannel }>>('/team-channels', data)
      return response.data.data.channel
    },
    onSuccess: (channel) => {
      queryClient.invalidateQueries({ queryKey: teamChannelKeys.lists() })
      queryClient.setQueryData(teamChannelKeys.detail(channel.id), channel)
    },
  })
}

/**
 * Update a team channel
 */
export function useUpdateTeamChannel() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ channelId, data }: { channelId: string; data: UpdateTeamChannelData }) => {
      const response = await api.patch<ApiResponse<{ channel: TeamChannel }>>(`/team-channels/${channelId}`, data)
      return response.data.data.channel
    },
    onSuccess: (channel) => {
      queryClient.invalidateQueries({ queryKey: teamChannelKeys.lists() })
      queryClient.setQueryData(teamChannelKeys.detail(channel.id), channel)
    },
  })
}

/**
 * Delete a team channel
 */
export function useDeleteTeamChannel() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (channelId: string) => {
      await api.delete(`/team-channels/${channelId}`)
      return channelId
    },
    onSuccess: (channelId) => {
      queryClient.invalidateQueries({ queryKey: teamChannelKeys.lists() })
      queryClient.removeQueries({ queryKey: teamChannelKeys.detail(channelId) })
      queryClient.removeQueries({ queryKey: teamChannelKeys.messages(channelId) })
    },
  })
}

// ============================================
// Membership Hooks
// ============================================

/**
 * Add members to a channel
 */
export function useAddChannelMembers() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ channelId, data }: { channelId: string; data: AddChannelMembersData }) => {
      const response = await api.post<ApiResponse<{ channel: TeamChannel }>>(
        `/team-channels/${channelId}/members`,
        data
      )
      return response.data.data.channel
    },
    onSuccess: (channel) => {
      queryClient.setQueryData(teamChannelKeys.detail(channel.id), channel)
      queryClient.invalidateQueries({ queryKey: teamChannelKeys.lists() })
    },
  })
}

/**
 * Remove a member from a channel
 */
export function useRemoveChannelMember() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ channelId, userId }: { channelId: string; userId: string }) => {
      await api.delete(`/team-channels/${channelId}/members/${userId}`)
      return { channelId, userId }
    },
    onSuccess: ({ channelId }) => {
      queryClient.invalidateQueries({ queryKey: teamChannelKeys.detail(channelId) })
      queryClient.invalidateQueries({ queryKey: teamChannelKeys.lists() })
    },
  })
}

/**
 * Join a public channel
 */
export function useJoinTeamChannel() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (channelId: string) => {
      const response = await api.post<ApiResponse<{ channel: TeamChannel }>>(`/team-channels/${channelId}/join`)
      return response.data.data.channel
    },
    onSuccess: (channel) => {
      queryClient.setQueryData(teamChannelKeys.detail(channel.id), channel)
      queryClient.invalidateQueries({ queryKey: teamChannelKeys.lists() })
    },
  })
}

/**
 * Leave a channel
 */
export function useLeaveTeamChannel() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (channelId: string) => {
      await api.post(`/team-channels/${channelId}/leave`)
      return channelId
    },
    onSuccess: (channelId) => {
      queryClient.invalidateQueries({ queryKey: teamChannelKeys.detail(channelId) })
      queryClient.invalidateQueries({ queryKey: teamChannelKeys.lists() })
    },
  })
}

/**
 * Update a member's role
 */
export function useUpdateChannelMemberRole() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      channelId,
      userId,
      data,
    }: {
      channelId: string
      userId: string
      data: UpdateMemberRoleData
    }) => {
      await api.patch(`/team-channels/${channelId}/members/${userId}/role`, data)
      return { channelId, userId }
    },
    onSuccess: ({ channelId }) => {
      queryClient.invalidateQueries({ queryKey: teamChannelKeys.detail(channelId) })
    },
  })
}

/**
 * Update notification preference for a channel
 */
export function useUpdateChannelNotificationPref() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ channelId, data }: { channelId: string; data: UpdateNotificationPrefData }) => {
      await api.patch(`/team-channels/${channelId}/notification-pref`, data)
      return { channelId, pref: data.notificationPref }
    },
    onSuccess: ({ channelId }) => {
      queryClient.invalidateQueries({ queryKey: teamChannelKeys.detail(channelId) })
    },
  })
}

/**
 * Mark a channel as read
 */
export function useMarkChannelAsRead() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (channelId: string) => {
      await api.post(`/team-channels/${channelId}/read`)
      return channelId
    },
    onSuccess: (channelId) => {
      // Update channel in list cache to clear unread count
      queryClient.setQueriesData<TeamChannel[]>({ queryKey: teamChannelKeys.lists() }, (old) =>
        old?.map((ch) => (ch.id === channelId ? { ...ch, unreadCount: 0 } : ch))
      )
      // Also update detail cache if present
      queryClient.setQueryData<TeamChannel>(teamChannelKeys.detail(channelId), (old) =>
        old ? { ...old, unreadCount: 0 } : old
      )
    },
  })
}

// ============================================
// Message Hooks
// ============================================

/**
 * Fetch messages for a channel
 */
export function useTeamChannelMessages(channelId: string | undefined, params?: GetMessagesParams) {
  return useQuery({
    queryKey: [...teamChannelKeys.messages(channelId || ''), params],
    queryFn: async () => {
      const response = await api.get<MessagesResponse>(`/team-channels/${channelId}/messages`, {
        params,
      })
      return response.data.data.messages
    },
    enabled: !!channelId,
    staleTime: 30000, // 30 seconds - WebSocket handles real-time updates
  })
}

/**
 * Send a message to a channel
 */
export function useSendChannelMessage() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ channelId, data }: { channelId: string; data: SendChannelMessageData }) => {
      const response = await api.post<ApiResponse<{ message: TeamChannelMessage }>>(
        `/team-channels/${channelId}/messages`,
        data
      )
      return response.data.data.message
    },
    onSuccess: (message, { channelId }) => {
      // Optimistically add message to cache
      queryClient.setQueriesData<TeamChannelMessage[]>({ queryKey: teamChannelKeys.messages(channelId) }, (old) => {
        if (!old) return [message]
        // Avoid duplicates
        if (old.some((m) => m.id === message.id)) return old
        return [...old, message]
      })
    },
  })
}

// ============================================
// Message Edit/Delete Hooks
// ============================================

interface EditMessageVariables {
  channelId: string
  messageId: string
  content: string
}

interface MessageMutationContext {
  previous: TeamChannelMessage[] | undefined
}

/**
 * Edit a team channel message
 * Optimistic update with rollback on error
 */
export function useEditChannelMessage() {
  const queryClient = useQueryClient()

  return useMutation<TeamChannelMessage, Error, EditMessageVariables, MessageMutationContext>({
    mutationFn: async ({ channelId, messageId, content }) => {
      const response = await api.put<ApiResponse<TeamChannelMessage>>(
        `/team-channels/${channelId}/messages/${messageId}`,
        { content }
      )
      return response.data.data
    },
    onMutate: async ({ channelId, messageId, content }) => {
      await queryClient.cancelQueries({
        queryKey: teamChannelKeys.messages(channelId),
      })

      const previous = queryClient.getQueryData<TeamChannelMessage[]>(teamChannelKeys.messages(channelId))

      // Optimistically update
      queryClient.setQueryData<TeamChannelMessage[]>(teamChannelKeys.messages(channelId), (old) => {
        if (!old) return old
        return old.map((m) => (m.id === messageId ? { ...m, content, editedAt: new Date().toISOString() } : m))
      })

      return { previous }
    },
    onError: (err, { channelId }, context) => {
      if (context?.previous) {
        queryClient.setQueryData(teamChannelKeys.messages(channelId), context.previous)
      }
      toast.error('Failed to edit message', {
        description: err.message,
      })
    },
  })
}

interface DeleteChannelMessageVariables {
  channelId: string
  messageId: string
}

/**
 * Delete a team channel message (soft delete)
 * Optimistic update - shows "deleted" placeholder immediately
 */
export function useDeleteChannelMessage() {
  const queryClient = useQueryClient()

  return useMutation<void, Error, DeleteChannelMessageVariables, MessageMutationContext>({
    mutationFn: async ({ channelId, messageId }) => {
      await api.delete(`/team-channels/${channelId}/messages/${messageId}`)
    },
    onMutate: async ({ channelId, messageId }) => {
      await queryClient.cancelQueries({
        queryKey: teamChannelKeys.messages(channelId),
      })

      const previous = queryClient.getQueryData<TeamChannelMessage[]>(teamChannelKeys.messages(channelId))

      // Optimistically mark as deleted
      queryClient.setQueryData<TeamChannelMessage[]>(teamChannelKeys.messages(channelId), (old) => {
        if (!old) return old
        return old.map((m) => (m.id === messageId ? { ...m, isDeleted: true } : m))
      })

      return { previous }
    },
    onError: (err, { channelId }, context) => {
      if (context?.previous) {
        queryClient.setQueryData(teamChannelKeys.messages(channelId), context.previous)
      }
      toast.error('Failed to delete message', {
        description: err.message,
      })
    },
    onSuccess: () => {
      toast('Message deleted', {
        duration: 2000,
      })
    },
  })
}
