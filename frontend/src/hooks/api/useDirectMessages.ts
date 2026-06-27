/**
 * Direct Messages API Hooks
 *
 * React Query hooks for 1:1 direct messages and group chats.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type { ApiResponse } from '@/types/api'
import { toast } from 'sonner'
import type {
  DirectConversation,
  DirectMessage,
  CreateDirectConversationData,
  SendDirectMessageData,
  AddParticipantsData,
  GetDirectMessagesParams,
} from '@/types/direct-messages'

// Re-export types
export type {
  DirectConversation,
  DirectMessage,
  DirectConversationParticipant,
  DirectConversationType,
} from '@/types/direct-messages'

// ============================================
// Query Keys
// ============================================

export const directMessageKeys = {
  all: ['direct-messages'] as const,
  conversations: () => [...directMessageKeys.all, 'conversations'] as const,
  conversation: (id: string) => [...directMessageKeys.conversations(), id] as const,
  messages: (conversationId: string) => [...directMessageKeys.all, 'messages', conversationId] as const,
}

// ============================================
// API Response Types
// ============================================

interface ConversationListResponse {
  success: boolean
  data: {
    conversations: DirectConversation[]
  }
}

interface ConversationDetailResponse {
  success: boolean
  data: {
    conversation: DirectConversation
  }
}

interface MessagesResponse {
  success: boolean
  data: {
    messages: DirectMessage[]
  }
}

// ============================================
// Conversation Hooks
// ============================================

/**
 * Fetch all direct conversations for current user
 */
export function useDirectConversations() {
  return useQuery({
    queryKey: directMessageKeys.conversations(),
    queryFn: async () => {
      const response = await api.get<ConversationListResponse>('/direct-messages')
      return response.data.data.conversations
    },
  })
}

/**
 * Fetch a single conversation with participants
 */
export function useDirectConversation(conversationId: string | undefined) {
  return useQuery({
    queryKey: directMessageKeys.conversation(conversationId || ''),
    queryFn: async () => {
      const response = await api.get<ConversationDetailResponse>(`/direct-messages/${conversationId}`)
      return response.data.data.conversation
    },
    enabled: !!conversationId,
  })
}

/**
 * Create a new direct conversation (1:1 or group)
 */
export function useCreateDirectConversation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateDirectConversationData) => {
      const response = await api.post<ApiResponse<{ conversation: DirectConversation }>>('/direct-messages', data)
      return response.data.data.conversation
    },
    onSuccess: (conversation) => {
      queryClient.invalidateQueries({ queryKey: directMessageKeys.conversations() })
      queryClient.setQueryData(directMessageKeys.conversation(conversation.id), conversation)
    },
  })
}

/**
 * Add participants to a group chat
 */
export function useAddParticipants() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ conversationId, data }: { conversationId: string; data: AddParticipantsData }) => {
      const response = await api.post<ApiResponse<{ conversation: DirectConversation }>>(
        `/direct-messages/${conversationId}/participants`,
        data
      )
      return response.data.data.conversation
    },
    onSuccess: (conversation) => {
      queryClient.setQueryData(directMessageKeys.conversation(conversation.id), conversation)
      queryClient.invalidateQueries({ queryKey: directMessageKeys.conversations() })
    },
  })
}

/**
 * Leave a group chat
 */
export function useLeaveConversation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (conversationId: string) => {
      await api.post(`/direct-messages/${conversationId}/leave`)
      return conversationId
    },
    onSuccess: (conversationId) => {
      queryClient.invalidateQueries({ queryKey: directMessageKeys.conversations() })
      queryClient.removeQueries({ queryKey: directMessageKeys.conversation(conversationId) })
      queryClient.removeQueries({ queryKey: directMessageKeys.messages(conversationId) })
    },
  })
}

/**
 * Mark conversation as read
 */
export function useMarkConversationAsRead() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (conversationId: string) => {
      await api.post(`/direct-messages/${conversationId}/read`)
      return conversationId
    },
    onSuccess: (conversationId) => {
      // Update conversation in list cache to clear unread count
      queryClient.setQueriesData<DirectConversation[]>({ queryKey: directMessageKeys.conversations() }, (old) =>
        old?.map((c) => (c.id === conversationId ? { ...c, unreadCount: 0 } : c))
      )
    },
  })
}

// ============================================
// Message Hooks
// ============================================

/**
 * Fetch messages for a conversation
 */
export function useDirectMessages(conversationId: string | undefined, params?: GetDirectMessagesParams) {
  return useQuery({
    queryKey: [...directMessageKeys.messages(conversationId || ''), params],
    queryFn: async () => {
      const response = await api.get<MessagesResponse>(`/direct-messages/${conversationId}/messages`, { params })
      return response.data.data.messages
    },
    enabled: !!conversationId,
    staleTime: 30000, // WebSocket handles real-time updates
  })
}

/**
 * Send a direct message
 */
export function useSendDirectMessage() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ conversationId, data }: { conversationId: string; data: SendDirectMessageData }) => {
      const response = await api.post<ApiResponse<{ message: DirectMessage }>>(
        `/direct-messages/${conversationId}/messages`,
        data
      )
      return response.data.data.message
    },
    onSuccess: (message, { conversationId }) => {
      // Optimistically add message to cache
      queryClient.setQueriesData<DirectMessage[]>({ queryKey: directMessageKeys.messages(conversationId) }, (old) => {
        if (!old) return [message]
        if (old.some((m) => m.id === message.id)) return old
        return [...old, message]
      })
      // Invalidate conversation list to update lastMessage
      queryClient.invalidateQueries({ queryKey: directMessageKeys.conversations() })
    },
  })
}

/**
 * Edit a direct message
 */
export function useEditDirectMessage() {
  const queryClient = useQueryClient()

  return useMutation<DirectMessage, Error, { conversationId: string; messageId: string; content: string }>({
    mutationFn: async ({ conversationId, messageId, content }) => {
      const response = await api.put<ApiResponse<DirectMessage>>(
        `/direct-messages/${conversationId}/messages/${messageId}`,
        { content }
      )
      return response.data.data
    },
    onMutate: async ({ conversationId, messageId, content }) => {
      await queryClient.cancelQueries({ queryKey: directMessageKeys.messages(conversationId) })

      const previous = queryClient.getQueryData<DirectMessage[]>(directMessageKeys.messages(conversationId))

      queryClient.setQueryData<DirectMessage[]>(directMessageKeys.messages(conversationId), (old) => {
        if (!old) return old
        return old.map((m) => (m.id === messageId ? { ...m, content, editedAt: new Date().toISOString() } : m))
      })

      return { previous }
    },
    onError: (err, { conversationId }, context) => {
      const ctx = context as { previous?: DirectMessage[] } | undefined
      if (ctx?.previous) {
        queryClient.setQueryData(directMessageKeys.messages(conversationId), ctx.previous)
      }
      toast.error('Failed to edit message', { description: err.message })
    },
  })
}

/**
 * Delete a direct message
 */
export function useDeleteDirectMessage() {
  const queryClient = useQueryClient()

  return useMutation<void, Error, { conversationId: string; messageId: string }>({
    mutationFn: async ({ conversationId, messageId }) => {
      await api.delete(`/direct-messages/${conversationId}/messages/${messageId}`)
    },
    onMutate: async ({ conversationId, messageId }) => {
      await queryClient.cancelQueries({ queryKey: directMessageKeys.messages(conversationId) })

      const previous = queryClient.getQueryData<DirectMessage[]>(directMessageKeys.messages(conversationId))

      queryClient.setQueryData<DirectMessage[]>(directMessageKeys.messages(conversationId), (old) => {
        if (!old) return old
        return old.map((m) => (m.id === messageId ? { ...m, isDeleted: true } : m))
      })

      return { previous }
    },
    onError: (err, { conversationId }, context) => {
      const ctx = context as { previous?: DirectMessage[] } | undefined
      if (ctx?.previous) {
        queryClient.setQueryData(directMessageKeys.messages(conversationId), ctx.previous)
      }
      toast.error('Failed to delete message', { description: err.message })
    },
    onSuccess: () => {
      toast('Message deleted', { duration: 2000 })
    },
  })
}
