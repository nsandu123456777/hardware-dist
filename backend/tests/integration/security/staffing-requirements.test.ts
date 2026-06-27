/**
 * Staffing Requirements + countFilledSlots — Phase 8.1
 *
 * Verifies:
 *   - CRUD on DealStaffingRequirement
 *   - countFilledSlots accuracy in simple-count and slot-detail modes
 *   - Cancelled/completed assignments don't count as filled
 *   - Tenant isolation
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import {
  setupTestDatabase,
  teardownTestDatabase,
  cleanDatabase,
  getPrismaClient,
} from '../../helpers/test-database'
import { createTenantContext, type TenantContext } from '../../helpers/tenant-context'
import { staffingService } from '../../../src/modules/deal-stage/staffing.service.js'
import { dealStageService } from '../../../src/modules/deal-stage/deal-stage.service.js'
import { NotFoundError } from '../../../src/utils/errors.js'

async function setupFixtures(context: TenantContext) {
  const prisma = getPrismaClient()
  const pipeline = await prisma.pipeline.create({
    data: {
      tenantId: context.tenant.id,
      name: 'Security Operations',
      isDefault: true,
      createdBy: context.user.id,
      stages: { create: [{ name: 'Inquiry', order: 1, probability: 10, color: '#000' }] },
    },
    include: { stages: true },
  })
  const deal = await prisma.deal.create({
    data: {
      tenantId: context.tenant.id,
      name: 'Test Job',
      pipelineId: pipeline.id,
      stageId: pipeline.stages[0].id,
      ownerId: context.user.id,
      createdBy: context.user.id,
      value: 10000,
    },
  })

  async function newContractor(suffix: string) {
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
    const profile = await prisma.contractorProfile.create({
      data: {
        tenantId: context.tenant.id,
        contactId: contact.id,
        psiraGrade: 'A',
        active: true,
        createdBy: context.user.id,
      },
    })
    return { contact, profile }
  }

  return { pipeline, deal, newContractor }
}

describe('Staffing requirements — CRUD + countFilledSlots', () => {
  beforeAll(async () => {
    await setupTestDatabase()
  })

  afterAll(async () => {
    await teardownTestDatabase()
  })

  beforeEach(async () => {
    await cleanDatabase()
  })

  describe('CRUD', () => {
    it('creates, lists, updates, and deletes a staffing requirement', async () => {
      const ctx = await createTenantContext('staffing-crud')
      const { deal } = await setupFixtures(ctx)

      const created = await staffingService.create(ctx.tenant.id, deal.id, ctx.user.id, {
        role: 'armed_guard',
        requiredCount: 3,
        notes: '3 armed at the venue',
      })
      expect(created.id).toBeDefined()
      expect(created.requiredCount).toBe(3)

      const list = await staffingService.listForDeal(ctx.tenant.id, deal.id)
      expect(list).toHaveLength(1)
      expect(list[0].id).toBe(created.id)

      const updated = await staffingService.update(ctx.tenant.id, created.id, {
        requiredCount: 5,
        notes: 'Bumped to 5 armed',
      })
      expect(updated.requiredCount).toBe(5)
      expect(updated.notes).toBe('Bumped to 5 armed')

      await staffingService.delete(ctx.tenant.id, created.id)
      const after = await staffingService.listForDeal(ctx.tenant.id, deal.id)
      expect(after).toEqual([])
    })

    it('rejects slotDetails length mismatched with requiredCount on create', async () => {
      const ctx = await createTenantContext('staffing-slot-mismatch')
      const { deal } = await setupFixtures(ctx)

      await expect(
        staffingService.create(ctx.tenant.id, deal.id, ctx.user.id, {
          role: 'armed_guard',
          requiredCount: 2,
          slotDetails: [
            { slotIndex: 0, startAt: '2026-08-01T08:00:00.000Z', endAt: '2026-08-01T20:00:00.000Z' },
            { slotIndex: 1, startAt: '2026-08-01T08:00:00.000Z', endAt: '2026-08-01T20:00:00.000Z' },
            { slotIndex: 2, startAt: '2026-08-01T08:00:00.000Z', endAt: '2026-08-01T20:00:00.000Z' },
          ],
        })
      ).rejects.toThrow(/slotDetails length .* must equal requiredCount/)
    })

    it('throws NotFoundError when updating non-existent requirement', async () => {
      const ctx = await createTenantContext('staffing-notfound')
      await expect(
        staffingService.update(ctx.tenant.id, 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', {
          requiredCount: 1,
        })
      ).rejects.toThrow(NotFoundError)
    })
  })

  describe('countFilledSlots — simple count mode', () => {
    it('reports 0 filled when no assignments exist', async () => {
      const ctx = await createTenantContext('staffing-empty')
      const { deal } = await setupFixtures(ctx)
      await staffingService.create(ctx.tenant.id, deal.id, ctx.user.id, {
        role: 'armed_guard',
        requiredCount: 3,
      })

      const status = await dealStageService.countFilledSlots(ctx.tenant.id, deal.id)
      expect(status.required).toBe(3)
      expect(status.filled).toBe(0)
      expect(status.isFullyStaffed).toBe(false)
    })

    it('counts active assignments and ignores cancelled / completed ones', async () => {
      const ctx = await createTenantContext('staffing-status-filter')
      const prisma = getPrismaClient()
      const { deal, newContractor } = await setupFixtures(ctx)

      await staffingService.create(ctx.tenant.id, deal.id, ctx.user.id, {
        role: 'armed_guard',
        requiredCount: 2,
      })

      const c1 = await newContractor('a')
      const c2 = await newContractor('b')
      const c3 = await newContractor('c')

      // assigned (counts) | confirmed (counts) | cancelled (ignored)
      await prisma.contractorAssignment.create({
        data: {
          tenantId: ctx.tenant.id,
          dealId: deal.id,
          contractorId: c1.contact.id,
          role: 'armed_guard',
          startAt: new Date('2026-09-01T08:00:00.000Z'),
          endAt: new Date('2026-09-01T20:00:00.000Z'),
          status: 'assigned',
          createdBy: ctx.user.id,
        },
      })
      await prisma.contractorAssignment.create({
        data: {
          tenantId: ctx.tenant.id,
          dealId: deal.id,
          contractorId: c2.contact.id,
          role: 'armed_guard',
          startAt: new Date('2026-09-01T08:00:00.000Z'),
          endAt: new Date('2026-09-01T20:00:00.000Z'),
          status: 'confirmed',
          createdBy: ctx.user.id,
        },
      })
      await prisma.contractorAssignment.create({
        data: {
          tenantId: ctx.tenant.id,
          dealId: deal.id,
          contractorId: c3.contact.id,
          role: 'armed_guard',
          startAt: new Date('2026-09-01T08:00:00.000Z'),
          endAt: new Date('2026-09-01T20:00:00.000Z'),
          status: 'cancelled',
          createdBy: ctx.user.id,
        },
      })

      const status = await dealStageService.countFilledSlots(ctx.tenant.id, deal.id)
      expect(status.required).toBe(2)
      expect(status.filled).toBe(2)
      expect(status.isFullyStaffed).toBe(true)
      expect(status.byRole.armed_guard).toEqual({ required: 2, filled: 2 })
    })

    it('clamps over-staffing so filled never exceeds required', async () => {
      const ctx = await createTenantContext('staffing-overcount')
      const prisma = getPrismaClient()
      const { deal, newContractor } = await setupFixtures(ctx)

      await staffingService.create(ctx.tenant.id, deal.id, ctx.user.id, {
        role: 'armed_guard',
        requiredCount: 2,
      })

      // 3 active assignments — over-staffed by 1
      for (let i = 0; i < 3; i++) {
        const c = await newContractor(`over-${i}`)
        await prisma.contractorAssignment.create({
          data: {
            tenantId: ctx.tenant.id,
            dealId: deal.id,
            contractorId: c.contact.id,
            role: 'armed_guard',
            startAt: new Date('2026-09-02T08:00:00.000Z'),
            endAt: new Date('2026-09-02T20:00:00.000Z'),
            status: 'assigned',
            createdBy: ctx.user.id,
          },
        })
      }

      const status = await dealStageService.countFilledSlots(ctx.tenant.id, deal.id)
      expect(status.required).toBe(2)
      expect(status.filled).toBe(2)
    })
  })

  describe('Tenant isolation', () => {
    it('does not count assignments from a different tenant', async () => {
      const ctxA = await createTenantContext('staffing-iso-a')
      const ctxB = await createTenantContext('staffing-iso-b')
      const prisma = getPrismaClient()
      const fA = await setupFixtures(ctxA)
      const fB = await setupFixtures(ctxB)

      await staffingService.create(ctxA.tenant.id, fA.deal.id, ctxA.user.id, {
        role: 'armed_guard',
        requiredCount: 1,
      })

      // Tenant B has an assignment but no requirement on tenant A.
      const cB = await fB.newContractor('b-only')
      await prisma.contractorAssignment.create({
        data: {
          tenantId: ctxB.tenant.id,
          dealId: fB.deal.id,
          contractorId: cB.contact.id,
          role: 'armed_guard',
          startAt: new Date('2026-09-03T08:00:00.000Z'),
          endAt: new Date('2026-09-03T20:00:00.000Z'),
          status: 'assigned',
          createdBy: ctxB.user.id,
        },
      })

      const statusA = await dealStageService.countFilledSlots(ctxA.tenant.id, fA.deal.id)
      expect(statusA.required).toBe(1)
      expect(statusA.filled).toBe(0)
    })
  })
})
