import type { FastifyPluginAsync } from 'fastify'
import { authenticate } from '../../middleware/authenticate.js'
import { requirePermission } from '../../middleware/requirePermission.js'
import { zodToOpenAPI } from '../../utils/openapi.js'
import suppressionService from './suppression.service.js'
import { createSuppressionSchema } from './campaign.schema.js'

const suppressionRoutes: FastifyPluginAsync = async (fastify) => {
  // All routes require authentication (must be preHandler to run after tenantContext)
  fastify.addHook('preHandler', authenticate)

  // List suppressions - read permission required
  fastify.get(
    '/',
    {
      preHandler: [requirePermission('campaigns', 'read')],
    },
    async (request, reply) => {
      const query = request.query as any

      const result = await suppressionService.list(request, {
        page: query.page ? parseInt(query.page) : undefined,
        limit: query.limit ? parseInt(query.limit) : undefined,
        search: query.search,
        reason: query.reason,
        source: query.source,
      })

      return reply.send({ success: true, data: result.data, meta: result.meta })
    }
  )

  // Add to suppression list - create permission required
  fastify.post(
    '/',
    {
      schema: { body: zodToOpenAPI(createSuppressionSchema) },
      preHandler: [requirePermission('campaigns', 'create')],
    },
    async (request, reply) => {
      const suppression = await suppressionService.suppress(request.tenant!.id, request.body as any, request.userId!)
      return reply.code(201).send({ success: true, data: suppression })
    }
  )

  // Remove from suppression list - delete permission required
  fastify.delete(
    '/:email',
    {
      preHandler: [requirePermission('campaigns', 'delete')],
    },
    async (request, reply) => {
      const { email } = request.params as { email: string }
      await suppressionService.unsuppress(request, email)
      return reply.code(204).send()
    }
  )

  // Check if email is suppressed - read permission required
  fastify.get(
    '/check/:email',
    {
      preHandler: [requirePermission('campaigns', 'read')],
    },
    async (request, reply) => {
      const { email } = request.params as { email: string }
      const tenantId = request.tenant!.id
      const isSuppressed = await suppressionService.isSuppress(tenantId, email)
      const suppression = isSuppressed ? await suppressionService.getSuppression(tenantId, email) : null

      return reply.send({ success: true, data: { email, isSuppressed, suppression } })
    }
  )

  // Export suppression list - read permission required
  fastify.get(
    '/export',
    {
      preHandler: [requirePermission('campaigns', 'read')],
    },
    async (request, reply) => {
      const emails = await suppressionService.export(request)
      return reply.send({ success: true, data: emails })
    }
  )

  // Get suppression stats - read permission required
  fastify.get(
    '/stats',
    {
      preHandler: [requirePermission('campaigns', 'read')],
    },
    async (request, reply) => {
      const stats = await suppressionService.getStats(request)
      return reply.send({ success: true, data: stats })
    }
  )

  // Bulk suppress emails - create permission required
  fastify.post(
    '/bulk',
    {
      preHandler: [requirePermission('campaigns', 'create')],
    },
    async (request, reply) => {
      const { emails, reason, source } = request.body as { emails: string[]; reason: any; source: any }
      const result = await suppressionService.bulkSuppress(request.tenant!.id, emails, reason, source)
      return reply.send({ success: true, data: result })
    }
  )
}

export default suppressionRoutes
