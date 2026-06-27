/**
 * Calendar endpoint integration tests.
 *
 * Coverage:
 *   - calendar query returns assignments with deal joined (no N+1)
 *   - branch filter excludes other branches
 *   - stage filter excludes other stages
 *   - contractor filter narrows to one contractor's assignments
 *   - summary endpoint counts overlaps correctly (engineered pair)
 *   - summary excludes cancelled/completed assignments from overlap count
 *   - tenant isolation: tenant B sees no tenant A data
 */

import type { FastifyRequest } from 'fastify'
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { setupTestDatabase, teardownTestDatabase, cleanDatabase, getPrismaClient } from '../../helpers/test-database'
import { createTenantContext, type TenantContext } from '../../helpers/tenant-context'
import { SecurityAssignmentsService } from '../../../src/modules/security-assignments/security-assignments.service.js'
import { NotFoundError } from '../../../src/utils/errors.js'

function mockRequest(context: TenantContext): FastifyRequest {
  return {
    tenant: { id: context.tenant.id, slug: context.tenant.slug },
    user: { userId: context.user.id, email: context.user.email },
    tenantUser: { id: context.tenantUser.id, role: { name: context.role.name } },
  } as unknown as FastifyRequest
}

interface Fixtures {
  branchA: string
  branchB: string
  pipelineId: string
  stageInquiry: string
  stageStaffed: string
  dealAtBranchA: string
  dealAtBranchB: string
  contractorProfile1Id: string
  contractorContact1Id: string
  contractorProfile2Id: string
  contractorContact2Id: string
}

async function setupFixtures(context: TenantContext): Promise<Fixtures> {
  const prisma = getPrismaClient()

  // Two branches in this tenant
  const branchA = await prisma.branch.create({
    data: {
      tenantId: context.tenant.id,
      name: 'Branch A',
      code: 'BR-A',
      createdBy: context.user.id,
    },
  })
  const branchB = await prisma.branch.create({
    data: {
      tenantId: context.tenant.id,
      name: 'Branch B',
      code: 'BR-B',
      createdBy: context.user.id,
    },
  })

  // Pipeline + 2 stages
  const pipeline = await prisma.pipeline.create({
    data: {
      tenantId: context.tenant.id,
      name: 'Security Operations',
      isDefault: true,
      createdBy: context.user.id,
      stages: {
        create: [
          { name: 'Inquiry', order: 1, probability: 10, color: '#888' },
          { name: 'Staffed', order: 2, probability: 80, color: '#0a0' },
        ],
      },
    },
    include: { stages: true },
  })
  const stageInquiry = pipeline.stages.find((s) => s.name === 'Inquiry')!.id
  const stageStaffed = pipeline.stages.find((s) => s.name === 'Staffed')!.id

  // 2 deals on different branches/stages
  const dealAtBranchA = await prisma.deal.create({
    data: {
      tenantId: context.tenant.id,
      name: 'Deal at Branch A (Staffed)',
      pipelineId: pipeline.id,
      stageId: stageStaffed,
      branchId: branchA.id,
      ownerId: context.user.id,
      createdBy: context.user.id,
      value: 10000,
    },
  })
  const dealAtBranchB = await prisma.deal.create({
    data: {
      tenantId: context.tenant.id,
      name: 'Deal at Branch B (Inquiry)',
      pipelineId: pipeline.id,
      stageId: stageInquiry,
      branchId: branchB.id,
      ownerId: context.user.id,
      createdBy: context.user.id,
      value: 5000,
    },
  })

  // 2 contractors
  async function makeContractor(suffix: string) {
    const contact = await prisma.contact.create({
      data: {
        tenantId: context.tenant.id,
        firstName: `Op${suffix}`,
        lastName: 'Test',
        email: `op-${suffix}-${Date.now()}-${Math.random()}@x.local`,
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
  const c1 = await makeContractor('1')
  const c2 = await makeContractor('2')

  return {
    branchA: branchA.id,
    branchB: branchB.id,
    pipelineId: pipeline.id,
    stageInquiry,
    stageStaffed,
    dealAtBranchA: dealAtBranchA.id,
    dealAtBranchB: dealAtBranchB.id,
    contractorProfile1Id: c1.profile.id,
    contractorContact1Id: c1.contact.id,
    contractorProfile2Id: c2.profile.id,
    contractorContact2Id: c2.contact.id,
  }
}

// Helper: insert a raw ContractorAssignment row with explicit fields.
async function insertAssignment(
  context: TenantContext,
  dealId: string,
  contactId: string,
  startAt: Date,
  endAt: Date,
  status: 'assigned' | 'confirmed' | 'on_site' | 'completed' | 'cancelled' = 'assigned',
  isOverride: boolean = false,
  overrideReason: string | null = null
) {
  const prisma = getPrismaClient()
  return prisma.contractorAssignment.create({
    data: {
      tenantId: context.tenant.id,
      dealId,
      contractorId: contactId,
      role: 'armed_guard',
      startAt,
      endAt,
      status,
      isOverride,
      overrideReason: isOverride ? (overrideReason ?? 'Test override') : null,
      createdBy: context.user.id,
    },
  })
}

const WINDOW_FROM = new Date('2026-06-01T00:00:00.000Z')
const WINDOW_TO = new Date('2026-06-30T00:00:00.000Z')
const QUERY_FROM = WINDOW_FROM.toISOString()
const QUERY_TO = WINDOW_TO.toISOString()

describe('Calendar — service integration', () => {
  beforeAll(async () => {
    await setupTestDatabase()
  })

  afterAll(async () => {
    await teardownTestDatabase()
  })

  beforeEach(async () => {
    await cleanDatabase()
  })

  describe('getCalendar — joined deal payload', () => {
    it('returns assignments with deal preview (stageColor, branchId, branchName) attached', async () => {
      const ctx = await createTenantContext('cal-join')
      const f = await setupFixtures(ctx)
      const service = new SecurityAssignmentsService()

      await insertAssignment(ctx, f.dealAtBranchA, f.contractorContact1Id, new Date('2026-06-05'), new Date('2026-06-07'))

      const res = await service.getCalendar(mockRequest(ctx), { from: QUERY_FROM, to: QUERY_TO })
      expect(res.assignments).toHaveLength(1)
      const a = res.assignments[0]
      expect(a.deal?.name).toBe('Deal at Branch A (Staffed)')
      expect(a.deal?.stageColor).toBe('#0a0')
      expect(a.deal?.branchId).toBe(f.branchA)
      expect(a.deal?.branchName).toBe('Branch A')
    })
  })

  describe('Filters', () => {
    it('branchId excludes assignments whose deal is on a different branch', async () => {
      const ctx = await createTenantContext('cal-branch')
      const f = await setupFixtures(ctx)
      const service = new SecurityAssignmentsService()

      await insertAssignment(ctx, f.dealAtBranchA, f.contractorContact1Id, new Date('2026-06-05'), new Date('2026-06-07'))
      await insertAssignment(ctx, f.dealAtBranchB, f.contractorContact2Id, new Date('2026-06-08'), new Date('2026-06-10'))

      const onlyA = await service.getCalendar(mockRequest(ctx), {
        from: QUERY_FROM,
        to: QUERY_TO,
        branchId: f.branchA,
      })
      expect(onlyA.assignments).toHaveLength(1)
      expect(onlyA.assignments[0].deal?.branchId).toBe(f.branchA)
    })

    it('stageId excludes assignments whose deal is in a different stage', async () => {
      const ctx = await createTenantContext('cal-stage')
      const f = await setupFixtures(ctx)
      const service = new SecurityAssignmentsService()

      await insertAssignment(ctx, f.dealAtBranchA, f.contractorContact1Id, new Date('2026-06-05'), new Date('2026-06-07'))
      await insertAssignment(ctx, f.dealAtBranchB, f.contractorContact2Id, new Date('2026-06-08'), new Date('2026-06-10'))

      const onlyStaffed = await service.getCalendar(mockRequest(ctx), {
        from: QUERY_FROM,
        to: QUERY_TO,
        stageId: f.stageStaffed,
      })
      expect(onlyStaffed.assignments).toHaveLength(1)
      expect(onlyStaffed.assignments[0].deal?.stageId).toBe(f.stageStaffed)
    })

    it('contractorId narrows to one contractor (translates profile.id → contact.id)', async () => {
      const ctx = await createTenantContext('cal-contractor')
      const f = await setupFixtures(ctx)
      const service = new SecurityAssignmentsService()

      await insertAssignment(ctx, f.dealAtBranchA, f.contractorContact1Id, new Date('2026-06-05'), new Date('2026-06-07'))
      await insertAssignment(ctx, f.dealAtBranchB, f.contractorContact2Id, new Date('2026-06-08'), new Date('2026-06-10'))

      const onlyC1 = await service.getCalendar(mockRequest(ctx), {
        from: QUERY_FROM,
        to: QUERY_TO,
        contractorId: f.contractorProfile1Id,
      })
      expect(onlyC1.assignments).toHaveLength(1)
      expect(onlyC1.assignments[0].contractor?.id).toBe(f.contractorProfile1Id)
    })

    it('contractorId rejects an unknown ContractorProfile.id with NotFound', async () => {
      const ctx = await createTenantContext('cal-contractor-404')
      await setupFixtures(ctx)
      const service = new SecurityAssignmentsService()

      await expect(
        service.getCalendar(mockRequest(ctx), {
          from: QUERY_FROM,
          to: QUERY_TO,
          contractorId: '00000000-0000-0000-0000-000000000000',
        })
      ).rejects.toBeInstanceOf(NotFoundError)
    })
  })

  describe('Summary — aggregates + overlap count', () => {
    it('counts overlapping pairs once per (contractor, pair) and ignores cancelled/completed', async () => {
      const ctx = await createTenantContext('cal-summary')
      const f = await setupFixtures(ctx)
      const service = new SecurityAssignmentsService()

      // Contractor 1: TWO overlapping assignments across two deals.
      await insertAssignment(ctx, f.dealAtBranchA, f.contractorContact1Id, new Date('2026-06-05'), new Date('2026-06-09'))
      await insertAssignment(ctx, f.dealAtBranchB, f.contractorContact1Id, new Date('2026-06-07'), new Date('2026-06-11'))
      // Contractor 1: a THIRD assignment that's cancelled and would otherwise
      // also overlap — should be excluded from the overlap count.
      await insertAssignment(
        ctx,
        f.dealAtBranchA,
        f.contractorContact1Id,
        new Date('2026-06-06'),
        new Date('2026-06-08'),
        'cancelled'
      )
      // Contractor 2: clean back-to-back (touch but don't overlap)
      await insertAssignment(ctx, f.dealAtBranchA, f.contractorContact2Id, new Date('2026-06-05'), new Date('2026-06-07'))
      await insertAssignment(ctx, f.dealAtBranchA, f.contractorContact2Id, new Date('2026-06-07'), new Date('2026-06-09'))

      const summary = await service.getCalendarSummary(mockRequest(ctx), {
        from: QUERY_FROM,
        to: QUERY_TO,
      })

      expect(summary.totalAssignments).toBe(5)
      expect(summary.totalContractorsDeployed).toBe(2)
      expect(summary.totalJobs).toBe(2)
      // Contractor 1's two active assignments overlap and neither is marked as
      // an override → that's one unexpected overlap pair. No overrides at all.
      expect(summary.overrideCount).toBe(0)
      expect(summary.unexpectedOverlapCount).toBe(1)
    })

    it('counts overrides separately from unexpected overlaps', async () => {
      const ctx = await createTenantContext('cal-summary-override-mixed')
      const f = await setupFixtures(ctx)
      const service = new SecurityAssignmentsService()

      // Contractor 1: two overlapping assignments, one flagged as override.
      // The overlap pair has one override side, so it does NOT count as
      // unexpected. But the overall override count goes to 1.
      await insertAssignment(
        ctx,
        f.dealAtBranchA,
        f.contractorContact1Id,
        new Date('2026-06-05'),
        new Date('2026-06-09')
      )
      await insertAssignment(
        ctx,
        f.dealAtBranchB,
        f.contractorContact1Id,
        new Date('2026-06-07'),
        new Date('2026-06-11'),
        'assigned',
        true,
        'VIP escort takes priority'
      )

      // Contractor 2: two overlapping assignments, BOTH non-override.
      // Counts as one unexpected overlap pair.
      await insertAssignment(
        ctx,
        f.dealAtBranchA,
        f.contractorContact2Id,
        new Date('2026-06-12'),
        new Date('2026-06-14')
      )
      await insertAssignment(
        ctx,
        f.dealAtBranchA,
        f.contractorContact2Id,
        new Date('2026-06-13'),
        new Date('2026-06-15')
      )

      const summary = await service.getCalendarSummary(mockRequest(ctx), {
        from: QUERY_FROM,
        to: QUERY_TO,
      })

      expect(summary.overrideCount).toBe(1)
      expect(summary.unexpectedOverlapCount).toBe(1)
    })

    it('overlap pair where BOTH sides are overrides counts only in overrideCount', async () => {
      const ctx = await createTenantContext('cal-summary-override-both')
      const f = await setupFixtures(ctx)
      const service = new SecurityAssignmentsService()

      await insertAssignment(
        ctx,
        f.dealAtBranchA,
        f.contractorContact1Id,
        new Date('2026-06-05'),
        new Date('2026-06-09'),
        'assigned',
        true,
        'Reason A'
      )
      await insertAssignment(
        ctx,
        f.dealAtBranchB,
        f.contractorContact1Id,
        new Date('2026-06-07'),
        new Date('2026-06-11'),
        'assigned',
        true,
        'Reason B'
      )

      const summary = await service.getCalendarSummary(mockRequest(ctx), {
        from: QUERY_FROM,
        to: QUERY_TO,
      })

      expect(summary.overrideCount).toBe(2)
      expect(summary.unexpectedOverlapCount).toBe(0)
    })

    it('cancelled overrides are excluded from both counts', async () => {
      const ctx = await createTenantContext('cal-summary-cancelled-override')
      const f = await setupFixtures(ctx)
      const service = new SecurityAssignmentsService()

      await insertAssignment(
        ctx,
        f.dealAtBranchA,
        f.contractorContact1Id,
        new Date('2026-06-05'),
        new Date('2026-06-09'),
        'cancelled',
        true,
        'Override that was then cancelled'
      )

      const summary = await service.getCalendarSummary(mockRequest(ctx), {
        from: QUERY_FROM,
        to: QUERY_TO,
      })

      expect(summary.overrideCount).toBe(0)
      expect(summary.unexpectedOverlapCount).toBe(0)
    })

    it('respects filters when computing summary', async () => {
      const ctx = await createTenantContext('cal-summary-filter')
      const f = await setupFixtures(ctx)
      const service = new SecurityAssignmentsService()

      await insertAssignment(ctx, f.dealAtBranchA, f.contractorContact1Id, new Date('2026-06-05'), new Date('2026-06-07'))
      await insertAssignment(ctx, f.dealAtBranchB, f.contractorContact2Id, new Date('2026-06-08'), new Date('2026-06-10'))

      const onlyA = await service.getCalendarSummary(mockRequest(ctx), {
        from: QUERY_FROM,
        to: QUERY_TO,
        branchId: f.branchA,
      })
      expect(onlyA.totalAssignments).toBe(1)
      expect(onlyA.totalContractorsDeployed).toBe(1)
      expect(onlyA.totalJobs).toBe(1)
    })
  })

  describe('Tenant isolation', () => {
    it('tenant B sees no tenant A assignments via /calendar', async () => {
      const a = await createTenantContext('cal-iso-a')
      const b = await createTenantContext('cal-iso-b')
      const fA = await setupFixtures(a)
      await setupFixtures(b)
      const service = new SecurityAssignmentsService()

      await insertAssignment(a, fA.dealAtBranchA, fA.contractorContact1Id, new Date('2026-06-05'), new Date('2026-06-07'))

      const seenByA = await service.getCalendar(mockRequest(a), { from: QUERY_FROM, to: QUERY_TO })
      const seenByB = await service.getCalendar(mockRequest(b), { from: QUERY_FROM, to: QUERY_TO })
      expect(seenByA.assignments).toHaveLength(1)
      expect(seenByB.assignments).toHaveLength(0)
    })

    it('tenant B sees zeroes in /summary even when tenant A has assignments', async () => {
      const a = await createTenantContext('cal-iso-summary-a')
      const b = await createTenantContext('cal-iso-summary-b')
      const fA = await setupFixtures(a)
      await setupFixtures(b)
      const service = new SecurityAssignmentsService()

      await insertAssignment(a, fA.dealAtBranchA, fA.contractorContact1Id, new Date('2026-06-05'), new Date('2026-06-07'))
      await insertAssignment(a, fA.dealAtBranchA, fA.contractorContact1Id, new Date('2026-06-06'), new Date('2026-06-08'))

      const seenByA = await service.getCalendarSummary(mockRequest(a), { from: QUERY_FROM, to: QUERY_TO })
      const seenByB = await service.getCalendarSummary(mockRequest(b), { from: QUERY_FROM, to: QUERY_TO })

      expect(seenByA.totalAssignments).toBe(2)
      expect(seenByA.unexpectedOverlapCount).toBe(1)
      expect(seenByA.overrideCount).toBe(0)
      expect(seenByB.totalAssignments).toBe(0)
      expect(seenByB.unexpectedOverlapCount).toBe(0)
      expect(seenByB.overrideCount).toBe(0)
    })
  })
})
