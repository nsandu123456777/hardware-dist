/**
 * usePrefetchPagination - Prefetch next page for smoother pagination
 *
 * This hook automatically prefetches the next page of data when the user
 * is viewing a paginated list. This eliminates perceived latency when
 * navigating to the next page.
 *
 * @example
 * const { data, pagination } = useContacts({ page, limit })
 *
 * usePrefetchPagination({
 *   currentPage: page,
 *   totalPages: pagination?.totalPages ?? 1,
 *   prefetch: (nextPage) => prefetchContacts(queryClient, { ...params, page: nextPage }),
 * })
 */

import { useEffect, useRef, useCallback } from 'react'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'

export interface UsePrefetchPaginationOptions {
  /** Current page number (1-indexed) */
  currentPage: number
  /** Total number of pages */
  totalPages: number
  /** Function to prefetch a specific page */
  prefetch: (page: number, queryClient: QueryClient) => Promise<void>
  /** Whether prefetching is enabled (default: true) */
  enabled?: boolean
  /** Delay in ms before prefetching (default: 100) */
  delay?: number
}

/**
 * Hook that prefetches the next page of paginated data
 */
export function usePrefetchPagination({
  currentPage,
  totalPages,
  prefetch,
  enabled = true,
  delay = 100,
}: UsePrefetchPaginationOptions) {
  const queryClient = useQueryClient()
  const prefetchedRef = useRef<Set<number>>(new Set())

  useEffect(() => {
    if (!enabled) return

    const nextPage = currentPage + 1

    // Don't prefetch if:
    // - We're on the last page
    // - We've already prefetched this page
    if (nextPage > totalPages || prefetchedRef.current.has(nextPage)) {
      return
    }

    // Small delay to avoid prefetching during rapid navigation
    const timeoutId = setTimeout(() => {
      prefetchedRef.current.add(nextPage)
      prefetch(nextPage, queryClient).catch(() => {
        // Silently ignore prefetch errors
        // Data will be fetched normally when user navigates
      })
    }, delay)

    return () => clearTimeout(timeoutId)
  }, [currentPage, totalPages, prefetch, enabled, delay, queryClient])

  // Reset prefetched pages when filter/sort changes
  // This is detected by totalPages changing significantly
  const prevTotalPagesRef = useRef(totalPages)
  useEffect(() => {
    if (Math.abs(prevTotalPagesRef.current - totalPages) > 1) {
      prefetchedRef.current.clear()
    }
    prevTotalPagesRef.current = totalPages
  }, [totalPages])
}

/**
 * Manual prefetch trigger for use on hover/focus events
 *
 * Note: The caller is responsible for memoizing params if they want
 * to prevent unnecessary resets. The hook resets on every params change.
 */
export function usePrefetchOnHover<T extends Record<string, unknown>>(
  prefetchFn: (params: T, queryClient: QueryClient) => Promise<void>,
  params: T
) {
  const queryClient = useQueryClient()
  const hasPrefetchedRef = useRef(false)
  const paramsRef = useRef(params)

  // Reset prefetch flag when params actually change (shallow compare keys)
  if (!shallowEqual(paramsRef.current, params)) {
    paramsRef.current = params
    hasPrefetchedRef.current = false
  }

  const triggerPrefetch = useCallback(() => {
    if (hasPrefetchedRef.current) return
    hasPrefetchedRef.current = true
    prefetchFn(paramsRef.current, queryClient).catch(() => {
      hasPrefetchedRef.current = false
    })
  }, [prefetchFn, queryClient])

  return { onMouseEnter: triggerPrefetch, onFocus: triggerPrefetch }
}

/** Shallow equality check for plain objects */
function shallowEqual<T extends Record<string, unknown>>(a: T, b: T): boolean {
  const keysA = Object.keys(a)
  const keysB = Object.keys(b)
  if (keysA.length !== keysB.length) return false
  return keysA.every((key) => a[key] === b[key])
}

/**
 * Create a prefetch function for a list query
 *
 * @example
 * export const prefetchContacts = createPrefetchFn<ContactListParams>(
 *   contactKeys.list,
 *   (params) => api.get('/contacts', { params }).then(r => r.data)
 * )
 */
export function createPrefetchFn<TParams, TData = unknown>(
  getQueryKey: (params: TParams) => readonly unknown[],
  queryFn: (params: TParams) => Promise<TData>
) {
  return async (params: TParams, queryClient: QueryClient): Promise<void> => {
    await queryClient.prefetchQuery({
      queryKey: getQueryKey(params),
      queryFn: () => queryFn(params),
    })
  }
}

export default usePrefetchPagination
