/**
 * Recruitment Checklist Evaluator Tests — Phase R.2
 *
 * Per-criterion: positive + negative cases. Each check is exercised via the
 * full evaluator (rather than direct unit calls) so the dispatcher's
 * key-routing is exercised too.
 *
 * Also covers verdict logic:
 *   12/12 → 'passed'
 *   11/12 → 'flagged'
 *   <= 10 → 'rejected'
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { setupTestDatabase, teardownTestDatabase, cleanDatabase, getPrismaClient } from '../../helpers/test-database'
import { createTenantContext } from '../../helpers/tenant-context'
import {
  evaluateChecklist,
  deriveVerdict,
  APPROVED_TRAINING_FACILITIES,
  type ChecklistCriterion,
  type ExtractedCandidateData,
} from '../../../src/modules/recruitment-checklist/index.js'

// The 12 criteria — same id/key/label shape that provisioning seeds. Inlined
// here so the test doesn't depend on the DB-seeded checklist (we test the
// pure function).
const CRITERIA: ChecklistCriterion[] = [
  { id: '1', key: 'training_facility_approved', label: 'Facility', description: '', required: true },
  { id: '2', key: 'psira_grade_minimum_c', label: 'PSIRA', description: '', required: true },
  { id: '3', key: 'firearm_competency_valid', label: 'Firearm', description: '', required: true },
  { id: '4', key: 'first_aid_not_expired', label: 'First aid', description: '', required: true },
  { id: '5', key: 'medical_not_expired', label: 'Medical', description: '', required: true },
  { id: '6', key: 'age_21_or_older', label: 'Age', description: '', required: true },
  { id: '7', key: 'id_document_present', label: 'ID', description: '', required: true },
  { id: '8', key: 'references_minimum_2', label: 'Refs', description: '', required: true },
  { id: '9', key: 'training_within_5_years', label: 'Recency', description: '', required: true },
  { id: '10', key: 'contact_details_present', label: 'Contact', description: '', required: true },
  { id: '11', key: 'documents_minimum_2', label: 'Docs', description: '', required: true },
  { id: '12', key: 'not_in_do_not_use', label: 'DNU', description: '', required: true },
]

const NOW = new Date('2026-05-20T12:00:00.000Z')

function fullPassData(): ExtractedCandidateData {
  return {
    identity: { fullName: 'Pass Candidate', dateOfBirth: '2000-01-01' },
    contact: { email: 'pass@test.local', phone: '0111111111' },
    training: {
      facility: APPROVED_TRAINING_FACILITIES[0],
      psiraGrade: 'B',
      psiraNumber: 'PSIRA-12345',
      completionDate: '2024-03-15',
      firearmCompetency: { expiryDate: '2027-12-31' },
      firstAid: { expiryDate: '2027-06-30' },
    },
    medical: { expiryDate: '2027-09-30' },
    documents: { idDocumentPresent: true, totalCount: 5 },
    background: { references: [{ name: 'A' }, { name: 'B' }] },
  }
}

describe('Recruitment Checklist Evaluator — Phase R.2', () => {
  beforeAll(async () => {
    await setupTestDatabase()
  }, 120000)

  afterAll(async () => {
    await teardownTestDatabase()
  })

  beforeEach(async () => {
    await cleanDatabase()
  })

  describe('deriveVerdict (pure)', () => {
    it('all pass → passed', () => {
      expect(deriveVerdict(12, 12)).toBe('passed')
    })

    it('one short of all → flagged', () => {
      expect(deriveVerdict(11, 12)).toBe('flagged')
    })

    it('two or more short → rejected', () => {
      expect(deriveVerdict(10, 12)).toBe('rejected')
      expect(deriveVerdict(0, 12)).toBe('rejected')
    })

    it('handles non-12 totals (defensive)', () => {
      expect(deriveVerdict(5, 5)).toBe('passed')
      expect(deriveVerdict(4, 5)).toBe('flagged')
      expect(deriveVerdict(3, 5)).toBe('rejected')
    })
  })

  describe('full evaluator — happy path', () => {
    it('all 12 criteria pass for a complete candidate → passed', async () => {
      const ctx = await createTenantContext('eval-pass')
      const result = await evaluateChecklist(fullPassData(), CRITERIA, {
        tenantId: ctx.tenant.id,
        now: NOW,
      })
      expect(result.criteria).toHaveLength(12)
      expect(result.passedCount).toBe(12)
      expect(result.totalCount).toBe(12)
      expect(result.verdict).toBe('passed')
      expect(result.criteria.every((c) => c.pass)).toBe(true)
    })
  })

  describe('per-criterion negative cases', () => {
    // Each row provides the *complete* extracted data for that case (not an
    // overlay on fullPassData) — this makes "field absent" cases easy to express
    // and avoids deep-merge pitfalls.
    const negativeCases: Array<[string, ExtractedCandidateData, RegExp]> = [
      [
        'training_facility_approved (wrong facility)',
        { training: { facility: 'Unknown Range Inc' } },
        /not on the NSA approved list/,
      ],
      ['training_facility_approved (missing)', {}, /No training facility/],
      ['psira_grade_minimum_c (D grade)', { training: { psiraGrade: 'D' } }, /below minimum/],
      ['psira_grade_minimum_c (missing)', {}, /No PSIRA grade/],
      [
        'firearm_competency_valid (expired)',
        { training: { firearmCompetency: { expiryDate: '2020-01-01' } } },
        /expired/,
      ],
      ['first_aid_not_expired (expired)', { training: { firstAid: { expiryDate: '2020-01-01' } } }, /expired/],
      ['medical_not_expired (expired)', { medical: { expiryDate: '2020-01-01' } }, /expired/],
      ['age_21_or_older (too young)', { identity: { dateOfBirth: '2010-01-01' } }, /minimum is 21/],
      ['id_document_present (false)', { documents: { idDocumentPresent: false } }, /not in packet/],
      ['references_minimum_2 (one)', { background: { references: [{ name: 'only-one' }] } }, /1 reference/],
      ['training_within_5_years (10y old)', { training: { completionDate: '2015-01-01' } }, /more than 5 years ago/],
      ['contact_details_present (no phone)', { contact: { email: 'a@b.c', phone: null } }, /Missing phone/],
      ['contact_details_present (no email)', { contact: { email: null, phone: '01111' } }, /Missing email/],
      ['documents_minimum_2 (one)', { documents: { totalCount: 1 } }, /1 document/],
    ]

    // Map each test label to the criterion key it's actually validating.
    const labelToKey = (label: string): string => label.split(' ')[0]

    it.each(negativeCases)('%s fails with expected reason', async (label, data, reasonRegex) => {
      const ctx = await createTenantContext(`eval-neg-${Math.random().toString(36).slice(2)}`)
      const result = await evaluateChecklist(data, CRITERIA, {
        tenantId: ctx.tenant.id,
        now: NOW,
      })
      const targetKey = labelToKey(label)
      const failed = result.criteria.find((c) => c.key === targetKey)
      expect(failed).toBeDefined()
      expect(failed!.pass).toBe(false)
      expect(failed!.reason).toMatch(reasonRegex)
    })

    it('firearm_competency_valid passes when expiry is null (treated as non-expiring)', async () => {
      const ctx = await createTenantContext('eval-firearm-null')
      const data: ExtractedCandidateData = {
        ...fullPassData(),
        training: {
          ...fullPassData().training,
          firearmCompetency: { expiryDate: null },
        },
      }
      const result = await evaluateChecklist(data, CRITERIA, {
        tenantId: ctx.tenant.id,
        now: NOW,
      })
      const r = result.criteria.find((c) => c.key === 'firearm_competency_valid')
      expect(r?.pass).toBe(true)
    })
  })

  describe('not_in_do_not_use — touches the DB', () => {
    it('passes when no matching do_not_use candidate exists for tenant', async () => {
      const ctx = await createTenantContext('eval-dnu-clean')
      const result = await evaluateChecklist(fullPassData(), CRITERIA, {
        tenantId: ctx.tenant.id,
        now: NOW,
      })
      const dnu = result.criteria.find((c) => c.key === 'not_in_do_not_use')
      expect(dnu?.pass).toBe(true)
    })

    it('fails when a sibling candidate in this tenant has do_not_use status with the same email', async () => {
      const ctx = await createTenantContext('eval-dnu-match')
      const prisma = getPrismaClient()
      await prisma.recruitmentCandidate.create({
        data: {
          tenantId: ctx.tenant.id,
          email: 'pass@test.local',
          fullName: 'Previously banned',
          status: 'do_not_use',
          createdBy: ctx.user.id,
        },
      })
      const result = await evaluateChecklist(fullPassData(), CRITERIA, {
        tenantId: ctx.tenant.id,
        now: NOW,
      })
      const dnu = result.criteria.find((c) => c.key === 'not_in_do_not_use')
      expect(dnu?.pass).toBe(false)
      expect(dnu?.reason).toMatch(/previously marked do-not-use/)
    })

    it("honours tenant isolation — another tenant's do_not_use does NOT trigger", async () => {
      const ctxA = await createTenantContext('eval-dnu-iso-a')
      const ctxB = await createTenantContext('eval-dnu-iso-b')
      const prisma = getPrismaClient()
      await prisma.recruitmentCandidate.create({
        data: {
          tenantId: ctxB.tenant.id,
          email: 'pass@test.local',
          fullName: 'Other tenant banned',
          status: 'do_not_use',
          createdBy: ctxB.user.id,
        },
      })
      const result = await evaluateChecklist(fullPassData(), CRITERIA, {
        tenantId: ctxA.tenant.id,
        now: NOW,
      })
      const dnu = result.criteria.find((c) => c.key === 'not_in_do_not_use')
      expect(dnu?.pass).toBe(true)
    })

    it('excludeCandidateId prevents self-match on re-evaluation', async () => {
      const ctx = await createTenantContext('eval-dnu-self')
      const prisma = getPrismaClient()
      const own = await prisma.recruitmentCandidate.create({
        data: {
          tenantId: ctx.tenant.id,
          email: 'pass@test.local',
          fullName: 'Self',
          // Pretend this row IS the one we're re-evaluating and it happens
          // to already be in do_not_use (e.g. operator wants to un-reject).
          status: 'do_not_use',
          createdBy: ctx.user.id,
        },
      })
      const result = await evaluateChecklist(fullPassData(), CRITERIA, {
        tenantId: ctx.tenant.id,
        excludeCandidateId: own.id,
        now: NOW,
      })
      const dnu = result.criteria.find((c) => c.key === 'not_in_do_not_use')
      expect(dnu?.pass).toBe(true)
    })
  })

  describe('flagged verdict', () => {
    it('exactly one failing criterion produces flagged', async () => {
      const ctx = await createTenantContext('eval-flagged')
      const data: ExtractedCandidateData = {
        ...fullPassData(),
        documents: { ...fullPassData().documents, totalCount: 1 }, // fail this one only
      }
      const result = await evaluateChecklist(data, CRITERIA, {
        tenantId: ctx.tenant.id,
        now: NOW,
      })
      expect(result.passedCount).toBe(11)
      expect(result.verdict).toBe('flagged')
    })
  })
})
