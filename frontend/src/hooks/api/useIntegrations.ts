/**
 * Integrations API Hooks
 *
 * React Query hooks for calendar and video conferencing integrations.
 * Handles Google Calendar and Zoom OAuth connections.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

// ============================================
// Types
// ============================================

export interface CalendarConnectionStatus {
  provider: 'google' | 'outlook'
  email: string | null
  calendarId: string | null
  syncEnabled: boolean
  checkConflicts: boolean
  createEvents: boolean
  status: string
  lastSyncedAt: string | null
}

export interface ZoomConnectionStatus {
  email: string | null
  zoomUserId: string | null
  status: string
}

export interface IntegrationsStatus {
  calendar: {
    google: CalendarConnectionStatus | null
    outlook: CalendarConnectionStatus | null
  }
  zoom: ZoomConnectionStatus | null
}

export interface CalendarInfo {
  id: string
  summary: string
  primary: boolean
}

export interface UpdateCalendarSettingsInput {
  calendarId?: string
  syncEnabled?: boolean
  checkConflicts?: boolean
  createEvents?: boolean
}

// ============================================
// Query Keys
// ============================================

export const integrationsKeys = {
  all: ['integrations'] as const,
  status: () => [...integrationsKeys.all, 'status'] as const,
  googleCalendars: () => [...integrationsKeys.all, 'google-calendars'] as const,
}

// ============================================
// Queries
// ============================================

/**
 * Get all integration statuses
 */
export function useIntegrationsStatus() {
  return useQuery({
    queryKey: integrationsKeys.status(),
    queryFn: async () => {
      const response = await api.get<IntegrationsStatus>('/integrations/status')
      return response.data
    },
  })
}

/**
 * Get list of user's Google Calendars
 */
export function useGoogleCalendars(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: integrationsKeys.googleCalendars(),
    queryFn: async () => {
      const response = await api.get<{ calendars: CalendarInfo[] }>('/integrations/calendar/google/calendars')
      return response.data.calendars
    },
    // Only fetch if Google Calendar is connected
    enabled: options?.enabled ?? false,
  })
}

// ============================================
// Mutations
// ============================================

/**
 * Disconnect Google Calendar
 */
export function useDisconnectGoogleCalendar() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async () => {
      await api.delete('/integrations/calendar/google')
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: integrationsKeys.status() })
    },
  })
}

/**
 * Update Google Calendar settings
 */
export function useUpdateGoogleCalendarSettings() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: UpdateCalendarSettingsInput) => {
      const response = await api.patch('/integrations/calendar/google', data)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: integrationsKeys.status() })
    },
  })
}

/**
 * Disconnect Zoom
 */
export function useDisconnectZoom() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async () => {
      await api.delete('/integrations/zoom')
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: integrationsKeys.status() })
    },
  })
}

// ============================================
// OAuth Connect Mutations (Two-Step Pattern)
// ============================================

/**
 * Initiate Google Calendar OAuth connection
 *
 * Two-step pattern:
 * 1. POST to authenticated /init endpoint → returns OAuth URL with encrypted state
 * 2. Redirect to OAuth URL (no auth needed, state contains user info)
 */
export function useConnectGoogleCalendar() {
  return useMutation({
    mutationFn: async (returnUrl?: string) => {
      const response = await api.post<{ authUrl: string }>('/integrations/calendar/google/init', {
        returnUrl: returnUrl || window.location.pathname,
      })
      return response.data
    },
    onSuccess: (data) => {
      // Redirect to Google OAuth consent screen
      window.location.href = data.authUrl
    },
  })
}

/**
 * Initiate Zoom OAuth connection
 *
 * Two-step pattern:
 * 1. POST to authenticated /init endpoint → returns OAuth URL with encrypted state
 * 2. Redirect to OAuth URL (no auth needed, state contains user info)
 */
export function useConnectZoom() {
  return useMutation({
    mutationFn: async (returnUrl?: string) => {
      const response = await api.post<{ authUrl: string }>('/integrations/zoom/init', {
        returnUrl: returnUrl || window.location.pathname,
      })
      return response.data
    },
    onSuccess: (data) => {
      // Redirect to Zoom OAuth consent screen
      window.location.href = data.authUrl
    },
  })
}

// ============================================
// Deprecated Helpers (for backwards compatibility)
// ============================================

/**
 * @deprecated Use useConnectGoogleCalendar mutation instead
 */
export function getGoogleCalendarConnectUrl(returnUrl = '/settings'): string {
  console.warn('getGoogleCalendarConnectUrl is deprecated. Use useConnectGoogleCalendar mutation.')
  const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:4000'
  return `${baseUrl}/integrations/calendar/google/init?returnUrl=${encodeURIComponent(returnUrl)}`
}

/**
 * @deprecated Use useConnectZoom mutation instead
 */
export function getZoomConnectUrl(returnUrl = '/settings'): string {
  console.warn('getZoomConnectUrl is deprecated. Use useConnectZoom mutation.')
  const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:4000'
  return `${baseUrl}/integrations/zoom/init?returnUrl=${encodeURIComponent(returnUrl)}`
}
