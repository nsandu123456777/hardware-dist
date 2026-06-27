/**
 * Analytics Service
 * Central service for all analytics operations
 */

import { BaseService, type TenantContext } from '../services/base.service.js'
import type { DateRange, Dimension, Granularity, MetricType } from './analytics.schema.js'

// Aggregators
import { campaignAggregator, type CampaignMetrics } from './aggregators/campaign-aggregator.js'
import { inquiryAggregator, type InquiryMetrics } from './aggregators/inquiry-aggregator.js'
import { insightAggregator, type InsightMetrics, type AIUsageMetrics } from './aggregators/insight-aggregator.js'

// Engines
import { funnelEngine, type FunnelAnalysis, FUNNEL_STAGES } from './engines/funnel-engine.js'
import { roiCalculator, type ROIMetrics, type ChannelROI } from './engines/roi-calculator.js'

// Dashboards
import { executiveDashboard, type ExecutiveDashboardData } from './dashboards/executive-dashboard.js'

// Optimization
import { aiRecommendations, type RecommendationResult } from './optimization/ai-recommendations.js'
import { feedbackLoop, type FeedbackSummary, type FeedbackEvent } from './optimization/feedback-loop.js'

// Reports
import { reportGenerator, type GeneratedReport } from './reports/report-generator.js'
import { reportScheduler, type ReportSchedule, type CreateScheduleInput } from './reports/report-scheduler.js'
import { reportTemplates, getSchedulableTemplates, type ReportTemplate } from './reports/report-templates.js'

/**
 * Analytics service
 *
 * Central service for all marketing analytics operations including:
 * - Campaign performance metrics
 * - Inquiry/lead analytics
 * - Insight generation tracking
 * - Funnel analysis
 * - ROI calculations
 * - Dashboard aggregation
 * - Report generation and scheduling
 */
export class AnalyticsService extends BaseService {
  constructor() {
    super('AnalyticsService')
  }

  // ==========================================
  // Campaign Analytics
  // ==========================================

  /**
   * Get campaign performance metrics
   */
  async getCampaignMetrics(dateRange: DateRange, ctx: TenantContext): Promise<CampaignMetrics> {
    return campaignAggregator.getMetrics(dateRange, ctx)
  }

  /**
   * Get campaign metrics over time
   */
  async getCampaignTimeSeries(dateRange: DateRange, ctx: TenantContext, granularity: Granularity = 'day') {
    return campaignAggregator.getTimeSeries(dateRange, ctx, granularity)
  }

  /**
   * Get top performing campaigns
   */
  async getTopCampaigns(
    dateRange: DateRange,
    ctx: TenantContext,
    metric: 'openRate' | 'clickRate' | 'sent' = 'openRate',
    limit: number = 10
  ) {
    return campaignAggregator.getTopCampaigns(dateRange, ctx, metric, limit)
  }

  // ==========================================
  // Inquiry Analytics
  // ==========================================

  /**
   * Get inquiry performance metrics
   */
  async getInquiryMetrics(dateRange: DateRange, ctx: TenantContext): Promise<InquiryMetrics> {
    return inquiryAggregator.getMetrics(dateRange, ctx)
  }

  /**
   * Get inquiry metrics over time
   */
  async getInquiryTimeSeries(dateRange: DateRange, ctx: TenantContext, granularity: Granularity = 'day') {
    return inquiryAggregator.getTimeSeries(dateRange, ctx, granularity)
  }

  /**
   * Get inquiries by source
   */
  async getInquiriesBySource(dateRange: DateRange, ctx: TenantContext) {
    return inquiryAggregator.getBySource(dateRange, ctx)
  }

  /**
   * Get inquiries by intent
   */
  async getInquiriesByIntent(dateRange: DateRange, ctx: TenantContext) {
    return inquiryAggregator.getByIntent(dateRange, ctx)
  }

  /**
   * Get inquiries by branch
   */
  async getInquiriesByBranch(dateRange: DateRange, ctx: TenantContext) {
    return inquiryAggregator.getByBranch(dateRange, ctx)
  }

  /**
   * Get sales rep performance
   */
  async getSalesRepPerformance(dateRange: DateRange, ctx: TenantContext) {
    return inquiryAggregator.getSalesRepPerformance(dateRange, ctx)
  }

  // ==========================================
  // Insight Analytics
  // ==========================================

  /**
   * Get insight generation metrics
   */
  async getInsightMetrics(dateRange: DateRange, ctx: TenantContext): Promise<InsightMetrics> {
    return insightAggregator.getMetrics(dateRange, ctx)
  }

  /**
   * Get AI usage metrics
   */
  async getAIUsageMetrics(dateRange: DateRange, ctx: TenantContext): Promise<AIUsageMetrics> {
    return insightAggregator.getAIUsageMetrics(dateRange, ctx)
  }

  /**
   * Get insights by type
   */
  async getInsightsByType(dateRange: DateRange, ctx: TenantContext) {
    return insightAggregator.getByType(dateRange, ctx)
  }

  // ==========================================
  // Funnel Analytics
  // ==========================================

  /**
   * Analyze marketing funnel
   */
  async analyzeFunnel(dateRange: DateRange, ctx: TenantContext): Promise<FunnelAnalysis> {
    return funnelEngine.analyzeFunnel(dateRange, ctx)
  }

  /**
   * Get funnel by source
   */
  async getFunnelBySource(dateRange: DateRange, ctx: TenantContext, source: string) {
    return funnelEngine.analyzeFunnelBySource(dateRange, ctx, source)
  }

  /**
   * Compare funnels between periods
   */
  async compareFunnels(currentRange: DateRange, previousRange: DateRange, ctx: TenantContext) {
    return funnelEngine.compareFunnels(currentRange, previousRange, ctx)
  }

  /**
   * Get available funnel stages
   */
  getFunnelStages() {
    return FUNNEL_STAGES
  }

  // ==========================================
  // ROI Analytics
  // ==========================================

  /**
   * Calculate overall ROI
   */
  async calculateROI(dateRange: DateRange, ctx: TenantContext): Promise<ROIMetrics> {
    return roiCalculator.calculateROI(dateRange, ctx)
  }

  /**
   * Calculate ROI by channel
   */
  async calculateROIByChannel(dateRange: DateRange, ctx: TenantContext): Promise<ChannelROI[]> {
    return roiCalculator.calculateROIByChannel(dateRange, ctx)
  }

  /**
   * Calculate campaign-level ROI
   */
  async calculateCampaignROI(dateRange: DateRange, ctx: TenantContext) {
    return roiCalculator.calculateCampaignROI(dateRange, ctx)
  }

  // ==========================================
  // Dashboards
  // ==========================================

  /**
   * Get executive dashboard data
   */
  async getExecutiveDashboard(dateRange: DateRange, ctx: TenantContext): Promise<ExecutiveDashboardData> {
    return executiveDashboard.getDashboard(dateRange, ctx)
  }

  // ==========================================
  // Optimization
  // ==========================================

  /**
   * Get AI-powered recommendations
   */
  async getRecommendations(dateRange: DateRange, ctx: TenantContext): Promise<RecommendationResult> {
    return aiRecommendations.generateRecommendations(dateRange, ctx)
  }

  /**
   * Record feedback event
   */
  async recordFeedback(event: FeedbackEvent, ctx: TenantContext): Promise<void> {
    return feedbackLoop.recordFeedback(event, ctx)
  }

  /**
   * Record campaign result feedback
   */
  async recordCampaignFeedback(
    campaignId: string,
    metrics: Parameters<typeof feedbackLoop.recordCampaignResult>[1],
    campaignContext: Parameters<typeof feedbackLoop.recordCampaignResult>[2],
    ctx: TenantContext
  ): Promise<void> {
    return feedbackLoop.recordCampaignResult(campaignId, metrics, campaignContext, ctx)
  }

  /**
   * Record inquiry outcome feedback
   */
  async recordInquiryFeedback(
    inquiryId: string,
    outcome: Parameters<typeof feedbackLoop.recordInquiryOutcome>[1],
    inquiryContext: Parameters<typeof feedbackLoop.recordInquiryOutcome>[2],
    ctx: TenantContext
  ): Promise<void> {
    return feedbackLoop.recordInquiryOutcome(inquiryId, outcome, inquiryContext, ctx)
  }

  /**
   * Analyze feedback patterns
   */
  async analyzeFeedback(
    ctx: TenantContext,
    options?: { type?: FeedbackEvent['type']; daysBack?: number }
  ): Promise<FeedbackSummary> {
    return feedbackLoop.analyzeFeedback(ctx, options)
  }

  /**
   * Get optimization suggestions
   */
  async getOptimizationSuggestions(ctx: TenantContext) {
    return feedbackLoop.getOptimizationSuggestions(ctx)
  }

  // ==========================================
  // Reports
  // ==========================================

  /**
   * Generate a report
   */
  async generateReport(
    templateId: string,
    dateRange: DateRange,
    ctx: TenantContext,
    options?: { customSections?: string[]; branchFilter?: string }
  ): Promise<GeneratedReport> {
    return reportGenerator.generateReport(templateId, dateRange, ctx, options)
  }

  /**
   * Get historical reports
   */
  async getReports(ctx: TenantContext, options?: { templateId?: string; limit?: number }) {
    return reportGenerator.getReports(ctx, options)
  }

  /**
   * Get a specific report
   */
  async getReport(reportId: string, ctx: TenantContext): Promise<GeneratedReport | null> {
    return reportGenerator.getReport(reportId, ctx)
  }

  /**
   * Get available report templates
   */
  getReportTemplates(): ReportTemplate[] {
    return Object.values(reportTemplates)
  }

  /**
   * Get schedulable report templates
   */
  getSchedulableTemplates(): ReportTemplate[] {
    return getSchedulableTemplates()
  }

  // ==========================================
  // Report Scheduling
  // ==========================================

  /**
   * Create a report schedule
   */
  async createReportSchedule(input: CreateScheduleInput, ctx: TenantContext): Promise<ReportSchedule> {
    return reportScheduler.createSchedule(input, ctx)
  }

  /**
   * Update a report schedule
   */
  async updateReportSchedule(
    scheduleId: string,
    updates: Partial<CreateScheduleInput> & { isActive?: boolean },
    ctx: TenantContext
  ): Promise<ReportSchedule> {
    return reportScheduler.updateSchedule(scheduleId, updates, ctx)
  }

  /**
   * Delete a report schedule
   */
  async deleteReportSchedule(scheduleId: string, ctx: TenantContext): Promise<void> {
    return reportScheduler.deleteSchedule(scheduleId, ctx)
  }

  /**
   * Get all report schedules
   */
  async getReportSchedules(ctx: TenantContext): Promise<ReportSchedule[]> {
    return reportScheduler.getSchedules(ctx)
  }

  /**
   * Get a specific report schedule
   */
  async getReportSchedule(scheduleId: string, ctx: TenantContext): Promise<ReportSchedule | null> {
    return reportScheduler.getSchedule(scheduleId, ctx)
  }

  // ==========================================
  // Combined/Custom Queries
  // ==========================================

  /**
   * Get comprehensive analytics snapshot
   */
  async getAnalyticsSnapshot(
    dateRange: DateRange,
    ctx: TenantContext
  ): Promise<{
    campaigns: CampaignMetrics
    inquiries: InquiryMetrics
    insights: InsightMetrics
    roi: ROIMetrics
    funnel: FunnelAnalysis
  }> {
    const [campaigns, inquiries, insights, roi, funnel] = await Promise.all([
      this.getCampaignMetrics(dateRange, ctx),
      this.getInquiryMetrics(dateRange, ctx),
      this.getInsightMetrics(dateRange, ctx),
      this.calculateROI(dateRange, ctx),
      this.analyzeFunnel(dateRange, ctx),
    ])

    return { campaigns, inquiries, insights, roi, funnel }
  }

  /**
   * Get metrics by dimension
   */
  async getMetricsByDimension(
    dateRange: DateRange,
    dimension: Dimension,
    ctx: TenantContext
  ): Promise<Array<{ label: string; value: number; secondaryValue?: number }>> {
    switch (dimension) {
      case 'source': {
        const bySource = await this.getInquiriesBySource(dateRange, ctx)
        return bySource.map((s) => ({
          label: s.source,
          value: s.count,
          secondaryValue: s.conversionRate,
        }))
      }

      case 'intent': {
        const byIntent = await this.getInquiriesByIntent(dateRange, ctx)
        return byIntent.map((i) => ({
          label: i.intent,
          value: i.count,
          secondaryValue: i.conversionRate,
        }))
      }

      case 'branch': {
        const byBranch = await this.getInquiriesByBranch(dateRange, ctx)
        return byBranch.map((b) => ({
          label: b.branchName,
          value: b.count,
          secondaryValue: b.conversionRate,
        }))
      }

      case 'sales_rep': {
        const byRep = await this.getSalesRepPerformance(dateRange, ctx)
        return byRep.map((r) => ({
          label: r.userName,
          value: r.assigned,
          secondaryValue: r.conversionRate,
        }))
      }

      case 'campaign': {
        const campaigns = await this.getTopCampaigns(dateRange, ctx, 'sent', 20)
        return campaigns.map((c) => ({
          label: c.campaignName,
          value: c.sent,
          secondaryValue: c.openRate,
        }))
      }

      default:
        return []
    }
  }
}

// Export singleton
export const analyticsService = new AnalyticsService()
