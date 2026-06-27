/**
 * Shooting Ranges — service integration tests (Phase R.2)
 *
 * Coverage:
 *   - CRUD happy paths and tenant isolation
 *   - Active filter
 *   - Round-robin selectNextRange:
 *     - All NULL lastAssignedAt → alphabetical first wins
 *     - After one assignment, the next-oldest wins
 *     - Inactive ranges excluded
 *     - Tenant isolation
 *     - No ranges → returns null
 */

import type { FastifyRequest } from 'fastify'
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { setupTestDatabase, teardownTestDatabase, cleanDatabase, getPrismaClient } from '../../helpers/test-database'
import { createTenantContext, type TenantContext } from '../../helpers/tenant-context'
import { shootingRangesService, selectNextRange } from '../../../src/modules/shooting-ranges/shooting-ranges.service.js'
import { ConflictError, NotFoundError } from '../../../src/utils/errors.js'

function mockRequest(ctx: TenantContext): FastifyRequest {
  return {
    tenant: { id: ctx.tenant.id, slug: ctx.tenant.slug },
    user: { userId: ctx.user.id, email: ctx.user.email },
    tenantUser: { id: ctx.tenantUser.id, role: { name: ctx.role.name } },
  } as unknown as FastifyRequest
}

async function seedRange(
  ctx: TenantContext,
  name: string,
  opts: { active?: boolean; lastAssignedAt?: Date | null } = {}
) {
  const prisma = getPrismaClient()
  return prisma.shootingRange.create({
    data: {
      tenantId: ctx.tenant.id,
      name,
      contactEmail: `${name.replace(/\s+/g, '-').toLowerCase()}@test.local`,
      active: opts.active ?? true,
      lastAssignedAt: opts.lastAssignedAt ?? null,
    },
  })
}

describe('ShootingRangesService — Phase R.2', () => {
  beforeAll(async () => {
    await setupTestDatabase()
  }, 120000)

  afterAll(async () => {
    await teardownTestDatabase()
  })

  beforeEach(async () => {
    await cleanDatabase()
  })

  describe('CRUD', () => {
    it('creates and reads a range with stats', async () => {
      const ctx = await createTenantContext('range-crud')
      const req = mockRequest(ctx)
      const created = await shootingRangesService.create(req, {
        name: 'Alpha Range',
        contactEmail: 'alpha@test.local',
        capacity: 8,
      })
      expect(created.name).toBe('Alpha Range')
      expect(created.capacity).toBe(8)
      expect(created.active).toBe(true)

      const got = await shootingRangesService.getById(req, created.id)
      expect(got.id).toBe(created.id)
      expect(got.stats.totalGroupsAssigned).toBe(0)
      expect(got.stats.upcomingGroups).toBe(0)
    })

    it('rejects duplicate name in same tenant', async () => {
      const ctx = await createTenantContext('range-dup')
      const req = mockRequest(ctx)
      await shootingRangesService.create(req, {
        name: 'Same',
        contactEmail: 's@test.local',
      })
      await expect(shootingRangesService.create(req, { name: 'Same', contactEmail: 'x@test.local' })).rejects.toThrow(
        ConflictError
      )
    })

    it('soft-delete sets active=false; row remains', async () => {
      const ctx = await createTenantContext('range-soft-delete')
      const req = mockRequest(ctx)
      const r = await shootingRangesService.create(req, {
        name: 'ToKill',
        contactEmail: 'k@test.local',
      })
      const after = await shootingRangesService.softDelete(req, r.id)
      expect(after.active).toBe(false)
      const list = await shootingRangesService.list(req, {
        page: 1,
        limit: 10,
        sortBy: 'name',
        sortOrder: 'asc',
      })
      expect(list.items).toHaveLength(1)
      expect(list.items[0].active).toBe(false)
    })

    it('list active filter', async () => {
      const ctx = await createTenantContext('range-filter')
      const req = mockRequest(ctx)
      await seedRange(ctx, 'A', { active: true })
      await seedRange(ctx, 'B', { active: false })
      const activeOnly = await shootingRangesService.list(req, {
        page: 1,
        limit: 10,
        active: true,
        sortBy: 'name',
        sortOrder: 'asc',
      })
      expect(activeOnly.items.map((r) => r.name)).toEqual(['A'])
    })

    it('getById in another tenant raises NotFoundError', async () => {
      const ctxA = await createTenantContext('range-iso-a')
      const ctxB = await createTenantContext('range-iso-b')
      const r = await shootingRangesService.create(mockRequest(ctxA), {
        name: 'Iso',
        contactEmail: 'iso@test.local',
      })
      await expect(shootingRangesService.getById(mockRequest(ctxB), r.id)).rejects.toThrow(NotFoundError)
    })
  })

  describe('selectNextRange — round-robin', () => {
    it('returns null when no active ranges exist', async () => {
      const ctx = await createTenantContext('rr-empty')
      expect(await selectNextRange(ctx.tenant.id)).toBeNull()
    })

    it('returns alphabetical first when all have NULL lastAssignedAt', async () => {
      const ctx = await createTenantContext('rr-all-null')
      await seedRange(ctx, 'Charlie')
      await seedRange(ctx, 'Alpha')
      await seedRange(ctx, 'Bravo')
      const next = await selectNextRange(ctx.tenant.id)
      expect(next?.name).toBe('Alpha')
    })

    it('skips inactive ranges', async () => {
      const ctx = await createTenantContext('rr-skip-inactive')
      await seedRange(ctx, 'Alpha', { active: false })
      await seedRange(ctx, 'Bravo', { active: true })
      const next = await selectNextRange(ctx.tenant.id)
      expect(next?.name).toBe('Bravo')
    })

    it('picks the range with the oldest lastAssignedAt', async () => {
      const ctx = await createTenantContext('rr-oldest')
      const recent = new Date('2026-05-15T00:00:00.000Z')
      const older = new Date('2026-05-10T00:00:00.000Z')
      await seedRange(ctx, 'Alpha', { lastAssignedAt: recent })
      await seedRange(ctx, 'Bravo', { lastAssignedAt: older })
      const next = await selectNextRange(ctx.tenant.id)
      expect(next?.name).toBe('Bravo')
    })

    it('NULL lastAssignedAt is treated as oldest', async () => {
      const ctx = await createTenantContext('rr-null-oldest')
      const recent = new Date('2026-05-15T00:00:00.000Z')
      await seedRange(ctx, 'Alpha', { lastAssignedAt: recent })
      await seedRange(ctx, 'Bravo', { lastAssignedAt: null })
      const next = await selectNextRange(ctx.tenant.id)
      expect(next?.name).toBe('Bravo')
    })

    it("ignores other tenants' ranges", async () => {
      const ctxA = await createTenantContext('rr-iso-a')
      const ctxB = await createTenantContext('rr-iso-b')
      await seedRange(ctxB, 'Bravo')
      expect(await selectNextRange(ctxA.tenant.id)).toBeNull()
    })

    it('strict round-robin: after assigning to one, next call returns a different range', async () => {
      const ctx = await createTenantContext('rr-strict')
      await seedRange(ctx, 'Alpha')
      await seedRange(ctx, 'Bravo')
      const first = await selectNextRange(ctx.tenant.id)
      expect(first?.name).toBe('Alpha') // alphabetical first wins on NULL/NULL
      // Caller is responsible for bumping lastAssignedAt — simulate that.
      const prisma = getPrismaClient()
      await prisma.shootingRange.update({
        where: { id: first!.id },
        data: { lastAssignedAt: new Date() },
      })
      const second = await selectNextRange(ctx.tenant.id)
      expect(second?.name).toBe('Bravo')
    })
  })
})
