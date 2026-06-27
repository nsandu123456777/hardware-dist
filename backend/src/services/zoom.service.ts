/**
 * Zoom Service
 *
 * Handles OAuth flow and Zoom API operations for:
 * - Creating Zoom meetings for bookings
 * - Deleting meetings on cancellation
 * - Updating meetings on reschedule
 *
 * Uses Zoom REST API directly (no SDK needed).
 */

import { env } from '../config/env.js'
import { prisma } from '../config/database.js'
import { encrypt, decrypt } from '../utils/encryption.js'
import { logger } from '../utils/logger.js'

// ============================================
// Types
// ============================================

export interface ZoomTokens {
  access_token: string
  refresh_token: string
  expires_in: number
  token_type: string
}

export interface ZoomMeeting {
  id: number
  join_url: string
  start_url: string
  password: string
}

export interface ZoomUser {
  id: string
  email: string
  first_name: string
  last_name: string
}

export interface CreateMeetingInput {
  topic: string
  startTime: Date
  duration: number // minutes
  timezone: string
  agenda?: string
}

interface TokenRefreshResult {
  accessToken: string
  refreshToken: string
  expiresAt: Date
}

// ============================================
// Configuration
// ============================================

const ZOOM_AUTH_URL = 'https://zoom.us/oauth/authorize'
const ZOOM_TOKEN_URL = 'https://zoom.us/oauth/token'
const ZOOM_API_URL = 'https://api.zoom.us/v2'

/**
 * Check if Zoom integration is configured
 */
export function isZoomConfigured(): boolean {
  return Boolean(env.ZOOM_CLIENT_ID && env.ZOOM_CLIENT_SECRET)
}

/**
 * Get the redirect URI for Zoom OAuth
 */
function getRedirectUri(): string {
  return `${env.BACKEND_URL}/integrations/zoom/callback`
}

/**
 * Get Basic auth header for Zoom token requests
 */
function getBasicAuthHeader(): string {
  const credentials = Buffer.from(`${env.ZOOM_CLIENT_ID}:${env.ZOOM_CLIENT_SECRET}`).toString('base64')
  return `Basic ${credentials}`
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
  if (!isZoomConfigured()) {
    throw new Error('Zoom OAuth is not configured')
  }

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: env.ZOOM_CLIENT_ID!,
    redirect_uri: getRedirectUri(),
    state,
  })

  return `${ZOOM_AUTH_URL}?${params.toString()}`
}

/**
 * Exchange authorization code for tokens
 *
 * @param code - Authorization code from callback
 * @returns Token response
 */
export async function exchangeCodeForTokens(code: string): Promise<ZoomTokens> {
  if (!isZoomConfigured()) {
    throw new Error('Zoom OAuth is not configured')
  }

  const response = await fetch(ZOOM_TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: getBasicAuthHeader(),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: getRedirectUri(),
    }),
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Zoom token exchange failed: ${response.status} ${errorText}`)
  }

  return response.json() as Promise<ZoomTokens>
}

/**
 * Refresh an expired access token
 *
 * @param refreshToken - The refresh token
 * @returns New tokens
 */
export async function refreshAccessToken(refreshToken: string): Promise<TokenRefreshResult> {
  if (!isZoomConfigured()) {
    throw new Error('Zoom OAuth is not configured')
  }

  const response = await fetch(ZOOM_TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: getBasicAuthHeader(),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    }),
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Zoom token refresh failed: ${response.status} ${errorText}`)
  }

  const data = (await response.json()) as ZoomTokens

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: new Date(Date.now() + data.expires_in * 1000),
  }
}

/**
 * Get Zoom user info
 *
 * @param accessToken - Valid access token
 * @returns User info including email
 */
export async function getUserInfo(accessToken: string): Promise<ZoomUser> {
  const response = await fetch(`${ZOOM_API_URL}/users/me`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Failed to get Zoom user info: ${response.status} ${errorText}`)
  }

  return response.json() as Promise<ZoomUser>
}

// ============================================
// Token Management
// ============================================

/**
 * Get valid tokens for a user's Zoom connection.
 * Automatically refreshes if expired.
 *
 * @param userId - User ID
 * @returns Decrypted access token and connection
 */
export async function getValidTokens(userId: string): Promise<{
  accessToken: string
  refreshToken: string
  connection: NonNullable<Awaited<ReturnType<typeof prisma.zoomConnection.findFirst>>>
}> {
  const connection = await prisma.zoomConnection.findFirst({
    where: { userId },
  })

  if (!connection) {
    throw new Error('Zoom not connected')
  }

  const accessToken = decrypt(connection.accessToken)
  const refreshToken = decrypt(connection.refreshToken)

  // Check if token is expired (with 5 minute buffer)
  const isExpired = connection.tokenExpiresAt.getTime() < Date.now() + 5 * 60 * 1000

  if (isExpired) {
    logger.debug({ userId }, 'Zoom access token expired, refreshing')

    try {
      const newTokens = await refreshAccessToken(refreshToken)

      // Update stored tokens
      await prisma.zoomConnection.update({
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
      await prisma.zoomConnection.update({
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
// Zoom API Operations
// ============================================

/**
 * Create a Zoom meeting
 *
 * @param accessToken - Valid access token
 * @param meeting - Meeting details
 * @returns Created meeting with join URL
 */
export async function createMeeting(accessToken: string, meeting: CreateMeetingInput): Promise<ZoomMeeting> {
  const response = await fetch(`${ZOOM_API_URL}/users/me/meetings`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      topic: meeting.topic,
      type: 2, // Scheduled meeting
      start_time: meeting.startTime.toISOString(),
      duration: meeting.duration,
      timezone: meeting.timezone,
      agenda: meeting.agenda,
      settings: {
        host_video: true,
        participant_video: true,
        join_before_host: true,
        waiting_room: false,
        auto_recording: 'none',
      },
    }),
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Failed to create Zoom meeting: ${response.status} ${errorText}`)
  }

  return response.json() as Promise<ZoomMeeting>
}

/**
 * Create a Zoom meeting for a booking.
 * Handles token refresh and error handling automatically.
 *
 * @param userId - User ID of Zoom account owner
 * @param meeting - Meeting details
 * @returns Created meeting info with join URL, or null if not connected
 */
export async function createMeetingForBooking(
  userId: string,
  meeting: CreateMeetingInput
): Promise<{ meetingId: string; joinUrl: string } | null> {
  try {
    const { accessToken } = await getValidTokens(userId)
    const createdMeeting = await createMeeting(accessToken, meeting)

    logger.info(
      { userId, meetingId: createdMeeting.id, joinUrl: createdMeeting.join_url },
      'Created Zoom meeting for booking'
    )

    return {
      meetingId: String(createdMeeting.id),
      joinUrl: createdMeeting.join_url,
    }
  } catch (error) {
    logger.error(
      { userId, error: error instanceof Error ? error.message : 'Unknown error' },
      'Failed to create Zoom meeting'
    )
    return null
  }
}

/**
 * Delete a Zoom meeting
 *
 * @param accessToken - Valid access token
 * @param meetingId - Meeting ID to delete
 */
export async function deleteMeeting(accessToken: string, meetingId: string): Promise<void> {
  const response = await fetch(`${ZOOM_API_URL}/meetings/${meetingId}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  })

  // 204 No Content is success, 404 means already deleted
  if (!response.ok && response.status !== 404) {
    const errorText = await response.text()
    throw new Error(`Failed to delete Zoom meeting: ${response.status} ${errorText}`)
  }
}

/**
 * Delete a Zoom meeting for a cancelled booking.
 * Handles token refresh and error handling automatically.
 *
 * @param userId - User ID of Zoom account owner
 * @param meetingId - Zoom meeting ID
 */
export async function deleteMeetingForBooking(userId: string, meetingId: string): Promise<void> {
  try {
    const { accessToken } = await getValidTokens(userId)
    await deleteMeeting(accessToken, meetingId)

    logger.info({ userId, meetingId }, 'Deleted Zoom meeting for cancelled booking')
  } catch (error) {
    logger.error(
      { userId, meetingId, error: error instanceof Error ? error.message : 'Unknown error' },
      'Failed to delete Zoom meeting'
    )
    // Don't throw - Zoom cleanup failure shouldn't break cancellation
  }
}

/**
 * Update a Zoom meeting (for rescheduling)
 *
 * @param accessToken - Valid access token
 * @param meetingId - Meeting ID to update
 * @param updates - Fields to update
 */
export async function updateMeeting(
  accessToken: string,
  meetingId: string,
  updates: { startTime?: Date; duration?: number; topic?: string }
): Promise<void> {
  const body: Record<string, unknown> = {}
  if (updates.startTime) {
    body.start_time = updates.startTime.toISOString()
  }
  if (updates.duration) {
    body.duration = updates.duration
  }
  if (updates.topic) {
    body.topic = updates.topic
  }

  const response = await fetch(`${ZOOM_API_URL}/meetings/${meetingId}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Failed to update Zoom meeting: ${response.status} ${errorText}`)
  }
}

/**
 * Update a Zoom meeting for a rescheduled booking.
 *
 * @param userId - User ID of Zoom account owner
 * @param meetingId - Zoom meeting ID
 * @param newStart - New start time
 * @param duration - Meeting duration in minutes
 */
export async function updateMeetingForBooking(
  userId: string,
  meetingId: string,
  newStart: Date,
  duration: number
): Promise<void> {
  try {
    const { accessToken } = await getValidTokens(userId)
    await updateMeeting(accessToken, meetingId, {
      startTime: newStart,
      duration,
    })

    logger.info({ userId, meetingId }, 'Updated Zoom meeting for rescheduled booking')
  } catch (error) {
    logger.error(
      { userId, meetingId, error: error instanceof Error ? error.message : 'Unknown error' },
      'Failed to update Zoom meeting'
    )
    // Don't throw - Zoom update failure shouldn't break rescheduling
  }
}

// ============================================
// Export Service Object
// ============================================

export const zoomService = {
  isConfigured: isZoomConfigured,
  getAuthorizationUrl,
  exchangeCodeForTokens,
  refreshAccessToken,
  getUserInfo,
  getValidTokens,
  createMeeting,
  createMeetingForBooking,
  deleteMeeting,
  deleteMeetingForBooking,
  updateMeeting,
  updateMeetingForBooking,
}
