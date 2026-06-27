/**
 * Centralized formatting utilities for the Zorah CRM frontend.
 *
 * These functions provide consistent formatting across the application
 * for currencies, dates, and other common data types.
 *
 * @module utils/format
 */

/**
 * Currency symbols mapping for common currencies
 */
const CURRENCY_SYMBOLS: Record<string, string> = {
  ZAR: 'R',
  USD: '$',
  EUR: '€',
  GBP: '£',
  CAD: 'C$',
  AUD: 'A$',
  JPY: '¥',
  CHF: 'CHF',
  CNY: '¥',
  INR: '₹',
}

/**
 * Format a number as a currency string.
 *
 * @param amount - The numeric amount to format
 * @param currency - The currency code (default: 'ZAR')
 * @param options - Formatting options
 * @returns Formatted currency string (e.g., "R 1,234.56")
 *
 * @example
 * formatCurrency(1234.56) // "R 1,234.56"
 * formatCurrency(1234.56, 'USD') // "$ 1,234.56"
 * formatCurrency(1234, 'ZAR', { decimals: 0 }) // "R 1,234"
 */
export function formatCurrency(
  amount: number,
  currency = 'ZAR',
  options?: {
    decimals?: number
    locale?: string
  }
): string {
  const { decimals = 2, locale = 'en-US' } = options || {}
  const symbol = CURRENCY_SYMBOLS[currency.toUpperCase()] || currency

  const formattedNumber = new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount)

  return `${symbol} ${formattedNumber}`
}

/**
 * Format a number as a compact currency (no decimals, for display in tight spaces).
 *
 * @param amount - The numeric amount to format
 * @param currency - The currency code (default: 'ZAR')
 * @returns Compact currency string (e.g., "R1,234")
 *
 * @example
 * formatCurrencyCompact(1234.56) // "R1,234"
 */
export function formatCurrencyCompact(amount: number, currency = 'ZAR'): string {
  const symbol = CURRENCY_SYMBOLS[currency.toUpperCase()] || currency
  const formattedNumber = Math.round(amount).toLocaleString('en-US')
  return `${symbol}${formattedNumber}`
}

/**
 * Get the currency symbol for a given currency code.
 *
 * @param currency - The currency code
 * @returns The currency symbol
 *
 * @example
 * getCurrencySymbol('ZAR') // "R"
 * getCurrencySymbol('USD') // "$"
 */
export function getCurrencySymbol(currency = 'ZAR'): string {
  return CURRENCY_SYMBOLS[currency.toUpperCase()] || currency
}

/**
 * Format a date string or Date object for display.
 *
 * @param date - The date to format (string, Date, null, or undefined)
 * @param options - Formatting options
 * @returns Formatted date string or placeholder
 *
 * @example
 * formatDate('2024-01-15') // "15 Jan 2024"
 * formatDate(new Date(), { format: 'long' }) // "15 January 2024"
 * formatDate(null) // "-"
 */
export function formatDate(
  date: string | Date | null | undefined,
  options?: {
    format?: 'short' | 'medium' | 'long'
    locale?: string
    placeholder?: string
  }
): string {
  if (!date) return options?.placeholder ?? '-'

  const { format = 'medium', locale = 'en-ZA' } = options || {}
  const dateObj = typeof date === 'string' ? new Date(date) : date

  // Check for invalid date
  if (isNaN(dateObj.getTime())) return options?.placeholder ?? '-'

  const formatOptionsMap: Record<string, Intl.DateTimeFormatOptions> = {
    short: { day: 'numeric', month: 'numeric', year: 'numeric' },
    medium: { day: 'numeric', month: 'short', year: 'numeric' },
    long: { day: 'numeric', month: 'long', year: 'numeric' },
  }
  const formatOptions = formatOptionsMap[format]

  return dateObj.toLocaleDateString(locale, formatOptions)
}

/**
 * Format a date string or Date object with time for display.
 *
 * @param date - The date to format (string, Date, null, or undefined)
 * @param options - Formatting options
 * @returns Formatted date and time string or placeholder
 *
 * @example
 * formatDateTime('2024-01-15T14:30:00') // "15 Jan 2024, 14:30"
 * formatDateTime(null) // "-"
 */
export function formatDateTime(
  date: string | Date | null | undefined,
  options?: {
    locale?: string
    placeholder?: string
  }
): string {
  if (!date) return options?.placeholder ?? '-'

  const { locale = 'en-ZA' } = options || {}
  const dateObj = typeof date === 'string' ? new Date(date) : date

  // Check for invalid date
  if (isNaN(dateObj.getTime())) return options?.placeholder ?? '-'

  return dateObj.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/**
 * Format a date as relative time (e.g., "in 30 days", "2 days ago").
 *
 * @param date - The date to format
 * @param referenceDate - The reference date (default: now)
 * @returns Relative time string
 *
 * @example
 * formatRelativeDate('2024-02-15') // "in 30 days"
 * formatRelativeDate('2024-01-01') // "15 days ago"
 */
export function formatRelativeDate(date: string | Date | null | undefined, referenceDate?: Date): string {
  if (!date) return '-'

  const dateObj = typeof date === 'string' ? new Date(date) : date
  const reference = referenceDate || new Date()

  if (isNaN(dateObj.getTime())) return '-'

  const diffMs = dateObj.getTime() - reference.getTime()
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24))

  if (diffDays === 0) return 'today'
  if (diffDays === 1) return 'tomorrow'
  if (diffDays === -1) return 'yesterday'
  if (diffDays > 0) return `in ${diffDays} days`
  return `${Math.abs(diffDays)} days ago`
}

/**
 * Format a date as relative time with granular units (minutes, hours, days).
 *
 * @param date - The date to format
 * @returns Relative time string like "5m ago", "2h ago", "3d ago"
 *
 * @example
 * formatRelativeTime('2024-01-15T14:25:00') // "5m ago"
 * formatRelativeTime('2024-01-15T12:00:00') // "3h ago"
 * formatRelativeTime('2024-01-10T12:00:00') // "5d ago"
 */
export function formatRelativeTime(date: string | Date | null | undefined): string {
  if (!date) return '-'

  const dateObj = typeof date === 'string' ? new Date(date) : date
  const now = new Date()

  if (isNaN(dateObj.getTime())) return '-'

  const diffMs = now.getTime() - dateObj.getTime()
  const diffSeconds = Math.floor(diffMs / 1000)
  const diffMinutes = Math.floor(diffSeconds / 60)
  const diffHours = Math.floor(diffMinutes / 60)
  const diffDays = Math.floor(diffHours / 24)
  const diffWeeks = Math.floor(diffDays / 7)
  const diffMonths = Math.floor(diffDays / 30)

  if (diffSeconds < 60) return 'just now'
  if (diffMinutes < 60) return `${diffMinutes}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 7) return `${diffDays}d ago`
  if (diffWeeks < 4) return `${diffWeeks}w ago`
  if (diffMonths < 12) return `${diffMonths}mo ago`
  return formatDate(dateObj, { format: 'short' })
}

/**
 * Format a percentage value.
 *
 * @param value - The percentage value (e.g., 15 for 15%)
 * @param options - Formatting options
 * @returns Formatted percentage string
 *
 * @example
 * formatPercentage(15) // "15%"
 * formatPercentage(15.5, { decimals: 1 }) // "15.5%"
 */
export function formatPercentage(value: number, options?: { decimals?: number }): string {
  const { decimals = 0 } = options || {}
  return `${value.toFixed(decimals)}%`
}

/**
 * Truncate a string to a maximum length with ellipsis.
 *
 * @param text - The text to truncate
 * @param maxLength - Maximum length before truncation
 * @returns Truncated string
 *
 * @example
 * truncateText('Long description here', 10) // "Long descr..."
 */
export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text
  return `${text.slice(0, maxLength)}...`
}

/**
 * Format bytes to a human-readable string.
 *
 * @param bytes - Number of bytes
 * @param decimals - Number of decimal places (default: 1)
 * @returns Formatted string (e.g., "1.5 MB")
 *
 * @example
 * formatBytes(1024) // "1 KB"
 * formatBytes(1234567) // "1.2 MB"
 * formatBytes(0) // "0 Bytes"
 */
export function formatBytes(bytes: number, decimals = 1): string {
  if (bytes === 0) return '0 Bytes'

  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))

  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(decimals))} ${sizes[i]}`
}

/**
 * Get initials from a name string.
 *
 * @param name - The full name (can be undefined/null)
 * @param fallbackEmail - Email to use as fallback if name is empty
 * @returns 1-2 character initials string, uppercase
 *
 * @example
 * getInitials('John Doe') // "JD"
 * getInitials('John') // "JO"
 * getInitials('', 'john@example.com') // "J"
 * getInitials() // "??"
 */
export function getInitials(name?: string | null, fallbackEmail?: string): string {
  if (name && name.trim()) {
    const parts = name.trim().split(/\s+/)
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
    }
    return name.slice(0, 2).toUpperCase()
  }
  if (fallbackEmail) {
    return fallbackEmail[0].toUpperCase()
  }
  return '??'
}

/**
 * Get full name from first and last name parts.
 *
 * @param firstName - First name (can be undefined/null)
 * @param lastName - Last name (can be undefined/null)
 * @param fallbackEmail - Email to use as fallback
 * @returns Full name or fallback
 *
 * @example
 * getFullName('John', 'Doe') // "John Doe"
 * getFullName('John', '') // "John"
 * getFullName('', '', 'john@example.com') // "john@example.com"
 */
export function getFullName(firstName?: string | null, lastName?: string | null, fallbackEmail?: string): string {
  const name = [firstName, lastName].filter(Boolean).join(' ')
  return name || fallbackEmail || ''
}
