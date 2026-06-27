import type { FastifyRequest, FastifyReply } from 'fastify'
import type { SecurityContractorsService } from './security-contractors.service.js'
import {
  createContractorSchema,
  updateContractorSchema,
  listContractorsQuerySchema,
  contractorAssignmentsQuerySchema,
} from './security-contractors.schema.js'
import { success, created, badRequest, paginated } from '../../utils/response.js'

export class SecurityContractorsController {
  constructor(private service: SecurityContractorsService) {}

  async list(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = listContractorsQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }
    const result = await this.service.list(request, parseResult.data)
    return paginated(reply, result.items, result.pagination)
  }

  async getById(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const contractor = await this.service.getById(request, id)
    return success(reply, { contractor })
  }

  async create(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = createContractorSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }
    const contractor = await this.service.create(request, parseResult.data)
    return created(reply, { contractor })
  }

  async update(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const parseResult = updateContractorSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }
    const contractor = await this.service.update(request, id, parseResult.data)
    return success(reply, { contractor })
  }

  async delete(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    await this.service.delete(request, id)
    return success(reply, { deleted: true })
  }

  async status(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const result = await this.service.getStatus(request, id)
    return success(reply, result)
  }

  async assignments(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const parseResult = contractorAssignmentsQuerySchema.safeParse(request.query)
    if (!parseResult.success) return badRequest(reply, 'Validation failed', parseResult.error.format())
    const result = await this.service.getAssignments(request, id, parseResult.data)
    return success(reply, result)
  }
}
