/**
 * Status Tracker
 * Tracks delivery status for campaign recipients
 */

import type { TenantContext } from '../../services/base.service.js';
import { BaseService } from '../../services/base.service.js'

/**
 * Status Tracker Service
 * Updates recipient delivery status
 */
export class StatusTracker extends BaseService {
  constructor() {
    super('StatusTracker')
  }

  /**
   * Mark recipient as sent
   */
  async markAsSent(ctx: TenantContext, recipientId: string, messageId: string): Promise<void> {
    await this.prisma.marketingHubCampaignRecipient.update({
      where: { id: recipientId },
      data: {
        status: 'sent',
        sentAt: new Date(),
        metadata: {
          messageId,
        },
      },
    })

    this.logger.debug({ recipientId, messageId }, 'Recipient marked as sent')
  }

  /**
   * Mark recipient as delivered
   */
  async markAsDelivered(ctx: TenantContext, recipientId: string, deliveryTime?: Date): Promise<void> {
    await this.prisma.marketingHubCampaignRecipient.update({
      where: { id: recipientId },
      data: {
        status: 'delivered',
        deliveredAt: deliveryTime || new Date(),
      },
    })

    this.logger.debug({ recipientId }, 'Recipient marked as delivered')
  }

  /**
   * Mark recipient as bounced
   */
  async markAsBounced(ctx: TenantContext, recipientId: string, bounceReason: string): Promise<void> {
    await this.prisma.marketingHubCampaignRecipient.update({
      where: { id: recipientId },
      data: {
        status: 'bounced',
        bouncedAt: new Date(),
        bounceReason,
      },
    })

    this.logger.warn({ recipientId, bounceReason }, 'Recipient bounced')
  }

  /**
   * Mark recipient as failed
   */
  async markAsFailed(ctx: TenantContext, recipientId: string, reason: string): Promise<void> {
    await this.prisma.marketingHubCampaignRecipient.update({
      where: { id: recipientId },
      data: {
        status: 'failed',
        bounceReason: reason,
      },
    })

    this.logger.error({ recipientId, reason }, 'Recipient failed')
  }

  /**
   * Record email open
   */
  async recordOpen(ctx: TenantContext, recipientId: string, openedAt?: Date): Promise<void> {
    const recipient = await this.prisma.marketingHubCampaignRecipient.findUnique({
      where: { id: recipientId },
    })

    if (!recipient) return

    await this.prisma.marketingHubCampaignRecipient.update({
      where: { id: recipientId },
      data: {
        openedAt: recipient.openedAt || openedAt || new Date(),
        openCount: {
          increment: 1,
        },
      },
    })

    this.logger.debug({ recipientId }, 'Email open recorded')
  }

  /**
   * Record link click
   */
  async recordClick(ctx: TenantContext, recipientId: string, clickedUrl: string, clickedAt?: Date): Promise<void> {
    const recipient = await this.prisma.marketingHubCampaignRecipient.findUnique({
      where: { id: recipientId },
    })

    if (!recipient) return

    const clicks = (recipient.clicks as any[]) || []
    clicks.push({
      url: clickedUrl,
      timestamp: clickedAt || new Date(),
    })

    await this.prisma.marketingHubCampaignRecipient.update({
      where: { id: recipientId },
      data: {
        clickedAt: recipient.clickedAt || clickedAt || new Date(),
        clickCount: {
          increment: 1,
        },
        clicks: clicks as any,
      },
    })

    this.logger.debug({ recipientId, url: clickedUrl }, 'Link click recorded')
  }

  /**
   * Record conversion
   */
  async recordConversion(ctx: TenantContext, recipientId: string, conversionValue?: number): Promise<void> {
    await this.prisma.marketingHubCampaignRecipient.update({
      where: { id: recipientId },
      data: {
        convertedAt: new Date(),
        conversionValue: conversionValue || null,
      },
    })

    this.logger.info({ recipientId, value: conversionValue }, 'Conversion recorded')
  }

  /**
   * Record unsubscribe
   */
  async recordUnsubscribe(ctx: TenantContext, recipientId: string, reason?: string): Promise<void> {
    await this.prisma.marketingHubCampaignRecipient.update({
      where: { id: recipientId },
      data: {
        unsubscribedAt: new Date(),
        unsubscribeReason: reason || null,
      },
    })

    this.logger.info({ recipientId, reason }, 'Unsubscribe recorded')
  }

  /**
   * Get recipient status by message ID
   */
  async getRecipientByMessageId(ctx: TenantContext, messageId: string): Promise<string | null> {
    const log = await this.prisma.marketingHubEmailLog.findUnique({
      where: {
        messageId,
      },
      select: {
        recipientId: true,
      },
    })

    return log?.recipientId || null
  }

  /**
   * Get recipient status
   */
  async getRecipientStatus(
    ctx: TenantContext,
    recipientId: string
  ): Promise<{
    status: string
    sentAt: Date | null
    deliveredAt: Date | null
    openedAt: Date | null
    clickedAt: Date | null
    openCount: number
    clickCount: number
  } | null> {
    const recipient = await this.prisma.marketingHubCampaignRecipient.findFirst({
      where: {
        id: recipientId,
      },
      select: {
        status: true,
        sentAt: true,
        deliveredAt: true,
        openedAt: true,
        clickedAt: true,
        openCount: true,
        clickCount: true,
      },
    })

    return recipient
  }

  /**
   * Batch update statuses (for webhook processing)
   */
  async batchUpdateStatus(
    ctx: TenantContext,
    updates: Array<{
      recipientId: string
      status: string
      timestamp?: Date
      metadata?: Record<string, any>
    }>
  ): Promise<void> {
    for (const update of updates) {
      try {
        await this.prisma.marketingHubCampaignRecipient.update({
          where: { id: update.recipientId },
          data: {
            status: update.status,
            ...(update.timestamp && { sentAt: update.timestamp }),
            ...(update.metadata && { metadata: update.metadata as any }),
          },
        })
      } catch (error) {
        this.logger.error({ recipientId: update.recipientId, error }, 'Failed to update status')
      }
    }
  }
}

// Export singleton instance
export const statusTracker = new StatusTracker()
