/**
 * Pagination - Page navigation component with prefetch support
 *
 * Displays current page info and navigation buttons. Supports optional
 * prefetching of adjacent pages for smoother navigation experience.
 *
 * @example
 * // Basic usage
 * <Pagination
 *   currentPage={page}
 *   totalPages={totalPages}
 *   onPageChange={setPage}
 * />
 *
 * // With prefetching
 * <Pagination
 *   currentPage={page}
 *   totalPages={totalPages}
 *   onPageChange={setPage}
 *   onPrefetchPage={(nextPage) => prefetchContacts({ ...params, page: nextPage })}
 * />
 */

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useRef, useCallback } from 'react'
import { Button } from './button'
import { cn } from '@/lib/utils'

interface PaginationProps {
  /** Current active page (1-indexed) */
  currentPage: number
  /** Total number of pages */
  totalPages: number
  /** Callback when page changes */
  onPageChange: (page: number) => void
  /** Optional callback to prefetch a page (called on hover) */
  onPrefetchPage?: (page: number) => void
  /** Additional className */
  className?: string
  /** Show total count text */
  showTotal?: boolean
  /** Total item count (for showing "X of Y" text) */
  totalItems?: number
  /** Items per page (for calculating range) */
  pageSize?: number
}

/**
 * Hook to manage prefetch state and prevent duplicate prefetch calls
 */
function usePrefetchHandler(onPrefetchPage: ((page: number) => void) | undefined, totalPages: number) {
  const prefetchedRef = useRef<Set<number>>(new Set())

  return useCallback(
    (page: number) => {
      if (!onPrefetchPage) return
      if (prefetchedRef.current.has(page)) return
      if (page < 1 || page > totalPages) return

      prefetchedRef.current.add(page)
      onPrefetchPage(page)
    },
    [onPrefetchPage, totalPages]
  )
}

export function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  onPrefetchPage,
  className,
  showTotal = false,
  totalItems,
  pageSize = 20,
}: PaginationProps) {
  const canGoBack = currentPage > 1
  const canGoForward = currentPage < totalPages
  const handlePrefetch = usePrefetchHandler(onPrefetchPage, totalPages)

  const startItem = (currentPage - 1) * pageSize + 1
  const endItem = Math.min(currentPage * pageSize, totalItems ?? currentPage * pageSize)

  return (
    <div className={cn('flex items-center justify-between', className)}>
      <p className="text-sm text-muted-foreground">
        {showTotal && totalItems !== undefined ? (
          <>
            {startItem}-{endItem} of {totalItems}
          </>
        ) : (
          <>
            Page {currentPage} of {totalPages}
          </>
        )}
      </p>
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={!canGoBack}
          onMouseEnter={() => handlePrefetch(currentPage - 1)}
          onFocus={() => handlePrefetch(currentPage - 1)}
        >
          <ChevronLeft className="h-4 w-4 mr-1" />
          Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={!canGoForward}
          onMouseEnter={() => handlePrefetch(currentPage + 1)}
          onFocus={() => handlePrefetch(currentPage + 1)}
        >
          Next
          <ChevronRight className="h-4 w-4 ml-1" />
        </Button>
      </div>
    </div>
  )
}

/**
 * Extended pagination with page size selector
 */
interface PaginationWithSizeProps extends PaginationProps {
  /** Current page size */
  pageSize: number
  /** Available page size options */
  pageSizeOptions?: number[]
  /** Callback when page size changes */
  onPageSizeChange?: (size: number) => void
}

export function PaginationWithSize({
  currentPage,
  totalPages,
  onPageChange,
  onPrefetchPage,
  className,
  totalItems,
  pageSize,
  pageSizeOptions = [10, 20, 50, 100],
  onPageSizeChange,
}: PaginationWithSizeProps) {
  const canGoBack = currentPage > 1
  const canGoForward = currentPage < totalPages
  const handlePrefetch = usePrefetchHandler(onPrefetchPage, totalPages)

  const startItem = (currentPage - 1) * pageSize + 1
  const endItem = Math.min(currentPage * pageSize, totalItems ?? currentPage * pageSize)

  return (
    <div className={cn('flex items-center justify-between', className)}>
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        {onPageSizeChange && (
          <>
            <span>Rows per page:</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="h-8 w-16 rounded-md border border-input bg-background px-2 text-xs"
            >
              {pageSizeOptions.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </>
        )}
        {totalItems !== undefined && (
          <span className="ml-2">
            {startItem}-{endItem} of {totalItems}
          </span>
        )}
      </div>
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">
          Page {currentPage} of {totalPages}
        </span>
        <div className="flex gap-1">
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={() => onPageChange(currentPage - 1)}
            disabled={!canGoBack}
            onMouseEnter={() => handlePrefetch(currentPage - 1)}
            onFocus={() => handlePrefetch(currentPage - 1)}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={() => onPageChange(currentPage + 1)}
            disabled={!canGoForward}
            onMouseEnter={() => handlePrefetch(currentPage + 1)}
            onFocus={() => handlePrefetch(currentPage + 1)}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}
