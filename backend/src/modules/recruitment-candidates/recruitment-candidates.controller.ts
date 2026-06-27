import type { FastifyRequest, FastifyReply } from 'fastify'
import { z } from 'zod'
import type { RecruitmentCandidatesService } from './recruitment-candidates.service.js'
import {
  createCandidateSchema,
  updateCandidateSchema,
  listCandidatesQuerySchema,
  parseConversationSchema,
  transitionCandidateSchema,
} from './recruitment-candidates.schema.js'
import { badRequest, created, paginated, success } from '../../utils/response.js'

const softDeleteSchema = z.object({
  reason: z.string().max(2000).optional(),
})

export class RecruitmentCandidatesController {
  constructor(private service: RecruitmentCandidatesService) {}

  async stats(request: FastifyRequest, reply: FastifyReply) {
    const result = await this.service.getStats(request)
    return success(reply, result)
  }

  async list(request: FastifyRequest, reply: FastifyReply) {
    const parsed = listCandidatesQuerySchema.safeParse(request.query)
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const result = await this.service.list(request, parsed.data)
    return paginated(reply, result.items, result.pagination)
  }

  async getById(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const candidate = await this.service.getById(request, id)
    return success(reply, { candidate })
  }

  async create(request: FastifyRequest, reply: FastifyReply) {
    const parsed = createCandidateSchema.safeParse(request.body)
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const candidate = await this.service.create(request, parsed.data)
    return created(reply, { candidate })
  }

  async update(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const parsed = updateCandidateSchema.safeParse(request.body)
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const candidate = await this.service.update(request, id, parsed.data)
    return success(reply, { candidate })
  }

  async softDelete(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    // DELETE may carry a body in our API (operator-supplied rejection reason).
    // Tolerate empty body.
    const parsed = softDeleteSchema.safeParse(request.body ?? {})
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const candidate = await this.service.softDelete(request, id, parsed.data.reason)
    return success(reply, { candidate })
  }

  async transition(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const parsed = transitionCandidateSchema.safeParse(request.body)
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const candidate = await this.service.transition(request, id, parsed.data)
    return success(reply, { candidate })
  }

  async history(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const history = await this.service.getHistory(request, id)
    return success(reply, { history })
  }

  async emails(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const emails = await this.service.getEmails(request, id)
    return success(reply, { emails })
  }

  async evaluate(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const result = await this.service.evaluate(request, id)
    return success(reply, result)
  }

  async parse(request: FastifyRequest, reply: FastifyReply) {
    const parsed = parseConversationSchema.safeParse(request.body)
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const result = await this.service.parseConversation(request, parsed.data)
    return created(reply, result)
  }
}
