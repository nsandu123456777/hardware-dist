import type { FastifyInstance } from 'fastify'
import { PipelineService } from './pipeline.service.js'
import { PipelineController } from './pipeline.controller.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { requirePermission } from '../../middleware/requirePermission.js'

export default async function pipelineRoutes(app: FastifyInstance) {
  const pipelineService = new PipelineService()
  const pipelineController = new PipelineController(pipelineService)

  // All routes require authentication and tenant context

  // List pipelines
  app.get('/', {
    preHandler: [authenticate, requireTenant, requirePermission('pipelines', 'read')],
    handler: pipelineController.listPipelines.bind(pipelineController),
  })

  // Get single pipeline with stages and stats
  app.get('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('pipelines', 'read')],
    handler: pipelineController.getPipeline.bind(pipelineController),
  })

  // Create pipeline
  app.post('/', {
    preHandler: [authenticate, requireTenant, requirePermission('pipelines', 'create')],
    handler: pipelineController.createPipeline.bind(pipelineController),
  })

  // Update pipeline
  app.patch('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('pipelines', 'update')],
    handler: pipelineController.updatePipeline.bind(pipelineController),
  })

  // Delete pipeline
  app.delete('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('pipelines', 'delete')],
    handler: pipelineController.deletePipeline.bind(pipelineController),
  })

  // Stage operations
  // Add stage to pipeline
  app.post('/:pipelineId/stages', {
    preHandler: [authenticate, requireTenant, requirePermission('pipelines', 'update')],
    handler: pipelineController.addStage.bind(pipelineController),
  })

  // Update stage
  app.patch('/:pipelineId/stages/:stageId', {
    preHandler: [authenticate, requireTenant, requirePermission('pipelines', 'update')],
    handler: pipelineController.updateStage.bind(pipelineController),
  })

  // Delete stage
  app.delete('/:pipelineId/stages/:stageId', {
    preHandler: [authenticate, requireTenant, requirePermission('pipelines', 'update')],
    handler: pipelineController.deleteStage.bind(pipelineController),
  })

  // Reorder all stages
  app.put('/:pipelineId/stages/reorder', {
    preHandler: [authenticate, requireTenant, requirePermission('pipelines', 'update')],
    handler: pipelineController.reorderStages.bind(pipelineController),
  })
}
