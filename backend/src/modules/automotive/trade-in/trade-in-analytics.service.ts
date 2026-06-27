/**
 * Trade-In Analytics Service
 *
 * Provides aggregated analytics and reporting for trade-ins:
 * - KPI metrics (total, completion rate, values, margins)
 * - Pipeline/funnel data by status
 * - Valuation analysis (market vs offered vs accepted)
 * - Condition and quality breakdown
 * - Top makes/models
 * - Performance by branch and appraiser
 * - Time series trends
 *
 * Industry KPIs tracked:
 * - Appraisal-to-Trade Ratio (target: 35-50%)
 * - Average Margin (market - accepted value)
 * - Average Time to Appraisal
 * - Completion Rate
 *
 * @module trade-in-analytics.service
 */

import type { FastifyRequest } from 'fastify'
import { prisma } from '../../../config/index.js'
import { getBranchFilter } from '../../../utils/branchAccess.js'
import { logger } from '../../../utils/logger.js'

// ============================================================================
// Types
// ============================================================================

export interface DateRange {
  startDate: Date
  endDate: Date
}

export interface TradeInKPIs {
  /** Total trade-ins in period */
  totalTradeIns: number
  /** Completed trade-ins count */
  completedTradeIns: number
  /** Pending trade-ins count */
  pendingTradeIns: number
  /** Cancelled/rejected count */
  cancelledTradeIns: number
  /** Completion rate percentage (0-100) */
  completionRate: number
  /** Total accepted value (completed trade-ins) */
  totalAcceptedValue: number
  /** Average accepted value */
  avgAcceptedValue: number
  /** Total market value */
  totalMarketValue: number
  /** Average market value */
  avgMarketValue: number
  /** Average margin (market - accepted) */
  avgMargin: number
  /** Average margin percentage */
  avgMarginPercent: number
  /** Trade-ins with outstanding finance */
  withFinanceCount: number
  /** Average time to appraisal (hours) */
  avgTimeToAppraisal: number
  /** Average mileage */
  avgMileage: number
  /** Total settlement amount (for financed trade-ins) */
  totalSettlementAmount: number
}

export interface PipelineStage {
  status: string
  label: string
  count: number
  value: number
  percentage: number
}

export interface ValuationMetrics {
  /** Trade-ins with both market and accepted values */
  count: number
  /** Average market value */
  avgMarketValue: number
  /** Average offered value */
  avgOfferedValue: number
  /** Average accepted value */
  avgAcceptedValue: number
  /** Average discount from market (market - accepted) */
  avgDiscount: number
  /** Average discount percentage */
  avgDiscountPercent: number
  /** Margin distribution buckets */
  marginDistribution: {
    range: string
    count: number
    percentage: number
  }[]
}

export interface ConditionBreakdown {
  condition: string
  count: number
  percentage: number
  avgAcceptedValue: number
  avgMileage: number
}

export interface MakeModelBreakdown {
  make: string
  model: string | null
  count: number
  totalValue: number
  avgValue: number
  avgMileage: number
}

export interface BranchPerformance {
  id: string
  name: string
  totalTradeIns: number
  completedTradeIns: number
  completionRate: number
  totalValue: number
  avgValue: number
  avgTimeToAppraisal: number
}

export interface AppraiserPerformance {
  id: string
  name: string
  totalAppraised: number
  totalCompleted: number
  completionRate: number
  totalValue: number
  avgValue: number
  avgMargin: number
}

export interface TradeInTimeSeriesPoint {
  date: string
  newTradeIns: number
  completedTradeIns: number
  acceptedValue: number
  marketValue: number
}

export interface TradeInAnalyticsDashboard {
  kpis: TradeInKPIs
  pipeline: PipelineStage[]
  valuation: ValuationMetrics
  byCondition: ConditionBreakdown[]
  topMakes: MakeModelBreakdown[]
  byBranch: BranchPerformance[]
  byAppraiser: AppraiserPerformance[]
  timeSeries: TradeInTimeSeriesPoint[]
}

// ============================================================================
// Service Implementation
// ============================================================================

export class TradeInAnalyticsService {
  /**
   * Get complete analytics dashboard data
   */
  async getDashboard(request: FastifyRequest, dateRange: DateRange): Promise<TradeInAnalyticsDashboard> {
    const tenantId = request.tenant!.id
    const branchFilter = await getBranchFilter(request)

    logger.info(
      {
        tenantId,
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
      },
      'Fetching trade-in analytics dashboard'
    )

    // Run all queries in parallel
    const [kpis, pipeline, valuation, byCondition, topMakes, byBranch, byAppraiser, timeSeries] = await Promise.all([
      this.getKPIs(tenantId, dateRange, branchFilter),
      this.getPipeline(tenantId, dateRange, branchFilter),
      this.getValuationMetrics(tenantId, dateRange, branchFilter),
      this.getConditionBreakdown(tenantId, dateRange, branchFilter),
      this.getTopMakes(tenantId, dateRange, branchFilter),
      this.getPerformanceByBranch(tenantId, dateRange),
      this.getPerformanceByAppraiser(tenantId, dateRange, branchFilter),
      this.getTimeSeries(tenantId, dateRange, branchFilter),
    ])

    return {
      kpis,
      pipeline,
      valuation,
      byCondition,
      topMakes,
      byBranch,
      byAppraiser,
      timeSeries,
    }
  }

  /**
   * Get KPI metrics for the dashboard header
   */
  async getKPIs(tenantId: string, dateRange: DateRange, branchFilter: object): Promise<TradeInKPIs> {
    // Main counts and sums
    const stats = await prisma.$queryRaw<
      {
        total: bigint
        completed: bigint
        pending: bigint
        cancelled: bigint
        total_accepted: number | null
        total_market: number | null
        total_offered: number | null
        with_finance: bigint
        total_settlement: number | null
        avg_mileage: number | null
      }[]
    >`
      SELECT
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE status = 'COMPLETED') as completed,
        COUNT(*) FILTER (WHERE status IN ('PENDING', 'APPRAISED', 'PENDING_APPROVAL', 'APPROVED')) as pending,
        COUNT(*) FILTER (WHERE status IN ('CANCELLED', 'REJECTED')) as cancelled,
        SUM(accepted_value) FILTER (WHERE status = 'COMPLETED') as total_accepted,
        SUM(market_value) as total_market,
        SUM(offered_value) as total_offered,
        COUNT(*) FILTER (WHERE has_outstanding_finance = true) as with_finance,
        SUM(settlement_amount) FILTER (WHERE settlement_amount IS NOT NULL) as total_settlement,
        AVG(mileage) as avg_mileage
      FROM trade_ins
      WHERE tenant_id = ${tenantId}
        AND deleted_at IS NULL
        AND created_at >= ${dateRange.startDate}
        AND created_at <= ${dateRange.endDate}
    `

    // Average time to appraisal (for those with appraisal date)
    const appraisalTime = await prisma.$queryRaw<{ avg_hours: number | null }[]>`
      SELECT AVG(EXTRACT(EPOCH FROM (appraised_at - created_at)) / 3600) as avg_hours
      FROM trade_ins
      WHERE tenant_id = ${tenantId}
        AND deleted_at IS NULL
        AND appraised_at IS NOT NULL
        AND created_at >= ${dateRange.startDate}
        AND created_at <= ${dateRange.endDate}
    `

    // Margin calculation (for those with both market and accepted values)
    const marginStats = await prisma.$queryRaw<
      {
        avg_margin: number | null
        avg_margin_pct: number | null
      }[]
    >`
      SELECT
        AVG(market_value - accepted_value) as avg_margin,
        AVG((market_value - accepted_value) / NULLIF(market_value, 0) * 100) as avg_margin_pct
      FROM trade_ins
      WHERE tenant_id = ${tenantId}
        AND deleted_at IS NULL
        AND status = 'COMPLETED'
        AND market_value IS NOT NULL
        AND accepted_value IS NOT NULL
        AND market_value > 0
        AND created_at >= ${dateRange.startDate}
        AND created_at <= ${dateRange.endDate}
    `

    const s = stats[0] || {
      total: BigInt(0),
      completed: BigInt(0),
      pending: BigInt(0),
      cancelled: BigInt(0),
      total_accepted: 0,
      total_market: 0,
      total_offered: 0,
      with_finance: BigInt(0),
      total_settlement: 0,
      avg_mileage: 0,
    }

    const total = Number(s.total)
    const completed = Number(s.completed)
    const totalAccepted = Number(s.total_accepted || 0)
    const totalMarket = Number(s.total_market || 0)

    return {
      totalTradeIns: total,
      completedTradeIns: completed,
      pendingTradeIns: Number(s.pending),
      cancelledTradeIns: Number(s.cancelled),
      completionRate: total > 0 ? Math.round((completed / total) * 1000) / 10 : 0,
      totalAcceptedValue: totalAccepted,
      avgAcceptedValue: completed > 0 ? Math.round(totalAccepted / completed) : 0,
      totalMarketValue: totalMarket,
      avgMarketValue: total > 0 ? Math.round(totalMarket / total) : 0,
      avgMargin: Math.round(marginStats[0]?.avg_margin || 0),
      avgMarginPercent: Math.round((marginStats[0]?.avg_margin_pct || 0) * 10) / 10,
      withFinanceCount: Number(s.with_finance),
      avgTimeToAppraisal: Math.round((appraisalTime[0]?.avg_hours || 0) * 10) / 10,
      avgMileage: Math.round(Number(s.avg_mileage || 0)),
      totalSettlementAmount: Number(s.total_settlement || 0),
    }
  }

  /**
   * Get pipeline/funnel data by status
   */
  async getPipeline(tenantId: string, dateRange: DateRange, branchFilter: object): Promise<PipelineStage[]> {
    const results = await prisma.$queryRaw<
      {
        status: string
        count: bigint
        value: number | null
      }[]
    >`
      SELECT
        status,
        COUNT(*) as count,
        SUM(COALESCE(accepted_value, offered_value, market_value, 0)) as value
      FROM trade_ins
      WHERE tenant_id = ${tenantId}
        AND deleted_at IS NULL
        AND created_at >= ${dateRange.startDate}
        AND created_at <= ${dateRange.endDate}
      GROUP BY status
      ORDER BY
        CASE status
          WHEN 'PENDING' THEN 1
          WHEN 'APPRAISED' THEN 2
          WHEN 'PENDING_APPROVAL' THEN 3
          WHEN 'APPROVED' THEN 4
          WHEN 'COMPLETED' THEN 5
          WHEN 'REJECTED' THEN 6
          WHEN 'CANCELLED' THEN 7
          ELSE 8
        END
    `

    const total = results.reduce((sum, r) => sum + Number(r.count), 0)

    const statusLabels: Record<string, string> = {
      PENDING: 'Pending',
      APPRAISED: 'Appraised',
      PENDING_APPROVAL: 'Pending Approval',
      APPROVED: 'Approved',
      COMPLETED: 'Completed',
      REJECTED: 'Rejected',
      CANCELLED: 'Cancelled',
    }

    return results.map((row) => ({
      status: row.status,
      label: statusLabels[row.status] || row.status,
      count: Number(row.count),
      value: Number(row.value || 0),
      percentage: total > 0 ? Math.round((Number(row.count) / total) * 1000) / 10 : 0,
    }))
  }

  /**
   * Get valuation analysis metrics
   */
  async getValuationMetrics(tenantId: string, dateRange: DateRange, branchFilter: object): Promise<ValuationMetrics> {
    // Basic valuation averages
    const avgStats = await prisma.$queryRaw<
      {
        count: bigint
        avg_market: number | null
        avg_offered: number | null
        avg_accepted: number | null
        avg_discount: number | null
        avg_discount_pct: number | null
      }[]
    >`
      SELECT
        COUNT(*) as count,
        AVG(market_value) as avg_market,
        AVG(offered_value) as avg_offered,
        AVG(accepted_value) as avg_accepted,
        AVG(market_value - accepted_value) as avg_discount,
        AVG((market_value - accepted_value) / NULLIF(market_value, 0) * 100) as avg_discount_pct
      FROM trade_ins
      WHERE tenant_id = ${tenantId}
        AND deleted_at IS NULL
        AND market_value IS NOT NULL
        AND accepted_value IS NOT NULL
        AND market_value > 0
        AND created_at >= ${dateRange.startDate}
        AND created_at <= ${dateRange.endDate}
    `

    // Margin distribution (percentage buckets)
    const marginBuckets = await prisma.$queryRaw<
      {
        bucket: string
        count: bigint
      }[]
    >`
      SELECT
        CASE
          WHEN (market_value - accepted_value) / NULLIF(market_value, 0) * 100 < 5 THEN '0-5%'
          WHEN (market_value - accepted_value) / NULLIF(market_value, 0) * 100 < 10 THEN '5-10%'
          WHEN (market_value - accepted_value) / NULLIF(market_value, 0) * 100 < 15 THEN '10-15%'
          WHEN (market_value - accepted_value) / NULLIF(market_value, 0) * 100 < 20 THEN '15-20%'
          ELSE '20%+'
        END as bucket,
        COUNT(*) as count
      FROM trade_ins
      WHERE tenant_id = ${tenantId}
        AND deleted_at IS NULL
        AND market_value IS NOT NULL
        AND accepted_value IS NOT NULL
        AND market_value > 0
        AND created_at >= ${dateRange.startDate}
        AND created_at <= ${dateRange.endDate}
      GROUP BY bucket
      ORDER BY bucket
    `

    const s = avgStats[0] || {
      count: BigInt(0),
      avg_market: 0,
      avg_offered: 0,
      avg_accepted: 0,
      avg_discount: 0,
      avg_discount_pct: 0,
    }

    const totalBuckets = marginBuckets.reduce((sum, b) => sum + Number(b.count), 0)

    return {
      count: Number(s.count),
      avgMarketValue: Math.round(Number(s.avg_market || 0)),
      avgOfferedValue: Math.round(Number(s.avg_offered || 0)),
      avgAcceptedValue: Math.round(Number(s.avg_accepted || 0)),
      avgDiscount: Math.round(Number(s.avg_discount || 0)),
      avgDiscountPercent: Math.round(Number(s.avg_discount_pct || 0) * 10) / 10,
      marginDistribution: marginBuckets.map((b) => ({
        range: b.bucket,
        count: Number(b.count),
        percentage: totalBuckets > 0 ? Math.round((Number(b.count) / totalBuckets) * 1000) / 10 : 0,
      })),
    }
  }

  /**
   * Get breakdown by overall condition
   */
  async getConditionBreakdown(
    tenantId: string,
    dateRange: DateRange,
    branchFilter: object
  ): Promise<ConditionBreakdown[]> {
    const results = await prisma.$queryRaw<
      {
        condition: string | null
        count: bigint
        avg_accepted: number | null
        avg_mileage: number | null
      }[]
    >`
      SELECT
        COALESCE(overall_condition::text, 'Not Assessed') as condition,
        COUNT(*) as count,
        AVG(accepted_value) as avg_accepted,
        AVG(mileage) as avg_mileage
      FROM trade_ins
      WHERE tenant_id = ${tenantId}
        AND deleted_at IS NULL
        AND created_at >= ${dateRange.startDate}
        AND created_at <= ${dateRange.endDate}
      GROUP BY overall_condition
      ORDER BY count DESC
    `

    const total = results.reduce((sum, r) => sum + Number(r.count), 0)

    return results.map((row) => ({
      condition: row.condition || 'Not Assessed',
      count: Number(row.count),
      percentage: total > 0 ? Math.round((Number(row.count) / total) * 1000) / 10 : 0,
      avgAcceptedValue: Math.round(Number(row.avg_accepted || 0)),
      avgMileage: Math.round(Number(row.avg_mileage || 0)),
    }))
  }

  /**
   * Get top makes/models
   */
  async getTopMakes(tenantId: string, dateRange: DateRange, branchFilter: object): Promise<MakeModelBreakdown[]> {
    const results = await prisma.$queryRaw<
      {
        make: string
        model: string | null
        count: bigint
        total_value: number | null
        avg_value: number | null
        avg_mileage: number | null
      }[]
    >`
      SELECT
        make,
        model,
        COUNT(*) as count,
        SUM(COALESCE(accepted_value, offered_value, market_value, 0)) as total_value,
        AVG(COALESCE(accepted_value, offered_value, market_value, 0)) as avg_value,
        AVG(mileage) as avg_mileage
      FROM trade_ins
      WHERE tenant_id = ${tenantId}
        AND deleted_at IS NULL
        AND created_at >= ${dateRange.startDate}
        AND created_at <= ${dateRange.endDate}
      GROUP BY make, model
      ORDER BY count DESC
      LIMIT 10
    `

    return results.map((row) => ({
      make: row.make,
      model: row.model,
      count: Number(row.count),
      totalValue: Number(row.total_value || 0),
      avgValue: Math.round(Number(row.avg_value || 0)),
      avgMileage: Math.round(Number(row.avg_mileage || 0)),
    }))
  }

  /**
   * Get performance by branch
   */
  async getPerformanceByBranch(tenantId: string, dateRange: DateRange): Promise<BranchPerformance[]> {
    const results = await prisma.$queryRaw<
      {
        branch_id: string
        branch_name: string
        total: bigint
        completed: bigint
        total_value: number | null
        avg_value: number | null
        avg_appraisal_hours: number | null
      }[]
    >`
      SELECT
        b.id as branch_id,
        b.name as branch_name,
        COUNT(t.id) as total,
        COUNT(t.id) FILTER (WHERE t.status = 'COMPLETED') as completed,
        SUM(COALESCE(t.accepted_value, t.offered_value, 0)) FILTER (WHERE t.status = 'COMPLETED') as total_value,
        AVG(COALESCE(t.accepted_value, t.offered_value, 0)) FILTER (WHERE t.status = 'COMPLETED') as avg_value,
        AVG(EXTRACT(EPOCH FROM (t.appraised_at - t.created_at)) / 3600) FILTER (WHERE t.appraised_at IS NOT NULL) as avg_appraisal_hours
      FROM branches b
      LEFT JOIN trade_ins t ON t.branch_id = b.id
        AND t.deleted_at IS NULL
        AND t.created_at >= ${dateRange.startDate}
        AND t.created_at <= ${dateRange.endDate}
      WHERE b.tenant_id = ${tenantId}
        AND b.deleted_at IS NULL
      GROUP BY b.id, b.name
      HAVING COUNT(t.id) > 0
      ORDER BY total_value DESC NULLS LAST
    `

    return results.map((row) => {
      const total = Number(row.total)
      const completed = Number(row.completed)
      return {
        id: row.branch_id,
        name: row.branch_name,
        totalTradeIns: total,
        completedTradeIns: completed,
        completionRate: total > 0 ? Math.round((completed / total) * 1000) / 10 : 0,
        totalValue: Number(row.total_value || 0),
        avgValue: Math.round(Number(row.avg_value || 0)),
        avgTimeToAppraisal: Math.round(Number(row.avg_appraisal_hours || 0) * 10) / 10,
      }
    })
  }

  /**
   * Get performance by appraiser
   */
  async getPerformanceByAppraiser(
    tenantId: string,
    dateRange: DateRange,
    branchFilter: object
  ): Promise<AppraiserPerformance[]> {
    const results = await prisma.$queryRaw<
      {
        appraiser_id: string
        appraiser_name: string
        total_appraised: bigint
        total_completed: bigint
        total_value: number | null
        avg_value: number | null
        avg_margin: number | null
      }[]
    >`
      SELECT
        u.id as appraiser_id,
        CONCAT(u.first_name, ' ', u.last_name) as appraiser_name,
        COUNT(t.id) as total_appraised,
        COUNT(t.id) FILTER (WHERE t.status = 'COMPLETED') as total_completed,
        SUM(t.accepted_value) FILTER (WHERE t.status = 'COMPLETED') as total_value,
        AVG(t.accepted_value) FILTER (WHERE t.status = 'COMPLETED') as avg_value,
        AVG(t.market_value - t.accepted_value) FILTER (WHERE t.status = 'COMPLETED' AND t.market_value IS NOT NULL AND t.accepted_value IS NOT NULL) as avg_margin
      FROM users u
      INNER JOIN tenant_users tu ON tu.user_id = u.id AND tu.tenant_id = ${tenantId}
      LEFT JOIN trade_ins t ON t.appraised_by = u.id
        AND t.tenant_id = ${tenantId}
        AND t.deleted_at IS NULL
        AND t.created_at >= ${dateRange.startDate}
        AND t.created_at <= ${dateRange.endDate}
      GROUP BY u.id, u.first_name, u.last_name
      HAVING COUNT(t.id) > 0
      ORDER BY total_value DESC NULLS LAST
      LIMIT 20
    `

    return results.map((row) => {
      const totalAppraised = Number(row.total_appraised)
      const totalCompleted = Number(row.total_completed)
      return {
        id: row.appraiser_id,
        name: row.appraiser_name,
        totalAppraised,
        totalCompleted,
        completionRate: totalAppraised > 0 ? Math.round((totalCompleted / totalAppraised) * 1000) / 10 : 0,
        totalValue: Number(row.total_value || 0),
        avgValue: Math.round(Number(row.avg_value || 0)),
        avgMargin: Math.round(Number(row.avg_margin || 0)),
      }
    })
  }

  /**
   * Get time series data for trade-in trends
   */
  async getTimeSeries(tenantId: string, dateRange: DateRange, branchFilter: object): Promise<TradeInTimeSeriesPoint[]> {
    const results = await prisma.$queryRaw<
      {
        date: Date
        new_trade_ins: bigint
        completed_trade_ins: bigint
        accepted_value: number | null
        market_value: number | null
      }[]
    >`
      SELECT
        DATE(created_at) as date,
        COUNT(*) as new_trade_ins,
        COUNT(*) FILTER (WHERE status = 'COMPLETED') as completed_trade_ins,
        SUM(accepted_value) FILTER (WHERE status = 'COMPLETED') as accepted_value,
        SUM(market_value) as market_value
      FROM trade_ins
      WHERE tenant_id = ${tenantId}
        AND deleted_at IS NULL
        AND created_at >= ${dateRange.startDate}
        AND created_at <= ${dateRange.endDate}
      GROUP BY DATE(created_at)
      ORDER BY date ASC
    `

    return results.map((row) => ({
      date: row.date.toISOString().split('T')[0],
      newTradeIns: Number(row.new_trade_ins),
      completedTradeIns: Number(row.completed_trade_ins),
      acceptedValue: Number(row.accepted_value || 0),
      marketValue: Number(row.market_value || 0),
    }))
  }

  /**
   * Get just KPIs (lighter endpoint)
   */
  async getKPIsOnly(request: FastifyRequest, dateRange: DateRange): Promise<TradeInKPIs> {
    const tenantId = request.tenant!.id
    const branchFilter = await getBranchFilter(request)
    return this.getKPIs(tenantId, dateRange, branchFilter)
  }

  /**
   * Get just time series (lighter endpoint)
   */
  async getTimeSeriesOnly(request: FastifyRequest, dateRange: DateRange): Promise<TradeInTimeSeriesPoint[]> {
    const tenantId = request.tenant!.id
    const branchFilter = await getBranchFilter(request)
    return this.getTimeSeries(tenantId, dateRange, branchFilter)
  }
}

// Export singleton instance
export const tradeInAnalyticsService = new TradeInAnalyticsService()
