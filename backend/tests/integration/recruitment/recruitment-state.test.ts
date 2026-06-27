/**
 * Recruitment State Machine Tests — Phase R.1
 *
 * Verifies the central RecruitmentStateService:
 *   - Every valid transition succeeds and writes one RecruitmentStatusHistory row
 *   - Invalid transitions rejected with descriptive BadRequestError
 *   - Terminal statuses (rejected, do_not_use, passed_assessment) reject all
 *     outgoing transitions
 *   - statusChangedAt + statusChangedBy populated correctly
 *   - History rows are not duplicated when transitions are chained
 *   - Tenant isolation: cannot transition another tenant's candidate
 *   - getAllowedTransitions returns the right shape for each status
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { setupTestDatabase, teardownTestDatabase, cleanDatabase, getPrismaClient } from '../../helpers/test-database'
import { createTenantContext, type TenantContext } from '../../helpers/tenant-context'
import { recruitmentStateService } from '../../../src/modules/recruitment/recruitment-state.service.js'
import { BadRequestError, NotFoundError } from '../../../src/utils/errors.js'
import type { RecruitmentCandidateStatus } from '../../../src/generated/prisma/client.js'

async function createCandidate(
  ctx: TenantContext,
  initialStatus: RecruitmentCandidateStatus = 'pending_review',
  emailSuffix = ''
) {
  const prisma = getPrismaClient()
  return prisma.recruitmentCandidate.create({
    data: {
      tenantId: ctx.tenant.id,
      email: `candidate-${ctx.tenant.slug}-${emailSuffix}-${Date.now()}-${Math.random()}@test.local`,
      fullName: 'Test Candidate',
      status: initialStatus,
      createdBy: ctx.user.id,
    },
  })
}

describe('RecruitmentStateService — Phase R.1', () => {
  beforeAll(async () => {
    await setupTestDatabase()
  }, 120000)

  afterAll(async () => {
    await teardownTestDatabase()
  })

  beforeEach(async () => {
    await cleanDatabase()
  })

  describe('getAllowedTransitions', () => {
    it('returns the expected next statuses for each non-terminal state', () => {
      expect(recruitmentStateService.getAllowedTransitions('pending_review').sort()).toEqual(
        ['called_in', 'flagged_for_review', 'rejected'].sort()
      )
      expect(recruitmentStateService.getAllowedTransitions('flagged_for_review').sort()).toEqual(
        ['called_in', 'rejected'].sort()
      )
      expect(recruitmentStateService.getAllowedTransitions('called_in').sort()).toEqual(
        ['awaiting_assessment', 'do_not_use'].sort()
      )
      expect(recruitmentStateService.getAllowedTransitions('awaiting_assessment')).toEqual(['grouped'])
      expect(recruitmentStateService.getAllowedTransitions('grouped').sort()).toEqual(
        ['assessment_booked', 'awaiting_assessment'].sort()
      )
      expect(recruitmentStateService.getAllowedTransitions('assessment_booked').sort()).toEqual(
        ['awaiting_assessment', 'do_not_use', 'passed_assessment'].sort()
      )
    })

    it('returns an empty array for terminal statuses', () => {
      expect(recruitmentStateService.getAllowedTransitions('rejected')).toEqual([])
      expect(recruitmentStateService.getAllowedTransitions('do_not_use')).toEqual([])
      expect(recruitmentStateService.getAllowedTransitions('passed_assessment')).toEqual([])
    })

    it('returns a fresh array each call (defensive copy — callers can mutate without poisoning)', () => {
      const a = recruitmentStateService.getAllowedTransitions('awaiting_assessment')
      expect(a).toEqual(['grouped'])
      a.push('rejected' as RecruitmentCandidateStatus)
      const b = recruitmentStateService.getAllowedTransitions('awaiting_assessment')
      expect(b).toEqual(['grouped'])
      expect(a).not.toBe(b)
    })
  })

  describe('transitionCandidate — valid transitions', () => {
    const validTransitions: Array<{ from: RecruitmentCandidateStatus; to: RecruitmentCandidateStatus }> = [
      { from: 'pending_review', to: 'flagged_for_review' },
      { from: 'pending_review', to: 'rejected' },
      { from: 'pending_review', to: 'called_in' },
      { from: 'flagged_for_review', to: 'rejected' },
      { from: 'flagged_for_review', to: 'called_in' },
      { from: 'called_in', to: 'do_not_use' },
      { from: 'called_in', to: 'awaiting_assessment' },
      { from: 'awaiting_assessment', to: 'grouped' },
      { from: 'grouped', to: 'assessment_booked' },
      { from: 'grouped', to: 'awaiting_assessment' },
      { from: 'assessment_booked', to: 'passed_assessment' },
      { from: 'assessment_booked', to: 'do_not_use' },
      { from: 'assessment_booked', to: 'awaiting_assessment' },
    ]

    it.each(validTransitions)('allows $from → $to and writes one history row', async ({ from, to }) => {
      const ctx = await createTenantContext(`state-valid-${from}-${to}`)
      const candidate = await createCandidate(ctx, from)
      const prisma = getPrismaClient()

      const updated = await recruitmentStateService.transitionCandidate(
        ctx.tenant.id,
        candidate.id,
        to,
        ctx.user.id,
        `move to ${to}`
      )

      expect(updated.status).toBe(to)
      expect(updated.statusChangedBy).toBe(ctx.user.id)
      expect(updated.statusChangedAt.getTime()).toBeGreaterThanOrEqual(candidate.statusChangedAt.getTime())

      const history = await prisma.recruitmentStatusHistory.findMany({
        where: { candidateId: candidate.id },
      })
      expect(history).toHaveLength(1)
      expect(history[0].fromStatus).toBe(from)
      expect(history[0].toStatus).toBe(to)
      expect(history[0].changedBy).toBe(ctx.user.id)
      expect(history[0].notes).toBe(`move to ${to}`)
    })
  })

  describe('transitionCandidate — invalid transitions', () => {
    it('rejects pending_review → grouped (illegal jump) with BadRequestError', async () => {
      const ctx = await createTenantContext('state-invalid-jump')
      const candidate = await createCandidate(ctx, 'pending_review')

      await expect(
        recruitmentStateService.transitionCandidate(ctx.tenant.id, candidate.id, 'grouped', ctx.user.id)
      ).rejects.toThrow(BadRequestError)
    })

    it('rejects called_in → passed_assessment (skipping assessment)', async () => {
      const ctx = await createTenantContext('state-invalid-skip')
      const candidate = await createCandidate(ctx, 'called_in')

      await expect(
        recruitmentStateService.transitionCandidate(ctx.tenant.id, candidate.id, 'passed_assessment', ctx.user.id)
      ).rejects.toThrow(/not allowed/)
    })

    it.each(['rejected', 'do_not_use', 'passed_assessment'] as RecruitmentCandidateStatus[])(
      'rejects any outgoing transition from terminal status %s',
      async (terminal) => {
        const ctx = await createTenantContext(`state-terminal-${terminal}`)
        const candidate = await createCandidate(ctx, terminal)

        await expect(
          recruitmentStateService.transitionCandidate(ctx.tenant.id, candidate.id, 'called_in', ctx.user.id)
        ).rejects.toThrow(/terminal/)
      }
    )

    it('rejects no-op transition (same status)', async () => {
      const ctx = await createTenantContext('state-noop')
      const candidate = await createCandidate(ctx, 'called_in')

      await expect(
        recruitmentStateService.transitionCandidate(ctx.tenant.id, candidate.id, 'called_in', ctx.user.id)
      ).rejects.toThrow(/already in/)
    })

    it('rejects when candidate does not exist with NotFoundError', async () => {
      const ctx = await createTenantContext('state-no-candidate')
      await expect(
        recruitmentStateService.transitionCandidate(
          ctx.tenant.id,
          'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
          'called_in',
          ctx.user.id
        )
      ).rejects.toThrow(NotFoundError)
    })

    it('does NOT write a history row when transition is rejected', async () => {
      const ctx = await createTenantContext('state-rejected-no-history')
      const candidate = await createCandidate(ctx, 'pending_review')
      const prisma = getPrismaClient()

      await expect(
        recruitmentStateService.transitionCandidate(ctx.tenant.id, candidate.id, 'grouped', ctx.user.id)
      ).rejects.toThrow(BadRequestError)

      const history = await prisma.recruitmentStatusHistory.findMany({
        where: { candidateId: candidate.id },
      })
      expect(history).toHaveLength(0)
    })
  })

  describe('transitionCandidate — chaining + audit', () => {
    it('writes exactly one history row per transition when chained pending → called_in → awaiting → grouped', async () => {
      const ctx = await createTenantContext('state-chain')
      const candidate = await createCandidate(ctx, 'pending_review')
      const prisma = getPrismaClient()

      await recruitmentStateService.transitionCandidate(ctx.tenant.id, candidate.id, 'called_in', ctx.user.id)
      await recruitmentStateService.transitionCandidate(ctx.tenant.id, candidate.id, 'awaiting_assessment', ctx.user.id)
      await recruitmentStateService.transitionCandidate(ctx.tenant.id, candidate.id, 'grouped', ctx.user.id)

      const history = await prisma.recruitmentStatusHistory.findMany({
        where: { candidateId: candidate.id },
        orderBy: { changedAt: 'asc' },
      })
      expect(history).toHaveLength(3)
      expect(history.map((h) => `${h.fromStatus}→${h.toStatus}`)).toEqual([
        'pending_review→called_in',
        'called_in→awaiting_assessment',
        'awaiting_assessment→grouped',
      ])

      const after = await prisma.recruitmentCandidate.findUniqueOrThrow({
        where: { id: candidate.id },
      })
      expect(after.status).toBe('grouped')
      expect(after.statusChangedBy).toBe(ctx.user.id)
    })
  })

  describe('transitionCandidate — tenant isolation', () => {
    it("cannot transition another tenant's candidate (NotFoundError)", async () => {
      const ctxA = await createTenantContext('state-iso-a')
      const ctxB = await createTenantContext('state-iso-b')
      const candidateA = await createCandidate(ctxA, 'pending_review', 'iso')

      await expect(
        recruitmentStateService.transitionCandidate(ctxB.tenant.id, candidateA.id, 'called_in', ctxB.user.id)
      ).rejects.toThrow(NotFoundError)

      const prisma = getPrismaClient()
      const stillThere = await prisma.recruitmentCandidate.findUniqueOrThrow({
        where: { id: candidateA.id },
      })
      expect(stillThere.status).toBe('pending_review')
      const history = await prisma.recruitmentStatusHistory.findMany({
        where: { candidateId: candidateA.id },
      })
      expect(history).toHaveLength(0)
    })
  })
})
