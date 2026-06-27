/**
 * Seed Recruitment Workflow Demo Data — Phase R.7.
 *
 *   Run: npx tsx scripts/seed-recruitment-data.ts
 *   Or:  npm run seed:recruitment
 *
 * Populates the NSA tenant with enough data to walk the full recruitment
 * demo end-to-end without manual creation:
 *
 *   - 40 RecruitmentCandidates spread across the 9 statuses
 *   - 5 inbox conversations on the recruitment intake (4 pre-parsed +
 *     1 unseeded for the live-parse demo moment)
 *   - 3 AssessmentGroups at distinct lifecycle stages (range_contacted,
 *     confirmed, completed). The "forming" stage is shown via the live
 *     "Form New Group" demo flow against the 6 awaiting_assessment
 *     candidates seeded here.
 *   - 6 ContractorProfile promotions on the Group D completed members
 *     (visible in /security/contractors with Recruitment History panel)
 *   - ShootingRange.lastAssignedAt updated to a recent date per range
 *
 * Strict-idempotent: re-running produces zero inserts (matched on
 * candidate email, conversation external id, group seed marker).
 *
 * Pre-req: scripts/provision-nsa-tenant.cjs has been run (creates the
 * tenant + branch + checklist + ranges).
 *
 * Companion: scripts/reset-recruitment-data.cjs wipes everything this
 * script creates, so Nick can iterate quickly during dry-runs.
 */

import 'dotenv/config'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { prisma } from '../src/config/index.js'
import { recruitmentStateService } from '../src/modules/recruitment/recruitment-state.service.js'
import {
  evaluateChecklist,
  type ChecklistCriterion,
  type ExtractedCandidateData,
} from '../src/modules/recruitment-checklist/index.js'
import {
  lookupCachedParse,
  resetParseCache,
  type RecruitmentExtractedData,
} from '../src/modules/recruitment-parsing/index.js'
import {
  renderTemplate,
  appendRecruitmentConversationMessage,
  TEMPLATE_BY_KEY,
} from '../src/modules/recruitment-emails/index.js'

// R.11: bypass the strict auto-form trigger during seed so we can curate
// groups explicitly. The auto-form module honours this env var by no-op'ing.
process.env.NSA_DISABLE_RECRUITMENT_AUTOFORM = '1'
// Prisma is imported as a value because we use Prisma.JsonNull below.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { Prisma } from '../src/generated/prisma/client.js'
import type {
  RecruitmentCandidate as _RecruitmentCandidate,
  RecruitmentCandidateStatus,
} from '../src/generated/prisma/client.js'

const TENANT_SLUG = 'nsa-security'

// Deterministic marker: anything this script creates carries an
// external_conversation_id or notes prefix so a re-run can detect and
// skip. Bumping the version forces a fresh seed cycle (used with the
// reset script).
const SEED_MARKER = 'r7-recruitment-demo-v1'

// All seeded candidate emails share this domain so the reset script can
// find them with one LIKE clause.
const EMAIL_DOMAIN = '@example.co.za'

const NOW = new Date()
const MS_PER_DAY = 24 * 60 * 60 * 1000

function daysAgo(days: number, jitterDays = 0): Date {
  const j = jitterDays > 0 ? (Math.random() * 2 - 1) * jitterDays : 0
  return new Date(NOW.getTime() - (days + j) * MS_PER_DAY)
}

function daysFromNow(days: number, jitterDays = 0): Date {
  const j = jitterDays > 0 ? (Math.random() * 2 - 1) * jitterDays : 0
  return new Date(NOW.getTime() + (days + j) * MS_PER_DAY)
}

// ============ Inline candidate data helpers ============

interface InlineCandidate {
  fullName: string
  emailLocal: string
  phone: string
  idNumber: string
  dateOfBirth: string
  address: string
  facility: string
  psiraGrade: 'A' | 'B' | 'C'
  psiraNumber: string
  firearmType: string
  firearmExpiry: string
  firstAidLevel: string
  firstAidExpiry: string
  medicalIssued: string
  medicalExpiry: string
  completionDate: string
  references: { name: string; contact: string }[]
  languages: string[]
  prevEmployment: string
}

// Produce the canonical extractedData shape for an inline (non-cache)
// candidate. Always produces a 12/12-passing profile — the state-machine
// walker decides which transitions to actually run.
function buildPassingExtractedData(c: InlineCandidate): RecruitmentExtractedData {
  return {
    identity: {
      fullName: c.fullName,
      idNumber: c.idNumber,
      passportNumber: null,
      dateOfBirth: c.dateOfBirth,
      nationality: 'South African',
      email: `${c.emailLocal}${EMAIL_DOMAIN}`,
      phone: c.phone,
      address: c.address,
    },
    training: {
      facility: c.facility,
      completionDate: c.completionDate,
      psiraGrade: c.psiraGrade,
      psiraNumber: c.psiraNumber,
      firearmCompetency: {
        present: true,
        type: c.firearmType,
        expiryDate: c.firearmExpiry,
      },
      firstAid: {
        level: c.firstAidLevel,
        expiryDate: c.firstAidExpiry,
      },
      defensiveDriving: true,
      otherCertifications: [],
    },
    medical: {
      certificateIssuedDate: c.medicalIssued,
      expiryDate: c.medicalExpiry,
      visionStatus: '20/20',
      fitnessClearance: true,
    },
    background: {
      references: c.references,
      previousSecurityEmployment: c.prevEmployment,
      languagesSpoken: c.languages,
    },
    documents: {
      idDocumentPresent: true,
      trainingCertificatesCount: 3,
      medicalCertificatePresent: true,
      referenceLettersCount: c.references.length,
      totalCount: 8,
    },
  }
}

// The checklist evaluator reads contact.{email,phone}; the parser splats
// identity.* into contact.* via withContactAdapter. We do the same so
// stored extractedData passes the evaluator straight off the seed.
function withContactAdapter(data: RecruitmentExtractedData): RecruitmentExtractedData & {
  contact: { email: string | null; phone: string | null }
} {
  return {
    ...data,
    contact: {
      email: data.identity.email,
      phone: data.identity.phone,
    },
  }
}

// ============ Candidate specs ============

interface CandidateSpec {
  // Cache key — when set, extractedData is pulled from the parse cache.
  // When null, `inline` must be supplied.
  cacheKey: string | null
  inline?: InlineCandidate
  target: RecruitmentCandidateStatus
  // For do_not_use: which route the candidate took (criminal record at
  // called_in, or failed assessment at assessment_booked).
  doNotUseRoute?: 'criminal' | 'failed_assessment'
  // For rejected: the reason persisted on the candidate row.
  rejectionReason?: string
  // For grouped/assessment_booked/passed_assessment: which group they end up in.
  groupTag?: 'B' | 'C' | 'D'
  // For pending_review / flagged_for_review: how many days ago they arrived.
  arrivedDaysAgo: number
}

// Inline name pool — used for the candidates that don't draw from a cache
// entry. Each line is a single passing inline profile.
const INLINE_POOL: InlineCandidate[] = [
  {
    fullName: 'Ayesha Singh',
    emailLocal: 'ayesha.singh',
    phone: '+27 82 117 9923',
    idNumber: '9605034512081',
    dateOfBirth: '1996-05-03',
    address: '34 Hillside Road, Hillbrow, Johannesburg',
    facility: 'NSA Training Academy',
    psiraGrade: 'B',
    psiraNumber: 'PSIRA-2805031',
    firearmType: 'Handgun, Shotgun',
    firearmExpiry: '2029-05-03',
    firstAidLevel: 'Level 2',
    firstAidExpiry: '2027-04-15',
    medicalIssued: '2025-11-10',
    medicalExpiry: '2026-11-10',
    completionDate: '2024-05-03',
    references: [
      { name: 'Mr. R. Singh (Fidelity Services)', contact: '+27 11 763 9000' },
      { name: 'Ms. T. Naidoo (Imvula Quality Protection)', contact: '+27 11 779 4400' },
    ],
    languages: ['English', 'isiZulu', 'Hindi'],
    prevEmployment: 'Static guard, Fidelity Services (2022-2025).',
  },
  {
    fullName: 'Themba Sithole',
    emailLocal: 'themba.sithole',
    phone: '+27 73 224 8090',
    idNumber: '8902145623086',
    dateOfBirth: '1989-02-14',
    address: 'Erf 312, Tembisa Section H, Ekurhuleni',
    facility: 'Brakpan Training Centre',
    psiraGrade: 'B',
    psiraNumber: 'PSIRA-2402141',
    firearmType: 'Handgun',
    firearmExpiry: '2027-02-14',
    firstAidLevel: 'Level 2',
    firstAidExpiry: '2027-01-20',
    medicalIssued: '2025-09-12',
    medicalExpiry: '2026-09-12',
    completionDate: '2022-02-14',
    references: [
      { name: 'Mr. M. Khumalo (Bidvest Protea Coin)', contact: '+27 11 723 4500' },
      { name: 'Capt. S. Ndlovu (SAPS, retired)', contact: '+27 82 511 7733' },
    ],
    languages: ['English', 'isiZulu', 'Sesotho'],
    prevEmployment: 'Armed guard, Bidvest Protea Coin (2019-2024).',
  },
  {
    fullName: 'Justin Wilson',
    emailLocal: 'justin.wilson',
    phone: '+27 84 119 4477',
    idNumber: '9210015587082',
    dateOfBirth: '1992-10-01',
    address: '88 Voortrekker Road, Krugersdorp',
    facility: 'Magaliesberg Tactical Academy',
    psiraGrade: 'A',
    psiraNumber: 'PSIRA-2710011',
    firearmType: 'Handgun, Self-loading rifle',
    firearmExpiry: '2028-10-01',
    firstAidLevel: 'Level 3',
    firstAidExpiry: '2027-08-09',
    medicalIssued: '2025-10-18',
    medicalExpiry: '2026-10-18',
    completionDate: '2023-10-01',
    references: [
      { name: 'Mr. F. de Beer (Mantis Security)', contact: '+27 11 234 5678' },
      { name: 'Ms. L. Smith (ADT)', contact: '+27 11 879 7100' },
    ],
    languages: ['English', 'Afrikaans'],
    prevEmployment: 'Close protection, Mantis Security (2020-2024).',
  },
  {
    fullName: 'Khanyisile Khumalo',
    emailLocal: 'khanyisile.khumalo',
    phone: '+27 82 661 3344',
    idNumber: '9407088845087',
    dateOfBirth: '1994-07-08',
    address: 'Stand 449, KwaMashu D Section, Durban',
    facility: 'Vanderbijlpark Security School',
    psiraGrade: 'B',
    psiraNumber: 'PSIRA-2807083',
    firearmType: 'Handgun, Shotgun',
    firearmExpiry: '2029-07-08',
    firstAidLevel: 'Level 2',
    firstAidExpiry: '2027-06-19',
    medicalIssued: '2025-12-01',
    medicalExpiry: '2026-12-01',
    completionDate: '2024-07-08',
    references: [
      { name: 'Mr. T. Khumalo (Reaction Unit Durban)', contact: '+27 31 561 3300' },
      { name: 'Ms. P. Naicker (Imvula Quality Protection)', contact: '+27 31 309 7400' },
    ],
    languages: ['English', 'isiZulu'],
    prevEmployment: 'Armed reaction, Reaction Unit Durban (2022-2025).',
  },
  {
    fullName: 'Damian Reddy',
    emailLocal: 'damian.reddy',
    phone: '+27 73 442 8800',
    idNumber: '9005225512088',
    dateOfBirth: '1990-05-22',
    address: '15 Phoenix Drive, Phoenix, Durban',
    facility: 'NSA Training Academy',
    psiraGrade: 'B',
    psiraNumber: 'PSIRA-2305221',
    firearmType: 'Handgun',
    firearmExpiry: '2028-05-22',
    firstAidLevel: 'Level 2',
    firstAidExpiry: '2027-03-10',
    medicalIssued: '2025-09-30',
    medicalExpiry: '2026-09-30',
    completionDate: '2023-05-22',
    references: [
      { name: 'Mr. A. Pillay (Imvula Quality Protection)', contact: '+27 31 309 7400' },
      { name: 'Ms. R. Govender (SecureCo Durban)', contact: '+27 31 555 6677' },
    ],
    languages: ['English', 'Tamil', 'isiZulu'],
    prevEmployment: 'Static guard, Imvula Quality Protection (2021-2024).',
  },
  {
    fullName: 'Vusi Mahlangu',
    emailLocal: 'vusi.mahlangu',
    phone: '+27 84 224 5599',
    idNumber: '9303105689088',
    dateOfBirth: '1993-03-10',
    address: 'Stand 22, Daveyton Section 1, Benoni',
    facility: 'Brakpan Training Centre',
    psiraGrade: 'B',
    psiraNumber: 'PSIRA-2503103',
    firearmType: 'Handgun, Shotgun',
    firearmExpiry: '2028-03-10',
    firstAidLevel: 'Level 2',
    firstAidExpiry: '2027-02-28',
    medicalIssued: '2025-08-25',
    medicalExpiry: '2026-08-25',
    completionDate: '2023-03-10',
    references: [
      { name: 'Mr. T. Sithole (G4S)', contact: '+27 11 879 7000' },
      { name: 'Capt. M. Tshabalala (SAPS, retired)', contact: '+27 82 660 1144' },
    ],
    languages: ['English', 'isiNdebele', 'isiZulu'],
    prevEmployment: 'Armed reaction, G4S (2020-2024).',
  },
  {
    fullName: 'Sarah Pretorius',
    emailLocal: 'sarah.pretorius',
    phone: '+27 82 118 9933',
    idNumber: '9008085512089',
    dateOfBirth: '1990-08-08',
    address: '42 Hennops Street, Centurion, Pretoria',
    facility: 'Sandton Security Institute',
    psiraGrade: 'C',
    psiraNumber: 'PSIRA-2408085',
    firearmType: 'Handgun',
    firearmExpiry: '2027-08-08',
    firstAidLevel: 'Level 2',
    firstAidExpiry: '2027-05-12',
    medicalIssued: '2025-08-17',
    medicalExpiry: '2026-08-17',
    completionDate: '2022-08-08',
    references: [
      { name: 'Mr. F. Kruger (G4S)', contact: '+27 12 663 1200' },
      { name: 'Ms. M. Botha (ADT)', contact: '+27 12 663 5500' },
    ],
    languages: ['English', 'Afrikaans'],
    prevEmployment: 'Armed response supervisor, G4S (2018-2024).',
  },
  {
    fullName: 'Riaan Coetzee',
    emailLocal: 'riaan.coetzee',
    phone: '+27 73 117 6677',
    idNumber: '8506205678080',
    dateOfBirth: '1985-06-20',
    address: '7 Hertzog Avenue, Roodepoort, Johannesburg',
    facility: 'Vanderbijlpark Security School',
    psiraGrade: 'B',
    psiraNumber: 'PSIRA-2306202',
    firearmType: 'Handgun, Shotgun',
    firearmExpiry: '2028-06-20',
    firstAidLevel: 'Level 2',
    firstAidExpiry: '2027-04-05',
    medicalIssued: '2025-09-05',
    medicalExpiry: '2026-09-05',
    completionDate: '2023-06-20',
    references: [
      { name: 'Mr. C. Snyman (ADT)', contact: '+27 11 879 7100' },
      { name: 'Ms. R. de Beer (Mantis Security)', contact: '+27 11 234 5678' },
    ],
    languages: ['English', 'Afrikaans'],
    prevEmployment: 'Convoy escort, ADT (2017-2024).',
  },
  {
    fullName: 'Lindiwe Khoza',
    emailLocal: 'lindiwe.khoza',
    phone: '+27 84 117 2244',
    idNumber: '9209305545086',
    dateOfBirth: '1992-09-30',
    address: 'House 305, Soshanguve Block X, Pretoria',
    facility: 'Magaliesberg Tactical Academy',
    psiraGrade: 'A',
    psiraNumber: 'PSIRA-2509305',
    firearmType: 'Handgun, Self-loading rifle',
    firearmExpiry: '2028-09-30',
    firstAidLevel: 'Level 3',
    firstAidExpiry: '2027-07-22',
    medicalIssued: '2025-10-04',
    medicalExpiry: '2026-10-04',
    completionDate: '2023-09-30',
    references: [
      { name: 'Capt. P. Ndlovu (SAPS)', contact: '+27 12 663 7400' },
      { name: 'Ms. S. Khoza (Imvula Quality Protection)', contact: '+27 11 779 4400' },
    ],
    languages: ['English', 'isiZulu', 'Sepedi'],
    prevEmployment: 'Close protection, Imvula Quality Protection (2021-2024).',
  },
  {
    fullName: 'Carlos Adams',
    emailLocal: 'carlos.adams',
    phone: '+27 73 224 9900',
    idNumber: '8901185512082',
    dateOfBirth: '1989-01-18',
    address: '23 Atlantic Road, Mitchells Plain, Cape Town',
    facility: 'Sandton Security Institute',
    psiraGrade: 'B',
    psiraNumber: 'PSIRA-2401184',
    firearmType: 'Handgun',
    firearmExpiry: '2028-01-18',
    firstAidLevel: 'Level 2',
    firstAidExpiry: '2027-01-25',
    medicalIssued: '2025-07-22',
    medicalExpiry: '2026-07-22',
    completionDate: '2023-01-18',
    references: [
      { name: 'Mr. S. October (Coin Security)', contact: '+27 21 511 2200' },
      { name: 'Ms. P. Davids (SecureCo Cape)', contact: '+27 21 555 4400' },
    ],
    languages: ['English', 'Afrikaans', 'isiXhosa'],
    prevEmployment: 'Armed escort, Coin Security (2019-2024).',
  },
  {
    fullName: 'Mpho Sebola',
    emailLocal: 'mpho.sebola',
    phone: '+27 82 661 7788',
    idNumber: '9501264512081',
    dateOfBirth: '1995-01-26',
    address: 'Erf 89, Mabopane Block A, Pretoria',
    facility: 'NSA Training Academy',
    psiraGrade: 'B',
    psiraNumber: 'PSIRA-2901261',
    firearmType: 'Handgun, Shotgun',
    firearmExpiry: '2029-01-26',
    firstAidLevel: 'Level 2',
    firstAidExpiry: '2027-09-05',
    medicalIssued: '2025-12-08',
    medicalExpiry: '2026-12-08',
    completionDate: '2024-01-26',
    references: [
      { name: 'Mr. T. Sebola (Fidelity Services)', contact: '+27 11 763 9000' },
      { name: 'Ms. K. Mahlangu (ADT)', contact: '+27 11 879 7100' },
    ],
    languages: ['English', 'Sesotho', 'Sepedi'],
    prevEmployment: 'Static guard, Fidelity Services (2022-2025).',
  },
  {
    fullName: 'Andre van Wyk',
    emailLocal: 'andre.vanwyk',
    phone: '+27 84 332 5566',
    idNumber: '8704225612080',
    dateOfBirth: '1987-04-22',
    address: '15 De Villiers Street, Stellenbosch',
    facility: 'Magaliesberg Tactical Academy',
    psiraGrade: 'C',
    psiraNumber: 'PSIRA-2204221',
    firearmType: 'Handgun',
    firearmExpiry: '2027-04-22',
    firstAidLevel: 'Level 1',
    firstAidExpiry: '2026-12-12',
    medicalIssued: '2025-08-30',
    medicalExpiry: '2026-08-30',
    completionDate: '2022-04-22',
    references: [
      { name: 'Mr. P. Botha (ADT)', contact: '+27 21 555 1100' },
      { name: 'Ms. J. Adams (Coin Security)', contact: '+27 21 511 2200' },
    ],
    languages: ['English', 'Afrikaans'],
    prevEmployment: 'Armed response, ADT (2018-2024).',
  },
  {
    fullName: 'Nomsa Buthelezi',
    emailLocal: 'nomsa.buthelezi',
    phone: '+27 73 552 1199',
    idNumber: '9612125634082',
    dateOfBirth: '1996-12-12',
    address: 'House 211, Inanda E Section, Durban',
    facility: 'Brakpan Training Centre',
    psiraGrade: 'B',
    psiraNumber: 'PSIRA-3012121',
    firearmType: 'Handgun, Shotgun',
    firearmExpiry: '2029-12-12',
    firstAidLevel: 'Level 2',
    firstAidExpiry: '2027-10-08',
    medicalIssued: '2025-12-30',
    medicalExpiry: '2026-12-30',
    completionDate: '2024-12-12',
    references: [
      { name: 'Ms. T. Buthelezi (SecureCo Durban)', contact: '+27 31 555 6677' },
      { name: 'Mr. L. Mthembu (Imvula Quality Protection)', contact: '+27 31 309 7400' },
    ],
    languages: ['English', 'isiZulu'],
    prevEmployment: 'Casual security, family business (2022-2024).',
  },
  {
    fullName: 'Pieter Bezuidenhout',
    emailLocal: 'pieter.bezuidenhout',
    phone: '+27 82 119 5577',
    idNumber: '8911025698080',
    dateOfBirth: '1989-11-02',
    address: '7 Suikerbos Street, Akasia, Pretoria',
    facility: 'Vanderbijlpark Security School',
    psiraGrade: 'C',
    psiraNumber: 'PSIRA-2311025',
    firearmType: 'Handgun',
    firearmExpiry: '2028-11-02',
    firstAidLevel: 'Level 1',
    firstAidExpiry: '2026-11-15',
    medicalIssued: '2025-09-19',
    medicalExpiry: '2026-09-19',
    completionDate: '2023-11-02',
    references: [
      { name: 'Mr. C. Snyman (ADT)', contact: '+27 12 663 5500' },
      { name: 'Ms. R. Pretorius (Mantis Security)', contact: '+27 12 234 5678' },
    ],
    languages: ['English', 'Afrikaans'],
    prevEmployment: 'Armed reaction, ADT (2019-2024).',
  },
  {
    fullName: 'Linda Mthembu',
    emailLocal: 'linda.mthembu',
    phone: '+27 73 224 7788',
    idNumber: '9405115589087',
    dateOfBirth: '1994-05-11',
    address: 'Stand 188, Umlazi V Section, Durban',
    facility: 'NSA Training Academy',
    psiraGrade: 'A',
    psiraNumber: 'PSIRA-2805115',
    firearmType: 'Handgun, Self-loading rifle',
    firearmExpiry: '2029-05-11',
    firstAidLevel: 'Level 3',
    firstAidExpiry: '2027-08-22',
    medicalIssued: '2025-11-25',
    medicalExpiry: '2026-11-25',
    completionDate: '2024-05-11',
    references: [
      { name: 'Mr. T. Mthembu (Reaction Unit SA)', contact: '+27 31 765 9000' },
      { name: 'Brig. M. Tshabalala (SAPS, retired)', contact: '+27 82 660 1144' },
    ],
    languages: ['English', 'isiZulu', 'isiXhosa'],
    prevEmployment: 'Close protection, Reaction Unit SA (2022-2025).',
  },
  {
    fullName: 'Rashida Cassim',
    emailLocal: 'rashida.cassim',
    phone: '+27 84 117 6655',
    idNumber: '9107224578087',
    dateOfBirth: '1991-07-22',
    address: '34 Eleventh Street, Mayfair, Johannesburg',
    facility: 'Sandton Security Institute',
    psiraGrade: 'B',
    psiraNumber: 'PSIRA-2407222',
    firearmType: 'Handgun, Shotgun',
    firearmExpiry: '2028-07-22',
    firstAidLevel: 'Level 2',
    firstAidExpiry: '2027-05-19',
    medicalIssued: '2025-10-12',
    medicalExpiry: '2026-10-12',
    completionDate: '2023-07-22',
    references: [
      { name: 'Mr. F. Patel (Imvula Quality Protection)', contact: '+27 11 779 4400' },
      { name: 'Ms. A. Reddy (Fidelity Services)', contact: '+27 11 763 9000' },
    ],
    languages: ['English', 'Urdu', 'Afrikaans'],
    prevEmployment: 'Static guard, Imvula Quality Protection (2021-2024).',
  },
]

const CANDIDATES: CandidateSpec[] = [
  // ── Group D — completed assessment, promoted to manpower (6) ──────
  { cacheKey: 'candidate-lebogang-makaba', target: 'passed_assessment', groupTag: 'D', arrivedDaysAgo: 70 },
  { cacheKey: 'candidate-precious-mahlangu', target: 'passed_assessment', groupTag: 'D', arrivedDaysAgo: 68 },
  { cacheKey: 'candidate-tumi-nkosi', target: 'passed_assessment', groupTag: 'D', arrivedDaysAgo: 71 },
  { cacheKey: 'candidate-arnold-witbooi', target: 'passed_assessment', groupTag: 'D', arrivedDaysAgo: 69 },
  { cacheKey: 'candidate-anika-reddy', target: 'passed_assessment', groupTag: 'D', arrivedDaysAgo: 72 },
  { cacheKey: 'candidate-siyabonga-zwane', target: 'passed_assessment', groupTag: 'D', arrivedDaysAgo: 70 },

  // ── Group C — confirmed, 6 in assessment_booked ───────────────────
  { cacheKey: 'candidate-bertha-mokoena', target: 'assessment_booked', groupTag: 'C', arrivedDaysAgo: 38 },
  { cacheKey: 'candidate-thandi-zulu', target: 'assessment_booked', groupTag: 'C', arrivedDaysAgo: 40 },
  { cacheKey: 'candidate-rashid-naidoo', target: 'assessment_booked', groupTag: 'C', arrivedDaysAgo: 36 },
  { cacheKey: 'candidate-boitumelo-ramaphosa', target: 'assessment_booked', groupTag: 'C', arrivedDaysAgo: 35 },
  { cacheKey: 'candidate-carel-snyman', target: 'assessment_booked', groupTag: 'C', arrivedDaysAgo: 39 },
  { cacheKey: 'candidate-jacqueline-naidoo', target: 'assessment_booked', groupTag: 'C', arrivedDaysAgo: 37 },

  // ── Group B — range_contacted, 6 in grouped ────────────────────────
  { cacheKey: 'candidate-mandla-mbeki', target: 'grouped', groupTag: 'B', arrivedDaysAgo: 22 },
  { cacheKey: 'candidate-xolani-mtshali', target: 'grouped', groupTag: 'B', arrivedDaysAgo: 21 },
  { cacheKey: 'candidate-petra-davids', target: 'grouped', groupTag: 'B', arrivedDaysAgo: 23 },
  { cacheKey: 'candidate-tshepo-nkosi', target: 'grouped', groupTag: 'B', arrivedDaysAgo: 20 },
  { cacheKey: 'candidate-nathan-pillay', target: 'grouped', groupTag: 'B', arrivedDaysAgo: 22 },
  { cacheKey: 'candidate-priscilla-october', target: 'grouped', groupTag: 'B', arrivedDaysAgo: 21 },

  // ── awaiting_assessment (6) — fodder for live "Form New Group" demo ─
  { cacheKey: 'candidate-faruk-omar', target: 'awaiting_assessment', arrivedDaysAgo: 11 },
  { cacheKey: null, inline: INLINE_POOL[0], target: 'awaiting_assessment', arrivedDaysAgo: 10 }, // Ayesha
  { cacheKey: null, inline: INLINE_POOL[1], target: 'awaiting_assessment', arrivedDaysAgo: 12 }, // Themba
  { cacheKey: null, inline: INLINE_POOL[2], target: 'awaiting_assessment', arrivedDaysAgo: 9 },  // Justin
  { cacheKey: null, inline: INLINE_POOL[3], target: 'awaiting_assessment', arrivedDaysAgo: 13 }, // Khanyisile
  { cacheKey: null, inline: INLINE_POOL[4], target: 'awaiting_assessment', arrivedDaysAgo: 11 }, // Damian

  // ── called_in (5) ─────────────────────────────────────────────────
  { cacheKey: null, inline: INLINE_POOL[5], target: 'called_in', arrivedDaysAgo: 6 },  // Vusi
  { cacheKey: null, inline: INLINE_POOL[6], target: 'called_in', arrivedDaysAgo: 5 },  // Sarah Pretorius
  { cacheKey: null, inline: INLINE_POOL[7], target: 'called_in', arrivedDaysAgo: 7 },  // Riaan
  { cacheKey: null, inline: INLINE_POOL[8], target: 'called_in', arrivedDaysAgo: 4 },  // Lindiwe
  { cacheKey: null, inline: INLINE_POOL[9], target: 'called_in', arrivedDaysAgo: 6 },  // Carlos

  // ── pending_review (4) — operator-facing "new" inbound ──────────────
  // Use 2 inline + 2 cache 11/12-shape candidates (Johan + Fatima) sitting
  // unreviewed. Realistic: they were uploaded outside the parser path
  // (e.g. paper packets) and haven't been assessed yet.
  { cacheKey: null, inline: INLINE_POOL[10], target: 'pending_review', arrivedDaysAgo: 2 }, // Mpho
  { cacheKey: null, inline: INLINE_POOL[11], target: 'pending_review', arrivedDaysAgo: 1 }, // Andre
  { cacheKey: 'candidate-johan-pretorius', target: 'pending_review', arrivedDaysAgo: 3 },
  { cacheKey: 'candidate-fatima-patel', target: 'pending_review', arrivedDaysAgo: 2 },

  // ── flagged_for_review (2) — auto-evaluator flagged, awaiting decision ─
  { cacheKey: 'candidate-dewald-kruger', target: 'flagged_for_review', arrivedDaysAgo: 5 },
  { cacheKey: 'candidate-zandile-mahlatsi', target: 'flagged_for_review', arrivedDaysAgo: 4 },

  // ── rejected (3) — terminal ────────────────────────────────────────
  { cacheKey: 'candidate-sipho-dlamini', target: 'rejected', arrivedDaysAgo: 15, rejectionReason: 'Expired firearm + first aid + medical, only 1 informal reference.' },
  { cacheKey: 'candidate-moses-khoza', target: 'rejected', arrivedDaysAgo: 18, rejectionReason: 'Training facility not approved, all certifications expired.' },
  { cacheKey: 'candidate-brian-davids', target: 'rejected', arrivedDaysAgo: 12, rejectionReason: 'Under 21 (DOB 2006-08-08) and no PSIRA grade C or higher.' },

  // ── do_not_use (2) — terminal ──────────────────────────────────────
  // 1 criminal record (failed fingerprint after call-in) — uses inline data
  //   because the candidate had clean docs (passes checklist), red flag
  //   surfaced in the fingerprint check.
  { cacheKey: null, inline: INLINE_POOL[12], target: 'do_not_use', doNotUseRoute: 'criminal', arrivedDaysAgo: 25 }, // Nomsa
  // 1 failed firearm assessment — walked all the way to assessment_booked,
  //   failed the assessment, marked do_not_use.
  { cacheKey: null, inline: INLINE_POOL[13], target: 'do_not_use', doNotUseRoute: 'failed_assessment', arrivedDaysAgo: 45 }, // Pieter
]

// ============ Inbox conversation seeds ============

interface ConversationSpec {
  externalKey: string // deterministic external id for idempotency
  subject: string
  senderName: string
  senderEmail: string
  // When set, this cacheKey is used by the candidate parse — Nick clicks
  // "Parse Candidate" and the cached result is returned.
  cacheKey: string | null
  arrivedHoursAgo: number
  // When true, a RecruitmentCandidate is pre-created from this conversation
  // (status: pending_review) so the inbox shows "View Candidate" not
  // "Parse Candidate".
  preParsed: boolean
  // R.9: realistic cover-letter style body. Operator opens the conversation
  // in the inbox and reads a candidate-quality message before clicking parse.
  // Vary per candidate — tone, industry, SA-name style, years of experience.
  body: string
}

// R.11: the legacy 4 pre-parsed inbox conversations (Bertha, Thandi, Johan,
// Sipho) are removed — every candidate now has a master-thread inbound
// application via seedMasterThreadInbound, which gives them a complete
// per-candidate thread instead of a separate orphan conversation.
// Sibusiso's live-parse conversation remains because it's the only one
// without a pre-existing candidate row — it's the demo's "fresh inbound"
// moment where the operator clicks Parse Candidate.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const _REMOVED_LEGACY_INBOX: unknown[] = [
  {
    externalKey: `${SEED_MARKER}-conv-bertha`,
    subject: 'Application for security position — Bertha Mokoena',
    senderName: 'Bertha Mokoena',
    senderEmail: 'bertha.mokoena@example.co.za',
    cacheKey: 'candidate-bertha-mokoena',
    arrivedHoursAgo: 96,
    preParsed: true,
    // Strong candidate (passes 12/12). Confident tone, structured detail.
    body: [
      'Dear NSA Recruitment Office,',
      '',
      'I am writing to apply for a security operator position at NSA Security Consultants. Attached are my ID, training certificate, PSIRA card, firearm competency, medical clearance, first aid certificate and reference letters.',
      '',
      'About me:',
      '  • PSIRA Grade A (registration PSIRA-A-58102), valid through 2028',
      '  • Trained at Bidvest Protea Coin Academy in 2023',
      '  • 6 years on close protection and armed escort details (Cash-in-Transit, retail)',
      '  • Firearm competency: handgun and self-loading rifle',
      '  • Languages: English, isiZulu, Sesotho',
      '',
      'I am available for interview any weekday after 10am. Phone: +27 73 412 8809.',
      '',
      'Looking forward to hearing from you.',
      '',
      'Kind regards,',
      'Bertha Mokoena',
    ].join('\n'),
  },
  {
    externalKey: `${SEED_MARKER}-conv-thandi`,
    subject: 'Security Officer application — Thandi Zulu',
    senderName: 'Thandi Zulu',
    senderEmail: 'thandi.zulu@example.co.za',
    cacheKey: 'candidate-thandi-zulu',
    arrivedHoursAgo: 72,
    preParsed: true,
    // Strong candidate. Slightly more formal / corporate tone.
    body: [
      'Good morning,',
      '',
      'My name is Thandi Zulu. I would like to apply for a security officer position with NSA Security Consultants. I have attached my CV, PSIRA certificate, firearm competency, identity document and medical clearance for your review.',
      '',
      'Summary of credentials:',
      '  • PSIRA Grade B (PSIRA-B-93714), current to 2027',
      '  • Training: Imvula Quality Protection (2022), with refresher 2024',
      '  • 4 years experience in corporate guarding (Discovery Sandton site, 2021-2024) — promoted to shift supervisor in 2023',
      '  • Firearm competency: handgun only',
      '  • Languages: English, isiZulu, Afrikaans (conversational)',
      '',
      'I hold a clean driving record (Code 8) and am open to night shifts and weekend cover.',
      '',
      'I can be reached on +27 82 716 0241 or this email address.',
      '',
      'Sincerely,',
      'Thandi Zulu',
    ].join('\n'),
  },
  {
    externalKey: `${SEED_MARKER}-conv-johan`,
    subject: 'Application — Johan Pretorius (PSIRA Grade C)',
    senderName: 'Johan Pretorius',
    senderEmail: 'j.pretorius@example.co.za',
    cacheKey: 'candidate-johan-pretorius',
    arrivedHoursAgo: 48,
    preParsed: true,
    // Flagged-for-review candidate (11/12). Slightly less polished tone;
    // one detail in the cover letter hints at why he's borderline (Grade C
    // is below the Grade B minimum NSA wants for full-spectrum work).
    body: [
      'Hi,',
      '',
      'My name is Johan Pretorius, I am applying for a security guard job. Attached please find my PSIRA card, firearm competency, ID copy and reference letter from my previous employer.',
      '',
      'Brief details:',
      '  • PSIRA Grade C (PSIRA-C-44528) — I am hoping to upgrade to Grade B once I have the funds for the course',
      '  • Trained at Trojan Training Centre in 2021',
      '  • 3 years working in residential estate security (Pretoria East)',
      '  • Firearm competency on handgun, valid until 2026',
      '  • Languages: English, Afrikaans',
      '',
      'I am available immediately and willing to relocate within Gauteng. My phone is +27 71 833 2095.',
      '',
      'Thank you for considering my application.',
      '',
      'Regards,',
      'Johan Pretorius',
    ].join('\n'),
  },
  {
    externalKey: `${SEED_MARKER}-conv-sipho`,
    subject: 'Job application — Sipho Dlamini',
    senderName: 'Sipho Dlamini',
    senderEmail: 'sipho.dlamini@example.co.za',
    cacheKey: 'candidate-sipho-dlamini',
    arrivedHoursAgo: 120,
    preParsed: true,
    // Rejected candidate. Cover letter subtly surfaces the issues that the
    // checklist will catch: training older than 5 years, expired first aid.
    // Less structured, casual tone — signal that the application is thinner.
    body: [
      'Hello,',
      '',
      'I would like to apply for a security job at NSA. I have many years of experience and I am a hard worker. I attached my training certificate from 2017, my PSIRA card and my ID.',
      '',
      'About me:',
      '  • I did my security training at Khanya Security Training in 2017',
      '  • PSIRA Grade C, registered 2017 (PSIRA-C-12056)',
      '  • I worked at a shopping centre in Germiston for 5 years',
      '  • My first aid certificate expired last year — I can renew if needed',
      '  • Languages: English, isiZulu',
      '',
      'My phone number is +27 64 109 7733. Please let me know if you need anything else.',
      '',
      'Thanks,',
      'Sipho Dlamini',
    ].join('\n'),
  },
]

// The live-parse conversation: cacheKey=null on the conversation itself
// means the demo operator can either rely on the live Claude call OR fall
// back to the 'candidate-live-parse-fallback' cache entry if the API is
// unreachable. preParsed=false → candidate is not yet created; the
// "Parse Candidate" button is live. This is the only legacy
// externalConversationId conversation kept after R.11 — every other
// candidate has a master-thread inbound application via
// seedMasterThreadInbound.
const INBOX_CONVERSATIONS: ConversationSpec[] = [
  {
    externalKey: `${SEED_MARKER}-conv-live`,
    subject: 'Application — Sibusiso Mthembu (please review)',
    senderName: 'Sibusiso Mthembu',
    senderEmail: 'sibusiso.mthembu@example.co.za',
    cacheKey: null,
    arrivedHoursAgo: 8,
    preParsed: false,
    // Live-parse target. Top-tier candidate copy: VIP protection, multiple
    // languages, fresh certs. This is the "feels real" moment of the demo.
    body: [
      'Dear NSA Recruitment Office,',
      '',
      'My name is Sibusiso Mthembu. I would like to apply for a position as a security operator with NSA Security Consultants. Please find attached my ID, training certificate, PSIRA registration, firearm competency, medical certificate, first aid certificate and three reference letters.',
      '',
      'A quick summary of my background:',
      '  • PSIRA Grade A (PSIRA-2906171), valid through 2029',
      '  • Trained at NSA Training Academy, completed June 2024',
      '  • 8 years experience: 4 years close protection (executive details, Sandton), 4 years armed escort (Cash-in-Transit, Gauteng)',
      '  • Firearm competency: handgun, self-loading rifle, shotgun (all current)',
      '  • Additional: VIP Protection, counter-surveillance, emergency response driving',
      '  • Languages: English, isiZulu, Xhosa, Sesotho',
      '',
      'I am available for interview at your convenience. Best contact:',
      '  Phone: +27 82 707 3344',
      '  Email: sibusiso.mthembu@example.co.za',
      '',
      'Looking forward to hearing from you.',
      '',
      'Kind regards,',
      'Sibusiso Mthembu',
    ].join('\n'),
  },
]

// ============ Helpers ============

interface SeedContext {
  tenantId: string
  ownerUserId: string
  criteria: ChecklistCriterion[]
  // Stats accumulator for the final summary
  stats: {
    candidatesCreated: number
    candidatesExisting: number
    conversationsCreated: number
    conversationsExisting: number
    groupsCreated: number
    groupsExisting: number
    promotionsCreated: number
    promotionsExisting: number
    emailConnectionCreated: boolean
  }
}

// R.11: deterministic slug for cache keys + sender-name normalisation.
function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

// R.11: canonical 5-PDF attachment set for a candidate's inbound application.
// Metadata only — no binary content. The frontend MessageAttachments
// component renders chips off this shape (name + size + contentType).
function buildCandidateAttachments(fullName: string, anchorKey: string) {
  const safe = fullName.replace(/\s+/g, '_')
  return [
    {
      name: `${safe}_CV.pdf`,
      contentType: 'application/pdf',
      size: 245_760,
      key: `seed-att/${anchorKey}/cv.pdf`,
      url: '#',
    },
    {
      name: `${safe}_PSIRA_certificate.pdf`,
      contentType: 'application/pdf',
      size: 87_040,
      key: `seed-att/${anchorKey}/psira.pdf`,
      url: '#',
    },
    {
      name: `${safe}_medical_certificate.pdf`,
      contentType: 'application/pdf',
      size: 142_336,
      key: `seed-att/${anchorKey}/medical.pdf`,
      url: '#',
    },
    {
      name: `${safe}_firearm_competency.pdf`,
      contentType: 'application/pdf',
      size: 96_768,
      key: `seed-att/${anchorKey}/firearm.pdf`,
      url: '#',
    },
    {
      name: `${safe}_ID_document.pdf`,
      contentType: 'application/pdf',
      size: 38_912,
      key: `seed-att/${anchorKey}/id.pdf`,
      url: '#',
    },
  ]
}

// R.11: compose a personalised cover-letter body for a candidate's inbound
// application from their extractedData. Keeps the inbox preview varied
// across the seeded set without hand-writing 50 distinct bodies.
function composeApplicationBody(fullName: string, data: RecruitmentExtractedData): string {
  const tr = data.training
  const psira = tr?.psiraGrade ? `Grade ${tr.psiraGrade}${tr.psiraNumber ? ` (${tr.psiraNumber})` : ''}` : 'on file'
  const facility = tr?.facility ?? 'a recognised training facility'
  const completion = tr?.completionDate ? ` in ${tr.completionDate.slice(0, 4)}` : ''
  const firearm = tr?.firearmCompetency?.type ?? 'handgun'
  const firstAid = tr?.firstAid?.level ?? 'Level 2'
  const langs = (data.background?.languagesSpoken ?? []).join(', ') || 'English'
  const prev = data.background?.previousSecurityEmployment ?? 'Previous security experience available on request.'
  const refsCount = data.background?.references?.length ?? 0
  const phone = data.identity?.phone ?? 'on file'

  return [
    'Dear NSA Recruitment Office,',
    '',
    `My name is ${fullName} and I am applying for a security operator position with NSA Security Consultants. ` +
      'Please find attached my CV, PSIRA certificate, medical clearance, firearm competency and ID document for your review.',
    '',
    'Summary of credentials:',
    `  • PSIRA: ${psira}`,
    `  • Trained at ${facility}${completion}`,
    `  • Firearm competency: ${firearm}`,
    `  • First aid: ${firstAid}`,
    `  • Languages: ${langs}`,
    `  • References on file: ${refsCount}`,
    '',
    prev,
    '',
    `Best contact: ${phone}.`,
    '',
    'Looking forward to hearing from you.',
    '',
    'Kind regards,',
    fullName,
  ].join('\n')
}

function emailFor(spec: CandidateSpec): string {
  if (spec.cacheKey) {
    const cached = lookupCachedParse(spec.cacheKey)
    if (!cached) throw new Error(`Cache miss for ${spec.cacheKey}`)
    if (!cached.extractedData.identity.email) throw new Error(`Cache entry ${spec.cacheKey} has no email`)
    return cached.extractedData.identity.email
  }
  if (!spec.inline) throw new Error('Candidate spec has neither cacheKey nor inline')
  return `${spec.inline.emailLocal}${EMAIL_DOMAIN}`
}

function fullNameFor(spec: CandidateSpec): string {
  if (spec.cacheKey) {
    const cached = lookupCachedParse(spec.cacheKey)
    if (!cached) throw new Error(`Cache miss for ${spec.cacheKey}`)
    if (!cached.extractedData.identity.fullName) throw new Error(`Cache entry ${spec.cacheKey} has no fullName`)
    return cached.extractedData.identity.fullName
  }
  if (!spec.inline) throw new Error('Candidate spec has neither cacheKey nor inline')
  return spec.inline.fullName
}

function extractedDataFor(spec: CandidateSpec): RecruitmentExtractedData {
  if (spec.cacheKey) {
    const cached = lookupCachedParse(spec.cacheKey)
    if (!cached) throw new Error(`Cache miss for ${spec.cacheKey}`)
    return cached.extractedData
  }
  if (!spec.inline) throw new Error('Candidate spec has neither cacheKey nor inline')
  return buildPassingExtractedData(spec.inline)
}

function phoneFor(spec: CandidateSpec): string | null {
  if (spec.cacheKey) {
    const cached = lookupCachedParse(spec.cacheKey)
    return cached?.extractedData.identity.phone ?? null
  }
  return spec.inline?.phone ?? null
}

// ============ Phase: tenant + email connection bootstrap ============

async function resolveTenantContext(): Promise<{
  tenantId: string
  ownerUserId: string
  criteria: ChecklistCriterion[]
}> {
  const tenant = await prisma.tenant.findUnique({ where: { slug: TENANT_SLUG }, select: { id: true } })
  if (!tenant) throw new Error(`Tenant ${TENANT_SLUG} not found. Run scripts/seed-bootstrap.cjs first.`)

  const tenantUser = await prisma.tenantUser.findFirst({
    where: { tenantId: tenant.id, isOwner: true },
    orderBy: { createdAt: 'asc' },
    select: { userId: true },
  })
  if (!tenantUser) throw new Error('No owner user found for tenant. Run scripts/seed-bootstrap.cjs first.')

  const checklist = await prisma.recruitmentChecklist.findUnique({
    where: { tenantId: tenant.id },
  })
  if (!checklist) {
    throw new Error('Recruitment checklist missing. Run scripts/provision-nsa-tenant.cjs first.')
  }
  const criteria = checklist.criteria as unknown as ChecklistCriterion[]

  return { tenantId: tenant.id, ownerUserId: tenantUser.userId, criteria }
}

async function ensureRecruitmentEmailConnection(ctx: SeedContext): Promise<string> {
  const tenant = await prisma.tenant.findUnique({
    where: { id: ctx.tenantId },
    select: { settings: true },
  })
  const settings = (tenant?.settings ?? {}) as { recruitment?: { intakeEmail?: string } }
  const intakeEmail = settings.recruitment?.intakeEmail
  if (!intakeEmail) {
    throw new Error('Tenant settings missing recruitment.intakeEmail — run provision-nsa-tenant.cjs first.')
  }

  // Idempotent on (tenantId, emailAddress).
  const existing = await prisma.emailConnection.findFirst({
    where: { tenantId: ctx.tenantId, emailAddress: intakeEmail },
    select: { id: true },
  })
  if (existing) return existing.id

  const created = await prisma.emailConnection.create({
    data: {
      tenantId: ctx.tenantId,
      name: 'NSA Recruitment Intake (demo)',
      emailAddress: intakeEmail,
      provider: 'imap',
      status: 'active',
      isDefault: false,
      syncEnabled: false,
      createdBy: ctx.ownerUserId,
      scope: 'workspace',
    },
    select: { id: true },
  })
  ctx.stats.emailConnectionCreated = true
  console.log(`  email connection created: ${intakeEmail}`)
  return created.id
}

// ============ Phase: candidate creation ============

async function ensureCandidate(
  ctx: SeedContext,
  spec: CandidateSpec
): Promise<{ id: string; created: boolean }> {
  const email = emailFor(spec)
  const existing = await prisma.recruitmentCandidate.findFirst({
    where: { tenantId: ctx.tenantId, email },
    select: { id: true },
  })
  if (existing) {
    ctx.stats.candidatesExisting += 1
    return { id: existing.id, created: false }
  }

  const fullName = fullNameFor(spec)
  const phone = phoneFor(spec)
  const rawExtracted = extractedDataFor(spec)
  // Splat identity onto contact so the checklist evaluator (which reads
  // contact.email/phone) doesn't fail the contact_details_present check.
  const extractedForStore = withContactAdapter(rawExtracted)

  // Run the real evaluator so checklistResult + checklistScore are accurate.
  const evaluation = await evaluateChecklist(
    extractedForStore as ExtractedCandidateData,
    ctx.criteria,
    { tenantId: ctx.tenantId }
  )

  const createdAt = daysAgo(spec.arrivedDaysAgo, 1)
  const created = await prisma.recruitmentCandidate.create({
    data: {
      tenantId: ctx.tenantId,
      email,
      fullName,
      phone,
      extractedData: extractedForStore as unknown as Prisma.InputJsonValue,
      aiModel: spec.cacheKey ? 'claude-sonnet-4-20250514' : null,
      aiConfidence: spec.cacheKey ? lookupCachedParse(spec.cacheKey)?.aiConfidence ?? null : null,
      checklistResult: evaluation.criteria as unknown as Prisma.InputJsonValue,
      checklistScore: evaluation.passedCount,
      rejectionReason: spec.target === 'rejected' ? spec.rejectionReason ?? null : null,
      doNotUseReason: null,
      status: 'pending_review',
      statusChangedAt: createdAt,
      statusChangedBy: ctx.ownerUserId,
      createdBy: ctx.ownerUserId,
      createdAt,
    },
    select: { id: true },
  })

  // Initial history row matches the create-from-inbox-parse convention.
  await prisma.recruitmentStatusHistory.create({
    data: {
      tenantId: ctx.tenantId,
      candidateId: created.id,
      fromStatus: null,
      toStatus: 'pending_review',
      changedBy: ctx.ownerUserId,
      changedAt: createdAt,
      notes: `Demo seed (${SEED_MARKER}). Auto-evaluator verdict: ${evaluation.verdict} (${evaluation.passedCount}/${evaluation.totalCount})`,
    },
  })

  ctx.stats.candidatesCreated += 1
  return { id: created.id, created: true }
}

// ============ Phase: master-thread inbound application ============

/**
 * R.11: create the inbound application Conversation+Message on the candidate's
 * master thread (recr:candidate:{candidateId}). This is what gives the
 * candidate's thread its "complete story" — message #1 is the inbound
 * application with 5 PDF attachments, and every subsequent transition email
 * fires through the R.10 conversation bridge into the same thread.
 *
 * Idempotent: if a master-thread conversation already exists for this
 * candidate with at least one message, we skip (re-runs won't duplicate).
 */
async function seedMasterThreadInbound(
  ctx: SeedContext,
  candidateId: string,
  fullName: string,
  email: string,
  extractedData: RecruitmentExtractedData,
  arrivedAt: Date
): Promise<void> {
  const threadKey = `recr:candidate:${candidateId}`
  const existing = await prisma.conversation.findFirst({
    where: { tenantId: ctx.tenantId, emailThreadId: threadKey, deletedAt: null },
    select: { id: true, _count: { select: { messages: true } } },
  })
  if (existing && existing._count.messages > 0) {
    // Already has messages — trust the existing thread.
    return
  }

  const body = composeApplicationBody(fullName, extractedData)
  const subject = `Application — ${fullName}`

  const result = await appendRecruitmentConversationMessage({
    tenantId: ctx.tenantId,
    candidateId,
    audience: 'candidate',
    templateKey: 'recruitment_inbound_application',
    toEmail: email,
    fromEmail: email,
    subject,
    body,
    renderedBy: null,
    sentAt: arrivedAt,
    direction: 'inbound',
    extraHeaders: {
      'X-Recruitment-Inbound-Application': 'true',
      'X-Recruitment-Cache-Key': `candidate-${slugify(fullName)}`,
    },
  })

  // R.11: stamp the conversation with an inbound subject + attach 5 PDFs to
  // the inbound message. Bridge sets the master-thread subject to
  // "{name} — NSA recruitment"; for the inbound application we want
  // "Application — {name}" so the inbox preview reads like a real intake.
  await prisma.conversation.update({
    where: { id: result.conversationId },
    data: { subject, createdAt: arrivedAt },
  })

  await prisma.message.update({
    where: { id: result.messageId },
    data: {
      attachments: buildCandidateAttachments(fullName, candidateId) as unknown as Prisma.InputJsonValue,
    },
  })

  // R.11 (revised): intentionally leave candidate.sourceConversationId
  // unset. The inbox UI shows "Parse Candidate" on any recruitment
  // conversation without a linked candidate; clicking Parse finds the
  // seeded candidate by email collision and links it then. That keeps
  // the demo narrative — every application in the inbox starts as a
  // parse-able intake — without losing the candidate's pre-walked status
  // history.
}

// ============ Phase: parse cache regeneration ============

/**
 * R.11: regenerate backend/seed-data/recruitment-parse-cache.json so every
 * seeded candidate has a parseable cache entry. The 'candidate-live-parse-
 * fallback' entry (used by Sibusiso's live-parse demo) is preserved from the
 * existing file. All other entries are rebuilt from the candidate specs in
 * this script — both cache-keyed (resolved via the existing file) and inline
 * (built from INLINE_POOL data).
 */
function regenerateParseCacheFile(): void {
  const here = fileURLToPath(import.meta.url)
  const cachePath = join(here, '..', '..', 'seed-data', 'recruitment-parse-cache.json')

  const entries: Record<string, {
    summary?: string
    aiModel: string
    aiConfidence: number
    warnings: string[]
    extractedData: RecruitmentExtractedData
  }> = {}

  // Preserve every existing entry first — keeps live-parse-fallback +
  // legacy cache-keyed candidates intact. The cache file lives under git, so
  // its contents are authoritative for the keys it owns.
  for (const spec of CANDIDATES) {
    if (!spec.cacheKey) continue
    const cached = lookupCachedParse(spec.cacheKey)
    if (!cached) continue
    entries[spec.cacheKey] = {
      summary: `Seeded candidate — target status ${spec.target}`,
      aiModel: cached.aiModel,
      aiConfidence: cached.aiConfidence,
      warnings: cached.warnings,
      extractedData: cached.extractedData,
    }
  }

  // Add an entry for every inline candidate so Parse Candidate works against
  // their conversations too. Key shape: candidate-{slug(fullName)}. Note the
  // cache stores the *raw* extractedData shape (no `contact` splat); the
  // checklist evaluator adapts it via withContactAdapter at evaluation time.
  for (const spec of CANDIDATES) {
    if (spec.cacheKey) continue
    if (!spec.inline) continue
    const data = buildPassingExtractedData(spec.inline)
    const key = `candidate-${slugify(spec.inline.fullName)}`
    entries[key] = {
      summary: `Inline candidate — target status ${spec.target}`,
      aiModel: 'claude-sonnet-4-20250514',
      aiConfidence: 0.92,
      warnings: [],
      extractedData: data,
    }
  }

  // live-parse-fallback survives regardless — pull it from the existing
  // cache file if present.
  const fallback = lookupCachedParse('candidate-live-parse-fallback')
  if (fallback) {
    entries['candidate-live-parse-fallback'] = {
      summary: 'Fallback profile for the Sibusiso live-parse demo when Claude is unreachable.',
      aiModel: fallback.aiModel,
      aiConfidence: fallback.aiConfidence,
      warnings: fallback.warnings,
      extractedData: fallback.extractedData,
    }
  }

  const out = {
    schemaVersion: '1.0',
    comment:
      'Demo parse cache — regenerated by scripts/seed-recruitment-data.ts on every seed run. ' +
      "Every seeded candidate has a 'candidate-{slug-of-name}' entry; live-parse-fallback survives across regenerations.",
    entries,
  }
  writeFileSync(cachePath, JSON.stringify(out, null, 2), 'utf8')
  resetParseCache()
  console.log(`  parse cache regenerated: ${Object.keys(entries).length} entries at ${cachePath}`)
}

// ============ Phase: state-machine walks ============

// Walk the candidate from pending_review to target status using the real
// state service. Each transition writes a history row + (for some statuses)
// fires a preview email. After the walk completes we backdate the history
// rows and statusChangedAt so the timeline looks lived-in.
async function walkToStatus(
  ctx: SeedContext,
  candidateId: string,
  target: RecruitmentCandidateStatus,
  spec: CandidateSpec
): Promise<void> {
  // Refresh current status.
  let candidate = await prisma.recruitmentCandidate.findUniqueOrThrow({ where: { id: candidateId } })
  if (candidate.status === target) return

  const path = transitionPath(candidate.status, target, spec)
  for (const step of path) {
    candidate = await recruitmentStateService.transitionCandidate(
      ctx.tenantId,
      candidateId,
      step.to,
      ctx.ownerUserId,
      step.notes
    )
  }

  // For rejected: persist the rejectionReason on the row (the state service
  // doesn't carry it through automatically).
  if (target === 'rejected' && spec.rejectionReason) {
    await prisma.recruitmentCandidate.update({
      where: { id: candidateId },
      data: { rejectionReason: spec.rejectionReason },
    })
  }
  if (target === 'do_not_use') {
    const reason =
      spec.doNotUseRoute === 'criminal'
        ? 'Fingerprint check returned an outstanding criminal matter; candidate ineligible.'
        : 'Failed firearm assessment at range.'
    await prisma.recruitmentCandidate.update({
      where: { id: candidateId },
      data: { doNotUseReason: reason },
    })
  }
}

interface TransitionStep {
  to: RecruitmentCandidateStatus
  notes: string
}

// Compute the sequence of allowed transitions from current → target.
// We hard-code the routes here because the recruitment state machine has
// a small, well-defined transition graph (see RECRUITMENT_DESIGN.md).
function transitionPath(
  from: RecruitmentCandidateStatus,
  to: RecruitmentCandidateStatus,
  spec: CandidateSpec
): TransitionStep[] {
  if (from !== 'pending_review') {
    throw new Error(`walkToStatus expects fresh candidates at pending_review, got ${from}`)
  }
  switch (to) {
    case 'pending_review':
      return []
    case 'flagged_for_review':
      return [{ to: 'flagged_for_review', notes: 'Auto-evaluator flagged for manual review.' }]
    case 'rejected':
      return [{ to: 'rejected', notes: spec.rejectionReason ?? 'Rejected after operator review.' }]
    case 'called_in':
      return [{ to: 'called_in', notes: 'Operator approved for interview / fingerprinting.' }]
    case 'awaiting_assessment':
      return [
        { to: 'called_in', notes: 'Operator approved for interview / fingerprinting.' },
        { to: 'awaiting_assessment', notes: 'Cleared fingerprinting — ready for grouping.' },
      ]
    case 'do_not_use':
      // Two routes:
      //  - criminal: pending_review → called_in → do_not_use
      //  - failed_assessment: pending_review → ... → assessment_booked → do_not_use
      // Group D handles the failed_assessment path inside recordGroupOutcomes
      // for the seeded group, so do_not_use here always means the
      // criminal-record route (caught at the called_in stage).
      return [
        { to: 'called_in', notes: 'Operator approved for fingerprinting.' },
        { to: 'do_not_use', notes: 'Fingerprint check returned an outstanding criminal matter.' },
      ]
    case 'grouped':
    case 'assessment_booked':
    case 'passed_assessment':
      // These statuses are reached via group seeding, not this helper.
      throw new Error(`walkToStatus does not handle ${to} — use seedGroup${spec.groupTag ?? '?'} instead`)
    default: {
      const _exhaustive: never = to
      return _exhaustive
    }
  }
}

// ============ Phase: group seeding ============

interface GroupSpec {
  tag: 'B' | 'C' | 'D'
  status: 'range_contacted' | 'confirmed' | 'completed'
  // Days ago: when this group was formed
  formedDaysAgo: number
  // Days ago (negative for future): when selectedDate falls
  selectedDateDaysOffset: number | null
  proposedDates: Date[] | null
}

const GROUP_SPECS: Record<'B' | 'C' | 'D', GroupSpec> = {
  B: {
    tag: 'B',
    status: 'range_contacted',
    formedDaysAgo: 17,
    selectedDateDaysOffset: null,
    proposedDates: [daysFromNow(14), daysFromNow(21), daysFromNow(28)],
  },
  C: {
    tag: 'C',
    status: 'confirmed',
    formedDaysAgo: 32,
    selectedDateDaysOffset: 14, // 2 weeks from now
    proposedDates: [daysFromNow(7), daysFromNow(14), daysFromNow(21)],
  },
  D: {
    tag: 'D',
    status: 'completed',
    formedDaysAgo: 65,
    selectedDateDaysOffset: -21, // 3 weeks ago
    proposedDates: null,
  },
}

// Pull the candidates targeted at this group, in seed order.
function candidatesForGroup(tag: 'B' | 'C' | 'D'): CandidateSpec[] {
  return CANDIDATES.filter((c) => c.groupTag === tag)
}

async function seedGroup(
  ctx: SeedContext,
  tag: 'B' | 'C' | 'D',
  ranges: { id: string; name: string; contactEmail: string }[],
  candidateIdByEmail: Map<string, string>
): Promise<void> {
  const spec = GROUP_SPECS[tag]
  const candidatesInGroup = candidatesForGroup(tag)

  // Idempotency: a group is unique on (tenantId, groupNumber). We use a
  // notes-style marker in the seed's progress instead — by checking if the
  // candidates targeted for this group already have AssessmentGroupMember
  // rows. If they do, skip.
  const firstCandidateId = candidateIdByEmail.get(emailFor(candidatesInGroup[0]))
  if (firstCandidateId) {
    const existingMember = await prisma.assessmentGroupMember.findFirst({
      where: { tenantId: ctx.tenantId, candidateId: firstCandidateId },
      include: { group: { include: { shootingRange: { select: { id: true, name: true, contactEmail: true } } } } },
    })
    if (existingMember) {
      ctx.stats.groupsExisting += 1
      console.log(`  group ${tag}: exists (groupId ${existingMember.groupId})`)
      // R.8: even when the group is pre-existing from R.7, catch up the
      // historical email correspondence so the inbox isn't empty. Inner
      // helpers are idempotent (skip on seedKey match).
      const g = existingMember.group
      if (g.shootingRange) {
        const members = await prisma.assessmentGroupMember.findMany({
          where: { tenantId: ctx.tenantId, groupId: g.id },
          include: { candidate: { select: { id: true, fullName: true, email: true } } },
        })
        await seedGroupEmails(ctx, {
          groupId: g.id,
          groupNumber: g.groupNumber,
          status: g.status as 'range_contacted' | 'confirmed' | 'completed',
          range: g.shootingRange,
          formedAt: g.createdAt,
          proposedDates: Array.isArray(g.proposedDates)
            ? (g.proposedDates as string[]).map((iso) => new Date(iso))
            : null,
          selectedDate: g.selectedDate,
          members: members.map((m) => ({
            candidateId: m.candidate.id,
            email: m.candidate.email,
            fullName: m.candidate.fullName,
          })),
        })
      }
      return
    }
  }

  // Pick a range round-robin style. Tag → range index.
  const range = ranges[(tag.charCodeAt(0) - 'B'.charCodeAt(0)) % ranges.length]
  const formedAt = daysAgo(spec.formedDaysAgo, 0.5)
  const selectedDate =
    spec.selectedDateDaysOffset !== null ? daysFromNow(spec.selectedDateDaysOffset, 0.5) : null

  // Compute next group number for this tenant.
  const last = await prisma.assessmentGroup.findFirst({
    where: { tenantId: ctx.tenantId },
    orderBy: { groupNumber: 'desc' },
    select: { groupNumber: true },
  })
  const groupNumber = (last?.groupNumber ?? 0) + 1

  // Walk every member candidate to 'grouped' first (uses real state
  // machine — writes audit row + bumps timestamp).
  for (const candidate of candidatesInGroup) {
    const cid = candidateIdByEmail.get(emailFor(candidate))
    if (!cid) throw new Error(`Missing candidate id for ${emailFor(candidate)}`)
    // Walk pending_review → called_in → awaiting_assessment → grouped
    await walkToStatus(ctx, cid, 'awaiting_assessment', candidate)
    await recruitmentStateService.transitionCandidate(
      ctx.tenantId,
      cid,
      'grouped',
      ctx.ownerUserId,
      `Added to seeded group #${groupNumber}.`
    )
  }

  // Create the group row.
  const groupRow = await prisma.assessmentGroup.create({
    data: {
      tenantId: ctx.tenantId,
      groupNumber,
      status: spec.status,
      shootingRangeId: range.id,
      proposedDates: spec.proposedDates
        ? (spec.proposedDates.map((d) => d.toISOString()) as unknown as Prisma.InputJsonValue)
        : Prisma.JsonNull,
      selectedDate,
      completedAt: spec.status === 'completed' ? selectedDate : null,
      createdBy: ctx.ownerUserId,
      createdAt: formedAt,
      members: {
        create: candidatesInGroup.map((c) => {
          const cid = candidateIdByEmail.get(emailFor(c))!
          return {
            tenantId: ctx.tenantId,
            candidateId: cid,
            outcome: tag === 'D' ? 'passed' : 'pending',
            recordedBy: tag === 'D' ? ctx.ownerUserId : null,
            recordedAt: tag === 'D' && selectedDate ? selectedDate : null,
            outcomeNotes: tag === 'D' ? 'Passed firearm assessment.' : null,
            createdAt: formedAt,
          }
        }),
      },
    },
    select: { id: true, groupNumber: true },
  })

  // Bump range.lastAssignedAt to formedAt (round-robin signal).
  await prisma.shootingRange.update({
    where: { id: range.id },
    data: { lastAssignedAt: formedAt },
  })

  // For Group C: transition members to assessment_booked.
  // For Group D: transition members through assessment_booked → passed_assessment,
  //   creating Contact + ContractorProfile.
  if (tag === 'C') {
    for (const candidate of candidatesInGroup) {
      const cid = candidateIdByEmail.get(emailFor(candidate))!
      await recruitmentStateService.transitionCandidate(
        ctx.tenantId,
        cid,
        'assessment_booked',
        ctx.ownerUserId,
        `Group #${groupRow.groupNumber} confirmed at ${range.name} for ${selectedDate?.toISOString().slice(0, 10) ?? 'TBD'}.`
      )
    }
  } else if (tag === 'D') {
    for (const candidate of candidatesInGroup) {
      const cid = candidateIdByEmail.get(emailFor(candidate))!
      // grouped → assessment_booked → passed_assessment with promotion.
      await recruitmentStateService.transitionCandidate(
        ctx.tenantId,
        cid,
        'assessment_booked',
        ctx.ownerUserId,
        `Group #${groupRow.groupNumber} confirmed at ${range.name}.`
      )
      await promoteCandidateInline(ctx, cid, range.name, groupRow.groupNumber)
    }
  }

  // R.8: seed the historical email correspondence for this group so the
  // inbox shows the booking thread when the demo opens. Uses the same
  // recruitment-conversations helper that runtime email firing uses, so
  // both code paths land in identical Conversation/Message shape.
  await seedGroupEmails(ctx, {
    groupId: groupRow.id,
    groupNumber: groupRow.groupNumber,
    status: spec.status,
    range,
    formedAt,
    proposedDates: spec.proposedDates,
    selectedDate,
    members: candidatesInGroup.map((c) => ({
      candidateId: candidateIdByEmail.get(emailFor(c))!,
      email: emailFor(c),
      fullName: fullNameFor(c),
    })),
  })

  ctx.stats.groupsCreated += 1
  console.log(
    `  group ${tag} (#${groupRow.groupNumber}, ${spec.status}): created with ${candidatesInGroup.length} members at ${range.name}`
  )
}

/**
 * Fire the post-formation email chain for a seeded group, backdated to
 * realistic timestamps. Runs the same render → audit → conversation+message
 * pipeline that runtime transitions hit, with explicit createdAt overrides
 * so the inbox shows historical dates. Idempotency: each RecruitmentEmail
 * gets a deterministic seedKey under `variables.seedKey`; we skip when one
 * already exists.
 */
async function seedGroupEmails(
  ctx: SeedContext,
  args: {
    groupId: string
    groupNumber: number
    status: 'range_contacted' | 'confirmed' | 'completed'
    range: { id: string; name: string; contactEmail: string }
    formedAt: Date
    proposedDates: Date[] | null
    selectedDate: Date | null
    members: { candidateId: string; email: string; fullName: string }[]
  }
): Promise<void> {
  const { groupId, groupNumber, status, range, formedAt, proposedDates, selectedDate, members } = args

  // The range booking request: fired at group formation in the runtime
  // workflow. Always present for B/C/D.
  const bookingRequestSentAt = new Date(formedAt.getTime() + 5 * 60 * 1000) // 5 min after form
  const respondBy = new Date(formedAt.getTime() + 7 * MS_PER_DAY)
  await seedHistoricalEmail(ctx, {
    seedKey: `${SEED_MARKER}-group-${groupNumber}-booking-request`,
    candidateId: members[0].candidateId,
    groupId,
    templateKey: 'range_booking_request',
    toEmail: range.contactEmail,
    sentAt: bookingRequestSentAt,
    direction: 'outbound',
    variables: {
      rangeName: range.name,
      candidateCount: members.length,
      tenantName: TENANT_SLUG,
      groupNumber,
      reqRespondBy: respondBy.toISOString().slice(0, 10),
    },
  })

  // Range reply with proposed dates: present whenever proposedDates is set
  // (B, C — D had proposedDates wiped after selectedDate was confirmed).
  // C also has proposedDates from before its date was selected.
  if (proposedDates && proposedDates.length > 0) {
    const replySentAt = new Date(bookingRequestSentAt.getTime() + 2 * MS_PER_DAY) // 2 days later
    const dateLines = proposedDates.map((d) => `  - Saturday ${d.toISOString().slice(0, 10)}`).join('\n')
    const replyBody =
      `Hi NSA Recruitment Office,\n\n` +
      `Thank you for the booking request for Group #${groupNumber}. ` +
      `We have the following weekends available for the assessment:\n\n` +
      `${dateLines}\n\n` +
      `Please confirm which date works for your group.\n\n` +
      `Best regards,\n${range.name} Bookings`
    await seedRangeInboundReply(ctx, {
      seedKey: `${SEED_MARKER}-group-${groupNumber}-range-reply`,
      candidateId: members[0].candidateId,
      groupId,
      rangeEmail: range.contactEmail,
      rangeName: range.name,
      groupNumber,
      sentAt: replySentAt,
      subject: `Re: Group #${groupNumber} assessment booking — NSA Security Consultants`,
      body: replyBody,
      proposedDates,
    })
  }

  // R.11: per-member welcome-to-manpower email for completed groups. The
  // runtime recordOutcomes flow fires assessment_passed post-commit for
  // each promoted candidate; the seed's promoteCandidateInline shortcut
  // skips that, so we backfill the email here for Group D members.
  if (status === 'completed' && selectedDate) {
    for (const m of members) {
      await seedHistoricalEmail(ctx, {
        seedKey: `${SEED_MARKER}-group-${groupNumber}-passed-${m.candidateId}`,
        candidateId: m.candidateId,
        groupId,
        templateKey: 'assessment_passed',
        toEmail: m.email,
        sentAt: new Date(selectedDate.getTime() + 24 * 60 * 60 * 1000), // day after assessment
        direction: 'outbound',
        variables: {
          candidateName: m.fullName,
          rangeName: range.name,
          assessmentDate: selectedDate.toISOString().slice(0, 10),
        },
      })
    }
  }

  // Booking confirmation (range) + per-candidate scheduled emails: fired
  // by selectDate in the runtime workflow. Present for C and D.
  if ((status === 'confirmed' || status === 'completed') && selectedDate) {
    const confirmSentAt = new Date(selectedDate.getTime() - 10 * MS_PER_DAY)
    const candidateNames = members.map((m) => m.fullName).join(', ')
    await seedHistoricalEmail(ctx, {
      seedKey: `${SEED_MARKER}-group-${groupNumber}-booking-confirmation`,
      candidateId: members[0].candidateId,
      groupId,
      templateKey: 'range_booking_confirmation',
      toEmail: range.contactEmail,
      sentAt: confirmSentAt,
      direction: 'outbound',
      variables: {
        rangeName: range.name,
        assessmentDate: selectedDate.toISOString().slice(0, 10),
        candidateNames,
        groupNumber,
        tenantName: TENANT_SLUG,
      },
    })

    // One per candidate.
    for (const m of members) {
      await seedHistoricalEmail(ctx, {
        seedKey: `${SEED_MARKER}-group-${groupNumber}-scheduled-${m.candidateId}`,
        candidateId: m.candidateId,
        groupId,
        templateKey: 'assessment_scheduled',
        toEmail: m.email,
        sentAt: new Date(confirmSentAt.getTime() + 60 * 1000), // 1 min later
        direction: 'outbound',
        variables: {
          candidateName: m.fullName,
          assessmentDate: selectedDate.toISOString().slice(0, 10),
          assessmentTime: '09:00',
          rangeName: range.name,
          rangeAddress: range.name,
          groupNumber,
        },
      })
    }
  }
}

/**
 * Render + persist a historical email at the given timestamp, then append
 * to the recruitment conversation thread. Idempotent: skips when an
 * existing RecruitmentEmail row carries the same seedKey under
 * variables.seedKey.
 */
async function seedHistoricalEmail(
  ctx: SeedContext,
  args: {
    seedKey: string
    candidateId: string
    groupId: string | null
    templateKey: string
    toEmail: string
    sentAt: Date
    direction: 'outbound'
    variables: Record<string, string | number>
  }
): Promise<void> {
  const existing = await prisma.recruitmentEmail.findFirst({
    where: {
      tenantId: ctx.tenantId,
      variables: { path: ['seedKey'], equals: args.seedKey },
    },
    select: { id: true },
  })
  if (existing) return

  const rendered = renderTemplate(args.templateKey, args.variables)
  const variablesWithKey = { ...args.variables, seedKey: args.seedKey }

  await prisma.recruitmentEmail.create({
    data: {
      tenantId: ctx.tenantId,
      candidateId: args.candidateId,
      groupId: args.groupId,
      templateKey: args.templateKey,
      toEmail: args.toEmail,
      fromEmail: 'recruit@nsa-security.co.za',
      subject: rendered.subject,
      body: rendered.body,
      variables: variablesWithKey as unknown as Prisma.InputJsonValue,
      renderedBy: ctx.ownerUserId,
      renderedAt: args.sentAt,
    },
  })

  await appendRecruitmentConversationMessage({
    tenantId: ctx.tenantId,
    candidateId: args.candidateId,
    groupId: args.groupId,
    audience: TEMPLATE_BY_KEY[args.templateKey]?.audience ?? 'candidate',
    templateKey: args.templateKey,
    toEmail: args.toEmail,
    fromEmail: 'recruit@nsa-security.co.za',
    subject: rendered.subject,
    body: rendered.body,
    renderedBy: ctx.ownerUserId,
    sentAt: args.sentAt,
    direction: 'outbound',
  })
}

/**
 * Stage an inbound range reply on a seeded group conversation. Inbound
 * messages do NOT write a RecruitmentEmail row (that table is outbound-
 * only) — they only land as a Message on the conversation thread.
 * Idempotency: skipped when a Message with this seedKey in emailHeaders
 * already exists.
 */
async function seedRangeInboundReply(
  ctx: SeedContext,
  args: {
    seedKey: string
    candidateId: string
    groupId: string
    rangeEmail: string
    rangeName: string
    groupNumber: number
    sentAt: Date
    subject: string
    body: string
    proposedDates: Date[]
  }
): Promise<void> {
  // Idempotency check: look up via emailHeaders JSON contains seedKey.
  const existing = await prisma.message.findFirst({
    where: {
      conversation: { tenantId: ctx.tenantId },
      emailHeaders: { path: ['X-Recruitment-Seed-Key'], equals: args.seedKey },
    },
    select: { id: true },
  })
  if (existing) return

  await appendRecruitmentConversationMessage({
    tenantId: ctx.tenantId,
    candidateId: args.candidateId,
    groupId: args.groupId,
    audience: 'range',
    templateKey: 'range_response_reply',
    toEmail: args.rangeEmail,
    fromEmail: args.rangeEmail,
    subject: args.subject,
    body: args.body,
    renderedBy: null,
    sentAt: args.sentAt,
    direction: 'inbound',
    extraHeaders: {
      'X-Recruitment-Seed-Key': args.seedKey,
      'X-Recruitment-Parsed-Dates': JSON.stringify(args.proposedDates.map((d) => d.toISOString())),
      'X-Recruitment-Range-Name': args.rangeName,
      'X-Recruitment-Group-Number': String(args.groupNumber),
    },
  })
}

// Mirrors the private promoteCandidate in assessment-groups.service.ts.
// Creates a Contact (or upgrades an existing one) + ContractorProfile,
// links them to the candidate, and runs the final state transition all in
// one transaction so the promotion is atomic.
async function promoteCandidateInline(
  ctx: SeedContext,
  candidateId: string,
  rangeName: string,
  groupNumber: number
): Promise<void> {
  const existingPromotion = await prisma.recruitmentCandidate.findUnique({
    where: { id: candidateId },
    select: { promotedContractorProfileId: true, fullName: true, email: true, phone: true, extractedData: true },
  })
  if (!existingPromotion) throw new Error(`Candidate ${candidateId} disappeared mid-seed`)
  if (existingPromotion.promotedContractorProfileId) {
    ctx.stats.promotionsExisting += 1
    return
  }

  const ed = (existingPromotion.extractedData ?? {}) as {
    training?: {
      psiraGrade?: 'A' | 'B' | 'C' | 'D' | 'E' | null
      psiraNumber?: string | null
      firearmCompetency?: unknown
      firstAid?: unknown
      defensiveDriving?: boolean | null
    }
  }

  const { firstName, lastName } = splitName(existingPromotion.fullName)

  await prisma.$transaction(async (tx) => {
    // Find or create Contact.
    const existingContact = await tx.contact.findFirst({
      where: { tenantId: ctx.tenantId, email: existingPromotion.email, deletedAt: null },
      include: { contractorProfile: true },
    })
    let contactId: string
    if (existingContact) {
      contactId = existingContact.id
      if (existingContact.contactType !== 'contractor') {
        await tx.contact.update({
          where: { id: existingContact.id },
          data: { contactType: 'contractor' },
        })
      }
    } else {
      const newContact = await tx.contact.create({
        data: {
          tenantId: ctx.tenantId,
          firstName,
          lastName,
          email: existingPromotion.email,
          phone: existingPromotion.phone,
          contactType: 'contractor',
          ownerId: ctx.ownerUserId,
          createdBy: ctx.ownerUserId,
        },
      })
      contactId = newContact.id
    }

    const profile = await tx.contractorProfile.create({
      data: {
        tenantId: ctx.tenantId,
        contactId,
        psiraGrade: ed.training?.psiraGrade ?? null,
        psiraNumber: ed.training?.psiraNumber ?? null,
        firearmCompetent: ed.training?.firearmCompetency != null,
        firstAidCertified: ed.training?.firstAid != null,
        defensiveDriving: ed.training?.defensiveDriving === true,
        active: true,
        createdBy: ctx.ownerUserId,
      },
    })

    await tx.recruitmentCandidate.update({
      where: { id: candidateId },
      data: {
        contactId,
        promotedContractorProfileId: profile.id,
        promotedAt: new Date(),
      },
    })

    await recruitmentStateService.transitionCandidate(
      ctx.tenantId,
      candidateId,
      'passed_assessment',
      ctx.ownerUserId,
      `Promoted to manpower after passing assessment in group #${groupNumber} at ${rangeName}.`,
      tx
    )
  })

  ctx.stats.promotionsCreated += 1
}

function splitName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/)
  if (parts.length === 0) return { firstName: 'Candidate', lastName: '' }
  if (parts.length === 1) return { firstName: parts[0], lastName: '' }
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') }
}

// ============ Phase: inbox conversations ============

async function seedConversation(
  ctx: SeedContext,
  emailConnectionId: string,
  spec: ConversationSpec,
  candidateIdByEmail: Map<string, string>
): Promise<void> {
  const existing = await prisma.conversation.findFirst({
    where: { tenantId: ctx.tenantId, externalConversationId: spec.externalKey },
    include: { messages: { take: 1, orderBy: { createdAt: 'asc' } } },
  })

  const arrivedAt = new Date(NOW.getTime() - spec.arrivedHoursAgo * 60 * 60 * 1000)

  // R.9: idempotent update path — when the conversation already exists
  // but the message body is the old generic boilerplate, refresh it with
  // the per-spec cover letter. Same for subject (in case it was upgraded).
  if (existing) {
    ctx.stats.conversationsExisting += 1
    const oldBody = existing.messages[0]?.content ?? ''
    const bodyIsStale =
      oldBody.includes('Please find attached my application documents') &&
      !oldBody.includes('Summary of credentials:') &&
      !oldBody.includes('A quick summary of my background:') &&
      !oldBody.includes('About me:\n  •') // detect new bullet style
    if (bodyIsStale && existing.messages[0]) {
      await prisma.message.update({
        where: { id: existing.messages[0].id },
        data: { content: spec.body },
      })
      console.log(`  conversation: ${spec.subject} (refreshed body)`)
    }
    if (existing.subject !== spec.subject) {
      await prisma.conversation.update({
        where: { id: existing.id },
        data: { subject: spec.subject },
      })
    }
    return
  }

  const conv = await prisma.conversation.create({
    data: {
      tenantId: ctx.tenantId,
      channel: 'email',
      status: 'open',
      subject: spec.subject,
      senderEmail: spec.senderEmail,
      senderName: spec.senderName,
      emailConnectionId,
      externalConversationId: spec.externalKey,
      // externalProvider stays null — the ExternalProvider enum is
      // chatwoot-only and these are seeded directly. The unique index
      // `(tenantId, externalProvider, externalConversationId)` permits
      // null externalProvider for arbitrary external ids.
      lastMessageAt: arrivedAt,
      unreadCount: 1,
      createdAt: arrivedAt,
    },
    select: { id: true },
  })

  await prisma.message.create({
    data: {
      conversationId: conv.id,
      direction: 'inbound',
      channel: 'email',
      content: spec.body,
      attachments: buildCandidateAttachments(spec.senderName, spec.externalKey) as unknown as Prisma.InputJsonValue,
      externalMessageId: `${spec.externalKey}-msg-1`,
      createdAt: arrivedAt,
    },
  })

  // If preParsed: link the conversation to the matching candidate so the
  // inbox "Parse Candidate" CTA flips to "View Candidate".
  if (spec.preParsed && spec.cacheKey) {
    const cached = lookupCachedParse(spec.cacheKey)
    if (cached?.extractedData.identity.email) {
      const candidateId = candidateIdByEmail.get(cached.extractedData.identity.email)
      if (candidateId) {
        await prisma.recruitmentCandidate.update({
          where: { id: candidateId },
          data: {
            sourceConversationId: conv.id,
            // sourceMessageId can stay null — the inbox infers from conversation.
          },
        })
      }
    }
  }

  ctx.stats.conversationsCreated += 1
  console.log(`  conversation: ${spec.subject} (${spec.preParsed ? 'pre-parsed' : 'unseeded for live parse'})`)
}

// ============ Phase: timestamp backfill ============

// After all transitions are written, backdate the latest statusChangedAt
// and history.changedAt rows so each candidate's timeline reads as
// last-N-days, not "all at now". The state machine writes Date.now() for
// every transition; we patch the trailing rows to realistic dates.
async function backdateTimestamps(
  ctx: SeedContext,
  candidateIdByEmail: Map<string, string>
): Promise<void> {
  for (const spec of CANDIDATES) {
    const cid = candidateIdByEmail.get(emailFor(spec))
    if (!cid) continue
    const targetTs = daysAgo(Math.max(1, Math.floor(spec.arrivedDaysAgo * 0.4)), 0.3)
    await prisma.recruitmentCandidate.update({
      where: { id: cid },
      data: { statusChangedAt: targetTs },
    })
  }
  // History rows: nothing surgical needed for the demo — the latest one
  // matches statusChangedAt; earlier ones already have plausible insert
  // order. Phase R.8 (polish) can backfill each history row individually
  // if the timeline looks clumped on the candidate detail page.
}

// ============ Main ============

async function main(): Promise<void> {
  console.log('='.repeat(64))
  console.log(`  Seeding recruitment demo data (${SEED_MARKER})`)
  console.log('='.repeat(64))

  const { tenantId, ownerUserId, criteria } = await resolveTenantContext()
  console.log(`tenant: ${tenantId}`)
  console.log(`owner:  ${ownerUserId}`)

  const ctx: SeedContext = {
    tenantId,
    ownerUserId,
    criteria,
    stats: {
      candidatesCreated: 0,
      candidatesExisting: 0,
      conversationsCreated: 0,
      conversationsExisting: 0,
      groupsCreated: 0,
      groupsExisting: 0,
      promotionsCreated: 0,
      promotionsExisting: 0,
      emailConnectionCreated: false,
    },
  }

  console.log('\n[1/6] Parse cache regeneration (R.11)')
  regenerateParseCacheFile()

  console.log('\n[2/6] Email connection')
  const emailConnectionId = await ensureRecruitmentEmailConnection(ctx)

  console.log('\n[3/6] Candidates + master-thread inbound applications')
  const candidateIdByEmail = new Map<string, string>()
  for (const spec of CANDIDATES) {
    const { id } = await ensureCandidate(ctx, spec)
    candidateIdByEmail.set(emailFor(spec), id)

    // R.11: every candidate gets a master-thread inbound application as
    // message #1 (5 PDFs + cover letter), so subsequent state-machine emails
    // append to a thread that already tells a complete story.
    const cand = await prisma.recruitmentCandidate.findUniqueOrThrow({
      where: { id },
      select: { createdAt: true, fullName: true, email: true },
    })
    await seedMasterThreadInbound(ctx, id, cand.fullName, cand.email, extractedDataFor(spec), cand.createdAt)
  }
  console.log(`  candidates: ${ctx.stats.candidatesCreated} created, ${ctx.stats.candidatesExisting} existing`)

  console.log('\n[4/6] State-machine walks (non-group statuses)')
  // Walk every non-group candidate to its target. Group candidates are
  // walked inside seedGroup so the grouped/booked/passed transitions
  // happen in the right order.
  for (const spec of CANDIDATES) {
    if (spec.groupTag) continue
    const cid = candidateIdByEmail.get(emailFor(spec))
    if (!cid) continue
    const current = await prisma.recruitmentCandidate.findUniqueOrThrow({
      where: { id: cid },
      select: { status: true },
    })
    if (current.status !== spec.target) {
      await walkToStatus(ctx, cid, spec.target, spec)
    }
  }

  console.log('\n[5/6] Assessment groups (B range_contacted, C confirmed, D completed)')
  const ranges = await prisma.shootingRange.findMany({
    where: { tenantId: ctx.tenantId, active: true },
    select: { id: true, name: true, contactEmail: true },
    orderBy: { name: 'asc' },
  })
  if (ranges.length === 0) {
    throw new Error('No active shooting ranges. Run scripts/provision-nsa-tenant.cjs first.')
  }
  await seedGroup(ctx, 'B', ranges, candidateIdByEmail)
  await seedGroup(ctx, 'C', ranges, candidateIdByEmail)
  await seedGroup(ctx, 'D', ranges, candidateIdByEmail)

  console.log('\n[6/6] Inbox conversations + timestamp backfill')
  for (const conv of INBOX_CONVERSATIONS) {
    await seedConversation(ctx, emailConnectionId, conv, candidateIdByEmail)
  }
  console.log(
    `  conversations: ${ctx.stats.conversationsCreated} created, ${ctx.stats.conversationsExisting} existing`
  )

  await backdateTimestamps(ctx, candidateIdByEmail)

  // R.12: drain any remaining awaiting_assessment candidates into a new
  // forming group via the incremental auto-form trigger. The walk above
  // disables the trigger globally; we re-enable it here just for the
  // drain so the demo opens with a visible Group #4 (or next number) in
  // 'forming' status, fully populated and ready for the operator to click
  // "Send to Range".
  console.log('\n[7/7] Drain awaiting pool into a forming group')
  const prevDisable = process.env.NSA_DISABLE_RECRUITMENT_AUTOFORM
  delete process.env.NSA_DISABLE_RECRUITMENT_AUTOFORM
  try {
    const { tryAutoFormGroup } = await import('../src/modules/assessment-groups/auto-form.js')
    await tryAutoFormGroup(ctx.tenantId, ctx.ownerUserId)
  } finally {
    if (prevDisable !== undefined) process.env.NSA_DISABLE_RECRUITMENT_AUTOFORM = prevDisable
  }

  // Summary
  const byStatus = await prisma.recruitmentCandidate.groupBy({
    by: ['status'],
    where: { tenantId: ctx.tenantId },
    _count: { _all: true },
  })
  console.log('\n' + '='.repeat(64))
  console.log('  SUMMARY')
  console.log('='.repeat(64))
  console.log(`  candidates created:   ${ctx.stats.candidatesCreated}`)
  console.log(`  candidates existing:  ${ctx.stats.candidatesExisting}`)
  console.log(`  conversations new:    ${ctx.stats.conversationsCreated}`)
  console.log(`  conversations exist:  ${ctx.stats.conversationsExisting}`)
  console.log(`  groups created:       ${ctx.stats.groupsCreated}`)
  console.log(`  groups existing:      ${ctx.stats.groupsExisting}`)
  console.log(`  promotions created:   ${ctx.stats.promotionsCreated}`)
  console.log(`  promotions existing:  ${ctx.stats.promotionsExisting}`)
  console.log(`  email connection:     ${ctx.stats.emailConnectionCreated ? 'created' : 'existing'}`)
  console.log('\n  Status distribution:')
  const order: RecruitmentCandidateStatus[] = [
    'pending_review',
    'flagged_for_review',
    'rejected',
    'called_in',
    'do_not_use',
    'awaiting_assessment',
    'grouped',
    'assessment_booked',
    'passed_assessment',
  ]
  const counts = new Map(byStatus.map((r) => [r.status, r._count._all]))
  for (const s of order) {
    console.log(`    ${s.padEnd(22)} ${counts.get(s) ?? 0}`)
  }
  console.log()
}

// R.10: expose main() so the Demo Tools "Restore full demo state" endpoint
// can re-run the base seed in-process. Side-effect of running the file
// directly (e.g. `tsx scripts/seed-recruitment-data.ts`) is preserved by
// the import.meta.url check below.
export { main as runRecruitmentSeed }

// Detect direct execution. tsx + Node both populate import.meta.url for ESM
// modules; comparing against process.argv[1] (the script being run) lets us
// keep the CLI behaviour when this file is invoked directly while still
// allowing programmatic imports (Demo Tools) to skip the auto-run.
function _isMain(): boolean {
  try {
    const argvUrl = new URL(`file://${process.argv[1]}`).href
    return argvUrl === import.meta.url
  } catch {
    return false
  }
}

if (_isMain()) {
  main()
    .then(() => prisma.$disconnect())
    .catch((err) => {
      console.error('\nSeed failed:', err)
      prisma.$disconnect().finally(() => process.exit(1))
    })
}
