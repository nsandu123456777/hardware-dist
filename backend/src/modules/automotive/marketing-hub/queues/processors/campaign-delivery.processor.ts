/**
 * Campaign Delivery Processor
 * Processes campaign batch delivery jobs
 */

import type { Job } from 'bullmq'
import { logger } from '../../../../../utils/logger.js'
import { batchProcessor } from '../../campaigns/delivery/batch-processor.js'

interface CampaignDeliveryJob {
  tenantId: string
  branchId?: string
  campaignId: string
  batchNumber: number
  recipientIds: string[]
}

/**
 * Process campaign delivery batch
 */
export async function processCampaignDelivery(job: Job<CampaignDeliveryJob>) {
  const { tenantId, branchId, campaignId, batchNumber, recipientIds } = job.data

  logger.info(
    {
      jobId: job.id,
      tenantId,
      campaignId,
      batchNumber,
      recipientCount: recipientIds.length,
    },
    'Processing campaign delivery job'
  )

  try {
    // Create tenant context
    const ctx = {
      tenantId,
      branchId: branchId ?? undefined,
    }

    // Process batch
    const result = await batchProcessor.processBatch(ctx, {
      campaignId,
      batchNumber,
      recipientIds,
    })

    logger.info(
      {
        jobId: job.id,
        campaignId,
        batchNumber,
        success: result.success,
        failed: result.failed,
      },
      'Campaign delivery job completed'
    )

    return {
      success: result.success,
      failed: result.failed,
      errors: result.errors,
    }
  } catch (error) {
    logger.error(
      {
        jobId: job.id,
        error,
        campaignId,
        batchNumber,
      },
      'Campaign delivery job failed'
    )

    throw error
  }
}
