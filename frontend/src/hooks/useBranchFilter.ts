import { useState, useEffect, useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useBranchAccess } from './useBranchAccess'

/**
 * Branch Filter Hook
 *
 * Provides centralized branch filter state management with smart defaults:
 * - Corporate users (owners, isCorporate, directors): default to "all branches"
 * - Branch users: default to their primary branch
 *
 * Supports two modes:
 * 1. URL-based: Filter state is stored in URL search params (for bookmarkable pages)
 * 2. State-based: Filter state is stored in React state (for simpler components)
 *
 * @example URL-based usage (Vehicles, Parts, Trade-Ins):
 * ```tsx
 * const { branchId, setBranchId, isAllBranches } = useBranchFilter({ syncToUrl: true })
 * ```
 *
 * @example State-based usage (Contacts, Deals):
 * ```tsx
 * const { branchId, setBranchId, isAllBranches } = useBranchFilter()
 * ```
 */

export interface UseBranchFilterOptions {
  /**
   * When true, syncs branch filter to URL search params.
   * When false (default), uses local React state.
   */
  syncToUrl?: boolean

  /**
   * URL param key to use when syncToUrl is true.
   * @default 'branchId'
   */
  urlParamKey?: string

  /**
   * Override the default branch selection behavior.
   * If provided, this will be used as the initial value regardless of user type.
   */
  initialBranchId?: string | undefined

  /**
   * Callback fired when branch filter changes.
   * Useful for resetting pagination or other side effects.
   */
  onBranchChange?: (branchId: string | undefined) => void
}

export interface UseBranchFilterReturn {
  /**
   * Current branch filter value.
   * - undefined means "all branches"
   * - string means a specific branch ID
   */
  branchId: string | undefined

  /**
   * Set the branch filter.
   * Pass undefined or 'all' to show all branches.
   */
  setBranchId: (branchId: string | undefined) => void

  /**
   * Whether currently showing all branches (branchId is undefined)
   */
  isAllBranches: boolean

  /**
   * The user's primary branch ID (may be null if not assigned to any branch)
   */
  primaryBranchId: string | null

  /**
   * Whether the user can view all branches (corporate/owner/director)
   */
  canViewAllBranches: boolean

  /**
   * Helper to get the value for a Select component.
   * Returns 'all' for undefined, otherwise the branchId.
   */
  selectValue: string

  /**
   * Helper handler for Select onValueChange.
   * Converts 'all' to undefined.
   */
  handleSelectChange: (value: string) => void

  /**
   * Clear the branch filter (set to all branches)
   */
  clearFilter: () => void
}

/**
 * Determines the default branch ID based on user access level.
 * - Corporate users: undefined (all branches)
 * - Branch users: their primary branch ID
 */
function getDefaultBranchId(canViewAllBranches: boolean, primaryBranchId: string | null): string | undefined {
  // Corporate users default to all branches
  if (canViewAllBranches) {
    return undefined
  }

  // Branch users default to their primary branch
  return primaryBranchId ?? undefined
}

export function useBranchFilter(options: UseBranchFilterOptions = {}): UseBranchFilterReturn {
  const { syncToUrl = false, urlParamKey = 'branchId', initialBranchId, onBranchChange } = options

  const { primaryBranchId, canViewAllBranches } = useBranchAccess()
  const [searchParams, setSearchParams] = useSearchParams()

  // Calculate the smart default based on user type
  const smartDefault = useMemo(
    () => (initialBranchId !== undefined ? initialBranchId : getDefaultBranchId(canViewAllBranches, primaryBranchId)),
    [canViewAllBranches, primaryBranchId, initialBranchId]
  )

  // Internal state for non-URL mode
  // Initialize with smart default, but only on first render
  const [internalBranchId, setInternalBranchId] = useState<string | undefined>(() => smartDefault)

  // Track if we've initialized to prevent re-defaulting on auth state changes
  const [hasInitialized, setHasInitialized] = useState(false)

  // For URL mode: read from URL, falling back to smart default if not set
  const urlBranchId = syncToUrl ? searchParams.get(urlParamKey) || undefined : undefined

  // Determine the current branchId based on mode
  const branchId = syncToUrl ? urlBranchId : internalBranchId

  // Initialize URL with smart default if not already set (only once)
  useEffect(() => {
    if (syncToUrl && !hasInitialized && smartDefault !== undefined) {
      // Check if URL already has a branch param - if so, respect it
      const existingParam = searchParams.get(urlParamKey)
      if (existingParam === null && smartDefault) {
        // No param in URL, set the smart default
        setSearchParams(
          (prev) => {
            const newParams = new URLSearchParams(prev)
            newParams.set(urlParamKey, smartDefault)
            return newParams
          },
          { replace: true } // Use replace to not add to history
        )
      }
      setHasInitialized(true)
    } else if (!syncToUrl && !hasInitialized) {
      setHasInitialized(true)
    }
  }, [syncToUrl, hasInitialized, smartDefault, searchParams, setSearchParams, urlParamKey])

  // Setter function that handles both modes
  const setBranchId = useCallback(
    (newBranchId: string | undefined) => {
      const normalizedId = newBranchId === 'all' || newBranchId === '' ? undefined : newBranchId

      if (syncToUrl) {
        setSearchParams((prev) => {
          const newParams = new URLSearchParams(prev)
          if (normalizedId) {
            newParams.set(urlParamKey, normalizedId)
          } else {
            newParams.delete(urlParamKey)
          }
          // Reset page when branch changes
          newParams.set('page', '1')
          return newParams
        })
      } else {
        setInternalBranchId(normalizedId)
      }

      onBranchChange?.(normalizedId)
    },
    [syncToUrl, setSearchParams, urlParamKey, onBranchChange]
  )

  // Helper for Select component value
  const selectValue = branchId ?? 'all'

  // Helper handler for Select onValueChange
  const handleSelectChange = useCallback(
    (value: string) => {
      setBranchId(value === 'all' ? undefined : value)
    },
    [setBranchId]
  )

  // Clear filter helper
  const clearFilter = useCallback(() => {
    setBranchId(undefined)
  }, [setBranchId])

  return {
    branchId,
    setBranchId,
    isAllBranches: branchId === undefined,
    primaryBranchId,
    canViewAllBranches,
    selectValue,
    handleSelectChange,
    clearFilter,
  }
}
