/**
 * ROI Calculator
 * Calculate marketing return on investment with comprehensive cost attribution
 * and revenue tracking across multiple marketing channels.
 */

import { prisma } from '../../../../../config/database.js'
import { Prisma } from '../../../../../generated/prisma/client.js'

import type { TenantContext } from '../../services/base.service.js'
import type { DateRange } from '../analytics.schema.js'

/**
 * Breakdown of marketing costs by category
 */
export interface CostBreakdown {
  /** AI/ML processing costs (OpenAI, Claude, etc.) */
  aiCosts: number
  /** Transactional email costs (SES, SendGrid, etc.) */
  emailCosts: number
  /** Campaign-specific costs (bulk sends, automations) */
  campaignCosts: number
  /** Total of all cost categories */
  totalCosts: number
}

/**
 * Revenue attribution from marketing activities
 */
export interface RevenueBreakdown {
  /** Number of deals that converted from marketing */
  dealsFromMarketing: number
  /** Total value of all marketing-attributed deals */
  totalDealValue: number
  /** Average value per marketing-attributed deal */
  averageDealValue: number
}

/**
 * Comprehensive ROI metrics
 */
export interface ROIMetrics {
  /** Detailed cost breakdown */
  costs: CostBreakdown
  /** Revenue attribution breakdown */
  revenue: RevenueBreakdown
  /** Net return (revenue - costs) */
  roi: number
  /** Return on investment as percentage ((revenue - costs) / costs * 100) */
  roiPercentage: number
  /** Average cost to acquire one lead */
  costPerLead: number
  /** Average cost to close one deal */
  costPerDeal: number
  /** Average revenue generated per lead */
  revenuePerLead: number
  /** Total number of leads/inquiries */
  leadCount: number
  /** Total number of closed deals */
  dealCount: number
}

/**
 * Channel-specific ROI metrics for attribution analysis
 */
export interface ChannelROI {
  /** Marketing channel/source name */
  channel: string
  /** Number of leads from this channel */
  leads: number
  /** Number of deals closed from this channel */
  deals: number
  /** Total revenue from this channel */
  revenue: number
  /** Proportional cost attributed to this channel */
  cost: number
  /** Net return for this channel */
  roi: number
  /** ROI percentage for this channel */
  roiPercentage: number
  /** Cost per lead for this channel */
  costPerLead: number
  /** Cost per deal for this channel */
  costPerDeal: number
}

/**
 * Campaign-level ROI for performance comparison
 */
export interface CampaignROI {
  /** Campaign unique identifier */
  campaignId: string
  /** Campaign display name */
  campaignName: string
  /** Total emails/messages sent */
  sent: number
  /** Number of leads generated */
  leads: number
  /** Number of deals closed */
  deals: number
  /** Total revenue generated */
  revenue: number
  /** Campaign costs (sending + attribution) */
  cost: number
  /** Net ROI */
  roi: number
  /** ROI percentage */
  roiPercentage: number
}

/**
 * ROI calculation engine with multi-dimensional attribution
 *
 * Provides comprehensive ROI calculations including:
 * - Overall marketing ROI
 * - Channel-level attribution
 * - Campaign-level performance
 * - Cost breakdown by category
 * - Revenue attribution tracking
 */
export class ROICalculator {
  // Configurable cost constants - would typically come from tenant settings in production
  private readonly EMAIL_COST_PER_SEND = 0.0004 // AWS SES pricing estimate per email
  private readonly SMS_COST_PER_SEND = 0.05 // SMS gateway estimate

  /**
   * Calculate overall marketing ROI for a given period
   *
   * This method aggregates all marketing costs and attributes revenue
   * from deals that originated through marketing channels.
   */
  async calculateROI(dateRange: DateRange, ctx: TenantContext): Promise<ROIMetrics> {
    // Execute cost, revenue, and lead count calculations in parallel
    const [costs, revenue, leadCount] = await Promise.all([
      this.calculateCosts(dateRange, ctx),
      this.calculateRevenue(dateRange, ctx),
      this.getLeadCount(dateRange, ctx),
    ])

    // Calculate derived metrics
    const roi = revenue.totalDealValue - costs.totalCosts
    const roiPercentage =
      costs.totalCosts > 0 ? ((revenue.totalDealValue - costs.totalCosts) / costs.totalCosts) * 100 : 0

    return {
      costs,
      revenue,
      roi,
      roiPercentage,
      costPerLead: leadCount > 0 ? costs.totalCosts / leadCount : 0,
      costPerDeal: revenue.dealsFromMarketing > 0 ? costs.totalCosts / revenue.dealsFromMarketing : 0,
      revenuePerLead: leadCount > 0 ? revenue.totalDealValue / leadCount : 0,
      leadCount,
      dealCount: revenue.dealsFromMarketing,
    }
  }

  /**
   * Calculate all marketing costs for the period
   *
   * Aggregates costs from:
   * - AI usage logs (LLM inference costs)
   * - Email delivery logs (transactional emails)
   * - Campaign recipients (bulk campaign sends)
   */
  private async calculateCosts(dateRange: DateRange, ctx: TenantContext): Promise<CostBreakdown> {
    // Get AI costs from usage logs
    const aiUsage = await prisma.marketingHubAiUsageLog.aggregate({
      where: {
        tenantId: ctx.tenantId,
        ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
        timestamp: {
          gte: new Date(dateRange.start),
          lte: new Date(dateRange.end),
        },
      },
      _sum: { estimatedCost: true },
    })

    // Convert Prisma.Decimal to number safely
    const aiCostSum = aiUsage._sum?.estimatedCost
    const aiCosts = aiCostSum instanceof Prisma.Decimal ? aiCostSum.toNumber() : Number(aiCostSum || 0)

    // Get email sending costs from email logs
    const emailLogs = await prisma.marketingHubEmailLog.aggregate({
      where: {
        tenantId: ctx.tenantId,
        ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
        status: 'sent',
        sentAt: {
          gte: new Date(dateRange.start),
          lte: new Date(dateRange.end),
        },
      },
      _count: { id: true },
    })

    const emailCosts = (emailLogs._count?.id || 0) * this.EMAIL_COST_PER_SEND

    // Get campaign recipient counts for bulk email costs
    const campaignRecipients = await prisma.marketingHubCampaignRecipient.aggregate({
      where: {
        campaign: {
          tenantId: ctx.tenantId,
          ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
          scheduledAt: {
            gte: new Date(dateRange.start),
            lte: new Date(dateRange.end),
          },
        },
        status: { in: ['sent', 'delivered'] },
      },
      _count: { id: true },
    })

    const campaignCosts = (campaignRecipients._count?.id || 0) * this.EMAIL_COST_PER_SEND

    return {
      aiCosts,
      emailCosts,
      campaignCosts,
      totalCosts: aiCosts + emailCosts + campaignCosts,
    }
  }

  /**
   * Calculate revenue attributed to marketing activities
   *
   * Attributes revenue from deals that:
   * - Have a linked marketing inquiry (via dealId on inquiry)
   * - Are in 'won' status with isWon = true
   * - Closed within the date range
   */
  private async calculateRevenue(dateRange: DateRange, ctx: TenantContext): Promise<RevenueBreakdown> {
    // Get deals that originated from marketing inquiries
    // We identify marketing-attributed deals by those linked to inquiries
    const marketingDeals = await prisma.deal.findMany({
      where: {
        tenantId: ctx.tenantId,
        ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
        isWon: true,
        actualCloseDate: {
          gte: new Date(dateRange.start),
          lte: new Date(dateRange.end),
        },
        // Deals that have associated marketing inquiries
        marketingHubInquiries: {
          some: {},
        },
      },
      select: { value: true },
    })

    const dealsFromMarketing = marketingDeals.length

    // Sum deal values, converting Prisma.Decimal to number
    const totalDealValue = marketingDeals.reduce((sum, deal) => {
      const value = deal.value instanceof Prisma.Decimal ? deal.value.toNumber() : Number(deal.value || 0)
      return sum + value
    }, 0)

    const averageDealValue = dealsFromMarketing > 0 ? totalDealValue / dealsFromMarketing : 0

    return {
      dealsFromMarketing,
      totalDealValue,
      averageDealValue,
    }
  }

  /**
   * Get total lead count (non-spam inquiries) for the period
   */
  private async getLeadCount(dateRange: DateRange, ctx: TenantContext): Promise<number> {
    return prisma.marketingHubInquiry.count({
      where: {
        tenantId: ctx.tenantId,
        ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
        createdAt: {
          gte: new Date(dateRange.start),
          lte: new Date(dateRange.end),
        },
        status: { not: 'spam' },
      },
    })
  }

  /**
   * Calculate ROI by channel/source for attribution analysis
   *
   * Provides granular attribution at the channel level, enabling
   * identification of highest-performing marketing channels.
   */
  async calculateROIByChannel(dateRange: DateRange, ctx: TenantContext): Promise<ChannelROI[]> {
    // Get inquiries grouped by source
    const inquiriesBySource = await prisma.marketingHubInquiry.groupBy({
      by: ['source'],
      where: {
        tenantId: ctx.tenantId,
        ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
        createdAt: {
          gte: new Date(dateRange.start),
          lte: new Date(dateRange.end),
        },
        status: { not: 'spam' },
      },
      _count: { _all: true },
    })

    // Get converted inquiries by source
    const convertedBySource = await prisma.marketingHubInquiry.groupBy({
      by: ['source'],
      where: {
        tenantId: ctx.tenantId,
        ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
        createdAt: {
          gte: new Date(dateRange.start),
          lte: new Date(dateRange.end),
        },
        convertedAt: { not: null },
      },
      _count: { _all: true },
    })

    const convertedMap = new Map(convertedBySource.map((c) => [c.source, c._count?._all || 0]))

    // Get deal counts and values by source using raw query for proper aggregation
    const dealsBySource = await prisma.$queryRaw<
      Array<{
        source: string
        deal_count: bigint
        total_value: Prisma.Decimal | null
      }>
    >`
      SELECT
        i.source,
        COUNT(DISTINCT d.id) as deal_count,
        COALESCE(SUM(d.value), 0) as total_value
      FROM marketing_hub_inquiries i
      JOIN deals d ON d.id = i.deal_id
      WHERE i.tenant_id = ${ctx.tenantId}
        ${ctx.branchId ? prisma.$queryRaw`AND i.branch_id = ${ctx.branchId}` : prisma.$queryRaw``}
        AND i.created_at >= ${new Date(dateRange.start)}
        AND i.created_at <= ${new Date(dateRange.end)}
        AND d.is_won = true
      GROUP BY i.source
    `

    const dealMap = new Map(
      dealsBySource.map((d) => [
        d.source,
        {
          count: Number(d.deal_count),
          value: d.total_value instanceof Prisma.Decimal ? d.total_value.toNumber() : Number(d.total_value || 0),
        },
      ])
    )

    // Get total costs for proportional allocation
    const totalLeads = inquiriesBySource.reduce((sum, s) => sum + (s._count?._all || 0), 0)
    const totalCosts = (await this.calculateCosts(dateRange, ctx)).totalCosts

    // Build channel ROI array
    return inquiriesBySource.map((source) => {
      const leads = source._count?._all || 0
      const deals = dealMap.get(source.source)?.count || 0
      const revenue = dealMap.get(source.source)?.value || 0

      // Allocate costs proportionally based on lead volume
      const cost = totalLeads > 0 ? (leads / totalLeads) * totalCosts : 0
      const roi = revenue - cost
      const roiPercentage = cost > 0 ? ((revenue - cost) / cost) * 100 : 0

      return {
        channel: source.source,
        leads,
        deals,
        revenue,
        cost,
        roi,
        roiPercentage,
        costPerLead: leads > 0 ? cost / leads : 0,
        costPerDeal: deals > 0 ? cost / deals : 0,
      }
    })
  }

  /**
   * Calculate ROI at the campaign level
   *
   * Provides campaign-by-campaign performance metrics for
   * identifying successful campaigns and optimizing future sends.
   */
  async calculateCampaignROI(dateRange: DateRange, ctx: TenantContext): Promise<CampaignROI[]> {
    // Get completed campaigns in the period
    const campaigns = await prisma.marketingHubCampaign.findMany({
      where: {
        tenantId: ctx.tenantId,
        ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
        status: 'completed',
        scheduledAt: {
          gte: new Date(dateRange.start),
          lte: new Date(dateRange.end),
        },
      },
      select: {
        id: true,
        name: true,
        totalSent: true,
      },
    })

    // Calculate ROI for each campaign
    const results = await Promise.all(
      campaigns.map(async (campaign) => {
        const sent = campaign.totalSent || 0

        // Count inquiries that came from this campaign (via campaignId field)
        const leads = await prisma.marketingHubInquiry.count({
          where: {
            tenantId: ctx.tenantId,
            campaignId: campaign.id,
          },
        })

        // Get deals and revenue from campaign inquiries
        const dealData = await prisma.$queryRaw<
          Array<{
            count: bigint
            value: Prisma.Decimal | null
          }>
        >`
          SELECT COUNT(d.id) as count, COALESCE(SUM(d.value), 0) as value
          FROM marketing_hub_inquiries i
          JOIN deals d ON d.id = i.deal_id
          WHERE i.tenant_id = ${ctx.tenantId}
            AND i.campaign_id = ${campaign.id}
            AND d.is_won = true
        `

        const deals = Number(dealData[0]?.count || 0)
        const revenue =
          dealData[0]?.value instanceof Prisma.Decimal ? dealData[0].value.toNumber() : Number(dealData[0]?.value || 0)

        // Calculate campaign cost based on sends
        const cost = sent * this.EMAIL_COST_PER_SEND
        const roi = revenue - cost
        const roiPercentage = cost > 0 ? ((revenue - cost) / cost) * 100 : 0

        return {
          campaignId: campaign.id,
          campaignName: campaign.name,
          sent,
          leads,
          deals,
          revenue,
          cost,
          roi,
          roiPercentage,
        }
      })
    )

    // Sort by revenue descending for easy identification of top performers
    return results.sort((a, b) => b.revenue - a.revenue)
  }

  /**
   * Get ROI trend over time for visualization
   */
  async getROITrend(
    dateRange: DateRange,
    ctx: TenantContext,
    intervals: number = 7
  ): Promise<
    Array<{
      period: string
      roi: number
      revenue: number
      costs: number
    }>
  > {
    const start = new Date(dateRange.start)
    const end = new Date(dateRange.end)
    const intervalMs = (end.getTime() - start.getTime()) / intervals

    const trend: Array<{
      period: string
      roi: number
      revenue: number
      costs: number
    }> = []

    for (let i = 0; i < intervals; i++) {
      const periodStart = new Date(start.getTime() + intervalMs * i)
      const periodEnd = new Date(start.getTime() + intervalMs * (i + 1))

      const periodRange: DateRange = {
        start: periodStart.toISOString(),
        end: periodEnd.toISOString(),
      }

      const [costs, revenue] = await Promise.all([
        this.calculateCosts(periodRange, ctx),
        this.calculateRevenue(periodRange, ctx),
      ])

      trend.push({
        period: periodStart.toISOString(),
        roi: revenue.totalDealValue - costs.totalCosts,
        revenue: revenue.totalDealValue,
        costs: costs.totalCosts,
      })
    }

    return trend
  }
}

// Export singleton instance
export const roiCalculator = new ROICalculator()
