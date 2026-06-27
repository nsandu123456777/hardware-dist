import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type { ApiResponse } from '@/types/api'

// Re-export types from centralized locations
export type { TemplateBranding, DocumentBranding } from '@/types/branding'
export type { PDFLayout } from '@/components/quotes/types'
import type { TemplateBranding } from '@/types/branding'
import type { PDFLayout } from '@/components/quotes/types'

// ApplicableTo - determines which document types can use this template
export type ApplicableTo = 'QUOTE' | 'INVOICE' | 'BOTH'

export interface LineItemTemplate {
  productId?: string | null
  description: string
  quantity: number
  unitPrice: number
  discount: number
  taxRate: number
}

export interface QuoteTemplate {
  id: string
  name: string
  description: string | null
  applicableTo: ApplicableTo
  isDefault: boolean
  isActive: boolean
  pdfLayout: PDFLayout
  branding: TemplateBranding
  defaultTerms: string | null
  defaultNotes: string | null
  defaultValidityDays: number
  defaultCurrency: string
  defaultTaxRate: number
  defaultDiscount: number
  defaultLineItems: LineItemTemplate[]
  paymentInstructions: string | null
  usageCount: number
  createdBy: string
  createdAt: string
  updatedAt: string
  creator?: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
}

export interface CreateQuoteTemplateData {
  name: string
  description?: string | null
  applicableTo?: ApplicableTo
  isDefault?: boolean
  pdfLayout?: PDFLayout
  branding?: TemplateBranding
  defaultTerms?: string | null
  defaultNotes?: string | null
  defaultValidityDays?: number
  defaultCurrency?: string
  defaultTaxRate?: number
  defaultDiscount?: number
  defaultLineItems?: LineItemTemplate[]
  paymentInstructions?: string | null
}

export interface UpdateQuoteTemplateData extends Partial<CreateQuoteTemplateData> {
  isActive?: boolean
}

export interface QuoteTemplateListParams {
  page?: number
  limit?: number
  search?: string
  isActive?: boolean
  applicableTo?: ApplicableTo
  sortBy?: 'name' | 'createdAt' | 'updatedAt' | 'usageCount'
  sortOrder?: 'asc' | 'desc'
}

// Query keys
export const quoteTemplateKeys = {
  all: ['quote-templates'] as const,
  lists: () => [...quoteTemplateKeys.all, 'list'] as const,
  list: (params: QuoteTemplateListParams) => [...quoteTemplateKeys.lists(), params] as const,
  details: () => [...quoteTemplateKeys.all, 'detail'] as const,
  detail: (id: string) => [...quoteTemplateKeys.details(), id] as const,
  default: () => [...quoteTemplateKeys.all, 'default'] as const,
}

// Response types (uses paginated() helper)
interface TemplatesListResponse {
  success: boolean
  data: QuoteTemplate[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

interface TemplateDetailResponse {
  success: boolean
  data: {
    template: QuoteTemplate | null
  }
}

// Fetch templates list
export function useQuoteTemplates(params?: QuoteTemplateListParams) {
  return useQuery({
    queryKey: quoteTemplateKeys.list(params || {}),
    queryFn: async () => {
      const response = await api.get<TemplatesListResponse>('/quote-templates', { params })
      return {
        templates: response.data.data,
        pagination: response.data.meta,
      }
    },
  })
}

// Fetch single template
export function useQuoteTemplate(id: string) {
  return useQuery({
    queryKey: quoteTemplateKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<TemplateDetailResponse>(`/quote-templates/${id}`)
      return response.data.data.template
    },
    enabled: !!id,
  })
}

// Fetch default template
export function useDefaultQuoteTemplate() {
  return useQuery({
    queryKey: quoteTemplateKeys.default(),
    queryFn: async () => {
      const response = await api.get<TemplateDetailResponse>('/quote-templates/default')
      return response.data.data.template
    },
  })
}

// Create template
export function useCreateQuoteTemplate() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateQuoteTemplateData) => {
      const response = await api.post<ApiResponse<{ template: QuoteTemplate }>>('/quote-templates', data)
      return response.data.data.template
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: quoteTemplateKeys.lists() })
      queryClient.invalidateQueries({ queryKey: quoteTemplateKeys.default() })
    },
  })
}

// Update template
export function useUpdateQuoteTemplate() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateQuoteTemplateData }) => {
      const response = await api.patch<ApiResponse<{ template: QuoteTemplate }>>(`/quote-templates/${id}`, data)
      return response.data.data.template
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: quoteTemplateKeys.lists() })
      queryClient.invalidateQueries({ queryKey: quoteTemplateKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: quoteTemplateKeys.default() })
    },
  })
}

// Delete template
export function useDeleteQuoteTemplate() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/quote-templates/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: quoteTemplateKeys.lists() })
      queryClient.invalidateQueries({ queryKey: quoteTemplateKeys.default() })
    },
  })
}

// Duplicate template
export function useDuplicateQuoteTemplate() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const response = await api.post<ApiResponse<{ template: QuoteTemplate }>>(`/quote-templates/${id}/duplicate`, {
        name,
      })
      return response.data.data.template
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: quoteTemplateKeys.lists() })
    },
  })
}

// Set as default
export function useSetDefaultQuoteTemplate() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<ApiResponse<{ template: QuoteTemplate }>>(`/quote-templates/${id}/set-default`)
      return response.data.data.template
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: quoteTemplateKeys.lists() })
      queryClient.invalidateQueries({ queryKey: quoteTemplateKeys.default() })
    },
  })
}

// Preview PDF data - matches backend PreviewPDFInput schema
export interface PreviewPDFData {
  pdfLayout?: PDFLayout
  branding?: {
    logo?: string | null
    primaryColor?: string | null
    accentColor?: string | null
    fontFamily?: string
    companyNameOverride?: string | null
    headerText?: string | null
    footerText?: string | null
    showPageNumbers?: boolean
    showCompanyAddress?: boolean
    showWebsite?: boolean
  }
  defaultTerms?: string | null
  defaultNotes?: string | null
  defaultValidityDays?: number
  defaultCurrency?: string
  defaultTaxRate?: number
  defaultDiscount?: number
  defaultLineItems?: LineItemTemplate[]
  paymentInstructions?: string | null
}

/**
 * Download a preview PDF using template settings.
 * Generates a PDF with sample data to show exactly how the template will look.
 */
export function useDownloadQuoteTemplatePDF() {
  return useMutation({
    mutationFn: async (data: PreviewPDFData) => {
      const response = await api.post('/quote-templates/preview-pdf', data, {
        responseType: 'blob',
      })

      // Create download link
      const blob = new Blob([response.data], { type: 'application/pdf' })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'template-preview.pdf'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)

      return { success: true }
    },
  })
}

// ============================================================================
// Tenant Default Template Hooks
// These manage the tenant-level default templates for quotes and invoices
// ============================================================================

// Tenant defaults response type
export interface TenantDefaultsResponse {
  quoteDefault: QuoteTemplate | null
  invoiceDefault: QuoteTemplate | null
}

// Query keys for tenant defaults
export const tenantDefaultKeys = {
  all: ['tenant-defaults'] as const,
  templates: () => [...tenantDefaultKeys.all, 'templates'] as const,
}

// Fetch tenant's default templates for quotes and invoices
export function useTenantDefaultTemplates() {
  return useQuery({
    queryKey: tenantDefaultKeys.templates(),
    queryFn: async () => {
      const response = await api.get<ApiResponse<TenantDefaultsResponse>>('/quote-templates/defaults/tenant')
      return response.data.data
    },
  })
}

// Set tenant's default template for quotes
export function useSetTenantQuoteDefault() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (templateId: string | null) => {
      const response = await api.put<ApiResponse<{ quoteDefault: QuoteTemplate | null }>>(
        '/quote-templates/defaults/quote',
        { templateId }
      )
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: tenantDefaultKeys.templates() })
      queryClient.invalidateQueries({ queryKey: quoteTemplateKeys.lists() })
    },
  })
}

// Set tenant's default template for invoices
export function useSetTenantInvoiceDefault() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (templateId: string | null) => {
      const response = await api.put<ApiResponse<{ invoiceDefault: QuoteTemplate | null }>>(
        '/quote-templates/defaults/invoice',
        { templateId }
      )
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: tenantDefaultKeys.templates() })
      queryClient.invalidateQueries({ queryKey: quoteTemplateKeys.lists() })
    },
  })
}
