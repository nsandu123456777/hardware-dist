// Demo Tools service — Phase R.10.
//
// Implements the 7 NSA-only actions backing the Settings → Demo Tools page.
// Each action is a single transactional unit (or as transactional as Prisma's
// shape allows) and is idempotent at the email-domain layer (every seeded
// row's email ends in @demo-tools.nsa-security.co.za, so repeat clicks
// produce fresh candidates rather than colliding).
//
// Tenant gate: enforced at the route layer (only the NSA tenant slug reaches
// these methods). Service methods trust the tenantId they receive.
//
// Helpers here are intentionally small and self-contained — they don't share
// state with scripts/seed-recruitment-data.ts so changes in one place don't
// destabilise the other. The "Restore" action is the one exception: it
// imports the seed script's main() entry point to produce the full demo
// baseline.

import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { FastifyRequest } from 'fastify'
import type { Prisma, RecruitmentCandidate, RecruitmentCandidateStatus } from '../../generated/prisma/client.js'
import { prisma } from '../../config/index.js'
import { logger } from '../../utils/logger.js'
import { QuoteService } from '../quotes/quote.service.js'
import { invoiceService } from '../invoices/invoice.service.js'
import { recruitmentStateService } from '../recruitment/recruitment-state.service.js'
import {
  recruitmentCandidateThreadSubject,
  recruitmentThreadKey,
  appendRecruitmentConversationMessage,
} from '../recruitment-emails/recruitment-conversations.service.js'
import { resetParseCache } from '../recruitment-parsing/index.js'

// --- Profile factories -------------------------------------------------

const DEMO_DOMAIN = '@demo-tools.nsa-security.co.za'

const PASSING_FIRST_NAMES = [
  'Lerato', 'Mandla', 'Nokuthula', 'Sello', 'Refilwe', 'Tebogo', 'Naledi', 'Kabelo',
  'Sibusiso', 'Palesa', 'Bongani', 'Thabo', 'Lindiwe', 'Sipho', 'Nomvula', 'Themba',
  'Karabo', 'Pumla', 'Dineo', 'Mpho',
]
const PASSING_SURNAMES = [
  'Mokoena', 'Khumalo', 'Dlamini', 'Nkosi', 'Sithole', 'Zulu', 'Pillay', 'Naidoo',
  'Maseko', 'Mthembu', 'Vilakazi', 'Tshabalala', 'Mhlongo', 'Hlongwane', 'Mabaso',
  'Mokwena', 'Buthelezi', 'Radebe', 'Mahlangu', 'Nyathi',
]

interface DemoCandidateProfile {
  fullName: string
  email: string
  phone: string
  extractedData: object
  checklistResult: Array<{ key: string; pass: boolean; reason?: string }>
  checklistScore: number
}

function makeName(seed: number): { fullName: string; emailLocal: string } {
  const first = PASSING_FIRST_NAMES[seed % PASSING_FIRST_NAMES.length]
  const last = PASSING_SURNAMES[(seed * 7) % PASSING_SURNAMES.length]
  // Append a millisecond timestamp tail so re-clicks don't collide on email.
  const stamp = Date.now().toString(36).slice(-5) + String(seed).padStart(2, '0')
  const emailLocal = `${first.toLowerCase()}.${last.toLowerCase()}.${stamp}`
  return { fullName: `${first} ${last}`, emailLocal }
}

function passingExtractedData(fullName: string, email: string, phone: string): object {
  return {
    identity: {
      fullName,
      email,
      phone,
      idNumber: '9301015000080',
      passportNumber: null,
      dateOfBirth: '1993-01-01',
      nationality: 'South African',
      address: 'Johannesburg, Gauteng',
    },
    contact: { email, phone },
    training: {
      facility: 'NSA Training Academy',
      completionDate: '2024-03-15',
      psiraGrade: 'C',
      psiraNumber: 'PSIRA-DEMO-' + Math.floor(Math.random() * 900000 + 100000),
      firearmCompetency: { present: true, type: 'Handgun', expiryDate: '2028-03-15' },
      firstAid: { level: 'Level 1', expiryDate: '2027-06-30' },
      defensiveDriving: true,
      otherCertifications: [],
    },
    medical: {
      certificateIssuedDate: '2025-01-10',
      expiryDate: '2027-01-10',
      visionStatus: '20/20',
      fitnessClearance: true,
    },
    background: {
      references: [
        { name: 'Captain J. van der Merwe', contact: '+27 11 555 0142' },
        { name: 'Manager L. Mthembu', contact: '+27 21 555 0119' },
      ],
      previousSecurityEmployment: 'G4S — 3 years',
      languagesSpoken: ['English', 'isiZulu'],
    },
    documents: {
      idDocumentPresent: true,
      trainingCertificatesCount: 3,
      medicalCertificatePresent: true,
      referenceLettersCount: 2,
      totalCount: 8,
    },
  }
}

function failingExtractedData(fullName: string, email: string, phone: string): object {
  // Two checklist failures: training facility not approved + firearm
  // competency expired. Enough to fail the 12-criteria evaluator outright.
  return {
    identity: {
      fullName,
      email,
      phone,
      idNumber: '9001016000089',
      passportNumber: null,
      dateOfBirth: '1990-01-01',
      nationality: 'South African',
      address: 'Pretoria, Gauteng',
    },
    contact: { email, phone },
    training: {
      facility: 'Unverified Backyard Training (NOT approved)',
      completionDate: '2018-05-01',
      psiraGrade: 'D',
      psiraNumber: null,
      firearmCompetency: { present: true, type: 'Handgun', expiryDate: '2020-06-30' }, // expired
      firstAid: { level: 'Level 1', expiryDate: '2020-12-31' }, // expired
      defensiveDriving: false,
      otherCertifications: [],
    },
    medical: {
      certificateIssuedDate: '2018-01-01',
      expiryDate: '2020-01-01', // expired
      visionStatus: '20/40',
      fitnessClearance: false,
    },
    background: {
      references: [],
      previousSecurityEmployment: null,
      languagesSpoken: ['English'],
    },
    documents: {
      idDocumentPresent: true,
      trainingCertificatesCount: 0,
      medicalCertificatePresent: false,
      referenceLettersCount: 0,
      totalCount: 1,
    },
  }
}

function flaggedExtractedData(fullName: string, email: string, phone: string): object {
  // Borderline: passes most checks but one is missing in a way the operator
  // must adjudicate — recent training but no PSIRA number on file.
  const base = passingExtractedData(fullName, email, phone) as Record<string, any>
  base.training = { ...base.training, psiraNumber: null, psiraGrade: null }
  base.documents = { ...base.documents, referenceLettersCount: 1, totalCount: 4 }
  return base
}

// R.16: keys + matching display labels and pass reasons so the candidate
// detail page's ChecklistResultCard doesn't render blank boxes when a demo
// candidate is created directly via createCandidateAt (Add Passing / Flagged /
// Failing / Cleared). The real evaluator populates these via the checklist
// criteria configuration; demo-tools-created candidates skip the evaluator
// so we have to mirror the shape here.
const DEMO_CRITERIA: Array<{ key: string; label: string; passReason: string }> = [
  { key: 'training_facility_approved', label: 'Approved training facility', passReason: "Facility 'NSA Training Academy' is approved" },
  { key: 'psira_grade_minimum_c', label: 'PSIRA grade C+', passReason: 'Grade C verified' },
  { key: 'firearm_competency_valid', label: 'Firearm competency', passReason: 'Certificate valid through 2028-03-15' },
  { key: 'first_aid_not_expired', label: 'First aid current', passReason: 'Level 1 valid through 2027-06-30' },
  { key: 'medical_not_expired', label: 'Medical valid', passReason: 'Certificate valid through 2027-01-10' },
  { key: 'age_21_or_older', label: 'Age 21+', passReason: 'Date of birth 1993-01-01' },
  { key: 'id_document_present', label: 'ID document', passReason: 'ID copy present in packet' },
  { key: 'references_minimum_2', label: 'References', passReason: '2 references on file' },
  { key: 'training_within_5_years', label: 'Recent training', passReason: 'Completed 2024-03-15' },
  { key: 'contact_details_present', label: 'Contact details', passReason: 'Email and phone present' },
  { key: 'documents_minimum_2', label: 'Documents packet', passReason: '8 documents in packet' },
  { key: 'not_in_do_not_use', label: 'Not on do-not-use list', passReason: 'No prior NSA rejection' },
]

function passingChecklist(): { result: Array<{ key: string; label: string; pass: boolean; reason: string }>; score: number } {
  return {
    result: DEMO_CRITERIA.map((c) => ({ key: c.key, label: c.label, pass: true, reason: c.passReason })),
    score: 12,
  }
}

function failingChecklist(): { result: Array<{ key: string; label: string; pass: boolean; reason: string }>; score: number } {
  const result = passingChecklist().result.map((c) => ({ ...c }))
  const fail = (k: string, reason: string) => {
    const c = result.find((x) => x.key === k)
    if (c) {
      c.pass = false
      c.reason = reason
    }
  }
  fail('training_facility_approved', 'Facility not on NSA approved list')
  fail('firearm_competency_valid', 'Certificate expired 2020-06-30')
  fail('first_aid_not_expired', 'First aid certificate expired')
  fail('medical_not_expired', 'Medical certificate expired')
  fail('references_minimum_2', 'No references on file')
  fail('documents_minimum_2', 'Only 1 document attached')
  return { result, score: 12 - 6 }
}

function flaggedChecklist(): { result: Array<{ key: string; label: string; pass: boolean; reason: string }>; score: number } {
  const result = passingChecklist().result.map((c) => ({ ...c }))
  const c = result.find((x) => x.key === 'psira_grade_minimum_c')
  if (c) {
    c.pass = false
    c.reason = 'PSIRA grade not on file — operator review'
  }
  return { result, score: 11 }
}

// R.16: scan pool slots starting at `startSeed` until we find a name not in
// `taken`. Returns the profile + the seed *after* the chosen slot so the
// caller can advance and avoid scanning the same slots on the next call.
// Falls back to numeric suffixing if every slot is taken (capacity = 400).
function pickUniqueProfile(
  kind: 'passing' | 'flagged' | 'failing',
  startSeed: number,
  taken: Set<string>
): { profile: DemoCandidateProfile; nextSeedAfter: number } {
  const poolSize = PASSING_FIRST_NAMES.length * PASSING_SURNAMES.length
  for (let offset = 0; offset < poolSize; offset++) {
    const seed = startSeed + offset
    const profile = buildProfile(kind, seed)
    if (!taken.has(profile.fullName)) {
      return { profile, nextSeedAfter: seed + 1 }
    }
  }
  // Pool exhausted — append a numeric suffix until unique. Demo never
  // realistically hits this path but it keeps the function total.
  let suffix = 2
  while (true) {
    const base = buildProfile(kind, startSeed)
    const suffixed: DemoCandidateProfile = {
      ...base,
      fullName: `${base.fullName} ${suffix}`,
      email: base.email.replace('@', `+${suffix}@`),
    }
    if (!taken.has(suffixed.fullName)) {
      return { profile: suffixed, nextSeedAfter: startSeed + 1 }
    }
    suffix += 1
  }
}

function buildProfile(kind: 'passing' | 'flagged' | 'failing', seed: number): DemoCandidateProfile {
  const { fullName, emailLocal } = makeName(seed)
  const email = `${emailLocal}${DEMO_DOMAIN}`
  const phone = `+27 8${seed % 4} ${(100 + seed).toString().padStart(3, '0')} ${(1000 + seed).toString().padStart(4, '0')}`
  if (kind === 'failing') {
    const cl = failingChecklist()
    return {
      fullName,
      email,
      phone,
      extractedData: failingExtractedData(fullName, email, phone),
      checklistResult: cl.result,
      checklistScore: cl.score,
    }
  }
  if (kind === 'flagged') {
    const cl = flaggedChecklist()
    return {
      fullName,
      email,
      phone,
      extractedData: flaggedExtractedData(fullName, email, phone),
      checklistResult: cl.result,
      checklistScore: cl.score,
    }
  }
  const cl = passingChecklist()
  return {
    fullName,
    email,
    phone,
    extractedData: passingExtractedData(fullName, email, phone),
    checklistResult: cl.result,
    checklistScore: cl.score,
  }
}

// --- Persistence helpers ----------------------------------------------

/**
 * Resolve the recruitment EmailConnection for this tenant. Inbound demo
 * applications need to land on this connection so the R.4 workflow filter
 * surfaces them under the Recruitment chip.
 */
async function quoteIntakeConnectionId(tenantId: string): Promise<string | null> {
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { settings: true } })
  const s = (tenant?.settings ?? {}) as { security?: { quoteIntakeEmail?: string } }
  const intake = s.security?.quoteIntakeEmail?.toLowerCase()
  if (!intake) return null
  const conn = await prisma.emailConnection.findFirst({
    where: { tenantId, emailAddress: { equals: intake, mode: 'insensitive' } },
    select: { id: true },
  })
  if (conn) return conn.id
  // R.16: auto-provision the EmailConnection so addQuoteRequests works out
  // of the box on a fresh tenant where only the settings string is set.
  const created = await prisma.emailConnection.create({
    data: {
      tenantId,
      name: 'NSA Quote Intake (demo)',
      emailAddress: intake,
      provider: 'imap',
      status: 'pending',
      isDefault: false,
      syncEnabled: true,
    },
    select: { id: true },
  })
  return created.id
}

// R.16: quote-request generator. Pools of client + event types so each
// invocation produces a distinct intake — checked against existing senderEmail
// values so re-running addQuoteRequests never produces duplicates.
const QUOTE_CLIENT_FIRSTNAMES = [
  'Sarah', 'Reza', 'Thabo', 'Naledi', 'James', 'Priya', 'Marcus', 'Lebo',
  'Aisha', 'Daniel', 'Tasneem', 'Bongani', 'Karabo', 'Ryan', 'Mpho',
]
const QUOTE_CLIENT_SURNAMES = [
  'Williams', 'Patel', 'Mokoena', 'van der Merwe', 'Bezuidenhout', 'Naidoo',
  'Pretorius', 'Khumalo', 'Adams', 'Davids', 'Sithole', 'Mthembu',
]
const QUOTE_COMPANIES = [
  'Hilton Sandton', 'Discovery Health', 'Standard Bank', 'Acme Events Co.',
  'Sandton Convention Centre', 'Investec Private Banking', 'PnP Head Office',
  'Vodacom Stadium', 'Multichoice Studios', 'Gauteng Department of Health',
]
const QUOTE_EVENTS: Array<{ role: string; personnel: number; hours: number; venue: string }> = [
  { role: 'armed guards', personnel: 6, hours: 8, venue: 'Sandton Convention Centre' },
  { role: 'close protection officers', personnel: 2, hours: 12, venue: 'executive floor' },
  { role: 'event security', personnel: 12, hours: 6, venue: 'main hall + adjoining suites' },
  { role: 'static guards', personnel: 4, hours: 24, venue: 'construction site' },
  { role: 'armed response', personnel: 3, hours: 10, venue: 'corporate function' },
  { role: 'VIP escort', personnel: 2, hours: 14, venue: 'overnight cover' },
]

function pickQuoteRequest(
  startSeed: number,
  taken: Set<string>
): { clientName: string; clientEmail: string; subject: string; body: string } {
  const fnPool = QUOTE_CLIENT_FIRSTNAMES.length
  const lnPool = QUOTE_CLIENT_SURNAMES.length
  const coPool = QUOTE_COMPANIES.length
  for (let offset = 0; offset < fnPool * lnPool; offset++) {
    const seed = startSeed + offset
    const first = QUOTE_CLIENT_FIRSTNAMES[seed % fnPool]
    const last = QUOTE_CLIENT_SURNAMES[(seed * 7) % lnPool]
    const company = QUOTE_COMPANIES[seed % coPool]
    const event = QUOTE_EVENTS[seed % QUOTE_EVENTS.length]
    const domain = company.toLowerCase().replace(/[^a-z0-9]+/g, '') + '.co.za'
    const localPart = `${first.toLowerCase()}.${last.toLowerCase().replace(/[^a-z0-9]/g, '')}`
    const clientEmail = `${localPart}@${domain}`
    if (taken.has(clientEmail.toLowerCase())) continue
    const clientName = `${first} ${last}`
    const subject = `Quote request — ${event.personnel} ${event.role}`
    const body = [
      `Hi NSA,`,
      ``,
      `${company} would like a quote for security cover at an upcoming engagement.`,
      ``,
      `Brief:`,
      `  • Personnel: ${event.personnel} ${event.role}`,
      `  • Duration: ${event.hours} hours`,
      `  • Site: ${event.venue}`,
      `  • Lead contact: ${clientName} (${clientEmail})`,
      ``,
      `Please send through a quote at your earliest convenience.`,
      ``,
      `Regards,`,
      `${clientName}`,
      company,
    ].join('\n')
    return { clientName, clientEmail, subject, body }
  }
  // Pool exhausted — append numeric suffix.
  let suffix = 2
  while (true) {
    const first = QUOTE_CLIENT_FIRSTNAMES[startSeed % fnPool]
    const last = QUOTE_CLIENT_SURNAMES[(startSeed * 7) % lnPool]
    const company = QUOTE_COMPANIES[startSeed % coPool]
    const event = QUOTE_EVENTS[startSeed % QUOTE_EVENTS.length]
    const domain = company.toLowerCase().replace(/[^a-z0-9]+/g, '') + '.co.za'
    const clientEmail = `${first.toLowerCase()}.${last.toLowerCase().replace(/[^a-z0-9]/g, '')}.${suffix}@${domain}`
    if (!taken.has(clientEmail.toLowerCase())) {
      const clientName = `${first} ${last}`
      return {
        clientName,
        clientEmail,
        subject: `Quote request — ${event.personnel} ${event.role}`,
        body: `Hi NSA,\n\n${company} (contact ${clientName}) would like a quote for ${event.personnel} ${event.role}, ${event.hours} hours.\n\nThanks.`,
      }
    }
    suffix += 1
  }
}

async function recruitmentConnectionId(tenantId: string): Promise<string | null> {
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { settings: true } })
  const s = (tenant?.settings ?? {}) as { recruitment?: { intakeEmail?: string } }
  const intake = s.recruitment?.intakeEmail?.toLowerCase()
  if (!intake) return null
  const conn = await prisma.emailConnection.findFirst({
    where: { tenantId, emailAddress: { equals: intake, mode: 'insensitive' } },
    select: { id: true },
  })
  return conn?.id ?? null
}

interface CreateCandidateOpts {
  tenantId: string
  userId: string
  profile: DemoCandidateProfile
  initialStatus: RecruitmentCandidateStatus
  rejectionReason?: string
}

async function createCandidateAt(opts: CreateCandidateOpts): Promise<RecruitmentCandidate> {
  const { tenantId, userId, profile, initialStatus, rejectionReason } = opts
  const candidate = await prisma.recruitmentCandidate.create({
    data: {
      tenantId,
      email: profile.email,
      fullName: profile.fullName,
      phone: profile.phone,
      extractedData: profile.extractedData as Prisma.InputJsonValue,
      checklistResult: profile.checklistResult as unknown as Prisma.InputJsonValue,
      checklistScore: profile.checklistScore,
      status: initialStatus,
      rejectionReason: rejectionReason ?? null,
      statusChangedBy: userId,
      createdBy: userId,
    },
  })
  await prisma.recruitmentStatusHistory.create({
    data: {
      tenantId,
      candidateId: candidate.id,
      fromStatus: null,
      toStatus: initialStatus,
      changedBy: userId,
      changedAt: candidate.createdAt,
      notes: `Demo tools: ${opts.profile.fullName} created directly at ${initialStatus}`,
    },
  })
  return candidate
}

/**
 * R.11: create the inbound application Conversation+Message on the
 * candidate's master thread (recr:candidate:{candidateId}) so the thread
 * starts with a real intake. State-machine transitions fired afterwards
 * append outbound emails to the same thread via the R.10 bridge.
 */
async function createMasterThreadInboundForCandidate(
  tenantId: string,
  candidateId: string,
  profile: DemoCandidateProfile,
  verdict: 'passing' | 'flagged' | 'failing'
): Promise<void> {
  const subject = `Application — ${profile.fullName}`
  const body = `Dear NSA Recruitment Office,

I would like to apply for a security operator position with NSA Security Consultants. Please find attached my CV, PSIRA certificate, medical clearance, firearm competency and ID document for your review.

Personal details:
- Full name: ${profile.fullName}
- Phone: ${profile.phone}
- Email: ${profile.email}

Kind regards,
${profile.fullName}`
  const cacheKey = upsertDemoCacheEntry(profile, verdict)
  const result = await appendRecruitmentConversationMessage({
    tenantId,
    candidateId,
    audience: 'candidate',
    templateKey: 'recruitment_inbound_application',
    toEmail: profile.email,
    fromEmail: profile.email,
    subject,
    body,
    renderedBy: null,
    direction: 'inbound',
    extraHeaders: {
      'X-Recruitment-Inbound-Application': 'true',
      'X-Recruitment-Cache-Key': cacheKey,
      'X-Demo-Tools-Source': 'demo-tools',
    },
  })
  await prisma.conversation.update({
    where: { id: result.conversationId },
    data: { subject },
  })
  await prisma.message.update({
    where: { id: result.messageId },
    data: {
      attachments: buildAttachments(profile.fullName, candidateId) as unknown as Prisma.InputJsonValue,
    },
  })
  // R.11 (revised): intentionally do NOT set candidate.sourceConversationId.
  // Inbox shows "Parse Candidate" until the operator clicks it; the Parse
  // endpoint then finds this candidate by email and links the conversation.
}

/**
 * Walk a candidate from pending_review → called_in → awaiting_assessment via
 * the state machine so every transition writes a history row + fires the
 * appropriate email through fireTransitionEmail (R.10 wiring). Used by
 * addCleared to land 6 candidates ready for grouping.
 */
async function walkToCleared(tenantId: string, candidateId: string, userId: string): Promise<void> {
  await recruitmentStateService.transitionCandidate(
    tenantId,
    candidateId,
    'called_in',
    userId,
    'Demo tools: auto-called in'
  )
  await recruitmentStateService.transitionCandidate(
    tenantId,
    candidateId,
    'awaiting_assessment',
    userId,
    'Demo tools: cleared for assessment'
  )
}

// R.11: canonical 5-PDF set for any inbound application — mirrors the
// shape the seed script uses so the inbox UI renders identical chips for
// every candidate.
function buildAttachments(fullName: string, anchorKey: string) {
  const safe = fullName.replace(/\s+/g, '_')
  return [
    { name: `${safe}_CV.pdf`, contentType: 'application/pdf', size: 245_760, key: `demo-att/${anchorKey}/cv.pdf`, url: '#' },
    { name: `${safe}_PSIRA_certificate.pdf`, contentType: 'application/pdf', size: 87_040, key: `demo-att/${anchorKey}/psira.pdf`, url: '#' },
    { name: `${safe}_medical_certificate.pdf`, contentType: 'application/pdf', size: 142_336, key: `demo-att/${anchorKey}/medical.pdf`, url: '#' },
    { name: `${safe}_firearm_competency.pdf`, contentType: 'application/pdf', size: 96_768, key: `demo-att/${anchorKey}/firearm.pdf`, url: '#' },
    { name: `${safe}_ID_document.pdf`, contentType: 'application/pdf', size: 38_912, key: `demo-att/${anchorKey}/id.pdf`, url: '#' },
  ]
}

function slugifyDemo(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

// R.11: write a cache entry to backend/seed-data/recruitment-parse-cache.json
// so Parse Candidate works against demo-tools-added applications. Persistent
// across requests; resetParseCache() ensures in-memory cache reloads.
function upsertDemoCacheEntry(profile: DemoCandidateProfile, verdict: 'passing' | 'flagged' | 'failing'): string {
  const here = fileURLToPath(import.meta.url)
  // Resolve cache file. fileURLToPath returns the file path including the
  // .ts/.js leaf, so we strip 4 levels to reach the backend root:
  //   here = .../backend/src/modules/demo-tools/demo-tools.service.ts
  //   ../../../../seed-data → .../backend/seed-data
  const cachePath = join(here, '..', '..', '..', '..', 'seed-data', 'recruitment-parse-cache.json')
  let raw: { schemaVersion?: string; comment?: string; entries: Record<string, unknown> }
  try {
    raw = JSON.parse(readFileSync(cachePath, 'utf8'))
  } catch {
    raw = { schemaVersion: '1.0', entries: {} }
  }
  const key = `candidate-${slugifyDemo(profile.fullName)}`
  raw.entries[key] = {
    summary: `Demo Tools-added candidate (${verdict})`,
    aiModel: 'claude-sonnet-4-20250514',
    aiConfidence: verdict === 'passing' ? 0.93 : verdict === 'flagged' ? 0.86 : 0.71,
    warnings: [],
    extractedData: profile.extractedData,
  }
  writeFileSync(cachePath, JSON.stringify(raw, null, 2), 'utf8')
  resetParseCache()
  return key
}

/**
 * Create a Conversation that mimics an inbound parsed application — an
 * email landing on the recruitment intake, ready for the operator to click
 * "Parse Candidate". No candidate row is created here; that happens when
 * the operator triggers the parse from the inbox.
 *
 * R.11: 5 canonical PDF attachments + subject pattern that matches the
 * frontend deriveCacheKey regex ("Application — {Name}") + a runtime cache
 * entry so Parse Candidate returns this profile's extracted data verbatim
 * instead of falling back to live parse.
 */
async function createInboundApplication(
  tenantId: string,
  userId: string,
  profile: DemoCandidateProfile,
  verdict: 'passing' | 'flagged' | 'failing'
): Promise<{ conversationId: string }> {
  const connId = await recruitmentConnectionId(tenantId)
  const subject = `Application — ${profile.fullName}`
  const senderEmail = profile.email
  const senderName = profile.fullName
  const body = `Dear NSA Recruitment Office,

I would like to apply for a security operator position with NSA Security Consultants. Please find attached my CV, PSIRA certificate, medical clearance, firearm competency and ID document for your review.

Personal details:
- Full name: ${profile.fullName}
- Phone: ${profile.phone}
- Email: ${profile.email}

I am available for an interview at short notice. Thank you for considering my application.

Kind regards,
${profile.fullName}`

  const conv = await prisma.conversation.create({
    data: {
      tenantId,
      channel: 'email',
      status: 'open',
      subject,
      senderEmail,
      senderName,
      emailConnectionId: connId,
      lastMessageAt: new Date(),
      unreadCount: 1,
    },
    select: { id: true },
  })
  const cacheKey = upsertDemoCacheEntry(profile, verdict)
  await prisma.message.create({
    data: {
      conversationId: conv.id,
      direction: 'inbound',
      channel: 'email',
      content: body,
      sentBy: null,
      attachments: buildAttachments(profile.fullName, conv.id) as unknown as Prisma.InputJsonValue,
      emailHeaders: {
        'X-Demo-Tools-Source': 'add-applications',
        'X-Recruitment-Demo-Profile': verdict,
        'X-Recruitment-Cache-Key': cacheKey,
      } as unknown as Prisma.InputJsonValue,
    },
  })
  logger.info(
    { tenantId, conversationId: conv.id, profile: profile.fullName, userId, cacheKey },
    'Demo tools: inbound application conversation created'
  )
  return { conversationId: conv.id }
}

// --- Service class ----------------------------------------------------

export class DemoToolsService {
  async addApplications(tenantId: string, userId: string, count: number): Promise<{ conversationsCreated: number }> {
    // R.16: guarantee unique fullNames per tenant by checking existing
    // recruitment candidates and skipping any pool slot already taken.
    // Falls back to appending a numeric suffix if the entire 20×20 pool
    // is exhausted (highly unlikely for a demo).
    const existing = await prisma.recruitmentCandidate.findMany({
      where: { tenantId },
      select: { fullName: true },
    })
    const taken = new Set(existing.map((c) => c.fullName))

    let created = 0
    let nextSeed = existing.length // start past the pool slots used by seed data
    for (let i = 0; i < count; i++) {
      const verdict: 'passing' | 'flagged' | 'failing' =
        i % 3 === 0 ? 'flagged' : i % 5 === 0 ? 'failing' : 'passing'
      const profile = pickUniqueProfile(verdict, nextSeed, taken)
      nextSeed = profile.nextSeedAfter
      taken.add(profile.profile.fullName)
      await createInboundApplication(tenantId, userId, profile.profile, verdict)
      created += 1
    }
    return { conversationsCreated: created }
  }

  /**
   * R.16: Inject N fresh quote-request conversations into the inbox. Each
   * conversation lands on the quoting intake EmailConnection so it surfaces
   * under the Quoting workflow chip; status 'pending' (matches real quote
   * intake). Uses the same unique-name approach as addApplications.
   */
  async addQuoteRequests(tenantId: string, userId: string, count: number): Promise<{ conversationsCreated: number }> {
    const intakeId = await quoteIntakeConnectionId(tenantId)
    if (!intakeId) {
      throw new Error(
        'Quote intake not configured. Set tenant.settings.security.quoteIntakeEmail and provision the matching EmailConnection.'
      )
    }
    const existing = await prisma.conversation.findMany({
      where: { tenantId, emailConnectionId: intakeId },
      select: { senderEmail: true },
    })
    const taken = new Set(existing.map((c) => c.senderEmail?.toLowerCase() ?? ''))

    let created = 0
    for (let i = 0; i < count; i++) {
      const request = pickQuoteRequest(existing.length + i, taken)
      taken.add(request.clientEmail.toLowerCase())
      await prisma.conversation.create({
        data: {
          tenantId,
          channel: 'email',
          status: 'pending',
          subject: request.subject,
          senderEmail: request.clientEmail,
          senderName: request.clientName,
          emailConnectionId: intakeId,
          lastMessageAt: new Date(),
          unreadCount: 1,
          messages: {
            create: {
              direction: 'inbound',
              channel: 'email',
              content: request.body,
            },
          },
        },
      })
      logger.info(
        { tenantId, userId, clientName: request.clientName, subject: request.subject },
        'Demo tools: quote request conversation created'
      )
      created += 1
    }
    return { conversationsCreated: created }
  }

  async addPassingCandidate(tenantId: string, userId: string): Promise<{ candidateId: string; fullName: string }> {
    const profile = buildProfile('passing', Date.now())
    const candidate = await createCandidateAt({
      tenantId,
      userId,
      profile,
      initialStatus: 'pending_review',
    })
    await createMasterThreadInboundForCandidate(tenantId, candidate.id, profile, 'passing')
    return { candidateId: candidate.id, fullName: candidate.fullName }
  }

  async addFlagged(tenantId: string, userId: string): Promise<{ candidateId: string; fullName: string }> {
    // R.11 spec: candidate sits at pending_review with an 11/12 profile —
    // the operator's parse re-run / manual review surfaces the flagged
    // verdict. Previously this dropped the candidate straight at
    // flagged_for_review; that bypassed the inbox triage moment.
    const profile = buildProfile('flagged', Date.now())
    const candidate = await createCandidateAt({
      tenantId,
      userId,
      profile,
      initialStatus: 'pending_review',
    })
    await createMasterThreadInboundForCandidate(tenantId, candidate.id, profile, 'flagged')
    return { candidateId: candidate.id, fullName: candidate.fullName }
  }

  async addFailingCandidate(tenantId: string, userId: string): Promise<{ candidateId: string; fullName: string }> {
    // R.11 spec: stays at pending_review; the operator must click Reject
    // manually after reviewing the 6/12 verdict. Previously this also
    // dropped the candidate at pending_review but pre-stamped the
    // rejectionReason; that read like an automatic decision. R.11 leaves
    // the reason blank so the demo lands on the operator's "Reject" CTA.
    const profile = buildProfile('failing', Date.now())
    const candidate = await createCandidateAt({
      tenantId,
      userId,
      profile,
      initialStatus: 'pending_review',
    })
    await createMasterThreadInboundForCandidate(tenantId, candidate.id, profile, 'failing')
    return { candidateId: candidate.id, fullName: candidate.fullName }
  }

  async addCleared(tenantId: string, userId: string): Promise<{ candidatesCreated: number }> {
    // R.11: build 6 candidates each with their master-thread inbound
    // application + 5 PDFs, then walk every one through the state machine
    // to awaiting_assessment. The 6th transition trips the strict
    // server-side auto-form trigger (Phase R.11 / Part 4) and a group is
    // formed immediately with the booking-request email + range
    // auto-response chain firing without operator intervention.
    const ids: string[] = []
    const profiles: DemoCandidateProfile[] = []
    for (let i = 0; i < 6; i++) {
      const profile = buildProfile('passing', Date.now() + i * 13)
      profiles.push(profile)
      const candidate = await createCandidateAt({
        tenantId,
        userId,
        profile,
        initialStatus: 'pending_review',
      })
      ids.push(candidate.id)
      await createMasterThreadInboundForCandidate(tenantId, candidate.id, profile, 'passing')
    }
    for (const id of ids) {
      await walkToCleared(tenantId, id, userId)
    }
    return { candidatesCreated: ids.length }
  }

  /**
   * R.12 commercial chain: create one Quote (armed-role line items), convert it
   * to an Invoice, mark the Invoice paid, and create the resulting Job — using
   * the real service code paths so the demo exercises production logic. Returns
   * the ids of all three so the UI can deep-link the full chain.
   */
  async runCommercialChain(request: FastifyRequest): Promise<{
    quoteId: string
    quoteNumber: string
    invoiceId: string
    invoiceNumber: string
    jobId: string
    jobName: string
  }> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId
    const stamp = Date.now()

    // 1. Client contact (idempotent via the demo email domain)
    const contact = await prisma.contact.create({
      data: {
        tenantId,
        firstName: 'Demo',
        lastName: `Client ${stamp.toString().slice(-5)}`,
        email: `commercial-chain+${stamp}${DEMO_DOMAIN}`,
        contactType: 'client',
        lifecycleStage: 'lead',
        ownerId: userId,
        createdBy: userId,
      },
    })

    // 2. Quote with armed-role line items (counts map to staffing requirements)
    const lineSpecs = [
      { description: 'Armed Guard (12h shift)', quantity: 2, unitPrice: 450 },
      { description: 'Close Protection Officer', quantity: 1, unitPrice: 1200 },
    ]
    const TAX_RATE = 15
    let subtotal = 0
    let taxAmount = 0
    const lineItems = lineSpecs.map((l, idx) => {
      const base = l.quantity * l.unitPrice
      const tax = base * (TAX_RATE / 100)
      subtotal += base
      taxAmount += tax
      return {
        description: l.description,
        quantity: l.quantity,
        unitPrice: l.unitPrice,
        taxRate: TAX_RATE,
        discount: 0,
        total: base + tax,
        sortOrder: idx,
      }
    })
    const total = subtotal + taxAmount

    const quoteCount = await prisma.quote.count({ where: { tenantId } })
    const quoteNumber = `Q-${new Date().getFullYear()}-${String(quoteCount + 1).padStart(4, '0')}-DC`

    // Realistic funnel timestamps: sent ~2h after creation, accepted ~1 day later.
    const now = Date.now()
    const sentAt = new Date(now - 26 * 60 * 60 * 1000)
    const respondedAt = new Date(now - 2 * 60 * 60 * 1000)

    const quote = await prisma.quote.create({
      data: {
        tenantId,
        quoteNumber,
        contactId: contact.id,
        status: 'accepted',
        currency: 'ZAR',
        subtotal,
        taxAmount,
        discount: 0,
        total,
        sentAt,
        viewedAt: sentAt,
        respondedAt,
        ownerId: userId,
        createdBy: userId,
        lineItems: { create: lineItems },
      },
    })

    // 3. Convert → Invoice and 4. Mark paid → Job, via the real services
    const quoteService = new QuoteService()
    const invoice = await quoteService.convertToInvoice(request, quote.id)
    const job = await invoiceService.markPaid(request, invoice.invoiceId)

    logger.info(
      { quoteId: quote.id, invoiceId: invoice.invoiceId, jobId: job.jobId, tenantId },
      'Demo Tools: commercial chain created'
    )

    return {
      quoteId: quote.id,
      quoteNumber,
      invoiceId: invoice.invoiceId,
      invoiceNumber: invoice.invoiceNumber,
      jobId: job.jobId,
      jobName: job.jobName,
    }
  }

  /**
   * Destructive: wipe all recruitment data for this tenant. Mirrors
   * scripts/reset-recruitment-data.cjs row-by-row so we can stay in
   * Prisma. Preserves tenant settings, branches, pipeline, recruitment
   * checklist, and shooting ranges; clears range.lastAssignedAt so
   * round-robin starts fresh.
   */
  async reset(tenantId: string): Promise<{
    recruitmentEmails: number
    candidates: number
    conversations: number
    groups: number
    members: number
    contractors: number
    contacts: number
  }> {
    const SEED_MARKER = 'r7-recruitment-demo-v1'
    return prisma.$transaction(async (tx) => {
      const re = await tx.recruitmentEmail.deleteMany({ where: { tenantId } })
      const agm = await tx.assessmentGroupMember.deleteMany({ where: { tenantId } })
      const ag = await tx.assessmentGroup.deleteMany({ where: { tenantId } })
      await tx.recruitmentStatusHistory.deleteMany({ where: { tenantId } })

      // ContractorProfile rows promoted from recruitment candidates: match
      // by following the contact's email pattern (seeded contacts use
      // @example.co.za; demo-tools contacts use @demo-tools.nsa-security.co.za).
      const cp = await tx.contractorProfile.deleteMany({
        where: {
          tenantId,
          contact: {
            OR: [
              { email: { endsWith: '@example.co.za' } },
              { email: { endsWith: '@demo-tools.nsa-security.co.za' } },
            ],
          },
        },
      })

      const rc = await tx.recruitmentCandidate.deleteMany({ where: { tenantId } })

      const c = await tx.contact.deleteMany({
        where: {
          tenantId,
          contactType: 'contractor',
          OR: [
            { email: { endsWith: '@example.co.za' } },
            { email: { endsWith: '@demo-tools.nsa-security.co.za' } },
          ],
        },
      })

      // Recruitment-keyed conversations (R.8/R.10 patterns) + demo-tools
      // inbound applications (no thread key but distinguishable by demo
      // marker on the message). Cascade-delete messages via FK.
      const recrConvs = await tx.conversation.findMany({
        where: {
          tenantId,
          OR: [
            { emailThreadId: { startsWith: 'recr:' } },
            { externalConversationId: { startsWith: `${SEED_MARKER}-` } },
            { messages: { some: { emailHeaders: { path: ['X-Demo-Tools-Source'], equals: 'add-applications' } } } },
          ],
        },
        select: { id: true },
      })
      const convIds = recrConvs.map((c) => c.id)
      if (convIds.length > 0) {
        await tx.message.deleteMany({ where: { conversationId: { in: convIds } } })
        await tx.conversation.deleteMany({ where: { id: { in: convIds } } })
      }

      // Reset shooting range round-robin so the next group lands deterministically.
      await tx.shootingRange.updateMany({
        where: { tenantId },
        data: { lastAssignedAt: null },
      })

      return {
        recruitmentEmails: re.count,
        candidates: rc.count,
        conversations: convIds.length,
        groups: ag.count,
        members: agm.count,
        contractors: cp.count,
        contacts: c.count,
      }
    })
  }

  /**
   * Re-run the seed script to restore the full demo baseline. Spawned as a
   * subprocess (`tsx scripts/seed-recruitment-data.ts`) so the seed script
   * stays outside the API server's rootDir and we don't need to vendor its
   * 1900-line implementation into src/. Idempotent: existing data is
   * preserved; only missing rows are added. Takes 3–10 seconds.
   */
  async restore(): Promise<{ ok: true; durationMs: number; stdoutTail: string }> {
    const { spawn } = await import('node:child_process')
    const path = await import('node:path')
    const url = await import('node:url')

    // Resolve scripts/ relative to this file at runtime. Built artifact lives
    // in dist/modules/demo-tools/ but with tsx it lives in src/modules/demo-tools/.
    // Either way, ../../../scripts/seed-recruitment-data.ts is the seed.
    const here = url.fileURLToPath(import.meta.url)
    const scriptPath = path.resolve(here, '../../../../scripts/seed-recruitment-data.ts')

    const started = Date.now()
    const buffered: string[] = []
    return new Promise((resolve, reject) => {
      // `tsx` is dev-time only — the production restore path would call a
      // pre-built version of the seed. For the demo box (which always runs
      // via tsx) this is fine.
      const child = spawn('npx', ['tsx', scriptPath], {
        cwd: path.resolve(here, '../../../..'), // backend/
        env: { ...process.env },
        shell: process.platform === 'win32',
      })
      child.stdout.on('data', (b) => buffered.push(b.toString()))
      child.stderr.on('data', (b) => buffered.push(b.toString()))
      child.on('error', reject)
      child.on('close', (code) => {
        const durationMs = Date.now() - started
        const tail = buffered.join('').split('\n').slice(-40).join('\n')
        if (code !== 0) {
          logger.error({ code, durationMs, tail }, 'Demo tools: restore subprocess exited non-zero')
          reject(new Error(`Restore failed with exit code ${code}\n${tail}`))
          return
        }
        logger.info({ durationMs }, 'Demo tools: restore subprocess complete')
        resolve({ ok: true, durationMs, stdoutTail: tail })
      })
    })
  }
}

export const demoToolsService = new DemoToolsService()
