/**
 * Phase 8.2 — legacy deal stage transition migration tests.
 *
 * Verifies that dealService.update() and dealService.moveStage() both route
 * stage changes through DealStageService.transitionStage, so we get:
 *   - Pipeline-rule enforcement (Security Operations) on every entry point
 *   - Permissive fallback for pipelines without rules (automotive / generic)
 *   - A single DealStageHistory row per transition (not duplicated)
 *   - isWon / isLost / actualCloseDate set when moving to terminal stages
 *   - checkAutoAdvance fires after a manual move so Confirmed → Staffed
 *     happens when assignments already cover staffing requirements
 *
 * Tests call the service methods directly with a mocked FastifyRequest — same
 * approach as security-quote-requests.test.ts. We're not asserting HTTP-level
 * behavior here; the controller is a thin schema-parse + service-call layer.
 */

import type { FastifyRequest } from 'fastify'
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import {
  setupTestDatabase,
  teardownTestDatabase,
  cleanDatabase,
  getPrismaClient,
} from '../helpers/test-database'
import { createTenantContext, type TenantContext } from '../helpers/tenant-context'
import { DealService } from '../../src/modules/deals/deal.service.js'
import { staffingService } from '../../src/modules/deal-stage/staffing.service.js'
import { BadRequestError } from '../../src/utils/errors.js'

const dealService = new DealService()

function mockRequest(context: TenantContext): FastifyRequest {
  return {
    tenant: { id: context.tenant.id, slug: context.tenant.slug },
    user: { userId: context.user.id, email: context.user.email },
    tenantUser: { id: context.tenantUser.id, role: { name: context.role.name } },
  } as unknown as FastifyRequest
}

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

// A pipeline with arbitrary stages and NO transition rules — represents the
// automotive / generic CRM case that must remain permissive.
async function setupAutomotivePipeline(context: TenantContext) {
  const prisma = getPrismaClient()
  const pipeline = await prisma.pipeline.create({
    data: {
      tenantId: context.tenant.id,
      name: 'Vehicle Sales',
      isDefault: true,
      createdBy: context.user.id,
      stages: {
        create: [
          { name: 'Lead', order: 1, probability: 10, color: '#000' },
          { name: 'Qualifying', order: 2, probability: 25, color: '#000' },
          { name: 'Negotiation', order: 3, probability: 60, color: '#000' },
          { name: 'Won', order: 4, probability: 100, color: '#000', isWon: true },
          { name: 'Lost', order: 5, probability: 0, color: '#000', isLost: true },
        ],
      },
    },
    include: { stages: true },
  })
  const stages = Object.fromEntries(pipeline.stages.map((s) => [s.name, s]))
  return { pipeline, stages }
}

async function createDealAt(context: TenantContext, pipelineId: string, stageId: string, stageOrder = 0) {
  const prisma = getPrismaClient()
  return prisma.deal.create({
    data: {
      tenantId: context.tenant.id,
      name: 'Test Job',
      pipelineId,
      stageId,
      stageOrder,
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

describe('Phase 8.2 — legacy deal stage migration', () => {
  beforeAll(async () => {
    await setupTestDatabase()
  })

  afterAll(async () => {
    await teardownTestDatabase()
  })

  beforeEach(async () => {
    await cleanDatabase()
  })

  describe('dealService.update() with stageId', () => {
    it('routes through transitionStage and writes exactly one history row', async () => {
      const ctx = await createTenantContext('upd-routes')
      const { pipeline, stages } = await setupSecurityPipeline(ctx)
      const deal = await createDealAt(ctx, pipeline.id, stages.Inquiry.id)
      const prisma = getPrismaClient()

      await dealService.update(mockRequest(ctx), deal.id, { stageId: stages.Quoted.id })

      const after = await prisma.deal.findUniqueOrThrow({ where: { id: deal.id } })
      expect(after.stageId).toBe(stages.Quoted.id)

      const history = await prisma.dealStageHistory.findMany({ where: { dealId: deal.id } })
      expect(history).toHaveLength(1)
      expect(history[0].fromStageId).toBe(stages.Inquiry.id)
      expect(history[0].toStageId).toBe(stages.Quoted.id)
      expect(history[0].movedBy).toBe(ctx.user.id)
    })

    it('rejects invalid Security transitions (rule enforcement now applies)', async () => {
      const ctx = await createTenantContext('upd-rule')
      const { pipeline, stages } = await setupSecurityPipeline(ctx)
      const deal = await createDealAt(ctx, pipeline.id, stages.Inquiry.id)

      await expect(
        dealService.update(mockRequest(ctx), deal.id, { stageId: stages.Confirmed.id })
      ).rejects.toThrow(BadRequestError)

      // State unchanged + no spurious history row
      const prisma = getPrismaClient()
      const after = await prisma.deal.findUniqueOrThrow({ where: { id: deal.id } })
      expect(after.stageId).toBe(stages.Inquiry.id)
      const history = await prisma.dealStageHistory.findMany({ where: { dealId: deal.id } })
      expect(history).toHaveLength(0)
    })

    it('permits any transition for pipelines without rules (automotive / generic)', async () => {
      const ctx = await createTenantContext('upd-permissive')
      const { pipeline, stages } = await setupAutomotivePipeline(ctx)
      const deal = await createDealAt(ctx, pipeline.id, stages.Lead.id)

      // Skip Qualifying — would be rejected on Security, but here there are no rules.
      await dealService.update(mockRequest(ctx), deal.id, { stageId: stages.Negotiation.id })

      const prisma = getPrismaClient()
      const after = await prisma.deal.findUniqueOrThrow({ where: { id: deal.id } })
      expect(after.stageId).toBe(stages.Negotiation.id)
    })

    it('still applies non-stage updates alongside a valid stage move', async () => {
      const ctx = await createTenantContext('upd-mixed')
      const { pipeline, stages } = await setupSecurityPipeline(ctx)
      const deal = await createDealAt(ctx, pipeline.id, stages.Inquiry.id)

      await dealService.update(mockRequest(ctx), deal.id, {
        stageId: stages.Quoted.id,
        name: 'Renamed Job',
        value: 25000,
      })

      const prisma = getPrismaClient()
      const after = await prisma.deal.findUniqueOrThrow({ where: { id: deal.id } })
      expect(after.stageId).toBe(stages.Quoted.id)
      expect(after.name).toBe('Renamed Job')
      expect(Number(after.value)).toBe(25000)
    })

    it('no-ops cleanly when stageId equals current stage', async () => {
      const ctx = await createTenantContext('upd-noop')
      const { pipeline, stages } = await setupSecurityPipeline(ctx)
      const deal = await createDealAt(ctx, pipeline.id, stages.Inquiry.id)

      await dealService.update(mockRequest(ctx), deal.id, { stageId: stages.Inquiry.id })

      const prisma = getPrismaClient()
      const history = await prisma.dealStageHistory.findMany({ where: { dealId: deal.id } })
      expect(history).toHaveLength(0)
    })
  })

  describe('dealService.moveStage()', () => {
    it('routes through transitionStage on valid Security move', async () => {
      const ctx = await createTenantContext('move-routes')
      const { pipeline, stages } = await setupSecurityPipeline(ctx)
      const deal = await createDealAt(ctx, pipeline.id, stages.Inquiry.id)
      const prisma = getPrismaClient()

      await dealService.moveStage(mockRequest(ctx), deal.id, stages.Quoted.id)

      const after = await prisma.deal.findUniqueOrThrow({ where: { id: deal.id } })
      expect(after.stageId).toBe(stages.Quoted.id)

      const history = await prisma.dealStageHistory.findMany({ where: { dealId: deal.id } })
      expect(history).toHaveLength(1)
    })

    it('rejects invalid Security transitions', async () => {
      const ctx = await createTenantContext('move-rule')
      const { pipeline, stages } = await setupSecurityPipeline(ctx)
      const deal = await createDealAt(ctx, pipeline.id, stages.Inquiry.id)

      await expect(
        dealService.moveStage(mockRequest(ctx), deal.id, stages['In Progress'].id)
      ).rejects.toThrow(BadRequestError)
    })

    it('permits any transition for automotive pipelines (kanban DnD)', async () => {
      const ctx = await createTenantContext('move-permissive')
      const { pipeline, stages } = await setupAutomotivePipeline(ctx)
      const deal = await createDealAt(ctx, pipeline.id, stages.Lead.id)

      await dealService.moveStage(mockRequest(ctx), deal.id, stages.Negotiation.id, 0)

      const prisma = getPrismaClient()
      const after = await prisma.deal.findUniqueOrThrow({ where: { id: deal.id } })
      expect(after.stageId).toBe(stages.Negotiation.id)
      expect(after.stageOrder).toBe(0)
    })

    it('sets isWon=true and actualCloseDate when moving to Completed', async () => {
      const ctx = await createTenantContext('move-won')
      const { pipeline, stages } = await setupSecurityPipeline(ctx)
      const deal = await createDealAt(ctx, pipeline.id, stages.Inquiry.id)
      const prisma = getPrismaClient()

      // Walk forward through valid transitions to terminal Completed
      await dealService.moveStage(mockRequest(ctx), deal.id, stages.Quoted.id)
      await dealService.moveStage(mockRequest(ctx), deal.id, stages.Confirmed.id)
      await dealService.moveStage(mockRequest(ctx), deal.id, stages.Staffed.id)
      await dealService.moveStage(mockRequest(ctx), deal.id, stages['In Progress'].id)
      await dealService.moveStage(mockRequest(ctx), deal.id, stages.Completed.id)

      const after = await prisma.deal.findUniqueOrThrow({ where: { id: deal.id } })
      expect(after.isWon).toBe(true)
      // isLost is nullable in the schema and starts as null on a fresh deal — a
      // win must not flip it to true, but it isn't normalised to false either.
      expect(after.isLost).not.toBe(true)
      expect(after.actualCloseDate).not.toBeNull()
    })

    it('sets isLost=true when moving to Cancelled', async () => {
      const ctx = await createTenantContext('move-lost')
      const { pipeline, stages } = await setupSecurityPipeline(ctx)
      const deal = await createDealAt(ctx, pipeline.id, stages.Inquiry.id)

      await dealService.moveStage(mockRequest(ctx), deal.id, stages.Cancelled.id)

      const prisma = getPrismaClient()
      const after = await prisma.deal.findUniqueOrThrow({ where: { id: deal.id } })
      expect(after.isLost).toBe(true)
      expect(after.isWon).not.toBe(true)
      expect(after.actualCloseDate).not.toBeNull()
    })

    it('writes exactly one history row per transition (not duplicated)', async () => {
      const ctx = await createTenantContext('move-single-history')
      const { pipeline, stages } = await setupSecurityPipeline(ctx)
      const deal = await createDealAt(ctx, pipeline.id, stages.Inquiry.id)
      const prisma = getPrismaClient()

      // Move with an explicit order — this used to take the reorder branch which
      // also wrote its own history row before the refactor. Verify single row.
      await dealService.moveStage(mockRequest(ctx), deal.id, stages.Quoted.id, 0)

      const history = await prisma.dealStageHistory.findMany({
        where: { dealId: deal.id },
        orderBy: { movedAt: 'asc' },
      })
      expect(history).toHaveLength(1)
      expect(history[0].fromStageId).toBe(stages.Inquiry.id)
      expect(history[0].toStageId).toBe(stages.Quoted.id)
    })

    it('reorders within a stage without writing history', async () => {
      const ctx = await createTenantContext('move-reorder')
      const { pipeline, stages } = await setupSecurityPipeline(ctx)
      const deal1 = await createDealAt(ctx, pipeline.id, stages.Inquiry.id, 0)
      const deal2 = await createDealAt(ctx, pipeline.id, stages.Inquiry.id, 1)
      const deal3 = await createDealAt(ctx, pipeline.id, stages.Inquiry.id, 2)
      const prisma = getPrismaClient()

      // Move deal3 to position 0 within Inquiry — stage unchanged
      await dealService.moveStage(mockRequest(ctx), deal3.id, stages.Inquiry.id, 0)

      const history = await prisma.dealStageHistory.findMany({ where: { dealId: deal3.id } })
      expect(history).toHaveLength(0)

      const after = await prisma.deal.findMany({
        where: { stageId: stages.Inquiry.id, tenantId: ctx.tenant.id },
        orderBy: { stageOrder: 'asc' },
        select: { id: true, stageOrder: true },
      })
      // deal3 first (0), then deal1, then deal2 — relative order of others preserved
      expect(after.map((d) => d.id)).toEqual([deal3.id, deal1.id, deal2.id])
    })

    it('reorders the source stage when moving across stages with an order', async () => {
      const ctx = await createTenantContext('move-cross-reorder')
      const { pipeline, stages } = await setupSecurityPipeline(ctx)
      const deal1 = await createDealAt(ctx, pipeline.id, stages.Inquiry.id, 0)
      const deal2 = await createDealAt(ctx, pipeline.id, stages.Inquiry.id, 1)
      const deal3 = await createDealAt(ctx, pipeline.id, stages.Inquiry.id, 2)
      const prisma = getPrismaClient()

      // Move deal2 from Inquiry → Quoted at position 0
      await dealService.moveStage(mockRequest(ctx), deal2.id, stages.Quoted.id, 0)

      const inquiry = await prisma.deal.findMany({
        where: { stageId: stages.Inquiry.id, tenantId: ctx.tenant.id },
        orderBy: { stageOrder: 'asc' },
        select: { id: true, stageOrder: true },
      })
      // deal1 and deal3 should be re-indexed to 0 and 1
      expect(inquiry.map((d) => d.id)).toEqual([deal1.id, deal3.id])
      expect(inquiry.map((d) => d.stageOrder)).toEqual([0, 1])

      const quoted = await prisma.deal.findMany({
        where: { stageId: stages.Quoted.id, tenantId: ctx.tenant.id },
        orderBy: { stageOrder: 'asc' },
        select: { id: true },
      })
      expect(quoted.map((d) => d.id)).toEqual([deal2.id])
    })
  })

  describe('checkAutoAdvance hook on legacy paths', () => {
    it('moveStage to Confirmed with assignments already filled auto-advances to Staffed', async () => {
      const ctx = await createTenantContext('autoadv-move')
      const { pipeline, stages } = await setupSecurityPipeline(ctx)
      const deal = await createDealAt(ctx, pipeline.id, stages.Quoted.id)
      const prisma = getPrismaClient()

      // Set up staffing and assignments BEFORE the stage move
      await staffingService.create(ctx.tenant.id, deal.id, ctx.user.id, {
        role: 'armed_guard',
        requiredCount: 2,
      })
      await createContractorAndAssign(ctx, deal.id, 'pre-a', 'assigned')
      await createContractorAndAssign(ctx, deal.id, 'pre-b', 'confirmed')

      // Manually move Quoted → Confirmed — auto-advance should immediately fire
      await dealService.moveStage(mockRequest(ctx), deal.id, stages.Confirmed.id)

      // checkAutoAdvance is fire-and-forget (void) — wait for the I/O to settle.
      await new Promise((r) => setTimeout(r, 200))

      const after = await prisma.deal.findUniqueOrThrow({ where: { id: deal.id } })
      expect(after.stageId).toBe(stages.Staffed.id)
    })

    it('update() to Confirmed with assignments already filled auto-advances to Staffed', async () => {
      const ctx = await createTenantContext('autoadv-update')
      const { pipeline, stages } = await setupSecurityPipeline(ctx)
      const deal = await createDealAt(ctx, pipeline.id, stages.Quoted.id)
      const prisma = getPrismaClient()

      await staffingService.create(ctx.tenant.id, deal.id, ctx.user.id, {
        role: 'armed_guard',
        requiredCount: 1,
      })
      await createContractorAndAssign(ctx, deal.id, 'upd-a', 'assigned')

      await dealService.update(mockRequest(ctx), deal.id, { stageId: stages.Confirmed.id })

      await new Promise((r) => setTimeout(r, 200))

      const after = await prisma.deal.findUniqueOrThrow({ where: { id: deal.id } })
      expect(after.stageId).toBe(stages.Staffed.id)
    })
  })
})
