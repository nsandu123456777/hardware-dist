/**
 * SalesChart.tsx - Area Chart for Sales Trends Over Time
 *
 * Displays a filled area chart showing sales values over a time period.
 * Commonly used to visualize:
 * - Daily/weekly/monthly sales revenue
 * - Sales trends and patterns
 * - Performance over time
 *
 * Uses Recharts library for rendering:
 * - AreaChart with gradient fill
 * - Responsive container
 * - Custom tooltip with currency formatting
 *
 * Design features:
 * - Gradient fill from primary color to transparent
 * - Smooth monotone curve type
 * - Abbreviated currency values (K for thousands, M for millions)
 */

import { useMemo } from 'react'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { format, parseISO } from 'date-fns'
import { cn } from '@/utils/cn'

/**
 * Shape of a single data point for the sales chart
 *
 * @property date - ISO date string for this data point
 * @property value - Sales value (monetary amount)
 * @property count - Optional count of sales/deals for this period
 */
interface SalesDataPoint {
  date: string
  value: number
  count?: number
}

/**
 * Props for the SalesChart component
 *
 * @property data - Array of date/value data points
 * @property title - Optional card title displayed above the chart
 * @property valueLabel - Label for the value metric (default: not shown)
 * @property countLabel - Label for the count metric (default: "Deals")
 * @property className - Optional additional CSS classes
 * @property height - Chart height in pixels (default: 200)
 * @property showCount - Whether to show count in tooltip (default: true)
 */
interface SalesChartProps {
  data: SalesDataPoint[]
  title?: string
  valueLabel?: string
  countLabel?: string
  className?: string
  height?: number
  showCount?: boolean
}

/**
 * Formats currency values with abbreviations for readability
 * - Values >= 1M shown as "R1.2M"
 * - Values >= 1K shown as "R125K"
 * - Smaller values shown as "R500"
 *
 * Uses South African Rand (R) as the currency symbol
 *
 * @param value - Numeric value to format
 * @returns Formatted currency string
 */
const formatCurrency = (value: number) => {
  if (value >= 1000000) return `R${(value / 1000000).toFixed(1)}M`
  if (value >= 1000) return `R${(value / 1000).toFixed(0)}K`
  return `R${value.toFixed(0)}`
}

/**
 * SalesChart - Area chart showing sales values over time
 *
 * Features:
 * - Gradient fill area under the line
 * - Responsive to container width
 * - Dates formatted as "Jan 15" style
 * - Y-axis with abbreviated currency values
 * - Custom tooltip showing value and optional deal count
 */
export function SalesChart({
  data,
  title,
  countLabel = 'Deals',
  className,
  height = 200,
  showCount = true,
}: SalesChartProps) {
  /**
   * Transform raw data into chart-ready format
   * Adds displayDate field with formatted date string
   *
   * Memoized to prevent recalculation on every render
   */
  const chartData = useMemo(() => {
    return data.map((point) => ({
      ...point,
      // Format ISO date to "Jan 15" style for display
      displayDate: format(parseISO(point.date), 'MMM d'),
    }))
  }, [data])

  /**
   * Custom tooltip component for hover interactions
   * Shows date, formatted currency value, and optional deal count
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Recharts doesn't export tooltip prop types
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="rounded-lg border bg-popover p-2 shadow-md">
          {/* Date label */}
          <p className="text-xs font-medium">{label}</p>
          {/* Primary value in currency format */}
          <p className="text-sm text-primary font-semibold">{formatCurrency(payload[0].value)}</p>
          {/* Optional deal count */}
          {showCount && payload[1] && (
            <p className="text-xs text-muted-foreground">
              {payload[1].value} {countLabel}
            </p>
          )}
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
        <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
          {/* Define SVG gradient for the area fill */}
          <defs>
            <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
              {/* Gradient goes from primary color at top to transparent at bottom */}
              <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
              <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
            </linearGradient>
          </defs>

          {/* Grid lines for visual reference */}
          <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />

          {/* X-axis showing dates */}
          <XAxis
            dataKey="displayDate"
            tick={{ fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            className="text-muted-foreground"
          />

          {/* Y-axis showing currency values */}
          <YAxis
            tickFormatter={formatCurrency}
            tick={{ fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            className="text-muted-foreground"
            width={60}
          />

          {/* Custom tooltip component */}
          <Tooltip content={<CustomTooltip />} />

          {/* The filled area chart element */}
          <Area
            type="monotone" // Smooth curve
            dataKey="value"
            stroke="hsl(var(--primary))" // Line color
            strokeWidth={2}
            fillOpacity={1}
            fill="url(#colorValue)" // Reference the gradient defined above
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
