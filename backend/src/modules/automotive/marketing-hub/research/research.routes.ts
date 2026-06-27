/**
 * Research Routes
 * API routes for research agent management
 */

import type { FastifyInstance } from 'fastify'
import { ResearchController } from './research.controller.js'

/**
 * Register research routes
 * All routes require authentication and tenant context
 */
export default async function researchRoutes(app: FastifyInstance) {
  const controller = new ResearchController()

  // ============================================
  // AGENT ENDPOINTS
  // ============================================

  // List all available agents
  app.get('/agents', {
    handler: controller.listAgents.bind(controller),
  })

  // Get specific agent metadata
  app.get('/agents/:agentId', {
    handler: controller.getAgent.bind(controller),
  })

  // Trigger agent run
  app.post('/agents/:agentId/run', {
    handler: controller.runAgent.bind(controller),
  })

  // Get agent run history
  app.get('/agents/:agentId/runs', {
    handler: controller.getAgentRuns.bind(controller),
  })

  // ============================================
  // RUN ENDPOINTS
  // ============================================

  // Trigger all agents
  app.post('/run-all', {
    handler: controller.runAllAgents.bind(controller),
  })

  // Get all runs (across all agents)
  app.get('/runs', {
    handler: controller.getAllRuns.bind(controller),
  })

  // Get specific run
  app.get('/runs/:runId', {
    handler: controller.getRun.bind(controller),
  })

  // ============================================
  // STATS ENDPOINTS
  // ============================================

  // Get research statistics
  app.get('/stats', {
    handler: controller.getStats.bind(controller),
  })

  // ============================================
  // MARKET INTELLIGENCE ENDPOINTS
  // ============================================

  // Get market comparison for a vehicle
  app.get('/market/vehicles/:vehicleId/comparison', {
    handler: controller.getVehicleComparison.bind(controller),
  })

  // Get market comparison history for a vehicle
  app.get('/market/vehicles/:vehicleId/comparison/history', {
    handler: controller.getVehicleComparisonHistory.bind(controller),
  })

  // Trigger market scan for a specific vehicle
  app.post('/market/vehicles/:vehicleId/scan', {
    handler: controller.scanVehicle.bind(controller),
  })

  // Get market intelligence statistics
  app.get('/market/stats', {
    handler: controller.getMarketStats.bind(controller),
  })
}
