/**
 * Trade-In Analytics API Hooks
 *
 * Hooks for the trade-in analytics and reporting dashboard.
 * Fetches KPIs, pipeline data, valuation metrics, and performance breakdowns.
 *
 * Industry KPIs tracked:
 * - Completion Rate (target: 35-50%)
 * - Average Margin (market - accepted value)
 * - Average Time to Appraisal
 *
 * @module hooks/api/useTradeInAnalytics
 */

import { useQuery } from '@tanstack/react-query'
import api from '@/lib/api'

// ============================================================================
// Types - Analytics Response Types
// ============================================================================

/**
 * Date range for trade-in analytics queries
 */
export interface TradeInAnalyticsDateRange {
  startDate: string // ISO date string (YYYY-MM-DD)
  endDate: string // ISO date string (YYYY-MM-DD)
}

/**
 * Trade-In KPI metrics
 */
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

/**
 * Pipeline stage data
 */
export interface PipelineStage {
  status: string
  label: string
  count: number
  value: number
  percentage: number
}

/**
 * Valuation analysis metrics
 */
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

/**
 * Condition breakdown
 */
export interface ConditionBreakdown {
  condition: string
  count: number
  percentage: number
  avgAcceptedValue: number
  avgMileage: number
}

/**
 * Make/model breakdown
 */
export interface MakeModelBreakdown {
  make: string
  model: string | null
  count: number
  totalValue: number
  avgValue: number
  avgMileage: number
}

/**
 * Branch performance
 */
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

/**
 * Appraiser performance
 */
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

/**
 * Time series data point
 */
export interface TradeInTimeSeriesPoint {
  date: string
  newTradeIns: number
  completedTradeIns: number
  acceptedValue: number
  marketValue: number
}

/**
 * Full analytics dashboard response
 */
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
// Query Keys
// ============================================================================

export const tradeInAnalyticsKeys = {
  all: ['trade-in-analytics'] as const,
  dashboard: (dateRange: TradeInAnalyticsDateRange) => [...tradeInAnalyticsKeys.all, 'dashboard', dateRange] as const,
  kpis: (dateRange: TradeInAnalyticsDateRange) => [...tradeInAnalyticsKeys.all, 'kpis', dateRange] as const,
  timeSeries: (dateRange: TradeInAnalyticsDateRange) =>
    [...tradeInAnalyticsKeys.all, 'time-series', dateRange] as const,
}

// ============================================================================
// Response Types
// ============================================================================

interface DashboardResponse {
  success: boolean
  data: TradeInAnalyticsDashboard
}

interface KPIsResponse {
  success: boolean
  data: TradeInKPIs
}

interface TimeSeriesResponse {
  success: boolean
  data: TradeInTimeSeriesPoint[]
}

// ============================================================================
// Hooks
// ============================================================================

/**
 * Get full trade-in analytics dashboard
 * Fetches all metrics in a single request for initial load
 *
 * @param dateRange - Date range to filter analytics
 */
export function useTradeInAnalyticsDashboard(dateRange: TradeInAnalyticsDateRange) {
  return useQuery({
    queryKey: tradeInAnalyticsKeys.dashboard(dateRange),
    queryFn: async () => {
      const response = await api.get<DashboardResponse>('/automotive/trade-ins/analytics/dashboard', {
        params: {
          startDate: dateRange.startDate,
          endDate: dateRange.endDate,
        },
      })
      return response.data.data
    },
    staleTime: 60000, // 1 minute - analytics data doesn't need frequent refreshes
    gcTime: 300000, // 5 minute cache
  })
}

/**
 * Get trade-in KPIs only
 * Useful for header metrics that need separate caching
 *
 * @param dateRange - Date range to filter
 */
export function useTradeInKPIs(dateRange: TradeInAnalyticsDateRange) {
  return useQuery({
    queryKey: tradeInAnalyticsKeys.kpis(dateRange),
    queryFn: async () => {
      const response = await api.get<KPIsResponse>('/automotive/trade-ins/analytics/kpis', {
        params: {
          startDate: dateRange.startDate,
          endDate: dateRange.endDate,
        },
      })
      return response.data.data
    },
    staleTime: 60000,
  })
}

/**
 * Get time series data for trend charts
 *
 * @param dateRange - Date range to fetch
 */
export function useTradeInTimeSeries(dateRange: TradeInAnalyticsDateRange) {
  return useQuery({
    queryKey: tradeInAnalyticsKeys.timeSeries(dateRange),
    queryFn: async () => {
      const response = await api.get<TimeSeriesResponse>('/automotive/trade-ins/analytics/time-series', {
        params: {
          startDate: dateRange.startDate,
          endDate: dateRange.endDate,
        },
      })
      return response.data.data
    },
    staleTime: 60000,
  })
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Get default date range (last 30 days)
 */
export function getDefaultTradeInDateRange(): TradeInAnalyticsDateRange {
  const endDate = new Date()
  const startDate = new Date()
  startDate.setDate(startDate.getDate() - 30)

  return {
    startDate: startDate.toISOString().split('T')[0],
    endDate: endDate.toISOString().split('T')[0],
  }
}

/**
 * Get date range for last N days
 */
export function getTradeInDateRangeForDays(days: number): TradeInAnalyticsDateRange {
  const endDate = new Date()
  const startDate = new Date()
  startDate.setDate(startDate.getDate() - days)

  return {
    startDate: startDate.toISOString().split('T')[0],
    endDate: endDate.toISOString().split('T')[0],
  }
}

/**
 * Get date range for this month
 */
export function getThisMonthTradeInDateRange(): TradeInAnalyticsDateRange {
  const now = new Date()
  const startDate = new Date(now.getFullYear(), now.getMonth(), 1)
  const endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0)

  return {
    startDate: startDate.toISOString().split('T')[0],
    endDate: endDate.toISOString().split('T')[0],
  }
}

/**
 * Get date range for last month
 */
export function getLastMonthTradeInDateRange(): TradeInAnalyticsDateRange {
  const now = new Date()
  const startDate = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const endDate = new Date(now.getFullYear(), now.getMonth(), 0)

  return {
    startDate: startDate.toISOString().split('T')[0],
    endDate: endDate.toISOString().split('T')[0],
  }
}

/**
 * Get date range for this year (YTD)
 */
export function getYTDTradeInDateRange(): TradeInAnalyticsDateRange {
  const now = new Date()
  const startDate = new Date(now.getFullYear(), 0, 1)

  return {
    startDate: startDate.toISOString().split('T')[0],
    endDate: now.toISOString().split('T')[0],
  }
}

/**
 * Format completion rate for display
 * @example "65.5%" or "N/A"
 */
export function formatCompletionRate(rate: number | undefined): string {
  if (rate === undefined || rate === null) return 'N/A'
  return `${rate.toFixed(1)}%`
}

/**
 * Get color class for completion rate
 */
export function getCompletionRateColor(rate: number): string {
  if (rate >= 50) return 'text-green-600 dark:text-green-400'
  if (rate >= 35) return 'text-blue-600 dark:text-blue-400'
  if (rate >= 20) return 'text-yellow-600 dark:text-yellow-400'
  return 'text-red-500 dark:text-red-400'
}

/**
 * Get color class for margin percentage
 */
export function getMarginColor(marginPercent: number): string {
  if (marginPercent >= 15) return 'text-green-600 dark:text-green-400'
  if (marginPercent >= 10) return 'text-blue-600 dark:text-blue-400'
  if (marginPercent >= 5) return 'text-yellow-600 dark:text-yellow-400'
  return 'text-red-500 dark:text-red-400'
}

/**
 * Get status color for pipeline visualization
 */
export function getPipelineStatusColor(status: string): string {
  const colors: Record<string, string> = {
    PENDING: 'bg-gray-500',
    APPRAISED: 'bg-blue-500',
    PENDING_APPROVAL: 'bg-yellow-500',
    APPROVED: 'bg-green-500',
    COMPLETED: 'bg-emerald-600',
    REJECTED: 'bg-red-500',
    CANCELLED: 'bg-gray-400',
  }
  return colors[status] || 'bg-gray-500'
}

/**
 * Get condition badge color
 */
export function getConditionColor(condition: string): string {
  const colors: Record<string, string> = {
    EXCELLENT: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
    GOOD: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
    FAIR: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
    POOR: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
  }
  return colors[condition] || 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
}
