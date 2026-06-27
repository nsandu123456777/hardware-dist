/**
 * InventoryChart.tsx - Horizontal Bar Chart for Vehicle Inventory Status
 *
 * Displays a horizontal bar chart showing the distribution of vehicles
 * across different inventory statuses (In Stock, Reserved, Sold, etc.).
 *
 * This chart is specifically designed for automotive dealerships to
 * quickly visualize their inventory composition at a glance.
 *
 * Uses Recharts library for rendering:
 * - Horizontal bar layout (easier to read status labels)
 * - Color-coded bars per status
 * - Custom tooltip showing vehicle count
 *
 * Status color scheme:
 * - In Stock: Primary brand color
 * - Reserved: Green (committed but not yet sold)
 * - Sold: Gray (completed sales)
 * - In Transit: Yellow (incoming inventory)
 * - On Hold: Red (issues/holds)
 */

import { useMemo } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { cn } from '@/utils/cn'

/**
 * Shape of a single data point for the inventory chart
 *
 * @property status - The inventory status code (e.g., "IN_STOCK", "RESERVED")
 * @property count - Number of vehicles with this status
 * @property color - Optional custom color override for this status
 */
interface InventoryDataPoint {
  status: string
  count: number
  color?: string
}

/**
 * Props for the InventoryChart component
 *
 * @property data - Array of status/count data points to visualize
 * @property title - Optional card title displayed above the chart
 * @property className - Optional additional CSS classes
 * @property height - Chart height in pixels (default: 200)
 */
interface InventoryChartProps {
  data: InventoryDataPoint[]
  title?: string
  className?: string
  height?: number
}

/**
 * Maps inventory status codes to their display colors
 * Uses HSL color values for consistency with the design system
 */
const STATUS_COLORS: Record<string, string> = {
  IN_STOCK: 'hsl(var(--primary))',
  RESERVED: 'hsl(142, 76%, 36%)', // green
  SOLD: 'hsl(215, 20%, 65%)', // gray
  IN_TRANSIT: 'hsl(45, 93%, 47%)', // yellow
  ON_HOLD: 'hsl(0, 84%, 60%)', // red
}

/**
 * Maps inventory status codes to human-readable labels
 * Converts SCREAMING_SNAKE_CASE to Title Case with spaces
 */
const STATUS_LABELS: Record<string, string> = {
  IN_STOCK: 'In Stock',
  RESERVED: 'Reserved',
  SOLD: 'Sold',
  IN_TRANSIT: 'In Transit',
  ON_HOLD: 'On Hold',
}

/**
 * InventoryChart - Horizontal bar chart showing vehicle inventory by status
 *
 * Features:
 * - Responsive container adapts to parent width
 * - Vertical grid lines only (horizontal layout)
 * - Custom tooltip showing count on hover
 * - Color-coded bars per status
 *
 * Chart orientation:
 * - Uses layout="vertical" for horizontal bars
 * - Y-axis shows status names
 * - X-axis shows counts
 */
export function InventoryChart({ data, title, className, height = 200 }: InventoryChartProps) {
  /**
   * Transform raw data into chart-ready format
   * - Adds human-readable display labels
   * - Assigns colors based on status (with fallback)
   *
   * Memoized to prevent recalculation on every render
   */
  const chartData = useMemo(() => {
    return data.map((point) => ({
      ...point,
      // Convert status code to display label
      displayStatus: STATUS_LABELS[point.status] || point.status,
      // Look up color, fallback to muted if unknown status
      fill: STATUS_COLORS[point.status] || 'hsl(var(--muted))',
    }))
  }, [data])

  /**
   * Custom tooltip component for hover interactions
   * Shows status name and vehicle count in a styled popover
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Recharts doesn't export tooltip prop types
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload
      return (
        <div className="rounded-lg border bg-popover p-2 shadow-md">
          <p className="text-xs font-medium">{data.displayStatus}</p>
          <p className="text-sm font-semibold">{data.count} vehicles</p>
        </div>
      )
    }
    return null
  }

  return (
    <div className={cn('rounded-lg border bg-card p-4', className)}>
      {/* Optional title above the chart */}
      {title && <h3 className="text-sm font-medium text-muted-foreground mb-4">{title}</h3>}

      {/* Responsive chart container */}
      <ResponsiveContainer width="100%" height={height}>
        {/* layout="vertical" creates horizontal bars */}
        <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }} layout="vertical">
          {/* Vertical grid lines only (no horizontal since bars are horizontal) */}
          <CartesianGrid strokeDasharray="3 3" className="stroke-muted" horizontal={false} />

          {/* X-axis (counts) - appears at bottom */}
          <XAxis type="number" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />

          {/* Y-axis (status labels) - appears on left */}
          <YAxis
            type="category"
            dataKey="displayStatus"
            tick={{ fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            width={70}
          />

          {/* Custom tooltip with semi-transparent cursor highlight */}
          <Tooltip content={<CustomTooltip />} cursor={{ fill: 'hsl(var(--muted))', opacity: 0.3 }} />

          {/* Bar component with rounded right corners */}
          <Bar dataKey="count" radius={[0, 4, 4, 0]} maxBarSize={30}>
            {/* Each bar gets its own color via Cell component */}
            {chartData.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.fill} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
