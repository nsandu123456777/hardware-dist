import type { FastifyRequest, FastifyReply } from 'fastify'
import { CopilotService } from './copilot.service.js'
import { copilotChatInputSchema, copilotQuickActionSchema } from './copilot.schema.js'
import { success, badRequest } from '../../../utils/response.js'

const copilotService = new CopilotService()

export class CopilotController {
  /**
   * POST /inbox/conversations/:conversationId/copilot/chat
   * Send a message to the AI copilot and get a response
   */
  async chat(
    request: FastifyRequest<{
      Params: { conversationId: string }
      Body: { message: string; includeHistory?: boolean }
    }>,
    reply: FastifyReply
  ) {
    const { conversationId } = request.params
    const tenantId = (request as any).tenant!.id
    const userId = (request as any).user!.userId

    const parseResult = copilotChatInputSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid input', parseResult.error.format())
    }

    const response = await copilotService.chat(tenantId, conversationId, userId, parseResult.data)

    return success(reply, response)
  }

  /**
   * POST /inbox/conversations/:conversationId/copilot/actions/:action
   * Execute a quick action (summarize, sentiment, etc.)
   */
  async quickAction(
    request: FastifyRequest<{
      Params: { conversationId: string; action: string }
    }>,
    reply: FastifyReply
  ) {
    const { conversationId, action } = request.params
    const tenantId = (request as any).tenant!.id

    const parseResult = copilotQuickActionSchema.safeParse({ action })
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid action', parseResult.error.format())
    }

    const response = await copilotService.quickAction(tenantId, conversationId, action)

    return success(reply, response)
  }
}

export const copilotController = new CopilotController()
