import type { FastifyRequest, FastifyReply } from 'fastify'
import { firearmService } from './firearm.service.js'
import { createFirearmSchema, updateFirearmSchema, listFirearmsQuerySchema, createServiceEventSchema } from './firearm.schema.js'
import { success, created, badRequest, paginated } from '../../utils/response.js'

class FirearmController {
  async list(request: FastifyRequest, reply: FastifyReply) {
    const parsed = listFirearmsQuerySchema.safeParse(request.query)
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const result = await firearmService.list(request, parsed.data)
    return paginated(reply, result.items, result.pagination)
  }

  async getById(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const firearm = await firearmService.getById(request, request.params.id)
    return success(reply, { firearm })
  }

  async create(request: FastifyRequest, reply: FastifyReply) {
    const parsed = createFirearmSchema.safeParse(request.body)
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const firearm = await firearmService.create(request, parsed.data)
    return created(reply, { firearm })
  }

  async update(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parsed = updateFirearmSchema.safeParse(request.body)
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const firearm = await firearmService.update(request, request.params.id, parsed.data)
    return success(reply, { firearm })
  }

  async addServiceEvent(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parsed = createServiceEventSchema.safeParse(request.body)
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const event = await firearmService.addServiceEvent(request, request.params.id, parsed.data)
    return created(reply, { event })
  }

  async allocations(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const allocations = await firearmService.getAllocations(request, request.params.id)
    return success(reply, { allocations })
  }
}

export const firearmController = new FirearmController()
