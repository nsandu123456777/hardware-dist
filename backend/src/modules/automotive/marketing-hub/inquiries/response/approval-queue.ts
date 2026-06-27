/**
 * Response Approval Queue
 * Manages human approval workflow for auto-generated responses
 */

import { prisma } from '../../../../../config/database.js'
import { logger } from '../../../../../utils/logger.js'
import { sesClient } from '../../integrations/email/ses-client.js'
import { metricsService } from '../../observability/metrics.service.js'
import type { TenantContext } from '../../services/base.service.js'

export interface PendingResponse {
  id: string
  inquiryId: string
  subject: string
  body: string
  recipientEmail: string
  recipientName?: string
  responseType: 'template' | 'ai_generated'
  createdAt: Date
  inquiry: {
    source: string
    message: string
    classification?: {
      intent: string
      urgency: string
      sentiment: string
    }
  }
}

export interface ApprovalAction {
  approved: boolean
  editedSubject?: string
  editedBody?: string
  rejectionReason?: string
}

export interface ApprovalResult {
  success: boolean
  sent: boolean
  error?: string
}

/**
 * Response approval queue manager
 */
export class ApprovalQueue {
  /**
   * Get pending responses for approval
   */
  async getPendingResponses(
    ctx: TenantContext,
    options: {
      limit?: number
      offset?: number
      urgencyFilter?: string
    } = {}
  ): Promise<{ responses: PendingResponse[]; total: number }> {
    const { limit = 20, offset = 0, urgencyFilter } = options

    const where = {
      tenantId: ctx.tenantId,
      ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
      autoResponded: true,
      status: 'classified', // Pending approval
      ...(urgencyFilter ? { urgency: urgencyFilter } : {}),
    }

    const [inquiries, total] = await Promise.all([
      prisma.marketingHubInquiry.findMany({
        where,
        orderBy: { createdAt: 'asc' },
        take: limit,
        skip: offset,
      }),
      prisma.marketingHubInquiry.count({ where }),
    ])

    return {
      responses: inquiries
        .filter((inq) => {
          const rawData = inq.rawData as { autoResponse?: { requiresApproval?: boolean } } | null
          return rawData?.autoResponse?.requiresApproval === true
        })
        .map((inq) => {
          const rawData = inq.rawData as {
            autoResponse?: {
              subject: string
              body: string
              responseType: 'template' | 'ai_generated'
              createdAt: string
            }
          } | null
          const autoResponse = rawData?.autoResponse

          return {
            id: inq.autoResponseId!,
            inquiryId: inq.id,
            subject: autoResponse?.subject || '',
            body: autoResponse?.body || '',
            recipientEmail: inq.contactEmail || '',
            recipientName: inq.contactName || undefined,
            responseType: (autoResponse?.responseType || 'ai_generated') as 'template' | 'ai_generated',
            createdAt: autoResponse?.createdAt ? new Date(autoResponse.createdAt) : inq.createdAt,
            inquiry: {
              source: inq.source,
              message: inq.message,
              classification: {
                intent: inq.intent || 'general',
                urgency: inq.urgency || 'medium',
                sentiment: inq.sentiment || 'neutral',
              },
            },
          }
        }),
      total,
    }
  }

  /**
   * Approve or reject a response
   */
  async processApproval(responseId: string, action: ApprovalAction, ctx: TenantContext): Promise<ApprovalResult> {
    try {
      // Get the inquiry by autoResponseId
      const inquiry = await prisma.marketingHubInquiry.findFirst({
        where: { autoResponseId: responseId },
      })

      if (!inquiry) {
        return { success: false, sent: false, error: 'Response not found' }
      }

      if (inquiry.status !== 'classified') {
        return { success: false, sent: false, error: 'Response already processed' }
      }

      const rawData = inquiry.rawData as {
        autoResponse?: {
          subject: string
          body: string
          responseType: string
          requiresApproval: boolean
          status: string
        }
      } | null
      const autoResponse = rawData?.autoResponse

      if (!autoResponse) {
        return { success: false, sent: false, error: 'Auto-response data not found' }
      }

      if (!action.approved) {
        // Rejection
        await prisma.marketingHubInquiry.update({
          where: { id: inquiry.id },
          data: {
            status: 'assigned', // Return to assigned state for manual handling
            rawData: {
              ...((inquiry.rawData as object) || {}),
              autoResponse: {
                ...autoResponse,
                status: 'rejected',
                rejectedAt: new Date().toISOString(),
                rejectedBy: ctx.userId,
                rejectionReason: action.rejectionReason,
              },
            },
          },
        })

        logger.info(
          {
            tenantId: ctx.tenantId,
            responseId,
            inquiryId: inquiry.id,
            reason: action.rejectionReason,
          },
          'Response rejected'
        )

        return { success: true, sent: false }
      }

      // Approval
      const finalSubject = action.editedSubject || autoResponse.subject
      const finalBody = action.editedBody || autoResponse.body
      const recipientEmail = inquiry.contactEmail

      if (!recipientEmail) {
        return { success: false, sent: false, error: 'No recipient email' }
      }

      // Send the email
      const emailResult = await sesClient.sendCampaignEmail({
        ctx,
        campaignId: 'auto-response-approval',
        toEmail: recipientEmail,
        subject: finalSubject,
        htmlBody: finalBody,
        textBody: finalBody.replace(/<[^>]*>/g, ''), // Simple HTML to text conversion
        fromEmail: 'noreply@example.com',
        fromName: 'Customer Service',
      })

      if (!emailResult.success) {
        return {
          success: false,
          sent: false,
          error: emailResult.error?.message || 'Failed to send email',
        }
      }

      // Update inquiry status
      await prisma.marketingHubInquiry.update({
        where: { id: inquiry.id },
        data: {
          status: 'responded',
          rawData: {
            ...((inquiry.rawData as object) || {}),
            autoResponse: {
              ...autoResponse,
              subject: finalSubject,
              body: finalBody,
              status: 'sent',
              sentAt: new Date().toISOString(),
              approvedAt: new Date().toISOString(),
              approvedBy: ctx.userId,
              wasEdited: !!(action.editedSubject || action.editedBody),
            },
          },
        },
      })

      logger.info(
        {
          tenantId: ctx.tenantId,
          responseId,
          inquiryId: inquiry.id,
          recipientEmail,
        },
        'Response approved and sent'
      )

      return { success: true, sent: true }
    } catch (error) {
      logger.error(
        {
          err: error,
          tenantId: ctx.tenantId,
          responseId,
        },
        'Failed to process approval'
      )

      return {
        success: false,
        sent: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }
    }
  }

  /**
   * Bulk approve responses
   */
  async bulkApprove(
    responseIds: string[],
    ctx: TenantContext
  ): Promise<{ approved: number; failed: number; errors: string[] }> {
    let approved = 0
    let failed = 0
    const errors: string[] = []

    for (const id of responseIds) {
      const result = await this.processApproval(id, { approved: true }, ctx)
      if (result.success && result.sent) {
        approved++
      } else {
        failed++
        if (result.error) {
          errors.push(`${id}: ${result.error}`)
        }
      }
    }

    return { approved, failed, errors }
  }

  /**
   * Get approval queue statistics
   */
  async getQueueStats(ctx: TenantContext): Promise<{
    pending: number
    approved24h: number
    rejected24h: number
    averageWaitMinutes: number
  }> {
    const now = new Date()
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000)

    // Get all inquiries with auto-responses
    const [allPending, all24h] = await Promise.all([
      prisma.marketingHubInquiry.findMany({
        where: {
          tenantId: ctx.tenantId,
          ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
          autoResponded: true,
          status: 'classified',
        },
        select: { rawData: true },
      }),
      prisma.marketingHubInquiry.findMany({
        where: {
          tenantId: ctx.tenantId,
          ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
          autoResponded: true,
          updatedAt: { gte: yesterday },
        },
        select: { rawData: true, createdAt: true, updatedAt: true },
      }),
    ])

    // Count pending (requiring approval)
    const pending = allPending.filter((inq) => {
      const rawData = inq.rawData as { autoResponse?: { requiresApproval?: boolean } } | null
      return rawData?.autoResponse?.requiresApproval === true
    }).length

    // Count approved and rejected in last 24h
    let approved24h = 0
    let rejected24h = 0
    const waitTimes: number[] = []

    for (const inq of all24h) {
      const rawData = inq.rawData as {
        autoResponse?: {
          status?: string
          sentAt?: string
          createdAt?: string
        }
      } | null
      const autoResponse = rawData?.autoResponse

      if (autoResponse?.status === 'sent') {
        approved24h++
        // Calculate wait time
        if (autoResponse.sentAt && autoResponse.createdAt) {
          const sentTime = new Date(autoResponse.sentAt).getTime()
          const createdTime = new Date(autoResponse.createdAt).getTime()
          waitTimes.push((sentTime - createdTime) / 1000 / 60) // minutes
        }
      } else if (autoResponse?.status === 'rejected') {
        rejected24h++
      }
    }

    const averageWaitMinutes =
      waitTimes.length > 0 ? waitTimes.reduce((sum, time) => sum + time, 0) / waitTimes.length : 0

    return {
      pending,
      approved24h,
      rejected24h,
      averageWaitMinutes,
    }
  }
}

// Export singleton
export const approvalQueue = new ApprovalQueue()
