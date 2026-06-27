import type { CountryCode } from 'libphonenumber-js';
import { parsePhoneNumber } from 'libphonenumber-js'

/**
 * Normalize phone number to E.164 format
 * @param phone - Phone number in any format
 * @param defaultCountry - Country code to assume if not specified (defaults to 'US')
 * @returns E.164 formatted phone (+14155551234) or null if invalid
 *
 * @example
 * normalizePhoneToE164('(415) 555-1234', 'US') // '+14155551234'
 * normalizePhoneToE164('+44 20 7946 0958') // '+442079460958'
 * normalizePhoneToE164('invalid') // null
 */
export function normalizePhoneToE164(
  phone: string | null | undefined,
  defaultCountry: CountryCode = 'US'
): string | null {
  if (!phone || phone.trim() === '') {
    return null
  }

  try {
    // parsePhoneNumber handles various formats:
    // - "(415) 555-1234" -> +14155551234
    // - "415-555-1234" with defaultCountry='US' -> +14155551234
    // - "+1 415 555 1234" -> +14155551234
    // - "+44 20 7946 0958" (UK) -> +442079460958
    const phoneNumber = parsePhoneNumber(phone, defaultCountry)

    // Validate phone number
    if (!phoneNumber || !phoneNumber.isValid()) {
      return null
    }

    // Return E.164 format (always includes country code)
    // E.164 format: "+14155551234"
    return phoneNumber.number
  } catch (error) {
    // Invalid phone number format
    return null
  }
}

/**
 * Normalize email for matching
 * - Convert to lowercase
 * - Strip plus-addressing for known providers (Gmail, Outlook, etc.)
 * - Remove dots from Gmail local parts
 * - Normalize googlemail.com to gmail.com
 *
 * @param email - Email address in any format
 * @returns Normalized email or null if invalid/empty
 *
 * @example
 * normalizeEmail('John+Newsletter@Gmail.com') // 'john@gmail.com'
 * normalizeEmail('Jane.Doe+work@gmail.com') // 'janedoe@gmail.com'
 * normalizeEmail('Bob+tag@outlook.com') // 'bob@outlook.com'
 */
export function normalizeEmail(email: string | null | undefined): string | null {
  if (!email || email.trim() === '') {
    return null
  }

  const normalized = email.trim().toLowerCase()

  // Split into local and domain parts
  const atIndex = normalized.lastIndexOf('@')
  if (atIndex === -1) {
    return null // Invalid email - no @ symbol
  }

  const local = normalized.slice(0, atIndex)
  const domain = normalized.slice(atIndex + 1)

  if (!local || !domain) {
    return null // Invalid email - empty local or domain
  }

  // Providers that support plus-addressing
  // These providers ignore everything after '+' in the local part
  const plusAddressingProviders = [
    'gmail.com',
    'googlemail.com', // Gmail alias
    'outlook.com',
    'hotmail.com',
    'live.com',
    'protonmail.com',
    'fastmail.com',
  ]

  if (plusAddressingProviders.includes(domain)) {
    // Strip everything after '+' in local part
    // john+newsletter@gmail.com -> john@gmail.com
    const localWithoutPlus = local.split('+')[0]

    // Gmail also ignores dots in local part
    // john.doe@gmail.com -> johndoe@gmail.com
    if (domain === 'gmail.com' || domain === 'googlemail.com') {
      const localWithoutDots = localWithoutPlus.replace(/\./g, '')
      // Normalize googlemail.com -> gmail.com
      return `${localWithoutDots}@gmail.com`
    }

    return `${localWithoutPlus}@${domain}`
  }

  return normalized
}

/**
 * Format phone number for display
 * @param phone - E.164 formatted phone
 * @param format - Display format ('NATIONAL' or 'INTERNATIONAL')
 * @returns Formatted phone number or original if parsing fails
 *
 * @example
 * formatPhoneForDisplay('+14155551234', 'NATIONAL') // '(415) 555-1234'
 * formatPhoneForDisplay('+14155551234', 'INTERNATIONAL') // '+1 415 555 1234'
 * formatPhoneForDisplay('+442079460958', 'NATIONAL') // '020 7946 0958'
 */
export function formatPhoneForDisplay(
  phone: string | null | undefined,
  format: 'NATIONAL' | 'INTERNATIONAL' = 'NATIONAL'
): string | null {
  if (!phone || phone.trim() === '') {
    return null
  }

  try {
    const phoneNumber = parsePhoneNumber(phone)
    if (!phoneNumber) {
      return phone // Return as-is if can't parse
    }

    // NATIONAL: (415) 555-1234 (for US numbers)
    // INTERNATIONAL: +1 415 555 1234
    return phoneNumber.format(format)
  } catch {
    return phone // Return original if formatting fails
  }
}

/**
 * Extract country code from phone number
 * @param phone - Phone number in any format (preferably E.164)
 * @returns Two-letter country code (e.g., 'US', 'GB', 'FR') or null
 *
 * @example
 * getPhoneCountry('+14155551234') // 'US'
 * getPhoneCountry('+442079460958') // 'GB'
 * getPhoneCountry('invalid') // null
 */
export function getPhoneCountry(phone: string | null | undefined): CountryCode | null {
  if (!phone || phone.trim() === '') {
    return null
  }

  try {
    const phoneNumber = parsePhoneNumber(phone)
    return phoneNumber?.country || null
  } catch {
    return null
  }
}
