import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/services/api'
import type { ApiResponse, PaginatedResponse, Contact } from '@/types/api'

export type QuoteStatus = 'draft' | 'sent' | 'viewed' | 'accepted' | 'rejected' | 'expired'

export interface QuoteLineItem {
  id?: string
  description: string
  quantity: number
  unitPrice: number
  discount?: number
  tax?: number
  total: number
  vehicleId?: string
  productId?: string
}

export interface Quote {
  id: string
  quoteNumber: string
  contactId: string
  contact?: Contact
  status: QuoteStatus
  title?: string
  validUntil?: string
  subtotal: number
  discount: number
  tax: number
  total: number
  currency: string
  notes?: string
  terms?: string
  lineItems: QuoteLineItem[]
  vehicleId?: string
  vehicle?: {
    id: string
    year: number
    make: string
    model: string
    variant?: string
    price: number
  }
  tradeInId?: string
  tradeInValue?: number
  pdfUrl?: string
  publicToken?: string
  publicLinkExpiresAt?: string
  sentAt?: string
  viewedAt?: string
  acceptedAt?: string
  rejectedAt?: string
  createdAt: string
  updatedAt: string
}

export interface CreateQuoteInput {
  contactId: string
  title?: string
  validUntil?: string
  notes?: string
  terms?: string
  vehicleId?: string
  tradeInId?: string
  tradeInValue?: number
  lineItems: Omit<QuoteLineItem, 'id' | 'total'>[]
}

export interface QuoteListParams {
  search?: string
  status?: QuoteStatus
  contactId?: string
  vehicleId?: string
  offset?: number
  limit?: number
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

// Query keys
export const quoteKeys = {
  all: ['quotes'] as const,
  lists: () => [...quoteKeys.all, 'list'] as const,
  list: (params: QuoteListParams) => [...quoteKeys.lists(), params] as const,
  details: () => [...quoteKeys.all, 'detail'] as const,
  detail: (id: string) => [...quoteKeys.details(), id] as const,
}

// List quotes
export function useQuotes(params: QuoteListParams = {}) {
  return useQuery({
    queryKey: quoteKeys.list(params),
    queryFn: async () => {
      const response = await api.get<PaginatedResponse<Quote>>('/quotes', { params })
      return response.data
    },
  })
}

// Get single quote
export function useQuote(id: string) {
  return useQuery({
    queryKey: quoteKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<ApiResponse<Quote>>(`/quotes/${id}`)
      return response.data.data
    },
    enabled: !!id,
  })
}

// Create quote
export function useCreateQuote() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateQuoteInput) => {
      const response = await api.post<ApiResponse<Quote>>('/quotes', data)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: quoteKeys.lists() })
    },
  })
}

// Update quote
export function useUpdateQuote() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<CreateQuoteInput> }) => {
      const response = await api.patch<ApiResponse<Quote>>(`/quotes/${id}`, data)
      return response.data.data
    },
    onSuccess: (data, { id }) => {
      queryClient.setQueryData(quoteKeys.detail(id), data)
      queryClient.invalidateQueries({ queryKey: quoteKeys.lists() })
    },
  })
}

// Send quote
export function useSendQuote() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<ApiResponse<Quote>>(`/quotes/${id}/send`)
      return response.data.data
    },
    onSuccess: (data, id) => {
      queryClient.setQueryData(quoteKeys.detail(id), data)
      queryClient.invalidateQueries({ queryKey: quoteKeys.lists() })
    },
  })
}

// Accept quote (internal)
export function useAcceptQuote() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<ApiResponse<Quote>>(`/quotes/${id}/accept`)
      return response.data.data
    },
    onSuccess: (data, id) => {
      queryClient.setQueryData(quoteKeys.detail(id), data)
      queryClient.invalidateQueries({ queryKey: quoteKeys.lists() })
    },
  })
}

// Convert quote to invoice
export function useConvertQuoteToInvoice() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (quoteId: string) => {
      const response = await api.post<ApiResponse<{ invoiceId: string }>>(`/quotes/${quoteId}/convert-to-invoice`)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: quoteKeys.lists() })
    },
  })
}

// Generate share link
export function useGenerateQuoteShareLink() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, expiresInDays }: { id: string; expiresInDays?: number }) => {
      const response = await api.post<ApiResponse<{ publicUrl: string; expiresAt: string }>>(`/quotes/${id}/share`, {
        expiresInDays,
      })
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: quoteKeys.detail(id) })
    },
  })
}
