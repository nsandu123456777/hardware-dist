import type { CountryCode } from 'libphonenumber-js'
import { prisma } from '../../config/index.js'
import { normalizeEmail, normalizePhoneToE164 } from './normalization.utils.js'

/**
 * Match result with confidence scoring
 */
export interface MatchResult {
  contactId: string | null
  confidence: 'high' | 'medium' | 'low'
  matchedBy: 'email' | 'phone' | 'both' | null
  conflicts?: Array<{
    contactId: string
    reason: string
    matchedBy: 'email' | 'phone'
  }>
}

/**
 * Match query input
 */
export interface MatchQuery {
  tenantId: string
  email?: string | null
  phone?: string | null
  defaultCountry?: CountryCode
}

/**
 * Contact matching service for cross-channel intelligence
 * Provides deterministic contact matching based on normalized identifiers
 */
export class ContactMatchingService {
  /**
   * Find matching contact by email and/or phone
   * Returns highest confidence match or conflict list
   *
   * Confidence levels:
   * - HIGH: Both email and phone match the same contact
   * - MEDIUM: Either email or phone matches a single contact
   * - LOW: No match found, or conflicting matches
   *
   * @param query - Match query with email, phone, tenantId
   * @returns Match result with contactId and confidence
   *
   * @example
   * const result = await contactMatchingService.findMatch({
   *   tenantId: 'tenant-1',
   *   email: 'john@example.com',
   *   phone: '(415) 555-1234',
   *   defaultCountry: 'US'
   * });
   *
   * if (result.confidence === 'high') {
   *   console.log('Found contact:', result.contactId);
   * } else if (result.conflicts) {
   *   console.log('Conflict requires manual resolution');
   * }
   */
  async findMatch(query: MatchQuery): Promise<MatchResult> {
    const { tenantId, email, phone, defaultCountry = 'US' } = query

    // Normalize identifiers
    const emailNormalized = email ? normalizeEmail(email) : null
    const phoneNormalized = phone ? normalizePhoneToE164(phone, defaultCountry) : null

    // Return low confidence if no valid identifiers
    if (!emailNormalized && !phoneNormalized) {
      return {
        contactId: null,
        confidence: 'low',
        matchedBy: null,
      }
    }

    // Build OR conditions for matching
    const orConditions: Array<Record<string, unknown>> = []

    if (emailNormalized) {
      orConditions.push({ emailNormalized })
    }

    if (phoneNormalized) {
      // Check both phone and mobile fields
      orConditions.push({ phoneNormalized })
      orConditions.push({ mobileNormalized: phoneNormalized })
    }

    // Query contacts with normalized values (uses indexes)
    const matches = await prisma.contact.findMany({
      where: {
        tenantId,
        deletedAt: null,
        OR: orConditions,
      },
      select: {
        id: true,
        emailNormalized: true,
        phoneNormalized: true,
        mobileNormalized: true,
      },
    })

    // No matches found
    if (matches.length === 0) {
      return {
        contactId: null,
        confidence: 'low',
        matchedBy: null,
      }
    }

    // Check if all matches are the same contact
    const uniqueContactIds = new Set(matches.map((m) => m.id))

    // Single contact match - ideal case
    if (uniqueContactIds.size === 1) {
      const contact = matches[0]
      const matchedByEmail = emailNormalized && contact.emailNormalized === emailNormalized
      const matchedByPhone =
        phoneNormalized && (contact.phoneNormalized === phoneNormalized || contact.mobileNormalized === phoneNormalized)

      return {
        contactId: contact.id,
        confidence: matchedByEmail && matchedByPhone ? 'high' : 'medium',
        matchedBy: matchedByEmail && matchedByPhone ? 'both' : matchedByEmail ? 'email' : 'phone',
      }
    }

    // Multiple different contacts - CONFLICT
    // This means email matches Contact A but phone matches Contact B
    const conflicts = matches.map((contact) => {
      const matchedByEmail = emailNormalized && contact.emailNormalized === emailNormalized
      const matchedByPhone =
        phoneNormalized && (contact.phoneNormalized === phoneNormalized || contact.mobileNormalized === phoneNormalized)

      return {
        contactId: contact.id,
        reason: `Matched by ${matchedByEmail ? 'email' : 'phone'}`,
        matchedBy: (matchedByEmail ? 'email' : 'phone') as 'email' | 'phone',
      }
    })

    return {
      contactId: null,
      confidence: 'low',
      matchedBy: null,
      conflicts,
    }
  }

  /**
   * Update normalized fields for existing contact
   * Call this when email/phone/mobile is updated
   *
   * @param contactId - Contact ID to update
   * @param email - New email (optional)
   * @param phone - New phone (optional)
   * @param mobile - New mobile (optional)
   * @param defaultCountry - Country code for phone normalization
   *
   * @example
   * await contactMatchingService.updateNormalizedFields(
   *   'contact-1',
   *   'john@example.com',
   *   '(415) 555-1234',
   *   null,
   *   'US'
   * );
   */
  async updateNormalizedFields(
    contactId: string,
    email?: string | null,
    phone?: string | null,
    mobile?: string | null,
    defaultCountry: CountryCode = 'US'
  ): Promise<void> {
    const emailNormalized = email ? normalizeEmail(email) : null
    const phoneNormalized = phone ? normalizePhoneToE164(phone, defaultCountry) : null
    const mobileNormalized = mobile ? normalizePhoneToE164(mobile, defaultCountry) : null

    await prisma.contact.update({
      where: { id: contactId },
      data: {
        emailNormalized,
        phoneNormalized,
        mobileNormalized,
      },
    })
  }

  /**
   * Get all channels where this contact has conversations
   * Used to display "Also on: WhatsApp, Email" indicators
   *
   * @param tenantId - Tenant ID
   * @param contactId - Contact ID
   * @returns Array of unique channel names
   *
   * @example
   * const channels = await contactMatchingService.getContactChannels('tenant-1', 'contact-1');
   * // Returns: ['email', 'whatsapp', 'sms']
   */
  async getContactChannels(tenantId: string, contactId: string): Promise<string[]> {
    const channels = await prisma.conversation.findMany({
      where: {
        tenantId,
        contactId,
      },
      select: {
        channel: true,
      },
      distinct: ['channel'],
    })

    return channels.map((c) => c.channel)
  }
}

// Export singleton instance
export const contactMatchingService = new ContactMatchingService()
