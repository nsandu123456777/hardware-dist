/**
 * Analytics Validation Schemas
 * Zod schemas for analytics data
 */

import { z } from 'zod'

/**
 * Time granularity
 */
export const granularitySchema = z.enum(['hour', 'day', 'week', 'month', 'quarter', 'year'])

/**
 * Dimension for grouping
 */
export const dimensionSchema = z.enum([
  'branch',
  'campaign',
  'source',
  'channel',
  'intent',
  'urgency',
  'sales_rep',
  'vehicle_make',
  'offer_type',
])

/**
 * Metric type
 */
export const metricTypeSchema = z.enum([
  // Campaign metrics
  'campaigns_sent',
  'emails_delivered',
  'emails_opened',
  'links_clicked',
  'unsubscribes',
  'bounces',
  'complaints',

  // Inquiry metrics
  'inquiries_received',
  'inquiries_classified',
  'inquiries_assigned',
  'inquiries_responded',
  'inquiries_converted',
  'inquiries_closed',

  // Response metrics
  'avg_response_time',
  'first_response_time',
  'response_rate',

  // Conversion metrics
  'conversion_rate',
  'deal_value',
  'cost_per_lead',
  'roi',

  // AI metrics
  'ai_classifications',
  'ai_responses_generated',
  'ai_responses_approved',
  'ai_cost',
])

/**
 * Date range schema
 */
export const dateRangeSchema = z.object({
  start: z.string().or(z.date()),
  end: z.string().or(z.date()),
})

/**
 * Analytics query schema
 */
export const analyticsQuerySchema = z.object({
  dateRange: dateRangeSchema,
  granularity: granularitySchema.optional(),
  dimensions: z.array(dimensionSchema).optional(),
  metrics: z.array(metricTypeSchema).optional(),
  filters: z.record(z.string()).optional(),
  limit: z.number().min(1).max(1000).optional(),
})

/**
 * Funnel query schema
 */
export const funnelQuerySchema = z.object({
  dateRange: dateRangeSchema,
  stages: z.array(z.string()).optional(),
  dimension: dimensionSchema.optional(),
})

/**
 * Cohort query schema
 */
export const cohortQuerySchema = z.object({
  cohortType: z.enum(['first_inquiry', 'first_campaign', 'first_deal']),
  dateRange: dateRangeSchema,
  periodType: z.enum(['day', 'week', 'month']),
  periods: z.number().min(1).max(12).default(8),
  metric: metricTypeSchema.default('conversion_rate'),
})

/**
 * Attribution query schema
 */
export const attributionQuerySchema = z.object({
  dateRange: dateRangeSchema,
  model: z.enum(['first_touch', 'last_touch', 'linear', 'time_decay', 'position_based']),
  conversionEvent: z.enum(['deal_created', 'deal_won']).default('deal_created'),
})

/**
 * Report type
 */
export const reportTypeSchema = z.enum([
  'executive_summary',
  'campaign_performance',
  'inquiry_analysis',
  'roi_report',
  'channel_comparison',
  'sales_rep_performance',
  'trend_analysis',
])

/**
 * Report format
 */
export const reportFormatSchema = z.enum(['pdf', 'csv', 'excel', 'json'])

/**
 * Generate report schema
 */
export const generateReportSchema = z.object({
  type: reportTypeSchema,
  dateRange: dateRangeSchema,
  format: reportFormatSchema.default('pdf'),
  dimensions: z.array(dimensionSchema).optional(),
  filters: z.record(z.string()).optional(),
  delivery: z
    .object({
      method: z.enum(['download', 'email']),
      recipients: z.array(z.string().email()).optional(),
    })
    .optional(),
})

/**
 * Schedule report schema
 */
export const scheduleReportSchema = z.object({
  type: reportTypeSchema,
  format: reportFormatSchema.default('pdf'),
  schedule: z.enum(['daily', 'weekly', 'monthly']),
  dayOfWeek: z.number().min(0).max(6).optional(), // For weekly
  dayOfMonth: z.number().min(1).max(28).optional(), // For monthly
  hour: z.number().min(0).max(23).default(8),
  recipients: z.array(z.string().email()),
  dimensions: z.array(dimensionSchema).optional(),
  filters: z.record(z.string()).optional(),
  enabled: z.boolean().default(true),
})

/**
 * Dashboard widget schema
 */
export const dashboardWidgetSchema = z.object({
  id: z.string(),
  type: z.enum(['metric', 'chart', 'table', 'funnel', 'map']),
  title: z.string(),
  metric: metricTypeSchema.optional(),
  chartType: z.enum(['line', 'bar', 'pie', 'area']).optional(),
  dateRange: dateRangeSchema.optional(),
  dimensions: z.array(dimensionSchema).optional(),
})

// Export types
export type Granularity = z.infer<typeof granularitySchema>
export type Dimension = z.infer<typeof dimensionSchema>
export type MetricType = z.infer<typeof metricTypeSchema>
export type DateRange = z.infer<typeof dateRangeSchema>
export type AnalyticsQuery = z.infer<typeof analyticsQuerySchema>
export type FunnelQuery = z.infer<typeof funnelQuerySchema>
export type CohortQuery = z.infer<typeof cohortQuerySchema>
export type AttributionQuery = z.infer<typeof attributionQuerySchema>
export type ReportType = z.infer<typeof reportTypeSchema>
export type ReportFormat = z.infer<typeof reportFormatSchema>
export type GenerateReportInput = z.infer<typeof generateReportSchema>
export type ScheduleReportInput = z.infer<typeof scheduleReportSchema>
export type DashboardWidget = z.infer<typeof dashboardWidgetSchema>
