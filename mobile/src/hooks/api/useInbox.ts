import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/services/api'
import type { Conversation, Message, ApiResponse, PaginatedResponse, ConversationStatus, Channel } from '@/types/api'

// Query keys
export const inboxKeys = {
  all: ['inbox'] as const,
  stats: () => [...inboxKeys.all, 'stats'] as const,
  conversations: () => [...inboxKeys.all, 'conversations'] as const,
  conversationList: (params: ConversationListParams) => [...inboxKeys.conversations(), params] as const,
  conversationDetail: (id: string) => [...inboxKeys.conversations(), id] as const,
  messages: (conversationId: string) => [...inboxKeys.all, 'messages', conversationId] as const,
}

export interface ConversationListParams {
  search?: string
  status?: ConversationStatus
  channel?: Channel
  assignedToId?: string
  contactId?: string
  unread?: boolean
  limit?: number
  offset?: number
}

interface InboxStats {
  total: number
  unread: number
  open: number
  pending: number
  byChannel: Record<Channel, number>
}

interface ConversationWithMessages extends Conversation {
  messages: Message[]
}

export function useInboxStats() {
  return useQuery({
    queryKey: inboxKeys.stats(),
    queryFn: async () => {
      const response = await api.get<ApiResponse<InboxStats>>('/inbox/stats')
      return response.data.data
    },
    staleTime: 1000 * 30, // 30 seconds
  })
}

// API response structure for conversations list
interface ConversationsApiResponse {
  success: boolean
  data: {
    conversations: Conversation[]
    pagination: {
      page: number
      limit: number
      total: number
      totalPages: number
    }
  }
}

export function useConversations(params?: ConversationListParams) {
  return useQuery({
    queryKey: inboxKeys.conversationList(params || {}),
    queryFn: async () => {
      const response = await api.get<ConversationsApiResponse>('/inbox/conversations', { params })
      // Transform to expected format
      return {
        data: response.data.data.conversations,
        pagination: {
          offset: (response.data.data.pagination.page - 1) * response.data.data.pagination.limit,
          limit: response.data.data.pagination.limit,
          total: response.data.data.pagination.total,
          hasMore: response.data.data.pagination.page < response.data.data.pagination.totalPages,
        },
      }
    },
  })
}

export function useConversation(id: string) {
  return useQuery({
    queryKey: inboxKeys.conversationDetail(id),
    queryFn: async () => {
      const response = await api.get<ApiResponse<{ conversation: ConversationWithMessages }>>(`/inbox/conversations/${id}`)
      return response.data.data.conversation
    },
    enabled: !!id,
  })
}

interface CreateConversationData {
  channel: Channel
  contactId?: string
  subject?: string
  initialMessage: string
}

export function useCreateConversation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateConversationData) => {
      const response = await api.post<ApiResponse<Conversation>>('/inbox/conversations', data)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inboxKeys.conversations() })
      queryClient.invalidateQueries({ queryKey: inboxKeys.stats() })
    },
  })
}

interface UpdateConversationData {
  status?: ConversationStatus
  assignedToId?: string
}

export function useUpdateConversation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateConversationData }) => {
      const response = await api.patch<ApiResponse<Conversation>>(`/inbox/conversations/${id}`, data)
      return response.data.data
    },
    onSuccess: (conversation) => {
      queryClient.invalidateQueries({ queryKey: inboxKeys.conversations() })
      queryClient.invalidateQueries({ queryKey: inboxKeys.stats() })
      queryClient.setQueryData(inboxKeys.conversationDetail(conversation.id), (old: ConversationWithMessages | undefined) =>
        old ? { ...old, ...conversation } : undefined
      )
    },
  })
}

interface SendMessageData {
  content: string
  attachments?: { name: string; url: string; contentType: string; size: number }[]
}

export function useSendMessage() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ conversationId, data }: { conversationId: string; data: SendMessageData }) => {
      const response = await api.post<ApiResponse<Message>>(`/inbox/conversations/${conversationId}/messages`, data)
      return response.data.data
    },
    onSuccess: (message) => {
      queryClient.invalidateQueries({ queryKey: inboxKeys.conversationDetail(message.conversationId) })
      queryClient.invalidateQueries({ queryKey: inboxKeys.conversations() })
    },
  })
}

export function useDeleteConversation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/inbox/conversations/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inboxKeys.conversations() })
      queryClient.invalidateQueries({ queryKey: inboxKeys.stats() })
    },
  })
}

// Export types
export type { InboxStats, ConversationWithMessages }
