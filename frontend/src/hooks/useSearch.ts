import { useState, useCallback, useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useDebouncedValue } from './useDebouncedValue'

/**
 * Configuration options for useSearch hook
 */
interface UseSearchOptions {
  /**
   * Sync search query to URL params (?search=...)
   * Enables shareable/bookmarkable search URLs
   * @default false
   */
  syncToUrl?: boolean

  /**
   * URL parameter name to use when syncToUrl is true
   * @default 'search'
   */
  urlParam?: string

  /**
   * Debounce delay in milliseconds
   * @default 300
   */
  debounceMs?: number

  /**
   * Reset page param to 1 when search changes (when using URL sync)
   * @default true
   */
  resetPageOnChange?: boolean

  /**
   * Initial search value (overridden by URL param if syncToUrl is true)
   * @default ''
   */
  initialValue?: string
}

/**
 * Return type for useSearch hook
 */
interface UseSearchReturn {
  /** Current search input value (updates immediately on user input) */
  query: string

  /** Debounced search value (use this for API calls) */
  debouncedQuery: string

  /** Update the search query */
  setQuery: (value: string) => void

  /** Clear the search query */
  clearQuery: () => void

  /** Whether search is active (non-empty debounced query) */
  isSearching: boolean
}

/**
 * useSearch - Unified search state management with optional URL sync and debouncing
 *
 * Provides a standardized way to handle search inputs across the application:
 * - Immediate state updates for responsive UI (query)
 * - Debounced value for API calls (debouncedQuery)
 * - Optional URL parameter synchronization for shareable searches
 * - Automatic page reset when search changes
 *
 * @param options - Configuration options
 * @returns Search state and control functions
 *
 * @example
 * ```tsx
 * // Basic usage (no URL sync)
 * const { query, debouncedQuery, setQuery } = useSearch()
 *
 * // With URL sync (?search=...)
 * const { query, debouncedQuery, setQuery } = useSearch({ syncToUrl: true })
 *
 * // Use debouncedQuery for API calls
 * const { data } = useContacts({ search: debouncedQuery || undefined })
 *
 * // Use query for the input value
 * <SearchInput value={query} onChange={(e) => setQuery(e.target.value)} />
 * ```
 */
export function useSearch(options: UseSearchOptions = {}): UseSearchReturn {
  const {
    syncToUrl = false,
    urlParam = 'search',
    debounceMs = 300,
    resetPageOnChange = true,
    initialValue = '',
  } = options

  // Always call useSearchParams unconditionally (React rules of hooks)
  // Only use the result if syncToUrl is enabled
  const [searchParams, setSearchParams] = useSearchParams()

  // Get initial value from URL if syncing, otherwise use provided initial value
  const getInitialValue = (): string => {
    if (syncToUrl) {
      return searchParams.get(urlParam) || initialValue
    }
    return initialValue
  }

  const [query, setQueryState] = useState<string>(getInitialValue)

  // Debounce the query value
  const debouncedQuery = useDebouncedValue(query, debounceMs)

  // Sync URL params when debounced value changes (if enabled)
  useEffect(() => {
    if (!syncToUrl || !setSearchParams) return

    // Only update URL when debounced value settles
    setSearchParams(
      (prev) => {
        const newParams = new URLSearchParams(prev)
        // Normalize: treat null/undefined as empty string for comparison
        const prevSearch = prev.get(urlParam) || ''

        // Only update if the search value actually changed
        if (prevSearch === debouncedQuery) {
          // No change to search - don't modify URL at all
          return prev
        }

        if (debouncedQuery) {
          newParams.set(urlParam, debouncedQuery)
        } else {
          newParams.delete(urlParam)
        }

        // Reset page to 1 when search actually changes
        if (resetPageOnChange) {
          newParams.set('page', '1')
        }

        return newParams
      },
      { replace: true } // Don't add to browser history for every keystroke
    )
  }, [debouncedQuery, syncToUrl, setSearchParams, urlParam, resetPageOnChange])

  // Update query state
  const setQuery = useCallback((value: string) => {
    setQueryState(value)
  }, [])

  // Clear query
  const clearQuery = useCallback(() => {
    setQueryState('')
  }, [])

  // Whether search is active
  const isSearching = useMemo(() => debouncedQuery.length > 0, [debouncedQuery])

  return {
    query,
    debouncedQuery,
    setQuery,
    clearQuery,
    isSearching,
  }
}
