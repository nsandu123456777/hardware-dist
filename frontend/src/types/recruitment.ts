// Recruitment domain types — Phase R.4
//
// Mirrors backend/src/modules/recruitment-candidates/recruitment-candidates.schema.ts.
// Kept narrow and read-mostly; mutation inputs are inlined in the hooks.

export const RECRUITMENT_CANDIDATE_STATUSES = [
  'pending_review',
  'flagged_for_review',
  'rejected',
  'called_in',
  'do_not_use',
  'awaiting_assessment',
  'grouped',
  'assessment_booked',
  'passed_assessment',
] as const

export type RecruitmentCandidateStatus = (typeof RECRUITMENT_CANDIDATE_STATUSES)[number]

export const RECRUITMENT_STATUS_LABEL: Record<RecruitmentCandidateStatus, string> = {
  pending_review: 'Pending Review',
  flagged_for_review: 'Flagged',
  rejected: 'Rejected',
  called_in: 'Called In',
  do_not_use: 'Do Not Use',
  awaiting_assessment: 'Awaiting Assessment',
  grouped: 'Grouped',
  assessment_booked: 'Booked',
  passed_assessment: 'Passed Assessment',
}

export type ChecklistVerdict = 'passed' | 'flagged' | 'rejected'

export interface ChecklistCriterionResult {
  key: string
  label: string
  pass: boolean
  reason: string
  value: unknown
}

export interface ChecklistEvaluation {
  criteria: ChecklistCriterionResult[]
  passedCount: number
  totalCount: number
  verdict: ChecklistVerdict
}

// Canonical extracted-data shape produced by the R.3 parser. All leaves are
// nullable since the parser explicitly emits null for unfilled fields.
export interface ExtractedRecruitmentData {
  identity: {
    fullName: string | null
    idNumber: string | null
    passportNumber: string | null
    dateOfBirth: string | null
    nationality: string | null
    email: string | null
    phone: string | null
    address: string | null
  }
  training: {
    facility: string | null
    completionDate: string | null
    psiraGrade: 'A' | 'B' | 'C' | 'D' | 'E' | null
    psiraNumber: string | null
    firearmCompetency: { present: boolean; type: string | null; expiryDate: string | null } | null
    firstAid: { level: string | null; expiryDate: string | null } | null
    defensiveDriving: boolean | null
    otherCertifications: string[]
  }
  medical: {
    certificateIssuedDate: string | null
    expiryDate: string | null
    visionStatus: string | null
    fitnessClearance: boolean | null
  }
  background: {
    references: Array<{ name: string; contact: string | null }>
    previousSecurityEmployment: string | null
    languagesSpoken: string[]
  }
  documents: {
    idDocumentPresent: boolean
    trainingCertificatesCount: number
    medicalCertificatePresent: boolean
    referenceLettersCount: number
    totalCount: number
  }
  // R.4: added during parse — duplicates identity.{email,phone} so the
  // checklist evaluator's `contact.*` lookups read the same data.
  contact?: {
    email: string | null
    phone: string | null
  }
}

export interface RecruitmentCandidate {
  id: string
  tenantId: string
  status: RecruitmentCandidateStatus
  statusChangedAt: string
  statusChangedBy: string | null
  email: string
  fullName: string
  phone: string | null
  contactId: string | null
  sourceConversationId: string | null
  sourceMessageId: string | null
  extractedData: ExtractedRecruitmentData | null
  aiModel: string | null
  aiConfidence: number | null
  checklistResult: ChecklistCriterionResult[] | null
  checklistScore: number | null
  rejectionReason: string | null
  doNotUseReason: string | null
  promotedContractorProfileId: string | null
  promotedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface RecruitmentStatusHistoryEntry {
  id: string
  fromStatus: RecruitmentCandidateStatus | null
  toStatus: RecruitmentCandidateStatus
  changedBy: string
  changedAt: string
  notes: string | null
}

export interface RecruitmentEmail {
  id: string
  tenantId: string
  candidateId: string
  groupId: string | null
  templateKey: string
  toEmail: string
  fromEmail: string
  subject: string
  body: string
  renderedBy: string
  createdAt: string
}

export interface ParseCandidateResult {
  candidate: RecruitmentCandidate
  evaluation: ChecklistEvaluation
  aiModel: string
  aiConfidence: number
  warnings: string[]
}

export interface CandidateListParams {
  page?: number
  limit?: number
  status?: RecruitmentCandidateStatus
  search?: string
  sourceConversationId?: string
  sortBy?: 'createdAt' | 'statusChangedAt' | 'fullName' | 'checklistScore'
  sortOrder?: 'asc' | 'desc'
}
