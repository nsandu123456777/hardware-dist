/**
 * Google Calendar Service
 *
 * Handles OAuth flow and Google Calendar API operations for:
 * - Checking availability (freebusy queries)
 * - Creating calendar events on booking
 * - Updating/deleting events on booking changes
 * - Google Meet link generation
 *
 * Uses the googleapis library for API calls.
 */

import type { calendar_v3 } from 'googleapis';
import { google } from 'googleapis'
import type { OAuth2Client, Credentials } from 'google-auth-library'
import { env } from '../config/env.js'
import { prisma } from '../config/database.js'
import { encrypt, decrypt } from '../utils/encryption.js'
import { logger } from '../utils/logger.js'

// ============================================
// Types
// ============================================

export interface BusyTime {
  start: Date
  end: Date
}

export interface CalendarEventInput {
  summary: string
  description?: string
  start: Date
  end: Date
  attendees: { email: string; displayName?: string }[]
  location?: string
  generateMeetLink?: boolean
}

export interface CalendarInfo {
  id: string
  summary: string
  primary: boolean
}

interface TokenRefreshResult {
  accessToken: string
  refreshToken: string
  expiresAt: Date
}

// ============================================
// OAuth Configuration
// ============================================

const GOOGLE_CALENDAR_SCOPES = [
  'https://www.googleapis.com/auth/calendar.readonly', // Read calendar for availability
  'https://www.googleapis.com/auth/calendar.events', // Create/update/delete events
  'https://www.googleapis.com/auth/userinfo.email', // Get user email
]

/**
 * Check if Google Calendar integration is configured
 */
export function isGoogleCalendarConfigured(): boolean {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)
}

/**
 * Get the redirect URI for Google Calendar OAuth
 */
function getRedirectUri(): string {
  return `${env.BACKEND_URL}/integrations/calendar/google/callback`
}

/**
 * Create a new OAuth2 client
 */
function createOAuth2Client(): OAuth2Client {
  if (!isGoogleCalendarConfigured()) {
    throw new Error('Google Calendar OAuth is not configured')
  }

  return new google.auth.OAuth2(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET, getRedirectUri())
}

// ============================================
// OAuth Flow
// ============================================

/**
 * Generate OAuth authorization URL for user to authorize
 *
 * @param state - Encrypted state containing userId, tenantId, returnUrl
 * @returns Authorization URL to redirect user to
 */
export function getAuthorizationUrl(state: string): string {
  const oauth2Client = createOAuth2Client()

  return oauth2Client.generateAuthUrl({
    access_type: 'offline', // Request refresh token
    prompt: 'consent', // Force consent to always get refresh token
    scope: GOOGLE_CALENDAR_SCOPES,
    state,
  })
}

/**
 * Exchange authorization code for tokens
 *
 * @param code - Authorization code from callback
 * @returns Credentials including access_token, refresh_token, expiry_date
 */
export async function exchangeCodeForTokens(code: string): Promise<Credentials> {
  const oauth2Client = createOAuth2Client()
  const { tokens } = await oauth2Client.getToken(code)
  return tokens
}

/**
 * Refresh an expired access token
 *
 * @param refreshToken - The refresh token
 * @returns New credentials
 */
export async function refreshAccessToken(refreshToken: string): Promise<TokenRefreshResult> {
  const oauth2Client = createOAuth2Client()
  oauth2Client.setCredentials({ refresh_token: refreshToken })

  const { credentials } = await oauth2Client.refreshAccessToken()

  return {
    accessToken: credentials.access_token!,
    refreshToken: credentials.refresh_token || refreshToken, // Google may not return a new refresh token
    expiresAt: new Date(credentials.expiry_date || Date.now() + 3600 * 1000),
  }
}

/**
 * Get user's email from Google
 *
 * @param accessToken - Valid access token
 * @returns User's email address
 */
export async function getUserEmail(accessToken: string): Promise<string> {
  const oauth2Client = createOAuth2Client()
  oauth2Client.setCredentials({ access_token: accessToken })

  const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client })
  const { data } = await oauth2.userinfo.get()

  if (!data.email) {
    throw new Error('Could not retrieve user email from Google')
  }

  return data.email
}

// ============================================
// Token Management
// ============================================

/**
 * Get valid tokens for a user's calendar connection.
 * Automatically refreshes if expired.
 *
 * @param userId - User ID
 * @returns Decrypted access and refresh tokens
 */
export async function getValidTokens(userId: string): Promise<{
  accessToken: string
  refreshToken: string
  connection: NonNullable<Awaited<ReturnType<typeof prisma.calendarConnection.findFirst>>>
}> {
  const connection = await prisma.calendarConnection.findFirst({
    where: { userId, provider: 'google' },
  })

  if (!connection) {
    throw new Error('Google Calendar not connected')
  }

  const accessToken = decrypt(connection.accessToken)
  const refreshToken = decrypt(connection.refreshToken)

  // Check if token is expired (with 5 minute buffer)
  const isExpired = connection.tokenExpiresAt.getTime() < Date.now() + 5 * 60 * 1000

  if (isExpired) {
    logger.debug({ userId }, 'Calendar access token expired, refreshing')

    try {
      const newTokens = await refreshAccessToken(refreshToken)

      // Update stored tokens
      await prisma.calendarConnection.update({
        where: { id: connection.id },
        data: {
          accessToken: encrypt(newTokens.accessToken),
          refreshToken: encrypt(newTokens.refreshToken),
          tokenExpiresAt: newTokens.expiresAt,
          status: 'active',
          lastError: null,
        },
      })

      return {
        accessToken: newTokens.accessToken,
        refreshToken: newTokens.refreshToken,
        connection,
      }
    } catch (error) {
      // Mark connection as having an error
      await prisma.calendarConnection.update({
        where: { id: connection.id },
        data: {
          status: 'error',
          lastError: error instanceof Error ? error.message : 'Token refresh failed',
        },
      })

      throw error
    }
  }

  return { accessToken, refreshToken, connection }
}

// ============================================
// Calendar API Operations
// ============================================

/**
 * Get list of user's calendars
 *
 * @param accessToken - Valid access token
 * @returns List of calendars with id, name, and primary status
 */
export async function getCalendarList(accessToken: string): Promise<CalendarInfo[]> {
  const oauth2Client = createOAuth2Client()
  oauth2Client.setCredentials({ access_token: accessToken })

  const calendar = google.calendar({ version: 'v3', auth: oauth2Client })
  const response = await calendar.calendarList.list()

  return (response.data.items || []).map((cal) => ({
    id: cal.id!,
    summary: cal.summary!,
    primary: cal.primary || false,
  }))
}

/**
 * Get busy times from Google Calendar for a date range
 *
 * @param accessToken - Valid access token
 * @param calendarId - Calendar ID to query (default: 'primary')
 * @param timeMin - Start of time range
 * @param timeMax - End of time range
 * @returns Array of busy time slots
 */
export async function getBusyTimes(
  accessToken: string,
  calendarId: string,
  timeMin: Date,
  timeMax: Date
): Promise<BusyTime[]> {
  const oauth2Client = createOAuth2Client()
  oauth2Client.setCredentials({ access_token: accessToken })

  const calendar = google.calendar({ version: 'v3', auth: oauth2Client })

  const response = await calendar.freebusy.query({
    requestBody: {
      timeMin: timeMin.toISOString(),
      timeMax: timeMax.toISOString(),
      items: [{ id: calendarId }],
    },
  })

  const busy = response.data.calendars?.[calendarId]?.busy || []

  return busy.map((slot) => ({
    start: new Date(slot.start!),
    end: new Date(slot.end!),
  }))
}

/**
 * Get busy times for a user's connected calendar.
 * Handles token refresh automatically.
 *
 * @param userId - User ID
 * @param timeMin - Start of time range
 * @param timeMax - End of time range
 * @returns Array of busy time slots, or empty array if not connected
 */
export async function getUserBusyTimes(userId: string, timeMin: Date, timeMax: Date): Promise<BusyTime[]> {
  try {
    const { accessToken, connection } = await getValidTokens(userId)

    // Only check if user has enabled conflict checking
    if (!connection.checkConflicts) {
      return []
    }

    const calendarId = connection.calendarId || 'primary'
    return await getBusyTimes(accessToken, calendarId, timeMin, timeMax)
  } catch (error) {
    // Log but don't fail - calendar integration is optional
    logger.warn(
      { userId, error: error instanceof Error ? error.message : 'Unknown error' },
      'Failed to get busy times from Google Calendar'
    )
    return []
  }
}

/**
 * Create a calendar event
 *
 * @param accessToken - Valid access token
 * @param calendarId - Calendar ID to create event in
 * @param event - Event details
 * @returns Created event with ID and optional Meet link
 */
export async function createEvent(
  accessToken: string,
  calendarId: string,
  event: CalendarEventInput
): Promise<calendar_v3.Schema$Event> {
  const oauth2Client = createOAuth2Client()
  oauth2Client.setCredentials({ access_token: accessToken })

  const calendar = google.calendar({ version: 'v3', auth: oauth2Client })

  const response = await calendar.events.insert({
    calendarId,
    conferenceDataVersion: event.generateMeetLink ? 1 : 0,
    requestBody: {
      summary: event.summary,
      description: event.description,
      start: { dateTime: event.start.toISOString() },
      end: { dateTime: event.end.toISOString() },
      attendees: event.attendees.map((a) => ({
        email: a.email,
        displayName: a.displayName,
      })),
      location: event.location,
      conferenceData: event.generateMeetLink
        ? {
            createRequest: {
              requestId: `booking-${Date.now()}`,
              conferenceSolutionKey: { type: 'hangoutsMeet' },
            },
          }
        : undefined,
    },
  })

  return response.data
}

/**
 * Create a calendar event for a booking.
 * Handles token refresh and error handling automatically.
 *
 * @param userId - User ID of calendar owner
 * @param event - Event details
 * @returns Created event with ID and optional Meet link, or null if not connected/enabled
 */
export async function createEventForBooking(
  userId: string,
  event: CalendarEventInput
): Promise<{ eventId: string; meetLink?: string } | null> {
  try {
    const { accessToken, connection } = await getValidTokens(userId)

    // Only create if user has enabled event creation
    if (!connection.createEvents) {
      return null
    }

    const calendarId = connection.calendarId || 'primary'
    const createdEvent = await createEvent(accessToken, calendarId, event)

    const meetLink = createdEvent.conferenceData?.entryPoints?.find((ep) => ep.entryPointType === 'video')?.uri

    logger.info(
      { userId, eventId: createdEvent.id, hasMeetLink: !!meetLink },
      'Created Google Calendar event for booking'
    )

    return {
      eventId: createdEvent.id!,
      meetLink: meetLink || undefined,
    }
  } catch (error) {
    logger.error(
      { userId, error: error instanceof Error ? error.message : 'Unknown error' },
      'Failed to create Google Calendar event'
    )
    return null
  }
}

/**
 * Delete a calendar event
 *
 * @param accessToken - Valid access token
 * @param calendarId - Calendar ID containing the event
 * @param eventId - Event ID to delete
 */
export async function deleteEvent(accessToken: string, calendarId: string, eventId: string): Promise<void> {
  const oauth2Client = createOAuth2Client()
  oauth2Client.setCredentials({ access_token: accessToken })

  const calendar = google.calendar({ version: 'v3', auth: oauth2Client })
  await calendar.events.delete({ calendarId, eventId })
}

/**
 * Delete a calendar event for a cancelled booking.
 * Handles token refresh and error handling automatically.
 *
 * @param userId - User ID of calendar owner
 * @param eventId - Google Calendar event ID
 */
export async function deleteEventForBooking(userId: string, eventId: string): Promise<void> {
  try {
    const { accessToken, connection } = await getValidTokens(userId)
    const calendarId = connection.calendarId || 'primary'

    await deleteEvent(accessToken, calendarId, eventId)

    logger.info({ userId, eventId }, 'Deleted Google Calendar event for cancelled booking')
  } catch (error) {
    logger.error(
      { userId, eventId, error: error instanceof Error ? error.message : 'Unknown error' },
      'Failed to delete Google Calendar event'
    )
    // Don't throw - calendar cleanup failure shouldn't break cancellation
  }
}

/**
 * Update a calendar event (for rescheduling)
 *
 * @param accessToken - Valid access token
 * @param calendarId - Calendar ID containing the event
 * @param eventId - Event ID to update
 * @param updates - Fields to update
 */
export async function updateEvent(
  accessToken: string,
  calendarId: string,
  eventId: string,
  updates: { start?: Date; end?: Date; summary?: string; description?: string }
): Promise<void> {
  const oauth2Client = createOAuth2Client()
  oauth2Client.setCredentials({ access_token: accessToken })

  const calendar = google.calendar({ version: 'v3', auth: oauth2Client })

  const requestBody: calendar_v3.Schema$Event = {}
  if (updates.start) {
    requestBody.start = { dateTime: updates.start.toISOString() }
  }
  if (updates.end) {
    requestBody.end = { dateTime: updates.end.toISOString() }
  }
  if (updates.summary) {
    requestBody.summary = updates.summary
  }
  if (updates.description) {
    requestBody.description = updates.description
  }

  await calendar.events.patch({
    calendarId,
    eventId,
    requestBody,
  })
}

/**
 * Update a calendar event for a rescheduled booking.
 *
 * @param userId - User ID of calendar owner
 * @param eventId - Google Calendar event ID
 * @param newStart - New start time
 * @param newEnd - New end time
 */
export async function updateEventForBooking(
  userId: string,
  eventId: string,
  newStart: Date,
  newEnd: Date
): Promise<void> {
  try {
    const { accessToken, connection } = await getValidTokens(userId)
    const calendarId = connection.calendarId || 'primary'

    await updateEvent(accessToken, calendarId, eventId, {
      start: newStart,
      end: newEnd,
    })

    logger.info({ userId, eventId }, 'Updated Google Calendar event for rescheduled booking')
  } catch (error) {
    logger.error(
      { userId, eventId, error: error instanceof Error ? error.message : 'Unknown error' },
      'Failed to update Google Calendar event'
    )
    // Don't throw - calendar update failure shouldn't break rescheduling
  }
}

// ============================================
// Export Service Object
// ============================================

export const googleCalendarService = {
  isConfigured: isGoogleCalendarConfigured,
  getAuthorizationUrl,
  exchangeCodeForTokens,
  refreshAccessToken,
  getUserEmail,
  getValidTokens,
  getCalendarList,
  getBusyTimes,
  getUserBusyTimes,
  createEvent,
  createEventForBooking,
  deleteEvent,
  deleteEventForBooking,
  updateEvent,
  updateEventForBooking,
}
