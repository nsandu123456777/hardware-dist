import type { FastifyRequest, FastifyReply } from 'fastify'
import type { AssessmentGroupsService } from './assessment-groups.service.js'
import {
  cancelGroupSchema,
  formGroupSchema,
  listGroupsQuerySchema,
  recordOutcomesSchema,
  recordRangeResponseSchema,
  selectDateSchema,
} from './assessment-groups.schema.js'
import { badRequest, created, paginated, success } from '../../utils/response.js'

export class AssessmentGroupsController {
  constructor(private service: AssessmentGroupsService) {}

  async list(request: FastifyRequest, reply: FastifyReply) {
    const parsed = listGroupsQuerySchema.safeParse(request.query)
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const result = await this.service.list(request, parsed.data)
    return paginated(reply, result.items, result.pagination)
  }

  async getById(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const group = await this.service.getById(request, id)
    return success(reply, { group })
  }

  async formGroup(request: FastifyRequest, reply: FastifyReply) {
    const parsed = formGroupSchema.safeParse(request.body)
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const group = await this.service.formGroup(request, parsed.data)
    return created(reply, { group })
  }

  async recordRangeResponse(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const parsed = recordRangeResponseSchema.safeParse(request.body)
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const group = await this.service.recordRangeResponse(request, id, parsed.data)
    return success(reply, { group })
  }

  async sendToRange(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const group = await this.service.sendToRange(request, id)
    return success(reply, { group })
  }

  async selectDate(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const parsed = selectDateSchema.safeParse(request.body)
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const group = await this.service.selectDate(request, id, parsed.data)
    return success(reply, { group })
  }

  async recordOutcomes(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const parsed = recordOutcomesSchema.safeParse(request.body)
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const result = await this.service.recordOutcomes(request, id, parsed.data)
    return success(reply, result)
  }

  async cancel(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const parsed = cancelGroupSchema.safeParse(request.body ?? {})
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const group = await this.service.cancel(request, id, parsed.data)
    return success(reply, { group })
  }

  async getRangeConversation(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const conversation = await this.service.getRangeConversation(request, id)
    return success(reply, { conversation })
  }

  async getAutoFormSuggestion(request: FastifyRequest, reply: FastifyReply) {
    const suggestion = await this.service.getAutoFormSuggestion(request)
    return success(reply, { suggestion })
  }
}
