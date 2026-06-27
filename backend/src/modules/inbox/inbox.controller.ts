import type { FastifyRequest, FastifyReply } from 'fastify'
import { inboxService } from './inbox.service.js'
import { inboxEmailBridge } from './email-bridge.service.js'
import {
  createConversationSchema,
  updateConversationSchema,
  listConversationsQuerySchema,
  createMessageSchema,
  conversationParamsSchema,
  uploadUrlSchema,
  linkContactInputSchema,
  createScheduledMessageSchema,
  listScheduledMessagesQuerySchema,
  scheduledMessageParamsSchema,
  type CreateConversationInput,
  type UpdateConversationInput,
  type CreateMessageInput,
  type UploadUrlInput,
  type LinkContactInput,
  type ConversationChannel,
} from './inbox.schema.js'
import { success, created, badRequest, notFound, forbidden, paginated } from '../../utils/response.js'
import { getUploadUrl, isStorageConfigured } from '../../services/storage.service.js'
import { InboxTagService } from '../inbox-tags/inbox-tag.service.js'
import { applyTagsToConversationSchema } from '../inbox-tags/inbox-tag.schema.js'
import { channelService } from '../channels/channel.service.js'
import { prisma } from '../../config/index.js'

export class InboxController {
  /**
   * GET /inbox/conversations
   * List conversations with pagination and filtering
   * Applies branch-level access control based on user's TenantUserContext
   */
  async listConversations(request: FastifyRequest<{ Querystring: Record<string, string> }>, reply: FastifyReply) {
    const parseResult = listConversationsQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    const userId = request.userId!
    const tenantUser = request.tenantUser ?? null
    const result = await inboxService.listConversations(tenantId, userId, parseResult.data, tenantUser)

    // Use paginated response helper if meta exists (cursor), otherwise success (offset)
    if ('meta' in result && result.meta) {
      return paginated(reply, result.conversations, result.meta)
    }
    return success(reply, result)
  }

  /**
   * GET /inbox/conversations/:id
   * Get a single conversation with all messages
   */
  async getConversation(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = conversationParamsSchema.safeParse(request.params)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid conversation ID')
    }

    const tenantId = request.tenantId!
    const userId = request.userId!
    try {
      const conversation = await inboxService.getConversation(tenantId, userId, request.params.id)
      return success(reply, { conversation })
    } catch (error) {
      return notFound(reply, 'Conversation not found')
    }
  }

  /**
   * POST /inbox/conversations
   * Create a new conversation
   */
  async createConversation(request: FastifyRequest<{ Body: CreateConversationInput }>, reply: FastifyReply) {
    const parseResult = createConversationSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    const userId = request.userId!
    const conversation = await inboxService.createConversation(tenantId, userId, parseResult.data)
    return created(reply, { conversation })
  }

  /**
   * PATCH /inbox/conversations/:id
   * Update a conversation (status, assignedTo, subject)
   */
  async updateConversation(
    request: FastifyRequest<{ Params: { id: string }; Body: UpdateConversationInput }>,
    reply: FastifyReply
  ) {
    const paramsResult = conversationParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid conversation ID')
    }

    const parseResult = updateConversationSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    const userId = request.userId!
    try {
      const conversation = await inboxService.updateConversation(tenantId, userId, request.params.id, parseResult.data)
      return success(reply, { conversation })
    } catch (error) {
      return notFound(reply, 'Conversation not found')
    }
  }

  /**
   * POST /inbox/conversations/:id/messages
   * Send a new message in a conversation
   */
  async sendMessage(
    request: FastifyRequest<{ Params: { id: string }; Body: CreateMessageInput }>,
    reply: FastifyReply
  ) {
    const paramsResult = conversationParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid conversation ID')
    }

    const parseResult = createMessageSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    const userId = request.userId!
    try {
      const message = await inboxService.sendMessage(tenantId, userId, request.params.id, parseResult.data)
      return created(reply, { message })
    } catch (error) {
      return notFound(reply, 'Conversation not found')
    }
  }

  /**
   * DELETE /inbox/conversations/:id
   * Delete a conversation (soft delete)
   */
  async deleteConversation(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const paramsResult = conversationParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid conversation ID')
    }

    const tenantId = request.tenantId!
    const userId = request.userId!
    try {
      await inboxService.deleteConversation(tenantId, request.params.id, userId)
      return success(reply, { message: 'Conversation deleted successfully' })
    } catch (error) {
      return notFound(reply, 'Conversation not found')
    }
  }

  /**
   * DELETE /inbox/conversations/:conversationId/messages/:messageId
   * Delete a message (soft delete)
   */
  async deleteMessage(
    request: FastifyRequest<{ Params: { conversationId: string; messageId: string } }>,
    reply: FastifyReply
  ) {
    const { conversationId, messageId } = request.params
    const tenantId = request.tenantId!
    const userId = request.userId!

    // Check if user is admin
    const isAdmin = (request as any).permissions?.includes('inbox:admin') ?? false

    try {
      await inboxService.deleteMessage(tenantId, userId, messageId, isAdmin)
      return success(reply, { message: 'Message deleted successfully' })
    } catch (error: any) {
      if (error.message === 'Cannot delete this message') {
        return forbidden(reply, error.message)
      }
      return notFound(reply, 'Message not found')
    }
  }

  /**
   * POST /inbox/conversations/:conversationId/messages/:messageId/undo-delete
   * Undo message deletion (within 5s window)
   */
  async undoDeleteMessage(
    request: FastifyRequest<{ Params: { conversationId: string; messageId: string } }>,
    reply: FastifyReply
  ) {
    const { conversationId, messageId } = request.params
    const tenantId = request.tenantId!
    const userId = request.userId!

    try {
      await inboxService.undoDeleteMessage(tenantId, userId, messageId)
      return success(reply, { message: 'Message restored successfully' })
    } catch (error: any) {
      if (error.message === 'Undo window expired') {
        return badRequest(reply, error.message)
      }
      return notFound(reply, 'Message not found or cannot undo')
    }
  }

  /**
   * GET /inbox/stats
   * Get conversation statistics
   */
  async getStats(request: FastifyRequest, reply: FastifyReply) {
    const tenantId = request.tenantId!
    const userId = request.userId!
    const stats = await inboxService.getConversationStats(tenantId, userId)
    return success(reply, { stats })
  }

  /**
   * GET /inbox/email-connections
   * Get available email connections for sending from inbox
   */
  async getEmailConnections(request: FastifyRequest, reply: FastifyReply) {
    const tenantId = request.tenantId!
    const userId = request.userId!
    const connections = await inboxEmailBridge.getAvailableConnections(tenantId, userId)
    return success(reply, { connections })
  }

  /**
   * GET /inbox/available-channels
   * Get available channels for composing new conversations
   * Returns: email (if connections exist), + configured Chatwoot channels
   */
  async getAvailableChannels(request: FastifyRequest, reply: FastifyReply) {
    const tenantId = request.tenantId!
    const userId = request.userId!

    interface AvailableChannel {
      type: ConversationChannel
      name: string
      identifier?: string
      icon: string
    }

    const channels: AvailableChannel[] = []

    // Check for email connections (personal + shared)
    const emailConnections = await prisma.emailConnection.findMany({
      where: {
        tenantId,
        status: 'active',
        OR: [{ userId: null }, { userId }],
      },
      take: 1,
    })

    if (emailConnections.length > 0) {
      channels.push({
        type: 'email',
        name: 'Email',
        icon: 'mail',
      })
    }

    // Get Chatwoot channels
    const chatwootChannels = await channelService.listChannels(tenantId)

    // Icon mapping for channels
    const channelIcons: Record<string, string> = {
      sms: 'message-square',
      whatsapp: 'message-circle',
      chat: 'message-square',
      facebook: 'facebook',
      instagram: 'instagram',
      telegram: 'send',
    }

    for (const ch of chatwootChannels) {
      if (ch.status === 'active') {
        channels.push({
          type: ch.type as ConversationChannel,
          name: ch.name,
          identifier: ch.identifier,
          icon: channelIcons[ch.type] || 'message-square',
        })
      }
    }

    return success(reply, { channels })
  }

  /**
   * POST /inbox/upload-url
   * Get a presigned URL for uploading attachments
   */
  async getUploadUrl(request: FastifyRequest<{ Body: UploadUrlInput }>, reply: FastifyReply) {
    // Check if storage is configured before attempting upload
    if (!isStorageConfigured()) {
      return reply.status(503).send({
        success: false,
        error: 'File uploads are not available',
        message: 'Storage service is not configured',
      })
    }

    const parseResult = uploadUrlSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const { filename, contentType } = parseResult.data
    const tenantId = request.tenantId!

    try {
      // Use inbox-uploads folder with tenant isolation
      const folder = `inbox-uploads/${tenantId}`
      // Team channels use 'internal' context for permissive validation
      const result = await getUploadUrl(filename, contentType, folder, 'internal')

      return success(reply, {
        uploadUrl: result.uploadUrl,
        key: result.key,
        expiresIn: result.expiresIn,
      })
    } catch (error) {
      if (error instanceof Error && error.message.includes('not allowed')) {
        return badRequest(reply, error.message)
      }
      throw error
    }
  }

  /**
   * PATCH /inbox/conversations/:id/tags
   * Set tags for a conversation (replaces all existing tags)
   */
  async setConversationTags(
    request: FastifyRequest<{ Params: { id: string }; Body: Record<string, unknown> }>,
    reply: FastifyReply
  ) {
    const tagService = new InboxTagService()

    const parseResult = applyTagsToConversationSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const { id } = request.params
    const { tagIds } = parseResult.data

    const tags = await tagService.setConversationTags(request, id, tagIds)
    return success(reply, { tags })
  }

  /**
   * POST /inbox/conversations/:conversationId/link-contact
   * Manually link a contact to a conversation
   */
  async linkContact(
    request: FastifyRequest<{
      Params: { conversationId: string }
      Body: LinkContactInput
    }>,
    reply: FastifyReply
  ) {
    const { conversationId } = request.params
    const parseResult = linkContactInputSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const { contactId } = parseResult.data
    const tenantId = request.tenantId!

    try {
      await inboxService.linkContactToConversation(tenantId, conversationId, contactId)
      return success(reply, { success: true })
    } catch (error) {
      if (error instanceof Error) {
        return notFound(reply, error.message)
      }
      throw error
    }
  }

  /**
   * DELETE /inbox/conversations/:conversationId/link-contact
   * Unlink contact from a conversation
   */
  async unlinkContact(request: FastifyRequest<{ Params: { conversationId: string } }>, reply: FastifyReply) {
    const { conversationId } = request.params
    const tenantId = request.tenantId!

    try {
      await inboxService.unlinkContactFromConversation(tenantId, conversationId)
      return success(reply, { success: true })
    } catch (error) {
      if (error instanceof Error) {
        return notFound(reply, error.message)
      }
      throw error
    }
  }

  /**
   * GET /inbox/contacts/:contactId/channels
   * Get distinct channels where contact has conversations
   */
  async getContactChannels(request: FastifyRequest<{ Params: { contactId: string } }>, reply: FastifyReply) {
    const { contactId } = request.params
    const tenantId = request.tenantId!

    const channels = await inboxService.getContactChannels(tenantId, contactId)
    return success(reply, { channels })
  }

  /**
   * GET /inbox/conversations/:id/classification
   * Get AI classification for a conversation
   */
  async getClassification(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const { id: conversationId } = request.params
    const tenantId = request.tenantId!

    try {
      const classification = await inboxService.getConversationClassification(tenantId, conversationId)

      if (!classification) {
        return success(reply, { classification: null, message: 'No classification available' })
      }

      return success(reply, { classification })
    } catch (error) {
      if (error instanceof Error && error.message === 'Conversation not found') {
        return notFound(reply, 'Conversation not found')
      }
      throw error
    }
  }

  /**
   * POST /inbox/conversations/:id/classify
   * Manually trigger AI classification for a conversation
   */
  async classifyConversation(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const { id: conversationId } = request.params
    const tenantId = request.tenantId!

    try {
      const result = await inboxService.classifyConversation(tenantId, conversationId)

      if (!result) {
        return badRequest(reply, 'No inbound messages to classify')
      }

      return success(reply, {
        classification: result,
        message: 'Conversation classified successfully',
      })
    } catch (error) {
      if (error instanceof Error && error.message === 'Conversation not found') {
        return notFound(reply, 'Conversation not found')
      }
      throw error
    }
  }

  // ============================================
  // Scheduled Messages
  // ============================================

  /**
   * POST /inbox/scheduled-messages
   * Create a new scheduled message
   */
  async createScheduledMessage(request: FastifyRequest<{ Body: Record<string, unknown> }>, reply: FastifyReply) {
    const parseResult = createScheduledMessageSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    const userId = request.userId!

    try {
      const scheduledMessage = await inboxService.createScheduledMessage(tenantId, userId, parseResult.data)
      return created(reply, { scheduledMessage })
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'Conversation not found') {
          return notFound(reply, error.message)
        }
        if (error.message === 'Scheduled time must be in the future') {
          return badRequest(reply, error.message)
        }
      }
      throw error
    }
  }

  /**
   * GET /inbox/scheduled-messages
   * List scheduled messages with filters
   */
  async listScheduledMessages(request: FastifyRequest<{ Querystring: Record<string, string> }>, reply: FastifyReply) {
    const parseResult = listScheduledMessagesQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    const userId = request.userId!
    const result = await inboxService.listScheduledMessages(tenantId, userId, parseResult.data)

    return success(reply, result)
  }

  /**
   * GET /inbox/scheduled-messages/:id
   * Get a single scheduled message
   */
  async getScheduledMessage(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = scheduledMessageParamsSchema.safeParse(request.params)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid scheduled message ID')
    }

    const tenantId = request.tenantId!

    try {
      const scheduledMessage = await inboxService.getScheduledMessage(tenantId, request.params.id)
      return success(reply, { scheduledMessage })
    } catch (error) {
      return notFound(reply, 'Scheduled message not found')
    }
  }

  /**
   * DELETE /inbox/scheduled-messages/:id
   * Cancel a scheduled message
   */
  async cancelScheduledMessage(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = scheduledMessageParamsSchema.safeParse(request.params)
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid scheduled message ID')
    }

    const tenantId = request.tenantId!
    const userId = request.userId!

    try {
      const scheduledMessage = await inboxService.cancelScheduledMessage(tenantId, userId, request.params.id)
      return success(reply, { scheduledMessage, message: 'Scheduled message cancelled' })
    } catch (error) {
      if (error instanceof Error && error.message.includes('not found')) {
        return notFound(reply, error.message)
      }
      throw error
    }
  }
}

export const inboxController = new InboxController()
