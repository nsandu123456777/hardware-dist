/**
 * TremorBarList.tsx - Horizontal Bar List for Rankings and Comparisons
 *
 * Displays a list of items with horizontal bars showing relative values.
 * Each item shows a label, a progress bar representing its proportion,
 * and a formatted value.
 *
 * Unlike a traditional bar chart, this is designed for:
 * - Ranked lists (top 5, top 10)
 * - Category comparisons
 * - Quick visual comparison of magnitudes
 *
 * Use cases:
 * - Top salespeople by revenue
 * - Most popular vehicle models
 * - Deal sources by conversion rate
 * - Branch performance comparison
 *
 * @see https://www.tremor.so/docs/visualizations/bar-list
 */

import { BarList, type Color } from '@tremor/react'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { cn } from '@/utils/cn'

/**
 * Shape of a single item in the bar list
 *
 * @property name - Label displayed on the left side
 * @property value - Numeric value (determines bar length)
 * @property icon - Optional icon component to display before the name
 * @property href - Optional URL to make the item clickable
 */
interface BarListItem {
  name: string
  value: number
  icon?: () => JSX.Element
  href?: string
}

/**
 * Props for the TremorBarList component
 *
 * @property title - Optional card title displayed above the list
 * @property data - Array of items to display
 * @property color - Tremor color for the bar fill (default: 'indigo')
 * @property valueFormatter - Custom function to format the values
 * @property className - Optional additional CSS classes
 * @property showAnimation - Whether to animate on load (default: true)
 */
interface TremorBarListProps {
  title?: string
  data: BarListItem[]
  color?: Color
  valueFormatter?: (value: number) => string
  className?: string
  showAnimation?: boolean
}

/**
 * TremorBarList - Horizontal bar list for rankings/comparisons
 *
 * Perfect for showing top salespeople, popular vehicles, or deal sources.
 *
 * Features:
 * - Automatic bar scaling (longest bar = 100%)
 * - Total calculation displayed in header
 * - Optional click targets via href
 * - Smooth animation on load
 *
 * @example
 * <TremorBarList
 *   title="Top Vehicles"
 *   data={[
 *     { name: "Toyota Hilux", value: 24 },
 *     { name: "Ford Ranger", value: 18 },
 *     { name: "VW Polo", value: 15 },
 *   ]}
 *   valueFormatter={(v) => `${v} sold`}
 * />
 */
export function TremorBarList({
  title,
  data,
  color = 'indigo',
  valueFormatter,
  className,
  showAnimation = true,
}: TremorBarListProps): JSX.Element {
  // Default formatter just adds locale-aware number formatting
  const defaultFormatter = (value: number): string => value.toLocaleString()

  return (
    <Card className={cn(className)}>
      {title && (
        <CardHeader>
          <CardTitle className="text-base">{title}</CardTitle>
        </CardHeader>
      )}
      <CardContent>
        <BarList
          data={data}
          color={color}
          valueFormatter={valueFormatter ?? defaultFormatter}
          showAnimation={showAnimation}
        />
      </CardContent>
    </Card>
  )
}
