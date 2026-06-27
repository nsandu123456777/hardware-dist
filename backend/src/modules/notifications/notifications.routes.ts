/**
 * Notifications Routes
 *
 * API endpoints for notification management.
 * All routes require authentication.
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { notificationsService } from './notifications.service.js'
import { authenticate } from '../../middleware/authenticate.js'
import { success, badRequest } from '../../utils/response.js'

interface NotificationParams {
  id: string
}

interface NotificationQuery {
  unreadOnly?: string
  limit?: string
  offset?: string
}

export default async function notificationsRoutes(app: FastifyInstance) {
  // All notification routes require authentication
  app.addHook('preHandler', authenticate)

  /**
   * GET /notifications
   * Get notifications for the current user
   */
  app.get<{ Querystring: NotificationQuery }>(
    '/',
    async (request: FastifyRequest<{ Querystring: NotificationQuery }>, reply: FastifyReply) => {
      const userId = request.user!.userId
      const { unreadOnly, limit, offset } = request.query

      // Use optimized method that fetches list and count in parallel
      const { notifications, unreadCount } = await notificationsService.getForUserWithCount(userId, {
        unreadOnly: unreadOnly === 'true',
        limit: limit ? parseInt(limit, 10) : 50,
        offset: offset ? parseInt(offset, 10) : 0,
      })

      return success(reply, { notifications, unreadCount })
    }
  )

  /**
   * GET /notifications/unread-count
   * Get only the unread notification count
   */
  app.get('/unread-count', async (request: FastifyRequest, reply: FastifyReply) => {
    const userId = request.user!.userId
    const count = await notificationsService.getUnreadCount(userId)
    return success(reply, { count })
  })

  /**
   * PATCH /notifications/:id/read
   * Mark a single notification as read
   */
  app.patch<{ Params: NotificationParams }>(
    '/:id/read',
    async (request: FastifyRequest<{ Params: NotificationParams }>, reply: FastifyReply) => {
      const userId = request.user!.userId
      const { id } = request.params

      const marked = await notificationsService.markAsRead(id, userId)

      if (!marked) {
        return badRequest(reply, 'Notification not found')
      }

      return success(reply, { success: true })
    }
  )

  /**
   * POST /notifications/mark-all-read
   * Mark all notifications as read
   */
  app.post('/mark-all-read', async (request: FastifyRequest, reply: FastifyReply) => {
    const userId = request.user!.userId
    const count = await notificationsService.markAllAsRead(userId)
    return success(reply, { success: true, count })
  })

  /**
   * DELETE /notifications/:id
   * Delete a notification
   */
  app.delete<{ Params: NotificationParams }>(
    '/:id',
    async (request: FastifyRequest<{ Params: NotificationParams }>, reply: FastifyReply) => {
      const userId = request.user!.userId
      const { id } = request.params

      const deleted = await notificationsService.delete(id, userId)

      if (!deleted) {
        return badRequest(reply, 'Notification not found')
      }

      return success(reply, { success: true })
    }
  )
}
