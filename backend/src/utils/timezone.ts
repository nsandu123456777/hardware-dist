/**
 * Timezone utility functions for scheduler.
 *
 * Uses date-fns-tz for proper timezone handling. All functions accept
 * an IANA timezone string (e.g., "Africa/Johannesburg", "America/New_York").
 *
 * Key concepts:
 * - Database stores all dates in UTC
 * - User availability is defined in their local timezone
 * - Slot generation must respect user's timezone
 * - API responses return ISO strings (UTC)
 */

import { toZonedTime, fromZonedTime } from 'date-fns-tz'
import { startOfDay, endOfDay, setHours, setMinutes } from 'date-fns'

/**
 * Get the start of a day in a specific timezone, returned as UTC Date.
 *
 * Example: For "2025-01-15" in "Africa/Johannesburg" (UTC+2):
 * - Local midnight is 2025-01-15 00:00:00 SAST
 * - Returns 2025-01-14 22:00:00 UTC
 */
export function getDayStartInTimezone(dateString: string, timezone: string): Date {
  // Parse date string as a date in the target timezone
  // "2025-01-15" should mean midnight on Jan 15 in that timezone
  const [year, month, day] = dateString.split('-').map(Number)

  // Create a "zoned" date representing midnight in the target timezone
  // fromZonedTime converts a local time representation to UTC
  const zonedMidnight = new Date(year, month - 1, day, 0, 0, 0, 0)
  return fromZonedTime(zonedMidnight, timezone)
}

/**
 * Get the end of a day in a specific timezone, returned as UTC Date.
 *
 * Example: For "2025-01-15" in "Africa/Johannesburg" (UTC+2):
 * - Local end-of-day is 2025-01-15 23:59:59.999 SAST
 * - Returns 2025-01-15 21:59:59.999 UTC
 */
export function getDayEndInTimezone(dateString: string, timezone: string): Date {
  const [year, month, day] = dateString.split('-').map(Number)

  // Create end of day in target timezone
  const zonedEndOfDay = new Date(year, month - 1, day, 23, 59, 59, 999)
  return fromZonedTime(zonedEndOfDay, timezone)
}

/**
 * Create a UTC Date from a date string and time (HH:mm) in a specific timezone.
 *
 * Example: For "2025-01-15", "09:00", "Africa/Johannesburg":
 * - Local time is 2025-01-15 09:00:00 SAST
 * - Returns 2025-01-15 07:00:00 UTC
 */
export function getTimeInTimezone(dateString: string, time: string, timezone: string): Date {
  const [year, month, day] = dateString.split('-').map(Number)
  const [hours, minutes] = time.split(':').map(Number)

  // Create the local time representation
  const zonedTime = new Date(year, month - 1, day, hours, minutes, 0, 0)
  return fromZonedTime(zonedTime, timezone)
}

/**
 * Get the day of week for a date in a specific timezone.
 *
 * This is important because a date might be different days in different timezones.
 * Example: 2025-01-15 01:00 UTC is:
 * - Wednesday (Jan 15) in UTC
 * - Wednesday (Jan 15) in Africa/Johannesburg (03:00 local)
 * But 2025-01-14 23:00 UTC is:
 * - Tuesday (Jan 14) in UTC
 * - Wednesday (Jan 15) in Africa/Johannesburg (01:00 local)
 */
export function getDayOfWeekInTimezone(dateString: string, timezone: string): string {
  const [year, month, day] = dateString.split('-').map(Number)
  const localDate = new Date(year, month - 1, day)
  return localDate.getDay().toString()
}

/**
 * Convert a UTC Date to a Date object representing local time in a timezone.
 * Useful for displaying times to users.
 */
export function toLocalTime(utcDate: Date, timezone: string): Date {
  return toZonedTime(utcDate, timezone)
}

/**
 * Check if a given UTC time falls within a time window defined in a specific timezone.
 *
 * @param utcTime - The UTC time to check
 * @param dateString - The date string (YYYY-MM-DD)
 * @param windowStart - Start time in HH:mm format (local timezone)
 * @param windowEnd - End time in HH:mm format (local timezone)
 * @param timezone - The IANA timezone string
 */
export function isWithinTimeWindow(
  utcTime: Date,
  dateString: string,
  windowStart: string,
  windowEnd: string,
  timezone: string
): boolean {
  const start = getTimeInTimezone(dateString, windowStart, timezone)
  const end = getTimeInTimezone(dateString, windowEnd, timezone)
  return utcTime >= start && utcTime < end
}

/**
 * Validate that a timezone string is valid.
 * Returns true if valid, false otherwise.
 */
export function isValidTimezone(timezone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone })
    return true
  } catch {
    return false
  }
}

/**
 * Get the current time in a specific timezone as a formatted string.
 * Useful for logging and debugging.
 */
export function getCurrentTimeInTimezone(timezone: string): string {
  const now = new Date()
  return now.toLocaleString('en-US', { timeZone: timezone })
}
