import type { FastifyRequest, FastifyReply } from 'fastify'
import type { PromotionService } from './promotion.service.js'
import {
  createPromotionSchema,
  updatePromotionSchema,
  listPromotionsQuerySchema,
  validatePromotionCodeSchema,
  applyPromotionSchema,
  type CreatePromotionInput,
  type UpdatePromotionInput,
  type ValidatePromotionCodeInput,
  type ApplyPromotionInput,
} from './promotion.schema.js'
import { success, created, badRequest, paginated } from '../../utils/response.js'

export class PromotionController {
  constructor(private promotionService: PromotionService) {}

  // ==========================================
  // Promotion CRUD Endpoints
  // ==========================================

  /**
   * GET /promotions
   * List promotions with pagination, filtering, and sorting
   */
  async listPromotions(request: FastifyRequest<{ Querystring: Record<string, string> }>, reply: FastifyReply) {
    const parseResult = listPromotionsQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await this.promotionService.list(request, parseResult.data)
    return paginated(reply, result.promotions, result.pagination)
  }

  /**
   * GET /promotions/:id
   * Get a single promotion
   */
  async getPromotion(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const promotion = await this.promotionService.getById(request, request.params.id)
    return success(reply, { promotion })
  }

  /**
   * POST /promotions
   * Create a new promotion
   */
  async createPromotion(request: FastifyRequest<{ Body: CreatePromotionInput }>, reply: FastifyReply) {
    const parseResult = createPromotionSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const promotion = await this.promotionService.create(request, parseResult.data)
    return created(reply, { promotion })
  }

  /**
   * PATCH /promotions/:id
   * Update a promotion
   */
  async updatePromotion(
    request: FastifyRequest<{ Params: { id: string }; Body: UpdatePromotionInput }>,
    reply: FastifyReply
  ) {
    const parseResult = updatePromotionSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const promotion = await this.promotionService.update(request, request.params.id, parseResult.data)
    return success(reply, { promotion })
  }

  /**
   * DELETE /promotions/:id
   * Delete a promotion
   */
  async deletePromotion(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    await this.promotionService.delete(request, request.params.id)
    return success(reply, { message: 'Promotion deleted' })
  }

  // ==========================================
  // Validation and Application Endpoints
  // ==========================================

  /**
   * POST /promotions/validate
   * Validate a promotion code
   */
  async validateCode(request: FastifyRequest<{ Body: ValidatePromotionCodeInput }>, reply: FastifyReply) {
    const parseResult = validatePromotionCodeSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await this.promotionService.validateCode(request, parseResult.data)
    return success(reply, result)
  }

  /**
   * POST /promotions/apply
   * Apply a promotion (record usage)
   */
  async applyPromotion(request: FastifyRequest<{ Body: ApplyPromotionInput }>, reply: FastifyReply) {
    const parseResult = applyPromotionSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const usage = await this.promotionService.applyPromotion(request, parseResult.data)
    return created(reply, { usage })
  }

  /**
   * GET /promotions/:id/usage
   * Get usage history for a promotion
   */
  async getUsageHistory(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const usages = await this.promotionService.getUsageHistory(request, request.params.id)
    return success(reply, { usages })
  }
}
