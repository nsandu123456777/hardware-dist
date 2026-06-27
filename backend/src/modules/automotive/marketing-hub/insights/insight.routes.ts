/**
 * Insight Routes
 * API routes for insight management
 */

import type { FastifyInstance } from 'fastify'
import { InsightController } from './insight.controller.js'

/**
 * Register insight routes
 * All routes require authentication and tenant context
 */
export default async function insightRoutes(app: FastifyInstance) {
  const controller = new InsightController()

  // ============================================
  // INSIGHT ENDPOINTS
  // ============================================

  // List insights with filtering
  app.get('/', {
    handler: controller.list.bind(controller),
  })

  // Get insight statistics
  app.get('/stats', {
    handler: controller.getStats.bind(controller),
  })

  // Get specific insight
  app.get('/:id', {
    handler: controller.getById.bind(controller),
  })

  // Update insight
  app.patch('/:id', {
    handler: controller.update.bind(controller),
  })

  // Delete insight
  app.delete('/:id', {
    handler: controller.delete.bind(controller),
  })

  // ============================================
  // ACTION ENDPOINTS
  // ============================================

  // Mark as reviewed
  app.post('/:id/review', {
    handler: controller.review.bind(controller),
  })

  // Execute suggested action
  app.post('/:id/action', {
    handler: controller.action.bind(controller),
  })

  // Dismiss insight
  app.post('/:id/dismiss', {
    handler: controller.dismiss.bind(controller),
  })
}
