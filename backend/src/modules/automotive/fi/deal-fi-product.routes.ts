import type { FastifyInstance } from 'fastify'
import { DealFIProductService } from './deal-fi-product.service.js'
import { DealFIProductController } from './deal-fi-product.controller.js'

export default async function dealFIProductRoutes(app: FastifyInstance) {
  const service = new DealFIProductService()
  const controller = new DealFIProductController(service)

  // List all deal F&I products (with filters)
  app.get('/', {
    handler: controller.list.bind(controller),
  })

  // Get single deal F&I product
  app.get('/:id', {
    handler: controller.getById.bind(controller),
  })

  // Update deal F&I product
  app.patch('/:id', {
    handler: controller.update.bind(controller),
  })

  // Remove deal F&I product (only if QUOTED)
  app.delete('/:id', {
    handler: controller.remove.bind(controller),
  })

  // ============================================================================
  // Status Transitions
  // ============================================================================

  // Mark as sold
  app.post('/:id/sell', {
    handler: controller.markAsSold.bind(controller),
  })

  // Mark as funded
  app.post('/:id/fund', {
    handler: controller.markAsFunded.bind(controller),
  })

  // Mark as active
  app.post('/:id/activate', {
    handler: controller.markAsActive.bind(controller),
  })

  // Cancel
  app.post('/:id/cancel', {
    handler: controller.cancel.bind(controller),
  })

  // Chargeback
  app.post('/:id/chargeback', {
    handler: controller.chargeback.bind(controller),
  })

  // ============================================================================
  // Commission Management
  // ============================================================================

  // Update commission status
  app.patch('/:id/commission', {
    handler: controller.updateCommissionStatus.bind(controller),
  })
}

// ============================================================================
// Deal-nested routes (mounted under /deals/:dealId/fi-products)
// ============================================================================

export async function dealNestedFIProductRoutes(app: FastifyInstance) {
  const service = new DealFIProductService()
  const controller = new DealFIProductController(service)

  // Get all F&I products for a deal (F&I menu)
  app.get('/', {
    handler: controller.getByDeal.bind(controller),
  })

  // Add F&I product to deal
  app.post('/', {
    handler: controller.addToDeal.bind(controller),
  })
}
