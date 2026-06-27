import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { authenticate } from '../../middleware/authenticate.js'
import * as notificationPreferencesService from './notification-preferences.service.js'

const channelPreferenceSchema = z.object({
  email: z.boolean(),
  inApp: z.boolean(),
})

const updateSchema = z.object({
  emailEnabled: z.boolean().optional(),
  inAppEnabled: z.boolean().optional(),
  dealCreated: channelPreferenceSchema.optional(),
  dealStageChanged: channelPreferenceSchema.optional(),
  dealWon: channelPreferenceSchema.optional(),
  dealLost: channelPreferenceSchema.optional(),
  taskAssigned: channelPreferenceSchema.optional(),
  taskDueSoon: channelPreferenceSchema.optional(),
  taskOverdue: channelPreferenceSchema.optional(),
  taskCompleted: channelPreferenceSchema.optional(),
  contactCreated: channelPreferenceSchema.optional(),
  contactUpdated: channelPreferenceSchema.optional(),
  teamMemberJoined: channelPreferenceSchema.optional(),
  teamMemberLeft: channelPreferenceSchema.optional(),
  sequenceCompleted: channelPreferenceSchema.optional(),
  sequenceError: channelPreferenceSchema.optional(),
  sequenceReply: channelPreferenceSchema.optional(),
  invoicePaid: channelPreferenceSchema.optional(),
  invoiceOverdue: channelPreferenceSchema.optional(),
  quoteViewed: channelPreferenceSchema.optional(),
  quoteAccepted: channelPreferenceSchema.optional(),
  quoteRejected: channelPreferenceSchema.optional(),
  quoteExpired: channelPreferenceSchema.optional(),
  meetingBooked: channelPreferenceSchema.optional(),
  meetingCancelled: channelPreferenceSchema.optional(),
  meetingRescheduled: channelPreferenceSchema.optional(),
  meetingReminder: channelPreferenceSchema.optional(),
  emailReceived: channelPreferenceSchema.optional(),
  conversationAssigned: channelPreferenceSchema.optional(),
  mention: channelPreferenceSchema.optional(),
  dailyDigest: z.boolean().optional(),
  weeklyDigest: z.boolean().optional(),
  digestTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .optional(),
  digestTimezone: z.string().optional(),
})

export default async function notificationPreferencesRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate)

  app.get('/', async (request, reply) => {
    try {
      if (!request.userId || !request.tenantId) {
        return reply.code(401).send({
          success: false,
          error: 'User ID or Tenant ID missing from request',
        })
      }

      const prefs = await notificationPreferencesService.getNotificationPreferences(request.userId, request.tenantId)
      return { success: true, data: prefs }
    } catch (error) {
      request.log.error({ error, userId: request.userId }, 'Failed to get notification preferences')
      return reply.code(500).send({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to load notification preferences',
      })
    }
  })

  app.patch('/', async (request, reply) => {
    try {
      if (!request.userId || !request.tenantId) {
        return reply.code(401).send({
          success: false,
          error: 'User ID or Tenant ID missing from request',
        })
      }

      const input = updateSchema.parse(request.body)
      const prefs = await notificationPreferencesService.updateNotificationPreferences(
        request.userId,
        request.tenantId,
        input
      )
      return { success: true, data: prefs }
    } catch (error) {
      request.log.error({ error, userId: request.userId }, 'Failed to update notification preferences')
      return reply.code(500).send({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update notification preferences',
      })
    }
  })
}
