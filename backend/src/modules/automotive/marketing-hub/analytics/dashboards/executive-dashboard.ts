/**
 * executive-dashboard.ts - Executive Dashboard Generator for Automotive Marketing
 *
 * This module provides high-level KPI (Key Performance Indicator) data for
 * executive-level overview of marketing performance. It aggregates data from
 * multiple sources (campaigns, inquiries, AI insights, ROI) into a single
 * comprehensive dashboard view.
 *
 * Executive dashboards differ from operational dashboards in that they:
 * - Focus on strategic metrics rather than day-to-day operations
 * - Compare current performance against previous periods
 * - Highlight trends and directions rather than raw numbers
 * - Surface actionable alerts and insights
 *
 * Data flow:
 * 1. Dashboard receives a date range and tenant context
 * 2. Fetches data in parallel from multiple aggregators/engines
 * 3. Calculates period-over-period comparisons
 * 4. Formats data into structured KPI objects
 * 5. Generates intelligent alerts based on metric thresholds
 *
 * Key architectural patterns:
 * - Parallel data fetching with Promise.all for performance
 * - Period comparison for trend analysis
 * - Singleton export for consistent instance across application
 *
 * @module ExecutiveDashboard
 */

import { campaignAggregator } from '../aggregators/campaign-aggregator.js'
import { inquiryAggregator } from '../aggregators/inquiry-aggregator.js'
import { insightAggregator } from '../aggregators/insight-aggregator.js'
import { funnelEngine, FUNNEL_STAGES } from '../engines/funnel-engine.js'
import { roiCalculator } from '../engines/roi-calculator.js'
import { getPreviousPeriod, calculateComparison } from '../aggregators/time-series.js'
import type { TenantContext } from '../../services/base.service.js'
import type { DateRange } from '../analytics.schema.js'

/**
 * ExecutiveKPI - Structure for a single key performance indicator
 *
 * Each KPI includes not just the current value, but also:
 * - Period-over-period change (absolute and percentage)
 * - Direction indicator (up/down/stable)
 * - Trend quality indicator (good/bad/neutral)
 *
 * This rich structure enables the UI to display:
 * - The metric value itself
 * - A formatted display string
 * - Change indicators with appropriate colors
 *
 * @property label - Human-readable name of the metric (e.g., "ROI", "Total Leads")
 * @property value - Raw numeric value for calculations
 * @property formattedValue - Display-ready string with formatting (e.g., "45.2%", "R120k")
 * @property change - Absolute change from previous period
 * @property changePercentage - Percentage change from previous period
 * @property direction - Whether the metric went up, down, or stayed stable
 * @property trend - Whether the change direction is good, bad, or neutral for this metric
 */
export interface ExecutiveKPI {
  label: string
  value: number
  formattedValue: string
  change: number
  changePercentage: number
  direction: 'up' | 'down' | 'stable'
  trend: 'good' | 'bad' | 'neutral'
}

/**
 * ExecutiveDashboardData - Complete executive dashboard response structure
 *
 * This interface defines the shape of data returned by the executive dashboard.
 * It provides everything needed to render a comprehensive executive overview.
 *
 * @property period - The date range for this dashboard data
 * @property period.start - ISO date string for period start
 * @property period.end - ISO date string for period end
 * @property period.label - Human-readable period description (e.g., "Last 30 Days")
 *
 * @property kpis - The six core metrics tracked for executive oversight
 * @property kpis.roi - Return on Investment percentage
 * @property kpis.totalLeads - Count of new leads/inquiries
 * @property kpis.conversionRate - Percentage of leads that converted to sales
 * @property kpis.avgResponseTime - Average time to respond to inquiries
 * @property kpis.totalRevenue - Revenue attributed to marketing efforts
 * @property kpis.aiCost - Cost of AI services used (no comparison, just current)
 *
 * @property funnelSummary - Overview of the sales funnel performance
 * @property funnelSummary.stages - First 5 funnel stages with counts and percentages
 * @property funnelSummary.bottleneck - Stage name where most drop-off occurs, or null
 * @property funnelSummary.overallConversion - End-to-end conversion percentage
 *
 * @property topPerformers - Best performers across different categories
 * @property topPerformers.campaigns - Top 3 campaigns by open rate
 * @property topPerformers.sources - Top 3 lead sources by conversion rate
 * @property topPerformers.reps - Top 3 sales reps by conversion rate
 *
 * @property alerts - Intelligent notifications based on metric thresholds
 */
export interface ExecutiveDashboardData {
  period: {
    start: string
    end: string
    label: string
  }
  kpis: {
    roi: ExecutiveKPI
    totalLeads: ExecutiveKPI
    conversionRate: ExecutiveKPI
    avgResponseTime: ExecutiveKPI
    totalRevenue: ExecutiveKPI
    aiCost: ExecutiveKPI
  }
  funnelSummary: {
    stages: Array<{ label: string; count: number; percentage: number }>
    bottleneck: string | null
    overallConversion: number
  }
  topPerformers: {
    campaigns: Array<{ name: string; metric: number; metricLabel: string }>
    sources: Array<{ name: string; metric: number; metricLabel: string }>
    reps: Array<{ name: string; metric: number; metricLabel: string }>
  }
  alerts: Array<{
    type: 'warning' | 'info' | 'success'
    message: string
  }>
}

/**
 * ExecutiveDashboard - Class that generates executive-level dashboard data
 *
 * This class orchestrates fetching and transforming data from multiple
 * aggregators and engines into a cohesive executive dashboard view.
 *
 * Design pattern: Singleton (exported as executiveDashboard)
 * - Ensures consistent instance across the application
 * - No state stored between calls (stateless)
 */
export class ExecutiveDashboard {
  /**
   * getDashboard - Main method to fetch all executive dashboard data
   *
   * This method coordinates all data fetching and transformation:
   * 1. Calculates the previous period for comparison
   * 2. Fetches 10 different data sources in parallel
   * 3. Calculates period-over-period comparisons
   * 4. Builds the KPI objects with trend analysis
   * 5. Generates intelligent alerts
   *
   * Performance optimization:
   * - Uses Promise.all to fetch all data concurrently
   * - 10 parallel database/calculation operations
   * - Significantly faster than sequential fetching
   *
   * @param dateRange - The time period to analyze (start and end dates)
   * @param ctx - Tenant context for multi-tenant data isolation
   * @returns Complete executive dashboard data structure
   */
  async getDashboard(dateRange: DateRange, ctx: TenantContext): Promise<ExecutiveDashboardData> {
    // Get previous period for comparisons
    // If current is "last 30 days", previous is "30 days before that"
    // This enables period-over-period trend analysis
    const previousRange = getPreviousPeriod(dateRange)

    // Fetch all data in parallel
    // Using Promise.all significantly improves performance by running
    // 10 database queries/calculations concurrently instead of sequentially
    const [
      currentROI,
      previousROI,
      currentInquiries,
      previousInquiries,
      currentCampaigns,
      aiUsage,
      funnel,
      topCampaigns,
      inquiriesBySource,
      repPerformance,
    ] = await Promise.all([
      roiCalculator.calculateROI(dateRange, ctx), // Current period ROI metrics
      roiCalculator.calculateROI(previousRange, ctx), // Previous period ROI for comparison
      inquiryAggregator.getMetrics(dateRange, ctx), // Current inquiry/lead metrics
      inquiryAggregator.getMetrics(previousRange, ctx), // Previous inquiry metrics for comparison
      campaignAggregator.getMetrics(dateRange, ctx), // Campaign performance metrics
      insightAggregator.getAIUsageMetrics(dateRange, ctx), // AI usage and costs
      funnelEngine.analyzeFunnel(dateRange, ctx, undefined), // Sales funnel analysis
      campaignAggregator.getTopCampaigns(dateRange, ctx, 'openRate', 3), // Top 3 by open rate
      inquiryAggregator.getBySource(dateRange, ctx), // Inquiries grouped by source
      inquiryAggregator.getSalesRepPerformance(dateRange, ctx), // Rep performance metrics
    ])

    // Build KPIs with comparisons
    // Each comparison calculates: change, changePercentage, direction
    // Example: ROI went from 20% to 25% = +5 change, +25% changePercentage, 'up' direction
    const roiComparison = calculateComparison(currentROI.roiPercentage, previousROI.roiPercentage)
    const leadsComparison = calculateComparison(currentInquiries.total, previousInquiries.total)
    const conversionComparison = calculateComparison(currentInquiries.conversionRate, previousInquiries.conversionRate)
    const responseTimeComparison = calculateComparison(
      currentInquiries.avgResponseMinutes,
      previousInquiries.avgResponseMinutes
    )
    const revenueComparison = calculateComparison(currentROI.revenue.totalDealValue, previousROI.revenue.totalDealValue)

    // Build the KPI objects
    // Each KPI includes the raw value, formatted display value, comparison data,
    // and a trend indicator (good/bad/neutral)
    const kpis = {
      // ROI - Return on Investment percentage
      // Higher is better, so 'up' direction = 'good' trend
      roi: {
        label: 'ROI',
        value: currentROI.roiPercentage,
        formattedValue: `${currentROI.roiPercentage.toFixed(1)}%`,
        ...roiComparison,
        trend:
          roiComparison.direction === 'up'
            ? ('good' as const)
            : roiComparison.direction === 'down'
              ? ('bad' as const)
              : ('neutral' as const),
      },
      // Total Leads - Count of new inquiries
      // More leads = better, so 'up' = 'good'
      totalLeads: {
        label: 'Total Leads',
        value: currentInquiries.total,
        formattedValue: currentInquiries.total.toLocaleString(),
        ...leadsComparison,
        trend:
          leadsComparison.direction === 'up'
            ? ('good' as const)
            : leadsComparison.direction === 'down'
              ? ('bad' as const)
              : ('neutral' as const),
      },
      // Conversion Rate - Percentage of leads that became sales
      // Higher conversion = better
      conversionRate: {
        label: 'Conversion Rate',
        value: currentInquiries.conversionRate,
        formattedValue: `${currentInquiries.conversionRate.toFixed(1)}%`,
        ...conversionComparison,
        trend:
          conversionComparison.direction === 'up'
            ? ('good' as const)
            : conversionComparison.direction === 'down'
              ? ('bad' as const)
              : ('neutral' as const),
      },
      // Average Response Time - Minutes to respond to inquiries
      // INVERSE METRIC: Lower is better, so 'down' direction = 'good' trend
      // This is important - for response time, going down is positive!
      avgResponseTime: {
        label: 'Avg Response Time',
        value: currentInquiries.avgResponseMinutes,
        formattedValue: this.formatMinutes(currentInquiries.avgResponseMinutes),
        ...responseTimeComparison,
        // Lower response time is better
        trend:
          responseTimeComparison.direction === 'down'
            ? ('good' as const)
            : responseTimeComparison.direction === 'up'
              ? ('bad' as const)
              : ('neutral' as const),
      },
      // Total Revenue - Revenue attributed to marketing efforts
      // Currency formatted in ZAR (South African Rand) with 'k' suffix for thousands
      totalRevenue: {
        label: 'Marketing Revenue',
        value: currentROI.revenue.totalDealValue,
        formattedValue: `R${(currentROI.revenue.totalDealValue / 1000).toFixed(0)}k`,
        ...revenueComparison,
        trend:
          revenueComparison.direction === 'up'
            ? ('good' as const)
            : revenueComparison.direction === 'down'
              ? ('bad' as const)
              : ('neutral' as const),
      },
      // AI Cost - Cost of AI services (no comparison available)
      // Displayed in USD, trend is always neutral as we don't compare costs
      aiCost: {
        label: 'AI Cost',
        value: aiUsage.totalCostUsd,
        formattedValue: `$${aiUsage.totalCostUsd.toFixed(2)}`,
        change: 0,
        changePercentage: 0,
        direction: 'stable' as const,
        trend: 'neutral' as const,
      },
    }

    // Build funnel summary
    // Shows the first 5 stages of the sales funnel with conversion rates
    // Identifies the bottleneck stage where most drop-off occurs
    const funnelSummary = {
      stages: funnel.stages.slice(0, 5).map((s) => ({
        label: s.label,
        count: s.count,
        percentage: s.conversionRate,
      })),
      // Find the human-readable label for the bottleneck stage
      bottleneck: funnel.bottleneckStage
        ? funnel.stages.find((s) => s.stage === funnel.bottleneckStage)?.label || null
        : null,
      overallConversion: funnel.overallConversionRate,
    }

    // Top performers - highlight best campaigns, sources, and sales reps
    // Useful for executives to recognize success and replicate patterns
    const topPerformers = {
      // Top 3 campaigns ranked by open rate (already sorted by aggregator)
      campaigns: topCampaigns.map((c) => ({
        name: c.campaignName,
        metric: c.openRate,
        metricLabel: 'Open Rate',
      })),
      // Top 3 lead sources ranked by conversion rate
      // Sorted here since aggregator returns all sources
      sources: inquiriesBySource
        .sort((a, b) => b.conversionRate - a.conversionRate)
        .slice(0, 3)
        .map((s) => ({
          name: s.source,
          metric: s.conversionRate,
          metricLabel: 'Conversion',
        })),
      // Top 3 sales reps ranked by conversion rate
      reps: repPerformance
        .sort((a, b) => b.conversionRate - a.conversionRate)
        .slice(0, 3)
        .map((r) => ({
          name: r.userName,
          metric: r.conversionRate,
          metricLabel: 'Conversion',
        })),
    }

    // Generate alerts based on metric thresholds
    // These provide actionable insights for executives
    const alerts = this.generateAlerts(currentInquiries, currentCampaigns, funnel)

    // Return the complete dashboard data structure
    return {
      period: {
        start: new Date(dateRange.start).toISOString(),
        end: new Date(dateRange.end).toISOString(),
        label: this.formatPeriodLabel(dateRange),
      },
      kpis,
      funnelSummary,
      topPerformers,
      alerts,
    }
  }

  /**
   * formatMinutes - Convert minutes to human-readable duration string
   *
   * Formats minute values into readable strings:
   * - Under 60 minutes: "45m"
   * - 60 or more: "2h 15m" or "2h" (if no remainder)
   *
   * @param minutes - Number of minutes to format
   * @returns Human-readable duration string
   *
   * @example
   * formatMinutes(45) // "45m"
   * formatMinutes(90) // "1h 30m"
   * formatMinutes(120) // "2h"
   */
  private formatMinutes(minutes: number): string {
    if (minutes < 60) {
      return `${Math.round(minutes)}m`
    }
    const hours = Math.floor(minutes / 60)
    const mins = Math.round(minutes % 60)
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`
  }

  /**
   * formatPeriodLabel - Generate human-readable label for a date range
   *
   * Converts date ranges into user-friendly descriptions:
   * - 1 day: "Today"
   * - 7 days: "Last 7 Days"
   * - 30 days: "Last 30 Days"
   * - 90 days: "Last Quarter"
   * - Other: "2024/01/15 - 2024/02/15" (South African date format)
   *
   * @param dateRange - The date range to format
   * @returns Human-readable period description
   */
  private formatPeriodLabel(dateRange: DateRange): string {
    const start = new Date(dateRange.start)
    const end = new Date(dateRange.end)
    // Calculate the number of days in the range
    const days = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))

    // Return descriptive labels for common periods
    if (days <= 1) return 'Today'
    if (days <= 7) return 'Last 7 Days'
    if (days <= 30) return 'Last 30 Days'
    if (days <= 90) return 'Last Quarter'
    // For custom ranges, show the actual dates in South African format
    return `${start.toLocaleDateString('en-ZA')} - ${end.toLocaleDateString('en-ZA')}`
  }

  /**
   * generateAlerts - Create intelligent alerts based on metric thresholds
   *
   * Analyzes current metrics against predefined thresholds and generates
   * contextual alerts for executives. Alerts are categorized as:
   * - warning: Metrics that need attention (red/amber in UI)
   * - info: Informational insights (blue in UI)
   * - success: Positive achievements (green in UI)
   *
   * Alert thresholds:
   * - Response time > 60 min: Warning
   * - Conversion rate < 5% (with 10+ leads): Warning
   * - Email bounce rate > 5%: Warning
   * - Unsubscribe rate > 1%: Warning
   * - Funnel bottleneck detected: Info
   * - Response time < 15 min (with 10+ leads): Success
   * - Conversion rate > 15%: Success
   *
   * @param inquiries - Inquiry metrics (response time, conversion, count)
   * @param campaigns - Campaign metrics (bounce rate, unsubscribe rate)
   * @param funnel - Funnel analysis (bottleneck, overall conversion)
   * @returns Array of alert objects with type and message
   */
  private generateAlerts(
    inquiries: { avgResponseMinutes: number; conversionRate: number; total: number },
    campaigns: { bounceRate: number; unsubscribeRate: number },
    funnel: { bottleneckStage: string | null; overallConversionRate: number }
  ): Array<{ type: 'warning' | 'info' | 'success'; message: string }> {
    const alerts: Array<{ type: 'warning' | 'info' | 'success'; message: string }> = []

    // Response time alert - warn if average response exceeds 1 hour
    // Fast response times are critical in automotive sales
    if (inquiries.avgResponseMinutes > 60) {
      alerts.push({
        type: 'warning',
        message: `Average response time is ${this.formatMinutes(inquiries.avgResponseMinutes)}. Consider improving response speed.`,
      })
    }

    // Low conversion rate alert - only meaningful with sufficient lead volume
    // Threshold of 5% is industry benchmark; 10 leads minimum for statistical relevance
    if (inquiries.conversionRate < 5 && inquiries.total > 10) {
      alerts.push({
        type: 'warning',
        message: `Conversion rate is ${inquiries.conversionRate.toFixed(1)}%. Review lead qualification process.`,
      })
    }

    // High bounce rate alert - indicates email list quality issues
    // >5% bounce rate can damage sender reputation
    if (campaigns.bounceRate > 5) {
      alerts.push({
        type: 'warning',
        message: `Email bounce rate is ${campaigns.bounceRate.toFixed(1)}%. Clean your email lists.`,
      })
    }

    // High unsubscribe rate alert - indicates content/frequency issues
    // >1% suggests recipients aren't finding value in communications
    if (campaigns.unsubscribeRate > 1) {
      alerts.push({
        type: 'warning',
        message: `Unsubscribe rate is ${campaigns.unsubscribeRate.toFixed(1)}%. Review campaign frequency and targeting.`,
      })
    }

    // Funnel bottleneck alert - help executives focus optimization efforts
    // The bottleneck is where the largest drop-off in conversion occurs
    if (funnel.bottleneckStage) {
      alerts.push({
        type: 'info',
        message: `Funnel bottleneck detected at "${funnel.bottleneckStage}". Focus optimization here.`,
      })
    }

    // Success alerts - recognize positive achievements
    // These help maintain team morale and identify best practices

    // Fast response time success - under 15 minutes is excellent
    // Only show if there's meaningful volume (10+ inquiries)
    if (inquiries.avgResponseMinutes < 15 && inquiries.total > 10) {
      alerts.push({
        type: 'success',
        message: 'Excellent response time! Keep up the great work.',
      })
    }

    // High conversion rate success - 15%+ is outstanding in automotive
    if (inquiries.conversionRate > 15) {
      alerts.push({
        type: 'success',
        message: 'Outstanding conversion rate! Your leads are converting well.',
      })
    }

    return alerts
  }
}

// Export singleton instance
// Singleton pattern ensures consistent behavior across the application
// No state is stored between calls, making it safe to share
export const executiveDashboard = new ExecutiveDashboard()
