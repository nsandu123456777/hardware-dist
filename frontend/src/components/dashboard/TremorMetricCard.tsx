/**
 * TremorMetricCard.tsx - Premium KPI/Metric Card Wrapper for Tremor
 *
 * Displays a single key performance indicator (KPI) in a card format.
 * Designed for executive dashboards where visual polish matters.
 *
 * Features compared to the basic KPICard:
 * - Tremor's premium styling and typography
 * - Built-in BadgeDelta for trend indicators
 * - Consistent with other Tremor components
 *
 * Use cases:
 * - Total revenue display
 * - Active deals count
 * - Conversion rate metrics
 * - Any single-value KPI with optional trend
 *
 * @see https://www.tremor.so/docs/components/metric
 */

import { Card, Metric, Text, Flex, BadgeDelta, type DeltaType } from '@tremor/react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/utils/cn'

/**
 * Props for the TremorMetricCard component
 *
 * @property title - Label describing the metric (e.g., "Total Revenue")
 * @property value - The formatted value to display (string or number)
 * @property delta - Optional change indicator text (e.g., "+12.5%")
 * @property deltaType - Type of change for color coding:
 *   - 'increase': Green (positive change)
 *   - 'moderateIncrease': Light green
 *   - 'unchanged': Gray (no change)
 *   - 'moderateDecrease': Light red
 *   - 'decrease': Red (negative change)
 * @property icon - Optional Lucide icon component
 * @property className - Optional additional CSS classes
 */
interface TremorMetricCardProps {
  title: string
  value: string | number
  delta?: string
  deltaType?: DeltaType
  icon?: LucideIcon
  className?: string
}

/**
 * TremorMetricCard - Premium KPI card using Tremor components
 *
 * Provides a polished metric display with optional trend indicators.
 * Uses Tremor's built-in styling that integrates with our theme.
 *
 * Layout:
 * - Top row: Title (left), Icon (right)
 * - Middle: Large metric value
 * - Bottom: Optional delta badge with "vs last period" text
 *
 * @example
 * <TremorMetricCard
 *   title="Total Revenue"
 *   value="R2.4M"
 *   delta="+12.5%"
 *   deltaType="increase"
 *   icon={DollarSign}
 * />
 */
export function TremorMetricCard({
  title,
  value,
  delta,
  deltaType = 'unchanged',
  icon: Icon,
  className,
}: TremorMetricCardProps): JSX.Element {
  return (
    // Tremor Card with custom styling
    <Card className={cn('ring-0 bg-card', className)}>
      {/* Top section: Title and optional icon */}
      <Flex alignItems="start" justifyContent="between">
        {/* Left side: Title and metric value */}
        <div className="truncate">
          {/* Metric label */}
          <Text className="text-muted-foreground">{title}</Text>
          {/* Large metric value using Tremor's Metric component */}
          <Metric className="mt-1 text-foreground">{value}</Metric>
        </div>

        {/* Right side: Optional icon in a rounded container */}
        {Icon && (
          <div className="rounded-lg bg-accent p-2.5">
            <Icon className="h-5 w-5 text-primary" />
          </div>
        )}
      </Flex>

      {/* Bottom section: Optional delta/trend indicator */}
      {delta && (
        <Flex className="mt-4 space-x-2">
          {/* BadgeDelta provides color-coded trend badge */}
          {/* deltaType determines color: increase=green, decrease=red, etc. */}
          <BadgeDelta deltaType={deltaType} size="xs">
            {delta}
          </BadgeDelta>
          {/* Static comparison text */}
          <Text className="text-muted-foreground text-xs">vs last period</Text>
        </Flex>
      )}
    </Card>
  )
}
