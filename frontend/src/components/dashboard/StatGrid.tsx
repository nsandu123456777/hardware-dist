/**
 * StatGrid.tsx - Compact Statistics Grid Display
 *
 * Displays a row of statistics in a compact, centered grid format.
 * Ideal for dashboard summary sections, metric overviews, and KPI rows.
 *
 * Features:
 * - Flexible column count (2, 3, or 4)
 * - Color-coded values
 * - Centered alignment for visual balance
 * - Consistent typography
 *
 * Use cases:
 * - DSR metrics (pending, overdue, completed)
 * - Quick stats overview
 * - Comparison metrics
 * - Status summaries
 */

import { cn } from '@/utils/cn'

/**
 * Individual statistic item configuration
 *
 * @property label - Description text below the value
 * @property value - The statistic value (string or number)
 * @property color - Optional text color class (e.g., 'text-green-600')
 */
interface StatGridItem {
  label: string
  value: string | number
  color?: string
}

/**
 * Props for the StatGrid component
 *
 * @property items - Array of statistics to display
 * @property columns - Number of columns (2, 3, or 4) - default: auto based on items
 * @property className - Optional additional CSS classes
 */
interface StatGridProps {
  items: StatGridItem[]
  columns?: 2 | 3 | 4
  className?: string
}

/**
 * StatGrid - Displays statistics in a compact centered grid
 *
 * The grid automatically adjusts columns based on the number of items
 * if no explicit column count is provided.
 *
 * Layout:
 * - Each cell is center-aligned
 * - Large bold value on top
 * - Small muted label below
 *
 * @example
 * // Basic usage with auto columns
 * <StatGrid
 *   items={[
 *     { label: 'Pending', value: 12, color: 'text-amber-600' },
 *     { label: 'Completed', value: 45, color: 'text-green-600' },
 *     { label: 'Total', value: 57 },
 *   ]}
 * />
 *
 * @example
 * // Force 4 columns
 * <StatGrid
 *   columns={4}
 *   items={[
 *     { label: 'Pending', value: 12 },
 *     { label: 'Overdue', value: 3, color: 'text-red-600' },
 *     { label: 'Completed', value: 45 },
 *     { label: 'Avg Days', value: '4.5' },
 *   ]}
 * />
 */
export function StatGrid({ items, columns, className }: StatGridProps) {
  // Auto-determine columns based on item count if not specified
  const colCount = columns || (items.length <= 2 ? 2 : items.length <= 3 ? 3 : 4)

  return (
    <div
      className={cn(
        'grid gap-4',
        colCount === 2 && 'grid-cols-2',
        colCount === 3 && 'grid-cols-3',
        colCount === 4 && 'grid-cols-4',
        className
      )}
    >
      {items.map((item, index) => (
        <div key={index} className="text-center">
          <p className={cn('text-2xl font-bold', item.color)}>{item.value}</p>
          <p className="text-xs text-muted-foreground">{item.label}</p>
        </div>
      ))}
    </div>
  )
}
