/**
 * Dynamic Group Routes
 *
 * REST API endpoints for dynamic groups (corporate-only feature).
 */

import type { FastifyInstance } from 'fastify'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { dynamicGroupController } from './dynamic-group.controller.js'

export async function dynamicGroupRoutes(fastify: FastifyInstance) {
  // All routes require authentication and tenant context
  fastify.addHook('preHandler', authenticate)
  fastify.addHook('preHandler', requireTenant)

  // ============ Group Routes ============

  // List all dynamic groups
  fastify.get('/', dynamicGroupController.listGroups.bind(dynamicGroupController))

  // Preview filter results (corporate only)
  fastify.post('/preview', dynamicGroupController.previewFilter.bind(dynamicGroupController))

  // Create a new dynamic group (corporate only)
  fastify.post('/', dynamicGroupController.createGroup.bind(dynamicGroupController))

  // Get a single dynamic group
  fastify.get('/:groupId', dynamicGroupController.getGroup.bind(dynamicGroupController))

  // Update a dynamic group (corporate only)
  fastify.patch('/:groupId', dynamicGroupController.updateGroup.bind(dynamicGroupController))

  // Delete a dynamic group (corporate only)
  fastify.delete('/:groupId', dynamicGroupController.deleteGroup.bind(dynamicGroupController))

  // Manually sync group members (corporate only)
  fastify.post('/:groupId/sync', dynamicGroupController.syncMembers.bind(dynamicGroupController))

  // Mark group as read
  fastify.post('/:groupId/read', dynamicGroupController.markAsRead.bind(dynamicGroupController))

  // ============ Message Routes ============

  // Get messages for a group
  fastify.get('/:groupId/messages', dynamicGroupController.getMessages.bind(dynamicGroupController))

  // Send a message
  fastify.post('/:groupId/messages', dynamicGroupController.sendMessage.bind(dynamicGroupController))

  // Delete a message
  fastify.delete('/:groupId/messages/:messageId', dynamicGroupController.deleteMessage.bind(dynamicGroupController))
}
