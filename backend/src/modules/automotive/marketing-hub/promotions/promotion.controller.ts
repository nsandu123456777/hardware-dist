/**
 * Promotion Controller
 * HTTP handlers for promotional offer endpoints
 */

import type { FastifyRequest, FastifyReply } from 'fastify'
import '../../../../types/index.js' // Import for module augmentation
import { promotionService } from './promotion.service.js'
import {
  createPromotionSchema,
  updatePromotionSchema,
  submitForApprovalSchema,
  reviewPromotionSchema,
  createFromInsightSchema,
  listPromotionsQuerySchema,
} from './promotion.schema.js'
import { success, paginated, error } from '../../../../utils/response.js'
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
 * Convert service pagination format to standard PaginationMeta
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

export const promotionController = {
  /**
   * List promotions
   * GET /marketing-hub/promotions
   */
  async list(request: FastifyRequest<{ Querystring: unknown }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const query = listPromotionsQuerySchema.parse(request.query)
      const result = await promotionService.list(ctx, query)

      return paginated(reply, result.items, toPaginationMeta(result.pagination))
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Get promotion by ID
   * GET /marketing-hub/promotions/:id
   */
  async getById(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const promotion = await promotionService.getById(ctx, request.params.id)

      return success(reply, promotion)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Create promotion
   * POST /marketing-hub/promotions
   */
  async create(request: FastifyRequest<{ Body: unknown }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const input = createPromotionSchema.parse(request.body)
      const promotion = await promotionService.create(ctx, input)

      return success(reply, promotion, 201)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Update promotion
   * PATCH /marketing-hub/promotions/:id
   */
  async update(request: FastifyRequest<{ Params: { id: string }; Body: unknown }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const input = updatePromotionSchema.parse(request.body)
      const promotion = await promotionService.update(ctx, request.params.id, input)

      return success(reply, promotion)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Delete promotion
   * DELETE /marketing-hub/promotions/:id
   */
  async delete(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      await promotionService.delete(ctx, request.params.id)

      return success(reply, { message: 'Promotion deleted successfully' })
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Submit promotion for approval
   * POST /marketing-hub/promotions/:id/submit-for-approval
   */
  async submitForApproval(request: FastifyRequest<{ Params: { id: string }; Body: unknown }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const input = submitForApprovalSchema.parse(request.body)
      const promotion = await promotionService.submitForApproval(ctx, request.params.id, input)

      return success(reply, promotion)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Approve promotion
   * POST /marketing-hub/promotions/:id/approve
   */
  async approve(request: FastifyRequest<{ Params: { id: string }; Body: unknown }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const input = reviewPromotionSchema.parse(request.body)
      const promotion = await promotionService.review(ctx, request.params.id, input)

      return success(reply, promotion)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Reject promotion
   * POST /marketing-hub/promotions/:id/reject
   */
  async reject(request: FastifyRequest<{ Params: { id: string }; Body: unknown }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const body = request.body as { reviewNotes?: string }
      const promotion = await promotionService.review(ctx, request.params.id, {
        approved: false,
        reviewNotes: body.reviewNotes,
      })

      return success(reply, promotion)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Activate promotion
   * POST /marketing-hub/promotions/:id/activate
   */
  async activate(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const promotion = await promotionService.activate(ctx, request.params.id)

      return success(reply, promotion)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Pause promotion
   * POST /marketing-hub/promotions/:id/pause
   */
  async pause(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const promotion = await promotionService.pause(ctx, request.params.id)

      return success(reply, promotion)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Resume promotion
   * POST /marketing-hub/promotions/:id/resume
   */
  async resume(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const promotion = await promotionService.resume(ctx, request.params.id)

      return success(reply, promotion)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Create promotion from insight
   * POST /marketing-hub/promotions/from-insight
   */
  async createFromInsight(request: FastifyRequest<{ Body: unknown }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const input = createFromInsightSchema.parse(request.body)
      const promotion = await promotionService.createFromInsight(ctx, input)

      return success(reply, promotion, 201)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },
}

// Also export named functions for compatibility
export const listPromotions = promotionController.list
export const getPromotion = promotionController.getById
export const createPromotion = promotionController.create
export const updatePromotion = promotionController.update
export const deletePromotion = promotionController.delete
export const submitForApproval = promotionController.submitForApproval
export const approvePromotion = promotionController.approve
export const rejectPromotion = promotionController.reject
export const activatePromotion = promotionController.activate
export const pausePromotion = promotionController.pause
export const resumePromotion = promotionController.resume
export const createFromInsight = promotionController.createFromInsight
