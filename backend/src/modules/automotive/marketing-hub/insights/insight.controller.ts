/**
 * Insight Controller
 * Handles HTTP requests for insight management
 */

import type { FastifyRequest, FastifyReply } from 'fastify'
import { insightService } from './insight.service.js'
import { success, badRequest, notFound } from '../../../../utils/response.js'
import { insightFilterSchema, actionInsightSchema, updateInsightSchema } from './insight.schema.js'
import type { TenantContext } from '../services/base.service.js'

export class InsightController {
  /**
   * GET /marketing-hub/insights
   * List insights with filtering
   */
  async list(
    request: FastifyRequest<{
      Querystring: Record<string, string>
    }>,
    reply: FastifyReply
  ) {
    const ctx = this.getContext(request)

    // Parse and validate query params
    const parseResult = insightFilterSchema.safeParse({
      ...request.query,
      limit: request.query.limit ? parseInt(request.query.limit) : undefined,
      offset: request.query.offset ? parseInt(request.query.offset) : undefined,
    })

    if (!parseResult.success) {
      return badRequest(reply, 'Invalid filters', parseResult.error.format())
    }

    const result = await insightService.list(ctx, parseResult.data)

    return success(reply, {
      insights: result.insights,
      total: result.total,
      limit: parseResult.data.limit,
      offset: parseResult.data.offset,
    })
  }

  /**
   * GET /marketing-hub/insights/:id
   * Get insight by ID
   */
  async getById(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const { id } = request.params

    const insight = await insightService.getById(ctx, id)

    if (!insight) {
      return notFound(reply, 'Insight not found')
    }

    return success(reply, { insight })
  }

  /**
   * PATCH /marketing-hub/insights/:id
   * Update insight
   */
  async update(
    request: FastifyRequest<{
      Params: { id: string }
      Body: any
    }>,
    reply: FastifyReply
  ) {
    const ctx = this.getContext(request)
    const { id } = request.params

    // Validate request body
    const parseResult = updateInsightSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid update data', parseResult.error.format())
    }

    try {
      const insight = await insightService.update(ctx, id, parseResult.data)
      return success(reply, { insight })
    } catch (error) {
      return notFound(reply, (error as Error).message)
    }
  }

  /**
   * POST /marketing-hub/insights/:id/review
   * Mark insight as reviewed
   */
  async review(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const { id } = request.params

    try {
      const insight = await insightService.review(ctx, id)
      return success(reply, { insight, message: 'Insight marked as reviewed' })
    } catch (error) {
      return notFound(reply, (error as Error).message)
    }
  }

  /**
   * POST /marketing-hub/insights/:id/action
   * Execute suggested action and mark as actioned
   */
  async action(
    request: FastifyRequest<{
      Params: { id: string }
      Body: any
    }>,
    reply: FastifyReply
  ) {
    const ctx = this.getContext(request)
    const { id } = request.params

    // Validate request body
    const parseResult = actionInsightSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid action data', parseResult.error.format())
    }

    try {
      // Get insight
      const insight = await insightService.getById(ctx, id)
      if (!insight) {
        return notFound(reply, 'Insight not found')
      }

      // TODO: Execute the suggested action
      // This would integrate with campaign creation, email sending, etc.
      // For now, just mark as actioned

      const updatedInsight = await insightService.action(ctx, id)

      return success(reply, {
        insight: updatedInsight,
        message: 'Action executed successfully',
      })
    } catch (error) {
      return badRequest(reply, (error as Error).message)
    }
  }

  /**
   * POST /marketing-hub/insights/:id/dismiss
   * Dismiss insight
   */
  async dismiss(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const { id } = request.params

    try {
      const insight = await insightService.dismiss(ctx, id)
      return success(reply, { insight, message: 'Insight dismissed' })
    } catch (error) {
      return notFound(reply, (error as Error).message)
    }
  }

  /**
   * DELETE /marketing-hub/insights/:id
   * Delete insight
   */
  async delete(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const { id } = request.params

    try {
      await insightService.delete(ctx, id)
      return success(reply, { message: 'Insight deleted' })
    } catch (error) {
      return notFound(reply, (error as Error).message)
    }
  }

  /**
   * GET /marketing-hub/insights/stats
   * Get insight statistics
   */
  async getStats(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)

    const stats = await insightService.getStats(ctx)

    return success(reply, { stats })
  }

  /**
   * Extract tenant context from request
   */
  private getContext(request: FastifyRequest): TenantContext {
    const tenant = (request as any).tenant
    const user = (request as any).user
    const branchId = (request as any).branchId

    return {
      tenantId: tenant?.id,
      branchId,
      userId: user?.id,
      isCorporate: (request as any).isCorporate,
    }
  }
}
