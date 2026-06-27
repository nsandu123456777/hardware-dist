import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'

export const inboxTagKeys = {
  all: ['inbox-tags'] as const,
  lists: () => [...inboxTagKeys.all, 'list'] as const,
  list: () => [...inboxTagKeys.lists()] as const,
  forConversation: (conversationId: string) => [...inboxTagKeys.all, 'conversation', conversationId] as const,
}

export interface InboxTag {
  id: string
  name: string
  color: string
  order: number
  conversationCount?: number
  createdAt: string
  updatedAt: string
}

interface UseInboxTagsOptions {
  enabled?: boolean
}

// useInboxTags - list all tags
export function useInboxTags(options: UseInboxTagsOptions = {}) {
  const { enabled = true } = options

  return useQuery({
    queryKey: inboxTagKeys.list(),
    queryFn: async () => {
      const response = await api.get('/inbox/tags', { params: { includeCount: true } })
      return response.data.data.tags as InboxTag[]
    },
    enabled,
  })
}

// useCreateInboxTag
export function useCreateInboxTag() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (data: { name: string; color?: string }) => {
      const response = await api.post('/inbox/tags', data)
      return response.data.data.tag as InboxTag
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inboxTagKeys.lists() })
    },
  })
}

// useUpdateInboxTag
export function useUpdateInboxTag() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: { name?: string; color?: string } }) => {
      const response = await api.patch(`/inbox/tags/${id}`, data)
      return response.data.data.tag as InboxTag
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inboxTagKeys.lists() })
    },
  })
}

// useDeleteInboxTag
export function useDeleteInboxTag() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/inbox/tags/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inboxTagKeys.lists() })
    },
  })
}

// useReorderInboxTags
export function useReorderInboxTags() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (tagIds: string[]) => {
      const response = await api.put('/inbox/tags/reorder', { tagIds })
      return response.data.data.tags as InboxTag[]
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inboxTagKeys.lists() })
    },
  })
}

// useSetConversationTags - set all tags for a conversation
export function useSetConversationTags() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ conversationId, tagIds }: { conversationId: string; tagIds: string[] }) => {
      const response = await api.patch(`/inbox/conversations/${conversationId}/tags`, { tagIds })
      return response.data.data
    },
    onSuccess: (_, { conversationId }) => {
      queryClient.invalidateQueries({ queryKey: inboxTagKeys.all })
      queryClient.invalidateQueries({ queryKey: ['inbox', 'conversations', conversationId] })
    },
  })
}
