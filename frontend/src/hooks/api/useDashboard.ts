/**
 * useDashboard.ts - React Query Hooks for Dashboard Data Fetching
 *
 * This module provides hooks for fetching dashboard data using React Query
 * (TanStack Query). It supports two dashboard API versions:
 *
 * 1. useDashboard (v1): Traditional dashboard with stats, tasks, deals, activity
 * 2. useDashboardV2: Urgency-focused action queue dashboard
 *
 * Benefits of using React Query for dashboard data:
 * - Automatic caching and background refetching
 * - Deduplication of requests (multiple components sharing same data)
 * - Loading and error states handled automatically
 * - Optimistic updates for mutations
 * - Prefetching support for instant navigation
 *
 * The dashboard endpoint aggregates data from multiple sources into a single
 * API call, which is more efficient than making separate requests for each
 * dashboard widget.
 *
 * @module useDashboard
 */

import { useQuery, type QueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type { ApiResponse, DashboardData, DashboardV2Data } from '@/types/api'

/**
 * Query Keys for Dashboard
 *
 * Query keys are used by React Query to:
 * - Cache query results
 * - Identify queries for invalidation
 * - Enable data sharing between components
 *
 * The dashboard has a simple key structure since it's a read-only
 * aggregated view with no filtering parameters.
 *
 * Key structure:
 * - ['dashboard']: Base key for all dashboard queries
 * - ['dashboard', 'data']: v1 dashboard data
 * - ['dashboard', 'v2']: v2 dashboard data
 *
 * We export the keys for use in:
 * - Prefetching (before navigation)
 * - Cache invalidation (after mutations)
 * - Manual cache updates
 */
export const dashboardKeys = {
  all: ['dashboard'] as const,
  data: () => [...dashboardKeys.all, 'data'] as const,
  v2: () => [...dashboardKeys.all, 'v2'] as const,
}

/**
 * Backend response shape for dashboard endpoint
 * The API wraps the dashboard data in a 'dashboard' property
 */
interface DashboardApiResponse {
  dashboard: DashboardData
}

/**
 * useDashboard Hook
 *
 * Fetches all dashboard data in a single API call. This replaces
 * the previous approach of making 7+ separate API calls on the
 * dashboard page, significantly improving load times.
 *
 * Data included:
 * - Summary counts (contacts, companies, deals, pipeline value)
 * - Upcoming tasks (top 10, sorted by due date)
 * - Top deals by value (top 4)
 * - Recent activity feed (last 5)
 * - Pipeline overview with stage counts
 *
 * React Query configuration:
 * - Uses default staleTime (0ms) - data is considered stale immediately
 * - Uses default cacheTime (5min) - cached data kept for 5 minutes
 * - Refetches on window focus and reconnect
 *
 * @returns Query result object with:
 *   - data: DashboardData | undefined
 *   - isLoading: boolean (true during initial fetch)
 *   - isFetching: boolean (true during any fetch)
 *   - error: Error | null
 *   - refetch: Function to manually trigger refetch
 *
 * @example
 * ```tsx
 * const { data, isLoading, error } = useDashboard()
 *
 * if (isLoading) return <Spinner />
 * if (error) return <ErrorMessage error={error} />
 *
 * const { counts, tasks, topDeals, recentActivity, pipeline } = data
 * ```
 */
export function useDashboard() {
  return useQuery({
    // Unique key for this query - enables caching and deduplication
    queryKey: dashboardKeys.data(),
    // Async function that fetches the data
    queryFn: async () => {
      // Make GET request to /dashboard endpoint
      const response = await api.get<ApiResponse<DashboardApiResponse>>('/dashboard')
      // Extract the nested dashboard object from the response
      return response.data.data.dashboard
    },
  })
}

/**
 * Prefetch dashboard data
 *
 * Prefetching loads data into the React Query cache BEFORE it's needed.
 * This enables instant page transitions by having data ready when the
 * user navigates to the dashboard.
 *
 * Common use cases:
 * - After login: Start loading dashboard data while redirect happens
 * - On hover: Load data when user hovers over dashboard nav link
 * - On route focus: Load data when dashboard route is likely next
 *
 * The prefetched data:
 * - Is stored in the query cache
 * - Will be used by useDashboard() when mounted
 * - Follows the same stale/cache time rules as normal queries
 *
 * @param queryClient - The React Query client instance (from useQueryClient or global)
 *
 * @example
 * ```tsx
 * import { queryClient } from '@/main'
 *
 * // After login success
 * await prefetchDashboard(queryClient)
 * navigate('/dashboard')
 *
 * // Or on hover over nav link
 * <NavLink
 *   to="/dashboard"
 *   onMouseEnter={() => prefetchDashboard(queryClient)}
 * >
 *   Dashboard
 * </NavLink>
 * ```
 */
export async function prefetchDashboard(queryClient: QueryClient) {
  await queryClient.prefetchQuery({
    queryKey: dashboardKeys.data(),
    queryFn: async () => {
      const response = await api.get<ApiResponse<DashboardApiResponse>>('/dashboard')
      return response.data.data.dashboard
    },
  })
}

// =============================================================================
// Dashboard V2 - Action Queue Based Dashboard
// =============================================================================

/**
 * Backend response shape for dashboard v2 endpoint
 * Similar to v1, wraps data in a 'dashboard' property
 */
interface DashboardV2ApiResponse {
  dashboard: DashboardV2Data
}

/**
 * useDashboardV2 Hook
 *
 * Fetches urgency-focused dashboard data with action items aggregated from
 * multiple sources: tasks, inbox messages, quotes, deals, and bookings.
 *
 * This is the data source for DashboardV2.tsx which presents an action-oriented
 * view of what needs attention NOW rather than a traditional stats-heavy dashboard.
 *
 * Data included:
 * - Greeting with user name and time of day (morning/afternoon/evening)
 * - Summary counts (overdue items, items due today, today's meetings)
 * - Action items sorted by urgency tier:
 *   - 'overdue': Items past their due date
 *   - 'today': Items due today
 *   - 'this_week': Items due within the current week
 * - Pipeline pulse (closing value this month, stalled deals count, active deals)
 *
 * Each action item includes:
 * - id, type (task/inbox/quote/deal/booking)
 * - title, subtitle, href (for navigation)
 * - urgencyTier, urgencyLabel
 * - metadata specific to the item type
 *
 * @returns Query result object with DashboardV2Data
 *
 * @example
 * ```tsx
 * const { data, isLoading, error } = useDashboardV2()
 *
 * if (isLoading) return <Spinner />
 * if (error) return <ErrorMessage error={error} />
 *
 * const { greeting, summary, actionItems, pipelinePulse } = data
 * ```
 */
export function useDashboardV2() {
  return useQuery({
    queryKey: dashboardKeys.v2(),
    queryFn: async () => {
      const response = await api.get<ApiResponse<DashboardV2ApiResponse>>('/dashboard/v2')
      return response.data.data.dashboard
    },
  })
}

/**
 * Prefetch dashboard v2 data
 *
 * Can be called from the login handler or on hover over the dashboard
 * nav link to preload data before navigation.
 *
 * @param queryClient - The React Query client instance
 *
 * @see prefetchDashboard for detailed usage examples
 */
export async function prefetchDashboardV2(queryClient: QueryClient) {
  await queryClient.prefetchQuery({
    queryKey: dashboardKeys.v2(),
    queryFn: async () => {
      const response = await api.get<ApiResponse<DashboardV2ApiResponse>>('/dashboard/v2')
      return response.data.data.dashboard
    },
  })
}
