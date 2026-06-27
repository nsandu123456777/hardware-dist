import type { FastifyRequest, FastifyReply } from 'fastify'
import type { DemoToolsService } from './demo-tools.service.js'
import { addApplicationsSchema, addQuoteRequestsSchema, resetSchema } from './demo-tools.schema.js'
import { badRequest, success } from '../../utils/response.js'

export class DemoToolsController {
  constructor(private service: DemoToolsService) {}

  async addApplications(request: FastifyRequest, reply: FastifyReply) {
    const parsed = addApplicationsSchema.safeParse(request.body ?? {})
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const result = await this.service.addApplications(
      request.tenant!.id,
      request.user!.userId,
      parsed.data.count
    )
    return success(reply, result)
  }

  async addQuoteRequests(request: FastifyRequest, reply: FastifyReply) {
    const parsed = addQuoteRequestsSchema.safeParse(request.body ?? {})
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    const result = await this.service.addQuoteRequests(
      request.tenant!.id,
      request.user!.userId,
      parsed.data.count
    )
    return success(reply, result)
  }

  async addPassingCandidate(request: FastifyRequest, reply: FastifyReply) {
    const result = await this.service.addPassingCandidate(request.tenant!.id, request.user!.userId)
    return success(reply, result)
  }

  async addFlagged(request: FastifyRequest, reply: FastifyReply) {
    const result = await this.service.addFlagged(request.tenant!.id, request.user!.userId)
    return success(reply, result)
  }

  async runCommercialChain(request: FastifyRequest, reply: FastifyReply) {
    const result = await this.service.runCommercialChain(request)
    return success(reply, result)
  }

  async addFailingCandidate(request: FastifyRequest, reply: FastifyReply) {
    const result = await this.service.addFailingCandidate(request.tenant!.id, request.user!.userId)
    return success(reply, result)
  }

  async addCleared(request: FastifyRequest, reply: FastifyReply) {
    const result = await this.service.addCleared(request.tenant!.id, request.user!.userId)
    return success(reply, result)
  }

  async reset(request: FastifyRequest, reply: FastifyReply) {
    const parsed = resetSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return badRequest(
        reply,
        'Reset requires { confirm: "RESET RECRUITMENT" } in the body',
        parsed.error.format()
      )
    }
    const result = await this.service.reset(request.tenant!.id)
    return success(reply, result)
  }

  async restore(request: FastifyRequest, reply: FastifyReply) {
    const result = await this.service.restore()
    return success(reply, result)
  }
}
