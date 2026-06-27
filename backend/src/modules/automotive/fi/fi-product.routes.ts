import type { FastifyInstance } from 'fastify'
import { FIProductService } from './fi-product.service.js'
import { FIProductController } from './fi-product.controller.js'

export default async function fiProductRoutes(app: FastifyInstance) {
  const service = new FIProductService()
  const controller = new FIProductController(service)

  // Get products available for sale at a branch (with effective pricing)
  app.get('/for-sale', {
    handler: controller.getForSale.bind(controller),
  })

  // List products with pagination
  app.get('/', {
    handler: controller.list.bind(controller),
  })

  // Get single product
  app.get('/:id', {
    handler: controller.getById.bind(controller),
  })

  // Create product
  app.post('/', {
    handler: controller.create.bind(controller),
  })

  // Update product
  app.patch('/:id', {
    handler: controller.update.bind(controller),
  })

  // Delete product
  app.delete('/:id', {
    handler: controller.delete.bind(controller),
  })

  // ============================================================================
  // Branch Overrides
  // ============================================================================

  // Get all branch overrides for a product
  app.get('/:id/branch-overrides', {
    handler: controller.getBranchOverrides.bind(controller),
  })

  // Create branch override
  app.post('/:id/branch-overrides', {
    handler: controller.createBranchOverride.bind(controller),
  })

  // Update branch override
  app.patch('/:id/branch-overrides/:overrideId', {
    handler: controller.updateBranchOverride.bind(controller),
  })

  // Delete branch override
  app.delete('/:id/branch-overrides/:overrideId', {
    handler: controller.deleteBranchOverride.bind(controller),
  })
}
