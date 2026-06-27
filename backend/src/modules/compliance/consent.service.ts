/**
 * Consent Service
 *
 * Manages email consent for GDPR/POPIA compliance.
 * Handles consent grants, revocations, and verification.
 */

import { prisma } from '../../config/index.js'
import { logger } from '../../utils/logger.js'
import { suppressionService } from './suppression.service.js'

export interface CanSendResult {
  canSend: boolean
  reason?: string
}

export class ConsentService {
  /**
   * Grant email consent for a contact
   */
  async grantEmailConsent(data: {
    tenantId: string
    contactId: string
    source: string
    ipAddress?: string
    userAgent?: string
    userId?: string
  }) {
    const contact = await prisma.contact.findFirst({
      where: { id: data.contactId, tenantId: data.tenantId },
    })

    if (!contact) {
      throw new Error('Contact not found')
    }

    // Update contact
    await prisma.contact.update({
      where: { id: data.contactId },
      data: {
        emailConsent: true,
        emailConsentDate: new Date(),
        emailConsentSource: data.source,
        emailConsentIp: data.ipAddress,
        unsubscribedAt: null,
        unsubscribeReason: null,
        doNotEmail: false,
      },
    })

    // Log consent change
    await this.logConsentChange({
      tenantId: data.tenantId,
      contactId: data.contactId,
      action: 'granted',
      consentType: 'email',
      previousValue: contact.emailConsent,
      newValue: true,
      source: data.source,
      ipAddress: data.ipAddress,
      userAgent: data.userAgent,
      createdById: data.userId,
    })

    // Remove from suppression list if present
    if (contact.email) {
      await suppressionService.remove(data.tenantId, contact.email)
    }

    logger.info({ contactId: data.contactId, source: data.source }, 'Email consent granted')

    return { success: true }
  }

  /**
   * Revoke email consent (unsubscribe)
   */
  async revokeEmailConsent(data: {
    tenantId: string
    contactId: string
    reason?: string
    source: string
    ipAddress?: string
    userAgent?: string
  }) {
    const contact = await prisma.contact.findFirst({
      where: { id: data.contactId, tenantId: data.tenantId },
    })

    if (!contact) {
      throw new Error('Contact not found')
    }

    // Update contact
    await prisma.contact.update({
      where: { id: data.contactId },
      data: {
        emailConsent: false,
        unsubscribedAt: new Date(),
        unsubscribeReason: data.reason,
        doNotEmail: true,
      },
    })

    // Add to suppression list
    if (contact.email) {
      await suppressionService.add({
        tenantId: data.tenantId,
        email: contact.email,
        reason: 'unsubscribed',
        source: data.source,
        contactId: data.contactId,
      })
    }

    // Log consent change
    await this.logConsentChange({
      tenantId: data.tenantId,
      contactId: data.contactId,
      action: 'revoked',
      consentType: 'email',
      previousValue: contact.emailConsent,
      newValue: false,
      source: data.source,
      ipAddress: data.ipAddress,
      userAgent: data.userAgent,
      notes: data.reason,
    })

    // Cancel any active sequence enrollments
    const cancelledEnrollments = await prisma.sequenceEnrollment.updateMany({
      where: {
        contactId: data.contactId,
        status: 'active',
      },
      data: {
        status: 'cancelled',
        pausedAt: new Date(),
        pauseReason: 'Contact unsubscribed',
      },
    })

    logger.info(
      {
        contactId: data.contactId,
        source: data.source,
        cancelledEnrollments: cancelledEnrollments.count,
      },
      'Email consent revoked'
    )

    return { success: true, cancelledEnrollments: cancelledEnrollments.count }
  }

  /**
   * Check if contact can receive emails
   */
  async canSendEmail(tenantId: string, contactId: string): Promise<CanSendResult> {
    const contact = await prisma.contact.findFirst({
      where: { id: contactId, tenantId },
      select: {
        email: true,
        emailConsent: true,
        doNotEmail: true,
        unsubscribedAt: true,
        deletedAt: true,
      },
    })

    if (!contact) {
      return { canSend: false, reason: 'Contact not found' }
    }

    if (contact.deletedAt) {
      return { canSend: false, reason: 'Contact has been deleted' }
    }

    if (!contact.email) {
      return { canSend: false, reason: 'Contact has no email address' }
    }

    if (contact.doNotEmail) {
      return { canSend: false, reason: 'Contact marked as do not email' }
    }

    if (contact.unsubscribedAt) {
      return { canSend: false, reason: 'Contact has unsubscribed' }
    }

    if (!contact.emailConsent) {
      return { canSend: false, reason: 'Contact has not given email consent' }
    }

    // Check suppression list
    const isSuppressed = await suppressionService.isEmailSuppressed(tenantId, contact.email)

    if (isSuppressed) {
      return { canSend: false, reason: 'Email is on suppression list' }
    }

    return { canSend: true }
  }

  /**
   * Bulk check if contacts can receive emails
   */
  async bulkCanSendEmail(tenantId: string, contactIds: string[]): Promise<Map<string, CanSendResult>> {
    const results = new Map<string, CanSendResult>()

    const contacts = await prisma.contact.findMany({
      where: {
        id: { in: contactIds },
        tenantId,
      },
      select: {
        id: true,
        email: true,
        emailConsent: true,
        doNotEmail: true,
        unsubscribedAt: true,
        deletedAt: true,
      },
    })

    // Get all emails to check suppression in one query
    const emails = contacts.filter((c) => c.email).map((c) => c.email as string)

    const suppressionMap =
      emails.length > 0 ? await suppressionService.bulkCheck(tenantId, emails) : new Map<string, boolean>()

    for (const contactId of contactIds) {
      const contact = contacts.find((c) => c.id === contactId)

      if (!contact) {
        results.set(contactId, { canSend: false, reason: 'Contact not found' })
        continue
      }

      if (contact.deletedAt) {
        results.set(contactId, { canSend: false, reason: 'Contact has been deleted' })
        continue
      }

      if (!contact.email) {
        results.set(contactId, { canSend: false, reason: 'Contact has no email address' })
        continue
      }

      if (contact.doNotEmail) {
        results.set(contactId, { canSend: false, reason: 'Contact marked as do not email' })
        continue
      }

      if (contact.unsubscribedAt) {
        results.set(contactId, { canSend: false, reason: 'Contact has unsubscribed' })
        continue
      }

      if (!contact.emailConsent) {
        results.set(contactId, { canSend: false, reason: 'Contact has not given email consent' })
        continue
      }

      const isSuppressed = suppressionMap.get(contact.email.toLowerCase())
      if (isSuppressed) {
        results.set(contactId, { canSend: false, reason: 'Email is on suppression list' })
        continue
      }

      results.set(contactId, { canSend: true })
    }

    return results
  }

  /**
   * Log consent change
   */
  private async logConsentChange(data: {
    tenantId: string
    contactId: string
    action: string
    consentType: string
    previousValue?: boolean | null
    newValue: boolean
    source: string
    ipAddress?: string
    userAgent?: string
    notes?: string
    createdById?: string
  }) {
    return prisma.consentLog.create({
      data: {
        tenantId: data.tenantId,
        contactId: data.contactId,
        action: data.action,
        consentType: data.consentType,
        previousValue: data.previousValue ?? undefined,
        newValue: data.newValue,
        source: data.source,
        ipAddress: data.ipAddress,
        userAgent: data.userAgent,
        notes: data.notes,
        createdById: data.createdById,
      },
    })
  }

  /**
   * Get consent history for contact
   */
  async getConsentHistory(tenantId: string, contactId: string) {
    return prisma.consentLog.findMany({
      where: { tenantId, contactId },
      orderBy: { createdAt: 'desc' },
    })
  }

  /**
   * Bulk grant consent for contacts
   */
  async bulkGrantConsent(tenantId: string, contactIds: string[], source: string, userId?: string) {
    let granted = 0
    let skipped = 0
    const errors: string[] = []

    for (const contactId of contactIds) {
      try {
        const contact = await prisma.contact.findFirst({
          where: { id: contactId, tenantId },
        })

        if (!contact) {
          skipped++
          continue
        }

        if (contact.emailConsent) {
          skipped++
          continue
        }

        await this.grantEmailConsent({
          tenantId,
          contactId,
          source,
          userId,
        })

        granted++
      } catch (error) {
        errors.push(`Contact ${contactId}: ${(error as Error).message}`)
      }
    }

    return { granted, skipped, errors }
  }

  /**
   * Get consent statistics for tenant
   */
  async getStats(tenantId: string) {
    const [total, consented, unsubscribed, doNotEmail] = await Promise.all([
      prisma.contact.count({
        where: { tenantId, deletedAt: null },
      }),
      prisma.contact.count({
        where: { tenantId, deletedAt: null, emailConsent: true },
      }),
      prisma.contact.count({
        where: { tenantId, deletedAt: null, unsubscribedAt: { not: null } },
      }),
      prisma.contact.count({
        where: { tenantId, deletedAt: null, doNotEmail: true },
      }),
    ])

    return {
      total,
      consented,
      consentRate: total > 0 ? ((consented / total) * 100).toFixed(1) : '0',
      unsubscribed,
      doNotEmail,
    }
  }
}

export const consentService = new ConsentService()
