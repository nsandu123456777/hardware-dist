import type { FastifyRequest, FastifyReply } from 'fastify'
import type { DealFIProductService } from './deal-fi-product.service.js'
import { success, created, noContent, paginated, badRequest } from '../../../utils/response.js'
import {
  addFIProductToDealSchema,
  updateDealFIProductSchema,
  markAsSoldSchema,
  markAsFundedSchema,
  markAsActiveSchema,
  cancelFIProductSchema,
  chargebackFIProductSchema,
  updateCommissionStatusSchema,
  listDealFIProductsQuerySchema,
} from './deal-fi-product.schema.js'

export class DealFIProductController {
  constructor(private service: DealFIProductService) {}

  // ============================================================================
  // Core CRUD
  // ============================================================================

  async list(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = listDealFIProductsQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid query parameters', parseResult.error.format())
    }

    const result = await this.service.list(request, parseResult.data)
    return paginated(reply, result.items, result.pagination)
  }

  async getByDeal(request: FastifyRequest<{ Params: { dealId: string } }>, reply: FastifyReply) {
    const result = await this.service.getByDeal(request, request.params.dealId)
    return success(reply, result)
  }

  async getById(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const item = await this.service.getById(request, request.params.id)
    return success(reply, { product: item })
  }

  async addToDeal(request: FastifyRequest<{ Params: { dealId: string } }>, reply: FastifyReply) {
    const parseResult = addFIProductToDealSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const item = await this.service.addToDeal(request, request.params.dealId, parseResult.data)
    return created(reply, { product: item })
  }

  async update(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = updateDealFIProductSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const item = await this.service.update(request, request.params.id, parseResult.data)
    return success(reply, { product: item })
  }

  async remove(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    await this.service.remove(request, request.params.id)
    return noContent(reply)
  }

  // ============================================================================
  // Status Transitions
  // ============================================================================

  async markAsSold(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = markAsSoldSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const item = await this.service.markAsSold(request, request.params.id, parseResult.data)
    return success(reply, { product: item })
  }

  async markAsFunded(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = markAsFundedSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const item = await this.service.markAsFunded(request, request.params.id, parseResult.data)
    return success(reply, { product: item })
  }

  async markAsActive(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = markAsActiveSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const item = await this.service.markAsActive(request, request.params.id, parseResult.data)
    return success(reply, { product: item })
  }

  async cancel(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = cancelFIProductSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const item = await this.service.cancel(request, request.params.id, parseResult.data)
    return success(reply, { product: item })
  }

  async chargeback(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = chargebackFIProductSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const item = await this.service.chargeback(request, request.params.id, parseResult.data)
    return success(reply, { product: item })
  }

  // ============================================================================
  // Commission Management
  // ============================================================================

  async updateCommissionStatus(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = updateCommissionStatusSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const item = await this.service.updateCommissionStatus(request, request.params.id, parseResult.data)
    return success(reply, { product: item })
  }
}
