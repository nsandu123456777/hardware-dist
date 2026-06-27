import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/services/api'
import type { ApiResponse, PaginatedResponse, Contact } from '@/types/api'

export type InvoiceStatus = 'draft' | 'finalized' | 'sent' | 'paid' | 'partially_paid' | 'overdue' | 'cancelled'

export interface InvoiceLineItem {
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

export interface InvoicePayment {
  id: string
  amount: number
  method: string
  reference?: string
  notes?: string
  paidAt: string
  createdAt: string
}

export interface Invoice {
  id: string
  invoiceNumber: string
  contactId: string
  contact?: Contact
  status: InvoiceStatus
  title?: string
  dueDate?: string
  subtotal: number
  discount: number
  tax: number
  total: number
  amountPaid: number
  amountDue: number
  currency: string
  notes?: string
  terms?: string
  lineItems: InvoiceLineItem[]
  payments?: InvoicePayment[]
  vehicleId?: string
  vehicle?: {
    id: string
    year: number
    make: string
    model: string
    variant?: string
    price: number
  }
  quoteId?: string
  pdfUrl?: string
  publicToken?: string
  publicLinkExpiresAt?: string
  sentAt?: string
  finalizedAt?: string
  paidAt?: string
  cancelledAt?: string
  createdAt: string
  updatedAt: string
}

export interface CreateInvoiceInput {
  contactId: string
  title?: string
  dueDate?: string
  notes?: string
  terms?: string
  vehicleId?: string
  lineItems: Omit<InvoiceLineItem, 'id' | 'total'>[]
}

export interface RecordPaymentInput {
  amount: number
  method: string
  reference?: string
  notes?: string
  paidAt?: string
}

export interface InvoiceListParams {
  search?: string
  status?: InvoiceStatus
  contactId?: string
  vehicleId?: string
  overdue?: boolean
  offset?: number
  limit?: number
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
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

// List invoices
export function useInvoices(params: InvoiceListParams = {}) {
  return useQuery({
    queryKey: invoiceKeys.list(params),
    queryFn: async () => {
      const response = await api.get<PaginatedResponse<Invoice>>('/invoices', { params })
      return response.data
    },
  })
}

// Get single invoice
export function useInvoice(id: string) {
  return useQuery({
    queryKey: invoiceKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<ApiResponse<Invoice>>(`/invoices/${id}`)
      return response.data.data
    },
    enabled: !!id,
  })
}

// Create invoice
export function useCreateInvoice() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateInvoiceInput) => {
      const response = await api.post<ApiResponse<Invoice>>('/invoices', data)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
    },
  })
}

// Update invoice
export function useUpdateInvoice() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<CreateInvoiceInput> }) => {
      const response = await api.patch<ApiResponse<Invoice>>(`/invoices/${id}`, data)
      return response.data.data
    },
    onSuccess: (data, { id }) => {
      queryClient.setQueryData(invoiceKeys.detail(id), data)
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
    },
  })
}

// Finalize invoice
export function useFinalizeInvoice() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<ApiResponse<Invoice>>(`/invoices/${id}/finalize`)
      return response.data.data
    },
    onSuccess: (data, id) => {
      queryClient.setQueryData(invoiceKeys.detail(id), data)
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
    },
  })
}

// Send invoice
export function useSendInvoice() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<ApiResponse<Invoice>>(`/invoices/${id}/send`)
      return response.data.data
    },
    onSuccess: (data, id) => {
      queryClient.setQueryData(invoiceKeys.detail(id), data)
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
    },
  })
}

// Cancel invoice
export function useCancelInvoice() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason?: string }) => {
      const response = await api.post<ApiResponse<Invoice>>(`/invoices/${id}/cancel`, { reason })
      return response.data.data
    },
    onSuccess: (data, { id }) => {
      queryClient.setQueryData(invoiceKeys.detail(id), data)
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
    },
  })
}

// Record payment
export function useRecordPayment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ invoiceId, data }: { invoiceId: string; data: RecordPaymentInput }) => {
      const response = await api.post<ApiResponse<Invoice>>(`/invoices/${invoiceId}/payments`, data)
      return response.data.data
    },
    onSuccess: (data, { invoiceId }) => {
      queryClient.setQueryData(invoiceKeys.detail(invoiceId), data)
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
    },
  })
}

// Generate share link
export function useGenerateInvoiceShareLink() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, expiresInDays }: { id: string; expiresInDays?: number }) => {
      const response = await api.post<ApiResponse<{ publicUrl: string; expiresAt: string }>>(`/invoices/${id}/share`, {
        expiresInDays,
      })
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: invoiceKeys.detail(id) })
    },
  })
}
