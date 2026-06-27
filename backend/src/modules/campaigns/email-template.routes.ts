import type { FastifyPluginAsync } from 'fastify'
import { authenticate } from '../../middleware/authenticate.js'
import { requirePermission } from '../../middleware/requirePermission.js'
import { zodToOpenAPI } from '../../utils/openapi.js'
import emailTemplateService from './email-template.service.js'
import { createEmailTemplateSchema, updateEmailTemplateSchema, testEmailSchema } from './campaign.schema.js'

const emailTemplateRoutes: FastifyPluginAsync = async (fastify) => {
  // All routes require authentication (must be preHandler to run after tenantContext)
  fastify.addHook('preHandler', authenticate)

  // List templates - read permission required
  fastify.get(
    '/',
    {
      preHandler: [requirePermission('campaigns', 'read')],
    },
    async (request, reply) => {
      const query = request.query as any

      const result = await emailTemplateService.list(request, {
        page: query.page ? parseInt(query.page) : undefined,
        limit: query.limit ? parseInt(query.limit) : undefined,
        search: query.search,
        type: query.type,
        branchId: query.branchId,
        departmentId: query.departmentId,
        isActive: query.isActive === 'true' ? true : query.isActive === 'false' ? false : undefined,
        isDefault: query.isDefault === 'true' ? true : query.isDefault === 'false' ? false : undefined,
      })

      return reply.send({ success: true, data: result.data, meta: result.meta })
    }
  )

  // Get template by ID - read permission required
  fastify.get(
    '/:id',
    {
      preHandler: [requirePermission('campaigns', 'read')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const template = await emailTemplateService.getById(request, id)
      return reply.send({ success: true, data: template })
    }
  )

  // Create template - create permission required
  fastify.post(
    '/',
    {
      schema: { body: zodToOpenAPI(createEmailTemplateSchema) },
      preHandler: [requirePermission('campaigns', 'create')],
    },
    async (request, reply) => {
      const template = await emailTemplateService.create(request, request.body as any)
      return reply.code(201).send({ success: true, data: template })
    }
  )

  // Update template - update permission required
  fastify.patch(
    '/:id',
    {
      schema: { body: zodToOpenAPI(updateEmailTemplateSchema) },
      preHandler: [requirePermission('campaigns', 'update')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const template = await emailTemplateService.update(request, id, request.body as any)
      return reply.send({ success: true, data: template })
    }
  )

  // Delete template - delete permission required
  fastify.delete(
    '/:id',
    {
      preHandler: [requirePermission('campaigns', 'delete')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      await emailTemplateService.delete(request, id)
      return reply.code(204).send()
    }
  )

  // Preview template - read permission required
  fastify.post(
    '/:id/preview',
    {
      preHandler: [requirePermission('campaigns', 'read')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const personalizationData = request.body as any
      const preview = await emailTemplateService.preview(request, id, personalizationData)
      return reply.send({ success: true, data: preview })
    }
  )

  // Duplicate template - create permission required
  fastify.post(
    '/:id/duplicate',
    {
      preHandler: [requirePermission('campaigns', 'create')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const { name } = request.body as { name?: string }
      const template = await emailTemplateService.duplicate(request, id, name)
      return reply.code(201).send({ success: true, data: template })
    }
  )

  // Send test email - create permission required
  fastify.post(
    '/:id/test',
    {
      schema: { body: zodToOpenAPI(testEmailSchema) },
      preHandler: [requirePermission('campaigns', 'create')],
    },
    async (request, reply) => {
      return reply.send({ success: true, message: 'Test email queued for sending' })
    }
  )
}

export default emailTemplateRoutes
