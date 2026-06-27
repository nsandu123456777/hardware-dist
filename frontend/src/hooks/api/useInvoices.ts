import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '@/lib/api'
import type {
  Invoice,
  CreateInvoiceData,
  UpdateInvoiceData,
  InvoiceListParams,
  RecordPaymentData,
  SendInvoiceOptions,
  SendInvoiceResult,
  PaymentTransaction,
  ConvertQuoteToInvoiceResult,
  PaginatedResponse,
  ApiResponse,
} from '@/types/api'
import { dealKeys } from './useDeals'
import { quoteKeys } from './useQuotes'

// Helper to extract error message from API errors
function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    const apiError = error as Error & { response?: { data?: { message?: string } } }
    return apiError.response?.data?.message || error.message
  }
  return 'An unexpected error occurred'
}

// Query keys
export const invoiceKeys = {
  all: ['invoices'] as const,
  lists: () => [...invoiceKeys.all, 'list'] as const,
  list: (params: InvoiceListParams) => [...invoiceKeys.lists(), params] as const,
  details: () => [...invoiceKeys.all, 'detail'] as const,
  detail: (id: string) => [...invoiceKeys.details(), id] as const,
  payments: (id: string) => [...invoiceKeys.detail(id), 'payments'] as const,
}

// Backend response shape for invoices list (uses paginated() helper)
interface InvoicesListResponse {
  success: boolean
  data: Invoice[]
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
 * Fetch invoices data (shared between query and prefetch)
 */
async function fetchInvoices(params?: InvoiceListParams): Promise<PaginatedResponse<Invoice>> {
  const response = await api.get<InvoicesListResponse>('/invoices', { params })
  return {
    success: response.data.success,
    data: response.data.data,
    pagination: response.data.meta,
  } as PaginatedResponse<Invoice>
}

// Fetch invoices list
export function useInvoices(params?: InvoiceListParams) {
  return useQuery({
    queryKey: invoiceKeys.list(params || {}),
    queryFn: () => fetchInvoices(params),
  })
}

/**
 * prefetchInvoices - Prefetch invoices list for smoother pagination
 */
export async function prefetchInvoices(queryClient: QueryClient, params?: InvoiceListParams): Promise<void> {
  await queryClient.prefetchQuery({
    queryKey: invoiceKeys.list(params || {}),
    queryFn: () => fetchInvoices(params),
  })
}

// Backend response shape for invoice detail
interface InvoiceDetailResponse {
  success: boolean
  data: {
    invoice: Invoice
  }
}

// Fetch single invoice
export function useInvoice(id: string) {
  return useQuery({
    queryKey: invoiceKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<InvoiceDetailResponse>(`/invoices/${id}`)
      return response.data.data.invoice
    },
    enabled: !!id,
  })
}

// Create invoice
export function useCreateInvoice() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateInvoiceData) => {
      const response = await api.post<ApiResponse<{ invoice: Invoice }>>('/invoices', data)
      return response.data.data.invoice
    },
    onSuccess: (invoice) => {
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
      if (invoice.deal?.id) {
        queryClient.invalidateQueries({ queryKey: dealKeys.detail(invoice.deal.id) })
      }
    },
  })
}

// Update invoice
export function useUpdateInvoice() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateInvoiceData }) => {
      const response = await api.patch<ApiResponse<{ invoice: Invoice }>>(`/invoices/${id}`, data)
      return response.data.data.invoice
    },
    onSuccess: (invoice, { id }) => {
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
      queryClient.invalidateQueries({ queryKey: invoiceKeys.detail(id) })
      if (invoice.deal?.id) {
        queryClient.invalidateQueries({ queryKey: dealKeys.detail(invoice.deal.id) })
      }
    },
  })
}

// Delete invoice
export function useDeleteInvoice() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, dealId }: { id: string; dealId?: string }) => {
      await api.delete(`/invoices/${id}`)
      return { dealId }
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
      if (result.dealId) {
        queryClient.invalidateQueries({ queryKey: dealKeys.detail(result.dealId) })
      }
    },
    onError: (error) => {
      toast.error('Failed to delete invoice', {
        description: getErrorMessage(error),
      })
    },
  })
}

// Finalize invoice (lock and assign number)
export function useFinalizeInvoice() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<ApiResponse<{ invoice: Invoice }>>(`/invoices/${id}/finalize`)
      return response.data.data.invoice
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
      queryClient.invalidateQueries({ queryKey: invoiceKeys.detail(id) })
    },
    onError: (error) => {
      toast.error('Failed to finalize invoice', {
        description: getErrorMessage(error),
      })
    },
  })
}

// Cancel invoice
export function useCancelInvoice() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<ApiResponse<{ invoice: Invoice }>>(`/invoices/${id}/cancel`)
      return response.data.data.invoice
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
      queryClient.invalidateQueries({ queryKey: invoiceKeys.detail(id) })
    },
    onError: (error) => {
      toast.error('Failed to cancel invoice', {
        description: getErrorMessage(error),
      })
    },
  })
}

// Mark invoice paid + create Job (R.12 commercial chain)
export interface MarkInvoicePaidResult {
  jobId: string
  jobName: string
  stageId: string
}

export function useMarkInvoicePaid() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<ApiResponse<{ job: MarkInvoicePaidResult }>>(`/invoices/${id}/mark-paid`)
      return response.data.data.job
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
      queryClient.invalidateQueries({ queryKey: invoiceKeys.detail(id) })
    },
    onError: (error) => {
      toast.error('Failed to mark invoice paid', {
        description: getErrorMessage(error),
      })
    },
  })
}

// Send invoice
export function useSendInvoice() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, options }: { id: string; options?: SendInvoiceOptions }) => {
      const response = await api.post<ApiResponse<SendInvoiceResult>>(`/invoices/${id}/send`, options || {})
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
      queryClient.invalidateQueries({ queryKey: invoiceKeys.detail(id) })
    },
    onError: (error) => {
      toast.error('Failed to send invoice', {
        description: getErrorMessage(error),
      })
    },
  })
}

// Record payment
export function useRecordPayment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ invoiceId, data }: { invoiceId: string; data: RecordPaymentData }) => {
      const response = await api.post<ApiResponse<{ payment: PaymentTransaction }>>(
        `/invoices/${invoiceId}/payments`,
        data
      )
      return response.data.data.payment
    },
    onSuccess: (_, { invoiceId }) => {
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
      queryClient.invalidateQueries({ queryKey: invoiceKeys.detail(invoiceId) })
      queryClient.invalidateQueries({ queryKey: invoiceKeys.payments(invoiceId) })
    },
    onError: (error) => {
      toast.error('Failed to record payment', {
        description: getErrorMessage(error),
      })
    },
  })
}

// Get payments for invoice
export function useInvoicePayments(invoiceId: string) {
  return useQuery({
    queryKey: invoiceKeys.payments(invoiceId),
    queryFn: async () => {
      const response = await api.get<ApiResponse<{ payments: PaymentTransaction[] }>>(`/invoices/${invoiceId}/payments`)
      return response.data.data.payments
    },
    enabled: !!invoiceId,
  })
}

// Delete payment
export function useDeletePayment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ invoiceId, paymentId }: { invoiceId: string; paymentId: string }) => {
      await api.delete(`/invoices/${invoiceId}/payments/${paymentId}`)
      return { invoiceId }
    },
    onSuccess: ({ invoiceId }) => {
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
      queryClient.invalidateQueries({ queryKey: invoiceKeys.detail(invoiceId) })
      queryClient.invalidateQueries({ queryKey: invoiceKeys.payments(invoiceId) })
    },
    onError: (error) => {
      toast.error('Failed to delete payment', {
        description: getErrorMessage(error),
      })
    },
  })
}

// Generate share link
export function useGenerateInvoiceShareLink() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, expiresInDays }: { id: string; expiresInDays?: number }) => {
      const response = await api.post<ApiResponse<{ token: string }>>(`/invoices/${id}/share`, {
        expiresInDays,
      })
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: invoiceKeys.detail(id) })
    },
  })
}

// Revoke share link
export function useRevokeInvoiceShareLink() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/invoices/${id}/share`)
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: invoiceKeys.detail(id) })
    },
  })
}

// Download invoice PDF
export function useDownloadInvoicePDF() {
  return useMutation({
    mutationFn: async ({ id, invoiceNumber }: { id: string; invoiceNumber: string }) => {
      const response = await api.get(`/invoices/${id}/pdf`, {
        responseType: 'blob',
      })

      const blob = new Blob([response.data], { type: 'application/pdf' })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${invoiceNumber}.pdf`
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

// Print invoice PDF
export function usePrintInvoicePDF() {
  return useMutation({
    mutationFn: async ({ id }: { id: string }) => {
      const response = await api.get(`/invoices/${id}/pdf`, {
        responseType: 'blob',
      })

      const blob = new Blob([response.data], { type: 'application/pdf' })
      const url = window.URL.createObjectURL(blob)

      const printWindow = window.open(url, '_blank')

      if (printWindow) {
        printWindow.onload = () => {
          printWindow.print()
        }
        setTimeout(() => {
          window.URL.revokeObjectURL(url)
        }, 60000)
      } else {
        window.URL.revokeObjectURL(url)
        throw new Error('Print window was blocked. Please allow popups for this site.')
      }

      return { success: true }
    },
    onError: (error) => {
      toast.error('Failed to print invoice', {
        description: getErrorMessage(error),
      })
    },
  })
}

// Convert quote to invoice
export function useConvertQuoteToInvoice() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (quoteId: string) => {
      const response = await api.post<ApiResponse<ConvertQuoteToInvoiceResult>>(`/quotes/${quoteId}/convert-to-invoice`)
      return response.data.data
    },
    onSuccess: (result, quoteId) => {
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
      queryClient.invalidateQueries({ queryKey: quoteKeys.lists() })
      queryClient.invalidateQueries({ queryKey: quoteKeys.detail(quoteId) })
      toast.success(`Invoice ${result.invoiceNumber} created`, {
        description: 'Quote has been converted to an invoice.',
      })
    },
    onError: (error) => {
      toast.error('Failed to convert quote to invoice', {
        description: getErrorMessage(error),
      })
    },
  })
}
