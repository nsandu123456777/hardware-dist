/**
 * SES Webhook Handler
 * Processes AWS SES events (bounces, opens, clicks, etc.)
 */

import type { TenantContext } from '../../services/base.service.js';
import { BaseService } from '../../services/base.service.js'
import { statusTracker } from '../delivery/status-tracker.js'
import { consentService } from '../../services/consent.service.js'
import type { SESWebhookEvent } from '../campaign.schema.js'

/**
 * SES Webhook Handler
 * Processes SES SNS notifications
 */
export class SESWebhookHandler extends BaseService {
  constructor() {
    super('SESWebhookHandler')
  }

  /**
   * Process SES webhook event
   */
  async handleEvent(ctx: TenantContext, event: SESWebhookEvent): Promise<void> {
    this.logStart('handleEvent', ctx, { eventType: event.eventType })

    const { messageId } = event.mail

    // Find recipient by message ID
    const recipientId = await statusTracker.getRecipientByMessageId(ctx, messageId)

    if (!recipientId) {
      this.logger.warn({ messageId }, 'Recipient not found for message ID')
      return
    }

    // Get recipient details
    const recipient = await this.prisma.marketingHubCampaignRecipient.findUnique({
      where: { id: recipientId },
      include: {
        contact: true,
      },
    })

    if (!recipient) {
      this.logger.warn({ recipientId }, 'Recipient not found')
      return
    }

    // Handle event based on type
    switch (event.eventType) {
      case 'Send':
        await this.handleSend(ctx, recipientId, event)
        break

      case 'Delivery':
        await this.handleDelivery(ctx, recipientId, event)
        break

      case 'Bounce':
        await this.handleBounce(ctx, recipientId, recipient.contact, event)
        break

      case 'Complaint':
        await this.handleComplaint(ctx, recipientId, recipient.contact, event)
        break

      case 'Open':
        await this.handleOpen(ctx, recipientId, event)
        break

      case 'Click':
        await this.handleClick(ctx, recipientId, event)
        break

      case 'Reject':
      case 'Rendering Failure':
        await this.handleFailure(ctx, recipientId, event)
        break

      default:
        this.logger.warn({ eventType: event.eventType }, 'Unknown SES event type')
    }

    // Update email log
    await this.updateEmailLog(ctx, messageId, event)

    this.logSuccess('handleEvent', ctx, { eventType: event.eventType })
  }

  /**
   * Handle Send event
   */
  private async handleSend(ctx: TenantContext, recipientId: string, event: SESWebhookEvent): Promise<void> {
    // Already marked as sent when email was dispatched
    // This is a confirmation from SES
    this.logger.debug({ recipientId }, 'Send event confirmed')
  }

  /**
   * Handle Delivery event
   */
  private async handleDelivery(ctx: TenantContext, recipientId: string, event: SESWebhookEvent): Promise<void> {
    const deliveryTime = event.delivery?.timestamp ? new Date(event.delivery.timestamp) : new Date()

    await statusTracker.markAsDelivered(ctx, recipientId, deliveryTime)
  }

  /**
   * Handle Bounce event
   */
  private async handleBounce(
    ctx: TenantContext,
    recipientId: string,
    contact: any,
    event: SESWebhookEvent
  ): Promise<void> {
    if (!event.bounce) return

    const { bounceType, bounceSubType, bouncedRecipients } = event.bounce

    const bounceReason = bouncedRecipients[0]?.diagnosticCode || `${bounceType}: ${bounceSubType}`

    // Mark recipient as bounced
    await statusTracker.markAsBounced(ctx, recipientId, bounceReason)

    // If hard bounce (permanent), update contact
    if (bounceType === 'Permanent') {
      await this.prisma.contact.update({
        where: { id: contact.id },
        data: {
          doNotEmail: true,
          bounceCount: { increment: 1 },
          lastBouncedAt: new Date(),
        },
      })

      this.logger.warn(
        {
          contactId: contact.id,
          email: contact.email,
          bounceReason,
        },
        'Hard bounce - marked contact doNotEmail'
      )
    }
  }

  /**
   * Handle Complaint event (spam report)
   */
  private async handleComplaint(
    ctx: TenantContext,
    recipientId: string,
    contact: any,
    event: SESWebhookEvent
  ): Promise<void> {
    if (!event.complaint) return

    // Mark contact as unsubscribed
    await this.prisma.contact.update({
      where: { id: contact.id },
      data: {
        doNotEmail: true,
        unsubscribedAt: new Date(),
      },
    })

    // Revoke marketing consent
    await consentService.revokeConsent(ctx, {
      contactId: contact.id,
      consentType: 'marketing_email',
      granted: false,
      source: 'complaint',
    })

    // Record unsubscribe on recipient
    await statusTracker.recordUnsubscribe(ctx, recipientId, 'Spam complaint')

    this.logger.warn(
      {
        contactId: contact.id,
        email: contact.email,
      },
      'Complaint received - contact unsubscribed'
    )
  }

  /**
   * Handle Open event
   */
  private async handleOpen(ctx: TenantContext, recipientId: string, event: SESWebhookEvent): Promise<void> {
    if (!event.open) return

    const openedAt = new Date(event.open.timestamp)

    await statusTracker.recordOpen(ctx, recipientId, openedAt)
  }

  /**
   * Handle Click event
   */
  private async handleClick(ctx: TenantContext, recipientId: string, event: SESWebhookEvent): Promise<void> {
    if (!event.click) return

    const clickedAt = new Date(event.click.timestamp)
    const clickedUrl = event.click.link

    await statusTracker.recordClick(ctx, recipientId, clickedUrl, clickedAt)
  }

  /**
   * Handle Failure events (Reject, Rendering Failure)
   */
  private async handleFailure(ctx: TenantContext, recipientId: string, event: SESWebhookEvent): Promise<void> {
    const reason = `SES ${event.eventType}`
    await statusTracker.markAsFailed(ctx, recipientId, reason)
  }

  /**
   * Update email log with event data
   */
  private async updateEmailLog(ctx: TenantContext, messageId: string, event: SESWebhookEvent): Promise<void> {
    const updates: any = {}

    switch (event.eventType) {
      case 'Delivery':
        updates.status = 'delivered'
        updates.deliveredAt = event.delivery?.timestamp ? new Date(event.delivery.timestamp) : new Date()
        break

      case 'Bounce':
        updates.status = 'bounced'
        updates.bouncedAt = event.bounce?.timestamp ? new Date(event.bounce.timestamp) : new Date()
        updates.bounceType = event.bounce?.bounceType
        updates.bounceSubType = event.bounce?.bounceSubType
        break

      case 'Complaint':
        updates.status = 'complained'
        updates.complainedAt = event.complaint?.timestamp ? new Date(event.complaint.timestamp) : new Date()
        break

      case 'Open':
        if (event.open) {
          updates.openedAt = new Date(event.open.timestamp)
          // Increment open count
          const log = await this.prisma.marketingHubEmailLog.findUnique({
            where: { messageId },
          })
          if (log) {
            updates.openCount = log.openCount + 1
          }
        }
        break

      case 'Click':
        if (event.click) {
          updates.clickedAt = new Date(event.click.timestamp)
          // Increment click count
          const log = await this.prisma.marketingHubEmailLog.findUnique({
            where: { messageId },
          })
          if (log) {
            updates.clickCount = log.clickCount + 1
            // Store clicked URL in metadata
            const metadata = (log.metadata as any) || {}
            const clicks = metadata.clicks || []
            clicks.push({
              url: event.click.link,
              timestamp: event.click.timestamp,
            })
            updates.metadata = { ...metadata, clicks }
          }
        }
        break
    }

    if (Object.keys(updates).length > 0) {
      await this.prisma.marketingHubEmailLog.update({
        where: { messageId },
        data: updates,
      })
    }
  }

  /**
   * Verify SNS signature (for production)
   */
  verifySignature(messageBody: string, signature: string, signingCertURL: string): boolean {
    // TODO: Implement SNS signature verification
    // For now, return true (should be implemented for production)
    return true
  }
}

// Export singleton instance
export const sesWebhookHandler = new SESWebhookHandler()
