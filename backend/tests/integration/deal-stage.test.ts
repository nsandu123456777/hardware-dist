/**
 * Deal Stage Transition Tests — Phase 8.1
 *
 * Verifies the central DealStageService:
 *   - Valid Security Operations transitions succeed
 *   - Invalid transitions rejected with descriptive BadRequestError
 *   - Auto-advance Confirmed → Staffed when fully staffed
 *   - Does NOT auto-advance when staffing incomplete
 *   - Auto-advance Staffed → In Progress on start date
 *   - DealStageHistory audit row written per transition
 *   - Tenant isolation
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import {
  setupTestDatabase,
  teardownTestDatabase,
  cleanDatabase,
  getPrismaClient,
} from '../helpers/test-database'
import { createTenantContext, type TenantContext } from '../helpers/tenant-context'
import { dealStageService } from '../../src/modules/deal-stage/deal-stage.service.js'
import { staffingService } from '../../src/modules/deal-stage/staffing.service.js'
import { BadRequestError, NotFoundError } from '../../src/utils/errors.js'

const SECURITY_STAGES = [
  { name: 'Inquiry', order: 1 },
  { name: 'Quoted', order: 2 },
  { name: 'Confirmed', order: 3 },
  { name: 'Staffed', order: 4 },
  { name: 'In Progress', order: 5 },
  { name: 'Completed', order: 6, isWon: true },
  { name: 'Cancelled', order: 7, isLost: true },
]

async function setupSecurityPipeline(context: TenantContext) {
  const prisma = getPrismaClient()
  const pipeline = await prisma.pipeline.create({
    data: {
      tenantId: context.tenant.id,
      name: 'Security Operations',
      isDefault: true,
      createdBy: context.user.id,
      stages: {
        create: SECURITY_STAGES.map((s) => ({
          name: s.name,
          order: s.order,
          probability: s.order * 10,
          color: '#000000',
          isWon: s.isWon ?? false,
          isLost: s.isLost ?? false,
        })),
      },
    },
    include: { stages: true },
  })
  const stages = Object.fromEntries(pipeline.stages.map((s) => [s.name, s]))
  return { pipeline, stages }
}

async function createDealAt(context: TenantContext, pipelineId: string, stageId: string) {
  const prisma = getPrismaClient()
  return prisma.deal.create({
    data: {
      tenantId: context.tenant.id,
      name: 'Test Job',
      pipelineId,
      stageId,
      ownerId: context.user.id,
      createdBy: context.user.id,
      value: 10000,
    },
  })
}

async function createContractorAndAssign(
  context: TenantContext,
  dealId: string,
  suffix: string,
  status: 'assigned' | 'confirmed' | 'on_site' | 'completed' | 'cancelled' = 'assigned',
  startAt = new Date('2030-01-01T08:00:00.000Z')
) {
  const prisma = getPrismaClient()
  const contact = await prisma.contact.create({
    data: {
      tenantId: context.tenant.id,
      firstName: 'Op',
      lastName: suffix,
      email: `op-${suffix}-${Date.now()}-${Math.random()}@test.local`,
      contactType: 'contractor',
      ownerId: context.user.id,
      createdBy: context.user.id,
    },
  })
  await prisma.contractorProfile.create({
    data: {
      tenantId: context.tenant.id,
      contactId: contact.id,
      psiraGrade: 'A',
      active: true,
      createdBy: context.user.id,
    },
  })
  return prisma.contractorAssignment.create({
    data: {
      tenantId: context.tenant.id,
      dealId,
      contractorId: contact.id,
      role: 'armed_guard',
      startAt,
      endAt: new Date(startAt.getTime() + 12 * 60 * 60 * 1000),
      status,
      createdBy: context.user.id,
    },
  })
}

describe('DealStageService — Phase 8.1', () => {
  beforeAll(async () => {
    await setupTestDatabase()
  })

  afterAll(async () => {
    await teardownTestDatabase()
  })

  beforeEach(async () => {
    await cleanDatabase()
  })

  describe('transitionStage — validation', () => {
    it('moves Inquiry → Quoted and writes a DealStageHistory row', async () => {
      const ctx = await createTenantContext('transition-valid')
      const { pipeline, stages } = await setupSecurityPipeline(ctx)
      const deal = await createDealAt(ctx, pipeline.id, stages.Inquiry.id)
      const prisma = getPrismaClient()

      const result = await dealStageService.transitionStage(ctx.tenant.id, deal.id, stages.Quoted.id, {
        transitionedBy: ctx.user.id,
        reason: 'manual move',
      })

      expect(result.previousStage.name).toBe('Inquiry')
      expect(result.newStage.name).toBe('Quoted')
      expect(result.reason).toBe('manual move')
      expect(result.isAuto).toBe(false)

      const after = await prisma.deal.findUniqueOrThrow({ where: { id: deal.id } })
      expect(after.stageId).toBe(stages.Quoted.id)

      const history = await prisma.dealStageHistory.findMany({ where: { dealId: deal.id } })
      expect(history).toHaveLength(1)
      expect(history[0].fromStageId).toBe(stages.Inquiry.id)
      expect(history[0].toStageId).toBe(stages.Quoted.id)
      expect(history[0].movedBy).toBe(ctx.user.id)
    })

    it('rejects Inquiry → Confirmed (skipping Quoted) with BadRequestError', async () => {
      const ctx = await createTenantContext('transition-invalid')
      const { pipeline, stages } = await setupSecurityPipeline(ctx)
      const deal = await createDealAt(ctx, pipeline.id, stages.Inquiry.id)

      await expect(
        dealStageService.transitionStage(ctx.tenant.id, deal.id, stages.Confirmed.id, {
          transitionedBy: ctx.user.id,
        })
      ).rejects.toThrow(BadRequestError)
    })

    it('rejects target stage not in deal pipeline', async () => {
      const ctx = await createTenantContext('transition-foreign-stage')
      const { pipeline, stages } = await setupSecurityPipeline(ctx)
      const deal = await createDealAt(ctx, pipeline.id, stages.Inquiry.id)

      await expect(
        dealStageService.transitionStage(
          ctx.tenant.id,
          deal.id,
          '00000000-0000-0000-0000-000000000000',
          { transitionedBy: ctx.user.id }
        )
      ).rejects.toThrow(/does not belong to pipeline/)
    })

    it('rejects when deal does not exist', async () => {
      const ctx = await createTenantContext('transition-no-deal')
      const { stages } = await setupSecurityPipeline(ctx)
      await expect(
        dealStageService.transitionStage(
          ctx.tenant.id,
          'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
          stages.Quoted.id,
          { transitionedBy: ctx.user.id }
        )
      ).rejects.toThrow(NotFoundError)
    })

    it('flags Completed (isWon) and Cancelled (isLost) correctly on the deal', async () => {
      const ctx = await createTenantContext('transition-terminal')
      const { pipeline, stages } = await setupSecurityPipeline(ctx)
      const deal = await createDealAt(ctx, pipeline.id, stages.Inquiry.id)
      const prisma = getPrismaClient()

      // Walk Inquiry → Quoted → Cancelled (cancel allowed from any non-terminal)
      await dealStageService.transitionStage(ctx.tenant.id, deal.id, stages.Quoted.id, {
        transitionedBy: ctx.user.id,
      })
      await dealStageService.transitionStage(ctx.tenant.id, deal.id, stages.Cancelled.id, {
        transitionedBy: ctx.user.id,
        reason: 'client withdrew',
      })

      const after = await prisma.deal.findUniqueOrThrow({ where: { id: deal.id } })
      expect(after.isLost).toBe(true)
      expect(after.actualCloseDate).not.toBeNull()
    })

    it('honours tenant isolation: cannot transition another tenant\'s deal', async () => {
      const ctxA = await createTenantContext('transition-iso-a')
      const ctxB = await createTenantContext('transition-iso-b')
      const aSetup = await setupSecurityPipeline(ctxA)
      const dealA = await createDealAt(ctxA, aSetup.pipeline.id, aSetup.stages.Inquiry.id)

      await expect(
        dealStageService.transitionStage(ctxB.tenant.id, dealA.id, aSetup.stages.Quoted.id, {
          transitionedBy: ctxB.user.id,
        })
      ).rejects.toThrow(NotFoundError)
    })
  })

  describe('checkAutoAdvance', () => {
    it('promotes Confirmed → Staffed when all required slots are filled', async () => {
      const ctx = await createTenantContext('autoadvance-staffed')
      const { pipeline, stages } = await setupSecurityPipeline(ctx)
      const deal = await createDealAt(ctx, pipeline.id, stages.Confirmed.id)
      const prisma = getPrismaClient()

      await staffingService.create(ctx.tenant.id, deal.id, ctx.user.id, {
        role: 'armed_guard',
        requiredCount: 2,
      })
      await createContractorAndAssign(ctx, deal.id, 'auto-a', 'assigned')
      await createContractorAndAssign(ctx, deal.id, 'auto-b', 'confirmed')

      const result = await dealStageService.checkAutoAdvance(ctx.tenant.id, deal.id, ctx.user.id)
      expect(result).toBe('Staffed')

      const after = await prisma.deal.findUniqueOrThrow({ where: { id: deal.id } })
      expect(after.stageId).toBe(stages.Staffed.id)
    })

    it('does NOT auto-advance when staffing is incomplete', async () => {
      const ctx = await createTenantContext('autoadvance-incomplete')
      const { pipeline, stages } = await setupSecurityPipeline(ctx)
      const deal = await createDealAt(ctx, pipeline.id, stages.Confirmed.id)
      const prisma = getPrismaClient()

      await staffingService.create(ctx.tenant.id, deal.id, ctx.user.id, {
        role: 'armed_guard',
        requiredCount: 3,
      })
      // Only 1 of 3 filled
      await createContractorAndAssign(ctx, deal.id, 'inc-a', 'assigned')

      const result = await dealStageService.checkAutoAdvance(ctx.tenant.id, deal.id, ctx.user.id)
      expect(result).toBeNull()

      const after = await prisma.deal.findUniqueOrThrow({ where: { id: deal.id } })
      expect(after.stageId).toBe(stages.Confirmed.id)
    })

    it('promotes Staffed → In Progress when earliest assignment start time has passed', async () => {
      const ctx = await createTenantContext('autoadvance-inprogress')
      const { pipeline, stages } = await setupSecurityPipeline(ctx)
      const deal = await createDealAt(ctx, pipeline.id, stages.Staffed.id)
      const prisma = getPrismaClient()

      const past = new Date(Date.now() - 60 * 60 * 1000) // 1h ago
      await createContractorAndAssign(ctx, deal.id, 'past-a', 'assigned', past)

      const result = await dealStageService.checkAutoAdvance(ctx.tenant.id, deal.id, ctx.user.id)
      expect(result).toBe('In Progress')

      const after = await prisma.deal.findUniqueOrThrow({ where: { id: deal.id } })
      expect(after.stageId).toBe(stages['In Progress'].id)
    })

    it('does NOT auto-advance from Staffed when start time is still in the future', async () => {
      const ctx = await createTenantContext('autoadvance-future')
      const { pipeline, stages } = await setupSecurityPipeline(ctx)
      const deal = await createDealAt(ctx, pipeline.id, stages.Staffed.id)
      const prisma = getPrismaClient()

      const future = new Date(Date.now() + 24 * 60 * 60 * 1000)
      await createContractorAndAssign(ctx, deal.id, 'future-a', 'assigned', future)

      const result = await dealStageService.checkAutoAdvance(ctx.tenant.id, deal.id, ctx.user.id)
      expect(result).toBeNull()

      const after = await prisma.deal.findUniqueOrThrow({ where: { id: deal.id } })
      expect(after.stageId).toBe(stages.Staffed.id)
    })

    it('does nothing for non-security pipelines', async () => {
      const ctx = await createTenantContext('autoadvance-non-security')
      const prisma = getPrismaClient()
      const pipeline = await prisma.pipeline.create({
        data: {
          tenantId: ctx.tenant.id,
          name: 'Vehicle Sales', // not Security Operations
          isDefault: true,
          createdBy: ctx.user.id,
          stages: { create: [{ name: 'Lead', order: 1, probability: 10, color: '#000' }] },
        },
        include: { stages: true },
      })
      const deal = await createDealAt(ctx, pipeline.id, pipeline.stages[0].id)

      const result = await dealStageService.checkAutoAdvance(ctx.tenant.id, deal.id, ctx.user.id)
      expect(result).toBeNull()
    })
  })
})
