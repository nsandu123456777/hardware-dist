import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { randomUUID } from 'crypto'
import { correlationContext } from '../lib/logger.js'

declare module 'fastify' {
  interface FastifyRequest {
    correlationId: string
  }
}

export async function correlationPlugin(app: FastifyInstance) {
  app.decorateRequest('correlationId', '')

  app.addHook('onRequest', async (request: FastifyRequest, reply: FastifyReply) => {
    // Use existing ID from header or generate new one
    const correlationId = (request.headers['x-request-id'] as string) || randomUUID()
    request.correlationId = correlationId

    // Set on reply headers
    reply.header('X-Request-ID', correlationId)
  })

  app.addHook('preHandler', async (request: FastifyRequest) => {
    // Run the rest of the request in correlation context
    correlationContext.enterWith({ correlationId: request.correlationId })
  })
}
