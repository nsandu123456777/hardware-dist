/**
 * Campaign Scheduler Processor
 * Processes scheduled campaign launch jobs
 */

import type { Job } from 'bullmq'
import { BaseProcessor } from './base.processor.js'
import { prisma } from '../../../../../config/index.js'
import { logger } from '../../../../../utils/logger.js'
import { campaignService } from '../../campaigns/campaign.service.js'
import { QUEUE_NAMES, JOB_TYPES } from '../queue.config.js'
import type { TenantJobData, JobResult } from '../queue.types.js'

interface CampaignSchedulerJobData extends TenantJobData {
  campaignId: string
  action: 'launch' | 'pause' | 'resume' | 'cancel'
}

/**
 * Processor for scheduled campaign actions
 */
export class CampaignSchedulerProcessor extends BaseProcessor<CampaignSchedulerJobData> {
  constructor() {
    super(QUEUE_NAMES.NORMAL_PRIORITY, JOB_TYPES.CAMPAIGN_SCHEDULER, 5)
  }

  async process(data: CampaignSchedulerJobData, job: Job<CampaignSchedulerJobData>): Promise<JobResult> {
    const { tenantId, branchId, campaignId, action } = data

    logger.info(
      {
        jobId: job.id,
        tenantId,
        campaignId,
        action,
      },
      'Processing campaign scheduler job'
    )

    // Verify campaign exists and is in correct status
    const campaign = await prisma.marketingHubCampaign.findFirst({
      where: {
        id: campaignId,
        tenantId,
      },
    })

    if (!campaign) {
      logger.warn({ campaignId }, 'Campaign not found')
      return {
        success: false,
        error: {
          code: 'CAMPAIGN_NOT_FOUND',
          message: 'Campaign not found',
        },
      }
    }

    // Create tenant context
    const ctx = {
      tenantId,
      branchId: branchId ?? undefined,
      userId: data.userId || campaign.createdBy,
    }

    // Execute action
    switch (action) {
      case 'launch':
        if (campaign.status !== 'scheduled') {
          logger.warn({ campaignId, status: campaign.status }, 'Campaign not in scheduled status')
          return {
            success: false,
            error: {
              code: 'INVALID_STATUS',
              message: 'Campaign not scheduled',
            },
          }
        }

        await campaignService.launch(ctx, campaignId, { sendTestOnly: false })
        break

      case 'pause':
        await campaignService.pause(ctx, campaignId)
        break

      case 'resume':
        await campaignService.resume(ctx, campaignId)
        break

      case 'cancel':
        await campaignService.cancel(ctx, campaignId)
        break

      default:
        logger.warn({ action }, 'Unknown campaign action')
        return {
          success: false,
          error: {
            code: 'UNKNOWN_ACTION',
            message: 'Unknown action',
          },
        }
    }

    logger.info(
      {
        jobId: job.id,
        campaignId,
        action,
      },
      'Campaign scheduler job completed'
    )

    return {
      success: true,
      data: {
        campaignId,
        action,
      },
    }
  }
}

// Export processor instance
export const campaignSchedulerProcessor = new CampaignSchedulerProcessor()
