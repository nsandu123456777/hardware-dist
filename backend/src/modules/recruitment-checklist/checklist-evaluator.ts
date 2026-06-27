// checklist-evaluator.ts — Phase R.2
//
// Pure evaluator for the 12-criterion recruitment checklist. No I/O except
// the one DB lookup for the "not in do-not-use" criterion. The evaluator
// takes the candidate's extractedData (and the criteria config seeded via
// provisioning) and returns the per-criterion result plus a verdict.
//
// Used by:
//   - POST /v1/recruitment/candidates/:id/evaluate (manual re-evaluate)
//   - R.3 PDF parser (auto-evaluate after parse)
//
// Verdict rules (mirror RECRUITMENT_DESIGN.md):
//   - All 12 pass               → 'passed'
//   - Exactly 11 of 12 pass     → 'flagged'
//   - 10 or fewer pass          → 'rejected'

import { prisma } from '../../config/index.js'

// ----- Public types ----------------------------------------------------

export type ChecklistVerdict = 'passed' | 'flagged' | 'rejected'

export interface ChecklistCriterion {
  id: string
  key: string
  label: string
  description: string
  required: boolean
}

export interface CriterionResult {
  key: string
  label: string
  pass: boolean
  reason: string
  // Raw value extracted from the candidate data that drove the decision —
  // useful for debugging in the UI ("we read training.psiraGrade = 'D'").
  value: unknown
}

export interface ChecklistEvaluation {
  criteria: CriterionResult[]
  passedCount: number
  totalCount: number
  verdict: ChecklistVerdict
}

// Shape of the extracted candidate data the evaluator expects. All fields are
// optional — the evaluator handles missing data by failing the relevant
// criterion with a clear reason. Phase R.3 will produce this shape from the
// PDF parser; for now it's also the contract for manually-edited extractedData.
export interface ExtractedCandidateData {
  identity?: {
    fullName?: string | null
    dateOfBirth?: string | null // ISO date
    idNumber?: string | null
  }
  contact?: {
    email?: string | null
    phone?: string | null
  }
  training?: {
    facility?: string | null
    psiraGrade?: 'A' | 'B' | 'C' | 'D' | 'E' | null
    psiraNumber?: string | null
    completionDate?: string | null // ISO date
    firearmCompetency?: { issued?: string | null; expiryDate?: string | null } | null
    firstAid?: { issued?: string | null; expiryDate?: string | null } | null
  }
  medical?: {
    issued?: string | null
    expiryDate?: string | null
  }
  documents?: {
    idDocumentPresent?: boolean | null
    totalCount?: number | null
  }
  background?: {
    references?: Array<{ name?: string; phone?: string; relation?: string }> | null
  }
}

export interface EvaluatorOptions {
  /** Tenant scope for the do-not-use lookup. Required. */
  tenantId: string
  /** Exclude this candidate's own row from the do-not-use check (so re-evaluating doesn't false-positive on self). */
  excludeCandidateId?: string
  /** Override "now" for deterministic tests. Defaults to new Date(). */
  now?: Date
}

// ----- Per-criterion checks --------------------------------------------

// Hard-coded for the demo. Phase R.7 will let the operator manage this list.
const APPROVED_FACILITIES: string[] = [
  'NSA Training Academy',
  'Brakpan Training Centre',
  'Magaliesberg Tactical Academy',
  'Vanderbijlpark Security School',
  'Sandton Security Institute',
]

const FIVE_YEARS_MS = 5 * 365 * 24 * 60 * 60 * 1000
const TWENTY_ONE_YEARS_MS = 21 * 365 * 24 * 60 * 60 * 1000

function pass(key: string, label: string, reason: string, value: unknown): CriterionResult {
  return { key, label, pass: true, reason, value }
}
function fail(key: string, label: string, reason: string, value: unknown): CriterionResult {
  return { key, label, pass: false, reason, value }
}

function checkTrainingFacility(data: ExtractedCandidateData, c: ChecklistCriterion): CriterionResult {
  const facility = data.training?.facility ?? null
  if (!facility) return fail(c.key, c.label, 'No training facility specified', facility)
  if (!APPROVED_FACILITIES.includes(facility)) {
    return fail(c.key, c.label, `'${facility}' is not on the NSA approved list`, facility)
  }
  return pass(c.key, c.label, `Facility '${facility}' is approved`, facility)
}

function checkPsiraGrade(data: ExtractedCandidateData, c: ChecklistCriterion): CriterionResult {
  const grade = data.training?.psiraGrade ?? null
  if (!grade) return fail(c.key, c.label, 'No PSIRA grade specified', grade)
  if (!['A', 'B', 'C'].includes(grade)) {
    return fail(c.key, c.label, `Grade '${grade}' is below minimum (C, B, or A required)`, grade)
  }
  return pass(c.key, c.label, `Grade ${grade}`, grade)
}

function checkFirearmCompetency(data: ExtractedCandidateData, c: ChecklistCriterion, now: Date): CriterionResult {
  const fc = data.training?.firearmCompetency ?? null
  if (!fc) return fail(c.key, c.label, 'No firearm competency on file', fc)
  // Unspecified expiry counts as valid for demo (treat as a non-expiring cert).
  if (!fc.expiryDate) return pass(c.key, c.label, 'Firearm competency on file (no expiry)', fc)
  const expiry = new Date(fc.expiryDate)
  if (Number.isNaN(expiry.getTime())) {
    return fail(c.key, c.label, `Invalid expiry date '${fc.expiryDate}'`, fc.expiryDate)
  }
  if (expiry.getTime() <= now.getTime()) {
    return fail(c.key, c.label, `Firearm competency expired on ${fc.expiryDate}`, fc.expiryDate)
  }
  return pass(c.key, c.label, `Valid until ${fc.expiryDate}`, fc.expiryDate)
}

function checkFirstAid(data: ExtractedCandidateData, c: ChecklistCriterion, now: Date): CriterionResult {
  const fa = data.training?.firstAid ?? null
  const expiry = fa?.expiryDate ?? null
  if (!expiry) return fail(c.key, c.label, 'No first aid certification expiry on file', expiry)
  const d = new Date(expiry)
  if (Number.isNaN(d.getTime())) return fail(c.key, c.label, `Invalid expiry date '${expiry}'`, expiry)
  if (d.getTime() <= now.getTime()) {
    return fail(c.key, c.label, `First aid expired on ${expiry}`, expiry)
  }
  return pass(c.key, c.label, `Valid until ${expiry}`, expiry)
}

function checkMedical(data: ExtractedCandidateData, c: ChecklistCriterion, now: Date): CriterionResult {
  const expiry = data.medical?.expiryDate ?? null
  if (!expiry) return fail(c.key, c.label, 'No medical certificate expiry on file', expiry)
  const d = new Date(expiry)
  if (Number.isNaN(d.getTime())) return fail(c.key, c.label, `Invalid expiry date '${expiry}'`, expiry)
  if (d.getTime() <= now.getTime()) {
    return fail(c.key, c.label, `Medical expired on ${expiry}`, expiry)
  }
  return pass(c.key, c.label, `Valid until ${expiry}`, expiry)
}

function checkAge(data: ExtractedCandidateData, c: ChecklistCriterion, now: Date): CriterionResult {
  const dob = data.identity?.dateOfBirth ?? null
  if (!dob) return fail(c.key, c.label, 'No date of birth on file', dob)
  const d = new Date(dob)
  if (Number.isNaN(d.getTime())) return fail(c.key, c.label, `Invalid date of birth '${dob}'`, dob)
  const ageMs = now.getTime() - d.getTime()
  if (ageMs < TWENTY_ONE_YEARS_MS) {
    const years = Math.floor(ageMs / (365.25 * 24 * 60 * 60 * 1000))
    return fail(c.key, c.label, `Candidate is ${years}; minimum is 21`, dob)
  }
  return pass(c.key, c.label, `Candidate is 21 or older`, dob)
}

function checkIdDocument(data: ExtractedCandidateData, c: ChecklistCriterion): CriterionResult {
  const present = data.documents?.idDocumentPresent ?? false
  if (!present) return fail(c.key, c.label, 'ID document not in packet', present)
  return pass(c.key, c.label, 'ID document present', present)
}

function checkReferences(data: ExtractedCandidateData, c: ChecklistCriterion): CriterionResult {
  const refs = data.background?.references ?? []
  if (refs.length < 2) return fail(c.key, c.label, `${refs.length} reference(s); 2 required`, refs.length)
  return pass(c.key, c.label, `${refs.length} references`, refs.length)
}

function checkTrainingRecency(data: ExtractedCandidateData, c: ChecklistCriterion, now: Date): CriterionResult {
  const completion = data.training?.completionDate ?? null
  if (!completion) return fail(c.key, c.label, 'No training completion date on file', completion)
  const d = new Date(completion)
  if (Number.isNaN(d.getTime())) {
    return fail(c.key, c.label, `Invalid completion date '${completion}'`, completion)
  }
  if (now.getTime() - d.getTime() > FIVE_YEARS_MS) {
    return fail(c.key, c.label, `Training completed ${completion}, more than 5 years ago`, completion)
  }
  return pass(c.key, c.label, `Completed ${completion}`, completion)
}

function checkContactDetails(data: ExtractedCandidateData, c: ChecklistCriterion): CriterionResult {
  const email = data.contact?.email ?? null
  const phone = data.contact?.phone ?? null
  if (!email || !phone) {
    return fail(c.key, c.label, `Missing ${!email ? 'email' : 'phone'}`, { email, phone })
  }
  return pass(c.key, c.label, 'Email and phone present', { email, phone })
}

function checkDocumentCount(data: ExtractedCandidateData, c: ChecklistCriterion): CriterionResult {
  const count = data.documents?.totalCount ?? 0
  if (count < 2) return fail(c.key, c.label, `${count} document(s); 2 required`, count)
  return pass(c.key, c.label, `${count} documents`, count)
}

async function checkNotInDoNotUse(
  email: string | null | undefined,
  c: ChecklistCriterion,
  tenantId: string,
  excludeCandidateId?: string
): Promise<CriterionResult> {
  if (!email) return fail(c.key, c.label, 'No email — cannot check do-not-use list', email)
  const match = await prisma.recruitmentCandidate.findFirst({
    where: {
      tenantId,
      email,
      status: 'do_not_use',
      ...(excludeCandidateId ? { id: { not: excludeCandidateId } } : {}),
    },
    select: { id: true },
  })
  if (match) {
    return fail(c.key, c.label, 'Email matches a candidate previously marked do-not-use', email)
  }
  return pass(c.key, c.label, 'Not on do-not-use list', email)
}

// ----- Verdict + entry point ------------------------------------------

export function deriveVerdict(passedCount: number, totalCount: number): ChecklistVerdict {
  if (passedCount === totalCount) return 'passed'
  if (passedCount === totalCount - 1) return 'flagged'
  return 'rejected'
}

/**
 * Evaluate `data` against `criteria`. Order of the returned `criteria` array
 * matches the input order (so the UI can render rows in the configured
 * sequence). Unknown criterion keys produce a pass:false result with a
 * clear reason — better than silently dropping them.
 */
export async function evaluateChecklist(
  data: ExtractedCandidateData,
  criteria: ChecklistCriterion[],
  options: EvaluatorOptions
): Promise<ChecklistEvaluation> {
  const now = options.now ?? new Date()
  const results: CriterionResult[] = []

  for (const c of criteria) {
    let r: CriterionResult
    switch (c.key) {
      case 'training_facility_approved':
        r = checkTrainingFacility(data, c)
        break
      case 'psira_grade_minimum_c':
        r = checkPsiraGrade(data, c)
        break
      case 'firearm_competency_valid':
        r = checkFirearmCompetency(data, c, now)
        break
      case 'first_aid_not_expired':
        r = checkFirstAid(data, c, now)
        break
      case 'medical_not_expired':
        r = checkMedical(data, c, now)
        break
      case 'age_21_or_older':
        r = checkAge(data, c, now)
        break
      case 'id_document_present':
        r = checkIdDocument(data, c)
        break
      case 'references_minimum_2':
        r = checkReferences(data, c)
        break
      case 'training_within_5_years':
        r = checkTrainingRecency(data, c, now)
        break
      case 'contact_details_present':
        r = checkContactDetails(data, c)
        break
      case 'documents_minimum_2':
        r = checkDocumentCount(data, c)
        break
      case 'not_in_do_not_use':
        r = await checkNotInDoNotUse(data.contact?.email ?? null, c, options.tenantId, options.excludeCandidateId)
        break
      default:
        r = fail(c.key, c.label, `Unknown criterion key '${c.key}' — evaluator has no implementation`, null)
    }
    results.push(r)
  }

  const passedCount = results.filter((r) => r.pass).length
  const totalCount = results.length
  return {
    criteria: results,
    passedCount,
    totalCount,
    verdict: deriveVerdict(passedCount, totalCount),
  }
}

// Re-export so callers can spread the constant when seeding mock data.
export const APPROVED_TRAINING_FACILITIES = APPROVED_FACILITIES
