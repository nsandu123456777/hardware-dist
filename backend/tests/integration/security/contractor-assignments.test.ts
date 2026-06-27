/**
 * Phase 8.5 — contractor status + grouped-assignments endpoints.
 *
 * Covers:
 *   - Status enum: available, on_duty, booked, off_roster — each derived correctly
 *   - off_roster takes precedence over assignments
 *   - on_duty strictly requires status='on_site' (time-active assigned/confirmed
 *     stays in "booked", not on_duty)
 *   - Grouping: current / upcoming / history buckets are mutually exclusive
 *   - Cancelled + completed assignments land in history, not current/upcoming
 *   - History pagination (page, limit, total)
 *   - Tenant isolation across both endpoints
 *   - List endpoint bakes status into every row (no N+1)
 */

import type { FastifyRequest } from 'fastify'
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import {
  setupTestDatabase,
  teardownTestDatabase,
  cleanDatabase,
  getPrismaClient,
} from '../../helpers/test-database'
import { createTenantContext, type TenantContext } from '../../helpers/tenant-context'
import { SecurityContractorsService } from '../../../src/modules/security-contractors/security-contractors.service.js'
import { NotFoundError } from '../../../src/utils/errors.js'

const service = new SecurityContractorsService()

function mockRequest(context: TenantContext): FastifyRequest {
  return {
    tenant: { id: context.tenant.id, slug: context.tenant.slug },
    user: { userId: context.user.id, email: context.user.email },
    tenantUser: { id: context.tenantUser.id, role: { name: context.role.name } },
  } as unknown as FastifyRequest
}

interface Fixtures {
  pipelineId: string
  stageInquiryId: string
  stageStaffedId: string
  dealAId: string
  dealBId: string
  contractorProfileId: string
  contractorContactId: string
}

async function setupFixtures(context: TenantContext, opts: { active?: boolean } = {}): Promise<Fixtures> {
  const prisma = getPrismaClient()
  const active = opts.active ?? true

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
  const stageInquiry = pipeline.stages.find((s) => s.name === 'Inquiry')!
  const stageStaffed = pipeline.stages.find((s) => s.name === 'Staffed')!

  const dealA = await prisma.deal.create({
    data: {
      tenantId: context.tenant.id,
      name: 'Deal A',
      pipelineId: pipeline.id,
      stageId: stageStaffed.id,
      ownerId: context.user.id,
      createdBy: context.user.id,
      value: 1,
    },
  })
  const dealB = await prisma.deal.create({
    data: {
      tenantId: context.tenant.id,
      name: 'Deal B',
      pipelineId: pipeline.id,
      stageId: stageInquiry.id,
      ownerId: context.user.id,
      createdBy: context.user.id,
      value: 1,
    },
  })

  const contact = await prisma.contact.create({
    data: {
      tenantId: context.tenant.id,
      firstName: 'Thabo',
      lastName: 'Test',
      email: `thabo-${context.tenant.slug}@test.local`,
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
      active,
      createdBy: context.user.id,
    },
  })

  return {
    pipelineId: pipeline.id,
    stageInquiryId: stageInquiry.id,
    stageStaffedId: stageStaffed.id,
    dealAId: dealA.id,
    dealBId: dealB.id,
    contractorProfileId: profile.id,
    contractorContactId: contact.id,
  }
}

async function insertAssignment(
  context: TenantContext,
  dealId: string,
  contactId: string,
  startAt: Date,
  endAt: Date,
  status: 'assigned' | 'confirmed' | 'on_site' | 'completed' | 'cancelled' = 'assigned',
  isOverride: boolean = false
) {
  const prisma = getPrismaClient()
  return prisma.contractorAssignment.create({
    data: {
      tenantId: context.tenant.id,
      dealId,
      contractorId: contactId,
      role: 'close_protection',
      startAt,
      endAt,
      status,
      isOverride,
      overrideReason: isOverride ? 'Test reason' : null,
      createdBy: context.user.id,
    },
  })
}

const NOW = () => new Date()
const HOUR = 60 * 60 * 1000

describe('Contractor status + assignments — Phase 8.5', () => {
  beforeAll(async () => {
    await setupTestDatabase()
  })

  afterAll(async () => {
    await teardownTestDatabase()
  })

  beforeEach(async () => {
    await cleanDatabase()
  })

  describe('getStatus — calculated value', () => {
    it('returns available when the contractor has no active assignments', async () => {
      const ctx = await createTenantContext('cstatus-available')
      const f = await setupFixtures(ctx)

      const status = await service.getStatus(mockRequest(ctx), f.contractorProfileId)
      expect(status.status).toBe('available')
      expect(status.currentAssignment).toBeNull()
      expect(status.nextAssignmentStart).toBeNull()
      expect(status.totalUpcoming).toBe(0)
    })

    it('returns on_duty strictly when an assignment has status=on_site', async () => {
      const ctx = await createTenantContext('cstatus-onduty')
      const f = await setupFixtures(ctx)
      const now = NOW()
      await insertAssignment(
        ctx,
        f.dealAId,
        f.contractorContactId,
        new Date(now.getTime() - 2 * HOUR),
        new Date(now.getTime() + 6 * HOUR),
        'on_site'
      )

      const status = await service.getStatus(mockRequest(ctx), f.contractorProfileId)
      expect(status.status).toBe('on_duty')
      expect(status.currentAssignment?.dealName).toBe('Deal A')
      expect(status.currentAssignment?.status).toBe('on_site')
    })

    it('returns booked when assigned/confirmed AND time-active but NOT on_site', async () => {
      const ctx = await createTenantContext('cstatus-booked-now')
      const f = await setupFixtures(ctx)
      const now = NOW()
      await insertAssignment(
        ctx,
        f.dealAId,
        f.contractorContactId,
        new Date(now.getTime() - 2 * HOUR),
        new Date(now.getTime() + 6 * HOUR),
        'confirmed'
      )

      const status = await service.getStatus(mockRequest(ctx), f.contractorProfileId)
      expect(status.status).toBe('booked')
      expect(status.currentAssignment?.dealName).toBe('Deal A')
      expect(status.currentAssignment?.status).toBe('confirmed')
    })

    it('returns booked when only upcoming assignments exist', async () => {
      const ctx = await createTenantContext('cstatus-booked-future')
      const f = await setupFixtures(ctx)
      const now = NOW()
      const futureStart = new Date(now.getTime() + 48 * HOUR)
      const futureEnd = new Date(now.getTime() + 60 * HOUR)
      await insertAssignment(ctx, f.dealAId, f.contractorContactId, futureStart, futureEnd, 'assigned')

      const status = await service.getStatus(mockRequest(ctx), f.contractorProfileId)
      expect(status.status).toBe('booked')
      expect(status.currentAssignment).toBeNull()
      expect(status.nextAssignmentStart).toBe(futureStart.toISOString())
      expect(status.totalUpcoming).toBe(1)
    })

    it('returns off_roster regardless of assignments when contractor is inactive', async () => {
      const ctx = await createTenantContext('cstatus-off')
      const f = await setupFixtures(ctx, { active: false })
      const now = NOW()
      // Even with an on_site assignment, off_roster wins.
      await insertAssignment(
        ctx,
        f.dealAId,
        f.contractorContactId,
        new Date(now.getTime() - HOUR),
        new Date(now.getTime() + HOUR),
        'on_site'
      )

      const status = await service.getStatus(mockRequest(ctx), f.contractorProfileId)
      expect(status.status).toBe('off_roster')
      expect(status.currentAssignment).toBeNull()
      expect(status.totalUpcoming).toBe(0)
    })

    it('ignores cancelled and completed assignments when computing status', async () => {
      const ctx = await createTenantContext('cstatus-ignore-terminal')
      const f = await setupFixtures(ctx)
      const now = NOW()
      // Both terminal, both would overlap "now" if they counted — but they shouldn't.
      await insertAssignment(
        ctx,
        f.dealAId,
        f.contractorContactId,
        new Date(now.getTime() - 5 * HOUR),
        new Date(now.getTime() + 5 * HOUR),
        'cancelled'
      )
      await insertAssignment(
        ctx,
        f.dealBId,
        f.contractorContactId,
        new Date(now.getTime() - 10 * HOUR),
        new Date(now.getTime() - HOUR),
        'completed'
      )

      const status = await service.getStatus(mockRequest(ctx), f.contractorProfileId)
      expect(status.status).toBe('available')
    })

    it('rejects with NotFoundError when contractor does not exist', async () => {
      const ctx = await createTenantContext('cstatus-notfound')
      await setupFixtures(ctx)
      await expect(
        service.getStatus(mockRequest(ctx), 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')
      ).rejects.toThrow(NotFoundError)
    })
  })

  describe('getAssignments — bucket grouping', () => {
    it('places on_site in current, future assigned/confirmed in upcoming, terminal in history', async () => {
      const ctx = await createTenantContext('cassign-buckets')
      const f = await setupFixtures(ctx)
      const now = NOW()

      // current — on_site spanning now
      const onSite = await insertAssignment(
        ctx,
        f.dealAId,
        f.contractorContactId,
        new Date(now.getTime() - 2 * HOUR),
        new Date(now.getTime() + 6 * HOUR),
        'on_site'
      )
      // upcoming — confirmed for next week
      const upcoming = await insertAssignment(
        ctx,
        f.dealBId,
        f.contractorContactId,
        new Date(now.getTime() + 7 * 24 * HOUR),
        new Date(now.getTime() + 7 * 24 * HOUR + 12 * HOUR),
        'confirmed'
      )
      // history — completed last month
      const past = await insertAssignment(
        ctx,
        f.dealAId,
        f.contractorContactId,
        new Date(now.getTime() - 30 * 24 * HOUR),
        new Date(now.getTime() - 29 * 24 * HOUR),
        'completed'
      )
      // history — cancelled also lands here
      const cancelled = await insertAssignment(
        ctx,
        f.dealBId,
        f.contractorContactId,
        new Date(now.getTime() + 14 * 24 * HOUR),
        new Date(now.getTime() + 14 * 24 * HOUR + 12 * HOUR),
        'cancelled'
      )

      const result = await service.getAssignments(mockRequest(ctx), f.contractorProfileId, {
        page: 1,
        limit: 20,
      })

      expect(result.current.map((a) => a.id)).toEqual([onSite.id])
      expect(result.upcoming.map((a) => a.id)).toEqual([upcoming.id])
      // History is DESC by startAt: cancelled (future-cancel) first, then completed (past).
      expect(result.history.items.map((a) => a.id)).toEqual([cancelled.id, past.id])
      expect(result.history.total).toBe(2)
      expect(result.history.page).toBe(1)
      expect(result.history.limit).toBe(20)
    })

    it('counts time-active assigned/confirmed in current (not just on_site)', async () => {
      const ctx = await createTenantContext('cassign-current-window')
      const f = await setupFixtures(ctx)
      const now = NOW()

      const confirmedNow = await insertAssignment(
        ctx,
        f.dealAId,
        f.contractorContactId,
        new Date(now.getTime() - HOUR),
        new Date(now.getTime() + 4 * HOUR),
        'confirmed'
      )

      const result = await service.getAssignments(mockRequest(ctx), f.contractorProfileId, {
        page: 1,
        limit: 20,
      })

      expect(result.current.map((a) => a.id)).toEqual([confirmedNow.id])
      expect(result.upcoming).toHaveLength(0)
    })

    it('paginates history correctly', async () => {
      const ctx = await createTenantContext('cassign-paginate')
      const f = await setupFixtures(ctx)
      const now = NOW()

      // 25 completed assignments, each one day apart in the past.
      for (let i = 1; i <= 25; i++) {
        await insertAssignment(
          ctx,
          f.dealAId,
          f.contractorContactId,
          new Date(now.getTime() - i * 24 * HOUR),
          new Date(now.getTime() - i * 24 * HOUR + 12 * HOUR),
          'completed'
        )
      }

      const page1 = await service.getAssignments(mockRequest(ctx), f.contractorProfileId, {
        page: 1,
        limit: 10,
      })
      const page2 = await service.getAssignments(mockRequest(ctx), f.contractorProfileId, {
        page: 2,
        limit: 10,
      })
      const page3 = await service.getAssignments(mockRequest(ctx), f.contractorProfileId, {
        page: 3,
        limit: 10,
      })

      expect(page1.history.items).toHaveLength(10)
      expect(page2.history.items).toHaveLength(10)
      expect(page3.history.items).toHaveLength(5)
      expect(page1.history.total).toBe(25)
      // No overlap between pages
      const allIds = [...page1.history.items, ...page2.history.items, ...page3.history.items].map(
        (a) => a.id
      )
      expect(new Set(allIds).size).toBe(25)
    })

    it('stale assigned/confirmed (endAt has passed) falls into history, not current', async () => {
      const ctx = await createTenantContext('cassign-stale')
      const f = await setupFixtures(ctx)
      const now = NOW()

      const stale = await insertAssignment(
        ctx,
        f.dealAId,
        f.contractorContactId,
        new Date(now.getTime() - 48 * HOUR),
        new Date(now.getTime() - 24 * HOUR),
        'assigned'
      )

      const result = await service.getAssignments(mockRequest(ctx), f.contractorProfileId, {
        page: 1,
        limit: 20,
      })

      expect(result.current).toHaveLength(0)
      expect(result.upcoming).toHaveLength(0)
      expect(result.history.items.map((a) => a.id)).toContain(stale.id)
    })
  })

  describe('Tenant isolation', () => {
    it('rejects status lookup when contractor belongs to another tenant', async () => {
      const ctxA = await createTenantContext('cassign-iso-a')
      const ctxB = await createTenantContext('cassign-iso-b')
      const fA = await setupFixtures(ctxA)
      await setupFixtures(ctxB)

      await expect(service.getStatus(mockRequest(ctxB), fA.contractorProfileId)).rejects.toThrow(
        NotFoundError
      )
    })

    it('rejects assignments lookup across tenants', async () => {
      const ctxA = await createTenantContext('cassign-iso-assign-a')
      const ctxB = await createTenantContext('cassign-iso-assign-b')
      const fA = await setupFixtures(ctxA)
      await setupFixtures(ctxB)

      await expect(
        service.getAssignments(mockRequest(ctxB), fA.contractorProfileId, { page: 1, limit: 20 })
      ).rejects.toThrow(NotFoundError)
    })
  })

  describe('list endpoint embeds status per row', () => {
    it('returns calculated status on every contractor', async () => {
      const ctx = await createTenantContext('clist-status')
      const f = await setupFixtures(ctx)
      const now = NOW()
      // Make this contractor on_site.
      await insertAssignment(
        ctx,
        f.dealAId,
        f.contractorContactId,
        new Date(now.getTime() - HOUR),
        new Date(now.getTime() + HOUR),
        'on_site'
      )

      const result = await service.list(mockRequest(ctx), {
        page: 1,
        limit: 25,
        sortBy: 'lastName',
        sortOrder: 'asc',
      })

      expect(result.items).toHaveLength(1)
      expect(result.items[0].status.status).toBe('on_duty')
      expect(result.items[0].status.currentAssignment?.dealName).toBe('Deal A')
    })
  })
})
