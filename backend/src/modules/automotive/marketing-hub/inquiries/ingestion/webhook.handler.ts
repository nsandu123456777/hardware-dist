/**
 * Unified Webhook Handler
 * Central processor for all inquiry webhooks
 */

import { prisma } from '../../../../../config/database.js'
import { logger } from '../../../../../utils/logger.js'
import { marketingHubQueueService } from '../../queues/queue.service.js'
import { QUEUE_NAMES, JOB_TYPES } from '../../queues/queue.config.js'
import { metricsService } from '../../observability/metrics.service.js'
import type { TenantContext } from '../../services/base.service.js'
import type { InquirySource, CreateInquiryInput } from '../inquiry.schema.js'
import type { NormalizedInquiry } from './normalizer.js'

export interface WebhookProcessResult {
  success: boolean
  inquiryId?: string
  status: 'created' | 'duplicate' | 'error' | 'spam'
  message?: string
}

/**
 * Unified webhook processor
 * Takes normalized inquiry data and creates the inquiry record
 */
export class WebhookHandler {
  /**
   * Process normalized inquiry from any source
   */
  async processInquiry(normalized: NormalizedInquiry, ctx: TenantContext): Promise<WebhookProcessResult> {
    const startTime = Date.now()

    try {
      // Check for spam indicators
      if (this.isSpam(normalized)) {
        logger.info(
          {
            tenantId: ctx.tenantId,
            source: normalized.source,
          },
          'Spam inquiry detected'
        )

        return {
          success: true,
          status: 'spam',
          message: 'Inquiry flagged as spam',
        }
      }

      // Find or create contact
      const contactId = await this.findOrCreateContact(normalized, ctx)

      // Create inquiry record
      const inquiry = await prisma.marketingHubInquiry.create({
        data: {
          tenantId: ctx.tenantId,
          branchId: ctx.branchId ?? null,
          source: normalized.source,
          channel: normalized.channel,
          sourceId: normalized.externalId,
          status: 'received',
          contactId,
          contactEmail: normalized.contactInfo.email ?? null,
          contactPhone: normalized.contactInfo.phone ?? null,
          contactName:
            normalized.contactInfo.firstName && normalized.contactInfo.lastName
              ? `${normalized.contactInfo.firstName} ${normalized.contactInfo.lastName}`.trim()
              : (normalized.contactInfo.firstName ?? normalized.contactInfo.lastName ?? null),
          vehicleId: normalized.vehicleId ?? null,
          subject: normalized.subject ?? null,
          message: normalized.message,
          rawData: normalized.rawPayload ? (normalized.rawPayload as any) : null,
        },
      })

      logger.info(
        {
          tenantId: ctx.tenantId,
          inquiryId: inquiry.id,
          source: normalized.source,
          durationMs: Date.now() - startTime,
        },
        'Inquiry created'
      )

      // Record metric - use empty strings for required parameters
      metricsService.recordInquiryReceived(
        ctx,
        '', // campaignId - not available at ingestion
        normalized.source,
        normalized.channel
      )

      // Queue for classification
      await this.queueForClassification(inquiry.id, ctx)

      return {
        success: true,
        inquiryId: inquiry.id,
        status: 'created',
      }
    } catch (error) {
      logger.error(
        {
          err: error,
          tenantId: ctx.tenantId,
          source: normalized.source,
        },
        'Failed to process inquiry'
      )

      return {
        success: false,
        status: 'error',
        message: error instanceof Error ? error.message : 'Unknown error',
      }
    }
  }

  /**
   * Basic spam detection
   */
  private isSpam(normalized: NormalizedInquiry): boolean {
    const message = normalized.message.toLowerCase()

    // Common spam indicators
    const spamIndicators = [
      'casino',
      'crypto',
      'bitcoin',
      'lottery',
      'winner',
      'congratulations you',
      'click here',
      'act now',
      'limited time',
      'nigerian',
      'inheritance',
    ]

    // Check for spam keywords
    for (const indicator of spamIndicators) {
      if (message.includes(indicator)) {
        return true
      }
    }

    // Check for excessive URLs
    const urlCount = (message.match(/https?:\/\//g) || []).length
    if (urlCount > 3) {
      return true
    }

    // Check for suspicious patterns
    if (normalized.contactInfo.email) {
      const email = normalized.contactInfo.email.toLowerCase()
      // Disposable email domains
      const disposableDomains = ['tempmail', 'throwaway', 'mailinator', 'guerrilla']
      for (const domain of disposableDomains) {
        if (email.includes(domain)) {
          return true
        }
      }
    }

    return false
  }

  /**
   * Find existing contact or create new one
   */
  private async findOrCreateContact(normalized: NormalizedInquiry, ctx: TenantContext): Promise<string | null> {
    const { contactInfo } = normalized

    // Try to find by email first
    if (contactInfo.email) {
      const existing = await prisma.contact.findFirst({
        where: {
          tenantId: ctx.tenantId,
          email: contactInfo.email,
        },
        select: { id: true },
      })

      if (existing) {
        return existing.id
      }
    }

    // Try to find by phone
    if (contactInfo.phone) {
      const normalizedPhone = this.normalizePhone(contactInfo.phone)
      const existing = await prisma.contact.findFirst({
        where: {
          tenantId: ctx.tenantId,
          phone: normalizedPhone,
        },
        select: { id: true },
      })

      if (existing) {
        return existing.id
      }
    }

    // Create new contact if we have enough info
    if (contactInfo.email || contactInfo.phone) {
      try {
        // Get a default owner (any user from the tenant)
        const tenantUser = await prisma.tenantUser.findFirst({
          where: {
            tenantId: ctx.tenantId,
          },
          select: { userId: true },
        })

        if (!tenantUser) {
          logger.warn(
            {
              tenantId: ctx.tenantId,
            },
            'No users found for tenant, cannot create contact'
          )
          return null
        }

        const newContact = await prisma.contact.create({
          data: {
            tenantId: ctx.tenantId,
            firstName: contactInfo.firstName || 'Unknown',
            lastName: contactInfo.lastName || '',
            email: contactInfo.email ?? null,
            phone: contactInfo.phone ? this.normalizePhone(contactInfo.phone) : null,
            source: `marketing_${normalized.source}`,
            ownerId: tenantUser.userId,
            createdBy: tenantUser.userId,
          },
        })

        logger.info(
          {
            tenantId: ctx.tenantId,
            contactId: newContact.id,
            source: normalized.source,
          },
          'Created new contact from inquiry'
        )

        return newContact.id
      } catch (error) {
        // Might fail due to race condition, try to find again
        if (contactInfo.email) {
          const existing = await prisma.contact.findFirst({
            where: {
              tenantId: ctx.tenantId,
              email: contactInfo.email,
            },
            select: { id: true },
          })
          if (existing) return existing.id
        }
      }
    }

    return null
  }

  /**
   * Normalize phone number
   */
  private normalizePhone(phone: string): string {
    // Remove all non-digit characters
    let digits = phone.replace(/\D/g, '')

    // Handle South African numbers
    if (digits.startsWith('0') && digits.length === 10) {
      digits = '27' + digits.substring(1)
    }

    // Ensure it has country code
    if (!digits.startsWith('27') && digits.length === 9) {
      digits = '27' + digits
    }

    return '+' + digits
  }

  /**
   * Queue inquiry for classification
   */
  private async queueForClassification(inquiryId: string, ctx: TenantContext): Promise<void> {
    await marketingHubQueueService.addJob(QUEUE_NAMES.NORMAL_PRIORITY, JOB_TYPES.CLASSIFY_INQUIRY, {
      tenantId: ctx.tenantId,
      branchId: ctx.branchId,
      inquiryId,
    })
  }
}

// Export singleton
export const webhookHandler = new WebhookHandler()
