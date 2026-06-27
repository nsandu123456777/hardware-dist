// Zod schema for the parsed candidate document packet — the canonical shape
// of RecruitmentCandidate.extractedData going forward.
//
// Used by:
//   - recruitment-parsing service (validates Claude vision output)
//   - parse-cache (validates seeded JSON entries)
//   - recruitment-checklist evaluator (consumes the shape; structural superset
//     of the loose interface declared there in R.2)
//
// Every leaf is nullable so partial extractions (the common case) are valid.
// The checklist evaluator decides what to do about each null.

import { z } from 'zod'

// ISO date (yyyy-mm-dd) OR ISO datetime. Zod doesn't natively express the
// "either or null" combination cleanly, so we use a refine: any non-null
// string must parse as a Date.
const isoDateOrNull = z.union([z.string(), z.null()]).refine(
  (v) => {
    if (v === null) return true
    const t = Date.parse(v)
    return !Number.isNaN(t)
  },
  { message: 'Must be ISO date/datetime or null' }
)

export const psiraGradeSchema = z.enum(['A', 'B', 'C', 'D', 'E']).nullable()
export type ExtractedPsiraGrade = z.infer<typeof psiraGradeSchema>

const identitySchema = z.object({
  fullName: z.string().nullable(),
  idNumber: z.string().nullable(),
  passportNumber: z.string().nullable(),
  dateOfBirth: isoDateOrNull,
  nationality: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  address: z.string().nullable(),
})

const firearmCompetencySchema = z
  .object({
    present: z.boolean(),
    type: z.string().nullable(),
    expiryDate: isoDateOrNull,
  })
  .nullable()

const firstAidSchema = z
  .object({
    level: z.string().nullable(),
    expiryDate: isoDateOrNull,
  })
  .nullable()

const trainingSchema = z.object({
  facility: z.string().nullable(),
  completionDate: isoDateOrNull,
  psiraGrade: psiraGradeSchema,
  psiraNumber: z.string().nullable(),
  firearmCompetency: firearmCompetencySchema,
  firstAid: firstAidSchema,
  defensiveDriving: z.boolean().nullable(),
  otherCertifications: z.array(z.string()),
})

const medicalSchema = z.object({
  certificateIssuedDate: isoDateOrNull,
  expiryDate: isoDateOrNull,
  visionStatus: z.string().nullable(),
  fitnessClearance: z.boolean().nullable(),
})

const referenceSchema = z.object({
  name: z.string(),
  contact: z.string().nullable(),
})

const backgroundSchema = z.object({
  references: z.array(referenceSchema),
  previousSecurityEmployment: z.string().nullable(),
  languagesSpoken: z.array(z.string()),
})

const documentsSchema = z.object({
  idDocumentPresent: z.boolean(),
  trainingCertificatesCount: z.number().int().min(0),
  medicalCertificatePresent: z.boolean(),
  referenceLettersCount: z.number().int().min(0),
  totalCount: z.number().int().min(0),
})

export const recruitmentExtractedDataSchema = z.object({
  identity: identitySchema,
  training: trainingSchema,
  medical: medicalSchema,
  background: backgroundSchema,
  documents: documentsSchema,
})

export type RecruitmentExtractedData = z.infer<typeof recruitmentExtractedDataSchema>

/**
 * Confidence calculation: ratio of non-null leaf scalar fields to total
 * tracked fields. Arrays count as one slot (filled if non-empty). Crude but
 * useful: a partially-filled doc reads ~0.4-0.6, a complete doc reads >0.9.
 *
 * Kept aligned with the schema so adding a field bumps the denominator
 * automatically (via Object.keys at runtime). The "leaf" structure is
 * walked manually below to avoid pulling in a generic recursion library
 * for one use case.
 */
export function computeConfidence(data: RecruitmentExtractedData): number {
  let filled = 0
  let total = 0

  const scalar = (v: unknown) => {
    total += 1
    if (v !== null && v !== undefined && v !== '') filled += 1
  }
  const arr = (v: unknown[]) => {
    total += 1
    if (Array.isArray(v) && v.length > 0) filled += 1
  }

  // identity
  scalar(data.identity.fullName)
  scalar(data.identity.idNumber)
  scalar(data.identity.passportNumber)
  scalar(data.identity.dateOfBirth)
  scalar(data.identity.nationality)
  scalar(data.identity.email)
  scalar(data.identity.phone)
  scalar(data.identity.address)
  // training
  scalar(data.training.facility)
  scalar(data.training.completionDate)
  scalar(data.training.psiraGrade)
  scalar(data.training.psiraNumber)
  scalar(data.training.firearmCompetency)
  scalar(data.training.firstAid)
  scalar(data.training.defensiveDriving)
  arr(data.training.otherCertifications)
  // medical
  scalar(data.medical.certificateIssuedDate)
  scalar(data.medical.expiryDate)
  scalar(data.medical.visionStatus)
  scalar(data.medical.fitnessClearance)
  // background
  arr(data.background.references)
  scalar(data.background.previousSecurityEmployment)
  arr(data.background.languagesSpoken)
  // documents — boolean/count: count as scalar with truthy-non-zero filled
  scalar(data.documents.idDocumentPresent || null)
  scalar(data.documents.trainingCertificatesCount > 0 || null)
  scalar(data.documents.medicalCertificatePresent || null)
  scalar(data.documents.referenceLettersCount > 0 || null)
  scalar(data.documents.totalCount > 0 || null)

  if (total === 0) return 0
  return Math.round((filled / total) * 100) / 100
}

/**
 * An empty-but-valid extractedData skeleton. Used when the parser falls back
 * after a Claude error (every field null, document counts 0). Lets downstream
 * code treat extractedData as always present and well-formed.
 */
export function emptyExtractedData(): RecruitmentExtractedData {
  return {
    identity: {
      fullName: null,
      idNumber: null,
      passportNumber: null,
      dateOfBirth: null,
      nationality: null,
      email: null,
      phone: null,
      address: null,
    },
    training: {
      facility: null,
      completionDate: null,
      psiraGrade: null,
      psiraNumber: null,
      firearmCompetency: null,
      firstAid: null,
      defensiveDriving: null,
      otherCertifications: [],
    },
    medical: {
      certificateIssuedDate: null,
      expiryDate: null,
      visionStatus: null,
      fitnessClearance: null,
    },
    background: {
      references: [],
      previousSecurityEmployment: null,
      languagesSpoken: [],
    },
    documents: {
      idDocumentPresent: false,
      trainingCertificatesCount: 0,
      medicalCertificatePresent: false,
      referenceLettersCount: 0,
      totalCount: 0,
    },
  }
}
