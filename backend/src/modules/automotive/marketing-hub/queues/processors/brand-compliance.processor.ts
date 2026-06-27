/**
 * Brand Compliance Queue Processor
 * Processes background brand compliance checks
 */

import type { Job } from 'bullmq'
import { BaseProcessor } from './base.processor.js'
import { creativeService } from '../../creatives/creative.service.js'
import { checkBrandCompliance, DEFAULT_GUIDELINES } from '../../creatives/compliance/brand-checker.js'
import { prisma } from '../../../../../config/database.js'
import { logger } from '../../../../../utils/logger.js'
import { QUEUE_NAMES, JOB_TYPES } from '../queue.config.js'
import type { TenantJobData, JobResult } from '../queue.types.js'
import type { TenantContext } from '../../services/base.service.js'
import type { CreativeContent, CreativeChannel } from '../../creatives/creative.schema.js'

export interface BrandComplianceJobData extends TenantJobData {
  creativeId: string
}

/**
 * Processor for brand compliance check jobs
 *
 * Queue: normal-priority
 * Job Type: check_brand_compliance
 *
 * Flow:
 * 1. Fetch creative content
 * 2. Run brand compliance checks
 * 3. Store compliance result
 * 4. Update creative status if needed
 * 5. Notify user of results
 */
export class BrandComplianceProcessor extends BaseProcessor<BrandComplianceJobData> {
  constructor() {
    super(QUEUE_NAMES.NORMAL_PRIORITY, JOB_TYPES.CHECK_BRAND_COMPLIANCE, 5)
  }

  /**
   * Process brand compliance check job
   */
  async process(data: BrandComplianceJobData, job: Job<BrandComplianceJobData>): Promise<JobResult> {
    const ctx: TenantContext = {
      tenantId: data.tenantId,
      branchId: data.branchId,
      userId: data.userId,
    }

    logger.info(
      {
        jobId: job.id,
        tenantId: data.tenantId,
        creativeId: data.creativeId,
      },
      'Processing brand compliance check job'
    )

    // Update job progress
    await job.updateProgress(10)

    // Fetch creative
    const creative = await prisma.marketingHubCreative.findFirst({
      where: {
        id: data.creativeId,
        tenantId: data.tenantId,
        deletedAt: null,
      },
    })

    if (!creative) {
      return {
        success: false,
        error: {
          code: 'CREATIVE_NOT_FOUND',
          message: `Creative ${data.creativeId} not found`,
        },
      }
    }

    await job.updateProgress(30)

    // Get brand guidelines (could be customized per tenant/branch)
    const guidelines = DEFAULT_GUIDELINES

    // TODO: Load custom guidelines if available
    // const customGuidelines = await loadCustomGuidelines(ctx);

    logger.debug(
      {
        jobId: job.id,
        creativeId: creative.id,
        channel: creative.channel,
      },
      'Running compliance checks'
    )

    await job.updateProgress(50)

    // Run compliance check
    const complianceResult = await checkBrandCompliance(
      creative.content as CreativeContent,
      creative.channel as CreativeChannel,
      guidelines
    )

    await job.updateProgress(80)

    logger.info(
      {
        jobId: job.id,
        creativeId: creative.id,
        passed: complianceResult.passed,
        score: complianceResult.score,
        issueCount: complianceResult.issues.length,
      },
      'Compliance check completed'
    )

    // Update creative with compliance result
    await prisma.marketingHubCreative.update({
      where: { id: creative.id },
      data: {
        brandComplianceScore: complianceResult.score,
        brandComplianceIssues: complianceResult.issues as any,
        complianceCheckedAt: new Date(),
        updatedAt: new Date(),
      },
    })

    await job.updateProgress(90)

    // If compliance failed with errors, update status
    if (!complianceResult.passed) {
      const hasErrors = complianceResult.issues.some((issue) => issue.severity === 'error')

      if (hasErrors) {
        await prisma.marketingHubCreative.update({
          where: { id: creative.id },
          data: {
            status: 'draft',
            rejectionReason: `Compliance check failed: ${complianceResult.issues
              .filter((i) => i.severity === 'error')
              .map((i) => i.message)
              .join(', ')}`,
          },
        })

        logger.warn(
          {
            jobId: job.id,
            creativeId: creative.id,
            errors: complianceResult.issues.filter((i) => i.severity === 'error'),
          },
          'Creative failed compliance check with errors'
        )
      }
    }

    await job.updateProgress(100)

    logger.info(
      {
        jobId: job.id,
        creativeId: creative.id,
      },
      'Brand compliance check job completed'
    )

    return {
      success: true,
      data: {
        creativeId: creative.id,
        passed: complianceResult.passed,
        score: complianceResult.score,
        issueCount: complianceResult.issues.length,
      },
    }
  }

  /**
   * Handle job failure
   */
  async onFailed(job: Job<BrandComplianceJobData>, error: Error): Promise<void> {
    logger.error(
      {
        jobId: job.id,
        tenantId: job.data.tenantId,
        creativeId: job.data.creativeId,
        error: error.message,
        stack: error.stack,
      },
      'Brand compliance check job failed'
    )

    // Update creative to mark compliance check as failed
    try {
      await prisma.marketingHubCreative.update({
        where: { id: job.data.creativeId },
        data: {
          brandComplianceScore: 0,
          brandComplianceIssues: [
            {
              severity: 'error',
              category: 'system',
              message: 'Compliance check failed due to system error',
              suggestion: 'Contact support if this persists',
            },
          ] as any,
          complianceCheckedAt: new Date(),
        },
      })
    } catch (updateError) {
      logger.error(
        {
          jobId: job.id,
          creativeId: job.data.creativeId,
          error: updateError,
        },
        'Failed to update creative after compliance check failure'
      )
    }
  }
}

// Export singleton instance
export const brandComplianceProcessor = new BrandComplianceProcessor()
