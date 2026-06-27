/**
 * Phase 8.3 — POST /security/jobs (atomic job creation) integration tests.
 *
 * Covers the contracts that the multi-step form depends on:
 *   - Happy path: every slot filled → deal at Confirmed (then Staffed via
 *     checkAutoAdvance), staffing requirements + assignments persisted
 *   - Partial path: some slots unassigned → deal at Inquiry
 *   - Validation: missing required fields, mismatched slot/role indices
 *   - Override path: conflict + reason → assignment created with isOverride=true
 *   - Inline client: new contact created with contactType='client'
 *   - Tenant isolation: cannot reference another tenant's client
 *   - Rate card: server-computed pricing matches expected ZAR for the inputs
 *
 * Tests call the service directly with a mocked FastifyRequest, matching the
 * pattern in deals-stage-migration.test.ts.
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
import { SecurityJobsService } from '../../../src/modules/security-jobs/security-jobs.service.js'
import { BadRequestError, NotFoundError } from '../../../src/utils/errors.js'

const service = new SecurityJobsService()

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

async function createClient(context: TenantContext, suffix: string) {
  const prisma = getPrismaClient()
  return prisma.contact.create({
    data: {
      tenantId: context.tenant.id,
      firstName: 'Sarah',
      lastName: `Client-${suffix}`,
      email: `sarah-${suffix}@example.com`,
      contactType: 'client',
      ownerId: context.user.id,
      createdBy: context.user.id,
    },
  })
}

async function createContractor(context: TenantContext, suffix: string) {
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
  const profile = await prisma.contractorProfile.create({
    data: {
      tenantId: context.tenant.id,
      contactId: contact.id,
      psiraGrade: 'A',
      active: true,
      createdBy: context.user.id,
    },
  })
  return { contactId: contact.id, profileId: profile.id }
}

// Tuesday 14 May 2030, 08:00 → 20:00 UTC — non-Sunday, no holiday, exactly 12h.
const START = '2030-05-14T08:00:00.000Z'
const END = '2030-05-14T20:00:00.000Z'

describe('SecurityJobsService — Phase 8.3', () => {
  beforeAll(async () => {
    await setupTestDatabase()
  })

  afterAll(async () => {
    await teardownTestDatabase()
  })

  beforeEach(async () => {
    await cleanDatabase()
  })

  describe('Happy path — all slots filled', () => {
    it('creates deal + staffing reqs + assignments, lands at Confirmed (or Staffed after auto-advance)', async () => {
      const ctx = await createTenantContext('job-happy')
      const { stages } = await setupSecurityPipeline(ctx)
      const client = await createClient(ctx, 'happy')
      const op1 = await createContractor(ctx, 'happy-a')
      const op2 = await createContractor(ctx, 'happy-b')
      const prisma = getPrismaClient()

      const result = await service.create(mockRequest(ctx), {
        clientContactId: client.id,
        title: 'Acme Gala — 2 × armed guard — Sandton',
        siteLocation: 'Sandton Convention Centre',
        startAt: START,
        endAt: END,
        personnel: [{ role: 'armed_guard', count: 2 }],
        assignments: [
          { role: 'armed_guard', slotIndex: 0, contractorId: op1.profileId },
          { role: 'armed_guard', slotIndex: 1, contractorId: op2.profileId },
        ],
      })

      // After auto-advance: with all slots filled in 'assigned' status,
      // checkAutoAdvance promotes Confirmed → Staffed.
      expect(['Confirmed', 'Staffed']).toContain(result.stageName)
      expect(result.slotsRequired).toBe(2)
      expect(result.slotsFilled).toBe(2)
      expect(result.staffingRequirementIds).toHaveLength(1)
      expect(result.assignmentIds).toHaveLength(2)

      const deal = await prisma.deal.findUniqueOrThrow({ where: { id: result.dealId } })
      expect(deal.stageId).toBe(result.stageId)
      expect(deal.contactId).toBe(client.id)
      expect((deal.customFields as Record<string, unknown>).siteLocation).toBe('Sandton Convention Centre')

      const dealContacts = await prisma.dealContact.findMany({ where: { dealId: result.dealId } })
      expect(dealContacts).toHaveLength(1)
      expect(dealContacts[0].isPrimary).toBe(true)

      const reqs = await prisma.dealStaffingRequirement.findMany({ where: { dealId: result.dealId } })
      expect(reqs).toHaveLength(1)
      expect(reqs[0].role).toBe('armed_guard')
      expect(reqs[0].requiredCount).toBe(2)

      const assignments = await prisma.contractorAssignment.findMany({
        where: { dealId: result.dealId },
        orderBy: { slotIndex: 'asc' },
      })
      expect(assignments).toHaveLength(2)
      expect(assignments[0].slotIndex).toBe(0)
      expect(assignments[0].contractorId).toBe(op1.contactId)
      expect(assignments[1].slotIndex).toBe(1)
      expect(assignments[1].contractorId).toBe(op2.contactId)
      expect(assignments.every((a) => a.status === 'assigned' || a.status === 'confirmed')).toBe(true)
    })
  })

  describe('Partial path — unfilled slots', () => {
    it('lands at Inquiry when at least one slot is unassigned', async () => {
      const ctx = await createTenantContext('job-partial')
      const { stages } = await setupSecurityPipeline(ctx)
      const client = await createClient(ctx, 'partial')
      const op1 = await createContractor(ctx, 'partial-a')
      const prisma = getPrismaClient()

      const result = await service.create(mockRequest(ctx), {
        clientContactId: client.id,
        title: 'Half-staffed job',
        siteLocation: 'Sandton',
        startAt: START,
        endAt: END,
        personnel: [{ role: 'armed_guard', count: 3 }],
        // Only 1 of 3 filled
        assignments: [{ role: 'armed_guard', slotIndex: 0, contractorId: op1.profileId }],
      })

      expect(result.stageName).toBe('Inquiry')
      expect(result.stageId).toBe(stages.Inquiry.id)
      expect(result.slotsRequired).toBe(3)
      expect(result.slotsFilled).toBe(1)

      const reqs = await prisma.dealStaffingRequirement.findMany({ where: { dealId: result.dealId } })
      expect(reqs[0].requiredCount).toBe(3)
      const assignments = await prisma.contractorAssignment.findMany({ where: { dealId: result.dealId } })
      expect(assignments).toHaveLength(1)
    })
  })

  describe('Inline client creation', () => {
    it('creates a new Contact with contactType=client when inlineClient is supplied', async () => {
      const ctx = await createTenantContext('job-inline-client')
      await setupSecurityPipeline(ctx)
      const prisma = getPrismaClient()

      const result = await service.create(mockRequest(ctx), {
        inlineClient: { firstName: 'Brand', lastName: 'New', email: 'brand.new@example.com' },
        title: 'Job for brand new client',
        siteLocation: 'Anywhere',
        startAt: START,
        endAt: END,
        personnel: [{ role: 'armed_guard', count: 1 }],
        assignments: [],
      })

      const deal = await prisma.deal.findUniqueOrThrow({ where: { id: result.dealId } })
      const contact = await prisma.contact.findUniqueOrThrow({ where: { id: deal.contactId! } })
      expect(contact.contactType).toBe('client')
      expect(contact.email).toBe('brand.new@example.com')
      expect(contact.firstName).toBe('Brand')
      expect(contact.lastName).toBe('New')
    })

    it('splits a single-string name into firstName/lastName when lastName is omitted', async () => {
      const ctx = await createTenantContext('job-inline-split')
      await setupSecurityPipeline(ctx)
      const prisma = getPrismaClient()

      const result = await service.create(mockRequest(ctx), {
        inlineClient: { firstName: 'Sarah Mokoena' },
        title: 'Single-name client',
        siteLocation: 'Anywhere',
        startAt: START,
        endAt: END,
        personnel: [{ role: 'armed_guard', count: 1 }],
        assignments: [],
      })

      const deal = await prisma.deal.findUniqueOrThrow({ where: { id: result.dealId } })
      const contact = await prisma.contact.findUniqueOrThrow({ where: { id: deal.contactId! } })
      expect(contact.firstName).toBe('Sarah')
      expect(contact.lastName).toBe('Mokoena')
    })
  })

  describe('Override path', () => {
    it('creates a conflicting assignment with isOverride=true when overrideReason is supplied', async () => {
      const ctx = await createTenantContext('job-override')
      await setupSecurityPipeline(ctx)
      const client = await createClient(ctx, 'override')
      const op = await createContractor(ctx, 'override-op')
      const prisma = getPrismaClient()

      // Seed a pre-existing assignment that overlaps START..END
      await prisma.contractorAssignment.create({
        data: {
          tenantId: ctx.tenant.id,
          dealId: (
            await prisma.deal.create({
              data: {
                tenantId: ctx.tenant.id,
                name: 'Existing deal',
                pipelineId: (
                  await prisma.pipeline.findFirstOrThrow({ where: { tenantId: ctx.tenant.id } })
                ).id,
                stageId: (
                  await prisma.pipelineStage.findFirstOrThrow({
                    where: { name: 'Inquiry', pipeline: { tenantId: ctx.tenant.id } },
                  })
                ).id,
                ownerId: ctx.user.id,
                createdBy: ctx.user.id,
                value: 0,
              },
            })
          ).id,
          contractorId: op.contactId,
          role: 'armed_guard',
          startAt: new Date(START),
          endAt: new Date(END),
          status: 'assigned',
          createdBy: ctx.user.id,
        },
      })

      // Without overrideReason — should reject
      await expect(
        service.create(mockRequest(ctx), {
          clientContactId: client.id,
          title: 'Double-booked attempt',
          siteLocation: 'Anywhere',
          startAt: START,
          endAt: END,
          personnel: [{ role: 'armed_guard', count: 1 }],
          assignments: [{ role: 'armed_guard', slotIndex: 0, contractorId: op.profileId }],
        })
      ).rejects.toThrow(BadRequestError)

      // With overrideReason — should succeed and mark isOverride=true
      const result = await service.create(mockRequest(ctx), {
        clientContactId: client.id,
        title: 'Double-booked with reason',
        siteLocation: 'Anywhere',
        startAt: START,
        endAt: END,
        personnel: [{ role: 'armed_guard', count: 1 }],
        assignments: [
          {
            role: 'armed_guard',
            slotIndex: 0,
            contractorId: op.profileId,
            overrideReason: 'Operator confirmed VIP escort takes priority',
          },
        ],
      })

      const created = await prisma.contractorAssignment.findUniqueOrThrow({
        where: { id: result.assignmentIds[0] },
      })
      expect(created.isOverride).toBe(true)
      expect(created.overrideReason).toBe('Operator confirmed VIP escort takes priority')
    })
  })

  describe('Validation', () => {
    it('rejects when neither clientContactId nor inlineClient is supplied', async () => {
      const ctx = await createTenantContext('job-no-client')
      await setupSecurityPipeline(ctx)

      // Schema rejection happens at the route layer via createJobSchema.parse.
      // At the service layer, the missing-client guard throws BadRequestError.
      await expect(
        service.create(mockRequest(ctx), {
          title: 'No client',
          siteLocation: 'Anywhere',
          startAt: START,
          endAt: END,
          personnel: [{ role: 'armed_guard', count: 1 }],
          assignments: [],
        } as never)
      ).rejects.toThrow(BadRequestError)
    })

    it('rejects when no Security Operations pipeline exists for the tenant', async () => {
      const ctx = await createTenantContext('job-no-pipeline')
      // intentionally skip setupSecurityPipeline
      const client = await createClient(ctx, 'no-pipe')

      await expect(
        service.create(mockRequest(ctx), {
          clientContactId: client.id,
          title: 'Tenant has no pipeline',
          siteLocation: 'Anywhere',
          startAt: START,
          endAt: END,
          personnel: [{ role: 'armed_guard', count: 1 }],
          assignments: [],
        })
      ).rejects.toThrow(/Security Operations pipeline not found/)
    })
  })

  describe('Tenant isolation', () => {
    it('rejects when clientContactId belongs to another tenant', async () => {
      const ctxA = await createTenantContext('job-iso-a')
      const ctxB = await createTenantContext('job-iso-b')
      await setupSecurityPipeline(ctxA)
      await setupSecurityPipeline(ctxB)
      const clientA = await createClient(ctxA, 'iso-a')

      await expect(
        service.create(mockRequest(ctxB), {
          clientContactId: clientA.id,
          title: 'Cross-tenant attack',
          siteLocation: 'Anywhere',
          startAt: START,
          endAt: END,
          personnel: [{ role: 'armed_guard', count: 1 }],
          assignments: [],
        })
      ).rejects.toThrow(NotFoundError)
    })

    it('rejects when contractorId belongs to another tenant', async () => {
      const ctxA = await createTenantContext('job-iso-contractor-a')
      const ctxB = await createTenantContext('job-iso-contractor-b')
      await setupSecurityPipeline(ctxA)
      await setupSecurityPipeline(ctxB)
      const clientB = await createClient(ctxB, 'iso-cli-b')
      const opA = await createContractor(ctxA, 'iso-op-a')

      await expect(
        service.create(mockRequest(ctxB), {
          clientContactId: clientB.id,
          title: 'Cross-tenant contractor',
          siteLocation: 'Anywhere',
          startAt: START,
          endAt: END,
          personnel: [{ role: 'armed_guard', count: 1 }],
          assignments: [{ role: 'armed_guard', slotIndex: 0, contractorId: opA.profileId }],
        })
      ).rejects.toThrow(NotFoundError)
    })
  })

  describe('Rate card integration', () => {
    it('computes ZAR pricing using personnel × derived hours × hourlyRate, with 15% VAT', async () => {
      const ctx = await createTenantContext('job-rate-card')
      await setupSecurityPipeline(ctx)
      const client = await createClient(ctx, 'rate-card')
      const prisma = getPrismaClient()

      const result = await service.create(mockRequest(ctx), {
        clientContactId: client.id,
        title: 'Rate-card sanity',
        siteLocation: 'Anywhere',
        startAt: START, // 12h shift exactly — equal to armed_guard minimumShiftHours
        endAt: END,
        personnel: [
          { role: 'armed_guard', count: 4 }, // 4 × 12h × 250 = 12000
          { role: 'driver', count: 1 }, // 1 × 12h × 450 = 5400 (minimumShiftHours: 8, but derived = 12)
        ],
        assignments: [],
      })

      // 12000 + 5400 = 17400 subtotal. VAT 15% = 2610. Total 20010.
      expect(result.pricing.subtotal).toBe(17400)
      expect(result.pricing.vatAmount).toBe(2610)
      expect(result.pricing.total).toBe(20010)
      expect(result.pricing.currency).toBe('ZAR')
      expect(result.pricing.lineItems).toHaveLength(2)
      expect(result.pricing.lineItems[0].quantity).toBe(4)
      expect(result.pricing.lineItems[1].quantity).toBe(1)

      // Deal.value defaults to subtotal when estimatedValue is omitted
      const deal = await prisma.deal.findUniqueOrThrow({ where: { id: result.dealId } })
      expect(Number(deal.value)).toBe(17400)
    })

    it('respects an operator-supplied estimatedValue over the rate-card calc', async () => {
      const ctx = await createTenantContext('job-rate-override')
      await setupSecurityPipeline(ctx)
      const client = await createClient(ctx, 'rate-override')
      const prisma = getPrismaClient()

      const result = await service.create(mockRequest(ctx), {
        clientContactId: client.id,
        title: 'Operator override',
        siteLocation: 'Anywhere',
        startAt: START,
        endAt: END,
        personnel: [{ role: 'armed_guard', count: 1 }],
        estimatedValue: 9999,
        assignments: [],
      })

      const deal = await prisma.deal.findUniqueOrThrow({ where: { id: result.dealId } })
      expect(Number(deal.value)).toBe(9999)
      // pricing.subtotal still reflects rate card for the line-item preview
      expect(result.pricing.subtotal).toBeGreaterThan(0)
    })
  })
})
