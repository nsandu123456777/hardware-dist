/**
 * Suppression Service
 *
 * Manages email suppression list for compliance with:
 * - GDPR (EU)
 * - POPIA (South Africa)
 * - CAN-SPAM (US)
 * - CASL (Canada)
 *
 * Handles unsubscribes, bounces, and manual suppressions.
 */

import { prisma } from '../../config/index.js'
import type { SuppressionReason, Prisma } from '../../generated/prisma/client.js'
import { logger } from '../../utils/logger.js'

export interface SuppressionListOptions {
  reason?: SuppressionReason
  limit?: number
  offset?: number
}

export class SuppressionService {
  /**
   * Check if an email is suppressed
   */
  async isEmailSuppressed(tenantId: string, email: string): Promise<boolean> {
    const normalizedEmail = email.toLowerCase().trim()

    const entry = await prisma.suppressionEntry.findUnique({
      where: {
        tenantId_email: {
          tenantId,
          email: normalizedEmail,
        },
      },
    })

    if (!entry) return false

    // Check if suppression has expired
    if (entry.expiresAt && entry.expiresAt < new Date()) {
      // Remove expired entry
      await this.remove(tenantId, normalizedEmail)
      return false
    }

    return true
  }

  /**
   * Add email to suppression list
   */
  async add(data: {
    tenantId: string
    email: string
    reason: SuppressionReason
    source?: string
    contactId?: string
    metadata?: Prisma.InputJsonValue
    expiresAt?: Date
  }) {
    const normalizedEmail = data.email.toLowerCase().trim()

    const entry = await prisma.suppressionEntry.upsert({
      where: {
        tenantId_email: {
          tenantId: data.tenantId,
          email: normalizedEmail,
        },
      },
      update: {
        reason: data.reason,
        source: data.source,
        metadata: data.metadata,
        expiresAt: data.expiresAt,
      },
      create: {
        tenantId: data.tenantId,
        email: normalizedEmail,
        reason: data.reason,
        source: data.source,
        contactId: data.contactId,
        metadata: data.metadata,
        expiresAt: data.expiresAt,
      },
    })

    logger.info(
      { email: normalizedEmail, reason: data.reason, tenantId: data.tenantId },
      'Email added to suppression list'
    )

    return entry
  }

  /**
   * Remove email from suppression list
   */
  async remove(tenantId: string, email: string) {
    const normalizedEmail = email.toLowerCase().trim()

    const result = await prisma.suppressionEntry.deleteMany({
      where: {
        tenantId,
        email: normalizedEmail,
      },
    })

    if (result.count > 0) {
      logger.info({ email: normalizedEmail, tenantId }, 'Email removed from suppression list')
    }

    return result
  }

  /**
   * Get suppression list for tenant
   */
  async list(tenantId: string, options: SuppressionListOptions = {}) {
    const { reason, limit = 100, offset = 0 } = options

    const where: Prisma.SuppressionEntryWhereInput = {
      tenantId,
      ...(reason && { reason }),
    }

    const [entries, total] = await Promise.all([
      prisma.suppressionEntry.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      prisma.suppressionEntry.count({ where }),
    ])

    return { entries, total }
  }

  /**
   * Bulk check multiple emails
   */
  async bulkCheck(tenantId: string, emails: string[]): Promise<Map<string, boolean>> {
    const normalizedEmails = emails.map((e) => e.toLowerCase().trim())

    const suppressed = await prisma.suppressionEntry.findMany({
      where: {
        tenantId,
        email: { in: normalizedEmails },
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      select: { email: true },
    })

    const suppressedSet = new Set(suppressed.map((s) => s.email))

    return new Map(normalizedEmails.map((email) => [email, suppressedSet.has(email)]))
  }

  /**
   * Handle bounce - add to suppression if threshold exceeded
   */
  async handleBounce(tenantId: string, email: string, isHardBounce: boolean, contactId?: string) {
    const normalizedEmail = email.toLowerCase().trim()

    if (isHardBounce) {
      // Hard bounces are immediately suppressed
      await this.add({
        tenantId,
        email: normalizedEmail,
        reason: 'hard_bounce',
        source: 'bounce',
        contactId,
      })

      // Update contact bounce count and doNotEmail flag
      if (contactId) {
        await prisma.contact.update({
          where: { id: contactId },
          data: {
            bounceCount: { increment: 1 },
            lastBouncedAt: new Date(),
            doNotEmail: true,
          },
        })
      }

      logger.info({ email: normalizedEmail, tenantId, contactId }, 'Hard bounce - email suppressed')
    } else {
      // Soft bounce - increment count, suppress after 3
      if (contactId) {
        const contact = await prisma.contact.update({
          where: { id: contactId },
          data: {
            bounceCount: { increment: 1 },
            lastBouncedAt: new Date(),
          },
        })

        if (contact.bounceCount >= 3) {
          await this.add({
            tenantId,
            email: normalizedEmail,
            reason: 'soft_bounce_limit',
            source: 'bounce',
            contactId,
          })

          await prisma.contact.update({
            where: { id: contactId },
            data: { doNotEmail: true },
          })

          logger.info(
            { email: normalizedEmail, tenantId, contactId, bounceCount: contact.bounceCount },
            'Soft bounce limit reached - email suppressed'
          )
        }
      }
    }
  }

  /**
   * Import suppression entries from CSV/list
   */
  async bulkAdd(tenantId: string, emails: string[], reason: SuppressionReason, source: string = 'import') {
    const normalizedEmails = [...new Set(emails.map((e) => e.toLowerCase().trim()))]
    let added = 0
    let skipped = 0

    for (const email of normalizedEmails) {
      try {
        await prisma.suppressionEntry.upsert({
          where: {
            tenantId_email: {
              tenantId,
              email,
            },
          },
          update: {}, // Don't update if exists
          create: {
            tenantId,
            email,
            reason,
            source,
          },
        })
        added++
      } catch (error) {
        skipped++
      }
    }

    logger.info({ tenantId, added, skipped, total: normalizedEmails.length }, 'Bulk suppression import completed')

    return { added, skipped, total: normalizedEmails.length }
  }

  /**
   * Get suppression statistics for tenant
   */
  async getStats(tenantId: string) {
    const stats = await prisma.suppressionEntry.groupBy({
      by: ['reason'],
      where: { tenantId },
      _count: true,
    })

    const total = await prisma.suppressionEntry.count({
      where: { tenantId },
    })

    return {
      total,
      byReason: Object.fromEntries(stats.map((s) => [s.reason, s._count])),
    }
  }
}

export const suppressionService = new SuppressionService()
