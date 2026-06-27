/**
 * TremorAreaChart.tsx - Premium Area Chart Wrapper for Tremor
 *
 * Provides a pre-configured area chart using the Tremor library.
 * Tremor is a React component library built on top of Tailwind CSS
 * that provides beautiful, accessible data visualization components.
 *
 * Why use this over the standard SalesChart (Recharts)?
 * - More polished out-of-the-box styling
 * - Built-in animations and hover effects
 * - Integrated legends and tooltips
 * - Consistent with other Tremor components
 *
 * Use cases:
 * - Time series data (sales over time, trends)
 * - Comparing multiple metrics over the same time period
 * - Executive dashboards requiring premium aesthetics
 *
 * @see https://www.tremor.so/docs/visualizations/area-chart
 */

import { AreaChart, type Color } from '@tremor/react'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { cn } from '@/utils/cn'

/**
 * Shape of a data point for the area chart
 * The chart supports multiple series, hence the index signature
 *
 * @property date - The x-axis value (typically a date string)
 * @property [key: string] - Additional properties for each data series
 *   e.g., { date: "Jan 1", Revenue: 50000, Deals: 12 }
 */
interface DataPoint {
  date: string
  [key: string]: string | number
}

/**
 * Props for the TremorAreaChart component
 *
 * @property title - Optional card title displayed above the chart
 * @property data - Array of data points (must include the index field)
 * @property index - Field name to use for x-axis labels (e.g., "date")
 * @property categories - Array of field names to plot as separate series
 * @property colors - Array of Tremor color names for each series
 *   Tremor colors: 'slate', 'gray', 'zinc', 'neutral', 'stone',
 *   'red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald',
 *   'teal', 'cyan', 'sky', 'blue', 'indigo', 'violet', 'purple',
 *   'fuchsia', 'pink', 'rose'
 * @property valueFormatter - Custom function to format y-axis values
 * @property className - Optional additional CSS classes
 * @property showLegend - Whether to show the legend (default: true)
 * @property showGridLines - Whether to show grid lines (default: true)
 * @property showAnimation - Whether to animate on load (default: true)
 */
interface TremorAreaChartProps {
  title?: string
  data: DataPoint[]
  index: string
  categories: string[]
  colors?: Color[]
  valueFormatter?: (value: number) => string
  className?: string
  showLegend?: boolean
  showGridLines?: boolean
  showAnimation?: boolean
}

/**
 * TremorAreaChart - Premium area chart using Tremor
 *
 * Provides a polished, animated area chart with built-in tooltips,
 * legends, and responsive behavior.
 *
 * Features:
 * - Filled area under the line with gradient
 * - Multiple series support (stacked or overlapping)
 * - Interactive tooltips on hover
 * - Optional legend below the chart
 * - Monotone curve type for smooth lines
 *
 * @example
 * <TremorAreaChart
 *   title="Sales Over Time"
 *   data={salesData}
 *   index="date"
 *   categories={["Revenue", "Deals"]}
 *   valueFormatter={(v) => `R${v.toLocaleString()}`}
 * />
 */
export function TremorAreaChart({
  title,
  data,
  index,
  categories,
  colors = ['indigo', 'emerald'],
  valueFormatter,
  className,
  showLegend = true,
  showGridLines = true,
  showAnimation = true,
}: TremorAreaChartProps): JSX.Element {
  /**
   * Default currency formatter for South African Rand
   * Abbreviates large values:
   * - 1,000,000+ → "R1.2M"
   * - 1,000+ → "R125K"
   * - <1,000 → "R500"
   */
  const defaultFormatter = (value: number): string => {
    if (value >= 1_000_000) {
      return `R${(value / 1_000_000).toFixed(1)}M`
    }
    if (value >= 1_000) {
      return `R${(value / 1_000).toFixed(0)}K`
    }
    return `R${value.toFixed(0)}`
  }

  return (
    <Card className={cn(className)}>
      {title && (
        <CardHeader>
          <CardTitle className="text-base">{title}</CardTitle>
        </CardHeader>
      )}
      <CardContent>
        <AreaChart
          className="h-72"
          data={data}
          index={index}
          categories={categories}
          colors={colors}
          valueFormatter={valueFormatter ?? defaultFormatter}
          showLegend={showLegend}
          showGridLines={showGridLines}
          showAnimation={showAnimation}
          curveType="monotone"
        />
      </CardContent>
    </Card>
  )
}
