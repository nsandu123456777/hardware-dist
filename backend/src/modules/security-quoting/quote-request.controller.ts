import type { FastifyRequest, FastifyReply } from 'fastify'
import { success, created, badRequest, paginated } from '../../utils/response.js'
import type { QuoteRequestService } from './quote-request.service.js'
import {
  listQuoteRequestsQuerySchema,
  parseEmailSchema,
  rejectQuoteRequestSchema,
  updateQuoteRequestSchema,
} from './quote-request.schema.js'

export class QuoteRequestController {
  constructor(private service: QuoteRequestService) {}

  async list(request: FastifyRequest, reply: FastifyReply) {
    const parsed = listQuoteRequestsQuerySchema.safeParse(request.query)
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const result = await this.service.list(request, parsed.data)
    return paginated(reply, result.items, result.pagination)
  }

  async getById(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const quoteRequest = await this.service.getById(request, id)
    return success(reply, { quoteRequest })
  }

  async parse(request: FastifyRequest, reply: FastifyReply) {
    const parsed = parseEmailSchema.safeParse(request.body)
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const quoteRequest = await this.service.parseAndCreate(request, parsed.data)
    return created(reply, { quoteRequest })
  }

  async update(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const parsed = updateQuoteRequestSchema.safeParse(request.body)
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const quoteRequest = await this.service.update(request, id, parsed.data)
    return success(reply, { quoteRequest })
  }

  async approve(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const result = await this.service.approve(request, id)
    return success(reply, result)
  }

  async reject(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string }
    const parsed = rejectQuoteRequestSchema.safeParse(request.body ?? {})
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const quoteRequest = await this.service.reject(request, id, parsed.data.reason ?? null)
    return success(reply, { quoteRequest })
  }
}
