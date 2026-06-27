/**
 * Integrations Routes
 *
 * Handles OAuth flows and settings for:
 * - Google Calendar integration
 * - Zoom integration
 *
 * Routes:
 * - GET  /integrations/status                      - Get all integration statuses
 * - POST /integrations/calendar/google/init        - Get OAuth URL (authenticated)
 * - GET  /integrations/calendar/google/callback    - Google OAuth callback (public)
 * - DELETE /integrations/calendar/google           - Disconnect Google Calendar
 * - GET  /integrations/calendar/google/calendars   - List user's calendars
 * - PATCH /integrations/calendar/google            - Update calendar settings
 * - POST /integrations/zoom/init                   - Get OAuth URL (authenticated)
 * - GET  /integrations/zoom/callback               - Zoom OAuth callback (public)
 * - DELETE /integrations/zoom                      - Disconnect Zoom
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { prisma } from '../../config/database.js'
import { env } from '../../config/env.js'
import { authenticate } from '../../middleware/authenticate.js'
import { encrypt, decrypt } from '../../utils/encryption.js'
import { logger } from '../../utils/logger.js'
import { googleCalendarService } from '../../services/google-calendar.service.js'
import { zoomService } from '../../services/zoom.service.js'
import {
  updateCalendarSettingsSchema,
  type UpdateCalendarSettingsInput,
  type IntegrationsStatusResponse,
  type CalendarInfo,
} from './integrations.schema.js'

// ============================================
// State Encryption/Decryption
// ============================================

// OAuth state expiry time (10 minutes)
const STATE_EXPIRY_MS = 10 * 60 * 1000

interface OAuthState {
  userId: string
  tenantId: string
  returnUrl: string
  timestamp: number
}

function encryptState(state: OAuthState): string {
  return encrypt(JSON.stringify(state))
}

function decryptState(encrypted: string): OAuthState {
  return JSON.parse(decrypt(encrypted))
}

function validateState(state: OAuthState): { valid: boolean; error?: string } {
  // Check if state has expired
  if (Date.now() - state.timestamp > STATE_EXPIRY_MS) {
    return { valid: false, error: 'expired' }
  }

  // Validate required fields
  if (!state.userId || !state.tenantId) {
    return { valid: false, error: 'invalid_state' }
  }

  return { valid: true }
}

// ============================================
// Route Definitions
// ============================================

export async function integrationsRoutes(app: FastifyInstance) {
  // ----------------------------------------
  // Get Integration Status
  // ----------------------------------------
  app.get('/status', { preHandler: [authenticate] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const userId = request.user!.userId

    // Fetch all connections for this user
    const [calendarConnections, zoomConnection] = await Promise.all([
      prisma.calendarConnection.findMany({
        where: { userId },
        select: {
          provider: true,
          email: true,
          calendarId: true,
          syncEnabled: true,
          checkConflicts: true,
          createEvents: true,
          status: true,
          lastSyncedAt: true,
        },
      }),
      prisma.zoomConnection.findFirst({
        where: { userId },
        select: {
          email: true,
          zoomUserId: true,
          status: true,
        },
      }),
    ])

    const googleCalendar = calendarConnections.find((c) => c.provider === 'google')
    const outlookCalendar = calendarConnections.find((c) => c.provider === 'outlook')

    const response: IntegrationsStatusResponse = {
      calendar: {
        google: googleCalendar
          ? {
              provider: 'google',
              email: googleCalendar.email,
              calendarId: googleCalendar.calendarId,
              syncEnabled: googleCalendar.syncEnabled,
              checkConflicts: googleCalendar.checkConflicts,
              createEvents: googleCalendar.createEvents,
              status: googleCalendar.status,
              lastSyncedAt: googleCalendar.lastSyncedAt,
            }
          : null,
        outlook: outlookCalendar
          ? {
              provider: 'outlook',
              email: outlookCalendar.email,
              calendarId: outlookCalendar.calendarId,
              syncEnabled: outlookCalendar.syncEnabled,
              checkConflicts: outlookCalendar.checkConflicts,
              createEvents: outlookCalendar.createEvents,
              status: outlookCalendar.status,
              lastSyncedAt: outlookCalendar.lastSyncedAt,
            }
          : null,
      },
      zoom: zoomConnection
        ? {
            email: zoomConnection.email,
            zoomUserId: zoomConnection.zoomUserId,
            status: zoomConnection.status,
          }
        : null,
    }

    return reply.send(response)
  })

  // ----------------------------------------
  // Google Calendar - Init OAuth (Two-Step)
  // ----------------------------------------
  app.post(
    '/calendar/google/init',
    { preHandler: [authenticate] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      if (!googleCalendarService.isConfigured()) {
        return reply.status(503).send({
          error: 'Google Calendar integration is not configured',
        })
      }

      const body = request.body as { returnUrl?: string }
      const returnUrl = body.returnUrl || '/settings'

      // Encrypt user info into state with timestamp
      const state = encryptState({
        userId: request.user!.userId,
        tenantId: request.tenant!.id,
        returnUrl,
        timestamp: Date.now(),
      })

      const authUrl = googleCalendarService.getAuthorizationUrl(state)

      return reply.send({ authUrl })
    }
  )

  // ----------------------------------------
  // Google Calendar - OAuth Callback (Public)
  // ----------------------------------------
  app.get('/calendar/google/callback', async (request: FastifyRequest, reply: FastifyReply) => {
    const query = request.query as { code?: string; state?: string; error?: string }

    if (query.error) {
      logger.warn({ error: query.error }, 'Google Calendar OAuth error')
      return reply.redirect(`${env.FRONTEND_URL}/settings?error=google_calendar_denied`)
    }

    if (!query.code || !query.state) {
      return reply.redirect(`${env.FRONTEND_URL}/settings?error=google_calendar_invalid`)
    }

    try {
      // Decrypt and validate state
      let state: OAuthState
      try {
        state = decryptState(query.state)
      } catch {
        logger.warn('Failed to decrypt OAuth state')
        return reply.redirect(`${env.FRONTEND_URL}/settings?error=google_calendar_invalid`)
      }

      const validation = validateState(state)
      if (!validation.valid) {
        logger.warn({ error: validation.error }, 'Invalid OAuth state')
        return reply.redirect(`${env.FRONTEND_URL}/settings?error=google_calendar_${validation.error}`)
      }

      const { userId, tenantId, returnUrl } = state

      // Exchange code for tokens
      const tokens = await googleCalendarService.exchangeCodeForTokens(query.code)

      if (!tokens.access_token || !tokens.refresh_token) {
        throw new Error('Missing tokens in response')
      }

      // Get user's email and calendar list
      const [email, calendars] = await Promise.all([
        googleCalendarService.getUserEmail(tokens.access_token),
        googleCalendarService.getCalendarList(tokens.access_token),
      ])

      const primaryCalendar = calendars.find((c) => c.primary) || calendars[0]

      // Upsert connection (update if exists, create if not)
      await prisma.calendarConnection.upsert({
        where: {
          userId_provider: { userId, provider: 'google' },
        },
        create: {
          userId,
          tenantId,
          provider: 'google',
          accessToken: encrypt(tokens.access_token),
          refreshToken: encrypt(tokens.refresh_token),
          tokenExpiresAt: new Date(tokens.expiry_date || Date.now() + 3600 * 1000),
          calendarId: primaryCalendar?.id || 'primary',
          email,
          status: 'active',
        },
        update: {
          accessToken: encrypt(tokens.access_token),
          refreshToken: encrypt(tokens.refresh_token),
          tokenExpiresAt: new Date(tokens.expiry_date || Date.now() + 3600 * 1000),
          email,
          status: 'active',
          lastError: null,
        },
      })

      logger.info({ userId, email }, 'Google Calendar connected successfully')

      return reply.redirect(`${env.FRONTEND_URL}${returnUrl}?connected=google_calendar`)
    } catch (error) {
      logger.error(
        { error: error instanceof Error ? error.message : 'Unknown error' },
        'Google Calendar OAuth callback failed'
      )
      return reply.redirect(`${env.FRONTEND_URL}/settings?error=google_calendar_failed`)
    }
  })

  // ----------------------------------------
  // Google Calendar - Disconnect
  // ----------------------------------------
  app.delete(
    '/calendar/google',
    { preHandler: [authenticate] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const userId = request.user!.userId

      await prisma.calendarConnection.deleteMany({
        where: { userId, provider: 'google' },
      })

      logger.info({ userId }, 'Google Calendar disconnected')

      return reply.send({ success: true })
    }
  )

  // ----------------------------------------
  // Google Calendar - List Calendars
  // ----------------------------------------
  app.get(
    '/calendar/google/calendars',
    { preHandler: [authenticate] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const userId = request.user!.userId

      try {
        const { accessToken } = await googleCalendarService.getValidTokens(userId)
        const calendars = await googleCalendarService.getCalendarList(accessToken)

        return reply.send({ calendars } as { calendars: CalendarInfo[] })
      } catch (error) {
        if (error instanceof Error && error.message === 'Google Calendar not connected') {
          return reply.status(404).send({ error: 'Google Calendar not connected' })
        }
        throw error
      }
    }
  )

  // ----------------------------------------
  // Google Calendar - Update Settings
  // ----------------------------------------
  app.patch(
    '/calendar/google',
    { preHandler: [authenticate] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const userId = request.user!.userId
      const input = updateCalendarSettingsSchema.parse(request.body) as UpdateCalendarSettingsInput

      const connection = await prisma.calendarConnection.findFirst({
        where: { userId, provider: 'google' },
      })

      if (!connection) {
        return reply.status(404).send({ error: 'Google Calendar not connected' })
      }

      const updated = await prisma.calendarConnection.update({
        where: { id: connection.id },
        data: {
          ...(input.calendarId !== undefined && { calendarId: input.calendarId }),
          ...(input.syncEnabled !== undefined && { syncEnabled: input.syncEnabled }),
          ...(input.checkConflicts !== undefined && { checkConflicts: input.checkConflicts }),
          ...(input.createEvents !== undefined && { createEvents: input.createEvents }),
        },
        select: {
          calendarId: true,
          syncEnabled: true,
          checkConflicts: true,
          createEvents: true,
        },
      })

      return reply.send(updated)
    }
  )

  // ----------------------------------------
  // Zoom - Init OAuth (Two-Step)
  // ----------------------------------------
  app.post('/zoom/init', { preHandler: [authenticate] }, async (request: FastifyRequest, reply: FastifyReply) => {
    if (!zoomService.isConfigured()) {
      return reply.status(503).send({
        error: 'Zoom integration is not configured',
      })
    }

    const body = request.body as { returnUrl?: string }
    const returnUrl = body.returnUrl || '/settings'

    // Encrypt user info into state with timestamp
    const state = encryptState({
      userId: request.user!.userId,
      tenantId: request.tenant!.id,
      returnUrl,
      timestamp: Date.now(),
    })

    const authUrl = zoomService.getAuthorizationUrl(state)

    return reply.send({ authUrl })
  })

  // ----------------------------------------
  // Zoom - OAuth Callback (Public)
  // ----------------------------------------
  app.get('/zoom/callback', async (request: FastifyRequest, reply: FastifyReply) => {
    const query = request.query as { code?: string; state?: string; error?: string }

    if (query.error) {
      logger.warn({ error: query.error }, 'Zoom OAuth error')
      return reply.redirect(`${env.FRONTEND_URL}/settings?error=zoom_denied`)
    }

    if (!query.code || !query.state) {
      return reply.redirect(`${env.FRONTEND_URL}/settings?error=zoom_invalid`)
    }

    try {
      // Decrypt and validate state
      let state: OAuthState
      try {
        state = decryptState(query.state)
      } catch {
        logger.warn('Failed to decrypt OAuth state')
        return reply.redirect(`${env.FRONTEND_URL}/settings?error=zoom_invalid`)
      }

      const validation = validateState(state)
      if (!validation.valid) {
        logger.warn({ error: validation.error }, 'Invalid OAuth state')
        return reply.redirect(`${env.FRONTEND_URL}/settings?error=zoom_${validation.error}`)
      }

      const { userId, tenantId, returnUrl } = state

      // Exchange code for tokens
      const tokens = await zoomService.exchangeCodeForTokens(query.code)

      // Get Zoom user info
      const userInfo = await zoomService.getUserInfo(tokens.access_token)

      // Upsert connection
      await prisma.zoomConnection.upsert({
        where: { userId },
        create: {
          userId,
          tenantId,
          accessToken: encrypt(tokens.access_token),
          refreshToken: encrypt(tokens.refresh_token),
          tokenExpiresAt: new Date(Date.now() + tokens.expires_in * 1000),
          zoomUserId: userInfo.id,
          email: userInfo.email,
          status: 'active',
        },
        update: {
          accessToken: encrypt(tokens.access_token),
          refreshToken: encrypt(tokens.refresh_token),
          tokenExpiresAt: new Date(Date.now() + tokens.expires_in * 1000),
          zoomUserId: userInfo.id,
          email: userInfo.email,
          status: 'active',
          lastError: null,
        },
      })

      logger.info({ userId, email: userInfo.email }, 'Zoom connected successfully')

      return reply.redirect(`${env.FRONTEND_URL}${returnUrl}?connected=zoom`)
    } catch (error) {
      logger.error({ error: error instanceof Error ? error.message : 'Unknown error' }, 'Zoom OAuth callback failed')
      return reply.redirect(`${env.FRONTEND_URL}/settings?error=zoom_failed`)
    }
  })

  // ----------------------------------------
  // Zoom - Disconnect
  // ----------------------------------------
  app.delete('/zoom', { preHandler: [authenticate] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const userId = request.user!.userId

    await prisma.zoomConnection.deleteMany({
      where: { userId },
    })

    logger.info({ userId }, 'Zoom disconnected')

    return reply.send({ success: true })
  })
}
