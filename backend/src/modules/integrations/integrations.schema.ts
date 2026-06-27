/**
 * Integrations Module - Zod Schemas
 *
 * Validation schemas for calendar and Zoom integration endpoints.
 */

import { z } from 'zod'

// ============================================
// Calendar Schemas
// ============================================

export const updateCalendarSettingsSchema = z.object({
  calendarId: z.string().optional(),
  syncEnabled: z.boolean().optional(),
  checkConflicts: z.boolean().optional(),
  createEvents: z.boolean().optional(),
})

export type UpdateCalendarSettingsInput = z.infer<typeof updateCalendarSettingsSchema>

// ============================================
// Response Types
// ============================================

export interface CalendarConnectionStatus {
  provider: 'google' | 'outlook'
  email: string | null
  calendarId: string | null
  syncEnabled: boolean
  checkConflicts: boolean
  createEvents: boolean
  status: string
  lastSyncedAt: Date | null
}

export interface ZoomConnectionStatus {
  email: string | null
  zoomUserId: string | null
  status: string
}

export interface IntegrationsStatusResponse {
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
