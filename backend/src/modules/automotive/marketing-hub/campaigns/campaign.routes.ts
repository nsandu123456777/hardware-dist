/**
 * Campaign Routes
 * API routes for campaign management
 */

import type { FastifyInstance } from 'fastify'
import { campaignController } from './campaign.controller.js'
import { authenticate } from '../../../../middleware/authenticate.js'

export async function campaignRoutes(fastify: FastifyInstance) {
  // Apply middleware - tenantContext is applied at app level
  fastify.addHook('preHandler', authenticate)

  // Campaign CRUD
  fastify.get('/', campaignController.list)
  fastify.get('/:id', campaignController.getById)
  fastify.post('/', campaignController.create)
  fastify.patch('/:id', campaignController.update)
  fastify.delete('/:id', campaignController.delete)

  // Audience management
  fastify.post('/:id/build-audience', campaignController.buildAudience)
  fastify.get('/:id/audience-preview', campaignController.previewAudience)

  // Campaign lifecycle
  fastify.post('/:id/schedule', campaignController.schedule)
  fastify.post('/:id/launch', campaignController.launch)
  fastify.post('/:id/pause', campaignController.pause)
  fastify.post('/:id/resume', campaignController.resume)
  fastify.post('/:id/cancel', campaignController.cancel)

  // A/B testing
  fastify.post('/:id/configure-ab-test', campaignController.configureABTest)
  fastify.get('/:id/ab-results', campaignController.getABTestResults)
  fastify.post('/:id/auto-select-winner', campaignController.autoSelectWinner)
  fastify.post('/:id/select-winner', campaignController.selectWinner)

  // Metrics and recipients
  fastify.get('/:id/metrics', campaignController.getMetrics)
  fastify.get('/:id/recipients', campaignController.listRecipients)

  // Webhook (public, no auth)
  fastify.post(
    '/webhooks/ses',
    {
      onRequest: [], // Override - no auth for webhooks
    },
    campaignController.sesWebhook
  )
}
