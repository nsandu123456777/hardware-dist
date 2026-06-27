import type { FastifyInstance } from 'fastify'
import { TradeInService } from './trade-in.service.js'
import { TradeInController } from './trade-in.controller.js'
import { tradeInAnalyticsController } from './trade-in-analytics.controller.js'
import tradeInMediaRoutes from '../trade-in-media/trade-in-media.routes.js'

export default async function tradeInRoutes(app: FastifyInstance) {
  const tradeInService = new TradeInService()
  const tradeInController = new TradeInController(tradeInService)

  // ============================================
  // Analytics Routes (must come before /:id)
  // ============================================

  // Full analytics dashboard
  app.get('/analytics/dashboard', {
    handler: tradeInAnalyticsController.getDashboard.bind(tradeInAnalyticsController),
  })

  // KPIs only
  app.get('/analytics/kpis', {
    handler: tradeInAnalyticsController.getKPIs.bind(tradeInAnalyticsController),
  })

  // Time series only
  app.get('/analytics/time-series', {
    handler: tradeInAnalyticsController.getTimeSeries.bind(tradeInAnalyticsController),
  })

  // ============================================
  // Overview Route (Action-Based Dashboard)
  // ============================================

  // Get action-based overview (must come before /:id)
  app.get('/overview', {
    handler: tradeInController.getOverview.bind(tradeInController),
  })

  // List trade-ins
  app.get('/', {
    handler: tradeInController.list.bind(tradeInController),
  })

  // List available trade-ins for deal linking (must come before /:id)
  app.get('/available', {
    handler: tradeInController.listAvailableForDeal.bind(tradeInController),
  })

  // Get single trade-in
  app.get('/:id', {
    handler: tradeInController.getById.bind(tradeInController),
  })

  // Create trade-in
  app.post('/', {
    handler: tradeInController.create.bind(tradeInController),
  })

  // Update trade-in
  app.patch('/:id', {
    handler: tradeInController.update.bind(tradeInController),
  })

  // Update trade-in status (status transition endpoint)
  app.patch('/:id/status', {
    handler: tradeInController.updateStatus.bind(tradeInController),
  })

  // Delete trade-in
  app.delete('/:id', {
    handler: tradeInController.delete.bind(tradeInController),
  })

  // Approval workflow routes
  app.post('/:id/request-approval', {
    handler: tradeInController.requestApproval.bind(tradeInController),
  })

  app.post('/:id/approve', {
    handler: tradeInController.approve.bind(tradeInController),
  })

  app.post('/:id/reject', {
    handler: tradeInController.reject.bind(tradeInController),
  })

  // Conversion endpoint
  app.post('/:id/convert', {
    handler: tradeInController.convert.bind(tradeInController),
  })

  // ============================================
  // Finance/Settlement Routes (Phase 1)
  // ============================================

  // Update finance info (outstanding finance, lien holder)
  app.patch('/:id/finance', {
    handler: tradeInController.updateFinanceInfo.bind(tradeInController),
  })

  // Update settlement info
  app.patch('/:id/settlement', {
    handler: tradeInController.updateSettlementInfo.bind(tradeInController),
  })

  // Clearance workflow
  app.post('/:id/clearance/request', {
    handler: tradeInController.requestClearance.bind(tradeInController),
  })

  app.post('/:id/clearance/receive', {
    handler: tradeInController.receiveClearance.bind(tradeInController),
  })

  app.post('/:id/clearance/complete', {
    handler: tradeInController.completeClearance.bind(tradeInController),
  })

  // ============================================
  // Activity Routes (Phase 2)
  // ============================================

  // Add comment to activity log
  app.post('/:id/comments', {
    handler: tradeInController.addComment.bind(tradeInController),
  })

  // Get full activity history
  app.get('/:id/activities', {
    handler: tradeInController.getActivities.bind(tradeInController),
  })

  // Register media routes under trade-ins prefix
  await app.register(tradeInMediaRoutes)
}
