/**
 * Recruitment Candidates — service integration tests (Phase R.2)
 *
 * Covers list/get/create/update/delete + transition + evaluate against a real
 * Postgres testcontainer. State machine rules and tenant isolation invariants
 * apply to every mutator.
 */

import type { FastifyRequest } from 'fastify'
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { setupTestDatabase, teardownTestDatabase, cleanDatabase, getPrismaClient } from '../../helpers/test-database'
import { createTenantContext, type TenantContext } from '../../helpers/tenant-context'
import { recruitmentCandidatesService } from '../../../src/modules/recruitment-candidates/recruitment-candidates.service.js'
import { ConflictError, NotFoundError, BadRequestError } from '../../../src/utils/errors.js'

function mockRequest(ctx: TenantContext): FastifyRequest {
  return {
    tenant: { id: ctx.tenant.id, slug: ctx.tenant.slug },
    user: { userId: ctx.user.id, email: ctx.user.email },
    tenantUser: { id: ctx.tenantUser.id, role: { name: ctx.role.name } },
  } as unknown as FastifyRequest
}

// Seed the per-tenant checklist (the evaluator needs it).
async function seedChecklist(ctx: TenantContext) {
  const prisma = getPrismaClient()
  await prisma.recruitmentChecklist.create({
    data: {
      tenantId: ctx.tenant.id,
      criteria: [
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
      ],
    },
  })
}

describe('RecruitmentCandidatesService — Phase R.2', () => {
  beforeAll(async () => {
    await setupTestDatabase()
  }, 120000)

  afterAll(async () => {
    await teardownTestDatabase()
  })

  beforeEach(async () => {
    await cleanDatabase()
  })

  describe('create + list + getById', () => {
    it('creates a candidate, lists it, and reads it back', async () => {
      const ctx = await createTenantContext('cand-crud')
      const req = mockRequest(ctx)

      const created = await recruitmentCandidatesService.create(req, {
        email: 'alice@test.local',
        fullName: 'Alice Tester',
        phone: '0111111111',
      })
      expect(created.id).toBeDefined()
      expect(created.status).toBe('pending_review')
      expect(created.email).toBe('alice@test.local')

      const listed = await recruitmentCandidatesService.list(req, {
        page: 1,
        limit: 10,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      })
      expect(listed.items).toHaveLength(1)
      expect(listed.items[0].id).toBe(created.id)
      expect(listed.pagination.total).toBe(1)

      const got = await recruitmentCandidatesService.getById(req, created.id)
      expect(got.id).toBe(created.id)
    })

    it('rejects duplicate email within same tenant', async () => {
      const ctx = await createTenantContext('cand-dup')
      const req = mockRequest(ctx)
      await recruitmentCandidatesService.create(req, {
        email: 'alice@test.local',
        fullName: 'Alice',
      })
      await expect(
        recruitmentCandidatesService.create(req, {
          email: 'alice@test.local',
          fullName: 'Other',
        })
      ).rejects.toThrow(ConflictError)
    })

    it('allows the same email across tenants', async () => {
      const ctxA = await createTenantContext('cand-iso-a')
      const ctxB = await createTenantContext('cand-iso-b')
      await recruitmentCandidatesService.create(mockRequest(ctxA), {
        email: 'shared@test.local',
        fullName: 'A',
      })
      const b = await recruitmentCandidatesService.create(mockRequest(ctxB), {
        email: 'shared@test.local',
        fullName: 'B',
      })
      expect(b.tenantId).toBe(ctxB.tenant.id)
    })

    it('list filter by status returns only matching candidates', async () => {
      const ctx = await createTenantContext('cand-filter')
      const prisma = getPrismaClient()
      await prisma.recruitmentCandidate.createMany({
        data: [
          {
            tenantId: ctx.tenant.id,
            email: 'a@test.local',
            fullName: 'A',
            status: 'pending_review',
            createdBy: ctx.user.id,
          },
          {
            tenantId: ctx.tenant.id,
            email: 'b@test.local',
            fullName: 'B',
            status: 'called_in',
            createdBy: ctx.user.id,
          },
        ],
      })
      const req = mockRequest(ctx)
      const onlyPending = await recruitmentCandidatesService.list(req, {
        page: 1,
        limit: 10,
        status: 'pending_review',
        sortBy: 'createdAt',
        sortOrder: 'desc',
      })
      expect(onlyPending.items).toHaveLength(1)
      expect(onlyPending.items[0].email).toBe('a@test.local')
    })

    it('tenant isolation: getById in another tenant raises NotFoundError', async () => {
      const ctxA = await createTenantContext('cand-iso-get-a')
      const ctxB = await createTenantContext('cand-iso-get-b')
      const c = await recruitmentCandidatesService.create(mockRequest(ctxA), {
        email: 'iso@test.local',
        fullName: 'Iso',
      })
      await expect(recruitmentCandidatesService.getById(mockRequest(ctxB), c.id)).rejects.toThrow(NotFoundError)
    })
  })

  describe('update', () => {
    it('updates name + phone + extracted data', async () => {
      const ctx = await createTenantContext('cand-update')
      const req = mockRequest(ctx)
      const c = await recruitmentCandidatesService.create(req, {
        email: 'a@test.local',
        fullName: 'Old Name',
      })
      const updated = await recruitmentCandidatesService.update(req, c.id, {
        fullName: 'New Name',
        phone: '0999999999',
        extractedData: { identity: { dateOfBirth: '2000-01-01' } },
      })
      expect(updated.fullName).toBe('New Name')
      expect(updated.phone).toBe('0999999999')
      expect((updated.extractedData as { identity: { dateOfBirth: string } }).identity.dateOfBirth).toBe('2000-01-01')
    })

    it('rejects email conflict with another tenant candidate', async () => {
      const ctx = await createTenantContext('cand-update-conflict')
      const req = mockRequest(ctx)
      const a = await recruitmentCandidatesService.create(req, {
        email: 'a@test.local',
        fullName: 'A',
      })
      await recruitmentCandidatesService.create(req, {
        email: 'b@test.local',
        fullName: 'B',
      })
      await expect(recruitmentCandidatesService.update(req, a.id, { email: 'b@test.local' })).rejects.toThrow(
        ConflictError
      )
    })
  })

  describe('transition', () => {
    it('uses the state machine — happy path pending → called_in', async () => {
      const ctx = await createTenantContext('cand-trans-happy')
      const req = mockRequest(ctx)
      const c = await recruitmentCandidatesService.create(req, {
        email: 'a@test.local',
        fullName: 'A',
      })
      const after = await recruitmentCandidatesService.transition(req, c.id, {
        toStatus: 'called_in',
        notes: 'looks good',
      })
      expect(after.status).toBe('called_in')

      const history = await recruitmentCandidatesService.getHistory(req, c.id)
      expect(history).toHaveLength(1)
      expect(history[0].fromStatus).toBe('pending_review')
      expect(history[0].toStatus).toBe('called_in')
      expect(history[0].notes).toBe('looks good')
    })

    it('rejects illegal transitions through the service layer', async () => {
      const ctx = await createTenantContext('cand-trans-illegal')
      const req = mockRequest(ctx)
      const c = await recruitmentCandidatesService.create(req, {
        email: 'a@test.local',
        fullName: 'A',
      })
      await expect(recruitmentCandidatesService.transition(req, c.id, { toStatus: 'grouped' })).rejects.toThrow(
        BadRequestError
      )
    })

    it("tenant isolation: cannot transition another tenant's candidate", async () => {
      const ctxA = await createTenantContext('cand-trans-iso-a')
      const ctxB = await createTenantContext('cand-trans-iso-b')
      const c = await recruitmentCandidatesService.create(mockRequest(ctxA), {
        email: 'a@test.local',
        fullName: 'A',
      })
      await expect(
        recruitmentCandidatesService.transition(mockRequest(ctxB), c.id, { toStatus: 'called_in' })
      ).rejects.toThrow(NotFoundError)
    })
  })

  describe('softDelete', () => {
    it('transitions to rejected and stores the reason', async () => {
      const ctx = await createTenantContext('cand-soft-delete')
      const req = mockRequest(ctx)
      const c = await recruitmentCandidatesService.create(req, {
        email: 'a@test.local',
        fullName: 'A',
      })
      const after = await recruitmentCandidatesService.softDelete(req, c.id, 'spam application')
      expect(after.status).toBe('rejected')
      expect(after.rejectionReason).toBe('spam application')
    })

    it('is idempotent on already-rejected candidates', async () => {
      const ctx = await createTenantContext('cand-soft-delete-idem')
      const prisma = getPrismaClient()
      const c = await prisma.recruitmentCandidate.create({
        data: {
          tenantId: ctx.tenant.id,
          email: 'a@test.local',
          fullName: 'A',
          status: 'rejected',
          createdBy: ctx.user.id,
        },
      })
      const req = mockRequest(ctx)
      const after = await recruitmentCandidatesService.softDelete(req, c.id)
      expect(after.status).toBe('rejected')
    })
  })

  describe('evaluate', () => {
    it('runs the checklist and persists result + score (does NOT auto-transition)', async () => {
      const ctx = await createTenantContext('cand-eval')
      await seedChecklist(ctx)
      const req = mockRequest(ctx)
      const c = await recruitmentCandidatesService.create(req, {
        email: 'a@test.local',
        fullName: 'A',
        extractedData: {
          // Provide partial data → some criteria fail → verdict should be 'rejected'.
          identity: { dateOfBirth: '2000-01-01' },
          contact: { email: 'a@test.local', phone: '01111' },
        },
      })
      const { candidate, evaluation } = await recruitmentCandidatesService.evaluate(req, c.id)
      expect(candidate.status).toBe('pending_review') // unchanged
      expect(candidate.checklistScore).toBe(evaluation.passedCount)
      expect(evaluation.totalCount).toBe(12)
      expect(evaluation.verdict).toBe('rejected')
    })

    it('throws BadRequestError if the tenant has no checklist configured', async () => {
      const ctx = await createTenantContext('cand-eval-no-checklist')
      const req = mockRequest(ctx)
      const c = await recruitmentCandidatesService.create(req, {
        email: 'a@test.local',
        fullName: 'A',
      })
      await expect(recruitmentCandidatesService.evaluate(req, c.id)).rejects.toThrow(BadRequestError)
    })
  })

  describe('getHistory', () => {
    it('returns the full transition history in order', async () => {
      const ctx = await createTenantContext('cand-history')
      const req = mockRequest(ctx)
      const c = await recruitmentCandidatesService.create(req, {
        email: 'a@test.local',
        fullName: 'A',
      })
      await recruitmentCandidatesService.transition(req, c.id, { toStatus: 'called_in' })
      await recruitmentCandidatesService.transition(req, c.id, { toStatus: 'awaiting_assessment' })
      const history = await recruitmentCandidatesService.getHistory(req, c.id)
      expect(history.map((h) => `${h.fromStatus}→${h.toStatus}`)).toEqual([
        'pending_review→called_in',
        'called_in→awaiting_assessment',
      ])
    })
  })
})
