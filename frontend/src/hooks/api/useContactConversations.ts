import { useInfiniteQuery } from '@tanstack/react-query'
import api from '@/lib/api'

export interface ContactConversation {
  id: string
  subject: string | null
  channel: string
  status: string
  lastMessageAt: string | null
  lastMessagePreview: string | null
  unreadCount: number
}

interface ContactConversationsResponse {
  conversations: ContactConversation[]
  total: number
  limit: number
  offset: number
  hasMore: boolean
}

export function useContactConversations(contactId: string | undefined, options?: { limit?: number }) {
  return useInfiniteQuery({
    queryKey: ['contact-conversations', contactId],
    queryFn: async ({ pageParam = 0 }) => {
      const params = new URLSearchParams({
        limit: String(options?.limit ?? 15),
        offset: String(pageParam),
      })
      const response = await api.get(`/contacts/${contactId}/conversations?${params}`)
      return response.data.data as ContactConversationsResponse
    },
    getNextPageParam: (lastPage) => (lastPage.hasMore ? lastPage.offset + lastPage.limit : undefined),
    enabled: !!contactId,
    initialPageParam: 0,
  })
}
