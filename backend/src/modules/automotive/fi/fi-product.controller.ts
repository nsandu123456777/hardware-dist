import type { FastifyRequest, FastifyReply } from 'fastify'
import type { FIProductService } from './fi-product.service.js'
import { success, created, noContent, paginated, badRequest } from '../../../utils/response.js'
import {
  createFIProductSchema,
  updateFIProductSchema,
  listFIProductQuerySchema,
  createBranchOverrideSchema,
  updateBranchOverrideSchema,
} from './fi-product.schema.js'

export class FIProductController {
  constructor(private service: FIProductService) {}

  async list(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = listFIProductQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid query parameters', parseResult.error.format())
    }

    const result = await this.service.list(request, parseResult.data)
    return paginated(reply, result.items, result.pagination)
  }

  async getById(
    request: FastifyRequest<{ Params: { id: string }; Querystring: { branchId?: string } }>,
    reply: FastifyReply
  ) {
    const product = await this.service.getById(request, request.params.id, request.query.branchId)
    return success(reply, { product })
  }

  async create(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = createFIProductSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const product = await this.service.create(request, parseResult.data)
    return created(reply, { product })
  }

  async update(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = updateFIProductSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const product = await this.service.update(request, request.params.id, parseResult.data)
    return success(reply, { product })
  }

  async delete(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    await this.service.delete(request, request.params.id)
    return noContent(reply)
  }

  // ============================================================================
  // Branch Overrides
  // ============================================================================

  async getBranchOverrides(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const overrides = await this.service.getBranchOverrides(request, request.params.id)
    return success(reply, { overrides })
  }

  async createBranchOverride(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = createBranchOverrideSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const override = await this.service.createBranchOverride(request, request.params.id, parseResult.data)
    return created(reply, { override })
  }

  async updateBranchOverride(
    request: FastifyRequest<{ Params: { id: string; overrideId: string } }>,
    reply: FastifyReply
  ) {
    const parseResult = updateBranchOverrideSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const override = await this.service.updateBranchOverride(
      request,
      request.params.id,
      request.params.overrideId,
      parseResult.data
    )
    return success(reply, { override })
  }

  async deleteBranchOverride(
    request: FastifyRequest<{ Params: { id: string; overrideId: string } }>,
    reply: FastifyReply
  ) {
    await this.service.deleteBranchOverride(request, request.params.id, request.params.overrideId)
    return noContent(reply)
  }

  // ============================================================================
  // Lookup Methods
  // ============================================================================

  async getForSale(request: FastifyRequest<{ Querystring: { branchId: string } }>, reply: FastifyReply) {
    if (!request.query.branchId) {
      return badRequest(reply, 'branchId is required')
    }
    const products = await this.service.getForSale(request, request.query.branchId)
    return success(reply, { products })
  }
}
