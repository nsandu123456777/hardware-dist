import { z } from 'zod'

// Mirror the Prisma RecruitmentCandidateStatus enum. Inline so the schema
// layer doesn't depend on Prisma's generated types.
export const recruitmentCandidateStatusSchema = z.enum([
  'pending_review',
  'flagged_for_review',
  'rejected',
  'called_in',
  'do_not_use',
  'awaiting_assessment',
  'grouped',
  'assessment_booked',
  'passed_assessment',
])
export type RecruitmentCandidateStatusValue = z.infer<typeof recruitmentCandidateStatusSchema>

// Extracted data — kept as z.unknown() at the API boundary so R.3's parser
// (which evolves) can write any shape; the evaluator enforces structure at
// read time. Tighten when the parser contract stabilises.
const extractedDataSchema = z.record(z.string(), z.unknown())

export const createCandidateSchema = z.object({
  email: z.string().email(),
  fullName: z.string().min(1).max(200),
  phone: z.string().max(50).optional().nullable(),
  extractedData: extractedDataSchema.optional().nullable(),
  sourceConversationId: z.string().uuid().optional().nullable(),
  sourceMessageId: z.string().uuid().optional().nullable(),
})
export type CreateCandidateInput = z.infer<typeof createCandidateSchema>

export const updateCandidateSchema = z.object({
  email: z.string().email().optional(),
  fullName: z.string().min(1).max(200).optional(),
  phone: z.string().max(50).optional().nullable(),
  extractedData: extractedDataSchema.optional().nullable(),
  // Operator override of the checklist result (used when they manually fix a
  // criterion outcome before transitioning). Re-running evaluate() overwrites.
  checklistResult: z.array(z.unknown()).optional().nullable(),
  checklistScore: z.number().int().min(0).max(12).optional().nullable(),
  rejectionReason: z.string().max(2000).optional().nullable(),
  doNotUseReason: z.string().max(2000).optional().nullable(),
})
export type UpdateCandidateInput = z.infer<typeof updateCandidateSchema>

export const transitionCandidateSchema = z.object({
  toStatus: recruitmentCandidateStatusSchema,
  notes: z.string().max(2000).optional().nullable(),
})
export type TransitionCandidateInput = z.infer<typeof transitionCandidateSchema>

export const listCandidatesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: recruitmentCandidateStatusSchema.optional(),
  search: z.string().optional(),
  // R.4: lets the inbox lookup an existing candidate for a conversation so the
  // header can switch the button from "Parse Candidate" to "View Candidate".
  sourceConversationId: z.string().uuid().optional(),
  sortBy: z.enum(['createdAt', 'statusChangedAt', 'fullName', 'checklistScore']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
})
export type ListCandidatesQuery = z.infer<typeof listCandidatesQuerySchema>

// R.4: parse a conversation's PDF packet into a candidate row. The cacheKey
// short-circuits to the seeded demo data; without it the parser hits Claude.
export const parseConversationSchema = z.object({
  conversationId: z.string().uuid(),
  cacheKey: z.string().min(1).max(200).optional(),
})
export type ParseConversationInput = z.infer<typeof parseConversationSchema>

// API-facing response shape. Dates as ISO strings; relations flattened to
// scalars where possible (the operator UI fetches separately if they need
// deep context).
export interface CandidateResponse {
  id: string
  tenantId: string
  status: RecruitmentCandidateStatusValue
  statusChangedAt: string
  statusChangedBy: string | null
  email: string
  fullName: string
  phone: string | null
  contactId: string | null
  sourceConversationId: string | null
  sourceMessageId: string | null
  extractedData: unknown
  aiModel: string | null
  aiConfidence: number | null
  checklistResult: unknown
  checklistScore: number | null
  rejectionReason: string | null
  doNotUseReason: string | null
  promotedContractorProfileId: string | null
  promotedAt: string | null
  createdAt: string
  updatedAt: string
}
