/**
 * Message Queue Service
 *
 * Manages offline message queue for WebSocket delivery.
 * When a user is not connected, messages are queued in the database
 * and delivered when they reconnect.
 *
 * Supports all message types:
 * - Direct messages (dm)
 * - Team channel messages (channel)
 * - Dynamic group messages (dynamic_group)
 * - Inbox conversation messages (inbox)
 */

import type { Socket } from 'socket.io'
import type { Prisma } from '../generated/prisma/client.js'
import { prisma } from '../config/index.js'
import { logger } from '../utils/logger.js'
import { wsMessagesQueued, wsPendingMessages, wsMessagesDelivered } from '../observability/metrics.js'

// Message types for categorization
export type MessageType = 'dm' | 'channel' | 'dynamic_group' | 'inbox'

// Priority levels: higher = more urgent
export const MESSAGE_PRIORITY = {
  NOTIFICATION: 100, // Notifications delivered first
  MESSAGE: 50, // Regular messages
  TYPING: 10, // Typing indicators (low priority, may be stale)
} as const

interface QueueMessageParams {
  userId: string
  tenantId: string
  event: string
  payload: unknown
  targetId: string
  messageType: MessageType
  priority?: number
}

interface DeliveryResult {
  delivered: number
  cursor?: string // ISO timestamp for pagination
  hasMore: boolean
}

class MessageQueueService {
  // 7 days TTL for queued messages
  private readonly MESSAGE_TTL_MS = 7 * 24 * 60 * 60 * 1000

  // Maximum messages to deliver in one batch (prevents overwhelming client)
  private readonly MAX_BATCH_SIZE = 50

  // Delay between batches in ms
  private readonly BATCH_DELAY_MS = 100

  /**
   * Queue a message for later delivery to an offline user.
   */
  async queueMessage(params: QueueMessageParams): Promise<void> {
    const { userId, tenantId, event, payload, targetId, messageType, priority = MESSAGE_PRIORITY.MESSAGE } = params

    try {
      await prisma.pendingMessage.create({
        data: {
          tenantId,
          userId,
          eventName: event,
          messageType,
          targetId,
          payload: payload as Prisma.JsonObject,
          priority,
          expiresAt: new Date(Date.now() + this.MESSAGE_TTL_MS),
        },
      })

      // Update metrics
      wsMessagesQueued.inc({ tenant_id: tenantId, event_type: event })
      wsPendingMessages.inc({ tenant_id: tenantId })

      logger.debug({ userId, event, targetId, messageType }, 'Message queued for offline user')
    } catch (error) {
      logger.error({ err: error, userId, event }, 'Failed to queue message')
      throw error
    }
  }

  /**
   * Deliver pending messages to a user who just connected.
   * Uses cursor-based pagination to handle large backlogs.
   */
  async deliverPendingMessages(
    userId: string,
    tenantId: string,
    socket: Socket,
    cursor?: string
  ): Promise<DeliveryResult> {
    try {
      // Find undelivered, non-expired messages
      const messages = await prisma.pendingMessage.findMany({
        where: {
          userId,
          tenantId,
          deliveredAt: null,
          expiresAt: { gt: new Date() },
          ...(cursor && { createdAt: { gt: new Date(cursor) } }),
        },
        orderBy: [
          { priority: 'desc' }, // High priority first
          { createdAt: 'asc' }, // Then oldest first (preserve order)
        ],
        take: this.MAX_BATCH_SIZE,
      })

      if (messages.length === 0) {
        return { delivered: 0, hasMore: false }
      }

      // Emit each message to the socket
      for (const msg of messages) {
        try {
          socket.emit(msg.eventName, msg.payload)
          wsMessagesDelivered.inc({ tenant_id: tenantId, event_type: msg.eventName })
        } catch (emitError) {
          logger.warn({ err: emitError, messageId: msg.id, event: msg.eventName }, 'Failed to emit queued message')
        }
      }

      // Mark as delivered
      const messageIds = messages.map((m) => m.id)
      await prisma.pendingMessage.updateMany({
        where: { id: { in: messageIds } },
        data: { deliveredAt: new Date() },
      })

      // Update pending count metric
      wsPendingMessages.dec({ tenant_id: tenantId }, messages.length)

      // Determine if there are more messages
      const lastMessage = messages[messages.length - 1]
      const hasMore = messages.length === this.MAX_BATCH_SIZE

      logger.info({ userId, count: messages.length, hasMore }, 'Delivered pending messages')

      return {
        delivered: messages.length,
        cursor: hasMore ? lastMessage.createdAt.toISOString() : undefined,
        hasMore,
      }
    } catch (error) {
      logger.error({ err: error, userId }, 'Failed to deliver pending messages')
      return { delivered: 0, hasMore: false }
    }
  }

  /**
   * Deliver all pending messages with pagination.
   * Handles multiple batches with delays to prevent overwhelming the client.
   */
  async deliverAllPendingMessages(userId: string, tenantId: string, socket: Socket): Promise<number> {
    let totalDelivered = 0
    let cursor: string | undefined
    let hasMore = true

    while (hasMore) {
      const result = await this.deliverPendingMessages(userId, tenantId, socket, cursor)
      totalDelivered += result.delivered
      cursor = result.cursor
      hasMore = result.hasMore

      // Small delay between batches to prevent overwhelming client
      if (hasMore) {
        await this.delay(this.BATCH_DELAY_MS)
      }
    }

    if (totalDelivered > 0) {
      logger.info({ userId, totalDelivered }, 'Completed pending message delivery')
    }

    return totalDelivered
  }

  /**
   * Get count of pending messages for a user.
   */
  async getPendingCount(userId: string, tenantId: string): Promise<number> {
    return prisma.pendingMessage.count({
      where: {
        userId,
        tenantId,
        deliveredAt: null,
        expiresAt: { gt: new Date() },
      },
    })
  }

  /**
   * Clean up expired and delivered messages.
   * Should be run periodically (e.g., daily cron job).
   */
  async cleanExpiredMessages(): Promise<{ expired: number; delivered: number }> {
    const now = new Date()
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000)

    try {
      // Delete expired messages
      const expiredResult = await prisma.pendingMessage.deleteMany({
        where: {
          expiresAt: { lt: now },
        },
      })

      // Delete delivered messages older than 24 hours
      const deliveredResult = await prisma.pendingMessage.deleteMany({
        where: {
          deliveredAt: { not: null },
          createdAt: { lt: oneDayAgo },
        },
      })

      logger.info(
        { expiredCount: expiredResult.count, deliveredCount: deliveredResult.count },
        'Cleaned up pending messages'
      )

      return {
        expired: expiredResult.count,
        delivered: deliveredResult.count,
      }
    } catch (error) {
      logger.error({ err: error }, 'Failed to clean expired messages')
      throw error
    }
  }

  /**
   * Get statistics about the message queue.
   */
  async getQueueStats(tenantId?: string): Promise<{
    pending: number
    expired: number
    deliveredLast24h: number
  }> {
    const now = new Date()
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000)

    const whereClause = tenantId ? { tenantId } : {}

    const [pending, expired, deliveredLast24h] = await Promise.all([
      prisma.pendingMessage.count({
        where: {
          ...whereClause,
          deliveredAt: null,
          expiresAt: { gt: now },
        },
      }),
      prisma.pendingMessage.count({
        where: {
          ...whereClause,
          expiresAt: { lt: now },
        },
      }),
      prisma.pendingMessage.count({
        where: {
          ...whereClause,
          deliveredAt: { gte: oneDayAgo },
        },
      }),
    ])

    return { pending, expired, deliveredLast24h }
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms))
  }
}

// Singleton export
export const messageQueueService = new MessageQueueService()
