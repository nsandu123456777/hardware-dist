import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '@/lib/api'
import type {
  Quote,
  CreateQuoteData,
  UpdateQuoteData,
  QuoteListParams,
  PaginatedResponse,
  ApiResponse,
} from '@/types/api'
import { dealKeys } from './useDeals'

// Helper to extract error message from API errors
function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    // Check for API response error message
    const apiError = error as Error & { response?: { data?: { message?: string } } }
    return apiError.response?.data?.message || error.message
  }
  return 'An unexpected error occurred'
}

// Query keys
export const quoteKeys = {
  all: ['quotes'] as const,
  lists: () => [...quoteKeys.all, 'list'] as const,
  list: (params: QuoteListParams) => [...quoteKeys.lists(), params] as const,
  details: () => [...quoteKeys.all, 'detail'] as const,
  detail: (id: string) => [...quoteKeys.details(), id] as const,
}

// Backend response shape for quotes list (uses paginated() helper)
interface QuotesListResponse {
  success: boolean
  data: Quote[]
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
 * Fetch quotes data (shared between query and prefetch)
 */
async function fetchQuotes(params?: QuoteListParams): Promise<PaginatedResponse<Quote>> {
  const response = await api.get<QuotesListResponse>('/quotes', { params })
  return {
    success: response.data.success,
    data: response.data.data,
    pagination: response.data.meta,
  } as PaginatedResponse<Quote>
}

// Fetch quotes list
export function useQuotes(params?: QuoteListParams) {
  return useQuery({
    queryKey: quoteKeys.list(params || {}),
    queryFn: () => fetchQuotes(params),
  })
}

/**
 * prefetchQuotes - Prefetch quotes list for smoother pagination
 */
export async function prefetchQuotes(queryClient: QueryClient, params?: QuoteListParams): Promise<void> {
  await queryClient.prefetchQuery({
    queryKey: quoteKeys.list(params || {}),
    queryFn: () => fetchQuotes(params),
  })
}

// Backend response shape for quote detail
interface QuoteDetailResponse {
  success: boolean
  data: {
    quote: Quote
  }
}

// Fetch single quote
export function useQuote(id: string) {
  return useQuery({
    queryKey: quoteKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<QuoteDetailResponse>(`/quotes/${id}`)
      return response.data.data.quote
    },
    enabled: !!id,
  })
}

// Create quote
export function useCreateQuote() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateQuoteData) => {
      const response = await api.post<ApiResponse<{ quote: Quote }>>('/quotes', data)
      return response.data.data.quote
    },
    onSuccess: (quote) => {
      queryClient.invalidateQueries({ queryKey: quoteKeys.lists() })
      // R.14: a created quote can fire an email and append to the related
      // inbox thread — invalidate inbox conversations so the thread bubbles
      // to the top via the lastMessageAt sort.
      queryClient.invalidateQueries({ queryKey: ['inbox', 'conversations'] })
      // Invalidate related deal's quotes list
      if (quote.deal?.id) {
        queryClient.invalidateQueries({ queryKey: dealKeys.detail(quote.deal.id) })
      }
    },
  })
}

// Update quote
export function useUpdateQuote() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateQuoteData }) => {
      const response = await api.patch<ApiResponse<{ quote: Quote }>>(`/quotes/${id}`, data)
      return response.data.data.quote
    },
    onSuccess: (quote, { id }) => {
      queryClient.invalidateQueries({ queryKey: quoteKeys.lists() })
      queryClient.invalidateQueries({ queryKey: quoteKeys.detail(id) })
      // R.14: status updates can change which inbox chip the conversation
      // shows under — invalidate the inbox so it re-buckets and re-sorts.
      queryClient.invalidateQueries({ queryKey: ['inbox', 'conversations'] })
      // Invalidate related deal's quotes list
      if (quote.deal?.id) {
        queryClient.invalidateQueries({ queryKey: dealKeys.detail(quote.deal.id) })
      }
    },
  })
}

// Delete quote
export function useDeleteQuote() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, dealId }: { id: string; dealId?: string }) => {
      await api.delete(`/quotes/${id}`)
      return { dealId }
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: quoteKeys.lists() })
      // Invalidate related deal's quotes list
      if (result.dealId) {
        queryClient.invalidateQueries({ queryKey: dealKeys.detail(result.dealId) })
      }
    },
    onError: (error) => {
      toast.error('Failed to delete quote', {
        description: getErrorMessage(error),
      })
    },
  })
}

// Send quote options
// Supports dynamic fields: {Contact Name}, {Contact First Name}, {Contact Last Name},
// {Company Name}, {Quote Number}, {Quote Total}, {Sender Name}, {Sender Email}
export interface SendQuoteOptions {
  to?: string[]
  cc?: string[]
  bcc?: string[]
  // Email content - split into greeting, body, and signoff for flexibility
  greeting?: string // e.g., "Dear {Contact Name},"
  message?: string // Main body text
  signoff?: string // e.g., "Best regards,\n{Sender Name}"
  subject?: string
  includePublicLink?: boolean
  linkExpiresInDays?: number
}

// Send quote response
interface SendQuoteResponse {
  quote: Quote
  emailSent: boolean
  publicUrl?: string
  emailLogId?: string
}

// Send quote
export function useSendQuote() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, options }: { id: string; options?: SendQuoteOptions }) => {
      const response = await api.post<ApiResponse<SendQuoteResponse>>(`/quotes/${id}/send`, options || {})
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: quoteKeys.lists() })
      queryClient.invalidateQueries({ queryKey: quoteKeys.detail(id) })
      // R.14: sending a quote appends the outbound email to the inbox
      // thread + bumps lastMessageAt. Refresh the inbox so it bubbles up.
      queryClient.invalidateQueries({ queryKey: ['inbox', 'conversations'] })
    },
    onError: (error) => {
      toast.error('Failed to send quote', {
        description: getErrorMessage(error),
      })
    },
  })
}

// Accept quote
export function useAcceptQuote() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<ApiResponse<{ quote: Quote }>>(`/quotes/${id}/accept`)
      return response.data.data.quote
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: quoteKeys.lists() })
      queryClient.invalidateQueries({ queryKey: quoteKeys.detail(id) })
      // R.14: accept changes quote status, which changes the chip the inbox
      // thread shows under. Refresh inbox.
      queryClient.invalidateQueries({ queryKey: ['inbox', 'conversations'] })
    },
  })
}

// Reject quote
export function useRejectQuote() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<ApiResponse<{ quote: Quote }>>(`/quotes/${id}/reject`)
      return response.data.data.quote
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: quoteKeys.lists() })
      queryClient.invalidateQueries({ queryKey: quoteKeys.detail(id) })
      // R.14: reject changes quote status — refresh inbox.
      queryClient.invalidateQueries({ queryKey: ['inbox', 'conversations'] })
    },
  })
}

// Download quote PDF
export function useDownloadQuotePDF() {
  return useMutation({
    mutationFn: async ({ id, quoteNumber }: { id: string; quoteNumber: string }) => {
      const response = await api.get(`/quotes/${id}/pdf`, {
        responseType: 'blob',
      })

      // Create download link
      const blob = new Blob([response.data], { type: 'application/pdf' })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${quoteNumber}.pdf`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)

      return { success: true }
    },
    onError: (error) => {
      toast.error('Failed to download PDF', {
        description: getErrorMessage(error),
      })
    },
  })
}

// Print quote PDF (opens in new window for printing)
export function usePrintQuotePDF() {
  return useMutation({
    mutationFn: async ({ id }: { id: string }) => {
      const response = await api.get(`/quotes/${id}/pdf`, {
        responseType: 'blob',
      })

      const blob = new Blob([response.data], { type: 'application/pdf' })
      const url = window.URL.createObjectURL(blob)

      const printWindow = window.open(url, '_blank')

      if (printWindow) {
        printWindow.onload = () => {
          printWindow.print()
        }
        // Clean up blob URL after a delay to allow printing
        // We can't reliably detect when print dialog closes
        setTimeout(() => {
          window.URL.revokeObjectURL(url)
        }, 60000)
      } else {
        // Popup was blocked - clean up immediately
        window.URL.revokeObjectURL(url)
        throw new Error('Print window was blocked. Please allow popups for this site.')
      }

      return { success: true }
    },
    onError: (error) => {
      toast.error('Failed to print quote', {
        description: getErrorMessage(error),
      })
    },
  })
}

// Generate share link
export function useGenerateShareLink() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, expiresInDays }: { id: string; expiresInDays?: number }) => {
      const response = await api.post<
        ApiResponse<{
          token: string
          url: string
          expiresAt: string | null
        }>
      >(`/quotes/${id}/share`, { expiresInDays })
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: quoteKeys.detail(id) })
    },
  })
}

// Revoke share link
export function useRevokeShareLink() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/quotes/${id}/share`)
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: quoteKeys.detail(id) })
    },
  })
}
