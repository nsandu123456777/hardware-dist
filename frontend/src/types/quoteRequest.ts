import type { ContractorRoleValue } from './assignment'

export type QuoteRequestStatusValue = 'parsed' | 'reviewed' | 'quoted' | 'rejected'

export interface QuoteRequest {
  id: string
  tenantId: string
  status: QuoteRequestStatusValue
  sourceText: string
  conversationId: string | null
  messageId: string | null
  clientName: string | null
  clientEmail: string | null
  clientPhone: string | null
  personnelCount: number | null
  roleType: ContractorRoleValue | null
  hours: number | null
  startDate: string | null
  endDate: string | null
  location: string | null
  notes: string | null
  aiModel: string | null
  aiConfidence: number | null
  quoteId: string | null
  dealId: string | null
  rejectionReason: string | null
  createdBy: string
  createdAt: string
  updatedAt: string
}

export interface ParseEmailInput {
  text: string
  conversationId?: string | null
  messageId?: string | null
}

export interface UpdateQuoteRequestInput {
  clientName?: string | null
  clientEmail?: string | null
  clientPhone?: string | null
  personnelCount?: number | null
  roleType?: ContractorRoleValue | null
  hours?: number | null
  startDate?: string | null
  endDate?: string | null
  location?: string | null
  notes?: string | null
}

export interface ApproveQuoteRequestResult {
  quoteRequest: QuoteRequest
  quoteId: string
  dealId: string
}

export interface QuoteRequestListParams {
  page?: number
  limit?: number
  status?: QuoteRequestStatusValue
  conversationId?: string
  sortBy?: 'createdAt' | 'updatedAt'
  sortOrder?: 'asc' | 'desc'
}
