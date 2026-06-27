import { z } from 'zod'

/**
 * Flexible datetime schema that accepts both:
 * - Date-only strings: "2024-01-15" (YYYY-MM-DD)
 * - Full ISO datetime strings: "2024-01-15T00:00:00.000Z"
 *
 * Normalizes to ISO datetime for database storage.
 * Returns null for empty/invalid values.
 *
 * @example
 * // In your schema:
 * import { flexibleDatetime } from '@/utils/schema';
 *
 * const mySchema = z.object({
 *   dueDate: flexibleDatetime,
 *   createdAt: flexibleDatetime,
 * });
 */
export const flexibleDatetime = z
  .string()
  .optional()
  .nullable()
  .transform((val) => {
    if (!val) return null

    // If already a full ISO datetime (contains 'T'), validate and return
    if (val.includes('T')) {
      const date = new Date(val)
      return isNaN(date.getTime()) ? null : date.toISOString()
    }

    // If date-only (YYYY-MM-DD), convert to start of day UTC
    const date = new Date(`${val}T00:00:00.000Z`)
    return isNaN(date.getTime()) ? null : date.toISOString()
  })

/**
 * Required version of flexibleDatetime - does not allow null/undefined
 *
 * @example
 * const mySchema = z.object({
 *   startTime: flexibleDatetimeRequired,
 * });
 */
export const flexibleDatetimeRequired = z.string().transform((val) => {
  if (!val) {
    throw new Error('Date is required')
  }

  // If already a full ISO datetime (contains 'T'), validate and return
  if (val.includes('T')) {
    const date = new Date(val)
    if (isNaN(date.getTime())) {
      throw new Error('Invalid date format')
    }
    return date.toISOString()
  }

  // If date-only (YYYY-MM-DD), convert to start of day UTC
  const date = new Date(`${val}T00:00:00.000Z`)
  if (isNaN(date.getTime())) {
    throw new Error('Invalid date format')
  }
  return date.toISOString()
})
