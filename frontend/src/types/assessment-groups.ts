// Assessment group + member domain types — Phase R.5.
//
// Mirrors backend/src/modules/assessment-groups/assessment-groups.schema.ts.
// Mutation inputs are inlined in the hooks; this file is the read shape.

export const ASSESSMENT_GROUP_STATUSES = [
  'forming',
  'range_contacted',
  'date_selected',
  'confirmed',
  'completed',
  'cancelled',
] as const

export type AssessmentGroupStatus = (typeof ASSESSMENT_GROUP_STATUSES)[number]

export const ASSESSMENT_GROUP_STATUS_LABEL: Record<AssessmentGroupStatus, string> = {
  forming: 'Forming',
  range_contacted: 'Range Contacted',
  date_selected: 'Date Selected',
  confirmed: 'Confirmed',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export type AssessmentOutcome = 'pending' | 'passed' | 'failed'

// Fixed batch size — backend enforces exactly 6 via formGroupSchema.
export const GROUP_SIZE = 6

export interface AssessmentGroupMember {
  id: string
  candidateId: string
  candidateName: string
  candidateEmail: string
  outcome: AssessmentOutcome
  outcomeNotes: string | null
  recordedAt: string | null
  recordedBy: string | null
}

export interface AssessmentGroup {
  id: string
  tenantId: string
  groupNumber: number
  status: AssessmentGroupStatus
  proposedDates: string[] | null
  selectedDate: string | null
  shootingRangeId: string | null
  shootingRangeName: string | null
  members: AssessmentGroupMember[]
  createdBy: string
  createdAt: string
  updatedAt: string
  completedAt: string | null
}

export interface AssessmentGroupListParams {
  page?: number
  limit?: number
  status?: AssessmentGroupStatus
  sortBy?: 'createdAt' | 'groupNumber' | 'selectedDate'
  sortOrder?: 'asc' | 'desc'
}

export interface OutcomeInput {
  candidateId: string
  outcome: 'passed' | 'failed'
  notes?: string | null
}

export interface OutcomeRecordingResult {
  group: AssessmentGroup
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
