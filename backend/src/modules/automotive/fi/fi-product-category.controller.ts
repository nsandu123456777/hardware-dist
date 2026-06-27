import type { FastifyRequest, FastifyReply } from 'fastify'
import type { FIProductCategoryService } from './fi-product-category.service.js'
import { success, created, noContent, paginated, badRequest } from '../../../utils/response.js'
import {
  createFIProductCategorySchema,
  updateFIProductCategorySchema,
  listFIProductCategoryQuerySchema,
} from './fi-product.schema.js'

export class FIProductCategoryController {
  constructor(private service: FIProductCategoryService) {}

  async list(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = listFIProductCategoryQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid query parameters', parseResult.error.format())
    }

    const result = await this.service.list(request, parseResult.data)
    return paginated(reply, result.items, result.pagination)
  }

  async getById(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const category = await this.service.getById(request, request.params.id)
    return success(reply, { category })
  }

  async create(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = createFIProductCategorySchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const category = await this.service.create(request, parseResult.data)
    return created(reply, { category })
  }

  async update(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = updateFIProductCategorySchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const category = await this.service.update(request, request.params.id, parseResult.data)
    return success(reply, { category })
  }

  async delete(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    await this.service.delete(request, request.params.id)
    return noContent(reply)
  }

  async getAll(request: FastifyRequest, reply: FastifyReply) {
    const categories = await this.service.getAll(request)
    return success(reply, { categories })
  }
}
