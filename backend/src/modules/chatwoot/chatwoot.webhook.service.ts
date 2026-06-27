/**
 * Chatwoot Webhook Service
 *
 * Handles incoming webhooks from Chatwoot instances.
 * Processes messages, conversation events, and contact updates.
 *
 * Features:
 * - Webhook signature verification (HMAC-SHA256 with timing-safe comparison)
 * - Replay protection via timestamp validation
 * - Message deduplication via externalMessageId
 * - Automatic contact linking/creation
 * - Multi-tenant support via connection lookup
 *
 * Security notes:
 * - Webhook secrets are stored encrypted and decrypted for verification
 * - Timing-safe comparison prevents timing attacks
 * - Timestamp validation prevents replay attacks
 */

import { prisma } from '../../config/index.js'
import { logger } from '../../utils/logger.js'
import { safeDecrypt, computeHmacSignature, timingSafeEqual } from '../../utils/encryption.js'
import {
  WEBHOOK_MAX_AGE_MS,
  WEBHOOK_CLOCK_SKEW_MS,
  SUBJECT_MAX_LENGTH,
  CHATWOOT_MESSAGE_TYPES,
} from './chatwoot.constants.js'
import type {
  ChatwootWebhookPayload,
  ChatwootMessageCreatedPayload,
  ChatwootConversationCreatedPayload,
  ChatwootConversationStatusChangedPayload,
  ChatwootContactCreatedPayload,
  ChatwootContactUpdatedPayload,
  WebhookProcessingResult,
  ChatwootChannelType,
} from './chatwoot.types.js'
import { CHATWOOT_CHANNEL_MAP } from './chatwoot.types.js'
import type {
  ConversationChannel,
  ConversationStatus,
  ChatwootConnection,
  ChatwootInbox,
} from '../../generated/prisma/client.js'
import { contactMatchingService } from '../contacts/contact-matching.service.js'
import { emitToConversation, emitToTenant } from '../../services/websocket.service.js'

/**
 * Maps Chatwoot channel type to internal ConversationChannel
 */
function mapChannelType(chatwootChannel: ChatwootChannelType | undefined): ConversationChannel {
  if (!chatwootChannel) return 'chat'
  const mapped = CHATWOOT_CHANNEL_MAP[chatwootChannel]
  return (mapped as ConversationChannel) || 'chat'
}

/**
 * Maps Chatwoot status to internal ConversationStatus
 */
function mapConversationStatus(chatwootStatus: string): ConversationStatus {
  switch (chatwootStatus) {
    case 'open':
    case 'pending':
    case 'snoozed':
      return 'open'
    case 'resolved':
      return 'closed'
    default:
      return 'open'
  }
}

export class ChatwootWebhookService {
  /**
   * Verify webhook signature using HMAC-SHA256 with timing-safe comparison.
   *
   * @param payload - Raw request body (must be the exact raw bytes received)
   * @param signature - X-Chatwoot-Signature header value
   * @param encryptedSecret - Encrypted webhook secret from database
   * @returns true if signature is valid
   */
  verifySignature(payload: string, signature: string, encryptedSecret: string): boolean {
    if (!payload || !signature || !encryptedSecret) {
      return false
    }

    try {
      // Decrypt the webhook secret
      const secret = safeDecrypt(encryptedSecret)
      if (!secret) {
        logger.error('Failed to decrypt webhook secret')
        return false
      }

      // Compute expected signature
      const expectedSignature = computeHmacSignature(payload, secret)

      // Use timing-safe comparison to prevent timing attacks
      return timingSafeEqual(signature, expectedSignature)
    } catch (error) {
      logger.error(
        { error: error instanceof Error ? error.message : 'Unknown error' },
        'Error verifying Chatwoot webhook signature'
      )
      return false
    }
  }

  /**
   * Validate webhook timestamp to prevent replay attacks.
   * Rejects webhooks older than the specified max age.
   *
   * @param timestamp - Unix timestamp from X-Chatwoot-Timestamp header
   * @param maxAgeMs - Maximum age in milliseconds (default: WEBHOOK_MAX_AGE_MS)
   * @returns true if timestamp is valid and within acceptable range
   */
  validateTimestamp(timestamp: string | undefined, maxAgeMs: number = WEBHOOK_MAX_AGE_MS): boolean {
    if (!timestamp) {
      // If no timestamp header, allow but log warning
      // Chatwoot may not send timestamp in all versions
      logger.debug('Webhook received without timestamp header')
      return true
    }

    try {
      const webhookTime = parseInt(timestamp, 10) * 1000 // Convert to milliseconds
      const now = Date.now()
      const age = now - webhookTime

      if (age > maxAgeMs) {
        logger.warn({ timestamp, age, maxAgeMs }, 'Webhook timestamp expired')
        return false
      }

      if (age < -WEBHOOK_CLOCK_SKEW_MS) {
        // Allow clock skew tolerance into the future
        logger.warn({ timestamp, age }, 'Webhook timestamp is in the future')
        return false
      }

      return true
    } catch {
      logger.warn({ timestamp }, 'Failed to parse webhook timestamp')
      return false
    }
  }

  /**
   * Find Chatwoot connection by account ID
   *
   * @param accountId - Chatwoot account ID from webhook
   */
  async findConnectionByAccountId(
    accountId: number
  ): Promise<(ChatwootConnection & { inboxes: ChatwootInbox[] }) | null> {
    return prisma.chatwootConnection.findFirst({
      where: {
        accountId,
        status: 'active',
      },
      include: {
        inboxes: true,
      },
    })
  }

  /**
   * Process incoming webhook payload
   *
   * @param payload - Parsed webhook payload
   * @param connection - The Chatwoot connection
   */
  async processWebhook(
    payload: ChatwootWebhookPayload,
    connection: ChatwootConnection & { inboxes: ChatwootInbox[] }
  ): Promise<WebhookProcessingResult> {
    const eventType = payload.event

    logger.info(
      {
        eventType,
        accountId: payload.account?.id,
        connectionId: connection.id,
        tenantId: connection.tenantId,
      },
      'Processing Chatwoot webhook'
    )

    try {
      switch (eventType) {
        case 'message_created':
          return await this.handleMessageCreated(payload as ChatwootMessageCreatedPayload, connection)

        case 'conversation_created':
          return await this.handleConversationCreated(payload as ChatwootConversationCreatedPayload, connection)

        case 'conversation_status_changed':
          return await this.handleConversationStatusChanged(
            payload as ChatwootConversationStatusChangedPayload,
            connection
          )

        case 'contact_created':
        case 'contact_updated':
          return await this.handleContactEvent(
            payload as ChatwootContactCreatedPayload | ChatwootContactUpdatedPayload,
            connection
          )

        default:
          logger.debug({ eventType }, 'Ignoring unhandled Chatwoot webhook event')
          return {
            success: true,
            eventType,
          }
      }
    } catch (error) {
      logger.error(
        {
          error: error instanceof Error ? error.message : 'Unknown error',
          eventType,
          connectionId: connection.id,
        },
        'Error processing Chatwoot webhook'
      )

      return {
        success: false,
        eventType,
        error: error instanceof Error ? error.message : 'Unknown error',
      }
    }
  }

  /**
   * Handle message_created event
   * Creates or updates conversation and adds the message
   */
  private async handleMessageCreated(
    payload: ChatwootMessageCreatedPayload,
    connection: ChatwootConnection & { inboxes: ChatwootInbox[] }
  ): Promise<WebhookProcessingResult> {
    const {
      id: externalMessageId,
      content,
      message_type,
      conversation,
      sender,
      inbox,
      attachments,
      private: isPrivate,
    } = payload

    // Skip private messages (internal notes)
    if (isPrivate) {
      logger.debug({ externalMessageId }, 'Skipping private Chatwoot message')
      return {
        success: true,
        eventType: 'message_created',
      }
    }

    // Skip outgoing messages (we sent them) - message_type 1 = outgoing
    if (message_type === 1) {
      logger.debug({ externalMessageId }, 'Skipping outgoing Chatwoot message (already synced)')
      return {
        success: true,
        eventType: 'message_created',
      }
    }

    // Skip activity messages (message_type 2)
    if (message_type === 2) {
      logger.debug({ externalMessageId }, 'Skipping activity Chatwoot message')
      return {
        success: true,
        eventType: 'message_created',
      }
    }

    if (!conversation) {
      logger.warn({ externalMessageId }, 'No conversation in message payload')
      return {
        success: false,
        eventType: 'message_created',
        error: 'No conversation in payload',
      }
    }

    const tenantId = connection.tenantId
    const externalConversationId = String(conversation.id)

    // Check for duplicate message
    const existingMessage = await prisma.message.findFirst({
      where: {
        externalMessageId: String(externalMessageId),
        conversation: {
          tenantId,
        },
      },
    })

    if (existingMessage) {
      logger.debug({ externalMessageId }, 'Duplicate Chatwoot message, skipping')
      return {
        success: true,
        eventType: 'message_created',
        messageId: existingMessage.id,
        conversationId: existingMessage.conversationId,
      }
    }

    // Find or create conversation
    let localConversation = await prisma.conversation.findFirst({
      where: {
        tenantId,
        externalProvider: 'chatwoot',
        externalConversationId,
      },
    })

    if (!localConversation) {
      // Extract identifiers for contact matching
      const senderEmail = sender?.email || conversation.meta?.sender?.email || null
      const senderPhone = sender?.phone_number || conversation.meta?.sender?.phone_number || null

      // Auto-match contact using normalized identifiers
      let contactId: string | null = null

      if (senderEmail || senderPhone) {
        const matchResult = await contactMatchingService.findMatch({
          tenantId,
          email: senderEmail,
          phone: senderPhone,
          defaultCountry: 'US', // TODO: Get from tenant settings
        })

        if (matchResult.confidence !== 'low' && matchResult.contactId) {
          contactId = matchResult.contactId
          logger.info(
            { tenantId, matchedBy: matchResult.matchedBy, confidence: matchResult.confidence },
            'Auto-linked Chatwoot conversation to contact'
          )
        } else if (matchResult.conflicts) {
          // Log conflict for UI resolution - don't block conversation creation
          logger.warn(
            { tenantId, candidateCount: matchResult.conflicts.length, senderEmail, senderPhone },
            'Contact matching conflict for Chatwoot message - requires manual resolution'
          )
        }
      }

      // Find local inbox to inherit branchId/departmentId and channel type for scoped inboxes
      const localInbox = inbox ? connection.inboxes.find((i) => i.externalInboxId === inbox.id) : null

      // For API inboxes, use the local inbox's channelType (e.g., 'whatsapp') instead of 'api'/'chat'
      const chatwootChannelType = inbox?.channel_type || conversation.channel
      const isApiInbox = chatwootChannelType === 'Channel::Api'
      const channel =
        isApiInbox && localInbox ? (localInbox.channelType as ConversationChannel) : mapChannelType(chatwootChannelType)

      // Determine conversation scope based on inbox scope
      let conversationBranchId: string | null = null
      let conversationDepartmentId: string | null = null

      if (localInbox?.scope === 'department') {
        conversationBranchId = localInbox.branchId
        conversationDepartmentId = localInbox.departmentId
      } else if (localInbox?.scope === 'branch') {
        conversationBranchId = localInbox.branchId
      }

      try {
        localConversation = await prisma.conversation.create({
          data: {
            tenantId,
            channel,
            status: 'open',
            subject: this.generateSubject(channel, content),
            contactId,
            senderEmail,
            senderPhone,
            senderName: sender?.name || conversation.meta?.sender?.name || null,
            externalProvider: 'chatwoot',
            externalConversationId,
            externalInboxId: inbox ? String(inbox.id) : null,
            chatwootConnectionId: connection.id,
            lastMessageAt: new Date(),
            unreadCount: 1,
            branchId: conversationBranchId,
            departmentId: conversationDepartmentId,
          },
        })

        logger.info(
          {
            conversationId: localConversation.id,
            externalConversationId,
            channel,
            contactId,
          },
          'Created new conversation from Chatwoot'
        )
      } catch (createError: unknown) {
        // Handle race condition: conversation may have been created by a concurrent webhook
        if (createError instanceof Error && createError.message.includes('Unique constraint')) {
          localConversation = await prisma.conversation.findFirst({
            where: {
              tenantId,
              externalProvider: 'chatwoot',
              externalConversationId,
            },
          })
          if (!localConversation) {
            throw createError // Re-throw if we truly can't find it
          }
          logger.debug(
            { conversationId: localConversation.id, externalConversationId },
            'Conversation created by concurrent webhook, using existing'
          )
        } else {
          throw createError
        }
      }
    }

    // Create the message
    const message = await prisma.message.create({
      data: {
        conversationId: localConversation.id,
        direction: 'inbound',
        channel: localConversation.channel,
        content: content || '',
        externalMessageId: String(externalMessageId),
        attachments: attachments
          ? attachments.map((att) => ({
              name: att.extension || 'file',
              size: att.file_size || 0,
              contentType: att.file_type,
              url: att.data_url,
              thumbUrl: att.thumb_url,
            }))
          : undefined,
      },
    })

    // Update conversation
    await prisma.conversation.update({
      where: { id: localConversation.id },
      data: {
        lastMessageAt: new Date(),
        unreadCount: { increment: 1 },
        status: 'open',
      },
    })

    // Update connection last sync
    await prisma.chatwootConnection.update({
      where: { id: connection.id },
      data: {
        lastSyncAt: new Date(),
        errorCount: 0,
        lastError: null,
      },
    })

    logger.info(
      {
        messageId: message.id,
        conversationId: localConversation.id,
        externalMessageId,
      },
      'Created message from Chatwoot webhook'
    )

    // Emit WebSocket events for real-time UI updates
    const messageEvent = {
      conversationId: localConversation.id,
      message: {
        id: message.id,
        content: message.content,
        direction: message.direction,
        senderId: sender?.id ? String(sender.id) : null,
        createdAt: message.createdAt.toISOString(),
      },
    }

    logger.info(
      { tenantId, conversationId: localConversation.id, messageId: message.id },
      'Emitting WebSocket events for new message'
    )
    emitToConversation(localConversation.id, 'new_message', messageEvent)
    emitToTenant(tenantId, 'new_message', messageEvent)
    emitToTenant(tenantId, 'conversation:updated', { conversationId: localConversation.id })

    return {
      success: true,
      eventType: 'message_created',
      messageId: message.id,
      conversationId: localConversation.id,
    }
  }

  /**
   * Handle conversation_created event
   * Creates a new conversation in our system
   */
  private async handleConversationCreated(
    payload: ChatwootConversationCreatedPayload,
    connection: ChatwootConnection & { inboxes: ChatwootInbox[] }
  ): Promise<WebhookProcessingResult> {
    const { id: externalConversationId, inbox, contact, meta, messages } = payload

    const tenantId = connection.tenantId

    // Check if conversation already exists
    const existing = await prisma.conversation.findFirst({
      where: {
        tenantId,
        externalProvider: 'chatwoot',
        externalConversationId: String(externalConversationId),
      },
    })

    if (existing) {
      return {
        success: true,
        eventType: 'conversation_created',
        conversationId: existing.id,
      }
    }

    // Extract identifiers for contact matching
    const senderEmail = contact?.email || meta?.sender?.email || null
    const senderPhone = contact?.phone_number || meta?.sender?.phone_number || null
    const senderName = contact?.name || meta?.sender?.name || null

    // Auto-match contact using normalized identifiers
    let contactId: string | null = null

    if (senderEmail || senderPhone) {
      const matchResult = await contactMatchingService.findMatch({
        tenantId,
        email: senderEmail,
        phone: senderPhone,
        defaultCountry: 'US', // TODO: Get from tenant settings
      })

      if (matchResult.confidence !== 'low' && matchResult.contactId) {
        contactId = matchResult.contactId
        logger.info(
          { tenantId, matchedBy: matchResult.matchedBy, confidence: matchResult.confidence },
          'Auto-linked Chatwoot conversation to contact'
        )
      } else if (matchResult.conflicts) {
        // Log conflict for UI resolution - don't block conversation creation
        logger.warn(
          { tenantId, candidateCount: matchResult.conflicts.length, senderEmail, senderPhone },
          'Contact matching conflict for Chatwoot conversation - requires manual resolution'
        )
      }
    }

    // Find local inbox to inherit branchId/departmentId and channel type for scoped inboxes
    const localInbox = inbox ? connection.inboxes.find((i) => i.externalInboxId === inbox.id) : null

    // For API inboxes, use the local inbox's channelType (e.g., 'whatsapp') instead of 'api'/'chat'
    const chatwootChannelType = inbox?.channel_type
    const isApiInbox = chatwootChannelType === 'Channel::Api'
    const channel =
      isApiInbox && localInbox ? (localInbox.channelType as ConversationChannel) : mapChannelType(chatwootChannelType)

    // Determine conversation scope based on inbox scope
    let convBranchId: string | null = null
    let convDepartmentId: string | null = null

    if (localInbox?.scope === 'department') {
      convBranchId = localInbox.branchId
      convDepartmentId = localInbox.departmentId
    } else if (localInbox?.scope === 'branch') {
      convBranchId = localInbox.branchId
    }

    // Create conversation
    const conversation = await prisma.conversation.create({
      data: {
        tenantId,
        channel,
        status: 'open',
        subject: this.generateSubject(channel, messages?.[0]?.content || null),
        contactId,
        senderEmail,
        senderPhone,
        senderName,
        externalProvider: 'chatwoot',
        externalConversationId: String(externalConversationId),
        externalInboxId: inbox ? String(inbox.id) : null,
        chatwootConnectionId: connection.id,
        lastMessageAt: new Date(),
        unreadCount: messages?.length || 0,
        branchId: convBranchId,
        departmentId: convDepartmentId,
      },
    })

    // Create initial messages if present (batch insert to avoid N+1 queries)
    if (messages && messages.length > 0) {
      const messagesToCreate = messages
        .filter((msg) => !msg.private && msg.message_type !== CHATWOOT_MESSAGE_TYPES.ACTIVITY)
        .map((msg) => ({
          conversationId: conversation.id,
          direction:
            msg.message_type === CHATWOOT_MESSAGE_TYPES.INCOMING ? ('inbound' as const) : ('outbound' as const),
          channel,
          content: msg.content || '',
          externalMessageId: String(msg.id),
          attachments: msg.attachments
            ? msg.attachments.map((att) => ({
                name: att.extension || 'file',
                size: att.file_size || 0,
                contentType: att.file_type,
                url: att.data_url,
                thumbUrl: att.thumb_url,
              }))
            : undefined,
          createdAt: new Date(msg.created_at * 1000),
        }))

      if (messagesToCreate.length > 0) {
        await prisma.message.createMany({
          data: messagesToCreate,
          skipDuplicates: true,
        })
      }
    }

    logger.info(
      {
        conversationId: conversation.id,
        externalConversationId,
        messageCount: messages?.length || 0,
      },
      'Created conversation from Chatwoot webhook'
    )

    // Emit WebSocket events for real-time UI updates
    emitToTenant(tenantId, 'conversation:updated', { conversationId: conversation.id })

    return {
      success: true,
      eventType: 'conversation_created',
      conversationId: conversation.id,
    }
  }

  /**
   * Handle conversation_status_changed event
   * Updates conversation status in our system
   */
  private async handleConversationStatusChanged(
    payload: ChatwootConversationStatusChangedPayload,
    connection: ChatwootConnection & { inboxes: ChatwootInbox[] }
  ): Promise<WebhookProcessingResult> {
    const { id: externalConversationId, status } = payload
    const tenantId = connection.tenantId

    const conversation = await prisma.conversation.findFirst({
      where: {
        tenantId,
        externalProvider: 'chatwoot',
        externalConversationId: String(externalConversationId),
      },
    })

    if (!conversation) {
      logger.warn({ externalConversationId }, 'Conversation not found for status change')
      return {
        success: false,
        eventType: 'conversation_status_changed',
        error: 'Conversation not found',
      }
    }

    const newStatus = mapConversationStatus(status)

    await prisma.conversation.update({
      where: { id: conversation.id },
      data: { status: newStatus },
    })

    logger.info(
      {
        conversationId: conversation.id,
        oldStatus: conversation.status,
        newStatus,
      },
      'Updated conversation status from Chatwoot'
    )

    // Emit WebSocket events for real-time UI updates
    emitToConversation(conversation.id, 'conversation:updated', { conversationId: conversation.id })
    emitToTenant(connection.tenantId, 'conversation:updated', { conversationId: conversation.id })

    return {
      success: true,
      eventType: 'conversation_status_changed',
      conversationId: conversation.id,
    }
  }

  /**
   * Handle contact_created or contact_updated events
   *
   * When Chatwoot sends contact events, we:
   * 1. Find any matching local contact by email or phone
   * 2. Find orphan conversations (have senderEmail but no contactId) that match
   * 3. Auto-link orphan conversations to the matching local contact
   *
   * This helps with automatic contact linking when contacts are created/updated in Chatwoot
   */
  private async handleContactEvent(
    payload: ChatwootContactCreatedPayload | ChatwootContactUpdatedPayload,
    connection: ChatwootConnection & { inboxes: ChatwootInbox[] }
  ): Promise<WebhookProcessingResult> {
    const tenantId = connection.tenantId
    const { email, phone_number: phone, name } = payload

    logger.debug(
      {
        event: payload.event,
        chatwootContactId: payload.id,
        email,
        phone,
        name,
        tenantId,
      },
      'Processing Chatwoot contact event'
    )

    // Skip if no identifiable info
    if (!email && !phone) {
      logger.debug('Contact event has no email or phone, skipping')
      return {
        success: true,
        eventType: payload.event,
      }
    }

    // Find matching local contact
    const localContact = await this.findMatchingContact(tenantId, email, phone)

    if (!localContact) {
      // No matching local contact - nothing to link
      logger.debug({ email, phone, tenantId }, 'No matching local contact found for Chatwoot contact event')
      return {
        success: true,
        eventType: payload.event,
      }
    }

    // Find orphan conversations (from Chatwoot, with matching senderEmail, but no contactId)
    const orphanConversations = await prisma.conversation.findMany({
      where: {
        tenantId,
        externalProvider: 'chatwoot',
        chatwootConnectionId: connection.id,
        contactId: null,
        OR: [
          email ? { senderEmail: email } : {},
          // For phone matching, check senderName as a fallback (Chatwoot sometimes puts phone in name)
          phone ? { senderEmail: phone } : {},
        ].filter((clause) => Object.keys(clause).length > 0),
      },
      select: {
        id: true,
        senderEmail: true,
      },
    })

    if (orphanConversations.length === 0) {
      logger.debug(
        { email, phone, contactId: localContact.id },
        'No orphan conversations to link for Chatwoot contact event'
      )
      return {
        success: true,
        eventType: payload.event,
      }
    }

    // Link orphan conversations to the local contact
    const conversationIds = orphanConversations.map((c) => c.id)
    const result = await prisma.conversation.updateMany({
      where: {
        id: { in: conversationIds },
      },
      data: {
        contactId: localContact.id,
      },
    })

    logger.info(
      {
        event: payload.event,
        chatwootContactId: payload.id,
        localContactId: localContact.id,
        linkedConversations: result.count,
        email,
        phone,
      },
      'Linked orphan conversations to contact from Chatwoot contact event'
    )

    return {
      success: true,
      eventType: payload.event,
      conversationId: conversationIds.length > 0 ? conversationIds[0] : undefined,
    }
  }

  /**
   * Find a local contact matching by email or phone
   */
  private async findMatchingContact(
    tenantId: string,
    email?: string | null,
    phone?: string | null
  ): Promise<{ id: string } | null> {
    if (!email && !phone) {
      return null
    }

    // Try email first (more reliable)
    if (email) {
      const byEmail = await prisma.contact.findFirst({
        where: {
          tenantId,
          email,
          deletedAt: null,
        },
        select: { id: true },
      })
      if (byEmail) return byEmail
    }

    // Try phone
    if (phone) {
      const byPhone = await prisma.contact.findFirst({
        where: {
          tenantId,
          OR: [{ phone }, { mobile: phone }],
          deletedAt: null,
        },
        select: { id: true },
      })
      if (byPhone) return byPhone
    }

    return null
  }

  /**
   * Find existing contact or create a new one
   */
  private async findOrCreateContact(
    tenantId: string,
    contact?: { email?: string | null; phone_number?: string | null; name?: string } | null,
    sender?: { email?: string | null; phone_number?: string | null; name?: string } | null
  ): Promise<string | null> {
    const email = contact?.email || sender?.email
    const phone = contact?.phone_number || sender?.phone_number
    const name = contact?.name || sender?.name

    if (!email && !phone) {
      return null
    }

    // Try to find existing contact by email first
    if (email) {
      const existingByEmail = await prisma.contact.findFirst({
        where: {
          tenantId,
          email,
          deletedAt: null,
        },
      })

      if (existingByEmail) {
        return existingByEmail.id
      }
    }

    // Try to find by phone
    if (phone) {
      const existingByPhone = await prisma.contact.findFirst({
        where: {
          tenantId,
          OR: [{ phone }, { mobile: phone }],
          deletedAt: null,
        },
      })

      if (existingByPhone) {
        return existingByPhone.id
      }
    }

    // No matching contact found - we don't create one automatically
    // The user can manually link contacts later
    logger.debug({ tenantId, email, phone }, 'No matching contact found for Chatwoot conversation')

    return null
  }

  /**
   * Generate a subject for the conversation
   */
  private generateSubject(channel: ConversationChannel, firstMessage: string | null): string {
    const channelName = channel.charAt(0).toUpperCase() + channel.slice(1)

    if (firstMessage && firstMessage.length > 0) {
      const truncated =
        firstMessage.length > SUBJECT_MAX_LENGTH
          ? firstMessage.substring(0, SUBJECT_MAX_LENGTH - 3) + '...'
          : firstMessage
      return `${channelName}: ${truncated}`
    }

    return `${channelName} Conversation`
  }
}

export const chatwootWebhookService = new ChatwootWebhookService()
