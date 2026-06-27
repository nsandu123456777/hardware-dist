/**
 * AI Agent Routes
 * API endpoints for the conversational AI assistant
 */

import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { authenticate } from '../../middleware/authenticate.js'
import { requirePermission } from '../../middleware/requirePermission.js'
import { env } from '../../config/env.js'
import {
  sendAgentMessage,
  streamAgentMessage,
  getConversation,
  listConversations,
  archiveConversation,
} from './agent.service.js'

/**
 * Get CORS origin header value based on environment and request origin.
 * Mirrors the CORS configuration in app.ts for consistency.
 */
function getCorsOrigin(requestOrigin: string | undefined): string | false {
  if (env.NODE_ENV === 'development') {
    // In development, allow any origin
    return requestOrigin || '*'
  }

  // In production, validate against allowed origins
  const allowedOrigins = ['https://app.zorahcrm.com', 'https://www.zorahcrm.com']
  const allowedPattern = /^https:\/\/.*\.zorahcrm\.com$/

  if (!requestOrigin) {
    return false
  }

  if (allowedOrigins.includes(requestOrigin) || allowedPattern.test(requestOrigin)) {
    return requestOrigin
  }

  return false
}

// Validation schemas
const sendMessageSchema = z.object({
  message: z.string().min(1).max(10000),
  brandId: z.string().uuid().optional(),
  conversationId: z.string().uuid().optional(),
})

const listConversationsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
})

const agentRoutes: FastifyPluginAsync = async (fastify) => {
  // All routes require authentication
  fastify.addHook('preHandler', authenticate)

  /**
   * Send a message to the AI agent
   * POST /agent/chat
   */
  fastify.post(
    '/chat',
    {
      preHandler: [requirePermission('brands', 'create')],
    },
    async (request, reply) => {
      const parsed = sendMessageSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation error',
          details: parsed.error.flatten(),
        })
      }

      const result = await sendAgentMessage(parsed.data.message, {
        tenantId: request.tenantId!,
        userId: request.userId!,
        brandId: parsed.data.brandId,
        conversationId: parsed.data.conversationId,
      })

      return reply.send(result)
    }
  )

  /**
   * Stream a message to the AI agent using Server-Sent Events
   * POST /agent/chat/stream
   */
  fastify.post(
    '/chat/stream',
    {
      preHandler: [requirePermission('brands', 'create')],
    },
    async (request, reply) => {
      const parsed = sendMessageSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation error',
          details: parsed.error.flatten(),
        })
      }

      // Get CORS origin for this request
      const requestOrigin = request.headers.origin
      const corsOrigin = getCorsOrigin(requestOrigin)

      // Build SSE headers with CORS support
      const sseHeaders: Record<string, string> = {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no', // Disable buffering in nginx
      }

      // Add CORS headers if origin is allowed
      if (corsOrigin) {
        sseHeaders['Access-Control-Allow-Origin'] = corsOrigin
        sseHeaders['Access-Control-Allow-Credentials'] = 'true'
      }

      // Set headers for SSE
      reply.raw.writeHead(200, sseHeaders)

      try {
        // Stream events from the generator
        for await (const event of streamAgentMessage(parsed.data.message, {
          tenantId: request.tenantId!,
          userId: request.userId!,
          brandId: parsed.data.brandId,
          conversationId: parsed.data.conversationId,
        })) {
          // Send SSE event
          reply.raw.write(`event: ${event.type}\n`)
          reply.raw.write(`data: ${JSON.stringify(event.data)}\n\n`)
        }

        // Close the stream
        reply.raw.end()
      } catch (error) {
        // Send error event
        reply.raw.write(`event: error\n`)
        reply.raw.write(
          `data: ${JSON.stringify({
            message: error instanceof Error ? error.message : 'An error occurred',
          })}\n\n`
        )
        reply.raw.end()
      }
    }
  )

  /**
   * Get a conversation by ID
   * GET /agent/conversations/:id
   */
  fastify.get(
    '/conversations/:id',
    {
      preHandler: [requirePermission('brands', 'read')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }

      const conversation = await getConversation(id)
      if (!conversation) {
        return reply.status(404).send({ error: 'Conversation not found' })
      }

      return reply.send(conversation)
    }
  )

  /**
   * List conversations for the current user
   * GET /agent/conversations
   */
  fastify.get(
    '/conversations',
    {
      preHandler: [requirePermission('brands', 'read')],
    },
    async (request, reply) => {
      const parsed = listConversationsQuerySchema.safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation error',
          details: parsed.error.flatten(),
        })
      }

      const result = await listConversations(request.tenantId!, request.userId!, parsed.data)

      return reply.send(result)
    }
  )

  /**
   * Archive a conversation
   * DELETE /agent/conversations/:id
   */
  fastify.delete(
    '/conversations/:id',
    {
      preHandler: [requirePermission('brands', 'delete')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }

      await archiveConversation(id)

      return reply.send({ success: true })
    }
  )
}

export { agentRoutes }
