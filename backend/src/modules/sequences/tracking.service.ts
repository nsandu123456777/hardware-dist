/**
 * Sequence Email Tracking Service
 *
 * Handles email tracking for sequences including:
 * - Open tracking via pixel
 * - Click tracking via link wrapping
 * - Reply detection via email headers
 * - Bounce/failure handling
 */

import { prisma } from '../../config/index.js'
import type { SequenceEmailStatus } from '../../generated/prisma/client.js'
import { env } from '../../config/env.js'
import { logger } from '../../utils/logger.js'

const TRACKING_BASE_URL = env.BACKEND_URL || 'http://localhost:4000'

export class SequenceTrackingService {
  /**
   * Create a tracking record for a sequence email
   */
  async createEmailRecord(data: {
    tenantId: string
    sequenceId: string
    stepId: string
    enrollmentId: string
    contactId: string
    subject: string
    toEmail: string
    fromEmail: string
    scheduledAt?: Date
  }) {
    return prisma.sequenceEmail.create({
      data: {
        ...data,
        status: data.scheduledAt ? 'scheduled' : 'pending',
      },
    })
  }

  /**
   * Mark email as sent and store provider message ID
   */
  async markSent(emailId: string, messageId?: string, threadId?: string) {
    return prisma.sequenceEmail.update({
      where: { id: emailId },
      data: {
        status: 'sent',
        sentAt: new Date(),
        messageId: messageId || null,
        threadId: threadId || null,
      },
    })
  }

  /**
   * Mark email as delivered
   */
  async markDelivered(emailId: string) {
    return prisma.sequenceEmail.update({
      where: { id: emailId },
      data: {
        status: 'delivered',
        deliveredAt: new Date(),
      },
    })
  }

  /**
   * Record an email open
   */
  async recordOpen(emailId: string) {
    const email = await prisma.sequenceEmail.findUnique({
      where: { id: emailId },
    })

    if (!email) {
      logger.warn({ emailId }, 'Sequence email not found for open tracking')
      return null
    }

    // Update status only if not already clicked/replied (higher engagement)
    const higherEngagement = ['clicked', 'replied']
    const newStatus = higherEngagement.includes(email.status) ? email.status : 'opened'

    const updated = await prisma.sequenceEmail.update({
      where: { id: emailId },
      data: {
        openedAt: email.openedAt || new Date(), // Keep first open time
        openCount: { increment: 1 },
        status: newStatus as SequenceEmailStatus,
      },
    })

    logger.info({ emailId, openCount: updated.openCount }, 'Email open recorded')

    return updated
  }

  /**
   * Record a link click
   */
  async recordClick(emailId: string, url?: string) {
    const email = await prisma.sequenceEmail.findUnique({
      where: { id: emailId },
    })

    if (!email) {
      logger.warn({ emailId }, 'Sequence email not found for click tracking')
      return null
    }

    // Update status only if not already replied (higher engagement)
    const newStatus = email.status === 'replied' ? 'replied' : 'clicked'

    const updated = await prisma.sequenceEmail.update({
      where: { id: emailId },
      data: {
        clickedAt: email.clickedAt || new Date(), // Keep first click time
        clickCount: { increment: 1 },
        // Also mark as opened if not already
        openedAt: email.openedAt || new Date(),
        status: newStatus as SequenceEmailStatus,
      },
    })

    logger.info({ emailId, clickCount: updated.clickCount, url }, 'Email click recorded')

    return updated
  }

  /**
   * Record a reply (called from inbox sync)
   */
  async recordReply(emailId: string) {
    const email = await prisma.sequenceEmail.update({
      where: { id: emailId },
      data: {
        repliedAt: new Date(),
        status: 'replied',
      },
      include: {
        enrollment: true,
      },
    })

    // Pause the enrollment when replied
    if (email.enrollment && email.enrollment.status === 'active') {
      await prisma.sequenceEnrollment.update({
        where: { id: email.enrollmentId },
        data: {
          status: 'replied',
          pausedAt: new Date(),
          pauseReason: 'Contact replied to sequence email',
        },
      })

      logger.info({ emailId, enrollmentId: email.enrollmentId }, 'Enrollment paused due to reply')
    }

    logger.info({ emailId }, 'Email reply recorded')

    return email
  }

  /**
   * Mark email as bounced
   */
  async markBounced(emailId: string, errorMessage?: string) {
    return prisma.sequenceEmail.update({
      where: { id: emailId },
      data: {
        status: 'bounced',
        bouncedAt: new Date(),
        errorMessage,
      },
    })
  }

  /**
   * Mark email as failed
   */
  async markFailed(emailId: string, errorMessage: string) {
    return prisma.sequenceEmail.update({
      where: { id: emailId },
      data: {
        status: 'failed',
        failedAt: new Date(),
        errorMessage,
      },
    })
  }

  /**
   * Mark email as cancelled
   */
  async markCancelled(emailId: string) {
    return prisma.sequenceEmail.update({
      where: { id: emailId },
      data: {
        status: 'cancelled',
      },
    })
  }

  /**
   * Find email by provider message ID (for webhook handling)
   */
  async findByMessageId(messageId: string) {
    return prisma.sequenceEmail.findFirst({
      where: { messageId },
    })
  }

  /**
   * Find emails by thread ID (for reply detection)
   */
  async findByThreadId(threadId: string) {
    return prisma.sequenceEmail.findMany({
      where: { threadId },
      orderBy: { sentAt: 'desc' },
    })
  }

  /**
   * Check if an incoming email is a reply to a sequence email
   * Uses In-Reply-To header or References header
   */
  async checkForReply(data: {
    inReplyTo?: string
    references?: string[]
    threadId?: string
    fromEmail: string
    toEmail: string
  }): Promise<{ isReply: boolean; sequenceEmail?: Awaited<ReturnType<typeof prisma.sequenceEmail.findFirst>> }> {
    // Method 1: Check In-Reply-To header against our messageIds
    if (data.inReplyTo) {
      const email = await this.findByMessageId(data.inReplyTo)
      if (email && email.toEmail.toLowerCase() === data.fromEmail.toLowerCase()) {
        return { isReply: true, sequenceEmail: email }
      }
    }

    // Method 2: Check References header
    if (data.references && data.references.length > 0) {
      for (const ref of data.references) {
        const email = await this.findByMessageId(ref)
        if (email && email.toEmail.toLowerCase() === data.fromEmail.toLowerCase()) {
          return { isReply: true, sequenceEmail: email }
        }
      }
    }

    // Method 3: Check thread ID (Gmail/Outlook)
    if (data.threadId) {
      const emails = await this.findByThreadId(data.threadId)
      const matchingEmail = emails.find((e) => e.toEmail.toLowerCase() === data.fromEmail.toLowerCase())
      if (matchingEmail) {
        return { isReply: true, sequenceEmail: matchingEmail }
      }
    }

    return { isReply: false }
  }

  /**
   * Generate tracking pixel HTML
   */
  generateTrackingPixel(emailId: string): string {
    const trackingUrl = `${TRACKING_BASE_URL}/sequences/track/open/${emailId}`
    return `<img src="${trackingUrl}" width="1" height="1" style="display:none;width:1px;height:1px;" alt="" />`
  }

  /**
   * Wrap links with click tracking
   */
  wrapLinksWithTracking(html: string, emailId: string): string {
    // Match href="..." but not mailto:, tel:, or # anchors
    const linkRegex = /href="(https?:\/\/[^"]+)"/gi

    return html.replace(linkRegex, (_match, url) => {
      // Skip tracking links (avoid double-wrapping)
      if (url.includes('/sequences/track/')) {
        return `href="${url}"`
      }
      const trackingUrl = `${TRACKING_BASE_URL}/sequences/track/click/${emailId}?url=${encodeURIComponent(url)}`
      return `href="${trackingUrl}"`
    })
  }

  /**
   * Prepare email HTML with tracking
   */
  prepareEmailWithTracking(html: string, emailId: string): string {
    // Wrap links first
    let trackedHtml = this.wrapLinksWithTracking(html, emailId)

    // Add tracking pixel before closing body tag, or at the end
    const trackingPixel = this.generateTrackingPixel(emailId)

    if (trackedHtml.includes('</body>')) {
      trackedHtml = trackedHtml.replace('</body>', `${trackingPixel}</body>`)
    } else {
      trackedHtml += trackingPixel
    }

    return trackedHtml
  }

  /**
   * Get emails for an enrollment
   */
  async getEnrollmentEmails(enrollmentId: string) {
    return prisma.sequenceEmail.findMany({
      where: { enrollmentId },
      orderBy: { createdAt: 'asc' },
      include: {
        step: {
          select: {
            id: true,
            order: true,
            subject: true,
          },
        },
      },
    })
  }

  /**
   * Get aggregated stats for a sequence
   */
  async getSequenceEmailStats(sequenceId: string) {
    const [
      totalSent,
      totalDelivered,
      totalOpened,
      totalClicked,
      totalReplied,
      totalBounced,
      totalFailed,
      statusCounts,
    ] = await Promise.all([
      prisma.sequenceEmail.count({
        where: { sequenceId, sentAt: { not: null } },
      }),
      prisma.sequenceEmail.count({
        where: { sequenceId, deliveredAt: { not: null } },
      }),
      prisma.sequenceEmail.count({
        where: { sequenceId, openedAt: { not: null } },
      }),
      prisma.sequenceEmail.count({
        where: { sequenceId, clickedAt: { not: null } },
      }),
      prisma.sequenceEmail.count({
        where: { sequenceId, repliedAt: { not: null } },
      }),
      prisma.sequenceEmail.count({
        where: { sequenceId, status: 'bounced' },
      }),
      prisma.sequenceEmail.count({
        where: { sequenceId, status: 'failed' },
      }),
      prisma.sequenceEmail.groupBy({
        by: ['status'],
        where: { sequenceId },
        _count: { status: true },
      }),
    ])

    const calculateRate = (count: number) => (totalSent > 0 ? Math.round((count / totalSent) * 100) : 0)

    return {
      sent: totalSent,
      delivered: totalDelivered,
      opened: totalOpened,
      clicked: totalClicked,
      replied: totalReplied,
      bounced: totalBounced,
      failed: totalFailed,
      openRate: calculateRate(totalOpened),
      clickRate: calculateRate(totalClicked),
      replyRate: calculateRate(totalReplied),
      bounceRate: calculateRate(totalBounced),
      statusBreakdown: statusCounts.reduce(
        (acc, { status, _count }) => {
          acc[status] = _count.status
          return acc
        },
        {} as Record<string, number>
      ),
    }
  }
}

export const sequenceTrackingService = new SequenceTrackingService()
