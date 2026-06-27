import { useInfiniteQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'

export interface TimelineItem {
  id: string
  type: string
  subject: string
  description?: string
  timestamp: string
  quoteEventType?: string
  invoiceEventType?: string
  dealEventType?: string
  bookingEventType?: string
  deal?: { id: string; name: string; value: number; isWon: boolean; isLost: boolean }
  quote?: { id: string; quoteNumber: string; total: number; status: string }
  invoice?: { id: string; invoiceNumber: string; total: number; status: string }
  owner?: { id: string; firstName: string; lastName: string }
}

interface TimelineResponse {
  items: TimelineItem[]
  total: number
  limit: number
  offset: number
  hasMore: boolean
}

export function useContactTimeline(
  contactId: string | undefined,
  options?: { type?: string | string[]; limit?: number }
) {
  return useInfiniteQuery({
    queryKey: ['contact-timeline', contactId, options?.type],
    queryFn: async ({ pageParam = 0 }) => {
      const params = new URLSearchParams({
        limit: String(options?.limit ?? 30),
        offset: String(pageParam),
        ...(options?.type ? { type: Array.isArray(options.type) ? options.type.join(',') : options.type } : {}),
      })
      const response = await api.get(`/contacts/${contactId}/timeline?${params}`)
      return response.data.data as TimelineResponse
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage) => (lastPage.hasMore ? lastPage.offset + lastPage.limit : undefined),
    enabled: !!contactId,
  })
}
