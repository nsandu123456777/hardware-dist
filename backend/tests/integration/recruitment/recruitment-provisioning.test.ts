/**
 * Recruitment Provisioning Idempotency Tests — Phase R.1
 *
 * Verifies that scripts/provision-nsa-tenant.cjs is safe to re-run:
 *   - First run creates RecruitmentChecklist + 3 ShootingRanges + recruitment
 *     settings block
 *   - Second run reports 0 inserts, 0 updates, and leaves every updated_at
 *     timestamp untouched
 *   - The seeded checklist has exactly the 12 specified criteria
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { createRequire } from 'module'
import type pgType from 'pg'
import { setupTestDatabase, teardownTestDatabase, cleanDatabase, getPrismaClient } from '../../helpers/test-database'

// The provisioning script is shipped as a CommonJS module (.cjs). Use
// createRequire so we can pull it into this ESM test file.
const requireCjs = createRequire(import.meta.url)
const { provisionNsaTenant, RECRUITMENT_CHECKLIST_CRITERIA, SHOOTING_RANGES } = requireCjs(
  '../../../scripts/provision-nsa-tenant.cjs'
) as {
  provisionNsaTenant: (pool: unknown) => Promise<{
    settingsChanged: boolean
    branchCreated: boolean
    pipelineCreated: boolean
    stagesCreated: number
    checklistCreated: boolean
    checklistUpdated: boolean
    rangesCreated: number
  }>
  RECRUITMENT_CHECKLIST_CRITERIA: Array<{
    id: string
    key: string
    label: string
    description: string
    required: boolean
  }>
  SHOOTING_RANGES: Array<{ name: string; contactEmail: string; capacity: number }>
}

// pg is hoisted into the script's process; we need a Pool that points at the
// testcontainer. Use the connection details from the env vars set by
// setupTestDatabase.
const pg = requireCjs('pg') as typeof pgType

async function bootstrapNsaTenant() {
  const prisma = getPrismaClient()

  // Provisioning script looks for tenant slug 'nsa-security' and the first
  // owner user under it. Mirror seed-bootstrap.cjs's behaviour just enough.
  const tenant = await prisma.tenant.create({
    data: {
      slug: 'nsa-security',
      name: 'NSA Security Consultants',
      type: 'client',
      isActive: true,
    },
  })
  const role = await prisma.role.create({
    data: {
      tenantId: tenant.id,
      name: 'Owner',
      description: 'Tenant owner',
      permissions: { '*': ['*'] },
      isSystem: true,
    },
  })
  const user = await prisma.user.create({
    data: {
      email: 'joseph@zorah.ai',
      firstName: 'Joseph',
      lastName: 'NSA',
      passwordHash: 'x', // unused in this test
      isActive: true,
    },
  })
  await prisma.tenantUser.create({
    data: {
      tenantId: tenant.id,
      userId: user.id,
      roleId: role.id,
      isOwner: true,
    },
  })

  return { tenantId: tenant.id, userId: user.id }
}

describe('Provisioning script — recruitment idempotency (Phase R.1)', () => {
  beforeAll(async () => {
    await setupTestDatabase()
  }, 120000)

  afterAll(async () => {
    await teardownTestDatabase()
  })

  beforeEach(async () => {
    await cleanDatabase()
  })

  it('first run creates checklist + 3 ranges + recruitment settings; second run is a no-op', async () => {
    const { tenantId } = await bootstrapNsaTenant()
    const prisma = getPrismaClient()

    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })

    try {
      // ---- First run ----
      const firstSummary = await provisionNsaTenant(pool)
      expect(firstSummary.checklistCreated).toBe(true)
      expect(firstSummary.checklistUpdated).toBe(false)
      expect(firstSummary.rangesCreated).toBe(SHOOTING_RANGES.length)
      expect(firstSummary.settingsChanged).toBe(true)

      // Verify exactly one checklist with the 12 criteria.
      const checklists = await prisma.recruitmentChecklist.findMany({ where: { tenantId } })
      expect(checklists).toHaveLength(1)
      expect(checklists[0].criteria).toEqual(RECRUITMENT_CHECKLIST_CRITERIA)
      expect((checklists[0].criteria as unknown[]).length).toBe(12)

      // Verify the 3 ranges.
      const ranges = await prisma.shootingRange.findMany({
        where: { tenantId },
        orderBy: { name: 'asc' },
      })
      expect(ranges).toHaveLength(3)
      expect(ranges.map((r) => r.name).sort()).toEqual(SHOOTING_RANGES.map((r) => r.name).sort())
      for (const r of ranges) {
        expect(r.active).toBe(true)
        expect(r.capacity).toBe(6)
        expect(r.lastAssignedAt).toBeNull()
      }

      // Verify tenant settings.recruitment populated.
      const tenant = await prisma.tenant.findUniqueOrThrow({ where: { id: tenantId } })
      const settings = tenant.settings as Record<string, Record<string, unknown>>
      expect(settings.recruitment).toBeDefined()
      expect(settings.recruitment.intakeEmail).toBe('recruit@nsa-security.co.za')
      expect(settings.recruitment.autoParseRecruitment).toBe(false)

      // Capture timestamps + ids — they should NOT change after the no-op run.
      const checklistBefore = checklists[0]
      const rangesBefore = ranges
      const tenantUpdatedAtBefore = tenant.updatedAt

      // ---- Second run ----
      const secondSummary = await provisionNsaTenant(pool)
      expect(secondSummary.checklistCreated).toBe(false)
      expect(secondSummary.checklistUpdated).toBe(false)
      expect(secondSummary.rangesCreated).toBe(0)
      expect(secondSummary.settingsChanged).toBe(false)

      // No new rows.
      const checklistsAfter = await prisma.recruitmentChecklist.findMany({ where: { tenantId } })
      expect(checklistsAfter).toHaveLength(1)
      expect(checklistsAfter[0].id).toBe(checklistBefore.id)
      expect(checklistsAfter[0].updatedAt.getTime()).toBe(checklistBefore.updatedAt.getTime())

      const rangesAfter = await prisma.shootingRange.findMany({
        where: { tenantId },
        orderBy: { name: 'asc' },
      })
      expect(rangesAfter).toHaveLength(3)
      expect(rangesAfter.map((r) => r.id).sort()).toEqual(rangesBefore.map((r) => r.id).sort())
      for (let i = 0; i < rangesAfter.length; i++) {
        expect(rangesAfter[i].updatedAt.getTime()).toBe(rangesBefore[i].updatedAt.getTime())
      }

      // Tenant settings unchanged → updated_at not bumped.
      const tenantAfter = await prisma.tenant.findUniqueOrThrow({ where: { id: tenantId } })
      expect(tenantAfter.updatedAt.getTime()).toBe(tenantUpdatedAtBefore.getTime())
    } finally {
      await pool.end()
    }
  })

  it('seeded checklist criteria match the 12 specified keys exactly', async () => {
    await bootstrapNsaTenant()
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })
    try {
      await provisionNsaTenant(pool)
    } finally {
      await pool.end()
    }

    const prisma = getPrismaClient()
    const [checklist] = await prisma.recruitmentChecklist.findMany({ take: 1 })
    expect(checklist).toBeDefined()
    const criteria = checklist.criteria as Array<{ key: string }>

    expect(criteria.map((c) => c.key)).toEqual([
      'training_facility_approved',
      'psira_grade_minimum_c',
      'firearm_competency_valid',
      'first_aid_not_expired',
      'medical_not_expired',
      'age_21_or_older',
      'id_document_present',
      'references_minimum_2',
      'training_within_5_years',
      'contact_details_present',
      'documents_minimum_2',
      'not_in_do_not_use',
    ])
  })
})
