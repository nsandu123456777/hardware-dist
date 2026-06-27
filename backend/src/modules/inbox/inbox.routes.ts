import type { FastifyInstance, FastifyRequest } from 'fastify'
import rateLimit from '@fastify/rate-limit'
import { inboxController } from './inbox.controller.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { requirePermission } from '../../middleware/requirePermission.js'
import copilotRoutes from '../automotive/copilot/copilot.routes.js'

// Rate limit for upload URL generation
const UPLOAD_RATE_LIMIT_MAX = 10 // 10 requests per minute per user

export default async function inboxRoutes(app: FastifyInstance) {
  // Register rate limiting for inbox routes
  await app.register(rateLimit, {
    global: false, // Only apply to routes with rateLimit config
    max: UPLOAD_RATE_LIMIT_MAX,
    timeWindow: '1 minute',
  })

  // All routes require authentication and tenant context

  // Get inbox stats
  app.get('/stats', {
    preHandler: [authenticate, requireTenant],
    handler: inboxController.getStats.bind(inboxController),
  })

  // Get available email connections for inbox
  app.get('/email-connections', {
    preHandler: [authenticate, requireTenant],
    handler: inboxController.getEmailConnections.bind(inboxController),
  })

  // Get available channels for composing new conversations
  app.get('/available-channels', {
    preHandler: [authenticate, requireTenant, requirePermission('inbox', 'read')],
    handler: inboxController.getAvailableChannels.bind(inboxController),
  })

  // List conversations
  app.get('/conversations', {
    preHandler: [authenticate, requireTenant],
    handler: inboxController.listConversations.bind(inboxController),
  })

  // Create conversation
  app.post('/conversations', {
    preHandler: [authenticate, requireTenant],
    handler: inboxController.createConversation.bind(inboxController),
  })

  // Get single conversation with messages
  app.get('/conversations/:id', {
    preHandler: [authenticate, requireTenant],
    handler: inboxController.getConversation.bind(inboxController),
  })

  // Update conversation (status, assignedTo)
  app.patch('/conversations/:id', {
    preHandler: [authenticate, requireTenant],
    handler: inboxController.updateConversation.bind(inboxController),
  })

  // Delete conversation
  app.delete('/conversations/:id', {
    preHandler: [authenticate, requireTenant],
    handler: inboxController.deleteConversation.bind(inboxController),
  })

  // Send message in conversation
  app.post('/conversations/:id/messages', {
    preHandler: [authenticate, requireTenant],
    handler: inboxController.sendMessage.bind(inboxController),
  })

  // Delete message in conversation
  app.delete('/conversations/:conversationId/messages/:messageId', {
    preHandler: [authenticate, requireTenant],
    handler: inboxController.deleteMessage.bind(inboxController),
  })

  // Undo message deletion
  app.post('/conversations/:conversationId/messages/:messageId/undo-delete', {
    preHandler: [authenticate, requireTenant],
    handler: inboxController.undoDeleteMessage.bind(inboxController),
  })

  // Set tags for conversation
  app.patch('/conversations/:id/tags', {
    preHandler: [authenticate, requireTenant],
    handler: inboxController.setConversationTags.bind(inboxController),
  })

  // Get presigned upload URL for attachments
  app.post('/upload-url', {
    preHandler: [authenticate, requireTenant],
    config: {
      rateLimit: {
        max: UPLOAD_RATE_LIMIT_MAX,
        timeWindow: '1 minute',
        keyGenerator: (request: FastifyRequest) => {
          return `inbox:upload:${request.userId}`
        },
      },
    },
    handler: inboxController.getUploadUrl.bind(inboxController),
  })

  // Link contact to conversation
  app.post('/conversations/:conversationId/link-contact', {
    preHandler: [authenticate, requireTenant, requirePermission('inbox', 'update')],
    handler: inboxController.linkContact.bind(inboxController),
  })

  // Unlink contact from conversation
  app.delete('/conversations/:conversationId/link-contact', {
    preHandler: [authenticate, requireTenant, requirePermission('inbox', 'update')],
    handler: inboxController.unlinkContact.bind(inboxController),
  })

  // Get channels where contact has conversations
  app.get('/contacts/:contactId/channels', {
    preHandler: [authenticate, requireTenant, requirePermission('inbox', 'read')],
    handler: inboxController.getContactChannels.bind(inboxController),
  })

  // === Classification endpoints ===

  // Get classification for a conversation
  app.get('/conversations/:id/classification', {
    preHandler: [authenticate, requireTenant, requirePermission('inbox', 'read')],
    handler: inboxController.getClassification.bind(inboxController),
  })

  // Manually trigger classification for a conversation
  app.post('/conversations/:id/classify', {
    preHandler: [authenticate, requireTenant, requirePermission('inbox', 'update')],
    handler: inboxController.classifyConversation.bind(inboxController),
  })

  // === AI Co-pilot endpoints ===
  await app.register(copilotRoutes)

  // === Scheduled Messages endpoints ===

  // List scheduled messages
  app.get('/scheduled-messages', {
    preHandler: [authenticate, requireTenant, requirePermission('inbox', 'read')],
    handler: inboxController.listScheduledMessages.bind(inboxController),
  })

  // Create scheduled message
  app.post('/scheduled-messages', {
    preHandler: [authenticate, requireTenant, requirePermission('inbox', 'create')],
    handler: inboxController.createScheduledMessage.bind(inboxController),
  })

  // Get single scheduled message
  app.get('/scheduled-messages/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('inbox', 'read')],
    handler: inboxController.getScheduledMessage.bind(inboxController),
  })

  // Cancel scheduled message
  app.delete('/scheduled-messages/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('inbox', 'delete')],
    handler: inboxController.cancelScheduledMessage.bind(inboxController),
  })
}
