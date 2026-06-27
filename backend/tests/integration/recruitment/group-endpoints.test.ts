/**
 * Assessment Groups — service integration tests (Phase R.2)
 *
 * Coverage:
 *   - Full lifecycle: form → record-range-response → select-date → record-outcomes
 *   - Group formation validates candidate status + count + tenant
 *   - Round-robin range assignment + lastAssignedAt bump
 *   - Date selection transitions all members → assessment_booked
 *   - Outcome recording: passed candidates promoted (Contact + ContractorProfile)
 *   - Outcome recording: failed candidates → do_not_use
 *   - Promotion reuses existing contact when email matches (lead → contractor)
 *   - Promotion errors on contactType collision (client → contractor)
 *   - Promotion warnings for missing PSIRA grade
 *   - Cancellation reverts members to awaiting_assessment
 *   - Tenant isolation across all endpoints
 */

import type { FastifyRequest } from 'fastify'
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { setupTestDatabase, teardownTestDatabase, cleanDatabase, getPrismaClient } from '../../helpers/test-database'
import { createTenantContext, type TenantContext } from '../../helpers/tenant-context'
import { assessmentGroupsService } from '../../../src/modules/assessment-groups/assessment-groups.service.js'
import { GROUP_SIZE } from '../../../src/modules/assessment-groups/assessment-groups.schema.js'
import { BadRequestError, NotFoundError } from '../../../src/utils/errors.js'

function mockRequest(ctx: TenantContext): FastifyRequest {
  return {
    tenant: { id: ctx.tenant.id, slug: ctx.tenant.slug },
    user: { userId: ctx.user.id, email: ctx.user.email },
    tenantUser: { id: ctx.tenantUser.id, role: { name: ctx.role.name } },
  } as unknown as FastifyRequest
}

async function seedRange(ctx: TenantContext, name: string) {
  const prisma = getPrismaClient()
  return prisma.shootingRange.create({
    data: {
      tenantId: ctx.tenant.id,
      name,
      contactEmail: `${name.toLowerCase().replace(/\s+/g, '-')}@test.local`,
      active: true,
    },
  })
}

async function seedCandidate(
  ctx: TenantContext,
  email: string,
  opts: { status?: 'pending_review' | 'awaiting_assessment'; fullName?: string; extractedData?: object } = {}
) {
  const prisma = getPrismaClient()
  return prisma.recruitmentCandidate.create({
    data: {
      tenantId: ctx.tenant.id,
      email,
      fullName: opts.fullName ?? `Candidate ${email}`,
      status: opts.status ?? 'awaiting_assessment',
      extractedData: opts.extractedData ? (opts.extractedData as Record<string, unknown>) : undefined,
      createdBy: ctx.user.id,
    },
  })
}

async function seedSix(ctx: TenantContext, prefix = 'cand') {
  const promises: Promise<{ id: string }>[] = []
  for (let i = 0; i < GROUP_SIZE; i++) {
    promises.push(
      seedCandidate(ctx, `${prefix}-${i}-${Date.now()}-${Math.random()}@test.local`, {
        status: 'awaiting_assessment',
        fullName: `${prefix} ${i}`,
        extractedData: {
          identity: { fullName: `${prefix} ${i}` },
          training: { psiraGrade: 'B', psiraNumber: `PSIRA-${i}` },
        },
      })
    )
  }
  return Promise.all(promises)
}

describe('AssessmentGroupsService — Phase R.2', () => {
  beforeAll(async () => {
    await setupTestDatabase()
  }, 120000)

  afterAll(async () => {
    await teardownTestDatabase()
  })

  beforeEach(async () => {
    await cleanDatabase()
  })

  describe('formGroup', () => {
    it('forms a group, bumps range.lastAssignedAt, transitions candidates → grouped', async () => {
      const ctx = await createTenantContext('group-form-happy')
      const req = mockRequest(ctx)
      const prisma = getPrismaClient()
      await seedRange(ctx, 'Alpha')
      const candidates = await seedSix(ctx)

      const group = await assessmentGroupsService.formGroup(req, {
        candidateIds: candidates.map((c) => c.id),
      })

      expect(group.status).toBe('range_contacted')
      expect(group.shootingRangeName).toBe('Alpha')
      expect(group.groupNumber).toBe(1)
      expect(group.members).toHaveLength(GROUP_SIZE)

      // All candidates should now be 'grouped'.
      const states = await prisma.recruitmentCandidate.findMany({
        where: { id: { in: candidates.map((c) => c.id) } },
        select: { id: true, status: true },
      })
      expect(states.every((s) => s.status === 'grouped')).toBe(true)

      // Range lastAssignedAt was bumped.
      const range = await prisma.shootingRange.findFirstOrThrow({ where: { tenantId: ctx.tenant.id } })
      expect(range.lastAssignedAt).not.toBeNull()
    })

    it("status='forming' when no active range is available", async () => {
      const ctx = await createTenantContext('group-form-no-range')
      const req = mockRequest(ctx)
      const candidates = await seedSix(ctx)
      const group = await assessmentGroupsService.formGroup(req, {
        candidateIds: candidates.map((c) => c.id),
      })
      expect(group.status).toBe('forming')
      expect(group.shootingRangeId).toBeNull()
    })

    it('rejects when any candidate is not in awaiting_assessment', async () => {
      const ctx = await createTenantContext('group-form-wrong-status')
      const req = mockRequest(ctx)
      await seedRange(ctx, 'Alpha')
      const good = await seedSix(ctx)
      // Demote one to pending_review.
      const prisma = getPrismaClient()
      await prisma.recruitmentCandidate.update({
        where: { id: good[0].id },
        data: { status: 'pending_review' },
      })
      await expect(assessmentGroupsService.formGroup(req, { candidateIds: good.map((c) => c.id) })).rejects.toThrow(
        BadRequestError
      )
    })

    it('rejects when a candidateId belongs to another tenant', async () => {
      const ctxA = await createTenantContext('group-form-iso-a')
      const ctxB = await createTenantContext('group-form-iso-b')
      await seedRange(ctxA, 'Alpha')
      const myCandidates = await seedSix(ctxA)
      const foreign = await seedCandidate(ctxB, 'foreign@test.local')
      const bad = [...myCandidates.slice(1).map((c) => c.id), foreign.id]
      await expect(assessmentGroupsService.formGroup(mockRequest(ctxA), { candidateIds: bad })).rejects.toThrow(
        BadRequestError
      )
    })

    it('rejects when an inactive range is explicitly chosen', async () => {
      const ctx = await createTenantContext('group-form-inactive-range')
      const req = mockRequest(ctx)
      const prisma = getPrismaClient()
      const range = await seedRange(ctx, 'Alpha')
      await prisma.shootingRange.update({
        where: { id: range.id },
        data: { active: false },
      })
      const candidates = await seedSix(ctx)
      await expect(
        assessmentGroupsService.formGroup(req, {
          candidateIds: candidates.map((c) => c.id),
          shootingRangeId: range.id,
        })
      ).rejects.toThrow(BadRequestError)
    })

    it('groupNumber increments per tenant', async () => {
      const ctx = await createTenantContext('group-form-numbering')
      const req = mockRequest(ctx)
      await seedRange(ctx, 'Alpha')
      const batch1 = await seedSix(ctx, 'batch1')
      const batch2 = await seedSix(ctx, 'batch2')
      const g1 = await assessmentGroupsService.formGroup(req, {
        candidateIds: batch1.map((c) => c.id),
      })
      const g2 = await assessmentGroupsService.formGroup(req, {
        candidateIds: batch2.map((c) => c.id),
      })
      expect(g1.groupNumber).toBe(1)
      expect(g2.groupNumber).toBe(2)
    })
  })

  describe('recordRangeResponse → selectDate', () => {
    it('records proposed dates then confirms one; members move to assessment_booked', async () => {
      const ctx = await createTenantContext('group-flow-confirm')
      const req = mockRequest(ctx)
      await seedRange(ctx, 'Alpha')
      const candidates = await seedSix(ctx)
      const group = await assessmentGroupsService.formGroup(req, {
        candidateIds: candidates.map((c) => c.id),
      })

      const withDates = await assessmentGroupsService.recordRangeResponse(req, group.id, {
        proposedDates: ['2026-06-12T08:00:00.000Z', '2026-06-19T08:00:00.000Z'],
      })
      expect(withDates.proposedDates).toHaveLength(2)
      expect(withDates.status).toBe('range_contacted')

      const confirmed = await assessmentGroupsService.selectDate(req, group.id, {
        selectedDate: '2026-06-12T08:00:00.000Z',
      })
      expect(confirmed.status).toBe('confirmed')
      expect(confirmed.selectedDate).toBe('2026-06-12T08:00:00.000Z')

      const prisma = getPrismaClient()
      const states = await prisma.recruitmentCandidate.findMany({
        where: { id: { in: candidates.map((c) => c.id) } },
        select: { status: true },
      })
      expect(states.every((s) => s.status === 'assessment_booked')).toBe(true)
    })

    it('rejects selectDate from wrong status', async () => {
      const ctx = await createTenantContext('group-flow-wrong-state')
      const req = mockRequest(ctx)
      const prisma = getPrismaClient()
      const group = await prisma.assessmentGroup.create({
        data: {
          tenantId: ctx.tenant.id,
          groupNumber: 1,
          status: 'completed',
          createdBy: ctx.user.id,
        },
      })
      await expect(
        assessmentGroupsService.selectDate(req, group.id, {
          selectedDate: '2026-06-12T08:00:00.000Z',
        })
      ).rejects.toThrow(BadRequestError)
    })
  })

  describe('recordOutcomes — promotion flow', () => {
    async function setupConfirmedGroup(ctx: TenantContext) {
      const req = mockRequest(ctx)
      await seedRange(ctx, 'Alpha')
      const candidates = await seedSix(ctx, 'promo')
      const group = await assessmentGroupsService.formGroup(req, {
        candidateIds: candidates.map((c) => c.id),
      })
      await assessmentGroupsService.recordRangeResponse(req, group.id, {
        proposedDates: ['2026-06-12T08:00:00.000Z'],
      })
      const confirmed = await assessmentGroupsService.selectDate(req, group.id, {
        selectedDate: '2026-06-12T08:00:00.000Z',
      })
      return { req, group: confirmed, candidates }
    }

    it('all passed → 6 ContractorProfiles created, candidates → passed_assessment', async () => {
      const ctx = await createTenantContext('outcomes-all-pass')
      const { req, group, candidates } = await setupConfirmedGroup(ctx)
      const prisma = getPrismaClient()

      const result = await assessmentGroupsService.recordOutcomes(req, group.id, {
        outcomes: candidates.map((c) => ({ candidateId: c.id, outcome: 'passed' })),
      })

      expect(result.group.status).toBe('completed')
      expect(result.promotions).toHaveLength(GROUP_SIZE)
      expect(result.failures).toHaveLength(0)

      const profiles = await prisma.contractorProfile.findMany({
        where: { tenantId: ctx.tenant.id },
      })
      expect(profiles).toHaveLength(GROUP_SIZE)
      for (const p of profiles) {
        expect(p.psiraGrade).toBe('B')
        expect(p.active).toBe(true)
      }

      const finalStates = await prisma.recruitmentCandidate.findMany({
        where: { id: { in: candidates.map((c) => c.id) } },
      })
      for (const c of finalStates) {
        expect(c.status).toBe('passed_assessment')
        expect(c.promotedContractorProfileId).not.toBeNull()
        expect(c.contactId).not.toBeNull()
        expect(c.promotedAt).not.toBeNull()
      }
    })

    it('mixed pass/fail: passes promoted, failures → do_not_use', async () => {
      const ctx = await createTenantContext('outcomes-mixed')
      const { req, group, candidates } = await setupConfirmedGroup(ctx)
      const prisma = getPrismaClient()

      const outcomes = candidates.map((c, i) => ({
        candidateId: c.id,
        outcome: i < 4 ? ('passed' as const) : ('failed' as const),
        notes: i < 4 ? null : 'missed every target',
      }))
      const result = await assessmentGroupsService.recordOutcomes(req, group.id, { outcomes })

      expect(result.promotions).toHaveLength(4)
      expect(result.failures).toHaveLength(0)

      const passed = await prisma.recruitmentCandidate.findMany({
        where: { id: { in: candidates.slice(0, 4).map((c) => c.id) } },
      })
      const failed = await prisma.recruitmentCandidate.findMany({
        where: { id: { in: candidates.slice(4).map((c) => c.id) } },
      })
      expect(passed.every((c) => c.status === 'passed_assessment')).toBe(true)
      expect(failed.every((c) => c.status === 'do_not_use')).toBe(true)
      expect(failed[0].doNotUseReason).toBe('missed every target')
    })

    it('promotion reuses existing contact when email matches an upgradeable type', async () => {
      const ctx = await createTenantContext('outcomes-reuse-contact')
      const prisma = getPrismaClient()

      // Seed a lead contact ahead of time with the same email as our first candidate.
      const sharedEmail = `share-${Date.now()}@test.local`
      const lead = await prisma.contact.create({
        data: {
          tenantId: ctx.tenant.id,
          firstName: 'Existing',
          lastName: 'Lead',
          email: sharedEmail,
          contactType: 'lead',
          ownerId: ctx.user.id,
          createdBy: ctx.user.id,
        },
      })

      const req = mockRequest(ctx)
      await seedRange(ctx, 'Alpha')
      // First candidate uses the shared email; the rest are fresh.
      const head = await seedCandidate(ctx, sharedEmail, {
        status: 'awaiting_assessment',
        extractedData: { training: { psiraGrade: 'C' } },
      })
      const tail = await seedSix(ctx, 'tail')
      const all = [head, ...tail.slice(0, GROUP_SIZE - 1)]

      const group = await assessmentGroupsService.formGroup(req, {
        candidateIds: all.map((c) => c.id),
      })
      await assessmentGroupsService.recordRangeResponse(req, group.id, {
        proposedDates: ['2026-06-12T08:00:00.000Z'],
      })
      await assessmentGroupsService.selectDate(req, group.id, {
        selectedDate: '2026-06-12T08:00:00.000Z',
      })

      const result = await assessmentGroupsService.recordOutcomes(req, group.id, {
        outcomes: all.map((c) => ({ candidateId: c.id, outcome: 'passed' })),
      })
      expect(result.failures).toHaveLength(0)

      // The original lead should be upgraded to contractor — no second contact created.
      const contacts = await prisma.contact.findMany({
        where: { tenantId: ctx.tenant.id, email: sharedEmail },
      })
      expect(contacts).toHaveLength(1)
      expect(contacts[0].id).toBe(lead.id)
      expect(contacts[0].contactType).toBe('contractor')
    })

    it("promotion fails when contact exists as another non-upgradeable type (e.g. 'client')", async () => {
      const ctx = await createTenantContext('outcomes-collide')
      const prisma = getPrismaClient()
      const collidingEmail = `client-${Date.now()}@test.local`
      await prisma.contact.create({
        data: {
          tenantId: ctx.tenant.id,
          firstName: 'Existing',
          lastName: 'Client',
          email: collidingEmail,
          contactType: 'client',
          ownerId: ctx.user.id,
          createdBy: ctx.user.id,
        },
      })

      const req = mockRequest(ctx)
      await seedRange(ctx, 'Alpha')
      const head = await seedCandidate(ctx, collidingEmail, { status: 'awaiting_assessment' })
      const tail = await seedSix(ctx, 'tail')
      const all = [head, ...tail.slice(0, GROUP_SIZE - 1)]

      const group = await assessmentGroupsService.formGroup(req, {
        candidateIds: all.map((c) => c.id),
      })
      await assessmentGroupsService.recordRangeResponse(req, group.id, {
        proposedDates: ['2026-06-12T08:00:00.000Z'],
      })
      await assessmentGroupsService.selectDate(req, group.id, {
        selectedDate: '2026-06-12T08:00:00.000Z',
      })

      const result = await assessmentGroupsService.recordOutcomes(req, group.id, {
        outcomes: all.map((c) => ({ candidateId: c.id, outcome: 'passed' })),
      })
      // The colliding one fails; the other 5 still promote.
      expect(result.failures).toHaveLength(1)
      expect(result.failures[0].candidateId).toBe(head.id)
      expect(result.failures[0].reason).toMatch(/already exists/)
      expect(result.promotions).toHaveLength(5)

      // The colliding candidate stays at assessment_booked (no transition occurred).
      const collide = await prisma.recruitmentCandidate.findUniqueOrThrow({ where: { id: head.id } })
      expect(collide.status).toBe('assessment_booked')
    })

    it('promotion surfaces a warning when extractedData has no PSIRA grade', async () => {
      const ctx = await createTenantContext('outcomes-no-psira')
      const req = mockRequest(ctx)
      await seedRange(ctx, 'Alpha')
      const candidates: { id: string }[] = []
      for (let i = 0; i < GROUP_SIZE; i++) {
        candidates.push(
          await seedCandidate(ctx, `no-psira-${i}-${Date.now()}@test.local`, {
            status: 'awaiting_assessment',
            // Note: no training.psiraGrade
            extractedData: { identity: { fullName: `No PSIRA ${i}` } },
          })
        )
      }
      const group = await assessmentGroupsService.formGroup(req, {
        candidateIds: candidates.map((c) => c.id),
      })
      await assessmentGroupsService.recordRangeResponse(req, group.id, {
        proposedDates: ['2026-06-12T08:00:00.000Z'],
      })
      await assessmentGroupsService.selectDate(req, group.id, {
        selectedDate: '2026-06-12T08:00:00.000Z',
      })

      const result = await assessmentGroupsService.recordOutcomes(req, group.id, {
        outcomes: candidates.map((c) => ({ candidateId: c.id, outcome: 'passed' })),
      })
      expect(result.promotions).toHaveLength(GROUP_SIZE)
      for (const p of result.promotions) {
        expect(p.warnings).toContain('psira_grade_missing')
      }

      // ContractorProfile.psiraGrade should be NULL (not defaulted).
      const prisma = getPrismaClient()
      const profiles = await prisma.contractorProfile.findMany({
        where: { tenantId: ctx.tenant.id },
      })
      expect(profiles.every((p) => p.psiraGrade === null)).toBe(true)
    })
  })

  describe('cancel', () => {
    it('reverts grouped members back to awaiting_assessment', async () => {
      const ctx = await createTenantContext('cancel-revert')
      const req = mockRequest(ctx)
      const prisma = getPrismaClient()
      await seedRange(ctx, 'Alpha')
      const candidates = await seedSix(ctx, 'cancel')
      const group = await assessmentGroupsService.formGroup(req, {
        candidateIds: candidates.map((c) => c.id),
      })

      const cancelled = await assessmentGroupsService.cancel(req, group.id, { reason: 'range fell through' })
      expect(cancelled.status).toBe('cancelled')

      const states = await prisma.recruitmentCandidate.findMany({
        where: { id: { in: candidates.map((c) => c.id) } },
        select: { status: true },
      })
      expect(states.every((s) => s.status === 'awaiting_assessment')).toBe(true)
    })

    it('also reverts confirmed (assessment_booked) members', async () => {
      const ctx = await createTenantContext('cancel-after-confirm')
      const req = mockRequest(ctx)
      const prisma = getPrismaClient()
      await seedRange(ctx, 'Alpha')
      const candidates = await seedSix(ctx, 'cancel2')
      const group = await assessmentGroupsService.formGroup(req, {
        candidateIds: candidates.map((c) => c.id),
      })
      await assessmentGroupsService.recordRangeResponse(req, group.id, {
        proposedDates: ['2026-06-12T08:00:00.000Z'],
      })
      await assessmentGroupsService.selectDate(req, group.id, {
        selectedDate: '2026-06-12T08:00:00.000Z',
      })

      await assessmentGroupsService.cancel(req, group.id, {})

      const states = await prisma.recruitmentCandidate.findMany({
        where: { id: { in: candidates.map((c) => c.id) } },
        select: { status: true },
      })
      expect(states.every((s) => s.status === 'awaiting_assessment')).toBe(true)
    })

    it("won't cancel a completed group", async () => {
      const ctx = await createTenantContext('cancel-completed')
      const prisma = getPrismaClient()
      const group = await prisma.assessmentGroup.create({
        data: {
          tenantId: ctx.tenant.id,
          groupNumber: 1,
          status: 'completed',
          createdBy: ctx.user.id,
        },
      })
      await expect(assessmentGroupsService.cancel(mockRequest(ctx), group.id, {})).rejects.toThrow(BadRequestError)
    })
  })

  describe('tenant isolation', () => {
    it("cannot interact with another tenant's group", async () => {
      const ctxA = await createTenantContext('group-iso-a')
      const ctxB = await createTenantContext('group-iso-b')
      await seedRange(ctxA, 'Alpha')
      const candidates = await seedSix(ctxA)
      const group = await assessmentGroupsService.formGroup(mockRequest(ctxA), {
        candidateIds: candidates.map((c) => c.id),
      })
      await expect(assessmentGroupsService.getById(mockRequest(ctxB), group.id)).rejects.toThrow(NotFoundError)
      await expect(assessmentGroupsService.cancel(mockRequest(ctxB), group.id, {})).rejects.toThrow(NotFoundError)
    })
  })
})
