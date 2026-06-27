import type { FastifyInstance } from 'fastify'
import { requirePermission } from '../../../middleware/requirePermission.js'
import { PartService } from './part.service.js'
import { PartController } from './part.controller.js'

export default async function partRoutes(app: FastifyInstance): Promise<void> {
  const partService = new PartService()
  const partController = new PartController(partService)

  // List parts
  app.get('/', {
    preHandler: [requirePermission('parts', 'read')],
    handler: partController.list.bind(partController),
  })

  // Get inventory summary
  app.get('/summary', {
    preHandler: [requirePermission('parts', 'read')],
    handler: partController.getSummary.bind(partController),
  })

  // Get reorder list (parts below min stock level)
  app.get('/reorder', {
    preHandler: [requirePermission('parts', 'read')],
    handler: partController.getReorderList.bind(partController),
  })

  // Get distinct brands (for filters)
  app.get('/brands', {
    preHandler: [requirePermission('parts', 'read')],
    handler: partController.getBrands.bind(partController),
  })

  // Get distinct part types (for filters)
  app.get('/types', {
    preHandler: [requirePermission('parts', 'read')],
    handler: partController.getPartTypes.bind(partController),
  })

  // Get models for a brand (for filters)
  app.get('/brands/:brand/models', {
    preHandler: [requirePermission('parts', 'read')],
    handler: partController.getModelsForBrand.bind(partController),
  })

  // Get single part
  app.get('/:id', {
    preHandler: [requirePermission('parts', 'read')],
    handler: partController.getById.bind(partController),
  })

  // Create part (add to inventory)
  app.post('/', {
    preHandler: [requirePermission('parts', 'create')],
    handler: partController.create.bind(partController),
  })

  // Update part details
  app.patch('/:id', {
    preHandler: [requirePermission('parts', 'update')],
    handler: partController.update.bind(partController),
  })

  // Update part status
  app.patch('/:id/status', {
    preHandler: [requirePermission('parts', 'update')],
    handler: partController.updateStatus.bind(partController),
  })

  // Adjust stock level (inventory counts, corrections)
  app.post('/:id/stock', {
    preHandler: [requirePermission('parts', 'adjust')],
    handler: partController.adjustStock.bind(partController),
  })

  // Delete part
  app.delete('/:id', {
    preHandler: [requirePermission('parts', 'delete')],
    handler: partController.delete.bind(partController),
  })
}
