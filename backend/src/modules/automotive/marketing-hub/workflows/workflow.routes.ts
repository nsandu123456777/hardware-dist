/**
 * Marketing Workflow Routes
 * API routes for workflow management
 */

import type { FastifyInstance } from 'fastify'
import { WorkflowController } from './workflow.controller.js'

/**
 * Register workflow routes
 * All routes require authentication and tenant context
 */
export default async function workflowRoutes(app: FastifyInstance) {
  const controller = new WorkflowController()

  // ============================================
  // WORKFLOW CRUD ENDPOINTS
  // ============================================

  // List workflows with filtering and pagination
  app.get('/', {
    handler: controller.list.bind(controller),
  })

  // Create a new workflow
  app.post('/', {
    handler: controller.create.bind(controller),
  })

  // Create workflow from insight
  app.post('/from-insight/:insightId', {
    handler: controller.createFromInsight.bind(controller),
  })

  // Get specific workflow
  app.get('/:id', {
    handler: controller.getById.bind(controller),
  })

  // Update workflow
  app.patch('/:id', {
    handler: controller.update.bind(controller),
  })

  // Delete (archive) workflow
  app.delete('/:id', {
    handler: controller.delete.bind(controller),
  })

  // ============================================
  // WORKFLOW ACTION ENDPOINTS
  // ============================================

  // Activate workflow
  app.post('/:id/activate', {
    handler: controller.activate.bind(controller),
  })

  // Pause workflow
  app.post('/:id/pause', {
    handler: controller.pause.bind(controller),
  })

  // Duplicate workflow
  app.post('/:id/duplicate', {
    handler: controller.duplicate.bind(controller),
  })

  // Execute workflow (manual trigger)
  app.post('/:id/execute', {
    handler: controller.execute.bind(controller),
  })

  // ============================================
  // EXECUTION ENDPOINTS
  // ============================================

  // List workflow executions
  app.get('/executions', {
    handler: controller.listExecutions.bind(controller),
  })

  // Get specific execution
  app.get('/executions/:id', {
    handler: controller.getExecutionById.bind(controller),
  })
}
