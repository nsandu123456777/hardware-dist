/**
 * Campaign Scheduler
 * Manages campaign scheduling and timing
 */

import type { TenantContext } from '../../services/base.service.js';
import { BaseService } from '../../services/base.service.js'
import { marketingHubQueueService } from '../../queues/queue.service.js'
import { auditService } from '../../services/audit.service.js'
import { BadRequestError } from '../../../../../utils/errors.js'

export interface ScheduleOptions {
  scheduledAt: Date
  timezone?: string
}

/**
 * Campaign Scheduler Service
 * Handles campaign scheduling logic
 */
export class CampaignScheduler extends BaseService {
  constructor() {
    super('CampaignScheduler')
  }

  /**
   * Schedule a campaign for future delivery
   */
  async scheduleCampaign(ctx: TenantContext, campaignId: string, options: ScheduleOptions): Promise<void> {
    this.logStart('scheduleCampaign', ctx, { campaignId, scheduledAt: options.scheduledAt })

    // Validate schedule time is in the future
    const now = new Date()
    if (options.scheduledAt <= now) {
      throw new BadRequestError('Scheduled time must be in the future')
    }

    // Update campaign status and scheduled time
    await this.prisma.marketingHubCampaign.update({
      where: {
        id: campaignId,
        tenantId: ctx.tenantId,
      },
      data: {
        status: 'scheduled',
        scheduledAt: options.scheduledAt,
        updatedAt: new Date(),
      },
    })

    // Calculate delay in milliseconds
    const delay = options.scheduledAt.getTime() - now.getTime()

    // Add job to queue with delay
    await marketingHubQueueService.addNormalPriorityJob(
      'campaign-scheduler',
      {
        tenantId: ctx.tenantId,
        branchId: ctx.branchId,
        campaignId,
        action: 'launch',
      },
      {
        delay,
        jobId: `campaign-scheduler:${campaignId}`,
        removeOnComplete: true,
        removeOnFail: false,
      }
    )

    // Audit log
    await auditService.log(ctx, {
      entityType: 'campaign',
      entityId: campaignId,
      action: 'schedule',
      metadata: {
        scheduledAt: options.scheduledAt.toISOString(),
        timezone: options.timezone,
      },
    })

    this.logSuccess('scheduleCampaign', ctx, { campaignId })
  }

  /**
   * Unschedule a campaign (cancel scheduled delivery)
   */
  async unscheduleCampaign(ctx: TenantContext, campaignId: string): Promise<void> {
    this.logStart('unscheduleCampaign', ctx, { campaignId })

    // Update campaign status back to draft
    await this.prisma.marketingHubCampaign.update({
      where: {
        id: campaignId,
        tenantId: ctx.tenantId,
      },
      data: {
        status: 'draft',
        scheduledAt: null,
        updatedAt: new Date(),
      },
    })

    // Remove scheduled job from queue (if exists)
    try {
      const job = await marketingHubQueueService.getJob('marketing-hub-normal', `campaign-scheduler:${campaignId}`)
      if (job) {
        await job.remove()
      }
    } catch (error) {
      this.logger.warn({ campaignId, error }, 'Failed to remove scheduled job')
    }

    // Audit log
    await auditService.log(ctx, {
      entityType: 'campaign',
      entityId: campaignId,
      action: 'unschedule',
    })

    this.logSuccess('unscheduleCampaign', ctx, { campaignId })
  }

  /**
   * Reschedule a campaign to a new time
   */
  async rescheduleCampaign(ctx: TenantContext, campaignId: string, newScheduledAt: Date): Promise<void> {
    this.logStart('rescheduleCampaign', ctx, { campaignId, newScheduledAt })

    // First unschedule
    await this.unscheduleCampaign(ctx, campaignId)

    // Then schedule with new time
    await this.scheduleCampaign(ctx, campaignId, { scheduledAt: newScheduledAt })

    this.logSuccess('rescheduleCampaign', ctx, { campaignId })
  }

  /**
   * Check if a campaign can be scheduled
   */
  async canSchedule(ctx: TenantContext, campaignId: string): Promise<{ canSchedule: boolean; reasons: string[] }> {
    const campaign = await this.prisma.marketingHubCampaign.findFirst({
      where: {
        id: campaignId,
        tenantId: ctx.tenantId,
      },
      include: {
        creative: true,
        promotionalOffer: true,
      },
    })

    if (!campaign) {
      return { canSchedule: false, reasons: ['Campaign not found'] }
    }

    const reasons: string[] = []

    // Check status
    if (campaign.status !== 'draft') {
      reasons.push('Campaign must be in draft status')
    }

    // Check creative exists
    if (!campaign.creativeId) {
      reasons.push('Campaign must have a creative assigned')
    }

    // Check creative is approved
    if (campaign.creative && campaign.creative.status !== 'approved') {
      reasons.push('Creative must be approved before scheduling')
    }

    // Check promotional offer is active
    if (campaign.promotionalOffer) {
      const now = new Date()
      if (campaign.promotionalOffer.status !== 'active') {
        reasons.push('Promotional offer must be active')
      }
      if (campaign.promotionalOffer.validFrom > now || campaign.promotionalOffer.validUntil < now) {
        reasons.push('Promotional offer is not currently valid')
      }
    }

    // Check recipients exist
    if (campaign.totalRecipients === 0) {
      reasons.push('Campaign must have at least one recipient')
    }

    return {
      canSchedule: reasons.length === 0,
      reasons,
    }
  }

  /**
   * Get upcoming scheduled campaigns
   */
  async getUpcomingCampaigns(
    ctx: TenantContext,
    limit: number = 10
  ): Promise<
    Array<{
      id: string
      name: string
      scheduledAt: Date
      totalRecipients: number
    }>
  > {
    const campaigns = await this.prisma.marketingHubCampaign.findMany({
      where: {
        tenantId: ctx.tenantId,
        ...this.branchAccessFilter(ctx),
        status: 'scheduled',
        scheduledAt: {
          gte: new Date(),
        },
        deletedAt: null,
      },
      select: {
        id: true,
        name: true,
        scheduledAt: true,
        totalRecipients: true,
      },
      orderBy: {
        scheduledAt: 'asc',
      },
      take: limit,
    })

    return campaigns.map((c) => ({
      ...c,
      scheduledAt: c.scheduledAt!,
    }))
  }

  /**
   * Get overdue campaigns (scheduled but not launched)
   */
  async getOverdueCampaigns(ctx: TenantContext): Promise<
    Array<{
      id: string
      name: string
      scheduledAt: Date
      totalRecipients: number
    }>
  > {
    const campaigns = await this.prisma.marketingHubCampaign.findMany({
      where: {
        tenantId: ctx.tenantId,
        ...this.branchAccessFilter(ctx),
        status: 'scheduled',
        scheduledAt: {
          lt: new Date(),
        },
        deletedAt: null,
      },
      select: {
        id: true,
        name: true,
        scheduledAt: true,
        totalRecipients: true,
      },
      orderBy: {
        scheduledAt: 'asc',
      },
    })

    return campaigns.map((c) => ({
      ...c,
      scheduledAt: c.scheduledAt!,
    }))
  }
}

// Export singleton instance
export const campaignScheduler = new CampaignScheduler()
