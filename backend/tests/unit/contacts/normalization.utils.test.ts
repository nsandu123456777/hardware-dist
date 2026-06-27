import { describe, it, expect } from 'vitest'
import {
  normalizeEmail,
  normalizePhoneToE164,
  formatPhoneForDisplay,
  getPhoneCountry,
} from '../../../src/modules/contacts/normalization.utils.js'

describe('normalizeEmail', () => {
  it('returns null for null/undefined input', () => {
    expect(normalizeEmail(null)).toBeNull()
    expect(normalizeEmail(undefined)).toBeNull()
    expect(normalizeEmail('')).toBeNull()
  })

  it('converts to lowercase', () => {
    expect(normalizeEmail('John@Example.COM')).toBe('john@example.com')
  })

  it('trims whitespace', () => {
    expect(normalizeEmail('  john@example.com  ')).toBe('john@example.com')
  })

  it('strips plus-addressing for Gmail', () => {
    expect(normalizeEmail('john+newsletter@gmail.com')).toBe('john@gmail.com')
  })

  it('removes dots for Gmail local part', () => {
    expect(normalizeEmail('john.doe@gmail.com')).toBe('johndoe@gmail.com')
  })

  it('normalizes googlemail.com to gmail.com', () => {
    expect(normalizeEmail('john@googlemail.com')).toBe('john@gmail.com')
  })

  it('strips plus-addressing for Outlook', () => {
    expect(normalizeEmail('john+work@outlook.com')).toBe('john@outlook.com')
  })

  it('preserves plus-addressing for unknown domains', () => {
    expect(normalizeEmail('john+tag@company.com')).toBe('john+tag@company.com')
  })

  it('preserves dots for non-Gmail domains', () => {
    expect(normalizeEmail('john.doe@company.com')).toBe('john.doe@company.com')
  })

  it('handles Gmail with both dots and plus-addressing', () => {
    expect(normalizeEmail('john.doe+newsletter@gmail.com')).toBe('johndoe@gmail.com')
  })

  it('handles Hotmail plus-addressing', () => {
    expect(normalizeEmail('jane+spam@hotmail.com')).toBe('jane@hotmail.com')
  })

  it('handles Live.com plus-addressing', () => {
    expect(normalizeEmail('bob+work@live.com')).toBe('bob@live.com')
  })

  it('handles ProtonMail plus-addressing', () => {
    expect(normalizeEmail('alice+shopping@protonmail.com')).toBe('alice@protonmail.com')
  })

  it('handles FastMail plus-addressing', () => {
    expect(normalizeEmail('charlie+receipts@fastmail.com')).toBe('charlie@fastmail.com')
  })

  it('returns null for invalid email (no @ symbol)', () => {
    expect(normalizeEmail('notanemail')).toBeNull()
  })

  it('returns null for email with empty local part', () => {
    expect(normalizeEmail('@example.com')).toBeNull()
  })

  it('returns null for email with empty domain', () => {
    expect(normalizeEmail('john@')).toBeNull()
  })
})

describe('normalizePhoneToE164', () => {
  it('returns null for null/undefined input', () => {
    expect(normalizePhoneToE164(null)).toBeNull()
    expect(normalizePhoneToE164(undefined)).toBeNull()
    expect(normalizePhoneToE164('')).toBeNull()
  })

  it('normalizes US phone to E.164', () => {
    expect(normalizePhoneToE164('(415) 555-1234', 'US')).toBe('+14155551234')
    expect(normalizePhoneToE164('415-555-1234', 'US')).toBe('+14155551234')
    expect(normalizePhoneToE164('415.555.1234', 'US')).toBe('+14155551234')
  })

  it('preserves country code if already present', () => {
    expect(normalizePhoneToE164('+1 415 555 1234')).toBe('+14155551234')
    expect(normalizePhoneToE164('+44 20 7946 0958')).toBe('+442079460958')
  })

  it('uses default country for local numbers', () => {
    expect(normalizePhoneToE164('020 7946 0958', 'GB')).toBe('+442079460958')
  })

  it('returns null for invalid phone numbers', () => {
    expect(normalizePhoneToE164('invalid')).toBeNull()
    expect(normalizePhoneToE164('123')).toBeNull()
  })

  it('handles various US phone formats', () => {
    expect(normalizePhoneToE164('4155551234', 'US')).toBe('+14155551234')
    expect(normalizePhoneToE164('1-415-555-1234', 'US')).toBe('+14155551234')
    expect(normalizePhoneToE164('1 (415) 555-1234', 'US')).toBe('+14155551234')
  })

  it('handles UK phone numbers', () => {
    expect(normalizePhoneToE164('+44 7911 123456')).toBe('+447911123456')
    expect(normalizePhoneToE164('07911 123456', 'GB')).toBe('+447911123456')
  })

  it('handles French phone numbers', () => {
    expect(normalizePhoneToE164('+33 1 42 86 82 00')).toBe('+33142868200')
    expect(normalizePhoneToE164('01 42 86 82 00', 'FR')).toBe('+33142868200')
  })
})

describe('formatPhoneForDisplay', () => {
  it('formats E.164 to national format', () => {
    expect(formatPhoneForDisplay('+14155551234', 'NATIONAL')).toBe('(415) 555-1234')
  })

  it('formats E.164 to international format', () => {
    expect(formatPhoneForDisplay('+14155551234', 'INTERNATIONAL')).toBe('+1 415 555 1234')
  })

  it('returns null for null input', () => {
    expect(formatPhoneForDisplay(null)).toBeNull()
  })

  it('returns null for empty string', () => {
    expect(formatPhoneForDisplay('')).toBeNull()
  })

  it('defaults to NATIONAL format', () => {
    expect(formatPhoneForDisplay('+14155551234')).toBe('(415) 555-1234')
  })

  it('handles UK numbers', () => {
    expect(formatPhoneForDisplay('+442079460958', 'NATIONAL')).toBe('020 7946 0958')
    expect(formatPhoneForDisplay('+442079460958', 'INTERNATIONAL')).toBe('+44 20 7946 0958')
  })

  it('returns original for invalid phone', () => {
    expect(formatPhoneForDisplay('invalid', 'NATIONAL')).toBe('invalid')
  })
})

describe('getPhoneCountry', () => {
  it('extracts country from E.164 phone', () => {
    expect(getPhoneCountry('+14155551234')).toBe('US')
    expect(getPhoneCountry('+442079460958')).toBe('GB')
  })

  it('returns null for invalid phone', () => {
    expect(getPhoneCountry(null)).toBeNull()
    expect(getPhoneCountry('invalid')).toBeNull()
  })

  it('returns null for empty string', () => {
    expect(getPhoneCountry('')).toBeNull()
  })

  it('handles various country codes', () => {
    expect(getPhoneCountry('+33142868200')).toBe('FR')
    expect(getPhoneCountry('+61291234567')).toBe('AU')
    expect(getPhoneCountry('+81312345678')).toBe('JP')
  })
})
