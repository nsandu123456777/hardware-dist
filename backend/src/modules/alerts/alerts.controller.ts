import type { FastifyRequest, FastifyReply } from 'fastify'
import { alertsService } from './alerts.service.js'
import { createAlertRuleSchema, updateAlertRuleSchema } from './alerts.schema.js'
import { success, created, badRequest } from '../../utils/response.js'

class AlertsController {
  async listRules(request: FastifyRequest, reply: FastifyReply) {
    return success(reply, { rules: await alertsService.listRules(request) })
  }

  async createRule(request: FastifyRequest, reply: FastifyReply) {
    const parsed = createAlertRuleSchema.safeParse(request.body)
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    return created(reply, { rule: await alertsService.createRule(request, parsed.data) })
  }

  async updateRule(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parsed = updateAlertRuleSchema.safeParse(request.body)
    if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
    return success(reply, { rule: await alertsService.updateRule(request, request.params.id, parsed.data) })
  }

  async deleteRule(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    await alertsService.deleteRule(request, request.params.id)
    return success(reply, { deleted: true })
  }

  async evaluateNow(request: FastifyRequest, reply: FastifyReply) {
    const result = await alertsService.evaluate(request.tenant!.id)
    return success(reply, result)
  }
}

export const alertsController = new AlertsController()
