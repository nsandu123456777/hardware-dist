/**
 * Group Automation Controller
 *
 * HTTP handlers for group-based automation endpoints.
 * Thin controller - validation and response formatting only.
 */

import type { FastifyRequest, FastifyReply } from 'fastify'
import type { GroupAutomationService } from './group-automation.service.js'
import {
  createGroupAutomationSchema,
  updateGroupAutomationSchema,
  listGroupAutomationsQuerySchema,
  listAutomationExecutionsQuerySchema,
} from './group-automation.schema.js'
import { success, created, paginated, badRequest } from '../../utils/response.js'

export class GroupAutomationController {
  constructor(private groupAutomationService: GroupAutomationService) {}

  /**
   * List automations with optional filters
   */
  async listAutomations(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = listGroupAutomationsQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await this.groupAutomationService.list(request, parseResult.data)
    return paginated(reply, result.automations, result.pagination)
  }

  /**
   * Get automation by ID
   */
  async getAutomation(request: FastifyRequest<{ Params: { automationId: string } }>, reply: FastifyReply) {
    const automation = await this.groupAutomationService.getById(request, request.params.automationId)
    return success(reply, { automation })
  }

  /**
   * Create a new automation
   */
  async createAutomation(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = createGroupAutomationSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const automation = await this.groupAutomationService.create(request, parseResult.data)
    return created(reply, { automation })
  }

  /**
   * Update an existing automation
   */
  async updateAutomation(request: FastifyRequest<{ Params: { automationId: string } }>, reply: FastifyReply) {
    const parseResult = updateGroupAutomationSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const automation = await this.groupAutomationService.update(request, request.params.automationId, parseResult.data)
    return success(reply, { automation })
  }

  /**
   * Delete an automation
   */
  async deleteAutomation(request: FastifyRequest<{ Params: { automationId: string } }>, reply: FastifyReply) {
    await this.groupAutomationService.delete(request, request.params.automationId)
    return reply.status(204).send()
  }

  /**
   * List executions for an automation
   */
  async listExecutions(request: FastifyRequest<{ Params: { automationId: string } }>, reply: FastifyReply) {
    const parseResult = listAutomationExecutionsQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await this.groupAutomationService.listExecutions(
      request,
      request.params.automationId,
      parseResult.data
    )
    return paginated(reply, result.executions, result.pagination)
  }

  /**
   * Get automation stats for a group
   */
  async getStats(request: FastifyRequest<{ Querystring: { groupId?: string } }>, reply: FastifyReply) {
    const stats = await this.groupAutomationService.getStats(request, request.query.groupId)
    return success(reply, { stats })
  }
}
