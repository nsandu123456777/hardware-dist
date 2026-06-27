/**
 * Direct Message Routes
 *
 * REST API endpoints for direct messages and group chats.
 */

import type { FastifyInstance } from 'fastify'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { directMessageController } from './direct-message.controller.js'

export async function directMessageRoutes(fastify: FastifyInstance) {
  // All routes require authentication and tenant context
  fastify.addHook('preHandler', authenticate)
  fastify.addHook('preHandler', requireTenant)

  // ============ Conversation Routes ============

  // List all conversations for current user
  fastify.get('/', directMessageController.listConversations.bind(directMessageController))

  // Create a new conversation (1:1 or group)
  fastify.post('/', directMessageController.createConversation.bind(directMessageController))

  // Get a single conversation
  fastify.get('/:conversationId', directMessageController.getConversation.bind(directMessageController))

  // Add participants to a group chat
  fastify.post('/:conversationId/participants', directMessageController.addParticipants.bind(directMessageController))

  // Leave a group chat
  fastify.post('/:conversationId/leave', directMessageController.leaveConversation.bind(directMessageController))

  // Mark conversation as read
  fastify.post('/:conversationId/read', directMessageController.markAsRead.bind(directMessageController))

  // ============ Message Routes ============

  // Get messages for a conversation
  fastify.get('/:conversationId/messages', directMessageController.getMessages.bind(directMessageController))

  // Send a message
  fastify.post('/:conversationId/messages', directMessageController.sendMessage.bind(directMessageController))

  // Edit a message
  fastify.put('/:conversationId/messages/:messageId', directMessageController.editMessage.bind(directMessageController))

  // Delete a message
  fastify.delete(
    '/:conversationId/messages/:messageId',
    directMessageController.deleteMessage.bind(directMessageController)
  )
}
