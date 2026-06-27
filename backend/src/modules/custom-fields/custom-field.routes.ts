import type { FastifyInstance } from 'fastify'
import { customFieldController } from './custom-field.controller.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { requirePermission } from '../../middleware/requirePermission.js'

export default async function customFieldRoutes(app: FastifyInstance) {
  // All routes require authentication and tenant context
  // Custom fields use the 'settings' permission resource

  // List custom fields for an entity type
  // GET /custom-fields?entityType=contact
  app.get('/', {
    preHandler: [authenticate, requireTenant, requirePermission('settings', 'read')],
    handler: customFieldController.listFields.bind(customFieldController),
  })

  // Get single custom field
  // GET /custom-fields/:id
  app.get('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('settings', 'read')],
    handler: customFieldController.getField.bind(customFieldController),
  })

  // Create custom field
  // POST /custom-fields
  app.post('/', {
    preHandler: [authenticate, requireTenant, requirePermission('settings', 'update')],
    handler: customFieldController.createField.bind(customFieldController),
  })

  // Update custom field
  // PATCH /custom-fields/:id
  app.patch('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('settings', 'update')],
    handler: customFieldController.updateField.bind(customFieldController),
  })

  // Delete custom field
  // DELETE /custom-fields/:id
  app.delete('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('settings', 'update')],
    handler: customFieldController.deleteField.bind(customFieldController),
  })

  // Reorder custom fields
  // POST /custom-fields/reorder?entityType=contact
  app.post('/reorder', {
    preHandler: [authenticate, requireTenant, requirePermission('settings', 'update')],
    handler: customFieldController.reorderFields.bind(customFieldController),
  })

  // Validate custom field values (utility endpoint)
  // POST /custom-fields/validate?entityType=contact
  app.post('/validate', {
    preHandler: [authenticate, requireTenant, requirePermission('settings', 'read')],
    handler: customFieldController.validateValues.bind(customFieldController),
  })
}
