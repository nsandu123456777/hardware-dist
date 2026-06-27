/**
 * Analytics Controller
 * Handle HTTP requests for analytics endpoints
 */

import type { FastifyReply, FastifyRequest } from 'fastify'
import { analyticsService } from './analytics.service.js'
import {
  dateRangeSchema,
  dimensionSchema,
  granularitySchema,
  type DateRange,
  type Dimension,
  type Granularity,
} from './analytics.schema.js'
import type { TenantContext } from '../services/base.service.js'
import { z } from 'zod'

// Request schemas
const dateRangeQuerySchema = z.object({
  start: z.string().datetime(),
  end: z.string().datetime(),
})

const granularityQuerySchema = z.object({
  granularity: granularitySchema.optional().default('day'),
})

const dimensionQuerySchema = z.object({
  dimension: dimensionSchema,
})

const paginationSchema = z.object({
  limit: z.coerce.number().min(1).max(100).optional().default(10),
  metric: z.enum(['openRate', 'clickRate', 'sent']).optional().default('openRate'),
})

const reportGenerateSchema = z.object({
  templateId: z.string(),
  customSections: z.array(z.string()).optional(),
  branchFilter: z.string().optional(),
})

const scheduleCreateSchema = z.object({
  templateId: z.string(),
  frequency: z.enum(['daily', 'weekly', 'monthly']),
  dayOfWeek: z.number().min(0).max(6).optional(),
  dayOfMonth: z.number().min(1).max(31).optional(),
  hour: z.number().min(0).max(23),
  timezone: z.string(),
  recipients: z.array(z.string().email()),
})

const scheduleUpdateSchema = scheduleCreateSchema.partial().extend({
  isActive: z.boolean().optional(),
})

const feedbackEventSchema = z.object({
  type: z.enum(['campaign_result', 'inquiry_outcome', 'response_effectiveness', 'ai_accuracy']),
  entityType: z.string(),
  entityId: z.string(),
  outcome: z.enum(['positive', 'negative', 'neutral']),
  metrics: z.record(z.number()),
  context: z.record(z.unknown()),
})

/**
 * Analytics controller
 */
export class AnalyticsController {
  /**
   * Get tenant context from request
   *
   * Extracts tenant and user information from the authenticated request
   * for proper data isolation.
   */
  private getContext(request: FastifyRequest): TenantContext {
    const user = request.user as unknown as { tenantId: string; branchId?: string; id: string }
    return {
      tenantId: user.tenantId,
      branchId: user.branchId,
      userId: user.id,
    }
  }

  /**
   * Parse date range from query
   */
  private parseDateRange(query: unknown): DateRange {
    const parsed = dateRangeQuerySchema.parse(query)
    return { start: parsed.start, end: parsed.end }
  }

  // ==========================================
  // Campaign Endpoints
  // ==========================================

  async getCampaignMetrics(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const dateRange = this.parseDateRange(request.query)

    const metrics = await analyticsService.getCampaignMetrics(dateRange, ctx)
    return reply.send({ success: true, data: metrics })
  }

  async getCampaignTimeSeries(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const dateRange = this.parseDateRange(request.query)
    const { granularity } = granularityQuerySchema.parse(request.query)

    const data = await analyticsService.getCampaignTimeSeries(dateRange, ctx, granularity)
    return reply.send({ success: true, data })
  }

  async getTopCampaigns(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const dateRange = this.parseDateRange(request.query)
    const { limit, metric } = paginationSchema.parse(request.query)

    const campaigns = await analyticsService.getTopCampaigns(dateRange, ctx, metric, limit)
    return reply.send({ success: true, data: campaigns })
  }

  // ==========================================
  // Inquiry Endpoints
  // ==========================================

  async getInquiryMetrics(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const dateRange = this.parseDateRange(request.query)

    const metrics = await analyticsService.getInquiryMetrics(dateRange, ctx)
    return reply.send({ success: true, data: metrics })
  }

  async getInquiryTimeSeries(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const dateRange = this.parseDateRange(request.query)
    const { granularity } = granularityQuerySchema.parse(request.query)

    const data = await analyticsService.getInquiryTimeSeries(dateRange, ctx, granularity)
    return reply.send({ success: true, data })
  }

  async getInquiriesBySource(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const dateRange = this.parseDateRange(request.query)

    const data = await analyticsService.getInquiriesBySource(dateRange, ctx)
    return reply.send({ success: true, data })
  }

  async getInquiriesByIntent(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const dateRange = this.parseDateRange(request.query)

    const data = await analyticsService.getInquiriesByIntent(dateRange, ctx)
    return reply.send({ success: true, data })
  }

  async getInquiriesByBranch(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const dateRange = this.parseDateRange(request.query)

    const data = await analyticsService.getInquiriesByBranch(dateRange, ctx)
    return reply.send({ success: true, data })
  }

  async getSalesRepPerformance(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const dateRange = this.parseDateRange(request.query)

    const data = await analyticsService.getSalesRepPerformance(dateRange, ctx)
    return reply.send({ success: true, data })
  }

  // ==========================================
  // Insight Endpoints
  // ==========================================

  async getInsightMetrics(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const dateRange = this.parseDateRange(request.query)

    const metrics = await analyticsService.getInsightMetrics(dateRange, ctx)
    return reply.send({ success: true, data: metrics })
  }

  async getAIUsageMetrics(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const dateRange = this.parseDateRange(request.query)

    const metrics = await analyticsService.getAIUsageMetrics(dateRange, ctx)
    return reply.send({ success: true, data: metrics })
  }

  async getInsightsByType(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const dateRange = this.parseDateRange(request.query)

    const data = await analyticsService.getInsightsByType(dateRange, ctx)
    return reply.send({ success: true, data })
  }

  // ==========================================
  // Funnel Endpoints
  // ==========================================

  async analyzeFunnel(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const dateRange = this.parseDateRange(request.query)

    // Note: Branch filtering is handled via ctx.branchId which is set during authentication
    const funnel = await analyticsService.analyzeFunnel(dateRange, ctx)
    return reply.send({ success: true, data: funnel })
  }

  async getFunnelBySource(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const dateRange = this.parseDateRange(request.query)
    const params = request.params as { source: string }

    const funnel = await analyticsService.getFunnelBySource(dateRange, ctx, params.source)
    return reply.send({ success: true, data: funnel })
  }

  async compareFunnels(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const body = request.body as {
      currentRange: DateRange
      previousRange: DateRange
    }

    const comparison = await analyticsService.compareFunnels(body.currentRange, body.previousRange, ctx)
    return reply.send({ success: true, data: comparison })
  }

  // ==========================================
  // ROI Endpoints
  // ==========================================

  async calculateROI(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const dateRange = this.parseDateRange(request.query)

    const roi = await analyticsService.calculateROI(dateRange, ctx)
    return reply.send({ success: true, data: roi })
  }

  async calculateROIByChannel(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const dateRange = this.parseDateRange(request.query)

    const roi = await analyticsService.calculateROIByChannel(dateRange, ctx)
    return reply.send({ success: true, data: roi })
  }

  async calculateCampaignROI(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const dateRange = this.parseDateRange(request.query)

    const roi = await analyticsService.calculateCampaignROI(dateRange, ctx)
    return reply.send({ success: true, data: roi })
  }

  // ==========================================
  // Dashboard Endpoints
  // ==========================================

  async getExecutiveDashboard(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const dateRange = this.parseDateRange(request.query)

    const dashboard = await analyticsService.getExecutiveDashboard(dateRange, ctx)
    return reply.send({ success: true, data: dashboard })
  }

  async getAnalyticsSnapshot(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const dateRange = this.parseDateRange(request.query)

    const snapshot = await analyticsService.getAnalyticsSnapshot(dateRange, ctx)
    return reply.send({ success: true, data: snapshot })
  }

  // ==========================================
  // Optimization Endpoints
  // ==========================================

  async getRecommendations(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const dateRange = this.parseDateRange(request.query)

    const recommendations = await analyticsService.getRecommendations(dateRange, ctx)
    return reply.send({ success: true, data: recommendations })
  }

  async recordFeedback(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const event = feedbackEventSchema.parse(request.body)

    await analyticsService.recordFeedback(event, ctx)
    return reply.send({ success: true })
  }

  async analyzeFeedback(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const query = request.query as { type?: string; daysBack?: string }

    const summary = await analyticsService.analyzeFeedback(ctx, {
      type: query.type as any,
      daysBack: query.daysBack ? parseInt(query.daysBack) : undefined,
    })
    return reply.send({ success: true, data: summary })
  }

  async getOptimizationSuggestions(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)

    const suggestions = await analyticsService.getOptimizationSuggestions(ctx)
    return reply.send({ success: true, data: suggestions })
  }

  // ==========================================
  // Report Endpoints
  // ==========================================

  async generateReport(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const dateRange = this.parseDateRange(request.query)
    const body = reportGenerateSchema.parse(request.body)

    const report = await analyticsService.generateReport(body.templateId, dateRange, ctx, {
      customSections: body.customSections,
      branchFilter: body.branchFilter,
    })
    return reply.send({ success: true, data: report })
  }

  async getReports(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const query = request.query as { templateId?: string; limit?: string }

    const reports = await analyticsService.getReports(ctx, {
      templateId: query.templateId,
      limit: query.limit ? parseInt(query.limit) : undefined,
    })
    return reply.send({ success: true, data: reports })
  }

  async getReport(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const params = request.params as { reportId: string }

    const report = await analyticsService.getReport(params.reportId, ctx)
    if (!report) {
      return reply.status(404).send({ success: false, error: 'Report not found' })
    }
    return reply.send({ success: true, data: report })
  }

  async getReportTemplates(request: FastifyRequest, reply: FastifyReply) {
    const templates = analyticsService.getReportTemplates()
    return reply.send({ success: true, data: templates })
  }

  async getSchedulableTemplates(request: FastifyRequest, reply: FastifyReply) {
    const templates = analyticsService.getSchedulableTemplates()
    return reply.send({ success: true, data: templates })
  }

  // ==========================================
  // Schedule Endpoints
  // ==========================================

  async createSchedule(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const input = scheduleCreateSchema.parse(request.body)

    const schedule = await analyticsService.createReportSchedule(input, ctx)
    return reply.status(201).send({ success: true, data: schedule })
  }

  async updateSchedule(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const params = request.params as { scheduleId: string }
    const updates = scheduleUpdateSchema.parse(request.body)

    const schedule = await analyticsService.updateReportSchedule(params.scheduleId, updates, ctx)
    return reply.send({ success: true, data: schedule })
  }

  async deleteSchedule(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const params = request.params as { scheduleId: string }

    await analyticsService.deleteReportSchedule(params.scheduleId, ctx)
    return reply.send({ success: true })
  }

  async getSchedules(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)

    const schedules = await analyticsService.getReportSchedules(ctx)
    return reply.send({ success: true, data: schedules })
  }

  async getSchedule(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const params = request.params as { scheduleId: string }

    const schedule = await analyticsService.getReportSchedule(params.scheduleId, ctx)
    if (!schedule) {
      return reply.status(404).send({ success: false, error: 'Schedule not found' })
    }
    return reply.send({ success: true, data: schedule })
  }

  // ==========================================
  // Dimension Endpoints
  // ==========================================

  async getMetricsByDimension(request: FastifyRequest, reply: FastifyReply) {
    const ctx = this.getContext(request)
    const dateRange = this.parseDateRange(request.query)
    const { dimension } = dimensionQuerySchema.parse(request.query)

    const data = await analyticsService.getMetricsByDimension(dateRange, dimension, ctx)
    return reply.send({ success: true, data })
  }
}

// Export singleton
export const analyticsController = new AnalyticsController()
