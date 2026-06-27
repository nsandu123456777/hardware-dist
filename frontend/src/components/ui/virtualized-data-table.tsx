/**
 * VirtualizedDataTable - High-performance table with virtual scrolling
 *
 * Uses @tanstack/react-virtual to render only visible rows, dramatically
 * reducing DOM node count for large datasets. This component is a drop-in
 * replacement for standard Table usage with pagination.
 *
 * Features:
 * - Virtual scrolling (renders ~20 rows regardless of data size)
 * - Configurable row height
 * - Maintains full table semantics and accessibility
 * - Works with existing column/cell patterns
 * - Integrates with pagination controls
 *
 * @example
 * <VirtualizedDataTable
 *   data={contacts}
 *   columns={columns}
 *   rowHeight={52}
 *   maxHeight={600}
 *   renderRow={(item, index) => (
 *     <TableRow key={item.id}>
 *       <TableCell>{item.name}</TableCell>
 *     </TableRow>
 *   )}
 * />
 */

import * as React from 'react'
import { useRef } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { cn } from '@/utils/cn'
import { Table, TableHeader, TableBody } from './table'

export interface Column<T> {
  id: string
  header: React.ReactNode
  cell: (item: T, index: number) => React.ReactNode
  className?: string
  headerClassName?: string
}

export interface VirtualizedDataTableProps<T> {
  /** Array of data items to render */
  data: T[]
  /** Column definitions */
  columns: Column<T>[]
  /** Height of each row in pixels */
  rowHeight?: number
  /** Maximum height of the table body (enables scrolling) */
  maxHeight?: number
  /** Number of rows to render outside visible area */
  overscan?: number
  /** Callback when a row is clicked */
  onRowClick?: (item: T, index: number) => void
  /** Function to get unique key for each row */
  getRowKey?: (item: T, index: number) => string
  /** Additional className for the container */
  className?: string
  /** Additional className for the table */
  tableClassName?: string
  /** Whether rows are selectable (adds hover state) */
  selectable?: boolean
  /** Header content (rendered in TableHeader) */
  headerContent?: React.ReactNode
  /** Empty state content */
  emptyContent?: React.ReactNode
  /** Loading state */
  isLoading?: boolean
}

export function VirtualizedDataTable<T>({
  data,
  columns,
  rowHeight = 52,
  maxHeight = 600,
  overscan = 5,
  onRowClick,
  getRowKey,
  className,
  tableClassName,
  selectable = false,
  headerContent,
  emptyContent,
  isLoading = false,
}: VirtualizedDataTableProps<T>) {
  const parentRef = useRef<HTMLDivElement>(null)

  const virtualizer = useVirtualizer({
    count: data.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => rowHeight,
    overscan,
  })

  const virtualItems = virtualizer.getVirtualItems()

  // Default key getter uses index
  const defaultGetRowKey = (_item: T, index: number) => String(index)
  const keyGetter = getRowKey || defaultGetRowKey

  // Empty state
  if (!isLoading && data.length === 0) {
    return (
      <div className={cn('rounded-lg border', className)}>
        <Table className={tableClassName}>{headerContent && <TableHeader>{headerContent}</TableHeader>}</Table>
        {emptyContent || (
          <div className="flex items-center justify-center h-32 text-muted-foreground">No data found</div>
        )}
      </div>
    )
  }

  return (
    <div className={cn('rounded-lg border', className)}>
      <Table className={tableClassName}>{headerContent && <TableHeader>{headerContent}</TableHeader>}</Table>

      {/* Virtualized scrollable body */}
      <div ref={parentRef} className="overflow-auto" style={{ maxHeight }}>
        <table className="w-full caption-bottom text-sm">
          <TableBody
            style={{
              height: `${virtualizer.getTotalSize()}px`,
              width: '100%',
              position: 'relative',
            }}
          >
            {virtualItems.map((virtualRow) => {
              const item = data[virtualRow.index]
              return (
                <tr
                  key={keyGetter(item, virtualRow.index)}
                  data-index={virtualRow.index}
                  ref={virtualizer.measureElement}
                  className={cn(
                    'border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted absolute w-full',
                    selectable && 'cursor-pointer'
                  )}
                  style={{
                    transform: `translateY(${virtualRow.start}px)`,
                    height: `${rowHeight}px`,
                  }}
                  onClick={() => onRowClick?.(item, virtualRow.index)}
                >
                  {columns.map((column) => (
                    <td key={column.id} className={cn('px-3 py-2 align-middle', column.className)}>
                      {column.cell(item, virtualRow.index)}
                    </td>
                  ))}
                </tr>
              )
            })}
          </TableBody>
        </table>
      </div>
    </div>
  )
}

/**
 * Simple virtualized table that works with existing TableRow pattern.
 * Use this when you have complex row rendering that doesn't fit the column model.
 */
export interface SimpleVirtualizedTableProps<T> {
  data: T[]
  renderRow: (item: T, index: number) => React.ReactNode
  rowHeight?: number
  maxHeight?: number
  overscan?: number
  getRowKey?: (item: T, index: number) => string
  className?: string
  headerContent?: React.ReactNode
  emptyContent?: React.ReactNode
}

export function SimpleVirtualizedTable<T>({
  data,
  renderRow,
  rowHeight = 52,
  maxHeight = 600,
  overscan = 5,
  getRowKey,
  className,
  headerContent,
  emptyContent,
}: SimpleVirtualizedTableProps<T>) {
  const parentRef = useRef<HTMLDivElement>(null)

  const virtualizer = useVirtualizer({
    count: data.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => rowHeight,
    overscan,
  })

  const virtualItems = virtualizer.getVirtualItems()
  const defaultGetRowKey = (_item: T, index: number) => String(index)
  const keyGetter = getRowKey || defaultGetRowKey

  if (data.length === 0) {
    return (
      <div className={cn('rounded-lg border', className)}>
        <Table>{headerContent && <TableHeader>{headerContent}</TableHeader>}</Table>
        {emptyContent || (
          <div className="flex items-center justify-center h-32 text-muted-foreground">No data found</div>
        )}
      </div>
    )
  }

  return (
    <div className={cn('rounded-lg border', className)}>
      <Table>{headerContent && <TableHeader>{headerContent}</TableHeader>}</Table>

      <div ref={parentRef} className="overflow-auto" style={{ maxHeight }}>
        <table className="w-full caption-bottom text-sm">
          <tbody
            style={{
              height: `${virtualizer.getTotalSize()}px`,
              width: '100%',
              position: 'relative',
            }}
          >
            {virtualItems.map((virtualRow) => {
              const item = data[virtualRow.index]
              return (
                <tr
                  key={keyGetter(item, virtualRow.index)}
                  data-index={virtualRow.index}
                  ref={virtualizer.measureElement}
                  className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted absolute w-full flex"
                  style={{
                    transform: `translateY(${virtualRow.start}px)`,
                    height: `${rowHeight}px`,
                  }}
                >
                  {renderRow(item, virtualRow.index)}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default VirtualizedDataTable
