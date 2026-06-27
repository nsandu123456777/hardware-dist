/**
 * Chatwoot Routes
 *
 * API routes for Chatwoot connection management.
 * All routes require authentication and tenant context.
 */

import type { FastifyInstance } from 'fastify'
import { chatwootController } from './chatwoot.controller.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'

export default async function chatwootRoutes(app: FastifyInstance) {
  // All routes require authentication and tenant context

  // ============================================
  // Connection Routes
  // ============================================

  // Test connection credentials (before creating)
  app.post('/connections/test', {
    preHandler: [authenticate, requireTenant],
    handler: chatwootController.testConnection.bind(chatwootController),
  })

  // List all connections
  app.get('/connections', {
    preHandler: [authenticate, requireTenant],
    handler: chatwootController.listConnections.bind(chatwootController),
  })

  // Create new connection
  app.post('/connections', {
    preHandler: [authenticate, requireTenant],
    handler: chatwootController.createConnection.bind(chatwootController),
  })

  // Get single connection
  app.get('/connections/:id', {
    preHandler: [authenticate, requireTenant],
    handler: chatwootController.getConnection.bind(chatwootController),
  })

  // Update connection
  app.patch('/connections/:id', {
    preHandler: [authenticate, requireTenant],
    handler: chatwootController.updateConnection.bind(chatwootController),
  })

  // Delete connection
  app.delete('/connections/:id', {
    preHandler: [authenticate, requireTenant],
    handler: chatwootController.deleteConnection.bind(chatwootController),
  })

  // Sync connection inboxes
  app.post('/connections/:id/sync', {
    preHandler: [authenticate, requireTenant],
    handler: chatwootController.syncConnection.bind(chatwootController),
  })

  // Reconnect errored connection
  app.post('/connections/:id/reconnect', {
    preHandler: [authenticate, requireTenant],
    handler: chatwootController.reconnectConnection.bind(chatwootController),
  })

  // ============================================
  // Inbox Routes
  // ============================================

  // List inboxes for a connection
  app.get('/connections/:id/inboxes', {
    preHandler: [authenticate, requireTenant],
    handler: chatwootController.listInboxes.bind(chatwootController),
  })

  // Update inbox settings
  app.patch('/connections/:connectionId/inboxes/:inboxId', {
    preHandler: [authenticate, requireTenant],
    handler: chatwootController.updateInbox.bind(chatwootController),
  })

  // Get all available inboxes across connections
  app.get('/inboxes', {
    preHandler: [authenticate, requireTenant],
    handler: chatwootController.getAvailableInboxes.bind(chatwootController),
  })
}
