/**
 * QuoteRequest service integration tests.
 *
 * Coverage:
 *   - Happy path: parse → create → approve → Deal + Quote created in transaction
 *   - Approve creates a Contact when the client email is new
 *   - Approve reuses an existing Contact when the email matches
 *   - State machine: parsed → reviewed (silent on edit) → quoted | rejected
 *   - Invalid transitions are rejected
 *   - Tenant isolation across read / update / approve / reject
 *   - Reject is terminal
 *
 * The email parser is mocked — we don't hit the real Claude API in CI.
 * Requires Docker for the test database (Testcontainers Postgres).
 */

import type { FastifyRequest } from 'fastify'
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import { setupTestDatabase, teardownTestDatabase, cleanDatabase, getPrismaClient } from '../../helpers/test-database'
import { createTenantContext, type TenantContext } from '../../helpers/tenant-context'
import { QuoteRequestService } from '../../../src/modules/security-quoting/quote-request.service.js'
import { QuoteService } from '../../../src/modules/quotes/quote.service.js'
import { NotFoundError, BadRequestError } from '../../../src/utils/errors.js'
import * as emailParser from '../../../src/modules/security-quoting/email-parser.service.js'

// Service reads request.tenant.id, request.user.userId, request.tenantUser.role.name
function mockRequest(context: TenantContext): FastifyRequest {
  return {
    tenant: { id: context.tenant.id, slug: context.tenant.slug },
    user: { userId: context.user.id, email: context.user.email },
    tenantUser: { id: context.tenantUser.id, role: { name: context.role.name } },
  } as unknown as FastifyRequest
}

// Set up the Security Operations pipeline. Phase 8.6 — approve() creates the
// Deal at Quoted directly (no Inquiry → Quoted transition), so only the
// Quoted stage is strictly required. Inquiry kept so the seed mirrors the
// real pipeline shape; tests for other flows still expect it.
async function setupPipeline(context: TenantContext) {
  const prisma = getPrismaClient()
  return prisma.pipeline.create({
    data: {
      tenantId: context.tenant.id,
      name: 'Security Operations',
      isDefault: true,
      createdBy: context.user.id,
      stages: {
        create: [
          { name: 'Inquiry', order: 1, probability: 10, color: '#000' },
          { name: 'Quoted', order: 2, probability: 25, color: '#000' },
        ],
      },
    },
    include: { stages: true },
  })
}

const PARSED_GOOD = {
  ok: true as const,
  data: {
    clientName: 'Acme Events Co.',
    clientEmail: 'sarah@acmeevents.co.za',
    clientPhone: '011-555-0123',
    personnelCount: 4,
    roleType: 'armed_guard' as const,
    hours: 8,
    startDate: '2026-06-12T18:00:00.000Z',
    endDate: '2026-06-13T02:00:00.000Z',
    location: 'Sandton Convention Centre',
    notes: null,
    aiConfidence: 0.95,
    aiModel: 'mock-model',
    aiRawResponse: { mocked: true },
  },
}

const PARSED_VAGUE = {
  ok: true as const,
  data: {
    clientName: null,
    clientEmail: null,
    clientPhone: null,
    personnelCount: null,
    roleType: 'close_protection' as const,
    hours: null,
    startDate: null,
    endDate: null,
    location: null,
    notes: 'Vague — operator should follow up.',
    aiConfidence: 0.3,
    aiModel: 'mock-model',
    aiRawResponse: { mocked: true },
  },
}

describe('Security QuoteRequest — service integration', () => {
  beforeAll(async () => {
    await setupTestDatabase()
  })

  afterAll(async () => {
    await teardownTestDatabase()
  })

  beforeEach(async () => {
    await cleanDatabase()
    vi.restoreAllMocks()
  })

  describe('Parse + create', () => {
    it('parses an email and persists a row in status=parsed', async () => {
      const context = await createTenantContext('parse-happy')
      const service = new QuoteRequestService()
      vi.spyOn(emailParser, 'parseQuoteRequestEmail').mockResolvedValue(PARSED_GOOD)

      const qr = await service.parseAndCreate(mockRequest(context), { text: 'mock email body' })
      expect(qr.status).toBe('parsed')
      expect(qr.clientEmail).toBe('sarah@acmeevents.co.za')
      expect(qr.personnelCount).toBe(4)
      expect(qr.roleType).toBe('armed_guard')
      expect(qr.aiConfidence).toBe(0.95)
    })

    it('persists nulls for fields the parser could not extract', async () => {
      const context = await createTenantContext('parse-vague')
      const service = new QuoteRequestService()
      vi.spyOn(emailParser, 'parseQuoteRequestEmail').mockResolvedValue(PARSED_VAGUE)

      const qr = await service.parseAndCreate(mockRequest(context), { text: 'mock email body' })
      expect(qr.clientEmail).toBeNull()
      expect(qr.personnelCount).toBeNull()
      expect(qr.hours).toBeNull()
      expect(qr.roleType).toBe('close_protection')
    })

    it('rejects with BadRequestError when the parser returns an error', async () => {
      const context = await createTenantContext('parse-error')
      const service = new QuoteRequestService()
      vi.spyOn(emailParser, 'parseQuoteRequestEmail').mockResolvedValue({
        ok: false,
        error: { type: 'api_error', message: 'mocked failure' },
      })
      await expect(
        service.parseAndCreate(mockRequest(context), { text: 'x' })
      ).rejects.toBeInstanceOf(BadRequestError)
    })
  })

  describe('Update + silent state advance', () => {
    it('moves parsed → reviewed on the first edit', async () => {
      const context = await createTenantContext('edit-advances')
      const service = new QuoteRequestService()
      vi.spyOn(emailParser, 'parseQuoteRequestEmail').mockResolvedValue(PARSED_GOOD)

      const qr = await service.parseAndCreate(mockRequest(context), { text: 'mock' })
      expect(qr.status).toBe('parsed')
      const updated = await service.update(mockRequest(context), qr.id, { hours: 12 })
      expect(updated.status).toBe('reviewed')
      expect(updated.hours).toBe(12)
    })

    it('refuses to edit a request in terminal status', async () => {
      const context = await createTenantContext('edit-terminal')
      const service = new QuoteRequestService()
      vi.spyOn(emailParser, 'parseQuoteRequestEmail').mockResolvedValue(PARSED_GOOD)
      const qr = await service.parseAndCreate(mockRequest(context), { text: 'mock' })
      await service.reject(mockRequest(context), qr.id, 'not now')
      await expect(
        service.update(mockRequest(context), qr.id, { hours: 12 })
      ).rejects.toBeInstanceOf(BadRequestError)
    })
  })

  describe('Approve — creates Deal + Quote', () => {
    it('creates a new Contact when the email is unseen, plus Deal + Quote', async () => {
      const context = await createTenantContext('approve-newcontact')
      await setupPipeline(context)
      const service = new QuoteRequestService()
      const prisma = getPrismaClient()
      vi.spyOn(emailParser, 'parseQuoteRequestEmail').mockResolvedValue(PARSED_GOOD)

      const qr = await service.parseAndCreate(mockRequest(context), { text: 'mock' })
      const result = await service.approve(mockRequest(context), qr.id)

      expect(result.quoteRequest.status).toBe('quoted')
      expect(result.dealId).toBeDefined()
      expect(result.quoteId).toBeDefined()

      // Deal exists in Security Operations pipeline AT Quoted stage (Phase 8.6:
      // approval now lands the deal at Quoted directly, no Inquiry transition).
      const deal = await prisma.deal.findUniqueOrThrow({
        where: { id: result.dealId },
        include: { pipeline: true, contact: true, stage: true },
      })
      expect(deal.pipeline.name).toBe('Security Operations')
      expect(deal.stage.name).toBe('Quoted')
      expect(deal.contact?.email).toBe(PARSED_GOOD.data.clientEmail)

      // No history row written on creation — DealStageHistory captures
      // transitions, not creation events.
      const history = await prisma.dealStageHistory.findMany({
        where: { dealId: result.dealId },
      })
      expect(history).toHaveLength(0)

      // Quote exists, linked to the deal, with line items
      const quote = await prisma.quote.findUniqueOrThrow({
        where: { id: result.quoteId },
        include: { lineItems: true },
      })
      expect(quote.dealId).toBe(result.dealId)
      expect(quote.lineItems.length).toBeGreaterThan(0)
      expect(quote.currency).toBe('ZAR')
    })

    it('rejects approval when the Quoted stage is missing from the pipeline', async () => {
      const context = await createTenantContext('approve-missing-quoted')
      const prisma = getPrismaClient()
      // Pipeline with ONLY Inquiry — no Quoted stage. Approval must fail fast.
      await prisma.pipeline.create({
        data: {
          tenantId: context.tenant.id,
          name: 'Security Operations',
          isDefault: true,
          createdBy: context.user.id,
          stages: { create: [{ name: 'Inquiry', order: 1, probability: 10, color: '#000' }] },
        },
      })
      const service = new QuoteRequestService()
      vi.spyOn(emailParser, 'parseQuoteRequestEmail').mockResolvedValue(PARSED_GOOD)

      const qr = await service.parseAndCreate(mockRequest(context), { text: 'mock' })
      await expect(service.approve(mockRequest(context), qr.id)).rejects.toThrow(
        /Quoted stage not found in Security Operations/
      )
    })

    it('reuses an existing Contact when the email matches', async () => {
      const context = await createTenantContext('approve-reusecontact')
      await setupPipeline(context)
      const service = new QuoteRequestService()
      const prisma = getPrismaClient()
      vi.spyOn(emailParser, 'parseQuoteRequestEmail').mockResolvedValue(PARSED_GOOD)

      // Pre-existing contact with the same email
      const existing = await prisma.contact.create({
        data: {
          tenantId: context.tenant.id,
          firstName: 'Pre',
          lastName: 'Existing',
          email: PARSED_GOOD.data.clientEmail,
          contactType: 'client',
          ownerId: context.user.id,
          createdBy: context.user.id,
        },
      })

      const qr = await service.parseAndCreate(mockRequest(context), { text: 'mock' })
      const result = await service.approve(mockRequest(context), qr.id)

      const deal = await prisma.deal.findUniqueOrThrow({ where: { id: result.dealId } })
      expect(deal.contactId).toBe(existing.id)

      const contactCount = await prisma.contact.count({
        where: { tenantId: context.tenant.id, email: PARSED_GOOD.data.clientEmail },
      })
      expect(contactCount).toBe(1)
    })

    it('refuses to approve without pricing-critical fields', async () => {
      const context = await createTenantContext('approve-incomplete')
      await setupPipeline(context)
      const service = new QuoteRequestService()
      vi.spyOn(emailParser, 'parseQuoteRequestEmail').mockResolvedValue(PARSED_VAGUE)
      const qr = await service.parseAndCreate(mockRequest(context), { text: 'mock' })
      await expect(service.approve(mockRequest(context), qr.id)).rejects.toBeInstanceOf(BadRequestError)
    })

    it('refuses to approve from a terminal state', async () => {
      const context = await createTenantContext('approve-terminal')
      await setupPipeline(context)
      const service = new QuoteRequestService()
      vi.spyOn(emailParser, 'parseQuoteRequestEmail').mockResolvedValue(PARSED_GOOD)
      const qr = await service.parseAndCreate(mockRequest(context), { text: 'mock' })
      await service.reject(mockRequest(context), qr.id, 'too small')
      await expect(service.approve(mockRequest(context), qr.id)).rejects.toBeInstanceOf(BadRequestError)
    })

    it('rolls back the deal if quote creation fails', async () => {
      const context = await createTenantContext('approve-rollback')
      await setupPipeline(context)
      const prisma = getPrismaClient()
      vi.spyOn(emailParser, 'parseQuoteRequestEmail').mockResolvedValue(PARSED_GOOD)

      // Stub QuoteService.create to throw — exercising the catch-and-roll-back path
      class FailingQuoteService extends QuoteService {
        override async create() {
          throw new Error('mock quote creation failure')
        }
      }
      const service = new QuoteRequestService(new FailingQuoteService())

      const qr = await service.parseAndCreate(mockRequest(context), { text: 'mock' })
      await expect(service.approve(mockRequest(context), qr.id)).rejects.toThrow(/mock quote creation/)

      // No orphan deal — the seed contact remains.
      const dealsAfter = await prisma.deal.count({ where: { tenantId: context.tenant.id } })
      expect(dealsAfter).toBe(0)
    })
  })

  describe('Reject — terminal', () => {
    it('moves any non-terminal status to rejected with the reason recorded', async () => {
      const context = await createTenantContext('reject-happy')
      const service = new QuoteRequestService()
      vi.spyOn(emailParser, 'parseQuoteRequestEmail').mockResolvedValue(PARSED_GOOD)

      const qr = await service.parseAndCreate(mockRequest(context), { text: 'mock' })
      const rejected = await service.reject(mockRequest(context), qr.id, 'Outside our coverage area')
      expect(rejected.status).toBe('rejected')
      expect(rejected.rejectionReason).toBe('Outside our coverage area')
    })

    it('cannot reject again — terminal', async () => {
      const context = await createTenantContext('reject-twice')
      const service = new QuoteRequestService()
      vi.spyOn(emailParser, 'parseQuoteRequestEmail').mockResolvedValue(PARSED_GOOD)

      const qr = await service.parseAndCreate(mockRequest(context), { text: 'mock' })
      await service.reject(mockRequest(context), qr.id, null)
      await expect(service.reject(mockRequest(context), qr.id, null)).rejects.toBeInstanceOf(BadRequestError)
    })
  })

  describe('Tenant isolation', () => {
    it("tenant B cannot read tenant A's quote request", async () => {
      const a = await createTenantContext('iso-read-a')
      const b = await createTenantContext('iso-read-b')
      const service = new QuoteRequestService()
      vi.spyOn(emailParser, 'parseQuoteRequestEmail').mockResolvedValue(PARSED_GOOD)
      const qr = await service.parseAndCreate(mockRequest(a), { text: 'mock' })
      await expect(service.getById(mockRequest(b), qr.id)).rejects.toBeInstanceOf(NotFoundError)
    })

    it("tenant B cannot update tenant A's quote request", async () => {
      const a = await createTenantContext('iso-update-a')
      const b = await createTenantContext('iso-update-b')
      const service = new QuoteRequestService()
      vi.spyOn(emailParser, 'parseQuoteRequestEmail').mockResolvedValue(PARSED_GOOD)
      const qr = await service.parseAndCreate(mockRequest(a), { text: 'mock' })
      await expect(
        service.update(mockRequest(b), qr.id, { hours: 12 })
      ).rejects.toBeInstanceOf(NotFoundError)
    })

    it("tenant B cannot approve tenant A's quote request", async () => {
      const a = await createTenantContext('iso-approve-a')
      const b = await createTenantContext('iso-approve-b')
      await setupPipeline(a)
      await setupPipeline(b)
      const service = new QuoteRequestService()
      vi.spyOn(emailParser, 'parseQuoteRequestEmail').mockResolvedValue(PARSED_GOOD)
      const qr = await service.parseAndCreate(mockRequest(a), { text: 'mock' })
      await expect(service.approve(mockRequest(b), qr.id)).rejects.toBeInstanceOf(NotFoundError)
    })

    it("tenant B cannot reject tenant A's quote request", async () => {
      const a = await createTenantContext('iso-reject-a')
      const b = await createTenantContext('iso-reject-b')
      const service = new QuoteRequestService()
      vi.spyOn(emailParser, 'parseQuoteRequestEmail').mockResolvedValue(PARSED_GOOD)
      const qr = await service.parseAndCreate(mockRequest(a), { text: 'mock' })
      await expect(service.reject(mockRequest(b), qr.id, 'x')).rejects.toBeInstanceOf(NotFoundError)
    })
  })
})
