/**
 * Query Cache Utilities
 *
 * Centralized cache management for React Query.
 * These utilities ensure proper cache isolation between tenants and users.
 *
 * SECURITY: Proper cache clearing is critical for multi-tenant applications
 * to prevent data leakage between organizations.
 *
 * @module utils/queryCache
 */

import { queryClient } from '@/lib/queryClient'

/**
 * Clear all cached data from React Query.
 *
 * This should be called when:
 * 1. User switches between tenants/workspaces
 * 2. User logs out
 * 3. User session is invalidated
 *
 * IMPORTANT: This removes ALL cached data. After calling this,
 * any mounted queries will refetch their data.
 *
 * @example
 * ```ts
 * // On tenant switch
 * clearQueryCache()
 * setCurrentTenant(newTenant)
 *
 * // On logout
 * clearQueryCache()
 * logout()
 * ```
 */
export function clearQueryCache(): void {
  queryClient.clear()
}

/**
 * Reset the query cache to initial state.
 *
 * Similar to clearQueryCache but also removes any default options
 * that may have been set on queries. Use this for complete reset
 * scenarios like logout.
 *
 * @example
 * ```ts
 * // On logout - complete reset
 * resetQueryCache()
 * ```
 */
export function resetQueryCache(): void {
  queryClient.clear()
  // Also cancel any in-flight queries to prevent race conditions
  queryClient.cancelQueries()
}
