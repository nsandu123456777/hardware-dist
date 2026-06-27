/**
 * Deal Analytics Controller
 *
 * HTTP handlers for deal/sales analytics endpoints.
 *
 * @module deal-analytics.controller
 */

import type { FastifyRequest, FastifyReply } from 'fastify'
import { dealAnalyticsService } from './deal-analytics.service.js'
import { z } from 'zod'
import { BadRequestError } from '../../utils/errors.js'

// Query params schema for date range
const dateRangeSchema = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'startDate must be YYYY-MM-DD format'),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'endDate must be YYYY-MM-DD format'),
})

type DateRangeQuery = z.infer<typeof dateRangeSchema>

export class DealAnalyticsController {
  /**
   * Parse and validate date range from query params
   */
  private parseDateRange(query: unknown): { startDate: Date; endDate: Date } {
    const parsed = dateRangeSchema.safeParse(query)
    if (!parsed.success) {
      throw new BadRequestError('Invalid date range. Provide startDate and endDate in YYYY-MM-DD format.')
    }

    const startDate = new Date(parsed.data.startDate)
    startDate.setHours(0, 0, 0, 0)

    const endDate = new Date(parsed.data.endDate)
    endDate.setHours(23, 59, 59, 999)

    if (endDate < startDate) {
      throw new BadRequestError('endDate must be after startDate')
    }

    return { startDate, endDate }
  }

  /**
   * GET /deals/analytics/dashboard
   * Get full analytics dashboard
   */
  async getDashboard(request: FastifyRequest<{ Querystring: DateRangeQuery }>, reply: FastifyReply) {
    const dateRange = this.parseDateRange(request.query)
    const dashboard = await dealAnalyticsService.getDashboard(request, dateRange)
    return reply.send({ success: true, data: dashboard })
  }

  /**
   * GET /deals/analytics/kpis
   * Get just KPI metrics
   */
  async getKPIs(request: FastifyRequest<{ Querystring: DateRangeQuery }>, reply: FastifyReply) {
    const dateRange = this.parseDateRange(request.query)
    const kpis = await dealAnalyticsService.getKPIsOnly(request, dateRange)
    return reply.send({ success: true, data: kpis })
  }

  /**
   * GET /deals/analytics/time-series
   * Get time series data for charts
   */
  async getTimeSeries(request: FastifyRequest<{ Querystring: DateRangeQuery }>, reply: FastifyReply) {
    const dateRange = this.parseDateRange(request.query)
    const timeSeries = await dealAnalyticsService.getTimeSeriesOnly(request, dateRange)
    return reply.send({ success: true, data: timeSeries })
  }
}

export const dealAnalyticsController = new DealAnalyticsController()
