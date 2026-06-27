// Flattened Contact + ContractorProfile view returned by /security/contractors.
// Matches ContractorResponse on the backend.

export type PsiraGrade = 'A' | 'B' | 'C' | 'D' | 'E'

export interface ContractorDocument {
  label: string
  url: string
}

export interface ContractorBranchRef {
  id: string
  name: string
  code: string
}

// Phase 8.5 — calculated operational status. Mirrors backend
// ContractorStatusInfo. Order of meaning:
//   off_roster > on_duty > booked > available
export type ContractorStatusValue = 'available' | 'on_duty' | 'booked' | 'off_roster'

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
  currentAssignment: ContractorStatusAssignmentPreview | null
  nextAssignmentStart: string | null
  totalUpcoming: number
}

// Phase 8.5 — grouped assignment buckets returned by
// GET /security/contractors/:id/assignments.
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
  // R.12 — firearm allocated to this assignment, if any
  firearm: { firearmId: string; make: string; model: string; serialNumber: string } | null
}

export interface ContractorAssignmentsResponse {
  current: ContractorAssignmentRow[]
  upcoming: ContractorAssignmentRow[]
  history: {
    items: ContractorAssignmentRow[]
    page: number
    limit: number
    total: number
  }
}

// Phase R.6 — recruitment lineage surfaced on the contractor detail response
// when the contractor was promoted from a passed_assessment candidate.
// Detail endpoint only; the list endpoint omits this field.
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

export interface Contractor {
  id: string // ContractorProfile.id
  contactId: string
  tenantId: string

  // Identity
  firstName: string
  lastName: string
  email: string | null
  phone: string | null
  mobile: string | null
  primaryBranchId: string | null
  primaryBranch: ContractorBranchRef | null

  // Certifications
  psiraGrade: PsiraGrade | null
  psiraNumber: string | null
  firearmCompetent: boolean
  firstAidCertified: boolean
  defensiveDriving: boolean

  // R.13 compliance expiries (ISO strings)
  psiraExpiryAt: string | null
  firearmCompetencyExpiryAt: string | null
  firstAidExpiryAt: string | null
  medicalExpiryAt: string | null
  idDocumentExpiryAt: string | null
  driversLicenseExpiryAt: string | null
  idNumber: string | null
  dateOfBirth: string | null

  // Misc
  documents: ContractorDocument[]
  notes: string | null
  active: boolean

  createdAt: string
  updatedAt: string

  // Phase 8.5 — calculated server-side. Always present on responses.
  status: ContractorStatusInfo

  // Phase R.6 — present only on the detail endpoint and only when promoted
  // via the recruitment workflow. Undefined on list responses; null on detail
  // responses for manually-added contractors.
  recruitmentSource?: ContractorRecruitmentSource | null
}

export interface CreateContractorInput {
  firstName: string
  lastName: string
  email?: string | null
  phone?: string | null
  mobile?: string | null
  primaryBranchId?: string | null
  psiraGrade?: PsiraGrade | null
  psiraNumber?: string | null
  firearmCompetent?: boolean
  firstAidCertified?: boolean
  defensiveDriving?: boolean
  documents?: ContractorDocument[]
  notes?: string | null
  active?: boolean
  // R.13 compliance expiries (ISO strings)
  psiraExpiryAt?: string | null
  firearmCompetencyExpiryAt?: string | null
  firstAidExpiryAt?: string | null
  medicalExpiryAt?: string | null
  idDocumentExpiryAt?: string | null
  driversLicenseExpiryAt?: string | null
  idNumber?: string | null
  dateOfBirth?: string | null
}

export type UpdateContractorInput = Partial<CreateContractorInput>

export interface ContractorListParams {
  page?: number
  limit?: number
  search?: string
  psiraGrade?: PsiraGrade
  firearmCompetent?: boolean
  firstAidCertified?: boolean
  defensiveDriving?: boolean
  active?: boolean
  primaryBranchId?: string
  sortBy?: 'createdAt' | 'firstName' | 'lastName' | 'psiraGrade'
  sortOrder?: 'asc' | 'desc'
}
