import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { authenticate } from '../../middleware/authenticate.js'
import * as apiKeysService from './api-keys.service.js'

const createSchema = z.object({
  name: z.string().min(1).max(100),
  environment: z.enum(['test', 'live']),
  expiresAt: z.string().datetime().optional(),
})

const listSchema = z.object({
  environment: z.enum(['test', 'live']).optional(),
})

export default async function apiKeysRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate)

  app.post('/', async (request, reply) => {
    try {
      if (!request.tenantId || !request.userId) {
        return reply.code(401).send({
          success: false,
          error: 'Tenant ID or User ID missing from request',
        })
      }

      const input = createSchema.parse(request.body)
      const key = await apiKeysService.createApiKey(request.tenantId, request.userId, input)
      return reply.status(201).send({ success: true, data: key })
    } catch (error) {
      request.log.error({ error, tenantId: request.tenantId }, 'Failed to create API key')

      // Return specific validation errors from Zod
      if (error instanceof z.ZodError) {
        return reply.code(400).send({
          success: false,
          error: 'Validation failed',
          details: error.format(),
        })
      }

      return reply.code(500).send({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create API key',
      })
    }
  })

  app.get('/', async (request, reply) => {
    try {
      if (!request.tenantId) {
        return reply.code(401).send({
          success: false,
          error: 'Tenant ID missing from request',
        })
      }

      const { environment } = listSchema.parse(request.query)
      const keys = await apiKeysService.listApiKeys(request.tenantId, environment)
      return { success: true, data: keys }
    } catch (error) {
      request.log.error({ error, tenantId: request.tenantId }, 'Failed to list API keys')
      return reply.code(500).send({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to list API keys',
      })
    }
  })

  app.post('/:id/revoke', async (request, reply) => {
    try {
      if (!request.tenantId) {
        return reply.code(401).send({
          success: false,
          error: 'Tenant ID missing from request',
        })
      }

      const { id } = request.params as { id: string }
      const key = await apiKeysService.revokeApiKey(request.tenantId, id)
      return { success: true, data: key }
    } catch (error) {
      request.log.error({ error, tenantId: request.tenantId }, 'Failed to revoke API key')
      return reply.code(500).send({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to revoke API key',
      })
    }
  })

  app.delete('/:id', async (request, reply) => {
    try {
      if (!request.tenantId) {
        return reply.code(401).send({
          success: false,
          error: 'Tenant ID missing from request',
        })
      }

      const { id } = request.params as { id: string }
      await apiKeysService.deleteApiKey(request.tenantId, id)
      return { success: true }
    } catch (error) {
      request.log.error({ error, tenantId: request.tenantId }, 'Failed to delete API key')
      return reply.code(500).send({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to delete API key',
      })
    }
  })
}
