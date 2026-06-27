import type { FastifyPluginAsync } from 'fastify'
import { authenticate } from '../../middleware/authenticate.js'
import { requirePermission } from '../../middleware/requirePermission.js'
import { zodToOpenAPI } from '../../utils/openapi.js'
import campaignService from './campaign.service.js'
import campaignIntelligenceService from './campaign-intelligence.js'
import { createCampaignSchema, updateCampaignSchema, previewRecipientsSchema } from './campaign.schema.js'

const campaignRoutes: FastifyPluginAsync = async (fastify) => {
  // All routes require authentication (must be preHandler to run after tenantContext)
  fastify.addHook('preHandler', authenticate)

  // List campaigns - read permission required
  fastify.get(
    '/',
    {
      preHandler: [requirePermission('campaigns', 'read')],
    },
    async (request, reply) => {
      const query = request.query as any

      const result = await campaignService.list(request, {
        page: query.page ? parseInt(query.page) : undefined,
        limit: query.limit ? parseInt(query.limit) : undefined,
        search: query.search,
        status: query.status,
        type: query.type,
        branchId: query.branchId,
        departmentId: query.departmentId,
      })

      return reply.send({ success: true, data: result.data, meta: result.meta })
    }
  )

  // Get campaign by ID - read permission required
  fastify.get(
    '/:id',
    {
      preHandler: [requirePermission('campaigns', 'read')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const campaign = await campaignService.getById(request, id)
      return reply.send({ success: true, data: campaign })
    }
  )

  // Create campaign - create permission required
  fastify.post(
    '/',
    {
      schema: { body: zodToOpenAPI(createCampaignSchema) },
      preHandler: [requirePermission('campaigns', 'create')],
    },
    async (request, reply) => {
      const campaign = await campaignService.create(request, request.body as any)
      return reply.code(201).send({ success: true, data: campaign })
    }
  )

  // Update campaign - update permission required
  fastify.patch(
    '/:id',
    {
      schema: { body: zodToOpenAPI(updateCampaignSchema) },
      preHandler: [requirePermission('campaigns', 'update')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const campaign = await campaignService.update(request, id, request.body as any)
      return reply.send({ success: true, data: campaign })
    }
  )

  // Delete campaign - delete permission required
  fastify.delete(
    '/:id',
    {
      preHandler: [requirePermission('campaigns', 'delete')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      await campaignService.delete(request, id)
      return reply.code(204).send()
    }
  )

  // Get campaign stats - read permission required
  fastify.get(
    '/:id/stats',
    {
      preHandler: [requirePermission('campaigns', 'read')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const stats = await campaignService.getStats(request, id)
      return reply.send({ success: true, data: stats })
    }
  )

  // Get campaign progress - read permission required
  // Returns real-time progress for campaigns that are sending
  fastify.get(
    '/:id/progress',
    {
      preHandler: [requirePermission('campaigns', 'read')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const progress = await campaignService.getProgress(request, id)
      return reply.send({ success: true, data: progress })
    }
  )

  // Execute campaign - create permission required (sending is a create-like action)
  fastify.post(
    '/:id/execute',
    {
      preHandler: [requirePermission('campaigns', 'create')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const campaign = await campaignService.execute(request, id)
      return reply.send({ success: true, data: campaign })
    }
  )

  // Pause campaign - update permission required
  fastify.post(
    '/:id/pause',
    {
      preHandler: [requirePermission('campaigns', 'update')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const campaign = await campaignService.pause(request, id)
      return reply.send({ success: true, data: campaign })
    }
  )

  // Resume campaign - update permission required
  fastify.post(
    '/:id/resume',
    {
      preHandler: [requirePermission('campaigns', 'update')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const campaign = await campaignService.resume(request, id)
      return reply.send({ success: true, data: campaign })
    }
  )

  // Preview recipient count - read permission required
  fastify.post(
    '/preview-recipients',
    {
      schema: { body: zodToOpenAPI(previewRecipientsSchema) },
      preHandler: [requirePermission('campaigns', 'read')],
    },
    async (request, reply) => {
      const body = request.body as any
      const result = await campaignService.previewRecipients(request, {
        segmentation: body.segmentation,
        branchId: body.branchId,
        departmentId: body.departmentId,
      })
      return reply.send({ success: true, data: result })
    }
  )

  // Intelligence endpoints

  // Get optimal send times - read permission required
  fastify.get(
    '/intelligence/send-times',
    {
      preHandler: [requirePermission('campaigns', 'read')],
    },
    async (request, reply) => {
      const query = request.query as any
      const sendTimes = await campaignIntelligenceService.getOptimalSendTimes(request, query.campaignType)
      return reply.send({ success: true, data: sendTimes })
    }
  )

  // Get suggested segments - read permission required
  fastify.get(
    '/intelligence/segments',
    {
      preHandler: [requirePermission('campaigns', 'read')],
    },
    async (request, reply) => {
      const query = request.query as any
      const segments = await campaignIntelligenceService.getSuggestedSegments(request, query.campaignType)
      return reply.send({ success: true, data: segments })
    }
  )

  // Predict campaign performance - read permission required
  fastify.post(
    '/intelligence/predict',
    {
      preHandler: [requirePermission('campaigns', 'read')],
    },
    async (request, reply) => {
      const body = request.body as any
      const prediction = await campaignIntelligenceService.predictPerformance(request, {
        subjectLine: body.subjectLine || '',
        audienceSize: body.audienceSize || 0,
        campaignType: body.campaignType || 'promotional',
        brandId: body.brandId,
      })
      return reply.send({ success: true, data: prediction })
    }
  )
}

export default campaignRoutes
