/**
 * Recruitment email templates + render/log service tests — Phase R.3
 *
 * Coverage:
 *   - All 7 templates render with their declared variables substituted
 *   - Missing required variable surfaces a BadRequestError
 *   - renderAndLogRecruitmentEmail writes a RecruitmentEmail audit row
 *   - sendRecruitmentEmailQuiet swallows errors (resolves to null)
 *   - State-transition hooks fire the right templates (rejected, called_in,
 *     awaiting_assessment) and skip transitions that don't have templates
 *   - Tenant isolation on audit rows
 *   - Group lifecycle hooks fire the range + per-candidate emails
 */

import type { FastifyRequest } from 'fastify'
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { setupTestDatabase, teardownTestDatabase, cleanDatabase, getPrismaClient } from '../../helpers/test-database'
import { createTenantContext, type TenantContext } from '../../helpers/tenant-context'
import {
  ALL_TEMPLATES,
  renderTemplate,
  renderAndLogRecruitmentEmail,
  sendRecruitmentEmailQuiet,
} from '../../../src/modules/recruitment-emails/index.js'
import { recruitmentStateService } from '../../../src/modules/recruitment/recruitment-state.service.js'
import { assessmentGroupsService } from '../../../src/modules/assessment-groups/assessment-groups.service.js'
import { BadRequestError } from '../../../src/utils/errors.js'

function mockRequest(ctx: TenantContext): FastifyRequest {
  return {
    tenant: { id: ctx.tenant.id, slug: ctx.tenant.slug },
    user: { userId: ctx.user.id, email: ctx.user.email },
    tenantUser: { id: ctx.tenantUser.id, role: { name: ctx.role.name } },
  } as unknown as FastifyRequest
}

async function seedCandidate(ctx: TenantContext, opts: { email?: string; status?: string } = {}) {
  const prisma = getPrismaClient()
  return prisma.recruitmentCandidate.create({
    data: {
      tenantId: ctx.tenant.id,
      email: opts.email ?? `cand-${Date.now()}-${Math.random()}@test.local`,
      fullName: 'Cand Idate',
      status: (opts.status ?? 'pending_review') as 'pending_review',
      createdBy: ctx.user.id,
    },
  })
}

async function seedRange(ctx: TenantContext, name: string) {
  const prisma = getPrismaClient()
  return prisma.shootingRange.create({
    data: {
      tenantId: ctx.tenant.id,
      name,
      contactEmail: `${name.toLowerCase()}@test.local`,
      active: true,
    },
  })
}

describe('Recruitment Email Templates — Phase R.3', () => {
  beforeAll(async () => {
    await setupTestDatabase()
  }, 120000)

  afterAll(async () => {
    await teardownTestDatabase()
  })

  beforeEach(async () => {
    await cleanDatabase()
  })

  describe('renderTemplate (pure)', () => {
    it.each(ALL_TEMPLATES.map((t) => [t.key, t]))(
      'template %s renders with all required variables',
      (_key, template) => {
        // Provide a string per required variable so substitution succeeds.
        const variables = Object.fromEntries(template.requiredVariables.map((k) => [k, `<<${k}>>`]))
        const r = renderTemplate(template.key, variables)
        expect(r.subject).toBeTruthy()
        expect(r.body).toBeTruthy()
        // Every required variable should have been substituted out of body+subject.
        for (const v of template.requiredVariables) {
          expect(`${r.subject} ${r.body}`).toContain(`<<${v}>>`)
          expect(`${r.subject} ${r.body}`).not.toContain(`{{${v}}}`)
        }
      }
    )

    it('throws BadRequestError when a required variable is missing', () => {
      expect(() => renderTemplate('recruitment_call_in', { candidateName: 'X' })).toThrow(BadRequestError)
    })

    it('throws BadRequestError for unknown template key', () => {
      expect(() => renderTemplate('not_a_template', {})).toThrow(BadRequestError)
    })

    it('leaves unknown {{vars}} as literals (does not crash) for forward-compat', () => {
      // Template ships with {{candidateName}} {{reason}} — pass an extra unused
      // var; it should be ignored. The required ones must still be present.
      const r = renderTemplate('recruitment_rejection', {
        candidateName: 'Sam',
        reason: 'Incomplete documents',
        extra: 'unused',
      })
      expect(r.body).toContain('Sam')
      expect(r.body).toContain('Incomplete documents')
    })
  })

  describe('renderAndLogRecruitmentEmail (persists audit)', () => {
    it('creates a RecruitmentEmail row with rendered subject + body', async () => {
      const ctx = await createTenantContext('email-log-persist')
      const candidate = await seedCandidate(ctx)
      const prisma = getPrismaClient()

      const result = await renderAndLogRecruitmentEmail({
        tenantId: ctx.tenant.id,
        candidateId: candidate.id,
        templateKey: 'recruitment_rejection',
        toEmail: candidate.email,
        renderedBy: ctx.user.id,
        variables: { candidateName: 'Bertha', reason: 'Expired firearm competency' },
      })

      expect(result.subject).toContain('NSA Security Consultants')
      expect(result.body).toContain('Bertha')

      const row = await prisma.recruitmentEmail.findUniqueOrThrow({ where: { id: result.id } })
      expect(row.templateKey).toBe('recruitment_rejection')
      expect(row.toEmail).toBe(candidate.email)
      expect(row.fromEmail).toBe('recruit@nsa-security.co.za')
      expect(row.subject).toBe(result.subject)
      expect(row.body).toBe(result.body)
      expect(row.candidateId).toBe(candidate.id)
      expect(row.tenantId).toBe(ctx.tenant.id)
    })

    it('throws when candidateId is for another tenant (no renderedBy fallback)', async () => {
      const ctxA = await createTenantContext('email-iso-a')
      const ctxB = await createTenantContext('email-iso-b')
      const candA = await seedCandidate(ctxA)
      await expect(
        renderAndLogRecruitmentEmail({
          tenantId: ctxB.tenant.id,
          candidateId: candA.id,
          templateKey: 'recruitment_rejection',
          toEmail: 'x@test.local',
          variables: { candidateName: 'X', reason: 'Y' },
        })
      ).rejects.toThrow(BadRequestError)
    })

    it('sendRecruitmentEmailQuiet swallows errors and resolves to null', async () => {
      const ctx = await createTenantContext('email-quiet')
      const result = await sendRecruitmentEmailQuiet({
        tenantId: ctx.tenant.id,
        candidateId: '00000000-0000-0000-0000-000000000000',
        templateKey: 'recruitment_rejection',
        toEmail: 'x@test.local',
        variables: { candidateName: 'X', reason: 'Y' },
      })
      expect(result).toBeNull()
    })
  })

  describe('state transition → email wiring', () => {
    it('transition → rejected fires recruitment_rejection', async () => {
      const ctx = await createTenantContext('email-fire-rejected')
      const candidate = await seedCandidate(ctx)
      const prisma = getPrismaClient()

      await recruitmentStateService.transitionCandidate(
        ctx.tenant.id,
        candidate.id,
        'rejected',
        ctx.user.id,
        'Missing PSIRA grade'
      )

      const emails = await prisma.recruitmentEmail.findMany({
        where: { tenantId: ctx.tenant.id, candidateId: candidate.id },
      })
      expect(emails).toHaveLength(1)
      expect(emails[0].templateKey).toBe('recruitment_rejection')
      expect(emails[0].body).toContain('Missing PSIRA grade')
    })

    it('transition → called_in fires recruitment_call_in', async () => {
      const ctx = await createTenantContext('email-fire-called-in')
      const candidate = await seedCandidate(ctx)
      const prisma = getPrismaClient()

      await recruitmentStateService.transitionCandidate(ctx.tenant.id, candidate.id, 'called_in', ctx.user.id)

      const emails = await prisma.recruitmentEmail.findMany({
        where: { tenantId: ctx.tenant.id, candidateId: candidate.id },
      })
      expect(emails).toHaveLength(1)
      expect(emails[0].templateKey).toBe('recruitment_call_in')
    })

    it('transition → awaiting_assessment fires recruitment_cleared', async () => {
      const ctx = await createTenantContext('email-fire-cleared')
      const prisma = getPrismaClient()
      // Need to set up the candidate at called_in to walk through to awaiting_assessment.
      const candidate = await prisma.recruitmentCandidate.create({
        data: {
          tenantId: ctx.tenant.id,
          email: 'x@test.local',
          fullName: 'Walked Through',
          status: 'called_in',
          createdBy: ctx.user.id,
        },
      })
      await recruitmentStateService.transitionCandidate(ctx.tenant.id, candidate.id, 'awaiting_assessment', ctx.user.id)

      const emails = await prisma.recruitmentEmail.findMany({
        where: { tenantId: ctx.tenant.id, candidateId: candidate.id },
      })
      expect(emails).toHaveLength(1)
      expect(emails[0].templateKey).toBe('recruitment_cleared')
    })

    it('intermediate transitions (e.g. pending_review → flagged_for_review) do NOT fire any email', async () => {
      const ctx = await createTenantContext('email-fire-no-template')
      const candidate = await seedCandidate(ctx)
      const prisma = getPrismaClient()

      await recruitmentStateService.transitionCandidate(ctx.tenant.id, candidate.id, 'flagged_for_review', ctx.user.id)

      const emails = await prisma.recruitmentEmail.findMany({
        where: { tenantId: ctx.tenant.id, candidateId: candidate.id },
      })
      expect(emails).toHaveLength(0)
    })
  })

  describe('group lifecycle → email wiring', () => {
    async function setupAwaitingSix(ctx: TenantContext, prefix: string) {
      const prisma = getPrismaClient()
      const candidates: { id: string; email: string; fullName: string }[] = []
      for (let i = 0; i < 6; i++) {
        const c = await prisma.recruitmentCandidate.create({
          data: {
            tenantId: ctx.tenant.id,
            email: `${prefix}-${i}-${Date.now()}@test.local`,
            fullName: `${prefix} ${i}`,
            status: 'awaiting_assessment',
            createdBy: ctx.user.id,
          },
        })
        candidates.push({ id: c.id, email: c.email, fullName: c.fullName })
      }
      return candidates
    }

    it('formGroup with range fires range_booking_request once', async () => {
      const ctx = await createTenantContext('email-fire-form')
      await seedRange(ctx, 'Alpha Range')
      const candidates = await setupAwaitingSix(ctx, 'form')
      const prisma = getPrismaClient()

      await assessmentGroupsService.formGroup(mockRequest(ctx), {
        candidateIds: candidates.map((c) => c.id),
      })

      const rangeEmails = await prisma.recruitmentEmail.findMany({
        where: { tenantId: ctx.tenant.id, templateKey: 'range_booking_request' },
      })
      expect(rangeEmails).toHaveLength(1)
      expect(rangeEmails[0].toEmail).toBe('alpha range@test.local')
      expect(rangeEmails[0].subject).toContain('Group #1')
    })

    it('selectDate fires range_booking_confirmation once + assessment_scheduled per member', async () => {
      const ctx = await createTenantContext('email-fire-select')
      await seedRange(ctx, 'Alpha Range')
      const candidates = await setupAwaitingSix(ctx, 'sel')
      const prisma = getPrismaClient()
      const group = await assessmentGroupsService.formGroup(mockRequest(ctx), {
        candidateIds: candidates.map((c) => c.id),
      })
      await assessmentGroupsService.recordRangeResponse(mockRequest(ctx), group.id, {
        proposedDates: ['2026-07-01T08:00:00.000Z'],
      })
      // Clear any emails that fired so far so we count only the select-date wave.
      await prisma.recruitmentEmail.deleteMany({ where: { tenantId: ctx.tenant.id } })

      await assessmentGroupsService.selectDate(mockRequest(ctx), group.id, {
        selectedDate: '2026-07-01T08:00:00.000Z',
      })

      const confirmations = await prisma.recruitmentEmail.findMany({
        where: { tenantId: ctx.tenant.id, templateKey: 'range_booking_confirmation' },
      })
      expect(confirmations).toHaveLength(1)

      const scheduled = await prisma.recruitmentEmail.findMany({
        where: { tenantId: ctx.tenant.id, templateKey: 'assessment_scheduled' },
      })
      expect(scheduled).toHaveLength(6)
      // Per-candidate emails go to each candidate.
      const sentEmails = new Set(scheduled.map((e) => e.toEmail))
      expect(sentEmails.size).toBe(6)
    })

    it('record-outcomes for failed candidates fires assessment_failed', async () => {
      const ctx = await createTenantContext('email-fire-failed')
      await seedRange(ctx, 'Alpha Range')
      const candidates = await setupAwaitingSix(ctx, 'fail')
      const prisma = getPrismaClient()
      const group = await assessmentGroupsService.formGroup(mockRequest(ctx), {
        candidateIds: candidates.map((c) => c.id),
      })
      await assessmentGroupsService.recordRangeResponse(mockRequest(ctx), group.id, {
        proposedDates: ['2026-07-01T08:00:00.000Z'],
      })
      await assessmentGroupsService.selectDate(mockRequest(ctx), group.id, {
        selectedDate: '2026-07-01T08:00:00.000Z',
      })
      await prisma.recruitmentEmail.deleteMany({ where: { tenantId: ctx.tenant.id } })

      // Two pass, four fail.
      await assessmentGroupsService.recordOutcomes(mockRequest(ctx), group.id, {
        outcomes: candidates.map((c, i) => ({
          candidateId: c.id,
          outcome: i < 2 ? ('passed' as const) : ('failed' as const),
          notes: i < 2 ? null : 'missed targets',
        })),
      })

      const failedEmails = await prisma.recruitmentEmail.findMany({
        where: { tenantId: ctx.tenant.id, templateKey: 'assessment_failed' },
      })
      expect(failedEmails).toHaveLength(4)
      // No assessment_failed for the passed candidates.
      const failedCandIds = new Set(failedEmails.map((e) => e.candidateId))
      for (const c of candidates.slice(0, 2)) {
        expect(failedCandIds.has(c.id)).toBe(false)
      }
    })
  })

  describe('tenant isolation', () => {
    it('an email logged in tenant A is invisible to tenant B', async () => {
      const ctxA = await createTenantContext('email-iso-tenant-a')
      const ctxB = await createTenantContext('email-iso-tenant-b')
      const candA = await seedCandidate(ctxA)
      const prisma = getPrismaClient()

      await renderAndLogRecruitmentEmail({
        tenantId: ctxA.tenant.id,
        candidateId: candA.id,
        templateKey: 'recruitment_rejection',
        toEmail: candA.email,
        renderedBy: ctxA.user.id,
        variables: { candidateName: 'A', reason: 'B' },
      })

      const bSees = await prisma.recruitmentEmail.findMany({ where: { tenantId: ctxB.tenant.id } })
      expect(bSees).toHaveLength(0)
    })
  })
})
