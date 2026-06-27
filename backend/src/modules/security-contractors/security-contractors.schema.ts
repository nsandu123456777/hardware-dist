import { z } from 'zod'

// Mirror the Prisma enums in zod. Kept inline so the schema layer is
// self-contained and decoupled from Prisma's generated types.
export const psiraGradeSchema = z.enum(['A', 'B', 'C', 'D', 'E'])
export type PsiraGrade = z.infer<typeof psiraGradeSchema>

// One element of the documents JSON array stored on ContractorProfile.documents.
// Demo only — real document upload pipeline ships post-demo.
export const contractorDocumentSchema = z.object({
  label: z.string().min(1).max(200),
  url: z.string().url(),
})
export type ContractorDocument = z.infer<typeof contractorDocumentSchema>

const baseContractorFields = {
  // Contact-side fields
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  email: z.string().email().optional().nullable(),
  phone: z.string().max(50).optional().nullable(),
  mobile: z.string().max(50).optional().nullable(),
  primaryBranchId: z.string().uuid().optional().nullable(),
  // ContractorProfile-side fields
  psiraGrade: psiraGradeSchema.optional().nullable(),
  psiraNumber: z.string().max(50).optional().nullable(),
  firearmCompetent: z.boolean().optional(),
  firstAidCertified: z.boolean().optional(),
  defensiveDriving: z.boolean().optional(),
  documents: z.array(contractorDocumentSchema).optional(),
  notes: z.string().max(2000).optional().nullable(),
  active: z.boolean().optional(),
  // R.13 compliance expiries (ISO date strings)
  psiraExpiryAt: z.string().datetime({ offset: true }).or(z.string().date()).optional().nullable(),
  firearmCompetencyExpiryAt: z.string().datetime({ offset: true }).or(z.string().date()).optional().nullable(),
  firstAidExpiryAt: z.string().datetime({ offset: true }).or(z.string().date()).optional().nullable(),
  medicalExpiryAt: z.string().datetime({ offset: true }).or(z.string().date()).optional().nullable(),
  idDocumentExpiryAt: z.string().datetime({ offset: true }).or(z.string().date()).optional().nullable(),
  driversLicenseExpiryAt: z.string().datetime({ offset: true }).or(z.string().date()).optional().nullable(),
  idNumber: z.string().max(50).optional().nullable(),
  dateOfBirth: z.string().datetime({ offset: true }).or(z.string().date()).optional().nullable(),
}

export const createContractorSchema = z.object(baseContractorFields)
export type CreateContractorInput = z.infer<typeof createContractorSchema>

export const updateContractorSchema = createContractorSchema.partial()
export type UpdateContractorInput = z.infer<typeof updateContractorSchema>

// Reusable boolean-from-query-string coercer. Accepts 'true'/'false',
// passes booleans through untouched, leaves undefined alone.
const boolFromQuery = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .optional()
  .transform((v) => (v === undefined ? undefined : v === true || v === 'true'))

export const listContractorsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  psiraGrade: psiraGradeSchema.optional(),
  firearmCompetent: boolFromQuery,
  firstAidCertified: boolFromQuery,
  defensiveDriving: boolFromQuery,
  active: boolFromQuery,
  primaryBranchId: z.string().uuid().optional(),
  sortBy: z.enum(['createdAt', 'lastName', 'firstName', 'psiraGrade']).default('lastName'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
})
export type ListContractorsQuery = z.infer<typeof listContractorsQuerySchema>

// Phase 8.5 — calculated operational status for a contractor. Drives both the
// detail-page badge and the list-page pill. Computed server-side from
// (contractor.active, current assignments, upcoming assignments). Order of
// precedence: off_roster > on_duty > booked > available.
export type ContractorStatusValue = 'available' | 'on_duty' | 'booked' | 'off_roster'

// Light-weight assignment preview embedded on contractor status so the badge
// can say "On duty at <job>" without a second round-trip.
export interface ContractorStatusAssignmentPreview {
  id: string
  dealId: string
  dealName: string
  role: string
  startAt: string
  endAt: string
  status: string
  isOverride: boolean
}

export interface ContractorStatusInfo {
  status: ContractorStatusValue
  /** When status is on_duty, the on_site assignment driving it. Otherwise the
   * first time-active assignment in the current bucket, or null. */
  currentAssignment: ContractorStatusAssignmentPreview | null
  /** ISO of the earliest upcoming assignment.startAt, or null when none. */
  nextAssignmentStart: string | null
  /** Count of future (startAt > now) assignments in non-terminal status. */
  totalUpcoming: number
}

// Phase R.6 — recruitment lineage surfaced on the contractor detail response
// when ContractorProfile.recruitmentSource is set (i.e. promoted from a
// passed_assessment candidate). Detail endpoint only — the list endpoint
// omits this to keep the bulk fetch cheap.
export interface ContractorRecruitmentSource {
  candidateId: string
  candidateFullName: string
  promotedAt: string
  assessmentGroup: {
    id: string
    groupNumber: number
    selectedDate: string | null
    shootingRangeName: string | null
  } | null
}

// Response shape: flattened Contact + ContractorProfile view for frontend
// convenience. The frontend doesn't need to know there are two tables.
export interface ContractorResponse {
  id: string // ContractorProfile.id
  contactId: string
  tenantId: string

  // Contact fields
  firstName: string
  lastName: string
  email: string | null
  phone: string | null
  mobile: string | null
  primaryBranchId: string | null
  primaryBranch: { id: string; name: string; code: string } | null

  // ContractorProfile fields
  psiraGrade: PsiraGrade | null
  psiraNumber: string | null
  firearmCompetent: boolean
  firstAidCertified: boolean
  defensiveDriving: boolean
  documents: ContractorDocument[]
  notes: string | null
  active: boolean

  // R.13 compliance expiries (ISO strings)
  psiraExpiryAt: string | null
  firearmCompetencyExpiryAt: string | null
  firstAidExpiryAt: string | null
  medicalExpiryAt: string | null
  idDocumentExpiryAt: string | null
  driversLicenseExpiryAt: string | null
  idNumber: string | null
  dateOfBirth: string | null

  // Audit
  createdAt: string
  updatedAt: string

  // Phase 8.5 — computed operational status. Included on every contractor
  // response so the list page can render status pills without an N+1 cascade.
  status: ContractorStatusInfo

  // Phase R.6 — present only on the detail endpoint and only when the
  // contractor was promoted from a recruitment candidate. Omitted from list
  // responses to keep the bulk query cheap.
  recruitmentSource?: ContractorRecruitmentSource | null
}

// Phase 8.5 — paged list-of-assignments response for a single contractor.
// Grouped into three operational buckets so the UI doesn't have to re-sort.
export interface ContractorAssignmentsResponse {
  /** Active right now: status='on_site' OR (assigned/confirmed AND startAt <= now < endAt). */
  current: ContractorAssignmentRow[]
  /** Scheduled for the future: status in {assigned, confirmed} AND startAt > now. */
  upcoming: ContractorAssignmentRow[]
  /** Finished or cancelled, OR endAt has passed. Paginated. */
  history: {
    items: ContractorAssignmentRow[]
    page: number
    limit: number
    total: number
  }
}

export interface ContractorAssignmentRow {
  id: string
  dealId: string
  dealName: string
  dealStageName: string
  dealStageColor: string | null
  role: string
  startAt: string
  endAt: string
  status: string
  notes: string | null
  isOverride: boolean
  overrideReason: string | null
  slotIndex: number | null
  // R.12 — firearm currently allocated to this assignment, if any
  firearm: { firearmId: string; make: string; model: string; serialNumber: string } | null
}

export const contractorAssignmentsQuerySchema = z.object({
  /** History pagination — default 1. Current and upcoming aren't paginated;
   * they're inherently small (a deployed contractor has at most a few). */
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})
export type ContractorAssignmentsQuery = z.infer<typeof contractorAssignmentsQuerySchema>
