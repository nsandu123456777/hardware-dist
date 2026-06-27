/**
 * Phase R.6 — contractor detail surfaces the recruitment lineage when present.
 *
 * The contractor.getById endpoint includes a `recruitmentSource` field on
 * profiles that were promoted from a passed_assessment candidate. Manually
 * created contractors get `recruitmentSource: null`. The list endpoint
 * deliberately omits the field (kept off the bulk query for cost).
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

const service = new SecurityContractorsService()

function mockRequest(context: TenantContext): FastifyRequest {
  return {
    tenant: { id: context.tenant.id, slug: context.tenant.slug },
    user: { userId: context.user.id, email: context.user.email },
    tenantUser: { id: context.tenantUser.id, role: { name: context.role.name } },
  } as unknown as FastifyRequest
}

async function seedContractorWithRecruitment(ctx: TenantContext) {
  const prisma = getPrismaClient()

  const contact = await prisma.contact.create({
    data: {
      tenantId: ctx.tenant.id,
      firstName: 'Lerato',
      lastName: 'Promoted',
      email: `lerato-${ctx.tenant.slug}@test.local`,
      contactType: 'contractor',
      ownerId: ctx.user.id,
      createdBy: ctx.user.id,
    },
  })

  const profile = await prisma.contractorProfile.create({
    data: {
      tenantId: ctx.tenant.id,
      contactId: contact.id,
      psiraGrade: 'B',
      active: true,
      createdBy: ctx.user.id,
    },
  })

  const range = await prisma.shootingRange.create({
    data: {
      tenantId: ctx.tenant.id,
      name: 'Brakpan Range',
      contactEmail: 'brakpan@test.local',
      active: true,
    },
  })

  const group = await prisma.assessmentGroup.create({
    data: {
      tenantId: ctx.tenant.id,
      shootingRangeId: range.id,
      status: 'completed',
      groupNumber: 14,
      selectedDate: new Date('2026-06-12T08:00:00.000Z'),
      createdBy: ctx.user.id,
    },
  })

  const candidate = await prisma.recruitmentCandidate.create({
    data: {
      tenantId: ctx.tenant.id,
      email: contact.email!,
      fullName: 'Lerato Promoted',
      status: 'passed_assessment',
      contactId: contact.id,
      promotedContractorProfileId: profile.id,
      promotedAt: new Date('2026-06-13T10:00:00.000Z'),
      createdBy: ctx.user.id,
    },
  })

  await prisma.assessmentGroupMember.create({
    data: {
      tenantId: ctx.tenant.id,
      groupId: group.id,
      candidateId: candidate.id,
      outcome: 'passed',
      recordedAt: new Date('2026-06-12T16:00:00.000Z'),
    },
  })

  return { profile, candidate, group, range }
}

describe('SecurityContractorsService — recruitmentSource (Phase R.6)', () => {
  beforeAll(async () => {
    await setupTestDatabase()
  }, 120000)

  afterAll(async () => {
    await teardownTestDatabase()
  })

  beforeEach(async () => {
    await cleanDatabase()
  })

  it('getById includes recruitmentSource when the contractor was promoted', async () => {
    const ctx = await createTenantContext('r6-contractor-source')
    const { profile, candidate, group, range } = await seedContractorWithRecruitment(ctx)

    const result = await service.getById(mockRequest(ctx), profile.id)

    expect(result.recruitmentSource).not.toBeNull()
    expect(result.recruitmentSource?.candidateId).toBe(candidate.id)
    expect(result.recruitmentSource?.candidateFullName).toBe('Lerato Promoted')
    expect(result.recruitmentSource?.promotedAt).toBe('2026-06-13T10:00:00.000Z')
    expect(result.recruitmentSource?.assessmentGroup).toEqual({
      id: group.id,
      groupNumber: 14,
      selectedDate: '2026-06-12T08:00:00.000Z',
      shootingRangeName: range.name,
    })
  })

  it('getById returns recruitmentSource=null for manually created contractors', async () => {
    const ctx = await createTenantContext('r6-contractor-manual')
    const prisma = getPrismaClient()

    const contact = await prisma.contact.create({
      data: {
        tenantId: ctx.tenant.id,
        firstName: 'Manual',
        lastName: 'Hire',
        email: `manual-${ctx.tenant.slug}@test.local`,
        contactType: 'contractor',
        ownerId: ctx.user.id,
        createdBy: ctx.user.id,
      },
    })
    const profile = await prisma.contractorProfile.create({
      data: {
        tenantId: ctx.tenant.id,
        contactId: contact.id,
        psiraGrade: 'C',
        active: true,
        createdBy: ctx.user.id,
      },
    })

    const result = await service.getById(mockRequest(ctx), profile.id)
    // Field is present on the response (the detail endpoint always sets it),
    // but null when no recruitment lineage exists.
    expect(result.recruitmentSource).toBeNull()
  })

  it('list endpoint omits recruitmentSource (kept off the bulk query)', async () => {
    const ctx = await createTenantContext('r6-contractor-list-omit')
    await seedContractorWithRecruitment(ctx)

    const result = await service.list(mockRequest(ctx), {
      page: 1,
      limit: 20,
      sortBy: 'lastName',
      sortOrder: 'asc',
    })

    expect(result.items).toHaveLength(1)
    // recruitmentSource is `undefined` (i.e. not on the response object) on
    // list rows — the field is detail-endpoint-only.
    expect(result.items[0].recruitmentSource).toBeUndefined()
  })
})
