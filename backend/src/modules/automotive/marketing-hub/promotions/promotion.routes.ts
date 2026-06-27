/**
 * Promotion Routes
 * Fastify route definitions for promotional offers
 */

import type { FastifyInstance } from 'fastify'
import { authenticate } from '../../../../middleware/authenticate.js'
import * as controller from './promotion.controller.js'

export async function promotionRoutes(fastify: FastifyInstance) {
  // Apply authentication middleware to all routes
  fastify.addHook('preHandler', authenticate)

  // List promotions
  fastify.get('/', controller.listPromotions)

  // Get promotion by ID
  fastify.get('/:id', controller.getPromotion)

  // Create promotion
  fastify.post('/', controller.createPromotion)

  // Create from insight
  fastify.post('/from-insight', controller.createFromInsight)

  // Update promotion
  fastify.patch('/:id', controller.updatePromotion)

  // Delete promotion
  fastify.delete('/:id', controller.deletePromotion)

  // Workflow actions
  fastify.post('/:id/submit-for-approval', controller.submitForApproval)
  fastify.post('/:id/approve', controller.approvePromotion)
  fastify.post('/:id/reject', controller.rejectPromotion)
  fastify.post('/:id/activate', controller.activatePromotion)
  fastify.post('/:id/pause', controller.pausePromotion)
  fastify.post('/:id/resume', controller.resumePromotion)
}
