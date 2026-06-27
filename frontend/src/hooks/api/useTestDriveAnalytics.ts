/**
 * Test Drive Analytics API Hooks
 *
 * Hooks for the test drive analytics and reporting dashboard.
 * Fetches KPIs, time series data, and performance breakdowns.
 *
 * @module hooks/api/useTestDriveAnalytics
 * @see TEST-DRIVE-SCHEDULER-INTEGRATION.md - Phase 4: Reporting Dashboard
 */

import { useQuery } from '@tanstack/react-query'
import api from '@/lib/api'

// ============================================================================
// Types - Analytics Response Types
// ============================================================================

/**
 * Test drive KPI metrics
 */
export interface TestDriveKPIs {
  /** Total test drives in period */
  total: number
  /** Completed test drives */
  completed: number
  /** No-show count */
  noShows: number
  /** Cancelled count */
  cancelled: number
  /** Scheduled (pending) count */
  scheduled: number
  /** No-show rate (0-100) */
  noShowRate: number
  /** Completion rate (0-100) */
  completionRate: number
  /** Conversion rate - test drives that resulted in deals (0-100) */
  conversionRate: number
  /** Total deals created from test drives */
  dealsCreated: number
  /** Total deal value from test drive conversions */
  dealValue: number
  /** Average time from booking to test drive (hours) */
  avgLeadTime: number
  /** Public vs internal booking ratio */
  publicBookingRate: number
}

/**
 * Time series data point for charts
 */
export interface TimeSeriesPoint {
  date: string
  total: number
  completed: number
  noShows: number
  cancelled: number
  conversions: number
}

/**
 * Performance by entity (branch or rep)
 */
export interface PerformanceMetrics {
  id: string
  name: string
  total: number
  completed: number
  noShows: number
  noShowRate: number
  conversions: number
  conversionRate: number
  avgRating?: number
}

/**
 * Source breakdown (public link, staff, inbox)
 */
export interface SourceBreakdown {
  source: string
  label: string
  count: number
  percentage: number
  conversionRate: number
}

/**
 * Recent test drive for activity feed
 */
export interface RecentTestDrive {
  id: string
  guestName: string
  vehicleInfo: string
  branchName: string
  salesRepName: string | null
  status: string
  startTime: string
  outcome: string | null
  dealCreated: boolean
}

/**
 * Full dashboard data
 */
export interface TestDriveDashboard {
  kpis: TestDriveKPIs
  timeSeries: TimeSeriesPoint[]
  byBranch: PerformanceMetrics[]
  byRep: PerformanceMetrics[]
  bySource: SourceBreakdown[]
  recentTestDrives: RecentTestDrive[]
}

/**
 * Date range for test drive analytics queries
 */
export interface TestDriveDateRange {
  startDate: string // ISO date string (YYYY-MM-DD)
  endDate: string // ISO date string (YYYY-MM-DD)
}

// Alias for backwards compatibility within this module
type DateRange = TestDriveDateRange

// ============================================================================
// Query Keys
// ============================================================================

export const testDriveAnalyticsKeys = {
  all: ['test-drive-analytics'] as const,
  dashboard: (dateRange: DateRange) => [...testDriveAnalyticsKeys.all, 'dashboard', dateRange] as const,
  kpis: (dateRange: DateRange) => [...testDriveAnalyticsKeys.all, 'kpis', dateRange] as const,
  timeSeries: (dateRange: DateRange) => [...testDriveAnalyticsKeys.all, 'time-series', dateRange] as const,
  byBranch: (dateRange: DateRange) => [...testDriveAnalyticsKeys.all, 'by-branch', dateRange] as const,
  byRep: (dateRange: DateRange) => [...testDriveAnalyticsKeys.all, 'by-rep', dateRange] as const,
  bySource: (dateRange: DateRange) => [...testDriveAnalyticsKeys.all, 'by-source', dateRange] as const,
}

// ============================================================================
// Response Types
// ============================================================================

interface DashboardResponse {
  success: boolean
  data: TestDriveDashboard
}

interface KPIsResponse {
  success: boolean
  data: TestDriveKPIs
}

interface TimeSeriesResponse {
  success: boolean
  data: TimeSeriesPoint[]
}

interface PerformanceResponse {
  success: boolean
  data: PerformanceMetrics[]
}

interface SourceBreakdownResponse {
  success: boolean
  data: SourceBreakdown[]
}

// ============================================================================
// Hooks
// ============================================================================

/**
 * Get full test drive analytics dashboard
 * Fetches all metrics in a single request for initial load
 *
 * @param dateRange - Date range to filter analytics
 */
export function useTestDriveDashboard(dateRange: DateRange) {
  return useQuery({
    queryKey: testDriveAnalyticsKeys.dashboard(dateRange),
    queryFn: async () => {
      const response = await api.get<DashboardResponse>('/automotive/test-drives/scheduler/analytics/dashboard', {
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
 * Get test drive KPIs only
 * Useful for header metrics that need separate caching
 *
 * @param dateRange - Date range to filter
 */
export function useTestDriveKPIs(dateRange: DateRange) {
  return useQuery({
    queryKey: testDriveAnalyticsKeys.kpis(dateRange),
    queryFn: async () => {
      const response = await api.get<KPIsResponse>('/automotive/test-drives/scheduler/analytics/kpis', {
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
export function useTestDriveTimeSeries(dateRange: DateRange) {
  return useQuery({
    queryKey: testDriveAnalyticsKeys.timeSeries(dateRange),
    queryFn: async () => {
      const response = await api.get<TimeSeriesResponse>('/automotive/test-drives/scheduler/analytics/time-series', {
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
 * Get performance by branch
 *
 * @param dateRange - Date range to filter
 */
export function useTestDriveByBranch(dateRange: DateRange) {
  return useQuery({
    queryKey: testDriveAnalyticsKeys.byBranch(dateRange),
    queryFn: async () => {
      const response = await api.get<PerformanceResponse>('/automotive/test-drives/scheduler/analytics/by-branch', {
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
 * Get performance by sales rep
 *
 * @param dateRange - Date range to filter
 */
export function useTestDriveByRep(dateRange: DateRange) {
  return useQuery({
    queryKey: testDriveAnalyticsKeys.byRep(dateRange),
    queryFn: async () => {
      const response = await api.get<PerformanceResponse>('/automotive/test-drives/scheduler/analytics/by-rep', {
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
 * Get breakdown by booking source
 *
 * @param dateRange - Date range to filter
 */
export function useTestDriveBySource(dateRange: DateRange) {
  return useQuery({
    queryKey: testDriveAnalyticsKeys.bySource(dateRange),
    queryFn: async () => {
      const response = await api.get<SourceBreakdownResponse>('/automotive/test-drives/scheduler/analytics/by-source', {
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
export function getDefaultDateRange(): DateRange {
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
export function getDateRangeForDays(days: number): DateRange {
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
export function getThisMonthDateRange(): DateRange {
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
export function getLastMonthDateRange(): DateRange {
  const now = new Date()
  const startDate = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const endDate = new Date(now.getFullYear(), now.getMonth(), 0)

  return {
    startDate: startDate.toISOString().split('T')[0],
    endDate: endDate.toISOString().split('T')[0],
  }
}

/**
 * Format conversion rate for display
 * @example "15.2%" or "N/A"
 */
export function formatConversionRate(rate: number | undefined): string {
  if (rate === undefined || rate === null) return 'N/A'
  return `${rate.toFixed(1)}%`
}

/**
 * Get color class for conversion rate
 */
export function getConversionRateColor(rate: number): string {
  if (rate >= 30) return 'text-green-600 dark:text-green-400'
  if (rate >= 15) return 'text-blue-600 dark:text-blue-400'
  if (rate >= 5) return 'text-yellow-600 dark:text-yellow-400'
  return 'text-gray-500 dark:text-gray-400'
}

/**
 * Get color class for no-show rate (lower is better)
 */
export function getNoShowRateColor(rate: number): string {
  if (rate <= 5) return 'text-green-600 dark:text-green-400'
  if (rate <= 15) return 'text-yellow-600 dark:text-yellow-400'
  if (rate <= 25) return 'text-orange-600 dark:text-orange-400'
  return 'text-red-600 dark:text-red-400'
}

/**
 * Format status for display
 */
export function formatTestDriveStatus(status: string): {
  label: string
  color: string
} {
  const statusConfig: Record<string, { label: string; color: string }> = {
    SCHEDULED: { label: 'Scheduled', color: 'bg-blue-100 text-blue-700' },
    COMPLETED: { label: 'Completed', color: 'bg-green-100 text-green-700' },
    NO_SHOW: { label: 'No Show', color: 'bg-red-100 text-red-700' },
    CANCELLED: { label: 'Cancelled', color: 'bg-gray-100 text-gray-700' },
  }

  return statusConfig[status] || { label: status, color: 'bg-gray-100 text-gray-700' }
}
