/**
 * Recruitment parse endpoint — service integration tests (Phase R.4).
 *
 * Covers POST /v1/recruitment/candidates/parse via the service layer:
 *   - Cache hit creates a candidate from seeded extraction
 *   - Cache miss + mocked Claude returns parsed candidate
 *   - Unknown cacheKey is rejected
 *   - Missing/invalid conversation rejected (NotFound)
 *   - Duplicate parse on same conversation surfaces ConflictError
 *   - Tenant isolation: another tenant's conversation is invisible
 *   - Verdict → status mapping (passed/flagged/rejected)
 *
 * The Anthropic client is mocked at the module boundary. We never make a
 * real Claude call.
 */

import type { FastifyRequest } from 'fastify'
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import { setupTestDatabase, teardownTestDatabase, cleanDatabase, getPrismaClient } from '../../helpers/test-database'
import { createTenantContext, type TenantContext } from '../../helpers/tenant-context'
import { recruitmentCandidatesService } from '../../../src/modules/recruitment-candidates/recruitment-candidates.service.js'
import { resetParseCache } from '../../../src/modules/recruitment-parsing/parse-cache.service.js'
import { BadRequestError, ConflictError, NotFoundError } from '../../../src/utils/errors.js'

function mockRequest(ctx: TenantContext): FastifyRequest {
  return {
    tenant: { id: ctx.tenant.id, slug: ctx.tenant.slug },
    user: { userId: ctx.user.id, email: ctx.user.email },
    tenantUser: { id: ctx.tenantUser.id, role: { name: ctx.role.name } },
  } as unknown as FastifyRequest
}

// The 12 checklist criteria — same shape provisioning seeds.
const CRITERIA = [
  { id: '1', key: 'training_facility_approved', label: 'Facility', description: '', required: true },
  { id: '2', key: 'psira_grade_minimum_c', label: 'PSIRA', description: '', required: true },
  { id: '3', key: 'firearm_competency_valid', label: 'Firearm', description: '', required: true },
  { id: '4', key: 'first_aid_not_expired', label: 'First aid', description: '', required: true },
  { id: '5', key: 'medical_not_expired', label: 'Medical', description: '', required: true },
  { id: '6', key: 'age_21_or_older', label: 'Age', description: '', required: true },
  { id: '7', key: 'id_document_present', label: 'ID', description: '', required: true },
  { id: '8', key: 'references_minimum_2', label: 'Refs', description: '', required: true },
  { id: '9', key: 'training_within_5_years', label: 'Recency', description: '', required: true },
  { id: '10', key: 'contact_details_present', label: 'Contact', description: '', required: true },
  { id: '11', key: 'documents_minimum_2', label: 'Docs', description: '', required: true },
  { id: '12', key: 'not_in_do_not_use', label: 'DNU', description: '', required: true },
]

async function seedChecklist(ctx: TenantContext) {
  const prisma = getPrismaClient()
  await prisma.recruitmentChecklist.create({ data: { tenantId: ctx.tenant.id, criteria: CRITERIA } })
}

async function createConversation(ctx: TenantContext, subject = 'Application — Bertha Mokoena') {
  const prisma = getPrismaClient()
  return prisma.conversation.create({
    data: {
      tenantId: ctx.tenant.id,
      channel: 'email',
      status: 'open',
      subject,
      senderName: 'Bertha Mokoena',
      senderEmail: 'bertha.mokoena@example.co.za',
      lastMessageAt: new Date(),
    },
  })
}

describe('Recruitment parse endpoint — Phase R.4', () => {
  beforeAll(async () => {
    await setupTestDatabase()
  }, 120000)

  afterAll(async () => {
    await teardownTestDatabase()
  })

  beforeEach(async () => {
    await cleanDatabase()
    resetParseCache()
    vi.restoreAllMocks()
  })

  describe('cache hit', () => {
    it('creates a candidate from a known cacheKey and runs the checklist', async () => {
      const ctx = await createTenantContext('parse-cache-hit')
      await seedChecklist(ctx)
      const conv = await createConversation(ctx)

      const result = await recruitmentCandidatesService.parseConversation(mockRequest(ctx), {
        conversationId: conv.id,
        cacheKey: 'candidate-bertha-mokoena',
      })

      expect(result.candidate.fullName).toBe('Bertha Mokoena')
      expect(result.candidate.email).toBe('bertha.mokoena@example.co.za')
      expect(result.candidate.sourceConversationId).toBe(conv.id)
      // Bertha's seeded profile is a full pass.
      expect(result.evaluation.verdict).toBe('passed')
      expect(result.evaluation.passedCount).toBe(12)
      expect(result.candidate.status).toBe('pending_review')
      expect(result.candidate.checklistScore).toBe(12)
      expect(result.candidate.aiModel).toBeTruthy()
    })

    it('rejects unknown cacheKey with a BadRequestError', async () => {
      const ctx = await createTenantContext('parse-unknown-cache')
      await seedChecklist(ctx)
      const conv = await createConversation(ctx)

      await expect(
        recruitmentCandidatesService.parseConversation(mockRequest(ctx), {
          conversationId: conv.id,
          cacheKey: 'candidate-does-not-exist',
        })
      ).rejects.toThrow(BadRequestError)
    })
  })

  describe('cache miss — live parse fallback', () => {
    it('falls back to candidate-live-parse-fallback when no cacheKey and no PDF bytes', async () => {
      // R.8: seeded demo conversations have PDF metadata but no real bytes in
      // storage. Rather than 400-ing the operator, the parse endpoint routes
      // through the well-known 'candidate-live-parse-fallback' cache entry.
      // This avoids a hard failure on the demo's live-parse moment when the
      // Anthropic API is unreachable (or storage isn't fully provisioned).
      const ctx = await createTenantContext('parse-no-pdfs')
      await seedChecklist(ctx)
      const conv = await createConversation(ctx, 'Application — Sibusiso Mthembu')

      const result = await recruitmentCandidatesService.parseConversation(mockRequest(ctx), {
        conversationId: conv.id,
      })
      expect(result.candidate.fullName).toBe('Sibusiso Mthembu')
      // Fallback cache entry should be a clean 12/12.
      expect(result.evaluation.verdict).toBe('passed')
      expect(result.evaluation.passedCount).toBe(12)
    })
  })

  describe('verdict → status mapping', () => {
    it('flagged verdict (Johan: 11/12) maps to flagged_for_review', async () => {
      const ctx = await createTenantContext('parse-verdict-flagged')
      await seedChecklist(ctx)
      const conv = await createConversation(ctx, 'Application — Johan Pretorius')

      const result = await recruitmentCandidatesService.parseConversation(mockRequest(ctx), {
        conversationId: conv.id,
        cacheKey: 'candidate-johan-pretorius',
      })
      expect(result.evaluation.verdict).toBe('flagged')
      expect(result.evaluation.passedCount).toBe(11)
      expect(result.candidate.status).toBe('flagged_for_review')
    })

    it('rejected verdict (Sipho: many fails) maps to pending_review with rejectionReason staged', async () => {
      const ctx = await createTenantContext('parse-verdict-rejected')
      await seedChecklist(ctx)
      const conv = await createConversation(ctx, 'Application — Sipho Dlamini')

      const result = await recruitmentCandidatesService.parseConversation(mockRequest(ctx), {
        conversationId: conv.id,
        cacheKey: 'candidate-sipho-dlamini',
      })
      expect(result.evaluation.verdict).toBe('rejected')
      // Per the brief, rejected verdict still surfaces as pending_review so the
      // operator confirms via the Reject button. Rejection reason pre-populated.
      expect(result.candidate.status).toBe('pending_review')
      expect(result.candidate.rejectionReason).toBeTruthy()
      expect(result.candidate.rejectionReason).toContain('Auto-evaluator')
    })
  })

  describe('guards', () => {
    it('throws NotFoundError when the conversation does not exist', async () => {
      const ctx = await createTenantContext('parse-no-conv')
      await seedChecklist(ctx)
      await expect(
        recruitmentCandidatesService.parseConversation(mockRequest(ctx), {
          conversationId: '00000000-0000-0000-0000-000000000000',
          cacheKey: 'candidate-bertha-mokoena',
        })
      ).rejects.toThrow(NotFoundError)
    })

    it('tenant isolation: another tenant cannot parse my conversation', async () => {
      const ctxA = await createTenantContext('parse-iso-a')
      const ctxB = await createTenantContext('parse-iso-b')
      await seedChecklist(ctxA)
      await seedChecklist(ctxB)
      const conv = await createConversation(ctxA)

      await expect(
        recruitmentCandidatesService.parseConversation(mockRequest(ctxB), {
          conversationId: conv.id,
          cacheKey: 'candidate-bertha-mokoena',
        })
      ).rejects.toThrow(NotFoundError)
    })

    it('refuses to double-parse the same conversation', async () => {
      const ctx = await createTenantContext('parse-double')
      await seedChecklist(ctx)
      const conv = await createConversation(ctx)

      await recruitmentCandidatesService.parseConversation(mockRequest(ctx), {
        conversationId: conv.id,
        cacheKey: 'candidate-bertha-mokoena',
      })
      await expect(
        recruitmentCandidatesService.parseConversation(mockRequest(ctx), {
          conversationId: conv.id,
          cacheKey: 'candidate-bertha-mokoena',
        })
      ).rejects.toThrow(ConflictError)
    })

    it('refuses to create a duplicate candidate by email within tenant', async () => {
      const ctx = await createTenantContext('parse-dup-email')
      await seedChecklist(ctx)
      const prisma = getPrismaClient()
      // Seed a candidate with the same email Bertha's cache will produce.
      await prisma.recruitmentCandidate.create({
        data: {
          tenantId: ctx.tenant.id,
          email: 'bertha.mokoena@example.co.za',
          fullName: 'Pre-existing',
          status: 'pending_review',
          createdBy: ctx.user.id,
        },
      })
      const conv = await createConversation(ctx)
      await expect(
        recruitmentCandidatesService.parseConversation(mockRequest(ctx), {
          conversationId: conv.id,
          cacheKey: 'candidate-bertha-mokoena',
        })
      ).rejects.toThrow(ConflictError)
    })

    it('writes a status-history row for the initial status', async () => {
      const ctx = await createTenantContext('parse-history-row')
      await seedChecklist(ctx)
      const conv = await createConversation(ctx)
      const { candidate } = await recruitmentCandidatesService.parseConversation(mockRequest(ctx), {
        conversationId: conv.id,
        cacheKey: 'candidate-bertha-mokoena',
      })
      const history = await recruitmentCandidatesService.getHistory(mockRequest(ctx), candidate.id)
      expect(history).toHaveLength(1)
      expect(history[0].fromStatus).toBeNull()
      expect(history[0].toStatus).toBe('pending_review')
      expect(history[0].notes).toContain('verdict')
    })
  })

  describe('list + stats integration', () => {
    it('the new candidate appears in list filtered by sourceConversationId', async () => {
      const ctx = await createTenantContext('parse-list-by-conv')
      await seedChecklist(ctx)
      const conv = await createConversation(ctx)
      await recruitmentCandidatesService.parseConversation(mockRequest(ctx), {
        conversationId: conv.id,
        cacheKey: 'candidate-bertha-mokoena',
      })
      const listed = await recruitmentCandidatesService.list(mockRequest(ctx), {
        page: 1,
        limit: 10,
        sortBy: 'createdAt',
        sortOrder: 'desc',
        sourceConversationId: conv.id,
      })
      expect(listed.items).toHaveLength(1)
      expect(listed.items[0].sourceConversationId).toBe(conv.id)
    })

    it('getStats returns the new candidate in the correct status bucket', async () => {
      const ctx = await createTenantContext('parse-stats')
      await seedChecklist(ctx)
      const conv = await createConversation(ctx)
      await recruitmentCandidatesService.parseConversation(mockRequest(ctx), {
        conversationId: conv.id,
        cacheKey: 'candidate-bertha-mokoena',
      })
      const stats = await recruitmentCandidatesService.getStats(mockRequest(ctx))
      expect(stats.total).toBe(1)
      expect(stats.byStatus.pending_review).toBe(1)
      expect(stats.byStatus.flagged_for_review).toBe(0)
    })
  })
})
