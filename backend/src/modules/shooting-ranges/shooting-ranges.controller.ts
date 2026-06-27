import type { FastifyRequest, FastifyReply } from 'fastify'
import type { ShootingRangesService } from './shooting-ranges.service.js'
import { createRangeSchema, updateRangeSchema, listRangesQuerySchema } from './shooting-ranges.schema.js'
import { badRequest, created, paginated, success } from '../../utils/response.js'

export class ShootingRangesController {
  constructor(private service: ShootingRangesService) {}

  async list(request: FastifyRequest, reply: FastifyReply) {
    const parsed = listRangesQuerySchema.safeParse(request.query)
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const result = await this.service.list(request, parsed.data)
    return paginated(reply, result.items, result.pagination)
  }

  async getById(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const range = await this.service.getById(request, id)
    return success(reply, { range })
  }

  async create(request: FastifyRequest, reply: FastifyReply) {
    const parsed = createRangeSchema.safeParse(request.body)
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const range = await this.service.create(request, parsed.data)
    return created(reply, { range })
  }

  async update(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const parsed = updateRangeSchema.safeParse(request.body)
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const range = await this.service.update(request, id, parsed.data)
    return success(reply, { range })
  }

  async softDelete(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const range = await this.service.softDelete(request, id)
    return success(reply, { range })
  }

  async getThreads(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const result = await this.service.getThreads(request, id)
    return success(reply, result)
  }
}
