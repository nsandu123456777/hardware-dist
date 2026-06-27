import { useQuery, useMutation } from '@tanstack/react-query'
import type { Invoice } from '@/types/api'

// Public invoice API client - uses raw fetch since it doesn't need auth
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000'

// Query keys
export const publicInvoiceKeys = {
  all: ['public-invoices'] as const,
  details: () => [...publicInvoiceKeys.all, 'detail'] as const,
  detail: (token: string) => [...publicInvoiceKeys.details(), token] as const,
}

// Response types
interface PublicInvoiceResponse {
  success: boolean
  data: {
    invoice: Invoice
  }
}

interface PublicInvoiceErrorResponse {
  success: boolean
  error: string
  details?: Record<string, string[]>
}

// Fetch public invoice by token
export function usePublicInvoice(token: string) {
  return useQuery({
    queryKey: publicInvoiceKeys.detail(token),
    queryFn: async () => {
      const response = await fetch(`${API_URL}/public/i/${token}`)

      if (!response.ok) {
        const errorData = (await response.json()) as PublicInvoiceErrorResponse
        throw new Error(errorData.error || 'Invoice not found or link has expired')
      }

      const data = (await response.json()) as PublicInvoiceResponse
      return data.data.invoice
    },
    enabled: !!token,
    retry: false,
    staleTime: 5 * 60 * 1000,
  })
}

// Download public invoice PDF
export function useDownloadPublicInvoicePDF() {
  return useMutation({
    mutationFn: async ({ token, invoiceNumber }: { token: string; invoiceNumber: string }) => {
      const response = await fetch(`${API_URL}/public/i/${token}/pdf`)

      if (!response.ok) {
        throw new Error('Failed to download PDF')
      }

      const blob = await response.blob()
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
  })
}

// Initiate payment for public invoice
interface InitiatePaymentResponse {
  success: boolean
  data?: {
    url: string
    provider: string
  }
  error?: string
}

export function useInitiatePayment() {
  return useMutation({
    mutationFn: async (token: string) => {
      const response = await fetch(`${API_URL}/public/i/${token}/pay`, {
        method: 'POST',
      })

      const data = (await response.json()) as InitiatePaymentResponse

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to initiate payment')
      }

      return data.data!
    },
  })
}
