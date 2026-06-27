import type { FastifyInstance } from 'fastify'
import { DealService } from './deal.service.js'
import { DealController } from './deal.controller.js'
import { dealAnalyticsController } from './deal-analytics.controller.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { requirePermission } from '../../middleware/requirePermission.js'
import { dealNestedFIProductRoutes } from '../automotive/fi/index.js'

export default async function dealRoutes(app: FastifyInstance) {
  const dealService = new DealService()
  const dealController = new DealController(dealService)

  // All routes require authentication and tenant context

  // ============================================================================
  // Analytics Routes (must come before /:id to avoid route conflicts)
  // ============================================================================

  // Get full analytics dashboard
  app.get('/analytics/dashboard', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'read')],
    handler: dealAnalyticsController.getDashboard.bind(dealAnalyticsController),
  })

  // Get just KPIs (lighter endpoint)
  app.get('/analytics/kpis', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'read')],
    handler: dealAnalyticsController.getKPIs.bind(dealAnalyticsController),
  })

  // Get time series data for charts
  app.get('/analytics/time-series', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'read')],
    handler: dealAnalyticsController.getTimeSeries.bind(dealAnalyticsController),
  })

  // ============================================================================
  // Standard Deal Routes
  // ============================================================================

  // List deals with filters
  app.get('/', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'read')],
    handler: dealController.listDeals.bind(dealController),
  })

  // Get kanban view (must come before /:id routes)
  app.get('/kanban', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'read')],
    handler: dealController.getKanban.bind(dealController),
  })

  // Get single deal
  app.get('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'read')],
    handler: dealController.getDeal.bind(dealController),
  })

  // Get deal stage history
  app.get('/:id/history', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'read')],
    handler: dealController.getDealHistory.bind(dealController),
  })

  // Get unified deal timeline (activities, stage changes, quote events)
  app.get('/:id/timeline', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'read')],
    handler: dealController.getDealTimeline.bind(dealController),
  })

  // Create deal
  app.post('/', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'create')],
    handler: dealController.createDeal.bind(dealController),
  })

  // Update deal
  app.patch('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'update')],
    handler: dealController.updateDeal.bind(dealController),
  })

  // Move deal to new stage
  app.patch('/:id/stage', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'update')],
    handler: dealController.moveDealStage.bind(dealController),
  })

  // Mark deal as won/lost
  app.patch('/:id/outcome', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'update')],
    handler: dealController.markDealOutcome.bind(dealController),
  })

  // Delete deal
  app.delete('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'delete')],
    handler: dealController.deleteDeal.bind(dealController),
  })

  // Link vehicle to deal
  app.post('/:id/vehicle', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'update')],
    handler: dealController.linkVehicle.bind(dealController),
  })

  // Unlink vehicle from deal
  app.delete('/:id/vehicle', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'update')],
    handler: dealController.unlinkVehicle.bind(dealController),
  })

  // Link trade-in to deal
  app.post('/:id/trade-in', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'update')],
    handler: dealController.linkTradeIn.bind(dealController),
  })

  // Unlink trade-in from deal
  app.delete('/:id/trade-in/:tradeInId', {
    preHandler: [authenticate, requireTenant, requirePermission('deals', 'update')],
    handler: dealController.unlinkTradeIn.bind(dealController),
  })

  // F&I Products nested under deals
  // GET /deals/:dealId/fi-products - Get all F&I products for a deal
  // POST /deals/:dealId/fi-products - Add F&I product to a deal
  await app.register(
    async (fiApp) => {
      fiApp.addHook('preHandler', authenticate)
      fiApp.addHook('preHandler', requireTenant)
      fiApp.addHook('preHandler', requirePermission('deals', 'update'))
      await fiApp.register(dealNestedFIProductRoutes)
    },
    { prefix: '/:dealId/fi-products' }
  )
}
