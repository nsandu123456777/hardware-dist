import type { FastifyRequest, FastifyReply } from 'fastify'
import type { FinanceApplicationService } from './finance-application.service.js'
import { success, created, badRequest, noContent, paginated } from '../../../utils/response.js'
import {
  createFinanceApplicationSchema,
  updateFinanceApplicationSchema,
  updateFinanceApplicationStatusSchema,
  listFinanceApplicationQuerySchema,
} from './finance-application.schema.js'

export class FinanceApplicationController {
  constructor(private financeApplicationService: FinanceApplicationService) {}

  async list(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = listFinanceApplicationQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid query parameters', parseResult.error.format())
    }

    const result = await this.financeApplicationService.list(request, parseResult.data)
    return paginated(reply, result.items, result.pagination)
  }

  async getByDealId(request: FastifyRequest<{ Params: { dealId: string } }>, reply: FastifyReply) {
    const applications = await this.financeApplicationService.getByDealId(request, request.params.dealId)
    return success(reply, { financeApplications: applications })
  }

  async getById(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const application = await this.financeApplicationService.getById(request, request.params.id)
    return success(reply, { financeApplication: application })
  }

  async create(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = createFinanceApplicationSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const application = await this.financeApplicationService.create(request, parseResult.data)
    return created(reply, { financeApplication: application })
  }

  async update(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = updateFinanceApplicationSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const application = await this.financeApplicationService.update(request, request.params.id, parseResult.data)
    return success(reply, { financeApplication: application })
  }

  async updateStatus(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = updateFinanceApplicationStatusSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const application = await this.financeApplicationService.updateStatus(request, request.params.id, parseResult.data)
    return success(reply, { financeApplication: application })
  }

  async delete(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    await this.financeApplicationService.delete(request, request.params.id)
    return noContent(reply)
  }

  async getProviders(_request: FastifyRequest, reply: FastifyReply) {
    const providers = this.financeApplicationService.getProviders()
    return success(reply, { providers })
  }
}
