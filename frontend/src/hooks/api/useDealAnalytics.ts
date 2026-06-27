/**
 * Deal Analytics API Hooks
 *
 * Hooks for the deal/sales analytics and reporting dashboard.
 * Fetches KPIs, time series data, and performance breakdowns.
 *
 * @module hooks/api/useDealAnalytics
 */

import { useQuery } from '@tanstack/react-query'
import api from '@/lib/api'

// ============================================================================
// Types - Analytics Response Types
// ============================================================================

/**
 * Date range for deal analytics queries
 */
export interface DealAnalyticsDateRange {
  startDate: string // ISO date string (YYYY-MM-DD)
  endDate: string // ISO date string (YYYY-MM-DD)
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
// Query Keys
// ============================================================================

export const dealAnalyticsKeys = {
  all: ['deal-analytics'] as const,
  dashboard: (dateRange: DealAnalyticsDateRange) => [...dealAnalyticsKeys.all, 'dashboard', dateRange] as const,
  kpis: (dateRange: DealAnalyticsDateRange) => [...dealAnalyticsKeys.all, 'kpis', dateRange] as const,
  timeSeries: (dateRange: DealAnalyticsDateRange) => [...dealAnalyticsKeys.all, 'time-series', dateRange] as const,
}

// ============================================================================
// Response Types
// ============================================================================

interface DashboardResponse {
  success: boolean
  data: DealAnalyticsDashboard
}

interface KPIsResponse {
  success: boolean
  data: DealKPIs
}

interface TimeSeriesResponse {
  success: boolean
  data: SalesTimeSeriesPoint[]
}

// ============================================================================
// Hooks
// ============================================================================

/**
 * Get full deal analytics dashboard
 * Fetches all metrics in a single request for initial load
 *
 * @param dateRange - Date range to filter analytics
 */
export function useDealAnalyticsDashboard(dateRange: DealAnalyticsDateRange) {
  return useQuery({
    queryKey: dealAnalyticsKeys.dashboard(dateRange),
    queryFn: async () => {
      const response = await api.get<DashboardResponse>('/deals/analytics/dashboard', {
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
 * Get deal KPIs only
 * Useful for header metrics that need separate caching
 *
 * @param dateRange - Date range to filter
 */
export function useDealKPIs(dateRange: DealAnalyticsDateRange) {
  return useQuery({
    queryKey: dealAnalyticsKeys.kpis(dateRange),
    queryFn: async () => {
      const response = await api.get<KPIsResponse>('/deals/analytics/kpis', {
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
export function useDealTimeSeries(dateRange: DealAnalyticsDateRange) {
  return useQuery({
    queryKey: dealAnalyticsKeys.timeSeries(dateRange),
    queryFn: async () => {
      const response = await api.get<TimeSeriesResponse>('/deals/analytics/time-series', {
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
export function getDefaultDealDateRange(): DealAnalyticsDateRange {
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
export function getDealDateRangeForDays(days: number): DealAnalyticsDateRange {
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
export function getThisMonthDealDateRange(): DealAnalyticsDateRange {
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
export function getLastMonthDealDateRange(): DealAnalyticsDateRange {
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
export function getYTDDealDateRange(): DealAnalyticsDateRange {
  const now = new Date()
  const startDate = new Date(now.getFullYear(), 0, 1)

  return {
    startDate: startDate.toISOString().split('T')[0],
    endDate: now.toISOString().split('T')[0],
  }
}

/**
 * Format win rate for display
 * @example "65.5%" or "N/A"
 */
export function formatWinRate(rate: number | undefined): string {
  if (rate === undefined || rate === null) return 'N/A'
  return `${rate.toFixed(1)}%`
}

/**
 * Get color class for win rate
 */
export function getWinRateColor(rate: number): string {
  if (rate >= 60) return 'text-green-600 dark:text-green-400'
  if (rate >= 40) return 'text-blue-600 dark:text-blue-400'
  if (rate >= 20) return 'text-yellow-600 dark:text-yellow-400'
  return 'text-red-500 dark:text-red-400'
}

/**
 * Get color class for gross profit
 */
export function getGrossProfitColor(gross: number): string {
  if (gross >= 3000) return 'text-green-600 dark:text-green-400'
  if (gross >= 2000) return 'text-blue-600 dark:text-blue-400'
  if (gross >= 1000) return 'text-yellow-600 dark:text-yellow-400'
  return 'text-red-500 dark:text-red-400'
}
