/**
 * Creative Controller
 * HTTP handlers for creative endpoints
 */

import type { FastifyRequest, FastifyReply } from 'fastify'
import '../../../../types/index.js' // Import for module augmentation
import { creativeService } from './creative.service.js'
import {
  createCreativeSchema,
  updateCreativeSchema,
  generateCreativeSchema,
  checkComplianceSchema,
  reviewCreativeSchema,
  generateVariantsSchema,
  listCreativesQuerySchema,
} from './creative.schema.js'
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

export const creativeController = {
  /**
   * List creatives
   * GET /marketing-hub/creatives
   */
  async list(request: FastifyRequest<{ Querystring: unknown }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const query = listCreativesQuerySchema.parse(request.query)
      const result = await creativeService.list(ctx, query)

      return paginated(reply, result.items, toPaginationMeta(result.pagination))
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Get creative by ID
   * GET /marketing-hub/creatives/:id
   */
  async getById(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const creative = await creativeService.getById(ctx, request.params.id)

      return success(reply, creative)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Create creative manually
   * POST /marketing-hub/creatives
   */
  async create(request: FastifyRequest<{ Body: unknown }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const input = createCreativeSchema.parse(request.body)
      const creative = await creativeService.create(ctx, input)

      return success(reply, creative, 201)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Generate creative with AI
   * POST /marketing-hub/creatives/generate
   */
  async generate(request: FastifyRequest<{ Body: unknown }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const input = generateCreativeSchema.parse(request.body)
      const creatives = await creativeService.generate(ctx, input)

      return success(reply, creatives, 201)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Update creative
   * PATCH /marketing-hub/creatives/:id
   */
  async update(request: FastifyRequest<{ Params: { id: string }; Body: unknown }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const input = updateCreativeSchema.parse(request.body)
      const creative = await creativeService.update(ctx, request.params.id, input)

      return success(reply, creative)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Delete creative
   * DELETE /marketing-hub/creatives/:id
   */
  async delete(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      await creativeService.delete(ctx, request.params.id)

      return success(reply, { message: 'Creative deleted successfully' })
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Check brand compliance
   * POST /marketing-hub/creatives/:id/check-compliance
   */
  async checkCompliance(request: FastifyRequest<{ Params: { id: string }; Body: unknown }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const input = checkComplianceSchema.parse(request.body)
      const result = await creativeService.checkCompliance(ctx, request.params.id, input)

      return success(reply, result)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Approve creative
   * POST /marketing-hub/creatives/:id/approve
   */
  async approve(request: FastifyRequest<{ Params: { id: string }; Body: unknown }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const input = reviewCreativeSchema.parse(request.body)
      const creative = await creativeService.review(ctx, request.params.id, input)

      return success(reply, creative)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Reject creative
   * POST /marketing-hub/creatives/:id/reject
   */
  async reject(request: FastifyRequest<{ Params: { id: string }; Body: unknown }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const body = request.body as { reviewNotes?: string }
      const creative = await creativeService.review(ctx, request.params.id, {
        approved: false,
        reviewNotes: body.reviewNotes,
      })

      return success(reply, creative)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Generate A/B variants
   * POST /marketing-hub/creatives/:id/generate-variants
   */
  async generateVariants(request: FastifyRequest<{ Params: { id: string }; Body: unknown }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const input = generateVariantsSchema.parse(request.body)
      const variants = await creativeService.generateVariants(ctx, request.params.id, input)

      return success(reply, variants, 201)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Preview creative (returns rendered version)
   * GET /marketing-hub/creatives/:id/preview
   */
  async preview(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const creative = await creativeService.getById(ctx, request.params.id)

      // Return content directly for preview
      const content = creative.content as { html?: string }

      // If it's email with HTML, return HTML for preview
      if (creative.channel === 'email' && content.html) {
        reply.type('text/html')
        return reply.send(content.html)
      }

      // Otherwise return JSON content
      return success(reply, content)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },
}

// Also export named functions for compatibility
export const listCreatives = creativeController.list
export const getCreative = creativeController.getById
export const createCreative = creativeController.create
export const generateCreative = creativeController.generate
export const updateCreative = creativeController.update
export const deleteCreative = creativeController.delete
export const checkCompliance = creativeController.checkCompliance
export const approveCreative = creativeController.approve
export const rejectCreative = creativeController.reject
export const generateVariants = creativeController.generateVariants
export const previewCreative = creativeController.preview
