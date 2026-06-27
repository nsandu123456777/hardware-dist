import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type {
  PartInvoice,
  PartInvoiceListParams,
  PartInvoiceSummary,
  PartInvoiceSummaryParams,
  CreatePartInvoiceInput,
} from '@/types/part-invoice'
import type { PaginatedResponse } from '@/types/api'

const PART_INVOICES_KEY = 'part-invoices'

interface PartInvoicesListResponse {
  success: boolean
  data: PartInvoice[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

export function usePartInvoices(params: PartInvoiceListParams = {}) {
  return useQuery({
    queryKey: [PART_INVOICES_KEY, params],
    queryFn: async () => {
      const response = await api.get<PartInvoicesListResponse>('/automotive/part-invoices', { params })
      return {
        success: response.data.success,
        data: response.data.data,
        pagination: response.data.meta,
      } as PaginatedResponse<PartInvoice>
    },
  })
}

export function usePartInvoice(id: string) {
  return useQuery({
    queryKey: [PART_INVOICES_KEY, id],
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: { invoice: PartInvoice } }>(
        `/automotive/part-invoices/${id}`
      )
      return response.data.data.invoice
    },
    enabled: !!id,
  })
}

export function usePartInvoiceSummary(params: PartInvoiceSummaryParams = {}) {
  return useQuery({
    queryKey: [PART_INVOICES_KEY, 'summary', params],
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: { summary: PartInvoiceSummary } }>(
        '/automotive/part-invoices/summary',
        { params }
      )
      return response.data.data.summary
    },
  })
}

export function useCreatePartInvoice() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreatePartInvoiceInput) => {
      const response = await api.post<{ success: boolean; data: { invoice: PartInvoice } }>(
        '/automotive/part-invoices',
        data
      )
      return response.data.data.invoice
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [PART_INVOICES_KEY] })
      queryClient.invalidateQueries({ queryKey: ['parts'] }) // Invalidate parts to refresh stock
    },
  })
}

export function useRecordPartInvoicePayment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, paymentMethod }: { id: string; paymentMethod: 'cash' | 'card' | 'account' }) => {
      const response = await api.post<{ success: boolean; data: { invoice: PartInvoice } }>(
        `/automotive/part-invoices/${id}/payment`,
        { paymentMethod }
      )
      return response.data.data.invoice
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: [PART_INVOICES_KEY] })
      queryClient.invalidateQueries({ queryKey: [PART_INVOICES_KEY, id] })
    },
  })
}

export function useVoidPartInvoice() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const response = await api.post<{ success: boolean; data: { invoice: PartInvoice } }>(
        `/automotive/part-invoices/${id}/void`,
        { reason }
      )
      return response.data.data.invoice
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: [PART_INVOICES_KEY] })
      queryClient.invalidateQueries({ queryKey: [PART_INVOICES_KEY, id] })
      queryClient.invalidateQueries({ queryKey: ['parts'] }) // Invalidate parts to refresh stock
    },
  })
}
