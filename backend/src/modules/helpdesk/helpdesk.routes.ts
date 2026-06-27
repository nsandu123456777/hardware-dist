/**
 * AI Helpdesk Routes
 * API endpoints for the global AI assistant
 */

import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { env } from '../../config/env.js'
import { helpdeskService } from './helpdesk.service.js'
import { helpdeskChatInputSchema, listHelpdeskConversationsSchema } from './helpdesk.schema.js'
import { success, badRequest } from '../../utils/response.js'

/**
 * Get CORS origin header value
 */
function getCorsOrigin(requestOrigin: string | undefined): string | false {
  if (env.NODE_ENV === 'development') {
    return requestOrigin || '*'
  }

  const allowedOrigins = ['https://app.zorahcrm.com', 'https://www.zorahcrm.com']
  const allowedPattern = /^https:\/\/.*\.zorahcrm\.com$/

  if (!requestOrigin) return false

  if (allowedOrigins.includes(requestOrigin) || allowedPattern.test(requestOrigin)) {
    return requestOrigin
  }

  return false
}

const helpdeskRoutes: FastifyPluginAsync = async (fastify) => {
  // All routes require authentication and tenant
  const preHandler = [authenticate, requireTenant]

  /**
   * POST /helpdesk/chat
   * Send a message to the AI helpdesk
   */
  fastify.post('/chat', { preHandler }, async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = helpdeskChatInputSchema.safeParse(request.body)
    if (!parsed.success) {
      return badRequest(reply, 'Invalid input', parsed.error.format())
    }

    const result = await helpdeskService.chat((request as any).tenant!.id, (request as any).user!.userId, parsed.data)

    return success(reply, result)
  })

  /**
   * POST /helpdesk/chat/stream
   * Stream a message response using Server-Sent Events
   */
  fastify.post('/chat/stream', { preHandler }, async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = helpdeskChatInputSchema.safeParse(request.body)
    if (!parsed.success) {
      return badRequest(reply, 'Invalid input', parsed.error.format())
    }

    // Get CORS origin
    const requestOrigin = request.headers.origin
    const corsOrigin = getCorsOrigin(requestOrigin)

    // Build SSE headers
    const sseHeaders: Record<string, string> = {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    }

    if (corsOrigin) {
      sseHeaders['Access-Control-Allow-Origin'] = corsOrigin
      sseHeaders['Access-Control-Allow-Credentials'] = 'true'
    }

    reply.raw.writeHead(200, sseHeaders)

    try {
      for await (const event of helpdeskService.streamChat(
        (request as any).tenant!.id,
        (request as any).user!.userId,
        parsed.data
      )) {
        reply.raw.write(`event: ${event.type}\n`)
        reply.raw.write(`data: ${JSON.stringify(event.data)}\n\n`)
      }
      reply.raw.end()
    } catch (error) {
      reply.raw.write(`event: error\n`)
      reply.raw.write(
        `data: ${JSON.stringify({
          message: error instanceof Error ? error.message : 'An error occurred',
        })}\n\n`
      )
      reply.raw.end()
    }
  })

  /**
   * GET /helpdesk/conversations
   * List helpdesk conversations for the current user
   */
  fastify.get('/conversations', { preHandler }, async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = listHelpdeskConversationsSchema.safeParse(request.query)
    if (!parsed.success) {
      return badRequest(reply, 'Invalid query', parsed.error.format())
    }

    const result = await helpdeskService.listConversations(
      (request as any).tenant!.id,
      (request as any).user!.userId,
      parsed.data
    )

    return success(reply, result)
  })

  /**
   * GET /helpdesk/conversations/:id
   * Get a specific conversation
   */
  fastify.get('/conversations/:id', { preHandler }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = request.params as { id: string }

    const conversation = await helpdeskService.getConversation(
      id,
      (request as any).tenant!.id,
      (request as any).user!.userId
    )

    if (!conversation) {
      return reply.status(404).send({ error: 'Conversation not found' })
    }

    return success(reply, conversation)
  })

  /**
   * DELETE /helpdesk/conversations/:id
   * Delete a conversation
   */
  fastify.delete('/conversations/:id', { preHandler }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = request.params as { id: string }

    await helpdeskService.deleteConversation(id, (request as any).tenant!.id, (request as any).user!.userId)

    return success(reply, { deleted: true })
  })
}

export default helpdeskRoutes
