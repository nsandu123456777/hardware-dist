/**
 * TremorDonutChart.tsx - Premium Donut/Pie Chart Wrapper for Tremor
 *
 * Provides a pre-configured donut chart using the Tremor library.
 * Can be rendered as either a donut (with center hole) or a solid pie.
 *
 * Donut charts are effective for showing:
 * - Part-to-whole relationships
 * - Category distribution
 * - Proportional comparisons
 *
 * Use cases:
 * - Inventory status breakdown (In Stock, Reserved, Sold)
 * - Deal pipeline by stage
 * - Lead sources distribution
 * - Revenue by product category
 *
 * @see https://www.tremor.so/docs/visualizations/donut-chart
 */

import { DonutChart, Legend, type Color } from '@tremor/react'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { cn } from '@/utils/cn'

/**
 * Shape of a data point for the donut chart
 *
 * @property name - Category label (shown in legend and tooltip)
 * @property value - Numeric value determining slice size
 * @property color - Optional custom color override (not typically used with Tremor)
 */
interface DataPoint {
  name: string
  value: number
  color?: string
}

/**
 * Props for the TremorDonutChart component
 *
 * @property title - Optional card title displayed above the chart
 * @property data - Array of category/value pairs
 * @property category - Field name for the values (default: 'value')
 * @property index - Field name for the labels (default: 'name')
 * @property colors - Array of Tremor colors for the slices
 * @property valueFormatter - Custom function to format values in tooltips
 * @property className - Optional additional CSS classes
 * @property variant - 'donut' (with hole) or 'pie' (solid) - default: 'donut'
 * @property showAnimation - Whether to animate on load (default: true)
 * @property showTooltip - Whether to show tooltips on hover (default: true)
 */
interface TremorDonutChartProps {
  title?: string
  data: DataPoint[]
  category?: string
  index?: string
  colors?: Color[]
  valueFormatter?: (value: number) => string
  className?: string
  variant?: 'donut' | 'pie'
  showAnimation?: boolean
  showTooltip?: boolean
}

/**
 * TremorDonutChart - Premium donut/pie chart using Tremor
 *
 * Ideal for showing distribution of categories like inventory status,
 * deal stages, or market segments.
 *
 * Features:
 * - Interactive tooltips showing value and percentage
 * - Legend below the chart
 * - Smooth animation on load
 * - Donut or pie variant
 * - Automatic percentage calculation
 *
 * @example
 * <TremorDonutChart
 *   title="Inventory by Status"
 *   data={[
 *     { name: "In Stock", value: 45 },
 *     { name: "Reserved", value: 12 },
 *     { name: "Sold", value: 28 },
 *   ]}
 *   valueFormatter={(v) => `${v} vehicles`}
 * />
 */
export function TremorDonutChart({
  title,
  data,
  category = 'value',
  index = 'name',
  colors = ['emerald', 'blue', 'amber', 'violet', 'cyan', 'rose', 'indigo'],
  valueFormatter,
  className,
  variant = 'donut',
  showAnimation = true,
  showTooltip = true,
}: TremorDonutChartProps): JSX.Element {
  // Default formatter adds locale-aware number formatting
  const defaultFormatter = (value: number): string => value.toLocaleString()

  return (
    <Card className={cn(className)}>
      {title && (
        <CardHeader>
          <CardTitle className="text-base">{title}</CardTitle>
        </CardHeader>
      )}
      <CardContent>
        <DonutChart
          className="h-52"
          data={data}
          category={category}
          index={index}
          colors={colors}
          valueFormatter={valueFormatter ?? defaultFormatter}
          variant={variant}
          showAnimation={showAnimation}
          showTooltip={showTooltip}
        />
        <Legend className="mt-4 justify-center" categories={data.map((d) => d.name)} colors={colors} />
      </CardContent>
    </Card>
  )
}
