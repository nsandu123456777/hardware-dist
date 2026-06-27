/**
 * Report Generator
 * Generate reports from templates with real data
 */

import { prisma } from '../../../../../config/database.js'
import { logger } from '../../../../../utils/logger.js'
import type { TenantContext } from '../../services/base.service.js'
import type { DateRange } from '../analytics.schema.js'
import { reportTemplates, type ReportTemplate, type ReportSection } from './report-templates.js'
import { executiveDashboard } from '../dashboards/executive-dashboard.js'
import { campaignAggregator } from '../aggregators/campaign-aggregator.js'
import { inquiryAggregator } from '../aggregators/inquiry-aggregator.js'
import { insightAggregator } from '../aggregators/insight-aggregator.js'
import { funnelEngine } from '../engines/funnel-engine.js'
import { roiCalculator } from '../engines/roi-calculator.js'
import { aiRecommendations } from '../optimization/ai-recommendations.js'

export interface GeneratedReport {
  id: string
  templateId: string
  templateName: string
  generatedAt: Date
  dateRange: DateRange
  sections: GeneratedSection[]
  metadata: {
    tenantId: string
    branchId?: string
    generationTimeMs: number
  }
}

export interface GeneratedSection {
  id: string
  title: string
  type: ReportSection['type']
  data: unknown
  error?: string
}

/**
 * Report generator
 */
export class ReportGenerator {
  /**
   * Generate a report from template
   */
  async generateReport(
    templateId: string,
    dateRange: DateRange,
    ctx: TenantContext,
    options?: {
      customSections?: string[]
      branchFilter?: string
    }
  ): Promise<GeneratedReport> {
    const startTime = Date.now()
    const template = reportTemplates[templateId]

    if (!template) {
      throw new Error(`Report template not found: ${templateId}`)
    }

    logger.info({ templateId, dateRange, tenantId: ctx.tenantId }, 'Generating report')

    // Filter sections if specified
    const sectionsToGenerate = options?.customSections
      ? template.sections.filter((s) => options.customSections!.includes(s.id))
      : template.sections

    // Generate each section
    const sections = await Promise.all(
      sectionsToGenerate.map((section) => this.generateSection(section, dateRange, ctx))
    )

    const report: GeneratedReport = {
      id: `report_${Date.now()}_${Math.random().toString(36).substring(7)}`,
      templateId,
      templateName: template.name,
      generatedAt: new Date(),
      dateRange,
      sections,
      metadata: {
        tenantId: ctx.tenantId,
        branchId: ctx.branchId,
        generationTimeMs: Date.now() - startTime,
      },
    }

    // Store report in database
    await this.storeReport(report, ctx)

    logger.info(
      { reportId: report.id, templateId, generationTimeMs: report.metadata.generationTimeMs },
      'Report generated successfully'
    )

    return report
  }

  /**
   * Generate a single section
   */
  private async generateSection(
    section: ReportSection,
    dateRange: DateRange,
    ctx: TenantContext
  ): Promise<GeneratedSection> {
    try {
      const data = await this.getSectionData(section, dateRange, ctx)
      return {
        id: section.id,
        title: section.title,
        type: section.type,
        data,
      }
    } catch (error) {
      logger.error({ err: error, sectionId: section.id }, 'Failed to generate report section')
      return {
        id: section.id,
        title: section.title,
        type: section.type,
        data: null,
        error: error instanceof Error ? error.message : 'Unknown error',
      }
    }
  }

  /**
   * Get data for a section based on its type and metrics
   */
  private async getSectionData(section: ReportSection, dateRange: DateRange, ctx: TenantContext): Promise<unknown> {
    const config = section.config || {}

    switch (section.type) {
      case 'kpi':
        return this.getKPIData(section.metrics || [], dateRange, ctx, config)

      case 'chart':
        return this.getChartData(section.metrics || [], section.dimensions, dateRange, ctx, config)

      case 'table':
        return this.getTableData(section.metrics || [], section.dimensions || [], dateRange, ctx, config)

      case 'funnel':
        return this.getFunnelData(dateRange, ctx, config)

      case 'text':
        return this.getTextData(dateRange, ctx, config)

      default:
        return null
    }
  }

  /**
   * Get KPI data
   */
  private async getKPIData(
    metrics: string[],
    dateRange: DateRange,
    ctx: TenantContext,
    config: Record<string, unknown>
  ): Promise<Record<string, { value: number; formatted: string; change?: number }>> {
    const dashboard = await executiveDashboard.getDashboard(dateRange, ctx)
    const roi = await roiCalculator.calculateROI(dateRange, ctx)
    const campaigns = await campaignAggregator.getMetrics(dateRange, ctx)
    const inquiries = await inquiryAggregator.getMetrics(dateRange, ctx)

    const kpiMap: Record<string, { value: number; formatted: string; change?: number }> = {}

    for (const metric of metrics) {
      switch (metric) {
        case 'roi_percentage':
          kpiMap[metric] = {
            value: roi.roiPercentage,
            formatted: `${roi.roiPercentage.toFixed(1)}%`,
            change: dashboard.kpis.roi.changePercentage,
          }
          break

        case 'total_inquiries':
          kpiMap[metric] = {
            value: inquiries.total,
            formatted: inquiries.total.toLocaleString(),
            change: dashboard.kpis.totalLeads.changePercentage,
          }
          break

        case 'conversion_rate':
          kpiMap[metric] = {
            value: inquiries.conversionRate,
            formatted: `${inquiries.conversionRate.toFixed(1)}%`,
            change: dashboard.kpis.conversionRate.changePercentage,
          }
          break

        case 'avg_response_time':
          kpiMap[metric] = {
            value: inquiries.avgResponseMinutes,
            formatted: this.formatMinutes(inquiries.avgResponseMinutes),
            change: dashboard.kpis.avgResponseTime.changePercentage,
          }
          break

        case 'revenue_from_marketing':
          kpiMap[metric] = {
            value: roi.revenue.totalDealValue,
            formatted: `R${(roi.revenue.totalDealValue / 1000).toFixed(0)}k`,
            change: dashboard.kpis.totalRevenue.changePercentage,
          }
          break

        case 'total_costs':
          kpiMap[metric] = {
            value: roi.costs.totalCosts,
            formatted: `R${roi.costs.totalCosts.toFixed(2)}`,
          }
          break

        case 'cost_per_lead':
          kpiMap[metric] = {
            value: roi.costPerLead,
            formatted: `R${roi.costPerLead.toFixed(2)}`,
          }
          break

        case 'cost_per_deal':
          kpiMap[metric] = {
            value: roi.costPerDeal,
            formatted: `R${roi.costPerDeal.toFixed(2)}`,
          }
          break

        case 'revenue_per_lead':
          kpiMap[metric] = {
            value: roi.revenuePerLead,
            formatted: `R${roi.revenuePerLead.toFixed(2)}`,
          }
          break

        case 'campaigns_sent':
          kpiMap[metric] = {
            value: campaigns.campaigns,
            formatted: campaigns.campaigns.toString(),
          }
          break

        case 'emails_delivered':
          kpiMap[metric] = {
            value: campaigns.delivered,
            formatted: campaigns.delivered.toLocaleString(),
          }
          break

        case 'open_rate':
          kpiMap[metric] = {
            value: campaigns.openRate,
            formatted: `${campaigns.openRate.toFixed(1)}%`,
          }
          break

        case 'click_rate':
          kpiMap[metric] = {
            value: campaigns.clickRate,
            formatted: `${campaigns.clickRate.toFixed(1)}%`,
          }
          break

        case 'response_rate':
          kpiMap[metric] = {
            value: inquiries.responseRate,
            formatted: `${inquiries.responseRate.toFixed(1)}%`,
          }
          break

        case 'inquiries_converted':
          kpiMap[metric] = {
            value: inquiries.converted,
            formatted: inquiries.converted.toString(),
          }
          break

        case 'delivery_rate':
          kpiMap[metric] = {
            value: campaigns.deliveryRate,
            formatted: `${campaigns.deliveryRate.toFixed(1)}%`,
          }
          break

        case 'bounce_rate':
          kpiMap[metric] = {
            value: campaigns.bounceRate,
            formatted: `${campaigns.bounceRate.toFixed(1)}%`,
          }
          break

        case 'unsubscribe_rate':
          kpiMap[metric] = {
            value: campaigns.unsubscribeRate,
            formatted: `${campaigns.unsubscribeRate.toFixed(1)}%`,
          }
          break
      }
    }

    return kpiMap
  }

  /**
   * Get chart data
   */
  private async getChartData(
    metrics: string[],
    dimensions: string[] | undefined,
    dateRange: DateRange,
    ctx: TenantContext,
    config: Record<string, unknown>
  ): Promise<{
    chartType: string
    labels: string[]
    datasets: Array<{ label: string; data: number[] }>
  }> {
    const chartType = (config.chartType as string) || 'line'

    if (dimensions && dimensions.length > 0) {
      // Dimensional chart (e.g., by source, by branch)
      return this.getDimensionalChartData(metrics, dimensions[0], dateRange, ctx, chartType)
    }

    // Time series chart
    return this.getTimeSeriesChartData(metrics, dateRange, ctx, chartType)
  }

  /**
   * Get dimensional chart data
   */
  private async getDimensionalChartData(
    metrics: string[],
    dimension: string,
    dateRange: DateRange,
    ctx: TenantContext,
    chartType: string
  ): Promise<{
    chartType: string
    labels: string[]
    datasets: Array<{ label: string; data: number[] }>
  }> {
    let data: Array<{ label: string; values: Record<string, number> }> = []

    if (dimension === 'source') {
      const bySource = await inquiryAggregator.getBySource(dateRange, ctx)
      data = bySource.map((s) => ({
        label: s.source,
        values: {
          total_inquiries: s.count,
          conversion_rate: s.conversionRate,
        },
      }))
    } else if (dimension === 'campaign') {
      const topCampaigns = await campaignAggregator.getTopCampaigns(dateRange, ctx, 'openRate', 10)
      data = topCampaigns.map((c) => ({
        label: c.campaignName,
        values: {
          open_rate: c.openRate,
          click_rate: c.clickRate,
          emails_sent: c.sent,
        },
      }))
    } else if (dimension === 'branch') {
      const byBranch = await inquiryAggregator.getByBranch(dateRange, ctx)
      data = byBranch.map((b) => ({
        label: b.branchName,
        values: {
          total_inquiries: b.count,
          conversion_rate: b.conversionRate,
        },
      }))
    }

    const labels = data.map((d) => d.label)
    const datasets = metrics.map((metric) => ({
      label: this.formatMetricLabel(metric),
      data: data.map((d) => d.values[metric] || 0),
    }))

    return { chartType, labels, datasets }
  }

  /**
   * Get time series chart data
   */
  private async getTimeSeriesChartData(
    metrics: string[],
    dateRange: DateRange,
    ctx: TenantContext,
    chartType: string
  ): Promise<{
    chartType: string
    labels: string[]
    datasets: Array<{ label: string; data: number[] }>
  }> {
    const timeSeries = await inquiryAggregator.getTimeSeries(dateRange, ctx, 'day')

    const labels = timeSeries.map((t) =>
      new Date(t.period).toLocaleDateString('en-ZA', { month: 'short', day: 'numeric' })
    )

    const datasets = metrics.map((metric) => ({
      label: this.formatMetricLabel(metric),
      data: timeSeries.map((t) => {
        if (metric === 'total_inquiries') return t.count
        if (metric === 'inquiries_converted') return t.converted
        if (metric === 'conversion_rate') return t.conversionRate
        return 0
      }),
    }))

    return { chartType, labels, datasets }
  }

  /**
   * Get table data
   */
  private async getTableData(
    metrics: string[],
    dimensions: string[],
    dateRange: DateRange,
    ctx: TenantContext,
    config: Record<string, unknown>
  ): Promise<{
    columns: Array<{ key: string; label: string }>
    rows: Array<Record<string, unknown>>
  }> {
    const limit = (config.limit as number) || 10
    const sortBy = config.sortBy as string
    const sortDirection = (config.sortDirection as 'asc' | 'desc') || 'desc'

    const columns = [
      ...dimensions.map((d) => ({ key: d, label: this.formatDimensionLabel(d) })),
      ...metrics.map((m) => ({ key: m, label: this.formatMetricLabel(m) })),
    ]

    let rows: Array<Record<string, unknown>> = []

    // Get data based on primary dimension
    const primaryDimension = dimensions[0]

    if (primaryDimension === 'source') {
      const bySource = await inquiryAggregator.getBySource(dateRange, ctx)
      rows = bySource.map((s) => ({
        source: s.source,
        total_inquiries: s.count,
        conversion_rate: s.conversionRate,
        avg_response_time: s.avgResponseMinutes,
      }))
    } else if (primaryDimension === 'campaign') {
      const topCampaigns = await campaignAggregator.getTopCampaigns(dateRange, ctx, 'sent', limit)
      rows = topCampaigns.map((c) => ({
        campaign: c.campaignName,
        emails_sent: c.sent,
        open_rate: c.openRate,
        click_rate: c.clickRate,
        unsubscribe_rate: c.unsubscribeRate,
      }))
    } else if (primaryDimension === 'sales_rep') {
      const repPerformance = await inquiryAggregator.getSalesRepPerformance(dateRange, ctx)
      rows = repPerformance.map((r) => ({
        sales_rep: r.userName,
        inquiries_handled: r.assigned,
        conversion_rate: r.conversionRate,
        avg_response_time: r.avgResponseMinutes,
      }))
    } else if (primaryDimension === 'intent') {
      const byIntent = await inquiryAggregator.getByIntent(dateRange, ctx)
      rows = byIntent.map((i) => ({
        intent: i.intent,
        total_inquiries: i.count,
        conversion_rate: i.conversionRate,
      }))
    }

    // Sort rows
    if (sortBy && rows.length > 0) {
      rows.sort((a, b) => {
        const aVal = (a[sortBy] as number) || 0
        const bVal = (b[sortBy] as number) || 0
        return sortDirection === 'desc' ? bVal - aVal : aVal - bVal
      })
    }

    // Limit rows
    rows = rows.slice(0, limit)

    return { columns, rows }
  }

  /**
   * Get funnel data
   */
  private async getFunnelData(
    dateRange: DateRange,
    ctx: TenantContext,
    config: Record<string, unknown>
  ): Promise<{
    stages: Array<{ label: string; count: number; percentage: number; dropoff: number }>
    bottleneck: string | null
    overallConversion: number
  }> {
    const funnel = await funnelEngine.analyzeFunnel(dateRange, ctx)

    return {
      stages: funnel.stages.map((s) => ({
        label: s.label,
        count: s.count,
        percentage: s.conversionRate,
        dropoff: s.dropoff,
      })),
      bottleneck: funnel.bottleneckStage
        ? funnel.stages.find((s) => s.stage === funnel.bottleneckStage)?.label || null
        : null,
      overallConversion: funnel.overallConversionRate,
    }
  }

  /**
   * Get text/content data (alerts, recommendations)
   */
  private async getTextData(
    dateRange: DateRange,
    ctx: TenantContext,
    config: Record<string, unknown>
  ): Promise<{
    alerts?: Array<{ type: string; message: string }>
    recommendations?: Array<{ title: string; description: string }>
  }> {
    const result: {
      alerts?: Array<{ type: string; message: string }>
      recommendations?: Array<{ title: string; description: string }>
    } = {}

    if (config.showAlerts) {
      const dashboard = await executiveDashboard.getDashboard(dateRange, ctx)
      result.alerts = dashboard.alerts
    }

    if (config.showRecommendations) {
      const maxItems = (config.maxItems as number) || 5
      const recs = await aiRecommendations.generateRecommendations(dateRange, ctx)
      result.recommendations = recs.recommendations.slice(0, maxItems).map((r) => ({
        title: r.title,
        description: r.description,
      }))
    }

    return result
  }

  /**
   * Store report in database
   */
  private async storeReport(report: GeneratedReport, ctx: TenantContext): Promise<void> {
    await prisma.marketingHubReport.create({
      data: {
        id: report.id,
        tenantId: ctx.tenantId,
        branchId: ctx.branchId,
        templateId: report.templateId,
        templateName: report.templateName,
        dateRange: {
          start: report.dateRange.start,
          end: report.dateRange.end,
        } as object,
        data: report.sections as object,
        generatedAt: report.generatedAt,
        generationTimeMs: report.metadata.generationTimeMs,
      },
    })
  }

  /**
   * Get historical reports
   */
  async getReports(
    ctx: TenantContext,
    options?: {
      templateId?: string
      limit?: number
    }
  ): Promise<
    Array<{
      id: string
      templateId: string
      templateName: string
      generatedAt: Date
    }>
  > {
    const reports = await prisma.marketingHubReport.findMany({
      where: {
        tenantId: ctx.tenantId,
        ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
        ...(options?.templateId ? { templateId: options.templateId } : {}),
      },
      select: {
        id: true,
        templateId: true,
        templateName: true,
        generatedAt: true,
      },
      orderBy: { generatedAt: 'desc' },
      take: options?.limit || 20,
    })

    return reports
  }

  /**
   * Get a specific report
   */
  async getReport(reportId: string, ctx: TenantContext): Promise<GeneratedReport | null> {
    const report = await prisma.marketingHubReport.findFirst({
      where: {
        id: reportId,
        tenantId: ctx.tenantId,
      },
    })

    if (!report) return null

    return {
      id: report.id,
      templateId: report.templateId,
      templateName: report.templateName,
      generatedAt: report.generatedAt,
      dateRange: report.dateRange as DateRange,
      sections: report.data as unknown as GeneratedSection[],
      metadata: {
        tenantId: report.tenantId,
        branchId: report.branchId || undefined,
        generationTimeMs: report.generationTimeMs,
      },
    }
  }

  // Helper methods
  private formatMinutes(minutes: number): string {
    if (minutes < 60) return `${Math.round(minutes)}m`
    const hours = Math.floor(minutes / 60)
    const mins = Math.round(minutes % 60)
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`
  }

  private formatMetricLabel(metric: string): string {
    const labels: Record<string, string> = {
      total_inquiries: 'Total Inquiries',
      inquiries_converted: 'Converted',
      conversion_rate: 'Conversion Rate',
      avg_response_time: 'Avg Response Time',
      roi_percentage: 'ROI',
      revenue_from_marketing: 'Revenue',
      total_costs: 'Total Costs',
      cost_per_lead: 'Cost per Lead',
      cost_per_deal: 'Cost per Deal',
      revenue_per_lead: 'Revenue per Lead',
      campaigns_sent: 'Campaigns',
      emails_sent: 'Emails Sent',
      emails_delivered: 'Delivered',
      open_rate: 'Open Rate',
      click_rate: 'Click Rate',
      bounce_rate: 'Bounce Rate',
      unsubscribe_rate: 'Unsubscribe Rate',
      response_rate: 'Response Rate',
      delivery_rate: 'Delivery Rate',
      inquiries_handled: 'Handled',
    }
    return labels[metric] || metric.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())
  }

  private formatDimensionLabel(dimension: string): string {
    const labels: Record<string, string> = {
      source: 'Source',
      campaign: 'Campaign',
      branch: 'Branch',
      sales_rep: 'Sales Rep',
      intent: 'Intent',
      channel: 'Channel',
      urgency: 'Urgency',
    }
    return labels[dimension] || dimension.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())
  }
}

// Export singleton
export const reportGenerator = new ReportGenerator()
