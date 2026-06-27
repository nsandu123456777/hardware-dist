/**
 * Creative Routes
 * Fastify route definitions for marketing creatives
 */

import type { FastifyInstance } from 'fastify'
import { authenticate } from '../../../../middleware/authenticate.js'
import { creativeController } from './creative.controller.js'

export async function creativeRoutes(fastify: FastifyInstance) {
  // Apply authentication middleware to all routes
  fastify.addHook('preHandler', authenticate)

  // List creatives
  fastify.get('/', creativeController.list)

  // Get creative by ID
  fastify.get('/:id', creativeController.getById)

  // Create creative manually
  fastify.post('/', creativeController.create)

  // Generate creative with AI
  fastify.post('/generate', creativeController.generate)

  // Update creative
  fastify.patch('/:id', creativeController.update)

  // Delete creative
  fastify.delete('/:id', creativeController.delete)

  // Check brand compliance
  fastify.post('/:id/check-compliance', creativeController.checkCompliance)

  // Approve/reject
  fastify.post('/:id/approve', creativeController.approve)
  fastify.post('/:id/reject', creativeController.reject)

  // Generate A/B variants
  fastify.post('/:id/generate-variants', creativeController.generateVariants)

  // Preview creative
  fastify.get('/:id/preview', creativeController.preview)
}
