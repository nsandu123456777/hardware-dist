/**
 * Campaign Metrics Processor
 * Updates campaign metrics in real-time from webhook events
 */

import type { Job } from 'bullmq'
import { prisma } from '../../../../../config/index.js'
import { logger } from '../../../../../utils/logger.js'

interface CampaignMetricsJob {
  tenantId: string
  campaignId: string
  event: 'sent' | 'delivered' | 'opened' | 'clicked' | 'bounced' | 'complained'
  recipientId: string
  metadata?: Record<string, unknown>
}

/**
 * Process campaign metrics update
 */
export async function processCampaignMetrics(job: Job<CampaignMetricsJob>) {
  const { tenantId, campaignId, event, recipientId, metadata } = job.data

  logger.debug(
    {
      jobId: job.id,
      tenantId,
      campaignId,
      event,
      recipientId,
    },
    'Processing campaign metrics job'
  )

  try {
    // Verify campaign exists
    const campaign = await prisma.marketingHubCampaign.findFirst({
      where: {
        id: campaignId,
        tenantId,
      },
    })

    if (!campaign) {
      logger.warn({ campaignId }, 'Campaign not found for metrics update')
      return { success: false, reason: 'Campaign not found' }
    }

    // Update campaign aggregate metrics
    const updateData: any = {}

    switch (event) {
      case 'sent':
        updateData.totalSent = { increment: 1 }
        break

      case 'delivered':
        updateData.totalDelivered = { increment: 1 }
        break

      case 'opened':
        updateData.totalOpened = { increment: 1 }
        break

      case 'clicked':
        updateData.totalClicked = { increment: 1 }
        break

      case 'bounced':
        updateData.totalBounced = { increment: 1 }
        break

      case 'complained':
        updateData.totalUnsubscribed = { increment: 1 }
        break

      default:
        logger.warn({ event }, 'Unknown metrics event')
        return { success: false, reason: 'Unknown event' }
    }

    // Update campaign
    await prisma.marketingHubCampaign.update({
      where: { id: campaignId },
      data: {
        ...updateData,
        updatedAt: new Date(),
      },
    })

    // Check if campaign is complete
    const updatedCampaign = await prisma.marketingHubCampaign.findUnique({
      where: { id: campaignId },
    })

    if (updatedCampaign && updatedCampaign.status === 'running') {
      const totalProcessed = updatedCampaign.totalSent + updatedCampaign.totalBounced
      if (totalProcessed >= updatedCampaign.totalRecipients) {
        // All recipients processed - mark campaign as complete
        await prisma.marketingHubCampaign.update({
          where: { id: campaignId },
          data: {
            status: 'completed',
            completedAt: new Date(),
          },
        })

        logger.info({ campaignId }, 'Campaign completed')
      }
    }

    logger.debug(
      {
        jobId: job.id,
        campaignId,
        event,
      },
      'Campaign metrics job completed'
    )

    return { success: true }
  } catch (error) {
    logger.error(
      {
        jobId: job.id,
        error,
        campaignId,
      },
      'Campaign metrics job failed'
    )

    throw error
  }
}
