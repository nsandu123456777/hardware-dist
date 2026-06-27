/**
 * Security Assignments Integration Tests
 *
 * Tests the ContractorAssignment service end-to-end against a real Postgres
 * via Testcontainers. Coverage:
 *  - Happy path: create, list, status transitions, delete
 *  - Conflict detection: overlapping assignments returned in the conflicts
 *    array on create + update; non-overlapping windows return empty
 *  - Status state machine: invalid transitions rejected with BadRequestError
 *  - Tenant isolation: tenant A cannot read/update/delete tenant B's data
 *  - Cross-tenant deal access rejected
 *
 * Note: requires Docker for Testcontainers. If Docker is unavailable, this
 * file still typechecks but `npm test` will fail at setupTestDatabase().
 */

import type { FastifyRequest } from 'fastify'
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { setupTestDatabase, teardownTestDatabase, cleanDatabase, getPrismaClient } from '../../helpers/test-database'
import { createTenantContext, type TenantContext } from '../../helpers/tenant-context'
import { SecurityAssignmentsService } from '../../../src/modules/security-assignments/security-assignments.service.js'
import { NotFoundError, BadRequestError } from '../../../src/utils/errors.js'

// Service reads only `request.tenant.id` and `request.user.userId` — mock
// just those fields. Cast to FastifyRequest because TS strict-checks the
// full shape we don't actually need.
function mockRequest(context: TenantContext): FastifyRequest {
  return {
    tenant: { id: context.tenant.id, slug: context.tenant.slug },
    user: { userId: context.user.id, email: context.user.email },
    tenantUser: { id: context.tenantUser.id, role: { name: context.role.name } },
  } as unknown as FastifyRequest
}

// Builds a Deal + Pipeline + Contact (contractor) + ContractorProfile for a
// tenant. Returns the IDs the service needs. Reusable across tests.
async function setupFixtures(context: TenantContext) {
  const prisma = getPrismaClient()

  // Pipeline + single stage
  const pipeline = await prisma.pipeline.create({
    data: {
      tenantId: context.tenant.id,
      name: 'Security Operations',
      isDefault: true,
      createdBy: context.user.id,
      stages: {
        create: [{ name: 'Inquiry', order: 1, probability: 10, color: '#000' }],
      },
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

  // Contractor: Contact + ContractorProfile pair, per Phase 2 design.
  const contact = await prisma.contact.create({
    data: {
      tenantId: context.tenant.id,
      firstName: 'Test',
      lastName: 'Operator',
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
      firearmCompetent: true,
      firstAidCertified: true,
      defensiveDriving: true,
      active: true,
      createdBy: context.user.id,
    },
  })

  return { pipeline, deal, contact, profile }
}

const T0 = new Date('2026-06-01T08:00:00.000Z')
const T1 = new Date('2026-06-01T20:00:00.000Z')
const T2 = new Date('2026-06-02T08:00:00.000Z')
const T3 = new Date('2026-06-02T20:00:00.000Z')

describe('Security Assignments — service integration', () => {
  beforeAll(async () => {
    await setupTestDatabase()
  })

  afterAll(async () => {
    await teardownTestDatabase()
  })

  beforeEach(async () => {
    await cleanDatabase()
  })

  describe('Happy path', () => {
    it('creates, lists, updates status, and deletes an assignment', async () => {
      const context = await createTenantContext('happy-path')
      const { deal, profile } = await setupFixtures(context)
      const service = new SecurityAssignmentsService()
      const request = mockRequest(context)

      // create
      const { assignment, conflicts } = await service.createForDeal(request, deal.id, {
        contractorId: profile.id,
        role: 'armed_guard',
        startAt: T0.toISOString(),
        endAt: T1.toISOString(),
      })
      expect(assignment.id).toBeDefined()
      expect(assignment.status).toBe('assigned')
      expect(assignment.contractor?.id).toBe(profile.id)
      expect(conflicts).toEqual([])

      // list by deal
      const list = await service.listByDeal(request, deal.id)
      expect(list).toHaveLength(1)
      expect(list[0].id).toBe(assignment.id)

      // walk the state machine
      for (const next of ['confirmed', 'on_site', 'completed'] as const) {
        const updated = await service.update(request, assignment.id, { status: next })
        expect(updated.assignment.status).toBe(next)
      }

      // delete
      await service.delete(request, assignment.id)
      const after = await service.listByDeal(request, deal.id)
      expect(after).toHaveLength(0)
    })
  })

  describe('Conflict detection', () => {
    it('rejects with BadRequestError carrying conflicts when the window overlaps and no overrideReason is supplied', async () => {
      const context = await createTenantContext('conflict-create')
      const { deal, profile } = await setupFixtures(context)
      const service = new SecurityAssignmentsService()
      const request = mockRequest(context)

      // Existing assignment T0..T2 (spans into day 2)
      const first = await service.createForDeal(request, deal.id, {
        contractorId: profile.id,
        role: 'armed_guard',
        startAt: T0.toISOString(),
        endAt: T2.toISOString(),
      })
      expect(first.conflicts).toEqual([])

      // Overlapping window T1..T3 — Phase 8.1 changed this from "create with
      // conflicts" to "reject with conflicts in error details unless overrideReason
      // is supplied". The override happy-path is covered in override-assignment.test.ts.
      await expect(
        service.createForDeal(request, deal.id, {
          contractorId: profile.id,
          role: 'armed_guard',
          startAt: T1.toISOString(),
          endAt: T3.toISOString(),
        })
      ).rejects.toMatchObject({
        code: 'BAD_REQUEST',
        details: {
          conflicts: expect.arrayContaining([expect.objectContaining({ id: first.assignment.id })]),
        },
      })

      // And the would-be conflicting assignment was NOT persisted.
      const after = await service.listByDeal(request, deal.id)
      expect(after).toHaveLength(1)
      expect(after[0].id).toBe(first.assignment.id)
    })

    it('returns empty conflicts when windows do not overlap', async () => {
      const context = await createTenantContext('conflict-none')
      const { deal, profile } = await setupFixtures(context)
      const service = new SecurityAssignmentsService()
      const request = mockRequest(context)

      await service.createForDeal(request, deal.id, {
        contractorId: profile.id,
        role: 'armed_guard',
        startAt: T0.toISOString(),
        endAt: T1.toISOString(),
      })

      // Strictly after — touches at T1 (endAt of first == startAt of second is NOT overlap per `lt`/`gt`).
      const second = await service.createForDeal(request, deal.id, {
        contractorId: profile.id,
        role: 'armed_guard',
        startAt: T1.toISOString(),
        endAt: T2.toISOString(),
      })
      expect(second.conflicts).toEqual([])
    })

    it('excludes cancelled and completed assignments from conflicts', async () => {
      const context = await createTenantContext('conflict-terminal')
      const { deal, profile } = await setupFixtures(context)
      const service = new SecurityAssignmentsService()
      const request = mockRequest(context)

      const first = await service.createForDeal(request, deal.id, {
        contractorId: profile.id,
        role: 'armed_guard',
        startAt: T0.toISOString(),
        endAt: T2.toISOString(),
      })
      // Cancel the first
      await service.update(request, first.assignment.id, { status: 'cancelled' })

      // Now an overlapping window should not see the cancelled assignment as a conflict
      const second = await service.createForDeal(request, deal.id, {
        contractorId: profile.id,
        role: 'armed_guard',
        startAt: T1.toISOString(),
        endAt: T3.toISOString(),
      })
      expect(second.conflicts).toEqual([])
    })
  })

  describe('Status state machine', () => {
    it('rejects an invalid transition with BadRequestError', async () => {
      const context = await createTenantContext('state-machine')
      const { deal, profile } = await setupFixtures(context)
      const service = new SecurityAssignmentsService()
      const request = mockRequest(context)

      const { assignment } = await service.createForDeal(request, deal.id, {
        contractorId: profile.id,
        role: 'armed_guard',
        startAt: T0.toISOString(),
        endAt: T1.toISOString(),
      })

      // assigned → on_site is invalid (must go through confirmed first)
      await expect(service.update(request, assignment.id, { status: 'on_site' })).rejects.toBeInstanceOf(
        BadRequestError
      )

      // completed is terminal — no further transitions allowed
      await service.update(request, assignment.id, { status: 'confirmed' })
      await service.update(request, assignment.id, { status: 'on_site' })
      await service.update(request, assignment.id, { status: 'completed' })
      await expect(service.update(request, assignment.id, { status: 'confirmed' })).rejects.toBeInstanceOf(
        BadRequestError
      )
    })
  })

  describe('Tenant isolation', () => {
    it('refuses to list assignments for a deal owned by a different tenant', async () => {
      const a = await createTenantContext('iso-a')
      const b = await createTenantContext('iso-b')
      const { deal: dealA, profile: profileA } = await setupFixtures(a)
      await setupFixtures(b)

      const service = new SecurityAssignmentsService()

      // Tenant A creates an assignment on its own deal
      await service.createForDeal(mockRequest(a), dealA.id, {
        contractorId: profileA.id,
        role: 'armed_guard',
        startAt: T0.toISOString(),
        endAt: T1.toISOString(),
      })

      // Tenant B tries to list — must NotFound, not leak.
      await expect(service.listByDeal(mockRequest(b), dealA.id)).rejects.toBeInstanceOf(NotFoundError)
    })

    it('refuses to update an assignment owned by a different tenant', async () => {
      const a = await createTenantContext('iso-update-a')
      const b = await createTenantContext('iso-update-b')
      const { deal: dealA, profile: profileA } = await setupFixtures(a)
      await setupFixtures(b)

      const service = new SecurityAssignmentsService()

      const { assignment } = await service.createForDeal(mockRequest(a), dealA.id, {
        contractorId: profileA.id,
        role: 'armed_guard',
        startAt: T0.toISOString(),
        endAt: T1.toISOString(),
      })

      // Tenant B cannot touch it
      await expect(service.update(mockRequest(b), assignment.id, { status: 'confirmed' })).rejects.toBeInstanceOf(
        NotFoundError
      )
      await expect(service.delete(mockRequest(b), assignment.id)).rejects.toBeInstanceOf(NotFoundError)
    })

    it('refuses to create an assignment on a deal from another tenant', async () => {
      const a = await createTenantContext('iso-create-a')
      const b = await createTenantContext('iso-create-b')
      const { deal: dealA } = await setupFixtures(a)
      const { profile: profileB } = await setupFixtures(b)

      const service = new SecurityAssignmentsService()

      // Tenant B authenticated, tries to attach to Tenant A's deal — must NotFound.
      await expect(
        service.createForDeal(mockRequest(b), dealA.id, {
          contractorId: profileB.id,
          role: 'armed_guard',
          startAt: T0.toISOString(),
          endAt: T1.toISOString(),
        })
      ).rejects.toBeInstanceOf(NotFoundError)
    })
  })

  describe('Availability', () => {
    it('returns overlapping assignments as conflicts for the queried window', async () => {
      const context = await createTenantContext('availability')
      const { deal, profile } = await setupFixtures(context)
      const service = new SecurityAssignmentsService()
      const request = mockRequest(context)

      await service.createForDeal(request, deal.id, {
        contractorId: profile.id,
        role: 'armed_guard',
        startAt: T0.toISOString(),
        endAt: T2.toISOString(),
      })

      const overlap = await service.getContractorAvailability(request, profile.id, {
        from: T1.toISOString(),
        to: T3.toISOString(),
      })
      expect(overlap.conflicts).toHaveLength(1)

      const noOverlap = await service.getContractorAvailability(request, profile.id, {
        from: T2.toISOString(),
        to: T3.toISOString(),
      })
      expect(noOverlap.conflicts).toEqual([])
    })
  })
})
