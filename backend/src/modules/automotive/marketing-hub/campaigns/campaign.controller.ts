/**
 * Campaign Controller
 * API controller for campaign management
 */

import type { FastifyReply, FastifyRequest } from 'fastify'
import '../../../../types/index.js' // Import for module augmentation
import { campaignService } from './campaign.service.js'
import { sesWebhookHandler } from './webhooks/ses-webhook.handler.js'
import {
  listCampaignsQuerySchema,
  createCampaignInputSchema,
  updateCampaignInputSchema,
  buildAudienceInputSchema,
  scheduleCampaignInputSchema,
  launchCampaignInputSchema,
  configureABTestInputSchema,
  selectWinnerInputSchema,
  listRecipientsQuerySchema,
  sesWebhookEventSchema,
} from './campaign.schema.js'
import { success, error, paginated } from '../../../../utils/response.js'
import { AppError } from '../../../../utils/errors.js'
import type { TenantContext } from '../services/base.service.js'
import type { PaginationMeta } from '../../../../utils/pagination.js'

/**
 * Build tenant context from Fastify request
 */
function buildTenantContext(request: FastifyRequest): TenantContext {
  return {
    tenantId: request.tenant!.id,
    branchId: request.tenantUser?.branchIds[0],
    userId: request.userId,
    isCorporate: request.tenantUser?.effectiveCorporate,
  }
}

/**
 * Convert campaign service pagination format to standard PaginationMeta
 */
function toPaginationMeta(pagination: { total: number; page: number; limit: number; pages: number }): PaginationMeta {
  return {
    total: pagination.total,
    page: pagination.page,
    limit: pagination.limit,
    totalPages: pagination.pages,
    hasNextPage: pagination.page < pagination.pages,
    hasPrevPage: pagination.page > 1,
  }
}

export const campaignController = {
  /**
   * List campaigns
   */
  async list(
    request: FastifyRequest<{
      Querystring: any
    }>,
    reply: FastifyReply
  ) {
    try {
      const ctx = buildTenantContext(request)
      const query = listCampaignsQuerySchema.parse(request.query)
      const result = await campaignService.list(ctx, query)

      return paginated(reply, result.items, toPaginationMeta(result.pagination))
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Get campaign by ID
   */
  async getById(
    request: FastifyRequest<{
      Params: { id: string }
    }>,
    reply: FastifyReply
  ) {
    try {
      const ctx = buildTenantContext(request)
      const campaign = await campaignService.getById(ctx, request.params.id)

      return success(reply, campaign)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Create campaign
   */
  async create(
    request: FastifyRequest<{
      Body: any
    }>,
    reply: FastifyReply
  ) {
    try {
      const ctx = buildTenantContext(request)
      const input = createCampaignInputSchema.parse(request.body)
      const campaign = await campaignService.create(ctx, input)

      return success(reply, campaign, 201)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Update campaign
   */
  async update(
    request: FastifyRequest<{
      Params: { id: string }
      Body: any
    }>,
    reply: FastifyReply
  ) {
    try {
      const ctx = buildTenantContext(request)
      const input = updateCampaignInputSchema.parse(request.body)
      const campaign = await campaignService.update(ctx, request.params.id, input)

      return success(reply, campaign)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Delete campaign
   */
  async delete(
    request: FastifyRequest<{
      Params: { id: string }
    }>,
    reply: FastifyReply
  ) {
    try {
      const ctx = buildTenantContext(request)
      await campaignService.delete(ctx, request.params.id)

      return success(reply, { message: 'Campaign deleted' })
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Build audience
   */
  async buildAudience(
    request: FastifyRequest<{
      Params: { id: string }
      Body: any
    }>,
    reply: FastifyReply
  ) {
    try {
      const ctx = buildTenantContext(request)
      const input = buildAudienceInputSchema.parse(request.body)
      const result = await campaignService.buildAudience(ctx, request.params.id, input)

      return success(reply, result)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Preview audience
   */
  async previewAudience(
    request: FastifyRequest<{
      Params: { id: string }
    }>,
    reply: FastifyReply
  ) {
    try {
      const ctx = buildTenantContext(request)
      const preview = await campaignService.previewAudience(ctx, request.params.id)

      return success(reply, preview)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Schedule campaign
   */
  async schedule(
    request: FastifyRequest<{
      Params: { id: string }
      Body: any
    }>,
    reply: FastifyReply
  ) {
    try {
      const ctx = buildTenantContext(request)
      const input = scheduleCampaignInputSchema.parse(request.body)
      const campaign = await campaignService.schedule(ctx, request.params.id, input)

      return success(reply, campaign)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Launch campaign
   */
  async launch(
    request: FastifyRequest<{
      Params: { id: string }
      Body: any
    }>,
    reply: FastifyReply
  ) {
    try {
      const ctx = buildTenantContext(request)
      const input = launchCampaignInputSchema.parse(request.body || {})
      const campaign = await campaignService.launch(ctx, request.params.id, input)

      return success(reply, campaign)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Pause campaign
   */
  async pause(
    request: FastifyRequest<{
      Params: { id: string }
    }>,
    reply: FastifyReply
  ) {
    try {
      const ctx = buildTenantContext(request)
      const campaign = await campaignService.pause(ctx, request.params.id)

      return success(reply, campaign)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Resume campaign
   */
  async resume(
    request: FastifyRequest<{
      Params: { id: string }
    }>,
    reply: FastifyReply
  ) {
    try {
      const ctx = buildTenantContext(request)
      const campaign = await campaignService.resume(ctx, request.params.id)

      return success(reply, campaign)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Cancel campaign
   */
  async cancel(
    request: FastifyRequest<{
      Params: { id: string }
    }>,
    reply: FastifyReply
  ) {
    try {
      const ctx = buildTenantContext(request)
      const campaign = await campaignService.cancel(ctx, request.params.id)

      return success(reply, campaign)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Configure A/B test
   */
  async configureABTest(
    request: FastifyRequest<{
      Params: { id: string }
      Body: any
    }>,
    reply: FastifyReply
  ) {
    try {
      const ctx = buildTenantContext(request)
      const input = configureABTestInputSchema.parse(request.body)
      const campaign = await campaignService.configureABTest(ctx, request.params.id, input)

      return success(reply, campaign)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Get A/B test results
   */
  async getABTestResults(
    request: FastifyRequest<{
      Params: { id: string }
    }>,
    reply: FastifyReply
  ) {
    try {
      const ctx = buildTenantContext(request)
      const results = await campaignService.getABTestResults(ctx, request.params.id)

      return success(reply, results)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Auto-select winner
   */
  async autoSelectWinner(
    request: FastifyRequest<{
      Params: { id: string }
    }>,
    reply: FastifyReply
  ) {
    try {
      const ctx = buildTenantContext(request)
      await campaignService.autoSelectWinner(ctx, request.params.id)

      return success(reply, { message: 'Winner auto-selected' })
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Manually select winner
   */
  async selectWinner(
    request: FastifyRequest<{
      Params: { id: string }
      Body: any
    }>,
    reply: FastifyReply
  ) {
    try {
      const ctx = buildTenantContext(request)
      const input = selectWinnerInputSchema.parse(request.body)
      await campaignService.selectWinner(ctx, request.params.id, input)

      return success(reply, { message: 'Winner selected' })
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Get campaign metrics
   */
  async getMetrics(
    request: FastifyRequest<{
      Params: { id: string }
    }>,
    reply: FastifyReply
  ) {
    try {
      const ctx = buildTenantContext(request)
      const metrics = await campaignService.getMetrics(ctx, request.params.id)

      return success(reply, metrics)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * List campaign recipients
   */
  async listRecipients(
    request: FastifyRequest<{
      Params: { id: string }
      Querystring: any
    }>,
    reply: FastifyReply
  ) {
    try {
      const ctx = buildTenantContext(request)
      const query = listRecipientsQuerySchema.parse(request.query)
      const result = await campaignService.listRecipients(ctx, request.params.id, query)

      return paginated(reply, result.items, toPaginationMeta(result.pagination))
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * SES webhook handler
   */
  async sesWebhook(
    request: FastifyRequest<{
      Body: any
    }>,
    reply: FastifyReply
  ) {
    try {
      // Parse SNS message
      const body = request.body as { Message?: string }
      const message = JSON.parse(body.Message || '{}')
      const event = sesWebhookEventSchema.parse(message)

      // Extract tenant ID from tags
      const tags = event.mail.tags || {}
      const tenantId = tags.tenant_id?.[0]

      if (!tenantId) {
        return reply.code(400).send({ error: 'Missing tenant ID in message tags' })
      }

      // Create tenant context
      const ctx: TenantContext = {
        tenantId,
        branchId: tags.branch_id?.[0],
      }

      // Process event
      await sesWebhookHandler.handleEvent(ctx, event)

      // Always return 200 OK to prevent SNS retries
      return reply.code(200).send({ message: 'Event processed' })
    } catch (err) {
      // Log error but still return 200 to prevent retries
      request.log.error({ err }, 'Failed to process SES webhook')
      return reply.code(200).send({ message: 'Event received' })
    }
  },
}
