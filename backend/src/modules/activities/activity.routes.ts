import type { FastifyInstance } from 'fastify'
import { ActivityService } from './activity.service.js'
import { ActivityController } from './activity.controller.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { requirePermission } from '../../middleware/requirePermission.js'

export default async function activityRoutes(app: FastifyInstance) {
  const activityService = new ActivityService()
  const activityController = new ActivityController(activityService)

  // All routes require authentication and tenant context

  // List activities
  app.get('/', {
    preHandler: [authenticate, requireTenant, requirePermission('activities', 'read')],
    handler: activityController.listActivities.bind(activityController),
  })

  // Single activity operations
  app.get('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('activities', 'read')],
    handler: activityController.getActivity.bind(activityController),
  })

  app.post('/', {
    preHandler: [authenticate, requireTenant, requirePermission('activities', 'create')],
    handler: activityController.createActivity.bind(activityController),
  })

  app.patch('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('activities', 'update')],
    handler: activityController.updateActivity.bind(activityController),
  })

  app.delete('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('activities', 'delete')],
    handler: activityController.deleteActivity.bind(activityController),
  })

  // Task completion operations
  app.post('/:id/complete', {
    preHandler: [authenticate, requireTenant, requirePermission('activities', 'update')],
    handler: activityController.completeTask.bind(activityController),
  })

  app.post('/:id/uncomplete', {
    preHandler: [authenticate, requireTenant, requirePermission('activities', 'update')],
    handler: activityController.uncompleteTask.bind(activityController),
  })

  app.post('/:id/stop-recurrence', {
    preHandler: [authenticate, requireTenant, requirePermission('activities', 'update')],
    handler: activityController.stopRecurrence.bind(activityController),
  })

  // Attachment operations
  app.post('/:id/attachments/upload-url', {
    preHandler: [authenticate, requireTenant, requirePermission('activities', 'update')],
    handler: activityController.getAttachmentUploadUrl.bind(activityController),
  })

  app.post('/:id/attachments/confirm', {
    preHandler: [authenticate, requireTenant, requirePermission('activities', 'update')],
    handler: activityController.confirmAttachment.bind(activityController),
  })

  app.delete('/:id/attachments/:key', {
    preHandler: [authenticate, requireTenant, requirePermission('activities', 'update')],
    handler: activityController.removeAttachment.bind(activityController),
  })
}
