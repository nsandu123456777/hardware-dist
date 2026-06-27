/**
 * Batch Processor
 * Processes campaign batches and sends via SES
 */

import type { TenantContext } from '../../services/base.service.js';
import { BaseService } from '../../services/base.service.js'
import { sesClient } from '../../integrations/email/ses-client.js'
import { marketingHubQueueService } from '../../queues/queue.service.js'
import { auditService } from '../../services/audit.service.js'
import { statusTracker } from './status-tracker.js'
import { rateLimiter } from './rate-limiter.js'

export interface BatchProcessOptions {
  campaignId: string
  batchNumber: number
  recipientIds: string[]
}

export interface ProcessResult {
  success: number
  failed: number
  errors: Array<{ recipientId: string; error: string }>
}

/**
 * Batch Processor Service
 * Handles batch email sending for campaigns
 */
export class BatchProcessor extends BaseService {
  constructor() {
    super('BatchProcessor')
  }

  /**
   * Process a batch of campaign recipients
   */
  async processBatch(ctx: TenantContext, options: BatchProcessOptions): Promise<ProcessResult> {
    this.logStart('processBatch', ctx, {
      campaignId: options.campaignId,
      batchNumber: options.batchNumber,
      count: options.recipientIds.length,
    })

    const { campaignId, recipientIds } = options
    const result: ProcessResult = {
      success: 0,
      failed: 0,
      errors: [],
    }

    // Load campaign details
    const campaign = await this.prisma.marketingHubCampaign.findFirst({
      where: {
        id: campaignId,
        tenantId: ctx.tenantId,
      },
      include: {
        creative: true,
        promotionalOffer: true,
      },
    })

    if (!campaign || !campaign.creative) {
      throw new Error('Campaign or creative not found')
    }

    // Load recipients
    const recipients = await this.prisma.marketingHubCampaignRecipient.findMany({
      where: {
        id: { in: recipientIds },
        campaignId,
      },
      include: {
        contact: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    })

    // Extract settings
    const settings = (campaign.settings as any) || {}
    const fromEmail = settings.fromEmail || process.env.MARKETING_FROM_EMAIL || 'marketing@example.com'
    const fromName = settings.fromName || 'Marketing'
    const replyTo = settings.replyToEmail

    // Get creative content
    const content = campaign.creative.content as any
    const subject = content.subject || campaign.name
    const htmlBody = content.html || content.body || ''
    const textBody = content.text || ''

    // Process each recipient
    for (const recipient of recipients) {
      if (!recipient.contact.email) {
        result.failed++
        result.errors.push({
          recipientId: recipient.id,
          error: 'No email address',
        })
        await statusTracker.markAsFailed(ctx, recipient.id, 'No email address')
        continue
      }

      try {
        // Check rate limit
        await rateLimiter.waitForCapacity(ctx)

        // Personalize content
        const personalizedSubject = this.personalizeContent(subject, recipient.contact)
        const personalizedHtml = this.personalizeContent(htmlBody, recipient.contact)
        const personalizedText = this.personalizeContent(textBody, recipient.contact)

        // Send via SES
        const sendResult = await sesClient.sendCampaignEmail({
          ctx,
          campaignId,
          fromEmail,
          fromName,
          toEmail: recipient.contact.email,
          subject: personalizedSubject,
          htmlBody: personalizedHtml,
          textBody: personalizedText,
          replyTo,
        })

        if (sendResult.success) {
          result.success++
          await statusTracker.markAsSent(ctx, recipient.id, sendResult.messageId!)

          // Log email
          await this.logEmail(ctx, campaignId, recipient.id, {
            messageId: sendResult.messageId!,
            recipient: recipient.contact.email,
            subject: personalizedSubject,
          })
        } else {
          result.failed++
          result.errors.push({
            recipientId: recipient.id,
            error: sendResult.error?.message || 'Unknown error',
          })

          // Mark as failed (with retry if retryable)
          if (sendResult.error?.retryable) {
            await this.retryRecipient(ctx, campaignId, recipient.id)
          } else {
            await statusTracker.markAsFailed(ctx, recipient.id, sendResult.error?.message || 'Send failed')
          }
        }
      } catch (error: any) {
        result.failed++
        result.errors.push({
          recipientId: recipient.id,
          error: error.message || 'Unknown error',
        })

        this.logger.error(
          {
            error,
            recipientId: recipient.id,
            campaignId,
          },
          'Failed to send to recipient'
        )

        await statusTracker.markAsFailed(ctx, recipient.id, error.message)
      }
    }

    // Update campaign metrics
    await this.updateCampaignMetrics(ctx, campaignId)

    // Audit log
    await auditService.log(ctx, {
      entityType: 'campaign',
      entityId: campaignId,
      action: 'batch_processed',
      metadata: {
        batchNumber: options.batchNumber,
        success: result.success,
        failed: result.failed,
      },
    })

    this.logSuccess('processBatch', ctx, {
      success: result.success,
      failed: result.failed,
    })

    return result
  }

  /**
   * Personalize content with contact data
   */
  private personalizeContent(
    content: string,
    contact: {
      firstName: string | null
      lastName: string | null
      email: string | null
    }
  ): string {
    let result = content

    // Replace placeholders
    result = result.replace(/\{\{firstName\}\}/g, contact.firstName || '')
    result = result.replace(/\{\{lastName\}\}/g, contact.lastName || '')
    result = result.replace(
      /\{\{fullName\}\}/g,
      [contact.firstName, contact.lastName].filter(Boolean).join(' ') || 'Valued Customer'
    )
    result = result.replace(/\{\{email\}\}/g, contact.email || '')

    return result
  }

  /**
   * Log email send to database
   */
  private async logEmail(
    ctx: TenantContext,
    campaignId: string,
    recipientId: string,
    data: {
      messageId: string
      recipient: string
      subject: string
    }
  ): Promise<void> {
    await this.prisma.marketingHubEmailLog.create({
      data: {
        tenantId: ctx.tenantId,
        branchId: ctx.branchId,
        campaignId,
        recipientId,
        messageId: data.messageId,
        recipients: [data.recipient],
        subject: data.subject,
        status: 'sent',
        sentAt: new Date(),
      },
    })
  }

  /**
   * Retry a failed recipient
   */
  private async retryRecipient(ctx: TenantContext, campaignId: string, recipientId: string): Promise<void> {
    // Add to queue for retry (with exponential backoff)
    await marketingHubQueueService.addNormalPriorityJob(
      'campaign-delivery-retry',
      {
        tenantId: ctx.tenantId,
        branchId: ctx.branchId,
        campaignId,
        recipientId,
      },
      {
        delay: 60000, // 1 minute
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 60000,
        },
      }
    )
  }

  /**
   * Update campaign aggregate metrics
   */
  private async updateCampaignMetrics(ctx: TenantContext, campaignId: string): Promise<void> {
    // Count recipients by status
    const stats = await this.prisma.marketingHubCampaignRecipient.groupBy({
      by: ['status'],
      where: { campaignId },
      _count: true,
    })

    const statusCounts: Record<string, number> = {}
    stats.forEach((stat) => {
      statusCounts[stat.status] = stat._count
    })

    // Count engagement
    const engagement = await this.prisma.marketingHubCampaignRecipient.aggregate({
      where: { campaignId },
      _count: {
        openedAt: true,
        clickedAt: true,
        convertedAt: true,
        unsubscribedAt: true,
      },
    })

    // Update campaign
    await this.prisma.marketingHubCampaign.update({
      where: { id: campaignId },
      data: {
        totalSent: statusCounts.sent || 0,
        totalDelivered: statusCounts.delivered || 0,
        totalBounced: statusCounts.bounced || 0,
        totalOpened: engagement._count.openedAt || 0,
        totalClicked: engagement._count.clickedAt || 0,
        totalConverted: engagement._count.convertedAt || 0,
        totalUnsubscribed: engagement._count.unsubscribedAt || 0,
        updatedAt: new Date(),
      },
    })
  }
}

// Export singleton instance
export const batchProcessor = new BatchProcessor()
