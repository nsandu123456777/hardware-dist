import type { FastifyRequest, FastifyReply } from 'fastify'
import type { PartService } from './part.service.js'
import { success, created, badRequest, noContent, paginated } from '../../../utils/response.js'
import {
  createPartSchema,
  updatePartSchema,
  updatePartStatusSchema,
  adjustStockSchema,
  listPartQuerySchema,
} from './part.schema.js'

export class PartController {
  constructor(private partService: PartService) {}

  async list(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = listPartQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid query parameters', parseResult.error.format())
    }

    const result = await this.partService.list(request, parseResult.data)
    return paginated(reply, result.items, result.pagination)
  }

  async getById(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const part = await this.partService.getById(request, request.params.id)
    return success(reply, { part })
  }

  async create(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = createPartSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const part = await this.partService.create(request, parseResult.data)
    return created(reply, { part })
  }

  async update(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = updatePartSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const part = await this.partService.update(request, request.params.id, parseResult.data)
    return success(reply, { part })
  }

  async updateStatus(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = updatePartStatusSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const part = await this.partService.updateStatus(request, request.params.id, parseResult.data)
    return success(reply, { part })
  }

  async adjustStock(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = adjustStockSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const part = await this.partService.adjustStock(request, request.params.id, parseResult.data)
    return success(reply, { part })
  }

  async delete(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    await this.partService.delete(request, request.params.id)
    return noContent(reply)
  }

  async getBrands(request: FastifyRequest, reply: FastifyReply) {
    const brands = await this.partService.getBrands(request)
    return success(reply, { brands })
  }

  async getPartTypes(request: FastifyRequest, reply: FastifyReply) {
    const partTypes = await this.partService.getPartTypes(request)
    return success(reply, { partTypes })
  }

  async getModelsForBrand(request: FastifyRequest<{ Params: { brand: string } }>, reply: FastifyReply) {
    const models = await this.partService.getModelsForBrand(request, request.params.brand)
    return success(reply, { models })
  }

  async getReorderList(request: FastifyRequest<{ Querystring: { branchId?: string } }>, reply: FastifyReply) {
    const parts = await this.partService.getReorderList(request, request.query.branchId)
    return success(reply, { parts })
  }

  async getSummary(request: FastifyRequest<{ Querystring: { branchId?: string } }>, reply: FastifyReply) {
    const summary = await this.partService.getSummary(request, request.query.branchId)
    return success(reply, { summary })
  }
}
