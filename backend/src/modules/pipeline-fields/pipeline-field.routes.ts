import type { FastifyInstance } from 'fastify'
import { pipelineFieldController } from './pipeline-field.controller.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { requirePermission } from '../../middleware/requirePermission.js'

/**
 * Pipeline field routes - nested under /pipelines/:pipelineId/fields
 * These routes manage pipeline-specific custom field definitions
 */
export default async function pipelineFieldRoutes(app: FastifyInstance) {
  // List all field definitions for a pipeline
  app.get('/:pipelineId/fields', {
    preHandler: [authenticate, requireTenant, requirePermission('pipelines', 'read')],
    handler: pipelineFieldController.list.bind(pipelineFieldController),
  })

  // IMPORTANT: Reorder route must come before :fieldId to avoid route conflict
  app.put('/:pipelineId/fields/reorder', {
    preHandler: [authenticate, requireTenant, requirePermission('pipelines', 'update')],
    handler: pipelineFieldController.reorder.bind(pipelineFieldController),
  })

  // Get a single field definition
  app.get('/:pipelineId/fields/:fieldId', {
    preHandler: [authenticate, requireTenant, requirePermission('pipelines', 'read')],
    handler: pipelineFieldController.getById.bind(pipelineFieldController),
  })

  // Create a new field definition
  app.post('/:pipelineId/fields', {
    preHandler: [authenticate, requireTenant, requirePermission('pipelines', 'update')],
    handler: pipelineFieldController.create.bind(pipelineFieldController),
  })

  // Update a field definition
  app.patch('/:pipelineId/fields/:fieldId', {
    preHandler: [authenticate, requireTenant, requirePermission('pipelines', 'update')],
    handler: pipelineFieldController.update.bind(pipelineFieldController),
  })

  // Delete a field definition
  app.delete('/:pipelineId/fields/:fieldId', {
    preHandler: [authenticate, requireTenant, requirePermission('pipelines', 'update')],
    handler: pipelineFieldController.delete.bind(pipelineFieldController),
  })
}
