/**
 * Report Templates
 * Predefined report configurations
 */

import type { DateRange, Dimension, Granularity } from '../analytics.schema.js'

export interface ReportSection {
  id: string
  title: string
  type: 'kpi' | 'chart' | 'table' | 'funnel' | 'text'
  metrics?: string[]
  dimensions?: Dimension[]
  config?: Record<string, unknown>
}

export interface ReportTemplate {
  id: string
  name: string
  description: string
  category: 'executive' | 'campaign' | 'inquiry' | 'roi' | 'custom'
  sections: ReportSection[]
  defaultDateRange: 'last_7_days' | 'last_30_days' | 'last_quarter' | 'custom'
  defaultGranularity: Granularity
  schedulable: boolean
}

/**
 * Executive Summary Report
 */
export const executiveSummaryTemplate: ReportTemplate = {
  id: 'executive_summary',
  name: 'Executive Summary',
  description: 'High-level overview of marketing performance for leadership',
  category: 'executive',
  sections: [
    {
      id: 'key_metrics',
      title: 'Key Performance Indicators',
      type: 'kpi',
      metrics: ['roi_percentage', 'total_inquiries', 'conversion_rate', 'avg_response_time'],
    },
    {
      id: 'funnel_overview',
      title: 'Marketing Funnel',
      type: 'funnel',
      config: { showDropoff: true, showBottleneck: true },
    },
    {
      id: 'revenue_trend',
      title: 'Revenue from Marketing',
      type: 'chart',
      metrics: ['revenue_from_marketing'],
      config: { chartType: 'area', showComparison: true },
    },
    {
      id: 'top_performers',
      title: 'Top Performing Channels',
      type: 'table',
      dimensions: ['source'],
      metrics: ['conversion_rate', 'total_inquiries'],
      config: { limit: 5, sortBy: 'conversion_rate', sortDirection: 'desc' },
    },
    {
      id: 'alerts',
      title: 'Alerts & Recommendations',
      type: 'text',
      config: { showAlerts: true, showRecommendations: true, maxItems: 5 },
    },
  ],
  defaultDateRange: 'last_30_days',
  defaultGranularity: 'day',
  schedulable: true,
}

/**
 * Campaign Performance Report
 */
export const campaignPerformanceTemplate: ReportTemplate = {
  id: 'campaign_performance',
  name: 'Campaign Performance',
  description: 'Detailed analysis of email campaign effectiveness',
  category: 'campaign',
  sections: [
    {
      id: 'campaign_kpis',
      title: 'Campaign Overview',
      type: 'kpi',
      metrics: ['campaigns_sent', 'emails_delivered', 'open_rate', 'click_rate'],
    },
    {
      id: 'engagement_trend',
      title: 'Engagement Over Time',
      type: 'chart',
      metrics: ['open_rate', 'click_rate'],
      config: { chartType: 'line', showTrendline: true },
    },
    {
      id: 'campaign_comparison',
      title: 'Campaign Comparison',
      type: 'table',
      dimensions: ['campaign'],
      metrics: ['emails_sent', 'open_rate', 'click_rate', 'unsubscribe_rate'],
      config: { limit: 10, sortBy: 'click_rate', sortDirection: 'desc' },
    },
    {
      id: 'audience_performance',
      title: 'Performance by Audience',
      type: 'chart',
      dimensions: ['branch'],
      metrics: ['open_rate'],
      config: { chartType: 'bar' },
    },
    {
      id: 'deliverability',
      title: 'Deliverability Metrics',
      type: 'kpi',
      metrics: ['delivery_rate', 'bounce_rate', 'spam_rate'],
    },
  ],
  defaultDateRange: 'last_30_days',
  defaultGranularity: 'day',
  schedulable: true,
}

/**
 * Inquiry Analytics Report
 */
export const inquiryAnalyticsTemplate: ReportTemplate = {
  id: 'inquiry_analytics',
  name: 'Inquiry Analytics',
  description: 'Comprehensive analysis of lead generation and handling',
  category: 'inquiry',
  sections: [
    {
      id: 'inquiry_overview',
      title: 'Inquiry Overview',
      type: 'kpi',
      metrics: ['total_inquiries', 'response_rate', 'conversion_rate', 'avg_response_time'],
    },
    {
      id: 'inquiry_trend',
      title: 'Inquiry Volume Trend',
      type: 'chart',
      metrics: ['total_inquiries', 'inquiries_converted'],
      config: { chartType: 'area', stacked: false },
    },
    {
      id: 'source_breakdown',
      title: 'Inquiries by Source',
      type: 'chart',
      dimensions: ['source'],
      metrics: ['total_inquiries'],
      config: { chartType: 'pie' },
    },
    {
      id: 'intent_analysis',
      title: 'Intent Distribution',
      type: 'table',
      dimensions: ['intent'],
      metrics: ['total_inquiries', 'conversion_rate', 'avg_response_time'],
      config: { sortBy: 'total_inquiries', sortDirection: 'desc' },
    },
    {
      id: 'rep_performance',
      title: 'Sales Rep Performance',
      type: 'table',
      dimensions: ['sales_rep'],
      metrics: ['inquiries_handled', 'conversion_rate', 'avg_response_time'],
      config: { limit: 10, sortBy: 'conversion_rate', sortDirection: 'desc' },
    },
    {
      id: 'response_time_distribution',
      title: 'Response Time Distribution',
      type: 'chart',
      metrics: ['avg_response_time'],
      config: { chartType: 'histogram', buckets: [5, 15, 30, 60, 120, 240] },
    },
  ],
  defaultDateRange: 'last_30_days',
  defaultGranularity: 'day',
  schedulable: true,
}

/**
 * ROI Analysis Report
 */
export const roiAnalysisTemplate: ReportTemplate = {
  id: 'roi_analysis',
  name: 'ROI Analysis',
  description: 'Return on investment analysis for marketing activities',
  category: 'roi',
  sections: [
    {
      id: 'roi_overview',
      title: 'ROI Overview',
      type: 'kpi',
      metrics: ['roi_percentage', 'revenue_from_marketing', 'total_costs', 'cost_per_lead'],
    },
    {
      id: 'roi_trend',
      title: 'ROI Over Time',
      type: 'chart',
      metrics: ['roi_percentage'],
      config: { chartType: 'line', showTarget: true, targetValue: 100 },
    },
    {
      id: 'cost_breakdown',
      title: 'Cost Breakdown',
      type: 'chart',
      metrics: ['ai_costs', 'email_costs', 'campaign_costs'],
      config: { chartType: 'pie' },
    },
    {
      id: 'channel_roi',
      title: 'ROI by Channel',
      type: 'table',
      dimensions: ['source'],
      metrics: ['total_inquiries', 'inquiries_converted', 'revenue_from_marketing', 'roi_percentage'],
      config: { sortBy: 'roi_percentage', sortDirection: 'desc' },
    },
    {
      id: 'cost_efficiency',
      title: 'Cost Efficiency Metrics',
      type: 'kpi',
      metrics: ['cost_per_lead', 'cost_per_deal', 'revenue_per_lead'],
    },
    {
      id: 'campaign_roi',
      title: 'Campaign ROI Comparison',
      type: 'table',
      dimensions: ['campaign'],
      metrics: ['emails_sent', 'total_inquiries', 'revenue_from_marketing', 'roi_percentage'],
      config: { limit: 10, sortBy: 'revenue_from_marketing', sortDirection: 'desc' },
    },
  ],
  defaultDateRange: 'last_quarter',
  defaultGranularity: 'week',
  schedulable: true,
}

/**
 * Daily Digest Report (for scheduled emails)
 */
export const dailyDigestTemplate: ReportTemplate = {
  id: 'daily_digest',
  name: 'Daily Digest',
  description: 'Quick daily summary of marketing activities',
  category: 'executive',
  sections: [
    {
      id: 'yesterday_kpis',
      title: "Yesterday's Performance",
      type: 'kpi',
      metrics: ['total_inquiries', 'inquiries_converted', 'avg_response_time'],
    },
    {
      id: 'new_inquiries',
      title: 'New Inquiries',
      type: 'table',
      dimensions: ['source', 'intent'],
      metrics: ['total_inquiries'],
      config: { limit: 5 },
    },
    {
      id: 'pending_actions',
      title: 'Pending Actions',
      type: 'text',
      config: { showPendingResponses: true, showOverdueFollowups: true },
    },
  ],
  defaultDateRange: 'last_7_days',
  defaultGranularity: 'day',
  schedulable: true,
}

/**
 * Weekly Performance Report
 */
export const weeklyPerformanceTemplate: ReportTemplate = {
  id: 'weekly_performance',
  name: 'Weekly Performance',
  description: 'Weekly summary with week-over-week comparisons',
  category: 'executive',
  sections: [
    {
      id: 'weekly_kpis',
      title: 'This Week vs Last Week',
      type: 'kpi',
      metrics: ['total_inquiries', 'conversion_rate', 'roi_percentage', 'avg_response_time'],
      config: { showComparison: true },
    },
    {
      id: 'daily_breakdown',
      title: 'Daily Performance',
      type: 'chart',
      metrics: ['total_inquiries', 'inquiries_converted'],
      config: { chartType: 'bar', groupBy: 'day' },
    },
    {
      id: 'campaign_summary',
      title: 'Campaign Activity',
      type: 'table',
      dimensions: ['campaign'],
      metrics: ['emails_sent', 'open_rate', 'click_rate'],
      config: { limit: 5 },
    },
    {
      id: 'top_sources',
      title: 'Top Lead Sources',
      type: 'chart',
      dimensions: ['source'],
      metrics: ['total_inquiries'],
      config: { chartType: 'horizontalBar', limit: 5 },
    },
    {
      id: 'recommendations',
      title: 'Weekly Recommendations',
      type: 'text',
      config: { showRecommendations: true, maxItems: 3 },
    },
  ],
  defaultDateRange: 'last_7_days',
  defaultGranularity: 'day',
  schedulable: true,
}

/**
 * All available templates
 */
export const reportTemplates: Record<string, ReportTemplate> = {
  executive_summary: executiveSummaryTemplate,
  campaign_performance: campaignPerformanceTemplate,
  inquiry_analytics: inquiryAnalyticsTemplate,
  roi_analysis: roiAnalysisTemplate,
  daily_digest: dailyDigestTemplate,
  weekly_performance: weeklyPerformanceTemplate,
}

/**
 * Get template by ID
 */
export function getReportTemplate(templateId: string): ReportTemplate | undefined {
  return reportTemplates[templateId]
}

/**
 * Get templates by category
 */
export function getTemplatesByCategory(category: ReportTemplate['category']): ReportTemplate[] {
  return Object.values(reportTemplates).filter((t) => t.category === category)
}

/**
 * Get schedulable templates
 */
export function getSchedulableTemplates(): ReportTemplate[] {
  return Object.values(reportTemplates).filter((t) => t.schedulable)
}
