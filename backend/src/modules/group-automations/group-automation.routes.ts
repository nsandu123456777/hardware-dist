/**
 * Group Automation Routes
 *
 * API routes for group-based automation management.
 */

import type { FastifyInstance } from 'fastify'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { requirePermission } from '../../middleware/requirePermission.js'
import { GroupAutomationService } from './group-automation.service.js'
import { GroupAutomationController } from './group-automation.controller.js'

export default async function groupAutomationRoutes(app: FastifyInstance) {
  const groupAutomationService = new GroupAutomationService()
  const groupAutomationController = new GroupAutomationController(groupAutomationService)

  // All routes require authentication, tenant context, and appropriate permissions
  const basePreHandler = [authenticate, requireTenant]

  // ============================================================================
  // CRUD Routes
  // ============================================================================

  /**
   * GET /group-automations
   * List automations with optional filters
   */
  app.get('/', {
    preHandler: [...basePreHandler, requirePermission('contacts', 'read')],
    handler: groupAutomationController.listAutomations.bind(groupAutomationController),
  })

  /**
   * GET /group-automations/stats
   * Get automation statistics (must be before /:automationId)
   */
  app.get('/stats', {
    preHandler: [...basePreHandler, requirePermission('contacts', 'read')],
    handler: groupAutomationController.getStats.bind(groupAutomationController),
  })

  /**
   * GET /group-automations/:automationId
   * Get a specific automation
   */
  app.get('/:automationId', {
    preHandler: [...basePreHandler, requirePermission('contacts', 'read')],
    handler: groupAutomationController.getAutomation.bind(groupAutomationController),
  })

  /**
   * POST /group-automations
   * Create a new automation
   */
  app.post('/', {
    preHandler: [...basePreHandler, requirePermission('contacts', 'create')],
    handler: groupAutomationController.createAutomation.bind(groupAutomationController),
  })

  /**
   * PATCH /group-automations/:automationId
   * Update an existing automation
   */
  app.patch('/:automationId', {
    preHandler: [...basePreHandler, requirePermission('contacts', 'update')],
    handler: groupAutomationController.updateAutomation.bind(groupAutomationController),
  })

  /**
   * DELETE /group-automations/:automationId
   * Delete an automation
   */
  app.delete('/:automationId', {
    preHandler: [...basePreHandler, requirePermission('contacts', 'delete')],
    handler: groupAutomationController.deleteAutomation.bind(groupAutomationController),
  })

  // ============================================================================
  // Execution Log Routes
  // ============================================================================

  /**
   * GET /group-automations/:automationId/executions
   * List execution logs for an automation
   */
  app.get('/:automationId/executions', {
    preHandler: [...basePreHandler, requirePermission('contacts', 'read')],
    handler: groupAutomationController.listExecutions.bind(groupAutomationController),
  })
}
