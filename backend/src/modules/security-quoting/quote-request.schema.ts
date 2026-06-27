import { z } from 'zod'
import { contractorRoleSchema } from '../security-assignments/security-assignments.schema.js'

export const quoteRequestStatusSchema = z.enum(['parsed', 'reviewed', 'quoted', 'rejected'])
export type QuoteRequestStatusValue = z.infer<typeof quoteRequestStatusSchema>

// Valid status transitions. quoted + rejected are terminal.
// reviewed is a silent stop on the path to quoted — entered when the operator
// edits parsed fields (so we know the data has been validated by a human).
export const QUOTE_REQUEST_TRANSITIONS: Record<QuoteRequestStatusValue, QuoteRequestStatusValue[]> = {
  parsed: ['reviewed', 'quoted', 'rejected'],
  reviewed: ['quoted', 'rejected'],
  quoted: [],
  rejected: [],
}

const dateString = z
  .string()
  .refine((s) => !Number.isNaN(Date.parse(s)), { message: 'Must be a valid ISO-8601 datetime' })

// POST /security/quote-requests/parse — body
export const parseEmailSchema = z.object({
  text: z.string().min(1, 'text is required').max(20_000),
  conversationId: z.string().uuid().optional().nullable(),
  messageId: z.string().uuid().optional().nullable(),
})
export type ParseEmailInput = z.infer<typeof parseEmailSchema>

// PATCH /security/quote-requests/:id — operator edits
export const updateQuoteRequestSchema = z.object({
  clientName: z.string().max(200).optional().nullable(),
  clientEmail: z.string().email().optional().nullable(),
  clientPhone: z.string().max(50).optional().nullable(),
  personnelCount: z.number().int().min(1).optional().nullable(),
  roleType: contractorRoleSchema.optional().nullable(),
  hours: z.number().int().min(1).optional().nullable(),
  startDate: dateString.optional().nullable(),
  endDate: dateString.optional().nullable(),
  location: z.string().max(500).optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
})
export type UpdateQuoteRequestInput = z.infer<typeof updateQuoteRequestSchema>

// POST /security/quote-requests/:id/reject
export const rejectQuoteRequestSchema = z.object({
  reason: z.string().max(2000).optional().nullable(),
})
export type RejectQuoteRequestInput = z.infer<typeof rejectQuoteRequestSchema>

// GET /security/quote-requests — query
export const listQuoteRequestsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: quoteRequestStatusSchema.optional(),
  conversationId: z.string().uuid().optional(),
  sortBy: z.enum(['createdAt', 'updatedAt']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
})
export type ListQuoteRequestsQuery = z.infer<typeof listQuoteRequestsQuerySchema>

// Response shape — flattened, matches the frontend's QuoteRequest type.
export interface QuoteRequestResponse {
  id: string
  tenantId: string
  status: QuoteRequestStatusValue
  // Source
  sourceText: string
  conversationId: string | null
  messageId: string | null
  // Parsed fields
  clientName: string | null
  clientEmail: string | null
  clientPhone: string | null
  personnelCount: number | null
  roleType: string | null
  hours: number | null
  startDate: string | null
  endDate: string | null
  location: string | null
  notes: string | null
  // AI metadata
  aiModel: string | null
  aiConfidence: number | null
  // Workflow links
  quoteId: string | null
  dealId: string | null
  rejectionReason: string | null
  // Audit
  createdBy: string
  createdAt: string
  updatedAt: string
}
