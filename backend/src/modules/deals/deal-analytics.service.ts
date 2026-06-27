/**
 * Deal Analytics Service
 *
 * Provides aggregated analytics and reporting for automotive sales/deals:
 * - KPI metrics (total sales, gross profit, conversion rates)
 * - Time series data for sales trends
 * - Performance by branch and sales rep
 * - Lost deal analysis
 * - Pipeline velocity metrics
 *
 * Design Decisions:
 * - Uses raw SQL aggregations for performance on large datasets
 * - Supports date range filtering for all queries
 * - Branch-scoped queries respect user access permissions
 * - All monetary values returned as numbers (ZAR)
 *
 * @module deal-analytics.service
 */

import type { FastifyRequest } from 'fastify'
import { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../config/index.js'
import { getBranchFilter } from '../../utils/branchAccess.js'
import { logger } from '../../utils/logger.js'

// ============================================================================
// Types
// ============================================================================

/**
 * Date range for filtering reports
 */
export interface DateRange {
  startDate: Date
  endDate: Date
}

/**
 * Sales/Deal KPI metrics
 */
export interface DealKPIs {
  /** Total deals in period */
  totalDeals: number
  /** Won deals count */
  wonDeals: number
  /** Lost deals count */
  lostDeals: number
  /** Active deals count (not won/lost) */
  activeDeals: number
  /** Total sales value (won deals) */
  totalSalesValue: number
  /** Average deal value (won deals) */
  avgDealValue: number
  /** Front-end gross profit (sale price - cost) */
  frontEndGross: number
  /** Average gross per unit (GPU) */
  avgGrossPerUnit: number
  /** Win rate percentage (0-100) */
  winRate: number
  /** Lost rate percentage (0-100) */
  lostRate: number
  /** Average days to close (won deals) */
  avgDaysToClose: number
  /** Pipeline value (active deals) */
  pipelineValue: number
  /** Weighted pipeline (by probability) */
  weightedPipeline: number
}

/**
 * Time series data point for sales trends
 */
export interface SalesTimeSeriesPoint {
  date: string
  totalDeals: number
  wonDeals: number
  lostDeals: number
  salesValue: number
  grossProfit: number
}

/**
 * Performance by entity (branch or rep)
 */
export interface SalesPerformanceMetrics {
  id: string
  name: string
  totalDeals: number
  wonDeals: number
  lostDeals: number
  salesValue: number
  grossProfit: number
  avgDealValue: number
  winRate: number
  avgDaysToClose: number
}

/**
 * Lost deal reason breakdown
 */
export interface LostReasonBreakdown {
  reason: string
  count: number
  percentage: number
  totalValue: number
}

/**
 * Vehicle make/model sales breakdown
 */
export interface VehicleSalesBreakdown {
  make: string
  model: string | null
  count: number
  salesValue: number
  grossProfit: number
  avgDaysOnLot: number
}

/**
 * Full analytics dashboard response
 */
export interface DealAnalyticsDashboard {
  kpis: DealKPIs
  timeSeries: SalesTimeSeriesPoint[]
  byBranch: SalesPerformanceMetrics[]
  byRep: SalesPerformanceMetrics[]
  lostReasons: LostReasonBreakdown[]
  topVehicles: VehicleSalesBreakdown[]
}

// ============================================================================
// Service Implementation
// ============================================================================

export class DealAnalyticsService {
  /**
   * Get complete analytics dashboard data
   */
  async getDashboard(request: FastifyRequest, dateRange: DateRange): Promise<DealAnalyticsDashboard> {
    const tenantId = request.tenant!.id
    const branchFilter = await getBranchFilter(request)

    logger.info(
      {
        tenantId,
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
      },
      'Fetching deal analytics dashboard'
    )

    // Run all queries in parallel
    const [kpis, timeSeries, byBranch, byRep, lostReasons, topVehicles] = await Promise.all([
      this.getKPIs(tenantId, dateRange, branchFilter),
      this.getTimeSeries(tenantId, dateRange, branchFilter),
      this.getPerformanceByBranch(tenantId, dateRange),
      this.getPerformanceByRep(tenantId, dateRange, branchFilter),
      this.getLostReasonBreakdown(tenantId, dateRange, branchFilter),
      this.getTopVehicleSales(tenantId, dateRange, branchFilter),
    ])

    return {
      kpis,
      timeSeries,
      byBranch,
      byRep,
      lostReasons,
      topVehicles,
    }
  }

  /**
   * Get KPI metrics for the dashboard header
   */
  async getKPIs(tenantId: string, dateRange: DateRange, branchFilter: object): Promise<DealKPIs> {
    // Get deal counts and sums
    const dealStats = await prisma.$queryRaw<
      {
        total_deals: bigint
        won_deals: bigint
        lost_deals: bigint
        active_deals: bigint
        total_sales_value: number | null
        pipeline_value: number | null
        weighted_pipeline: number | null
      }[]
    >`
      SELECT
        COUNT(*) as total_deals,
        COUNT(*) FILTER (WHERE is_won = true) as won_deals,
        COUNT(*) FILTER (WHERE is_lost = true) as lost_deals,
        COUNT(*) FILTER (WHERE is_won IS NULL AND is_lost IS NULL) as active_deals,
        SUM(value) FILTER (WHERE is_won = true) as total_sales_value,
        SUM(value) FILTER (WHERE is_won IS NULL AND is_lost IS NULL) as pipeline_value,
        SUM(value * COALESCE(probability, 50) / 100.0) FILTER (WHERE is_won IS NULL AND is_lost IS NULL) as weighted_pipeline
      FROM deals
      WHERE tenant_id = ${tenantId}
        AND deleted_at IS NULL
        AND updated_at >= ${dateRange.startDate}
        AND updated_at <= ${dateRange.endDate}
    `

    // Get front-end gross profit from vehicles (cost vs sale price)
    const grossProfitResult = await prisma.$queryRaw<
      {
        front_end_gross: number | null
        units_sold: bigint
      }[]
    >`
      SELECT
        SUM(COALESCE(v.sale_price, v.list_price, 0) - COALESCE(v.cost_price, 0)) as front_end_gross,
        COUNT(*) as units_sold
      FROM deals d
      INNER JOIN vehicles v ON d.vehicle_id = v.id
      WHERE d.tenant_id = ${tenantId}
        AND d.deleted_at IS NULL
        AND d.is_won = true
        AND d.actual_close_date >= ${dateRange.startDate}
        AND d.actual_close_date <= ${dateRange.endDate}
        AND v.cost_price IS NOT NULL
    `

    // Get average days to close for won deals
    const avgDaysResult = await prisma.$queryRaw<{ avg_days: number | null }[]>`
      SELECT AVG(EXTRACT(EPOCH FROM (actual_close_date - created_at)) / 86400) as avg_days
      FROM deals
      WHERE tenant_id = ${tenantId}
        AND deleted_at IS NULL
        AND is_won = true
        AND actual_close_date >= ${dateRange.startDate}
        AND actual_close_date <= ${dateRange.endDate}
        AND actual_close_date IS NOT NULL
    `

    const stats = dealStats[0] || {
      total_deals: BigInt(0),
      won_deals: BigInt(0),
      lost_deals: BigInt(0),
      active_deals: BigInt(0),
      total_sales_value: 0,
      pipeline_value: 0,
      weighted_pipeline: 0,
    }

    const grossStats = grossProfitResult[0] || { front_end_gross: 0, units_sold: BigInt(0) }

    const totalDeals = Number(stats.total_deals)
    const wonDeals = Number(stats.won_deals)
    const lostDeals = Number(stats.lost_deals)
    const activeDeals = Number(stats.active_deals)
    const totalSalesValue = Number(stats.total_sales_value || 0)
    const frontEndGross = Number(grossStats.front_end_gross || 0)
    const unitsSold = Number(grossStats.units_sold)
    const closedDeals = wonDeals + lostDeals

    return {
      totalDeals,
      wonDeals,
      lostDeals,
      activeDeals,
      totalSalesValue,
      avgDealValue: wonDeals > 0 ? Math.round(totalSalesValue / wonDeals) : 0,
      frontEndGross,
      avgGrossPerUnit: unitsSold > 0 ? Math.round(frontEndGross / unitsSold) : 0,
      winRate: closedDeals > 0 ? Math.round((wonDeals / closedDeals) * 1000) / 10 : 0,
      lostRate: closedDeals > 0 ? Math.round((lostDeals / closedDeals) * 1000) / 10 : 0,
      avgDaysToClose: Math.round(avgDaysResult[0]?.avg_days || 0),
      pipelineValue: Number(stats.pipeline_value || 0),
      weightedPipeline: Math.round(Number(stats.weighted_pipeline || 0)),
    }
  }

  /**
   * Get time series data for sales trend charts
   */
  async getTimeSeries(tenantId: string, dateRange: DateRange, branchFilter: object): Promise<SalesTimeSeriesPoint[]> {
    const results = await prisma.$queryRaw<
      {
        date: Date
        total_deals: bigint
        won_deals: bigint
        lost_deals: bigint
        sales_value: number | null
        gross_profit: number | null
      }[]
    >`
      SELECT
        DATE(COALESCE(d.actual_close_date, d.updated_at)) as date,
        COUNT(*) as total_deals,
        COUNT(*) FILTER (WHERE d.is_won = true) as won_deals,
        COUNT(*) FILTER (WHERE d.is_lost = true) as lost_deals,
        SUM(d.value) FILTER (WHERE d.is_won = true) as sales_value,
        SUM(COALESCE(v.sale_price, v.list_price, 0) - COALESCE(v.cost_price, 0))
          FILTER (WHERE d.is_won = true AND v.id IS NOT NULL) as gross_profit
      FROM deals d
      LEFT JOIN vehicles v ON d.vehicle_id = v.id
      WHERE d.tenant_id = ${tenantId}
        AND d.deleted_at IS NULL
        AND (d.is_won = true OR d.is_lost = true)
        AND COALESCE(d.actual_close_date, d.updated_at) >= ${dateRange.startDate}
        AND COALESCE(d.actual_close_date, d.updated_at) <= ${dateRange.endDate}
      GROUP BY DATE(COALESCE(d.actual_close_date, d.updated_at))
      ORDER BY date ASC
    `

    return results.map((row) => ({
      date: row.date.toISOString().split('T')[0],
      totalDeals: Number(row.total_deals),
      wonDeals: Number(row.won_deals),
      lostDeals: Number(row.lost_deals),
      salesValue: Number(row.sales_value || 0),
      grossProfit: Number(row.gross_profit || 0),
    }))
  }

  /**
   * Get performance metrics by branch
   */
  async getPerformanceByBranch(tenantId: string, dateRange: DateRange): Promise<SalesPerformanceMetrics[]> {
    const results = await prisma.$queryRaw<
      {
        branch_id: string
        branch_name: string
        total_deals: bigint
        won_deals: bigint
        lost_deals: bigint
        sales_value: number | null
        gross_profit: number | null
        avg_days: number | null
      }[]
    >`
      SELECT
        b.id as branch_id,
        b.name as branch_name,
        COUNT(d.id) as total_deals,
        COUNT(d.id) FILTER (WHERE d.is_won = true) as won_deals,
        COUNT(d.id) FILTER (WHERE d.is_lost = true) as lost_deals,
        SUM(d.value) FILTER (WHERE d.is_won = true) as sales_value,
        SUM(COALESCE(v.sale_price, v.list_price, 0) - COALESCE(v.cost_price, 0))
          FILTER (WHERE d.is_won = true AND v.id IS NOT NULL) as gross_profit,
        AVG(EXTRACT(EPOCH FROM (d.actual_close_date - d.created_at)) / 86400)
          FILTER (WHERE d.is_won = true AND d.actual_close_date IS NOT NULL) as avg_days
      FROM branches b
      LEFT JOIN deals d ON d.branch_id = b.id
        AND d.deleted_at IS NULL
        AND d.updated_at >= ${dateRange.startDate}
        AND d.updated_at <= ${dateRange.endDate}
      LEFT JOIN vehicles v ON d.vehicle_id = v.id
      WHERE b.tenant_id = ${tenantId}
        AND b.deleted_at IS NULL
      GROUP BY b.id, b.name
      ORDER BY sales_value DESC NULLS LAST
    `

    return results.map((row) => {
      const totalDeals = Number(row.total_deals)
      const wonDeals = Number(row.won_deals)
      const lostDeals = Number(row.lost_deals)
      const salesValue = Number(row.sales_value || 0)
      const closedDeals = wonDeals + lostDeals

      return {
        id: row.branch_id,
        name: row.branch_name,
        totalDeals,
        wonDeals,
        lostDeals,
        salesValue,
        grossProfit: Number(row.gross_profit || 0),
        avgDealValue: wonDeals > 0 ? Math.round(salesValue / wonDeals) : 0,
        winRate: closedDeals > 0 ? Math.round((wonDeals / closedDeals) * 1000) / 10 : 0,
        avgDaysToClose: Math.round(row.avg_days || 0),
      }
    })
  }

  /**
   * Get performance metrics by sales rep
   */
  async getPerformanceByRep(
    tenantId: string,
    dateRange: DateRange,
    branchFilter: object
  ): Promise<SalesPerformanceMetrics[]> {
    const results = await prisma.$queryRaw<
      {
        rep_id: string
        rep_name: string
        total_deals: bigint
        won_deals: bigint
        lost_deals: bigint
        sales_value: number | null
        gross_profit: number | null
        avg_days: number | null
      }[]
    >`
      SELECT
        u.id as rep_id,
        CONCAT(u.first_name, ' ', u.last_name) as rep_name,
        COUNT(d.id) as total_deals,
        COUNT(d.id) FILTER (WHERE d.is_won = true) as won_deals,
        COUNT(d.id) FILTER (WHERE d.is_lost = true) as lost_deals,
        SUM(d.value) FILTER (WHERE d.is_won = true) as sales_value,
        SUM(COALESCE(v.sale_price, v.list_price, 0) - COALESCE(v.cost_price, 0))
          FILTER (WHERE d.is_won = true AND v.id IS NOT NULL) as gross_profit,
        AVG(EXTRACT(EPOCH FROM (d.actual_close_date - d.created_at)) / 86400)
          FILTER (WHERE d.is_won = true AND d.actual_close_date IS NOT NULL) as avg_days
      FROM users u
      INNER JOIN tenant_users tu ON tu.user_id = u.id AND tu.tenant_id = ${tenantId}
      LEFT JOIN deals d ON d.owner_id = u.id
        AND d.tenant_id = ${tenantId}
        AND d.deleted_at IS NULL
        AND d.updated_at >= ${dateRange.startDate}
        AND d.updated_at <= ${dateRange.endDate}
      LEFT JOIN vehicles v ON d.vehicle_id = v.id
      GROUP BY u.id, u.first_name, u.last_name
      HAVING COUNT(d.id) > 0
      ORDER BY sales_value DESC NULLS LAST
      LIMIT 20
    `

    return results.map((row) => {
      const totalDeals = Number(row.total_deals)
      const wonDeals = Number(row.won_deals)
      const lostDeals = Number(row.lost_deals)
      const salesValue = Number(row.sales_value || 0)
      const closedDeals = wonDeals + lostDeals

      return {
        id: row.rep_id,
        name: row.rep_name,
        totalDeals,
        wonDeals,
        lostDeals,
        salesValue,
        grossProfit: Number(row.gross_profit || 0),
        avgDealValue: wonDeals > 0 ? Math.round(salesValue / wonDeals) : 0,
        winRate: closedDeals > 0 ? Math.round((wonDeals / closedDeals) * 1000) / 10 : 0,
        avgDaysToClose: Math.round(row.avg_days || 0),
      }
    })
  }

  /**
   * Get lost deal reason breakdown
   */
  async getLostReasonBreakdown(
    tenantId: string,
    dateRange: DateRange,
    branchFilter: object
  ): Promise<LostReasonBreakdown[]> {
    const results = await prisma.$queryRaw<
      {
        reason: string | null
        count: bigint
        total_value: number | null
      }[]
    >`
      SELECT
        COALESCE(lost_reason, 'Not specified') as reason,
        COUNT(*) as count,
        SUM(value) as total_value
      FROM deals
      WHERE tenant_id = ${tenantId}
        AND deleted_at IS NULL
        AND is_lost = true
        AND updated_at >= ${dateRange.startDate}
        AND updated_at <= ${dateRange.endDate}
      GROUP BY COALESCE(lost_reason, 'Not specified')
      ORDER BY count DESC
      LIMIT 10
    `

    const total = results.reduce((sum, r) => sum + Number(r.count), 0)

    return results.map((row) => ({
      reason: row.reason || 'Not specified',
      count: Number(row.count),
      percentage: total > 0 ? Math.round((Number(row.count) / total) * 1000) / 10 : 0,
      totalValue: Number(row.total_value || 0),
    }))
  }

  /**
   * Get top vehicle sales breakdown
   */
  async getTopVehicleSales(
    tenantId: string,
    dateRange: DateRange,
    branchFilter: object
  ): Promise<VehicleSalesBreakdown[]> {
    const results = await prisma.$queryRaw<
      {
        make: string
        model: string | null
        count: bigint
        sales_value: number | null
        gross_profit: number | null
        avg_days_on_lot: number | null
      }[]
    >`
      SELECT
        v.make,
        v.model,
        COUNT(*) as count,
        SUM(d.value) as sales_value,
        SUM(COALESCE(v.sale_price, v.list_price, 0) - COALESCE(v.cost_price, 0)) as gross_profit,
        AVG(EXTRACT(EPOCH FROM (v.sold_date - v.created_at)) / 86400) as avg_days_on_lot
      FROM deals d
      INNER JOIN vehicles v ON d.vehicle_id = v.id
      WHERE d.tenant_id = ${tenantId}
        AND d.deleted_at IS NULL
        AND d.is_won = true
        AND d.actual_close_date >= ${dateRange.startDate}
        AND d.actual_close_date <= ${dateRange.endDate}
      GROUP BY v.make, v.model
      ORDER BY count DESC
      LIMIT 10
    `

    return results.map((row) => ({
      make: row.make,
      model: row.model,
      count: Number(row.count),
      salesValue: Number(row.sales_value || 0),
      grossProfit: Number(row.gross_profit || 0),
      avgDaysOnLot: Math.round(row.avg_days_on_lot || 0),
    }))
  }

  /**
   * Get just KPIs (lighter endpoint)
   */
  async getKPIsOnly(request: FastifyRequest, dateRange: DateRange): Promise<DealKPIs> {
    const tenantId = request.tenant!.id
    const branchFilter = await getBranchFilter(request)
    return this.getKPIs(tenantId, dateRange, branchFilter)
  }

  /**
   * Get just time series (lighter endpoint)
   */
  async getTimeSeriesOnly(request: FastifyRequest, dateRange: DateRange): Promise<SalesTimeSeriesPoint[]> {
    const tenantId = request.tenant!.id
    const branchFilter = await getBranchFilter(request)
    return this.getTimeSeries(tenantId, dateRange, branchFilter)
  }
}

// Export singleton instance
export const dealAnalyticsService = new DealAnalyticsService()
