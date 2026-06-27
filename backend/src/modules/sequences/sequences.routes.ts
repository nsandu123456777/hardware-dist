import type { FastifyInstance } from 'fastify'
import { sequencesController } from './sequences.controller.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { trackingRoutes } from './tracking.routes.js'

export default async function sequencesRoutes(app: FastifyInstance) {
  // Register tracking routes (no auth required - public endpoints)
  await trackingRoutes(app)

  // All other routes require authentication and tenant context

  // List sequences
  app.get('/', {
    preHandler: [authenticate, requireTenant],
    handler: sequencesController.listSequences.bind(sequencesController),
  })

  // Create sequence
  app.post('/', {
    preHandler: [authenticate, requireTenant],
    handler: sequencesController.createSequence.bind(sequencesController),
  })

  // Get single sequence
  app.get('/:id', {
    preHandler: [authenticate, requireTenant],
    handler: sequencesController.getSequence.bind(sequencesController),
  })

  // Update sequence
  app.patch('/:id', {
    preHandler: [authenticate, requireTenant],
    handler: sequencesController.updateSequence.bind(sequencesController),
  })

  // Delete sequence
  app.delete('/:id', {
    preHandler: [authenticate, requireTenant],
    handler: sequencesController.deleteSequence.bind(sequencesController),
  })

  // Add step to sequence
  app.post('/:id/steps', {
    preHandler: [authenticate, requireTenant],
    handler: sequencesController.addStep.bind(sequencesController),
  })

  // Update step
  app.patch('/:id/steps/:stepId', {
    preHandler: [authenticate, requireTenant],
    handler: sequencesController.updateStep.bind(sequencesController),
  })

  // Delete step
  app.delete('/:id/steps/:stepId', {
    preHandler: [authenticate, requireTenant],
    handler: sequencesController.deleteStep.bind(sequencesController),
  })

  // Enroll contacts in sequence
  app.post('/:id/enroll', {
    preHandler: [authenticate, requireTenant],
    handler: sequencesController.enrollContacts.bind(sequencesController),
  })

  // List enrollments
  app.get('/:id/enrollments', {
    preHandler: [authenticate, requireTenant],
    handler: sequencesController.listEnrollments.bind(sequencesController),
  })

  // Cancel enrollment
  app.post('/:id/enrollments/:enrollmentId/cancel', {
    preHandler: [authenticate, requireTenant],
    handler: sequencesController.cancelEnrollment.bind(sequencesController),
  })

  // Get sequence stats
  app.get('/:id/stats', {
    preHandler: [authenticate, requireTenant],
    handler: sequencesController.getSequenceStats.bind(sequencesController),
  })
}
