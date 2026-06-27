/**
 * contact.controller.ts - Contact HTTP Request Handler
 *
 * This controller handles all HTTP requests for the contacts API.
 * It follows the standard controller pattern:
 * 1. Validate request input using Zod schemas
 * 2. Call the appropriate service method
 * 3. Format and return the response
 *
 * The controller is responsible for:
 * - Request validation (schemas)
 * - Extracting params/query/body from requests
 * - Calling service layer methods
 * - Formatting HTTP responses
 *
 * Business logic lives in ContactService, not here.
 * This separation keeps the controller thin and testable.
 *
 * @module contact.controller
 */

import type { FastifyRequest, FastifyReply } from 'fastify'
import { prisma } from '../../config/index.js'
import type { ContactService } from './contact.service.js'
import { contactFinancialService } from './contact-financial.service.js'
import { contactScoringService } from './contact-scoring.service.js'
import {
  createContactSchema,
  updateContactSchema,
  listContactsQuerySchema,
  bulkCreateContactsSchema,
  bulkUpdateContactsSchema,
  bulkDeleteContactsSchema,
  tagsSchema,
  contactConversationsQuerySchema,
  timelineQuerySchema,
  type CreateContactInput,
  type UpdateContactInput,
  type BulkCreateContactsInput,
  type BulkUpdateContactsInput,
  type BulkDeleteContactsInput,
  type TagsInput,
  type ContactConversationsQuery,
  type TimelineQuery,
} from './contact.schema.js'
import { success, created, badRequest, paginated, notFound } from '../../utils/response.js'

/**
 * ContactController - Handles HTTP requests for contacts
 *
 * Each method corresponds to a route handler and follows the pattern:
 * 1. Parse and validate input
 * 2. Call service method
 * 3. Return formatted response
 *
 * All methods are async and return Fastify reply objects.
 */
export class ContactController {
  constructor(private contactService: ContactService) {}

  /**
   * GET /contacts
   * List contacts with pagination, filtering, and sorting
   */
  async listContacts(request: FastifyRequest, reply: FastifyReply) {
    // Validate query params
    const parseResult = listContactsQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await this.contactService.list(request, parseResult.data)
    return paginated(reply, result.contacts, result.pagination)
  }

  /**
   * GET /contacts/:id
   * Get a single contact with full details
   */
  async getContact(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const result = await this.contactService.getById(request, id)
    return success(reply, result)
  }

  /**
   * POST /contacts
   * Create a new contact
   */
  async createContact(request: FastifyRequest, reply: FastifyReply) {
    // Validate input
    const parseResult = createContactSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const contact = await this.contactService.create(request, parseResult.data)
    return created(reply, { contact })
  }

  /**
   * PATCH /contacts/:id
   * Update a contact
   */
  async updateContact(request: FastifyRequest, reply: FastifyReply) {
    // Validate input
    const parseResult = updateContactSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const { id } = request.params as { id: string }
    const contact = await this.contactService.update(request, id, parseResult.data)
    return success(reply, { contact })
  }

  /**
   * DELETE /contacts/:id
   * Soft delete a contact
   */
  async deleteContact(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    await this.contactService.delete(request, id)
    return success(reply, { message: 'Contact deleted' })
  }

  /**
   * POST /contacts/bulk
   * Bulk create contacts
   */
  async bulkCreateContacts(request: FastifyRequest, reply: FastifyReply) {
    // Validate input
    const parseResult = bulkCreateContactsSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await this.contactService.bulkCreate(request, parseResult.data.contacts)
    return created(reply, result)
  }

  /**
   * PATCH /contacts/bulk
   * Bulk update contacts
   */
  async bulkUpdateContacts(request: FastifyRequest, reply: FastifyReply) {
    // Validate input
    const parseResult = bulkUpdateContactsSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await this.contactService.bulkUpdate(request, parseResult.data.ids, parseResult.data.updates)
    return success(reply, result)
  }

  /**
   * DELETE /contacts/bulk
   * Bulk soft delete contacts
   */
  async bulkDeleteContacts(request: FastifyRequest, reply: FastifyReply) {
    // Validate input
    const parseResult = bulkDeleteContactsSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await this.contactService.bulkDelete(request, parseResult.data.ids)
    return success(reply, result)
  }

  /**
   * POST /contacts/:id/tags
   * Add tags to a contact
   */
  async addTags(request: FastifyRequest, reply: FastifyReply) {
    // Validate input
    const parseResult = tagsSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const { id } = request.params as { id: string }
    const contact = await this.contactService.addTags(request, id, parseResult.data.tags)
    return success(reply, { contact })
  }

  /**
   * DELETE /contacts/:id/tags
   * Remove tags from a contact
   */
  async removeTags(request: FastifyRequest, reply: FastifyReply) {
    // Validate input
    const parseResult = tagsSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const { id } = request.params as { id: string }
    const contact = await this.contactService.removeTags(request, id, parseResult.data.tags)
    return success(reply, { contact })
  }

  /**
   * GET /contacts/:id/conversations
   * Get all conversations for a contact across all channels
   */
  async getContactConversations(request: FastifyRequest, reply: FastifyReply) {
    // Validate query params
    const parseResult = contactConversationsQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const { id } = request.params as { id: string }
    const result = await this.contactService.getContactConversations(request, id, parseResult.data)
    return success(reply, result)
  }

  /**
   * GET /contacts/:id/timeline
   * Get timeline of all activities for a contact
   */
  async getContactTimeline(request: FastifyRequest, reply: FastifyReply) {
    // Validate query params
    const parseResult = timelineQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const { id } = request.params as { id: string }
    const result = await this.contactService.getContactTimeline(request, id, parseResult.data)
    return success(reply, result)
  }

  /**
   * GET /contacts/:id/financials/debug
   * Debug endpoint: Compare cached vs computed financial metrics
   * Admin only - useful for identifying drift
   */
  async getFinancialsDebug(request: FastifyRequest, reply: FastifyReply) {
    const tenantId = request.tenant!.id
    const { id } = request.params as { id: string }

    // Get cached values from Contact
    const contact = await prisma.contact.findUnique({
      where: { id, tenantId },
      select: {
        totalRevenue: true,
        outstandingBalance: true,
        quoteValuePending: true,
        paidBookingsTotal: true,
        dealPipelineValue: true,
        activeSequencesCount: true,
        financialMetricsUpdatedAt: true,
      },
    })

    if (!contact) {
      return notFound(reply, 'Contact not found')
    }

    // Compute fresh values
    const computed = await contactFinancialService.computeFinancials(id, tenantId)

    // Compare and flag drift
    const cached = {
      totalRevenue: contact.totalRevenue?.toNumber() ?? null,
      outstandingBalance: contact.outstandingBalance?.toNumber() ?? null,
      quoteValuePending: contact.quoteValuePending?.toNumber() ?? null,
      paidBookingsTotal: contact.paidBookingsTotal?.toNumber() ?? null,
      dealPipelineValue: contact.dealPipelineValue?.toNumber() ?? null,
      activeSequencesCount: contact.activeSequencesCount,
      updatedAt: contact.financialMetricsUpdatedAt,
    }

    const drift = {
      totalRevenue: cached.totalRevenue !== computed.totalRevenue,
      outstandingBalance: cached.outstandingBalance !== computed.outstandingBalance,
      quoteValuePending: cached.quoteValuePending !== computed.quoteValuePending,
      paidBookingsTotal: cached.paidBookingsTotal !== computed.paidBookingsTotal,
      dealPipelineValue: cached.dealPipelineValue !== computed.dealPipelineValue,
      activeSequencesCount: cached.activeSequencesCount !== computed.activeSequencesCount,
    }

    return success(reply, {
      cached,
      computed,
      drift,
      hasDrift: Object.values(drift).some(Boolean),
    })
  }

  /**
   * GET /contacts/:id/customer-context
   * Get customer context for automotive: vehicle, F&I products, claims, trade-ins
   */
  async getCustomerContext(request: FastifyRequest, reply: FastifyReply) {
    const tenantId = request.tenant!.id
    const { id } = request.params as { id: string }

    const result = await this.contactService.getCustomerContext(id, tenantId)
    return success(reply, result)
  }

  /**
   * POST /contacts/:id/financials/refresh
   * Force recalculation of financial metrics for a contact
   */
  async refreshFinancials(request: FastifyRequest, reply: FastifyReply) {
    const tenantId = request.tenant!.id
    const { id } = request.params as { id: string }

    // Verify contact exists
    const contactExists = await prisma.contact.findUnique({
      where: { id, tenantId },
      select: { id: true },
    })

    if (!contactExists) {
      return notFound(reply, 'Contact not found')
    }

    // Update metrics
    await contactFinancialService.updateCachedMetrics(id, tenantId)

    // Return refreshed values
    const contact = await prisma.contact.findUnique({
      where: { id },
      select: {
        totalRevenue: true,
        outstandingBalance: true,
        quoteValuePending: true,
        paidBookingsTotal: true,
        dealPipelineValue: true,
        activeSequencesCount: true,
        financialMetricsUpdatedAt: true,
      },
    })

    return success(reply, {
      message: 'Financial metrics refreshed',
      totalRevenue: contact?.totalRevenue?.toNumber() ?? null,
      outstandingBalance: contact?.outstandingBalance?.toNumber() ?? null,
      quoteValuePending: contact?.quoteValuePending?.toNumber() ?? null,
      paidBookingsTotal: contact?.paidBookingsTotal?.toNumber() ?? null,
      dealPipelineValue: contact?.dealPipelineValue?.toNumber() ?? null,
      activeSequencesCount: contact?.activeSequencesCount,
      updatedAt: contact?.financialMetricsUpdatedAt,
    })
  }

  // =========================================================================
  // LEAD SCORING ENDPOINTS
  // =========================================================================

  /**
   * GET /contacts/:id/lead-score
   * Get detailed lead score breakdown for a contact
   */
  async getLeadScore(request: FastifyRequest, reply: FastifyReply) {
    const tenantId = request.tenant!.id
    const { id } = request.params as { id: string }

    // Get cached score and breakdown
    const contact = await prisma.contact.findUnique({
      where: { id, tenantId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        leadScore: true,
        leadScoreBreakdown: true,
        leadScoreUpdatedAt: true,
        lifecycleStage: true,
      },
    })

    if (!contact) {
      return notFound(reply, 'Contact not found')
    }

    const classification = contactScoringService.getScoreClassification(contact.leadScore)

    return success(reply, {
      contact: {
        id: contact.id,
        name: `${contact.firstName} ${contact.lastName}`,
        email: contact.email,
        lifecycleStage: contact.lifecycleStage,
      },
      score: contact.leadScore,
      classification,
      breakdown: contact.leadScoreBreakdown,
      updatedAt: contact.leadScoreUpdatedAt,
    })
  }

  /**
   * GET /contacts/:id/lead-score/debug
   * Debug endpoint: Compare cached vs freshly computed lead score
   */
  async getLeadScoreDebug(request: FastifyRequest, reply: FastifyReply) {
    const tenantId = request.tenant!.id
    const { id } = request.params as { id: string }

    // Get cached values
    const contact = await prisma.contact.findUnique({
      where: { id, tenantId },
      select: {
        leadScore: true,
        leadScoreBreakdown: true,
        leadScoreUpdatedAt: true,
      },
    })

    if (!contact) {
      return notFound(reply, 'Contact not found')
    }

    // Compute fresh score
    const computed = await contactScoringService.computeScore(id, tenantId)

    const hasDrift = contact.leadScore !== computed.score

    return success(reply, {
      cached: {
        score: contact.leadScore,
        breakdown: contact.leadScoreBreakdown,
        updatedAt: contact.leadScoreUpdatedAt,
      },
      computed: {
        score: computed.score,
        breakdown: computed.breakdown,
      },
      hasDrift,
      scoreDifference: computed.score - contact.leadScore,
    })
  }

  /**
   * POST /contacts/:id/lead-score/refresh
   * Force recalculation of lead score for a contact
   */
  async refreshLeadScore(request: FastifyRequest, reply: FastifyReply) {
    const tenantId = request.tenant!.id
    const { id } = request.params as { id: string }

    // Verify contact exists
    const contactExists = await prisma.contact.findUnique({
      where: { id, tenantId },
      select: { id: true },
    })

    if (!contactExists) {
      return notFound(reply, 'Contact not found')
    }

    // Recalculate and update
    const result = await contactScoringService.updateCachedScore(id, tenantId)

    if (!result) {
      return badRequest(reply, 'Failed to calculate lead score')
    }

    const classification = contactScoringService.getScoreClassification(result.score)

    return success(reply, {
      message: 'Lead score refreshed',
      score: result.score,
      classification,
      breakdown: result.breakdown,
    })
  }

  /**
   * POST /contacts/lead-score/bulk-refresh
   * Bulk recalculate lead scores for multiple contacts
   */
  async bulkRefreshLeadScores(request: FastifyRequest, reply: FastifyReply) {
    const tenantId = request.tenant!.id
    const body = request.body as { contactIds?: string[]; all?: boolean }

    if (body.all) {
      // Recalculate all contacts (async, returns immediately)
      // This is fire-and-forget for large datasets
      contactScoringService.recalculateAllScores(tenantId).catch((err) => {
        console.error('Bulk lead score recalculation failed:', err)
      })

      const totalContacts = await prisma.contact.count({
        where: { tenantId, deletedAt: null },
      })

      return success(reply, {
        message: 'Lead score recalculation started for all contacts',
        totalContacts,
        status: 'processing',
      })
    }

    if (!body.contactIds || body.contactIds.length === 0) {
      return badRequest(reply, 'Either contactIds or all=true is required')
    }

    if (body.contactIds.length > 100) {
      return badRequest(reply, 'Maximum 100 contacts per request')
    }

    // Verify contacts exist and belong to tenant
    const contacts = await prisma.contact.findMany({
      where: {
        id: { in: body.contactIds },
        tenantId,
        deletedAt: null,
      },
      select: { id: true },
    })

    const validIds = contacts.map((c) => c.id)
    const result = await contactScoringService.bulkUpdateScores(validIds, tenantId)

    return success(reply, {
      message: 'Lead scores refreshed',
      requested: body.contactIds.length,
      updated: result.updated,
      errors: result.errors,
    })
  }
}
