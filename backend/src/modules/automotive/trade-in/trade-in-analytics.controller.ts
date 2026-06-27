/**
 * Trade-In Analytics Controller
 *
 * HTTP handlers for trade-in analytics endpoints.
 *
 * @module trade-in-analytics.controller
 */

import type { FastifyRequest, FastifyReply } from 'fastify'
import { tradeInAnalyticsService } from './trade-in-analytics.service.js'
import { z } from 'zod'
import { BadRequestError } from '../../../utils/errors.js'

// Query params schema for date range
const dateRangeSchema = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'startDate must be YYYY-MM-DD format'),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'endDate must be YYYY-MM-DD format'),
})

type DateRangeQuery = z.infer<typeof dateRangeSchema>

export class TradeInAnalyticsController {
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
   * GET /trade-ins/analytics/dashboard
   * Get full analytics dashboard
   */
  async getDashboard(request: FastifyRequest<{ Querystring: DateRangeQuery }>, reply: FastifyReply) {
    const dateRange = this.parseDateRange(request.query)
    const dashboard = await tradeInAnalyticsService.getDashboard(request, dateRange)
    return reply.send({ success: true, data: dashboard })
  }

  /**
   * GET /trade-ins/analytics/kpis
   * Get just KPI metrics
   */
  async getKPIs(request: FastifyRequest<{ Querystring: DateRangeQuery }>, reply: FastifyReply) {
    const dateRange = this.parseDateRange(request.query)
    const kpis = await tradeInAnalyticsService.getKPIsOnly(request, dateRange)
    return reply.send({ success: true, data: kpis })
  }

  /**
   * GET /trade-ins/analytics/time-series
   * Get time series data for charts
   */
  async getTimeSeries(request: FastifyRequest<{ Querystring: DateRangeQuery }>, reply: FastifyReply) {
    const dateRange = this.parseDateRange(request.query)
    const timeSeries = await tradeInAnalyticsService.getTimeSeriesOnly(request, dateRange)
    return reply.send({ success: true, data: timeSeries })
  }
}

export const tradeInAnalyticsController = new TradeInAnalyticsController()
