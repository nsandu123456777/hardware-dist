import type { FastifyInstance } from 'fastify'
import { copilotController } from './copilot.controller.js'
import { authenticate } from '../../../middleware/authenticate.js'
import { requireTenant } from '../../../middleware/requireTenant.js'

export default async function copilotRoutes(app: FastifyInstance) {
  // All routes require authentication and tenant context (same as base inbox routes)
  const preHandler = [authenticate, requireTenant]

  // Chat with AI copilot
  app.post('/conversations/:conversationId/copilot/chat', {
    preHandler,
    handler: copilotController.chat.bind(copilotController),
  })

  // Execute quick action
  app.post('/conversations/:conversationId/copilot/actions/:action', {
    preHandler,
    handler: copilotController.quickAction.bind(copilotController),
  })
}
