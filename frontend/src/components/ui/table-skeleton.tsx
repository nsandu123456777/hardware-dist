/**
 * TableSkeleton - Animated skeleton loader for tables
 *
 * Provides a smooth loading state for paginated tables that matches
 * the actual table structure. Uses shimmer animation for visual feedback.
 *
 * @example
 * {isLoading ? (
 *   <TableSkeleton rows={10} columns={6} />
 * ) : (
 *   <DataTable data={data} />
 * )}
 */

import * as React from 'react'
import { cn } from '@/utils/cn'
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from './table'
import { Skeleton } from './skeleton'

export interface TableSkeletonProps {
  /** Number of rows to render */
  rows?: number
  /** Number of columns to render */
  columns?: number
  /** Whether to show a header row */
  showHeader?: boolean
  /** Whether to show checkboxes column */
  showCheckbox?: boolean
  /** Whether to show actions column */
  showActions?: boolean
  /** Custom column widths (as percentages or px values) */
  columnWidths?: (string | number)[]
  /** Row height in pixels */
  rowHeight?: number
  /** Additional className for the container */
  className?: string
  /** Custom header content (renders actual headers with skeletons for data) */
  headerContent?: React.ReactNode
}

export function TableSkeleton({
  rows = 10,
  columns = 5,
  showHeader = true,
  showCheckbox = false,
  showActions = false,
  columnWidths,
  rowHeight,
  className,
  headerContent,
}: TableSkeletonProps) {
  const totalColumns = columns + (showCheckbox ? 1 : 0) + (showActions ? 1 : 0)

  // Generate column width styles
  const getColumnWidth = (index: number): string | undefined => {
    if (!columnWidths) return undefined

    // Handle checkbox column
    if (showCheckbox && index === 0) return '48px'

    // Handle actions column
    if (showActions && index === totalColumns - 1) return '48px'

    // Adjust index for data columns
    const dataIndex = showCheckbox ? index - 1 : index
    if (dataIndex >= 0 && dataIndex < columnWidths.length) {
      const width = columnWidths[dataIndex]
      return typeof width === 'number' ? `${width}px` : width
    }

    return undefined
  }

  return (
    <div className={cn('rounded-lg border', className)}>
      <Table>
        {showHeader && (
          <TableHeader>
            {headerContent || (
              <TableRow>
                {showCheckbox && (
                  <TableHead className="w-12">
                    <Skeleton className="h-4 w-4" />
                  </TableHead>
                )}
                {Array.from({ length: columns }).map((_, i) => (
                  <TableHead key={i} style={{ width: getColumnWidth(showCheckbox ? i + 1 : i) }}>
                    <Skeleton className="h-4 w-24" />
                  </TableHead>
                ))}
                {showActions && (
                  <TableHead className="w-12">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                )}
              </TableRow>
            )}
          </TableHeader>
        )}
        <TableBody>
          {Array.from({ length: rows }).map((_, rowIndex) => (
            <TableRow key={rowIndex} style={rowHeight ? { height: rowHeight } : undefined}>
              {showCheckbox && (
                <TableCell className="w-12">
                  <Skeleton className="h-4 w-4" />
                </TableCell>
              )}
              {Array.from({ length: columns }).map((_, colIndex) => (
                <TableCell key={colIndex} style={{ width: getColumnWidth(showCheckbox ? colIndex + 1 : colIndex) }}>
                  <SkeletonCell columnIndex={colIndex} />
                </TableCell>
              ))}
              {showActions && (
                <TableCell className="w-12">
                  <Skeleton className="h-8 w-8 rounded" />
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

/**
 * Varied skeleton cell content to make loading state look more natural
 */
function SkeletonCell({ columnIndex }: { columnIndex: number }) {
  // Vary skeleton widths based on column position for visual interest
  const widths = ['w-32', 'w-24', 'w-40', 'w-20', 'w-28', 'w-36']
  const width = widths[columnIndex % widths.length]

  // First column often has avatar + text
  if (columnIndex === 0) {
    return (
      <div className="flex items-center gap-3">
        <Skeleton className="h-9 w-9 rounded-full" />
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-3 w-20" />
        </div>
      </div>
    )
  }

  return <Skeleton className={cn('h-4', width)} />
}

/**
 * Inline skeleton for use within existing table structures
 */
export interface InlineTableSkeletonProps {
  rows?: number
  renderRow: (index: number) => React.ReactNode
  className?: string
}

export function InlineTableSkeleton({ rows = 10, renderRow, className }: InlineTableSkeletonProps) {
  return (
    <TableBody className={className}>
      {Array.from({ length: rows }).map((_, index) => (
        <TableRow key={index}>{renderRow(index)}</TableRow>
      ))}
    </TableBody>
  )
}

/**
 * Card grid skeleton for card-based views
 */
export interface CardGridSkeletonProps {
  count?: number
  columns?: 1 | 2 | 3 | 4
  className?: string
}

export function CardGridSkeleton({ count = 8, columns = 4, className }: CardGridSkeletonProps) {
  const gridCols = {
    1: 'grid-cols-1',
    2: 'grid-cols-1 sm:grid-cols-2',
    3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
    4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
  }

  return (
    <div className={cn('grid gap-4', gridCols[columns], className)}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-lg border p-4 space-y-3">
          <Skeleton className="h-32 w-full rounded" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <div className="flex gap-2">
            <Skeleton className="h-6 w-16 rounded-full" />
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  )
}

export default TableSkeleton
