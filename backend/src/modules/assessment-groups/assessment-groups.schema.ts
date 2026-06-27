import { z } from 'zod'

export const assessmentGroupStatusSchema = z.enum([
  'forming',
  'range_contacted',
  'date_selected',
  'confirmed',
  'completed',
  'cancelled',
])
export type AssessmentGroupStatusValue = z.infer<typeof assessmentGroupStatusSchema>

export const assessmentOutcomeSchema = z.enum(['pending', 'passed', 'failed'])
export type AssessmentOutcomeValue = z.infer<typeof assessmentOutcomeSchema>

// Group size is fixed at 6 by the demo design (matches NSA shooting-range
// capacity). Phase R.5 might want to let operators size groups dynamically,
// at which point widen this — keep 6 as the default min/max.
export const GROUP_SIZE = 6

export const formGroupSchema = z.object({
  candidateIds: z.array(z.string().uuid()).length(GROUP_SIZE),
  // Optional explicit range. When omitted, round-robin selects.
  shootingRangeId: z.string().uuid().optional(),
})
export type FormGroupInput = z.infer<typeof formGroupSchema>

export const recordRangeResponseSchema = z.object({
  // ISO datetime strings — range typically proposes 2–4 dates.
  proposedDates: z.array(z.string().datetime()).min(1).max(10),
})
export type RecordRangeResponseInput = z.infer<typeof recordRangeResponseSchema>

export const selectDateSchema = z.object({
  selectedDate: z.string().datetime(),
})
export type SelectDateInput = z.infer<typeof selectDateSchema>

export const recordOutcomesSchema = z.object({
  outcomes: z
    .array(
      z.object({
        candidateId: z.string().uuid(),
        outcome: z.enum(['passed', 'failed']),
        notes: z.string().max(2000).optional().nullable(),
      })
    )
    .min(1),
})
export type RecordOutcomesInput = z.infer<typeof recordOutcomesSchema>

export const cancelGroupSchema = z.object({
  reason: z.string().max(2000).optional(),
})
export type CancelGroupInput = z.infer<typeof cancelGroupSchema>

export const listGroupsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: assessmentGroupStatusSchema.optional(),
  sortBy: z.enum(['createdAt', 'groupNumber', 'selectedDate']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
})
export type ListGroupsQuery = z.infer<typeof listGroupsQuerySchema>

export interface GroupMemberResponse {
  id: string
  candidateId: string
  candidateName: string
  candidateEmail: string
  outcome: AssessmentOutcomeValue
  outcomeNotes: string | null
  recordedAt: string | null
  recordedBy: string | null
}

export interface GroupResponse {
  id: string
  tenantId: string
  groupNumber: number
  status: AssessmentGroupStatusValue
  proposedDates: string[] | null
  selectedDate: string | null
  shootingRangeId: string | null
  shootingRangeName: string | null
  members: GroupMemberResponse[]
  createdBy: string
  createdAt: string
  updatedAt: string
  completedAt: string | null
}

// Returned from record-outcomes. Includes which candidates were promoted and
// any per-candidate warnings (e.g. missing PSIRA grade — flagged but not
// blocking, per the R.2 architectural call).
export interface OutcomeRecordingResult {
  group: GroupResponse
  promotions: Array<{
    candidateId: string
    contractorProfileId: string
    contactId: string
    warnings: string[]
  }>
  failures: Array<{
    candidateId: string
    reason: string
  }>
}
