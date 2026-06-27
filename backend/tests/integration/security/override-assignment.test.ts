/**
 * Override Assignment Integration Tests — Phase 8.1
 *
 * Verifies the new override-on-conflict flow in security-assignments.service:
 *   - Conflict without overrideReason → 400 BadRequestError, conflicts in details
 *   - Conflict with overrideReason → 201, is_override=true, overrideReason persisted
 *   - No conflict → 201, is_override=false
 *   - Tenant isolation honoured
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
import { SecurityAssignmentsService } from '../../../src/modules/security-assignments/security-assignments.service.js'
import { BadRequestError } from '../../../src/utils/errors.js'

function mockRequest(context: TenantContext): FastifyRequest {
  return {
    tenant: { id: context.tenant.id, slug: context.tenant.slug },
    user: { userId: context.user.id, email: context.user.email },
    tenantUser: { id: context.tenantUser.id, role: { name: context.role.name } },
  } as unknown as FastifyRequest
}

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
  const contact = await prisma.contact.create({
    data: {
      tenantId: context.tenant.id,
      firstName: 'Op',
      lastName: 'One',
      email: `op-${Date.now()}-${Math.random()}@test.local`,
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
  return { deal, profile }
}

const W1_START = new Date('2026-07-01T08:00:00.000Z')
const W1_END = new Date('2026-07-01T20:00:00.000Z')
// Overlaps W1 (starts before W1_END)
const W2_START = new Date('2026-07-01T14:00:00.000Z')
const W2_END = new Date('2026-07-02T02:00:00.000Z')
// Adjacent to W1, no overlap (starts exactly at W1_END)
const W3_START = new Date('2026-07-01T20:00:00.000Z')
const W3_END = new Date('2026-07-02T08:00:00.000Z')

describe('Override assignment — Phase 8.1', () => {
  beforeAll(async () => {
    await setupTestDatabase()
  })

  afterAll(async () => {
    await teardownTestDatabase()
  })

  beforeEach(async () => {
    await cleanDatabase()
  })

  it('rejects with 400 + conflicts in payload when a conflict exists and overrideReason is absent', async () => {
    const ctx = await createTenantContext('override-reject')
    const { deal, profile } = await setupFixtures(ctx)
    const service = new SecurityAssignmentsService()
    const request = mockRequest(ctx)

    // Seed the conflicting first assignment.
    await service.createForDeal(request, deal.id, {
      contractorId: profile.id,
      role: 'armed_guard',
      startAt: W1_START.toISOString(),
      endAt: W1_END.toISOString(),
    })

    // Second assignment in the overlapping window — no overrideReason.
    let caught: unknown = null
    try {
      await service.createForDeal(request, deal.id, {
        contractorId: profile.id,
        role: 'armed_guard',
        startAt: W2_START.toISOString(),
        endAt: W2_END.toISOString(),
      })
    } catch (err) {
      caught = err
    }

    expect(caught).toBeInstanceOf(BadRequestError)
    const appErr = caught as BadRequestError
    expect(appErr.statusCode).toBe(400)
    const details = appErr.details as { conflicts: unknown[] }
    expect(Array.isArray(details.conflicts)).toBe(true)
    expect(details.conflicts.length).toBeGreaterThan(0)
  })

  it('creates with is_override=true and persists overrideReason when conflict + reason supplied', async () => {
    const ctx = await createTenantContext('override-accept')
    const { deal, profile } = await setupFixtures(ctx)
    const service = new SecurityAssignmentsService()
    const request = mockRequest(ctx)

    await service.createForDeal(request, deal.id, {
      contractorId: profile.id,
      role: 'armed_guard',
      startAt: W1_START.toISOString(),
      endAt: W1_END.toISOString(),
    })

    const { assignment } = await service.createForDeal(request, deal.id, {
      contractorId: profile.id,
      role: 'armed_guard',
      startAt: W2_START.toISOString(),
      endAt: W2_END.toISOString(),
      overrideReason: 'Client demands continuity — operator has agreed to extra shift.',
    })

    expect(assignment.isOverride).toBe(true)
    expect(assignment.overrideReason).toBe(
      'Client demands continuity — operator has agreed to extra shift.'
    )
  })

  it('creates with is_override=false and null overrideReason when no conflict exists', async () => {
    const ctx = await createTenantContext('override-clean')
    const { deal, profile } = await setupFixtures(ctx)
    const service = new SecurityAssignmentsService()
    const request = mockRequest(ctx)

    await service.createForDeal(request, deal.id, {
      contractorId: profile.id,
      role: 'armed_guard',
      startAt: W1_START.toISOString(),
      endAt: W1_END.toISOString(),
    })

    // Adjacent window (no overlap) — should not require override.
    const { assignment, conflicts } = await service.createForDeal(request, deal.id, {
      contractorId: profile.id,
      role: 'armed_guard',
      startAt: W3_START.toISOString(),
      endAt: W3_END.toISOString(),
    })

    expect(conflicts).toEqual([])
    expect(assignment.isOverride).toBe(false)
    expect(assignment.overrideReason).toBeNull()
  })

  it('does not leak override conflicts across tenants', async () => {
    const ctxA = await createTenantContext('override-tenant-a')
    const ctxB = await createTenantContext('override-tenant-b')
    const fA = await setupFixtures(ctxA)
    const fB = await setupFixtures(ctxB)
    const service = new SecurityAssignmentsService()

    // Tenant A creates an assignment that occupies W1.
    await service.createForDeal(mockRequest(ctxA), fA.deal.id, {
      contractorId: fA.profile.id,
      role: 'armed_guard',
      startAt: W1_START.toISOString(),
      endAt: W1_END.toISOString(),
    })

    // Tenant B creates an overlapping-window assignment on their own contractor.
    // Should succeed (no shared conflict) with is_override=false.
    const { assignment, conflicts } = await service.createForDeal(mockRequest(ctxB), fB.deal.id, {
      contractorId: fB.profile.id,
      role: 'armed_guard',
      startAt: W1_START.toISOString(),
      endAt: W1_END.toISOString(),
    })

    expect(conflicts).toEqual([])
    expect(assignment.isOverride).toBe(false)
  })
})
