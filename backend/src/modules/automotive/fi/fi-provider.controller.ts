import type { FastifyRequest, FastifyReply } from 'fastify'
import type { FIProviderService } from './fi-provider.service.js'
import { success, created, noContent, paginated, badRequest } from '../../../utils/response.js'
import { createFIProviderSchema, updateFIProviderSchema, listFIProviderQuerySchema } from './fi-provider.schema.js'

export class FIProviderController {
  constructor(private service: FIProviderService) {}

  async list(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = listFIProviderQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid query parameters', parseResult.error.format())
    }

    const result = await this.service.list(request, parseResult.data)
    return paginated(reply, result.items, result.pagination)
  }

  async getById(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const provider = await this.service.getById(request, request.params.id)
    return success(reply, { provider })
  }

  async create(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = createFIProviderSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const provider = await this.service.create(request, parseResult.data)
    return created(reply, { provider })
  }

  async update(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = updateFIProviderSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const provider = await this.service.update(request, request.params.id, parseResult.data)
    return success(reply, { provider })
  }

  async delete(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    await this.service.delete(request, request.params.id)
    return noContent(reply)
  }

  async getAll(request: FastifyRequest, reply: FastifyReply) {
    const providers = await this.service.getAll(request)
    return success(reply, { providers })
  }
}
