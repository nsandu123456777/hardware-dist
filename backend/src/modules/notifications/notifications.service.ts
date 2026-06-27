/**
 * Notifications Service
 *
 * Handles user notification management including:
 * - Creating notifications for various events
 * - Retrieving user notifications
 * - Marking notifications as read
 * - Notification cleanup
 */

import { prisma } from '../../config/index.js'
import type { NotificationType, Prisma } from '../../generated/prisma/client.js'
import { logger } from '../../utils/logger.js'
import { emitToUser } from '../../services/websocket.service.js'

export interface CreateNotificationInput {
  tenantId: string
  userId: string
  type: NotificationType
  title: string
  message?: string
  link?: string
  metadata?: Prisma.InputJsonValue
}

export interface NotificationListOptions {
  unreadOnly?: boolean
  limit?: number
  offset?: number
}

export class NotificationsService {
  /**
   * Create a notification
   */
  async create(data: CreateNotificationInput) {
    const notification = await prisma.notification.create({
      data: {
        tenantId: data.tenantId,
        userId: data.userId,
        type: data.type,
        title: data.title,
        message: data.message,
        link: data.link,
        metadata: data.metadata,
      },
    })

    logger.debug({ notificationId: notification.id, userId: data.userId, type: data.type }, 'Notification created')

    return notification
  }

  /**
   * Get notifications for a user
   */
  async getForUser(userId: string, options: NotificationListOptions = {}) {
    const { unreadOnly = false, limit = 50, offset = 0 } = options

    const notifications = await prisma.notification.findMany({
      where: {
        userId,
        ...(unreadOnly && { isRead: false }),
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    })

    return notifications
  }

  /**
   * Get notifications with unread count in a single query
   * Optimized to avoid N+1 by combining list and count queries
   */
  async getForUserWithCount(userId: string, options: NotificationListOptions = {}) {
    const { unreadOnly = false, limit = 50, offset = 0 } = options

    // Run both queries in parallel
    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: {
          userId,
          ...(unreadOnly && { isRead: false }),
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      prisma.notification.count({
        where: { userId, isRead: false },
      }),
    ])

    return { notifications, unreadCount }
  }

  /**
   * Get unread count for a user
   */
  async getUnreadCount(userId: string): Promise<number> {
    return prisma.notification.count({
      where: { userId, isRead: false },
    })
  }

  /**
   * Mark a notification as read
   */
  async markAsRead(notificationId: string, userId: string) {
    const result = await prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { isRead: true, readAt: new Date() },
    })

    if (result.count > 0) {
      logger.debug({ notificationId, userId }, 'Notification marked as read')
    }

    return result.count > 0
  }

  /**
   * Mark all notifications as read for a user
   */
  async markAllAsRead(userId: string) {
    const result = await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    })

    logger.debug({ userId, count: result.count }, 'All notifications marked as read')

    return result.count
  }

  /**
   * Delete a notification
   */
  async delete(notificationId: string, userId: string) {
    const result = await prisma.notification.deleteMany({
      where: { id: notificationId, userId },
    })

    if (result.count > 0) {
      logger.debug({ notificationId, userId }, 'Notification deleted')
    }

    return result.count > 0
  }

  /**
   * Delete old notifications (cleanup job)
   * Deletes read notifications older than 30 days
   */
  async cleanupOldNotifications(daysOld = 30) {
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - daysOld)

    const result = await prisma.notification.deleteMany({
      where: {
        isRead: true,
        createdAt: { lt: cutoffDate },
      },
    })

    logger.info({ deletedCount: result.count, daysOld }, 'Old notifications cleaned up')

    return result.count
  }

  // ============================================
  // Helper methods for creating specific notification types
  // ============================================

  /**
   * Notify user of task assignment
   */
  async notifyTaskAssigned(tenantId: string, userId: string, taskTitle: string, taskId: string, assignedBy?: string) {
    return this.create({
      tenantId,
      userId,
      type: 'task_assigned',
      title: 'Task Assigned',
      message: `You've been assigned: ${taskTitle}`,
      link: `/activities?task=${taskId}`,
      metadata: { taskId, assignedBy },
    })
  }

  /**
   * Notify user of task due soon
   */
  async notifyTaskDue(tenantId: string, userId: string, taskTitle: string, taskId: string, dueDate: Date) {
    return this.create({
      tenantId,
      userId,
      type: 'task_due',
      title: 'Task Due Soon',
      message: `"${taskTitle}" is due soon`,
      link: `/activities?task=${taskId}`,
      metadata: { taskId, dueDate: dueDate.toISOString() },
    })
  }

  /**
   * Notify user of new email received
   */
  async notifyEmailReceived(
    tenantId: string,
    userId: string,
    subject: string,
    conversationId: string,
    fromEmail: string
  ) {
    return this.create({
      tenantId,
      userId,
      type: 'email_received',
      title: 'New Email',
      message: subject || 'No subject',
      link: `/inbox?conversationId=${conversationId}`,
      metadata: { conversationId, fromEmail },
    })
  }

  /**
   * Notify user of sequence reply
   */
  async notifySequenceReply(
    tenantId: string,
    userId: string,
    contactName: string,
    sequenceId: string,
    enrollmentId: string
  ) {
    return this.create({
      tenantId,
      userId,
      type: 'sequence_reply',
      title: 'Sequence Reply',
      message: `${contactName} replied to your sequence`,
      link: `/sequences/${sequenceId}`,
      metadata: { sequenceId, enrollmentId, contactName },
    })
  }

  /**
   * Notify user of deal won
   */
  async notifyDealWon(tenantId: string, userId: string, dealName: string, dealId: string, value?: number) {
    return this.create({
      tenantId,
      userId,
      type: 'deal_won',
      title: 'Deal Won! 🎉',
      message: `Congratulations! "${dealName}" has been won`,
      link: `/deals/${dealId}`,
      metadata: { dealId, value },
    })
  }

  /**
   * Notify user of deal lost
   */
  async notifyDealLost(tenantId: string, userId: string, dealName: string, dealId: string, reason?: string) {
    return this.create({
      tenantId,
      userId,
      type: 'deal_lost',
      title: 'Deal Lost',
      message: `"${dealName}" has been marked as lost`,
      link: `/deals/${dealId}`,
      metadata: { dealId, reason },
    })
  }

  /**
   * Create a system notification
   */
  async notifySystem(tenantId: string, userId: string, title: string, message: string, link?: string) {
    return this.create({
      tenantId,
      userId,
      type: 'system',
      title,
      message,
      link,
    })
  }

  // ============================================
  // Quote notification helpers
  // ============================================

  /**
   * Notify user when their quote is viewed
   */
  async notifyQuoteViewed(
    tenantId: string,
    userId: string,
    quoteNumber: string,
    quoteId: string,
    viewerEmail?: string
  ) {
    return this.create({
      tenantId,
      userId,
      type: 'quote_viewed',
      title: 'Quote Viewed',
      message: viewerEmail
        ? `Your quote ${quoteNumber} was viewed by ${viewerEmail}`
        : `Your quote ${quoteNumber} was viewed`,
      link: `/quotes/${quoteId}`,
      metadata: { quoteId, quoteNumber, viewerEmail },
    })
  }

  /**
   * Notify user when their quote is accepted
   */
  async notifyQuoteAccepted(
    tenantId: string,
    userId: string,
    quoteNumber: string,
    quoteId: string,
    companyName?: string
  ) {
    return this.create({
      tenantId,
      userId,
      type: 'quote_accepted',
      title: 'Quote Accepted! 🎉',
      message: companyName
        ? `${companyName} accepted your quote ${quoteNumber}`
        : `Your quote ${quoteNumber} has been accepted`,
      link: `/quotes/${quoteId}`,
      metadata: { quoteId, quoteNumber, companyName },
    })
  }

  /**
   * Notify user when their quote is rejected
   */
  async notifyQuoteRejected(
    tenantId: string,
    userId: string,
    quoteNumber: string,
    quoteId: string,
    companyName?: string
  ) {
    return this.create({
      tenantId,
      userId,
      type: 'quote_rejected',
      title: 'Quote Rejected',
      message: companyName
        ? `${companyName} rejected your quote ${quoteNumber}`
        : `Your quote ${quoteNumber} was rejected`,
      link: `/quotes/${quoteId}`,
      metadata: { quoteId, quoteNumber, companyName },
    })
  }

  // ============================================
  // Meeting notification helpers
  // ============================================

  /**
   * Notify user when a meeting is booked
   */
  async notifyMeetingBooked(
    tenantId: string,
    userId: string,
    guestName: string,
    guestEmail: string,
    meetingTypeName: string,
    startTime: Date,
    bookingId: string
  ) {
    return this.create({
      tenantId,
      userId,
      type: 'meeting_booked',
      title: 'New Meeting Booked',
      message: `${guestName} booked a ${meetingTypeName}`,
      link: `/scheduler`,
      metadata: {
        bookingId,
        guestName,
        guestEmail,
        meetingTypeName,
        startTime: startTime.toISOString(),
      },
    })
  }

  // ============================================
  // Conversation notification helpers
  // ============================================

  /**
   * Notify user when a conversation is assigned to them
   */
  async notifyConversationAssigned(
    tenantId: string,
    userId: string,
    conversationId: string,
    assignerName: string,
    contactOrSenderName: string
  ) {
    return this.create({
      tenantId,
      userId,
      type: 'conversation_assigned',
      title: 'Conversation assigned',
      message: `${assignerName} assigned you a conversation from ${contactOrSenderName}`,
      link: `/inbox?conversationId=${conversationId}`,
      metadata: { conversationId, assignerName },
    })
  }

  /**
   * Notify a user that they were mentioned in a conversation note
   */
  async notifyMention(
    tenantId: string,
    mentionedUserId: string,
    authorId: string,
    authorName: string,
    conversationId: string,
    contactName: string
  ): Promise<void> {
    // Don't notify if user mentions themselves
    if (mentionedUserId === authorId) {
      return
    }

    const notification = await prisma.notification.create({
      data: {
        tenantId,
        userId: mentionedUserId,
        type: 'mention',
        title: 'You were mentioned',
        message: `${authorName} mentioned you in a conversation with ${contactName}`,
        link: `/inbox?conversationId=${conversationId}`,
      },
    })

    // Emit WebSocket event to the mentioned user
    emitToUser(mentionedUserId, 'notification', {
      id: notification.id,
      type: notification.type,
      title: notification.title,
      message: notification.message,
      link: notification.link,
      createdAt: notification.createdAt,
      isRead: false,
    })

    logger.info({ tenantId, mentionedUserId, authorId, conversationId }, 'Mention notification sent')
  }
}

export const notificationsService = new NotificationsService()
