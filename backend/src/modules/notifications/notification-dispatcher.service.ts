import { prisma } from '../../config/database.js'
import { logger } from '../../utils/logger.js'
import { emitToUser } from '../../services/websocket.service.js'
import { shouldNotify } from '../settings/notification-preferences.service.js'
import { queueNotificationEmail } from '../../jobs/index.js'
import type { NotificationEvent, NotificationEventType } from './notification-events.js'
import { EVENT_TO_PREFERENCE_FIELD } from './notification-events.js'
import type { NotificationType, Prisma } from '../../generated/prisma/client.js'

/**
 * Centralized notification dispatcher
 * All notifications should go through this service
 */
export class NotificationDispatcher {
  /**
   * Dispatch a notification with preference checking
   * @param event - The notification event to dispatch
   * @returns Created notification or null if user opted out
   */
  async dispatch(event: NotificationEvent): Promise<{ id: string } | null> {
    const { type, tenantId, userId, title, message, link, metadata } = event

    // Get preference field name for this event type
    const preferenceField = EVENT_TO_PREFERENCE_FIELD[type]

    // Check in-app preference (system notifications always sent)
    if (type !== 'system') {
      const shouldSendInApp = await shouldNotify(userId, preferenceField, 'inApp')
      if (!shouldSendInApp) {
        logger.debug({ userId, type, preferenceField }, 'User opted out of in-app notification')
        return null
      }
    }

    // Create the notification
    const notification = await prisma.notification.create({
      data: {
        tenantId,
        userId,
        type: this.mapToNotificationType(type),
        title,
        message,
        link,
        metadata: (metadata as Prisma.InputJsonValue) ?? undefined,
      },
    })

    // Emit via WebSocket for real-time delivery
    emitToUser(userId, 'notification', {
      id: notification.id,
      type: notification.type,
      title: notification.title,
      message: notification.message,
      link: notification.link,
      metadata: notification.metadata,
      createdAt: notification.createdAt,
      isRead: false,
    })

    logger.info({ notificationId: notification.id, userId, type }, 'Notification dispatched')

    // Check email preference and queue email
    if (type !== 'system') {
      try {
        const shouldSendEmail = await shouldNotify(userId, preferenceField, 'email')
        if (shouldSendEmail) {
          await queueNotificationEmail({
            notificationId: notification.id,
            userId,
            tenantId,
            type,
          })
          logger.debug({ notificationId: notification.id, userId, type }, 'Notification email queued')
        } else {
          logger.debug({ userId, type, preferenceField }, 'User opted out of email notification')
        }
      } catch (emailError) {
        // Log but don't fail the notification - email is secondary to in-app
        logger.warn(
          {
            notificationId: notification.id,
            userId,
            type,
            error: emailError instanceof Error ? emailError.message : 'Unknown error',
          },
          'Failed to queue notification email, continuing with in-app delivery'
        )
      }
    }

    return { id: notification.id }
  }

  /**
   * Dispatch to multiple users (with preference checking per user)
   */
  async dispatchToMany(
    baseEvent: Omit<NotificationEvent, 'userId'>,
    userIds: string[]
  ): Promise<{ sent: number; skipped: number }> {
    let sent = 0
    let skipped = 0

    for (const userId of userIds) {
      const result = await this.dispatch({ ...baseEvent, userId })
      if (result) {
        sent++
      } else {
        skipped++
      }
    }

    return { sent, skipped }
  }

  /**
   * Map event type to Prisma NotificationType enum
   */
  private mapToNotificationType(eventType: NotificationEventType): NotificationType {
    // The event types match the enum values (snake_case)
    return eventType as NotificationType
  }
}

// Singleton instance
export const notificationDispatcher = new NotificationDispatcher()
