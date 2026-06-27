/**
 * SES Client (STUB)
 *
 * AWS SES wrapper for Marketing Hub campaigns.
 * Currently stubbed out - returns mock success responses.
 * To enable real SES, add @aws-sdk/client-sesv2 to dependencies and restore original implementation.
 */

import { logger } from '../../../../../utils/logger.js'
import type { TenantContext } from '../../services/base.service.js'

export interface SendCampaignEmailOptions {
  ctx: TenantContext
  campaignId: string
  fromEmail: string
  fromName?: string
  toEmail: string
  subject: string
  htmlBody: string
  textBody?: string
  replyTo?: string
  configSetName?: string
}

export interface SendBatchEmailOptions {
  ctx: TenantContext
  campaignId: string
  fromEmail: string
  fromName?: string
  recipients: Array<{
    email: string
    contactId: string
    personalizations?: Record<string, string>
  }>
  subject: string
  htmlBody: string
  textBody?: string
  replyTo?: string
  configSetName?: string
}

export interface SendEmailResult {
  success: boolean
  messageId?: string
  error?: {
    code: string
    message: string
    retryable: boolean
  }
}

/**
 * SES client for Marketing Hub campaigns (STUB)
 *
 * All methods return mock success responses.
 * To enable real SES sending, add @aws-sdk/client-sesv2 to dependencies.
 */
export class SESClient {
  /**
   * Send single campaign email (STUB - returns mock success)
   */
  async sendCampaignEmail(options: SendCampaignEmailOptions): Promise<SendEmailResult> {
    const { ctx, campaignId, toEmail } = options

    logger.warn(
      {
        tenantId: ctx.tenantId,
        campaignId,
        to: toEmail,
      },
      'SES sendCampaignEmail called but AWS SDK not configured - returning mock success'
    )

    return {
      success: true,
      messageId: `stub-${Date.now()}-${Math.random().toString(36).substring(7)}`,
    }
  }

  /**
   * Send batch emails (STUB - returns mock success for all)
   */
  async sendBatchEmails(options: SendBatchEmailOptions): Promise<SendEmailResult[]> {
    const { ctx, campaignId, recipients } = options

    logger.warn(
      {
        tenantId: ctx.tenantId,
        campaignId,
        recipientCount: recipients.length,
      },
      'SES sendBatchEmails called but AWS SDK not configured - returning mock success'
    )

    return recipients.map(() => ({
      success: true,
      messageId: `stub-${Date.now()}-${Math.random().toString(36).substring(7)}`,
    }))
  }

  /**
   * Check if SES is configured (STUB - always false)
   */
  isConfigured(): boolean {
    return false
  }
}

// Export singleton instance
export const sesClient = new SESClient()
