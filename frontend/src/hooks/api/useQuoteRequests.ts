import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import api from '@/lib/api'
import type {
  QuoteRequest,
  QuoteRequestListParams,
  ParseEmailInput,
  UpdateQuoteRequestInput,
  ApproveQuoteRequestResult,
} from '@/types/quoteRequest'
import type { PaginatedResponse } from '@/types/api'

export const quoteRequestKeys = {
  all: ['quoteRequests'] as const,
  lists: () => [...quoteRequestKeys.all, 'list'] as const,
  list: (params: QuoteRequestListParams) => [...quoteRequestKeys.lists(), params] as const,
  details: () => [...quoteRequestKeys.all, 'detail'] as const,
  detail: (id: string) => [...quoteRequestKeys.details(), id] as const,
  byConversation: (conversationId: string) => [...quoteRequestKeys.all, 'conversation', conversationId] as const,
}

interface QuoteRequestsListResponse {
  success: boolean
  data: QuoteRequest[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

interface QuoteRequestEnvelope {
  success: boolean
  data: { quoteRequest: QuoteRequest }
}

interface ApproveEnvelope {
  success: boolean
  data: ApproveQuoteRequestResult
}

export function useQuoteRequests(params: QuoteRequestListParams = {}, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: quoteRequestKeys.list(params),
    queryFn: async () => {
      const response = await api.get<QuoteRequestsListResponse>('/security/quote-requests', { params })
      return {
        success: response.data.success,
        data: response.data.data,
        pagination: response.data.meta,
      } as PaginatedResponse<QuoteRequest>
    },
    enabled: options.enabled ?? true,
    // Keep current rows visible while a status-filter change refetches.
    placeholderData: keepPreviousData,
  })
}

export function useQuoteRequest(id: string) {
  return useQuery({
    queryKey: quoteRequestKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<QuoteRequestEnvelope>(`/security/quote-requests/${id}`)
      return response.data.data.quoteRequest
    },
    enabled: !!id,
  })
}

/** Find the SecurityQuoteRequest (if any) for an inbox conversation, so the inbox
 * can swap "Pass for quote" → "View quote" once it has been quoted. */
export function useQuoteRequestByConversation(conversationId: string | null | undefined) {
  return useQuery({
    queryKey: quoteRequestKeys.byConversation(conversationId ?? ''),
    queryFn: async () => {
      const response = await api.get<QuoteRequestsListResponse>('/security/quote-requests', {
        params: { conversationId, limit: 1, sortBy: 'createdAt', sortOrder: 'desc' },
      })
      return response.data.data[0] ?? null
    },
    enabled: !!conversationId,
  })
}

export function useParseEmail() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (data: ParseEmailInput) => {
      const response = await api.post<QuoteRequestEnvelope>('/security/quote-requests/parse', data)
      return response.data.data.quoteRequest
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: quoteRequestKeys.all })
    },
  })
}

export function useUpdateQuoteRequest() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateQuoteRequestInput }) => {
      const response = await api.patch<QuoteRequestEnvelope>(`/security/quote-requests/${id}`, data)
      return response.data.data.quoteRequest
    },
    onSuccess: (qr) => {
      queryClient.invalidateQueries({ queryKey: quoteRequestKeys.lists() })
      queryClient.invalidateQueries({ queryKey: quoteRequestKeys.detail(qr.id) })
    },
  })
}

export function useApproveQuoteRequest() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<ApproveEnvelope>(`/security/quote-requests/${id}/approve`)
      return response.data.data
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: quoteRequestKeys.all })
      queryClient.invalidateQueries({ queryKey: quoteRequestKeys.detail(result.quoteRequest.id) })
    },
  })
}

export function useRejectQuoteRequest() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason?: string | null }) => {
      const response = await api.post<QuoteRequestEnvelope>(`/security/quote-requests/${id}/reject`, {
        reason: reason ?? null,
      })
      return response.data.data.quoteRequest
    },
    onSuccess: (qr) => {
      queryClient.invalidateQueries({ queryKey: quoteRequestKeys.lists() })
      queryClient.invalidateQueries({ queryKey: quoteRequestKeys.detail(qr.id) })
    },
  })
}
