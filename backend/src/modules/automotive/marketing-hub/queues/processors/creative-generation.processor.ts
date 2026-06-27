/**
 * Creative Generation Queue Processor
 * Processes background creative generation jobs
 */

import type { Job } from 'bullmq'
import { BaseProcessor } from './base.processor.js'
import { creativeService } from '../../creatives/creative.service.js'
import { prisma } from '../../../../../config/database.js'
import { logger } from '../../../../../utils/logger.js'
import { QUEUE_NAMES, JOB_TYPES } from '../queue.config.js'
import type { TenantJobData, JobResult } from '../queue.types.js'
import type { TenantContext } from '../../services/base.service.js'

export interface CreativeGenerationJobData extends TenantJobData {
  promotionalOfferId: string
  name: string
  channel: 'email' | 'sms' | 'whatsapp' | 'social_facebook' | 'social_instagram'
  brandIdentityId?: string
  targetAudience?: string
  tone?: 'professional' | 'friendly' | 'urgent' | 'luxury' | 'casual'
  variantCount?: number
}

/**
 * Processor for creative generation jobs
 *
 * Queue: normal-priority
 * Job Type: generate_creative
 *
 * Flow:
 * 1. Update creative status to 'generating'
 * 2. Generate content using AI
 * 3. Generate variants if requested
 * 4. Update status to 'pending_review'
 * 5. Check brand compliance automatically
 */
export class CreativeGenerationProcessor extends BaseProcessor<CreativeGenerationJobData> {
  constructor() {
    super(QUEUE_NAMES.NORMAL_PRIORITY, JOB_TYPES.GENERATE_CREATIVE, 5)
  }

  /**
   * Process creative generation job
   */
  async process(data: CreativeGenerationJobData, job: Job<CreativeGenerationJobData>): Promise<JobResult> {
    const ctx: TenantContext = {
      tenantId: data.tenantId,
      branchId: data.branchId,
      userId: data.userId,
    }

    logger.info(
      {
        jobId: job.id,
        tenantId: data.tenantId,
        promotionalOfferId: data.promotionalOfferId,
        channel: data.channel,
      },
      'Processing creative generation job'
    )

    // Update job progress
    await job.updateProgress(10)

    // Validate promotion exists
    const promotion = await prisma.marketingHubPromotionalOffer.findFirst({
      where: {
        id: data.promotionalOfferId,
        tenantId: data.tenantId,
        deletedAt: null,
      },
    })

    if (!promotion) {
      return {
        success: false,
        error: {
          code: 'PROMOTION_NOT_FOUND',
          message: `Promotion ${data.promotionalOfferId} not found`,
        },
      }
    }

    await job.updateProgress(20)

    // Create draft creative record
    const creative = await prisma.marketingHubCreative.create({
      data: {
        tenantId: data.tenantId,
        branchId: data.branchId ?? null,
        promotionalOfferId: data.promotionalOfferId,
        name: data.name,
        channel: data.channel,
        format: 'html', // Default format
        content: {}, // Will be filled by generation
        status: 'generating',
        createdBy: data.userId || 'system',
      },
    })

    logger.info(
      {
        jobId: job.id,
        creativeId: creative.id,
      },
      'Created draft creative record'
    )

    await job.updateProgress(40)

    try {
      // Generate creative using service
      const creatives = await creativeService.generate(ctx, {
        name: data.name,
        branchId: data.branchId,
        promotionalOfferId: data.promotionalOfferId,
        channel: data.channel,
        brandIdentityId: data.brandIdentityId,
        targetAudience: data.targetAudience,
        tone: data.tone,
        variantCount: data.variantCount || 1,
      })

      await job.updateProgress(80)

      logger.info(
        {
          jobId: job.id,
          creativeCount: creatives.length,
        },
        'Generated creatives successfully'
      )

      // Run compliance check on main creative
      if (creatives.length > 0) {
        await creativeService.checkCompliance(ctx, creatives[0].id, {})
      }

      await job.updateProgress(100)

      logger.info(
        {
          jobId: job.id,
          creativeIds: creatives.map((c) => c.id),
        },
        'Creative generation job completed'
      )

      return {
        success: true,
        data: {
          creativeIds: creatives.map((c) => c.id),
          count: creatives.length,
        },
      }
    } catch (error) {
      // Update creative status to draft on failure
      await prisma.marketingHubCreative.update({
        where: { id: creative.id },
        data: { status: 'draft' },
      })

      throw error
    }
  }

  /**
   * Handle job failure
   */
  async onFailed(job: Job<CreativeGenerationJobData>, error: Error): Promise<void> {
    logger.error(
      {
        jobId: job.id,
        tenantId: job.data.tenantId,
        promotionalOfferId: job.data.promotionalOfferId,
        error: error.message,
        stack: error.stack,
      },
      'Creative generation job failed'
    )

    // Could send notification to user about failure
    // await notificationService.send(...);
  }
}

// Export singleton instance
export const creativeGenerationProcessor = new CreativeGenerationProcessor()
