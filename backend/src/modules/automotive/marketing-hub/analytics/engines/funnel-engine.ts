/**
 * Funnel Engine
 * Comprehensive marketing funnel analysis with multi-dimensional tracking
 *
 * Tracks the full marketing funnel from insight generation through deal closure:
 * 1. Insight Generation → Marketing insights created by AI
 * 2. Promotion Creation → Promotional offers designed
 * 3. Campaign Sent → Marketing campaigns deployed
 * 4. Email Opened → Campaign engagement starts
 * 5. Link Clicked → Active engagement
 * 6. Inquiry Received → Lead generation
 * 7. Lead Qualified → Sales-ready leads
 * 8. Deal Created → Opportunities created
 * 9. Deal Won → Revenue realized
 */

import { prisma } from '../../../../../config/database.js'
import type { TenantContext } from '../../services/base.service.js'
import type { DateRange } from '../analytics.schema.js'

/**
 * Ordered stages of the marketing funnel
 */
export const FUNNEL_STAGES = [
  'insight_generated',
  'promotion_created',
  'campaign_sent',
  'email_opened',
  'link_clicked',
  'inquiry_received',
  'lead_qualified',
  'deal_created',
  'deal_won',
] as const

export type FunnelStage = (typeof FUNNEL_STAGES)[number]

/**
 * Data for a single funnel stage
 */
export interface FunnelStageData {
  /** Stage identifier */
  stage: FunnelStage
  /** Human-readable stage label */
  label: string
  /** Count of items at this stage */
  count: number
  /** Percentage conversion from first stage */
  conversionRate: number
  /** Percentage dropoff from previous stage */
  dropoff: number
}

/**
 * Complete funnel analysis result
 */
export interface FunnelAnalysis {
  /** Data for each stage in the funnel */
  stages: FunnelStageData[]
  /** Overall conversion rate from first to last stage */
  overallConversionRate: number
  /** Total dropoff percentage across the funnel */
  totalDropoff: number
  /** Stage with the highest dropoff (biggest leak) */
  bottleneckStage: FunnelStage | null
}

/**
 * Funnel comparison between two periods
 */
export interface FunnelComparison {
  /** Current period funnel analysis */
  current: FunnelAnalysis
  /** Previous period funnel analysis */
  previous: FunnelAnalysis
  /** Per-stage changes between periods */
  changes: Array<{
    stage: FunnelStage
    countChange: number
    conversionChange: number
  }>
}

/**
 * Source-filtered funnel analysis
 */
export interface SourceFunnelAnalysis extends FunnelAnalysis {
  /** The marketing source this funnel represents */
  source: string
  /** Number of inquiries from this source */
  sourceInquiryCount: number
}

/**
 * Human-readable labels for each funnel stage
 */
const STAGE_LABELS: Record<FunnelStage, string> = {
  insight_generated: 'Insights Generated',
  promotion_created: 'Promotions Created',
  campaign_sent: 'Campaigns Sent',
  email_opened: 'Emails Opened',
  link_clicked: 'Links Clicked',
  inquiry_received: 'Inquiries Received',
  lead_qualified: 'Leads Qualified',
  deal_created: 'Deals Created',
  deal_won: 'Deals Won',
}

/**
 * Marketing funnel analysis engine
 *
 * Provides comprehensive funnel analysis including:
 * - Stage-by-stage conversion tracking
 * - Bottleneck identification
 * - Period-over-period comparison
 * - Source-specific funnel analysis
 * - Branch-level filtering
 */
export class FunnelEngine {
  /**
   * Analyze the complete marketing funnel for a given period
   *
   * @param dateRange - The date range to analyze
   * @param ctx - Tenant context for data isolation
   * @param stages - Optional subset of stages to analyze
   * @returns Complete funnel analysis with conversion rates and bottleneck identification
   */
  async analyzeFunnel(dateRange: DateRange, ctx: TenantContext, stages?: FunnelStage[]): Promise<FunnelAnalysis> {
    const stagesToAnalyze = stages || [...FUNNEL_STAGES]

    // Execute all stage count queries in parallel for performance
    const stageCounts = await Promise.all(stagesToAnalyze.map((stage) => this.getStageCount(stage, dateRange, ctx)))

    // Build stage data with conversion calculations
    const stageData: FunnelStageData[] = []
    let previousCount = 0
    let maxDropoff = 0
    let bottleneckStage: FunnelStage | null = null

    for (let i = 0; i < stagesToAnalyze.length; i++) {
      const stage = stagesToAnalyze[i]
      const count = stageCounts[i]
      const firstCount = stageCounts[0] || 1 // Prevent division by zero

      // Calculate conversion from first stage
      const conversionRate = firstCount > 0 ? (count / firstCount) * 100 : 0

      // Calculate dropoff from previous stage
      const dropoff = i > 0 && previousCount > 0 ? ((previousCount - count) / previousCount) * 100 : 0

      // Track the bottleneck (stage with highest dropoff)
      if (dropoff > maxDropoff && i > 0) {
        maxDropoff = dropoff
        bottleneckStage = stage
      }

      stageData.push({
        stage,
        label: STAGE_LABELS[stage],
        count,
        conversionRate,
        dropoff,
      })

      previousCount = count
    }

    // Calculate overall funnel metrics
    const firstStageCount = stageData[0]?.count || 0
    const lastStageCount = stageData[stageData.length - 1]?.count || 0
    const overallConversionRate = firstStageCount > 0 ? (lastStageCount / firstStageCount) * 100 : 0
    const totalDropoff = 100 - overallConversionRate

    return {
      stages: stageData,
      overallConversionRate,
      totalDropoff,
      bottleneckStage,
    }
  }

  /**
   * Analyze funnel for a specific marketing source
   *
   * This provides source-level attribution by filtering the funnel
   * to only include activities originating from a specific channel.
   *
   * @param dateRange - The date range to analyze
   * @param ctx - Tenant context for data isolation
   * @param source - The marketing source to filter by (e.g., 'facebook', 'autotrader')
   * @returns Funnel analysis filtered to the specified source
   */
  async analyzeFunnelBySource(dateRange: DateRange, ctx: TenantContext, source: string): Promise<SourceFunnelAnalysis> {
    // Get source-specific inquiry count
    const sourceInquiryCount = await prisma.marketingHubInquiry.count({
      where: {
        tenantId: ctx.tenantId,
        ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
        source: source,
        createdAt: {
          gte: new Date(dateRange.start),
          lte: new Date(dateRange.end),
        },
        status: { not: 'spam' },
      },
    })

    // Get source-specific stage counts for later stages (inquiry and beyond)
    const stageCounts = await Promise.all([
      // Insight, promotion, campaign stages are not source-specific (they're marketing outputs)
      this.getStageCount('insight_generated', dateRange, ctx),
      this.getStageCount('promotion_created', dateRange, ctx),
      this.getStageCount('campaign_sent', dateRange, ctx),
      this.getStageCount('email_opened', dateRange, ctx),
      this.getStageCount('link_clicked', dateRange, ctx),
      // Source-specific stages
      this.getSourceStageCount('inquiry_received', dateRange, ctx, source),
      this.getSourceStageCount('lead_qualified', dateRange, ctx, source),
      this.getSourceStageCount('deal_created', dateRange, ctx, source),
      this.getSourceStageCount('deal_won', dateRange, ctx, source),
    ])

    // Build stage data
    const stageData: FunnelStageData[] = []
    let previousCount = 0
    let maxDropoff = 0
    let bottleneckStage: FunnelStage | null = null

    for (let i = 0; i < FUNNEL_STAGES.length; i++) {
      const stage = FUNNEL_STAGES[i]
      const count = stageCounts[i]
      const firstCount = stageCounts[0] || 1

      const conversionRate = firstCount > 0 ? (count / firstCount) * 100 : 0
      const dropoff = i > 0 && previousCount > 0 ? ((previousCount - count) / previousCount) * 100 : 0

      if (dropoff > maxDropoff && i > 0) {
        maxDropoff = dropoff
        bottleneckStage = stage
      }

      stageData.push({
        stage,
        label: STAGE_LABELS[stage],
        count,
        conversionRate,
        dropoff,
      })

      previousCount = count
    }

    const firstStageCount = stageData[0]?.count || 0
    const lastStageCount = stageData[stageData.length - 1]?.count || 0
    const overallConversionRate = firstStageCount > 0 ? (lastStageCount / firstStageCount) * 100 : 0

    return {
      source,
      sourceInquiryCount,
      stages: stageData,
      overallConversionRate,
      totalDropoff: 100 - overallConversionRate,
      bottleneckStage,
    }
  }

  /**
   * Get count for a specific funnel stage
   *
   * Each stage maps to a specific database query that counts
   * the relevant entities for that funnel position.
   */
  private async getStageCount(stage: FunnelStage, dateRange: DateRange, ctx: TenantContext): Promise<number> {
    const baseWhere = {
      tenantId: ctx.tenantId,
      ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
    }

    switch (stage) {
      case 'insight_generated':
        return prisma.marketingHubInsight.count({
          where: {
            ...baseWhere,
            createdAt: {
              gte: new Date(dateRange.start),
              lte: new Date(dateRange.end),
            },
          },
        })

      case 'promotion_created':
        return prisma.marketingHubPromotionalOffer.count({
          where: {
            ...baseWhere,
            createdAt: {
              gte: new Date(dateRange.start),
              lte: new Date(dateRange.end),
            },
          },
        })

      case 'campaign_sent':
        return prisma.marketingHubCampaign.count({
          where: {
            ...baseWhere,
            status: { in: ['completed', 'running'] },
            scheduledAt: {
              gte: new Date(dateRange.start),
              lte: new Date(dateRange.end),
            },
          },
        })

      case 'email_opened': {
        const openedResult = await prisma.marketingHubCampaign.aggregate({
          where: {
            ...baseWhere,
            status: { in: ['completed', 'running'] },
            scheduledAt: {
              gte: new Date(dateRange.start),
              lte: new Date(dateRange.end),
            },
          },
          _sum: { totalOpened: true },
        })
        return openedResult._sum.totalOpened || 0
      }

      case 'link_clicked': {
        const clickedResult = await prisma.marketingHubCampaign.aggregate({
          where: {
            ...baseWhere,
            status: { in: ['completed', 'running'] },
            scheduledAt: {
              gte: new Date(dateRange.start),
              lte: new Date(dateRange.end),
            },
          },
          _sum: { totalClicked: true },
        })
        return clickedResult._sum.totalClicked || 0
      }

      case 'inquiry_received':
        return prisma.marketingHubInquiry.count({
          where: {
            ...baseWhere,
            createdAt: {
              gte: new Date(dateRange.start),
              lte: new Date(dateRange.end),
            },
            status: { not: 'spam' },
          },
        })

      case 'lead_qualified':
        // Leads that have progressed past initial classification
        return prisma.marketingHubInquiry.count({
          where: {
            ...baseWhere,
            createdAt: {
              gte: new Date(dateRange.start),
              lte: new Date(dateRange.end),
            },
            status: { in: ['assigned', 'in_progress', 'responded', 'resolved', 'converted'] },
          },
        })

      case 'deal_created':
        // Inquiries that resulted in deal creation
        return prisma.marketingHubInquiry.count({
          where: {
            ...baseWhere,
            createdAt: {
              gte: new Date(dateRange.start),
              lte: new Date(dateRange.end),
            },
            dealId: { not: null },
          },
        })

      case 'deal_won':
        // Count deals linked to marketing inquiries that are won
        // Using isWon boolean instead of status string
        return prisma.deal.count({
          where: {
            tenantId: ctx.tenantId,
            ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
            isWon: true,
            actualCloseDate: {
              gte: new Date(dateRange.start),
              lte: new Date(dateRange.end),
            },
            // Only count deals that have associated marketing inquiries
            marketingHubInquiries: {
              some: {},
            },
          },
        })

      default:
        return 0
    }
  }

  /**
   * Get count for a source-specific funnel stage
   *
   * Used when analyzing funnels filtered by marketing source.
   */
  private async getSourceStageCount(
    stage: FunnelStage,
    dateRange: DateRange,
    ctx: TenantContext,
    source: string
  ): Promise<number> {
    const baseWhere = {
      tenantId: ctx.tenantId,
      ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
      source: source,
    }

    switch (stage) {
      case 'inquiry_received':
        return prisma.marketingHubInquiry.count({
          where: {
            ...baseWhere,
            createdAt: {
              gte: new Date(dateRange.start),
              lte: new Date(dateRange.end),
            },
            status: { not: 'spam' },
          },
        })

      case 'lead_qualified':
        return prisma.marketingHubInquiry.count({
          where: {
            ...baseWhere,
            createdAt: {
              gte: new Date(dateRange.start),
              lte: new Date(dateRange.end),
            },
            status: { in: ['assigned', 'in_progress', 'responded', 'resolved', 'converted'] },
          },
        })

      case 'deal_created':
        return prisma.marketingHubInquiry.count({
          where: {
            ...baseWhere,
            createdAt: {
              gte: new Date(dateRange.start),
              lte: new Date(dateRange.end),
            },
            dealId: { not: null },
          },
        })

      case 'deal_won': {
        // Count won deals from this specific source
        const wonDeals = await prisma.$queryRaw<[{ count: bigint }]>`
          SELECT COUNT(DISTINCT d.id) as count
          FROM marketing_hub_inquiries i
          JOIN deals d ON d.id = i.deal_id
          WHERE i.tenant_id = ${ctx.tenantId}
            ${ctx.branchId ? prisma.$queryRaw`AND i.branch_id = ${ctx.branchId}` : prisma.$queryRaw``}
            AND i.source = ${source}
            AND i.created_at >= ${new Date(dateRange.start)}
            AND i.created_at <= ${new Date(dateRange.end)}
            AND d.is_won = true
        `
        return Number(wonDeals[0]?.count || 0)
      }

      default:
        return 0
    }
  }

  /**
   * Compare funnels between two time periods
   *
   * Useful for week-over-week or month-over-month comparisons
   * to identify improvements or regressions in funnel performance.
   *
   * @param currentRange - The current/recent period to analyze
   * @param previousRange - The comparison period (typically same duration, earlier)
   * @param ctx - Tenant context for data isolation
   * @returns Comparison showing both periods and the changes between them
   */
  async compareFunnels(
    currentRange: DateRange,
    previousRange: DateRange,
    ctx: TenantContext
  ): Promise<FunnelComparison> {
    // Execute both funnel analyses in parallel
    const [current, previous] = await Promise.all([
      this.analyzeFunnel(currentRange, ctx),
      this.analyzeFunnel(previousRange, ctx),
    ])

    // Calculate changes for each stage
    const changes = current.stages.map((stage, i) => ({
      stage: stage.stage,
      countChange: stage.count - (previous.stages[i]?.count || 0),
      conversionChange: stage.conversionRate - (previous.stages[i]?.conversionRate || 0),
    }))

    return { current, previous, changes }
  }

  /**
   * Get funnel health score
   *
   * Calculates a 0-100 score representing the overall health
   * of the marketing funnel based on conversion rates and dropoffs.
   */
  async getFunnelHealthScore(
    dateRange: DateRange,
    ctx: TenantContext
  ): Promise<{
    score: number
    factors: Array<{ factor: string; impact: number; suggestion?: string }>
  }> {
    const funnel = await this.analyzeFunnel(dateRange, ctx)

    const factors: Array<{ factor: string; impact: number; suggestion?: string }> = []
    let score = 100

    // Overall conversion rate impact (up to 30 points)
    const conversionImpact = Math.min(30, funnel.overallConversionRate * 3)
    score = score - (30 - conversionImpact)
    factors.push({
      factor: 'Overall Conversion',
      impact: conversionImpact - 30,
      suggestion:
        funnel.overallConversionRate < 5 ? 'Focus on improving lead qualification and follow-up processes' : undefined,
    })

    // Bottleneck severity (up to 25 points)
    if (funnel.bottleneckStage) {
      const bottleneckStage = funnel.stages.find((s) => s.stage === funnel.bottleneckStage)
      const dropoffPenalty = Math.min(25, (bottleneckStage?.dropoff || 0) * 0.5)
      score -= dropoffPenalty
      factors.push({
        factor: `Bottleneck at ${bottleneckStage?.label}`,
        impact: -dropoffPenalty,
        suggestion: `Investigate and optimize the ${bottleneckStage?.label} stage`,
      })
    }

    // Lead qualification rate (up to 20 points)
    const qualifiedStage = funnel.stages.find((s) => s.stage === 'lead_qualified')
    const inquiryStage = funnel.stages.find((s) => s.stage === 'inquiry_received')
    if (qualifiedStage && inquiryStage && inquiryStage.count > 0) {
      const qualRate = (qualifiedStage.count / inquiryStage.count) * 100
      const qualImpact = Math.min(20, qualRate * 0.4)
      score = score - (20 - qualImpact)
      factors.push({
        factor: 'Lead Qualification Rate',
        impact: qualImpact - 20,
        suggestion: qualRate < 50 ? 'Improve lead scoring and qualification criteria' : undefined,
      })
    }

    // Deal close rate (up to 25 points)
    const dealCreatedStage = funnel.stages.find((s) => s.stage === 'deal_created')
    const dealWonStage = funnel.stages.find((s) => s.stage === 'deal_won')
    if (dealCreatedStage && dealWonStage && dealCreatedStage.count > 0) {
      const closeRate = (dealWonStage.count / dealCreatedStage.count) * 100
      const closeImpact = Math.min(25, closeRate * 0.5)
      score = score - (25 - closeImpact)
      factors.push({
        factor: 'Deal Close Rate',
        impact: closeImpact - 25,
        suggestion: closeRate < 30 ? 'Review sales process and deal qualification' : undefined,
      })
    }

    return {
      score: Math.max(0, Math.min(100, Math.round(score))),
      factors: factors.filter((f) => f.impact !== 0),
    }
  }
}

// Export singleton instance
export const funnelEngine = new FunnelEngine()
