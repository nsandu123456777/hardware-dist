import type { FastifyRequest, FastifyReply } from 'fastify'
import type { BranchService } from './branch.service.js'
import { createBranchSchema, updateBranchSchema, listBranchQuerySchema } from './branch.schema.js'
import { success, created, badRequest, paginated } from '../../../utils/response.js'

export class BranchController {
  constructor(private branchService: BranchService) {}

  async list(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = listBranchQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await this.branchService.list(request, parseResult.data)
    return paginated(reply, result.items, result.pagination)
  }

  async getById(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const branch = await this.branchService.getById(request, id)
    return success(reply, { branch })
  }

  async create(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = createBranchSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const branch = await this.branchService.create(request, parseResult.data)
    return created(reply, { branch })
  }

  async update(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const parseResult = updateBranchSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const branch = await this.branchService.update(request, id, parseResult.data)
    return success(reply, { branch })
  }

  async delete(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    await this.branchService.delete(request, id)
    return success(reply, { deleted: true })
  }
}
