/**
 * Campaign Aggregator
 * Aggregate campaign performance metrics
 */

import { prisma } from '../../../../../config/database.js'
import type { TenantContext } from '../../services/base.service.js'
import type { DateRange, Granularity, Dimension } from '../analytics.schema.js'
import {
  generateTimeBuckets,
  fillMissingBuckets,
  calculateTimeSeriesStats,
  truncateToGranularity,
  type TimeSeriesData,
} from './time-series.js'

export interface CampaignMetrics {
  campaigns: number
  sent: number
  delivered: number
  opened: number
  clicked: number
  bounced: number
  complained: number
  unsubscribed: number
  deliveryRate: number
  openRate: number
  clickRate: number
  bounceRate: number
  unsubscribeRate: number
}

export interface CampaignPerformance extends CampaignMetrics {
  campaignId: string
  campaignName: string
  type: string
  status: string
  sentAt: Date | null
}

/**
 * Campaign metrics aggregator
 */
export class CampaignAggregator {
  /**
   * Get campaign metrics summary
   */
  async getMetrics(dateRange: DateRange, ctx: TenantContext): Promise<CampaignMetrics> {
    const campaigns = await prisma.marketingHubCampaign.findMany({
      where: {
        tenantId: ctx.tenantId,
        ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
        createdAt: {
          gte: new Date(dateRange.start),
          lte: new Date(dateRange.end),
        },
      },
      select: {
        id: true,
        status: true,
        totalSent: true,
        totalDelivered: true,
        totalOpened: true,
        totalClicked: true,
        totalBounced: true,
        totalUnsubscribed: true,
      },
    })

    // Aggregate metrics from all campaigns
    let sent = 0
    let delivered = 0
    let opened = 0
    let clicked = 0
    let bounced = 0
    const complained = 0
    let unsubscribed = 0

    for (const campaign of campaigns) {
      sent += campaign.totalSent || 0
      delivered += campaign.totalDelivered || 0
      opened += campaign.totalOpened || 0
      clicked += campaign.totalClicked || 0
      bounced += campaign.totalBounced || 0
      unsubscribed += campaign.totalUnsubscribed || 0
    }

    return {
      campaigns: campaigns.length,
      sent,
      delivered,
      opened,
      clicked,
      bounced,
      complained,
      unsubscribed,
      deliveryRate: sent > 0 ? (delivered / sent) * 100 : 0,
      openRate: delivered > 0 ? (opened / delivered) * 100 : 0,
      clickRate: opened > 0 ? (clicked / opened) * 100 : 0,
      bounceRate: sent > 0 ? (bounced / sent) * 100 : 0,
      unsubscribeRate: delivered > 0 ? (unsubscribed / delivered) * 100 : 0,
    }
  }

  /**
   * Get campaign metrics time series
   */
  async getTimeSeries(
    dateRange: DateRange,
    ctx: TenantContext,
    granularity: Granularity,
    metric: 'sent' | 'opened' | 'clicked' = 'sent'
  ): Promise<TimeSeriesData> {
    const buckets = generateTimeBuckets(dateRange, granularity)

    // Query campaigns grouped by time
    const campaigns = await prisma.marketingHubCampaign.findMany({
      where: {
        tenantId: ctx.tenantId,
        ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
        scheduledAt: {
          gte: new Date(dateRange.start),
          lte: new Date(dateRange.end),
        },
      },
      select: {
        scheduledAt: true,
        totalSent: true,
        totalOpened: true,
        totalClicked: true,
      },
    })

    // Group by time bucket
    const dataMap = new Map<string, number>()

    for (const campaign of campaigns) {
      if (!campaign.scheduledAt) continue

      const bucketKey = truncateToGranularity(campaign.scheduledAt, granularity).toISOString()
      let value = 0

      switch (metric) {
        case 'sent':
          value = campaign.totalSent || 0
          break
        case 'opened':
          value = campaign.totalOpened || 0
          break
        case 'clicked':
          value = campaign.totalClicked || 0
          break
      }

      dataMap.set(bucketKey, (dataMap.get(bucketKey) || 0) + value)
    }

    const points = fillMissingBuckets(dataMap, buckets, granularity)
    const stats = calculateTimeSeriesStats(points)

    return { points, ...stats }
  }

  /**
   * Get top performing campaigns
   */
  async getTopCampaigns(
    dateRange: DateRange,
    ctx: TenantContext,
    metric: 'openRate' | 'clickRate' | 'sent' = 'openRate',
    limit: number = 10
  ): Promise<CampaignPerformance[]> {
    const campaigns = await prisma.marketingHubCampaign.findMany({
      where: {
        tenantId: ctx.tenantId,
        ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
        status: { in: ['completed', 'running'] },
        scheduledAt: {
          gte: new Date(dateRange.start),
          lte: new Date(dateRange.end),
        },
      },
      select: {
        id: true,
        name: true,
        type: true,
        status: true,
        scheduledAt: true,
        totalSent: true,
        totalDelivered: true,
        totalOpened: true,
        totalClicked: true,
        totalBounced: true,
        totalUnsubscribed: true,
      },
    })

    // Calculate rates and sort
    const performanceData = campaigns.map((campaign) => {
      const sent = campaign.totalSent || 0
      const delivered = campaign.totalDelivered || 0
      const opened = campaign.totalOpened || 0
      const clicked = campaign.totalClicked || 0
      const bounced = campaign.totalBounced || 0
      const unsubscribed = campaign.totalUnsubscribed || 0

      return {
        campaignId: campaign.id,
        campaignName: campaign.name,
        type: campaign.type,
        status: campaign.status,
        sentAt: campaign.scheduledAt,
        campaigns: 1,
        sent,
        delivered,
        opened,
        clicked,
        bounced,
        complained: 0,
        unsubscribed,
        deliveryRate: sent > 0 ? (delivered / sent) * 100 : 0,
        openRate: delivered > 0 ? (opened / delivered) * 100 : 0,
        clickRate: opened > 0 ? (clicked / opened) * 100 : 0,
        bounceRate: sent > 0 ? (bounced / sent) * 100 : 0,
        unsubscribeRate: delivered > 0 ? (unsubscribed / delivered) * 100 : 0,
      }
    })

    // Sort by metric
    performanceData.sort((a, b) => {
      switch (metric) {
        case 'openRate':
          return b.openRate - a.openRate
        case 'clickRate':
          return b.clickRate - a.clickRate
        case 'sent':
          return b.sent - a.sent
        default:
          return b.openRate - a.openRate
      }
    })

    return performanceData.slice(0, limit)
  }

  /**
   * Get metrics by dimension
   */
  async getMetricsByDimension(
    dateRange: DateRange,
    dimension: Dimension,
    ctx: TenantContext
  ): Promise<Array<{ dimension: string; metrics: CampaignMetrics }>> {
    // This would need to join with appropriate tables based on dimension
    // For now, implement branch dimension as example

    if (dimension !== 'branch') {
      throw new Error(`Dimension ${dimension} not supported for campaigns`)
    }

    const results = await prisma.marketingHubCampaign.groupBy({
      by: ['branchId'],
      where: {
        tenantId: ctx.tenantId,
        createdAt: {
          gte: new Date(dateRange.start),
          lte: new Date(dateRange.end),
        },
      },
      _count: { id: true },
    })

    // Get branch names
    const branchIds = results.map((r) => r.branchId).filter((id): id is string => id !== null)
    const branches = await prisma.branch.findMany({
      where: { id: { in: branchIds } },
      select: { id: true, name: true },
    })

    const branchMap = new Map(branches.map((b) => [b.id, b.name]))

    // Get detailed metrics per branch
    const metricsPromises = results.map(async (result) => {
      const campaigns = await prisma.marketingHubCampaign.findMany({
        where: {
          tenantId: ctx.tenantId,
          branchId: result.branchId,
          createdAt: {
            gte: new Date(dateRange.start),
            lte: new Date(dateRange.end),
          },
        },
        select: {
          totalSent: true,
          totalDelivered: true,
          totalOpened: true,
          totalClicked: true,
          totalBounced: true,
          totalUnsubscribed: true,
        },
      })

      let sent = 0,
        delivered = 0,
        opened = 0,
        clicked = 0
      let bounced = 0,
        unsubscribed = 0
      const complained = 0 // No complained metric in campaigns currently

      for (const campaign of campaigns) {
        sent += campaign.totalSent || 0
        delivered += campaign.totalDelivered || 0
        opened += campaign.totalOpened || 0
        clicked += campaign.totalClicked || 0
        bounced += campaign.totalBounced || 0
        unsubscribed += campaign.totalUnsubscribed || 0
      }

      return {
        dimension: branchMap.get(result.branchId!) || 'Unknown',
        metrics: {
          campaigns: result._count.id,
          sent,
          delivered,
          opened,
          clicked,
          bounced,
          complained,
          unsubscribed,
          deliveryRate: sent > 0 ? (delivered / sent) * 100 : 0,
          openRate: delivered > 0 ? (opened / delivered) * 100 : 0,
          clickRate: opened > 0 ? (clicked / opened) * 100 : 0,
          bounceRate: sent > 0 ? (bounced / sent) * 100 : 0,
          unsubscribeRate: delivered > 0 ? (unsubscribed / delivered) * 100 : 0,
        },
      }
    })

    return Promise.all(metricsPromises)
  }
}

// Export singleton
export const campaignAggregator = new CampaignAggregator()
