import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { authenticate } from '../../middleware/authenticate.js'
import * as webhooksService from './webhooks.service.js'

const createSchema = z.object({
  url: z.string().url(),
  description: z.string().optional(),
  events: z.array(z.string()).min(1),
})

const updateSchema = z.object({
  url: z.string().url().optional(),
  description: z.string().optional(),
  events: z.array(z.string()).optional(),
  isActive: z.boolean().optional(),
})

export default async function webhooksRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate)

  app.get('/event-types', async () => {
    return {
      success: true,
      data: {
        types: webhooksService.WEBHOOK_EVENT_TYPES,
        categories: webhooksService.WEBHOOK_EVENT_CATEGORIES,
      },
    }
  })

  app.post('/', async (request, reply) => {
    const input = createSchema.parse(request.body)
    const webhook = await webhooksService.createWebhook(request.tenantId!, request.userId!, input)
    return reply.status(201).send({ success: true, data: webhook })
  })

  app.get('/', async (request) => {
    const webhooks = await webhooksService.listWebhooks(request.tenantId!)
    return { success: true, data: webhooks }
  })

  app.get('/:id', async (request, reply) => {
    const { id } = request.params as { id: string }
    const webhook = await webhooksService.getWebhook(request.tenantId!, id)
    if (!webhook) {
      return reply.status(404).send({ success: false, error: 'Not found' })
    }
    return { success: true, data: webhook }
  })

  app.patch('/:id', async (request) => {
    const { id } = request.params as { id: string }
    const input = updateSchema.parse(request.body)
    const webhook = await webhooksService.updateWebhook(request.tenantId!, id, input)
    return { success: true, data: webhook }
  })

  app.delete('/:id', async (request) => {
    const { id } = request.params as { id: string }
    await webhooksService.deleteWebhook(request.tenantId!, id)
    return { success: true }
  })

  app.post('/:id/rotate-secret', async (request) => {
    const { id } = request.params as { id: string }
    const webhook = await webhooksService.rotateSecret(request.tenantId!, id)
    return { success: true, data: webhook }
  })

  app.get('/:id/deliveries', async (request) => {
    const { id } = request.params as { id: string }
    const deliveries = await webhooksService.getDeliveries(id)
    return { success: true, data: deliveries }
  })

  app.post('/:id/test', async (request) => {
    const { id } = request.params as { id: string }
    await webhooksService.testWebhook(request.tenantId!, id)
    return { success: true }
  })
}
