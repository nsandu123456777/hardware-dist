/**
 * Direct Message Service
 *
 * Business logic for 1:1 direct messages and group chats:
 * - Conversation CRUD with participant management
 * - Cross-branch DM restrictions (branch managers only)
 * - Real-time messaging with WebSocket
 * - Read receipts for DMs
 */

import { prisma } from '../../config/index.js'
import { Prisma } from '../../generated/prisma/client.js'
import { logger } from '../../utils/logger.js'
import { emitToUser } from '../../services/websocket.service.js'
import type { DirectConversationType, NotificationType } from '../../generated/prisma/client.js'
import {
  getFileUrls,
  parseStoredAttachments,
  attachSignedUrls,
  STORAGE_CONFIG,
} from '../../services/storage.service.js'

const MAX_GROUP_PARTICIPANTS = 10
const EDIT_WINDOW_MINUTES = 15

interface CreateConversationInput {
  type: DirectConversationType
  name?: string // Only for group chats
  participantIds: string[] // User IDs to include (excluding self)
}

interface SendMessageInput {
  content: string
  attachments?: Array<{
    key: string
    name: string
    type: string
    size: number
    width?: number
    height?: number
    duration?: number
  }>
}

export class DirectMessageService {
  // ============ Conversation CRUD ============

  /**
   * Create a new direct conversation (1:1 or group)
   */
  async createConversation(tenantId: string, creatorId: string, input: CreateConversationInput) {
    const { type, name, participantIds } = input

    // Validate participant count
    if (type === 'direct') {
      if (participantIds.length !== 1) {
        throw new Error('Direct conversations must have exactly one other participant')
      }
    } else {
      if (participantIds.length < 1) {
        throw new Error('Group chats must have at least one other participant')
      }
      if (participantIds.length > MAX_GROUP_PARTICIPANTS - 1) {
        throw new Error(`Group chats can have at most ${MAX_GROUP_PARTICIPANTS} participants`)
      }
    }

    // Check cross-branch permissions for direct conversations
    if (type === 'direct') {
      await this.checkCrossBranchPermission(tenantId, creatorId, participantIds[0])
    }

    // For 1:1, check if conversation already exists
    if (type === 'direct') {
      const existingConversation = await this.findExistingDirectConversation(tenantId, creatorId, participantIds[0])
      if (existingConversation) {
        return this.transformConversation(existingConversation)
      }
    }

    // Validate that all participants are in the same tenant
    const validUsers = await prisma.tenantUser.findMany({
      where: {
        tenantId,
        userId: { in: participantIds },
      },
      select: { userId: true },
    })
    const validUserIds = validUsers.map((u) => u.userId)

    if (validUserIds.length !== participantIds.length) {
      throw new Error('One or more participants not found in this tenant')
    }

    // Create conversation with all participants
    const allParticipantIds = [creatorId, ...validUserIds]

    const conversation = await prisma.directConversation.create({
      data: {
        tenantId,
        type,
        name: type === 'group' ? name : null,
        createdBy: creatorId,
        participants: {
          create: allParticipantIds.map((userId) => ({
            userId,
          })),
        },
      },
      include: {
        participants: {
          where: { leftAt: null },
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                avatar: true,
              },
            },
          },
        },
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    })

    // Notify other participants
    for (const participantId of validUserIds) {
      emitToUser(participantId, 'direct_conversation_created', {
        conversationId: conversation.id,
        conversation: this.transformConversation(conversation),
      })
    }

    logger.info({ tenantId, conversationId: conversation.id, type }, 'Direct conversation created')

    return this.transformConversation(conversation)
  }

  /**
   * Get a single conversation with participants
   */
  async getConversation(tenantId: string, userId: string, conversationId: string) {
    const conversation = await prisma.directConversation.findFirst({
      where: {
        id: conversationId,
        tenantId,
        participants: {
          some: { userId, leftAt: null },
        },
      },
      include: {
        participants: {
          where: { leftAt: null },
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                avatar: true,
              },
            },
          },
        },
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        _count: { select: { messages: true, participants: true } },
      },
    })

    if (!conversation) {
      throw new Error('Conversation not found')
    }

    return this.transformConversation(conversation)
  }

  /**
   * List all conversations for a user
   */
  async listConversations(tenantId: string, userId: string) {
    const conversations = await prisma.directConversation.findMany({
      where: {
        tenantId,
        participants: {
          some: { userId, leftAt: null },
        },
      },
      include: {
        participants: {
          where: { leftAt: null },
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                avatar: true,
              },
            },
          },
        },
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        messages: {
          take: 1,
          orderBy: { createdAt: 'desc' },
          where: { deletedAt: null },
          include: {
            sender: {
              select: { id: true, firstName: true, lastName: true, avatar: true },
            },
          },
        },
        _count: { select: { messages: true, participants: true } },
      },
      orderBy: { updatedAt: 'desc' },
    })

    // Calculate unread count for each conversation
    const conversationsWithUnread = await Promise.all(
      conversations.map(async (conv) => {
        const participant = conv.participants.find((p) => p.userId === userId)
        let unreadCount = 0

        if (participant) {
          const whereClause: Prisma.DirectMessageWhereInput = {
            conversationId: conv.id,
            senderId: { not: userId },
            deletedAt: null,
          }

          if (participant.lastReadAt) {
            whereClause.createdAt = { gt: participant.lastReadAt }
          }

          unreadCount = await prisma.directMessage.count({ where: whereClause })
        }

        return {
          ...this.transformConversation(conv),
          lastMessage: conv.messages[0] ? this.transformMessage(conv.messages[0], userId) : null,
          unreadCount,
        }
      })
    )

    return conversationsWithUnread
  }

  /**
   * Add participants to a group chat
   */
  async addParticipants(tenantId: string, actorId: string, conversationId: string, userIds: string[]) {
    const conversation = await prisma.directConversation.findFirst({
      where: {
        id: conversationId,
        tenantId,
        type: 'group',
        participants: {
          some: { userId: actorId, leftAt: null },
        },
      },
      include: { participants: { where: { leftAt: null } } },
    })

    if (!conversation) {
      throw new Error('Group chat not found')
    }

    // Check participant limit
    const currentCount = conversation.participants.length
    if (currentCount + userIds.length > MAX_GROUP_PARTICIPANTS) {
      throw new Error(`Group chats can have at most ${MAX_GROUP_PARTICIPANTS} participants`)
    }

    // Validate users
    const validUsers = await prisma.tenantUser.findMany({
      where: { tenantId, userId: { in: userIds } },
      select: { userId: true },
    })
    const validUserIds = validUsers.map((u) => u.userId)

    // Filter out existing participants
    const existingIds = new Set(conversation.participants.map((p) => p.userId))
    const newUserIds = validUserIds.filter((id) => !existingIds.has(id))

    if (newUserIds.length === 0) {
      return this.getConversation(tenantId, actorId, conversationId)
    }

    await prisma.directConversationParticipant.createMany({
      data: newUserIds.map((userId) => ({
        conversationId,
        userId,
      })),
    })

    // Notify new participants
    for (const userId of newUserIds) {
      emitToUser(userId, 'direct_conversation_added', { conversationId })
    }

    logger.info({ conversationId, addedParticipants: newUserIds, addedBy: actorId }, 'Participants added to group chat')

    return this.getConversation(tenantId, actorId, conversationId)
  }

  /**
   * Leave a group chat
   */
  async leaveConversation(tenantId: string, userId: string, conversationId: string) {
    const conversation = await prisma.directConversation.findFirst({
      where: {
        id: conversationId,
        tenantId,
        type: 'group',
        participants: {
          some: { userId, leftAt: null },
        },
      },
    })

    if (!conversation) {
      throw new Error('Group chat not found')
    }

    await prisma.directConversationParticipant.update({
      where: { conversationId_userId: { conversationId, userId } },
      data: { leftAt: new Date() },
    })

    logger.info({ conversationId, userId }, 'User left group chat')
  }

  // ============ Messages ============

  /**
   * Send a message to a conversation
   */
  async sendMessage(tenantId: string, senderId: string, conversationId: string, input: SendMessageInput) {
    // Verify participation
    const conversation = await prisma.directConversation.findFirst({
      where: {
        id: conversationId,
        tenantId,
        participants: {
          some: { userId: senderId, leftAt: null },
        },
      },
      include: {
        participants: {
          where: { leftAt: null },
          select: { userId: true },
        },
      },
    })

    if (!conversation) {
      throw new Error('Conversation not found')
    }

    // Transform attachments to storage format
    const storedAttachments = input.attachments?.map((att) => ({
      key: att.key,
      name: att.name,
      contentType: att.type,
      size: att.size,
      width: att.width,
      height: att.height,
      duration: att.duration,
    }))

    // Create message
    const message = await prisma.directMessage.create({
      data: {
        conversationId,
        senderId,
        content: input.content,
        attachments: storedAttachments || Prisma.DbNull,
        readBy: [senderId], // Sender has automatically read their own message
      },
      include: {
        sender: {
          select: { id: true, firstName: true, lastName: true, avatar: true },
        },
      },
    })

    // Update conversation timestamp
    await prisma.directConversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    })

    // Generate signed URLs for attachments
    let urlMap = new Map<string, string>()
    let expiresAt: Date | undefined
    if (input.attachments && input.attachments.length > 0) {
      const keys = input.attachments.map((a) => a.key)
      urlMap = await getFileUrls(keys)
      expiresAt = new Date(Date.now() + STORAGE_CONFIG.SIGNED_URL_TTL * 1000)
    }

    const result = this.transformMessage(message, senderId, urlMap, expiresAt)

    // Emit to all participants
    for (const participant of conversation.participants) {
      emitToUser(participant.userId, 'direct_message', {
        conversationId,
        message: result,
      })
    }

    // Create notifications for other participants
    const otherParticipants = conversation.participants.filter((p) => p.userId !== senderId)
    if (otherParticipants.length > 0) {
      this.createMessageNotifications(
        tenantId,
        conversationId,
        conversation.type,
        senderId,
        (message.sender as any)?.firstName || 'Someone',
        input.content,
        otherParticipants.map((p) => p.userId)
      ).catch((err) => {
        logger.error({ err, conversationId }, 'Failed to create DM notifications')
      })
    }

    logger.debug({ conversationId, messageId: message.id }, 'Direct message sent')
    return result
  }

  /**
   * Get messages for a conversation
   */
  async getMessages(
    tenantId: string,
    userId: string,
    conversationId: string,
    options: { limit?: number; before?: string } = {}
  ) {
    // Verify access
    await this.getConversation(tenantId, userId, conversationId)

    const { limit = 50, before } = options

    const messages = await prisma.directMessage.findMany({
      where: {
        conversationId,
        deletedAt: null,
        ...(before && { createdAt: { lt: new Date(before) } }),
      },
      include: {
        sender: {
          select: { id: true, firstName: true, lastName: true, avatar: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    })

    // Collect all attachment keys for batch URL generation
    const allKeys: string[] = []
    for (const message of messages) {
      const attachments = parseStoredAttachments(message.attachments)
      allKeys.push(...attachments.map((a) => a.key))
    }

    // Batch generate signed URLs
    const urlMap = await getFileUrls(allKeys)
    const expiresAt = new Date(Date.now() + STORAGE_CONFIG.SIGNED_URL_TTL * 1000)

    // Return oldest first
    return messages.reverse().map((m) => this.transformMessage(m, userId, urlMap, expiresAt))
  }

  /**
   * Mark messages as read
   */
  async markAsRead(tenantId: string, userId: string, conversationId: string) {
    // Verify participation
    const participant = await prisma.directConversationParticipant.findFirst({
      where: {
        conversationId,
        userId,
        leftAt: null,
        conversation: { tenantId },
      },
    })

    if (!participant) {
      throw new Error('Not a participant of this conversation')
    }

    // Update lastReadAt
    await prisma.directConversationParticipant.update({
      where: { conversationId_userId: { conversationId, userId } },
      data: { lastReadAt: new Date() },
    })

    // Update readBy on all unread messages
    await prisma.directMessage.updateMany({
      where: {
        conversationId,
        senderId: { not: userId },
        NOT: { readBy: { has: userId } },
      },
      data: {
        readBy: { push: userId },
      },
    })

    // Emit read receipt to sender(s)
    const conversation = await prisma.directConversation.findFirst({
      where: { id: conversationId },
      include: { participants: { where: { leftAt: null }, select: { userId: true } } },
    })

    if (conversation) {
      for (const p of conversation.participants) {
        if (p.userId !== userId) {
          emitToUser(p.userId, 'direct_message_read', { conversationId, userId })
        }
      }
    }

    logger.debug({ conversationId, userId }, 'Messages marked as read')
  }

  /**
   * Delete a message
   */
  async deleteMessage(tenantId: string, userId: string, messageId: string) {
    const message = await prisma.directMessage.findUnique({
      where: { id: messageId },
      include: { conversation: { include: { participants: true } } },
    })

    if (!message || message.conversation.tenantId !== tenantId) {
      throw new Error('Message not found')
    }

    // Only sender can delete
    if (message.senderId !== userId) {
      throw new Error('Cannot delete this message')
    }

    // Soft delete
    await prisma.directMessage.update({
      where: { id: messageId },
      data: { deletedAt: new Date() },
    })

    // Emit to all participants
    for (const p of message.conversation.participants) {
      if (p.leftAt === null) {
        emitToUser(p.userId, 'direct_message_deleted', {
          conversationId: message.conversationId,
          messageId,
        })
      }
    }

    logger.info({ messageId, deletedBy: userId }, 'Direct message deleted')
  }

  /**
   * Edit a message
   */
  async editMessage(tenantId: string, userId: string, messageId: string, newContent: string) {
    const message = await prisma.directMessage.findUnique({
      where: { id: messageId },
      include: { conversation: { include: { participants: true } } },
    })

    if (!message || message.conversation.tenantId !== tenantId) {
      throw new Error('Message not found')
    }

    // Only sender can edit
    if (message.senderId !== userId) {
      throw new Error('Only the sender can edit this message')
    }

    if (message.deletedAt) {
      throw new Error('Cannot edit deleted message')
    }

    // Check 15-minute edit window
    const now = new Date()
    const diffMinutes = (now.getTime() - message.createdAt.getTime()) / (1000 * 60)

    if (diffMinutes > EDIT_WINDOW_MINUTES) {
      throw new Error('Edit window expired (15 minutes)')
    }

    const updated = await prisma.directMessage.update({
      where: { id: messageId },
      data: {
        content: newContent,
        editedAt: new Date(),
      },
      include: {
        sender: {
          select: { id: true, firstName: true, lastName: true, avatar: true },
        },
      },
    })

    const result = this.transformMessage(updated, userId)

    // Emit to all participants
    for (const p of message.conversation.participants) {
      if (p.leftAt === null) {
        emitToUser(p.userId, 'direct_message_edited', {
          conversationId: message.conversationId,
          message: result,
        })
      }
    }

    logger.info({ messageId, editedBy: userId }, 'Direct message edited')
    return result
  }

  // ============ Permission Helpers ============

  /**
   * Check if a user can DM another user across branches
   * Cross-branch DMs are only allowed for branch managers and corporate users
   */
  private async checkCrossBranchPermission(tenantId: string, senderId: string, recipientId: string) {
    // Get both users' branch assignments and roles
    const [senderContext, recipientContext] = await Promise.all([
      this.getUserBranchContext(tenantId, senderId),
      this.getUserBranchContext(tenantId, recipientId),
    ])

    // Corporate users can DM anyone
    if (senderContext.isCorporate) {
      return
    }

    // Same branch - always allowed
    if (senderContext.branchIds.some((id) => recipientContext.branchIds.includes(id))) {
      return
    }

    // Cross-branch - check if sender is a branch manager
    if (!senderContext.isBranchManager) {
      throw new Error('Cross-branch direct messages are only available for branch managers and corporate users')
    }
  }

  /**
   * Get user's branch context for permission checking
   */
  private async getUserBranchContext(tenantId: string, userId: string) {
    const tenantUser = await prisma.tenantUser.findFirst({
      where: { tenantId, userId },
      select: { isCorporate: true },
    })

    const branchAssignments = await prisma.branchStaff.findMany({
      where: { userId, endDate: null },
      select: {
        branchId: true,
        position: { select: { level: true } },
      },
    })

    const branchIds = branchAssignments.map((a) => a.branchId)
    // Level 2+ is manager level
    const isBranchManager = branchAssignments.some((a) => a.position.level >= 2)

    return {
      isCorporate: tenantUser?.isCorporate ?? false,
      branchIds,
      isBranchManager,
    }
  }

  /**
   * Find existing 1:1 conversation between two users
   */
  private async findExistingDirectConversation(tenantId: string, userId1: string, userId2: string) {
    // Find conversations where both users are participants
    const conversation = await prisma.directConversation.findFirst({
      where: {
        tenantId,
        type: 'direct',
        AND: [
          { participants: { some: { userId: userId1, leftAt: null } } },
          { participants: { some: { userId: userId2, leftAt: null } } },
        ],
      },
      include: {
        participants: {
          where: { leftAt: null },
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                avatar: true,
              },
            },
          },
        },
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        _count: { select: { messages: true, participants: true } },
      },
    })

    return conversation
  }

  // ============ Notifications ============

  private async createMessageNotifications(
    tenantId: string,
    conversationId: string,
    type: DirectConversationType,
    senderId: string,
    senderName: string,
    content: string,
    recipientIds: string[]
  ) {
    const truncatedContent = content.length > 100 ? content.slice(0, 97) + '...' : content
    const notificationType: NotificationType = type === 'direct' ? 'direct_message' : 'channel_message'

    const notifications = recipientIds.map((userId) => ({
      tenantId,
      userId,
      type: notificationType,
      title: type === 'direct' ? senderName : 'Group Chat',
      body: truncatedContent,
      data: { conversationId, senderId },
    }))

    await prisma.notification.createMany({ data: notifications })

    for (const notification of notifications) {
      emitToUser(notification.userId, 'notification', notification)
    }
  }

  // ============ Transform Helpers ============

  private transformConversation(conversation: any) {
    return {
      id: conversation.id,
      tenantId: conversation.tenantId,
      type: conversation.type,
      name: conversation.name,
      createdBy: conversation.createdBy,
      createdAt: conversation.createdAt.toISOString(),
      updatedAt: conversation.updatedAt.toISOString(),
      creator: conversation.creator
        ? {
            id: conversation.creator.id,
            name: `${conversation.creator.firstName} ${conversation.creator.lastName}`.trim(),
            email: conversation.creator.email,
          }
        : undefined,
      participants: conversation.participants?.map((p: any) => ({
        id: p.id,
        conversationId: p.conversationId,
        userId: p.userId,
        joinedAt: p.joinedAt.toISOString(),
        lastReadAt: p.lastReadAt?.toISOString() || null,
        leftAt: p.leftAt?.toISOString() || null,
        user: p.user
          ? {
              id: p.user.id,
              name: `${p.user.firstName} ${p.user.lastName}`.trim(),
              email: p.user.email,
              avatarUrl: p.user.avatar,
            }
          : undefined,
      })),
      _count: conversation._count,
    }
  }

  private canEditMessage(
    message: { senderId: string; createdAt: Date; deletedAt: Date | null },
    userId: string
  ): boolean {
    if (message.senderId !== userId) return false
    if (message.deletedAt) return false

    const now = new Date()
    const diffMinutes = (now.getTime() - message.createdAt.getTime()) / (1000 * 60)
    return diffMinutes <= EDIT_WINDOW_MINUTES
  }

  private transformMessage(message: any, currentUserId?: string, urlMap?: Map<string, string>, expiresAt?: Date) {
    const canEdit = currentUserId ? this.canEditMessage(message, currentUserId) : false

    const storedAttachments = parseStoredAttachments(message.attachments)
    const attachmentsWithUrls =
      urlMap && storedAttachments.length > 0 ? attachSignedUrls(storedAttachments, urlMap, expiresAt) : null

    return {
      id: message.id,
      conversationId: message.conversationId,
      senderId: message.senderId,
      content: message.content,
      attachments: attachmentsWithUrls,
      createdAt: message.createdAt.toISOString(),
      updatedAt: message.updatedAt.toISOString(),
      editedAt: message.editedAt?.toISOString() || null,
      deletedAt: message.deletedAt?.toISOString() || null,
      readBy: message.readBy || [],
      canEdit,
      sender: message.sender
        ? {
            id: message.sender.id,
            name: `${message.sender.firstName} ${message.sender.lastName}`.trim(),
            avatarUrl: message.sender.avatar,
          }
        : undefined,
    }
  }
}

export const directMessageService = new DirectMessageService()
