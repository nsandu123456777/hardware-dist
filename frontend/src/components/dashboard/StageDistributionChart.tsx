/**
 * StageDistributionChart.tsx - Donut Chart for Pipeline Stage Distribution
 *
 * Displays a donut (ring) chart showing the distribution of deals across
 * pipeline stages. Each slice represents a stage, sized by either:
 * - Total deal value in that stage (when showValue is true)
 * - Number of deals in that stage (when showValue is false)
 *
 * This chart helps sales managers quickly understand:
 * - Where deals are concentrated in the pipeline
 * - Value distribution across stages
 * - Pipeline health and bottlenecks
 *
 * Uses Recharts library for rendering:
 * - PieChart with inner radius (donut style)
 * - Custom tooltip with value/count and percentage
 * - Custom legend below the chart
 *
 * Color scheme:
 * - Each stage uses its assigned color from the pipeline configuration
 * - Provides visual consistency with the pipeline board view
 */

import { useMemo } from 'react'
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts'
import { cn } from '@/utils/cn'
import { formatCurrency } from '@/lib/currency'

/**
 * Shape of a single data point for the stage distribution chart
 *
 * @property name - Pipeline stage name (e.g., "Qualified", "Proposal")
 * @property value - Total monetary value of deals in this stage
 * @property count - Number of deals in this stage
 * @property color - Hex color code for this stage (from pipeline config)
 */
interface StageDataPoint {
  name: string
  value: number
  count: number
  color: string
}

/**
 * Props for the StageDistributionChart component
 *
 * @property data - Array of stage data points
 * @property title - Optional card title displayed above the chart
 * @property className - Optional additional CSS classes
 * @property height - Chart height in pixels (default: 250)
 * @property showValue - If true, size slices by value; if false, by count
 */
interface StageDistributionChartProps {
  data: StageDataPoint[]
  title?: string
  className?: string
  height?: number
  showValue?: boolean // Show value (currency) or count
}

/**
 * StageDistributionChart - Donut chart showing pipeline distribution
 *
 * Features:
 * - Donut style with inner radius (center is hollow)
 * - Slices sized by value or count
 * - Custom tooltip showing stage details and percentage
 * - Custom legend with color swatches
 * - Empty state when no data
 */
export function StageDistributionChart({
  data,
  title,
  className,
  height = 250,
  showValue = true,
}: StageDistributionChartProps) {
  /**
   * Transform data to include the display value field
   * This allows switching between value-based and count-based views
   */
  const chartData = useMemo(() => {
    return data.map((point) => ({
      ...point,
      // displayValue determines slice size
      displayValue: showValue ? point.value : point.count,
    }))
  }, [data, showValue])

  // Calculate total for percentage calculations in tooltip
  const total = chartData.reduce((acc, item) => acc + item.displayValue, 0)

  /**
   * Custom tooltip component for hover interactions
   * Shows stage name, value/count, and percentage of total
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Recharts doesn't export tooltip prop types
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload
      // Calculate this slice's percentage of the total
      const percentage = ((data.displayValue / total) * 100).toFixed(1)
      return (
        <div className="rounded-lg border bg-popover p-2 shadow-md">
          {/* Stage name */}
          <p className="text-xs font-medium">{data.name}</p>
          {/* Value or count based on mode */}
          <p className="text-sm font-semibold">{showValue ? formatCurrency(data.value) : `${data.count} deals`}</p>
          {/* Percentage of total */}
          <p className="text-xs text-muted-foreground">{percentage}%</p>
        </div>
      )
    }
    return null
  }

  /**
   * Custom legend component rendered below the chart
   * Shows color swatches with stage names in a flexible wrap layout
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Recharts doesn't export legend prop types
  const renderLegend = (props: any) => {
    const { payload } = props
    return (
      <div className="flex flex-wrap gap-x-4 gap-y-1 justify-center mt-2">
        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- Recharts legend entry type */}
        {payload.map((entry: any, index: number) => (
          <div key={`legend-${index}`} className="flex items-center gap-1.5">
            {/* Color swatch matching the pie slice */}
            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
            {/* Stage name */}
            <span className="text-xs text-muted-foreground">{entry.value}</span>
          </div>
        ))}
      </div>
    )
  }

  /**
   * Empty state - shown when no data is available
   * Provides visual feedback instead of an empty chart
   */
  if (!data.length) {
    return (
      <div className={cn('rounded-lg border bg-card p-4', className)}>
        {title && <h3 className="text-sm font-medium text-muted-foreground mb-4">{title}</h3>}
        <div className="flex items-center justify-center h-[200px] text-sm text-muted-foreground">
          No data available
        </div>
      </div>
    )
  }

  return (
    <div className={cn('rounded-lg border bg-card p-4', className)}>
      {/* Optional title above the chart */}
      {title && <h3 className="text-sm font-medium text-muted-foreground mb-4">{title}</h3>}

      {/* Responsive chart container */}
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          {/* Donut chart configuration */}
          <Pie
            data={chartData}
            cx="50%" // Center horizontally
            cy="45%" // Slightly above center (room for legend)
            innerRadius={50} // Creates the donut hole
            outerRadius={80}
            paddingAngle={2} // Small gap between slices
            dataKey="displayValue" // Field used for slice sizing
          >
            {/* Each slice gets its stage color */}
            {chartData.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color} stroke="none" />
            ))}
          </Pie>

          {/* Custom tooltip for hover details */}
          <Tooltip content={<CustomTooltip />} />

          {/* Custom legend at bottom */}
          <Legend content={renderLegend} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  )
}
