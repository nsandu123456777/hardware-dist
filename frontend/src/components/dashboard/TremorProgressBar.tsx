/**
 * TremorProgressBar.tsx - Progress Bar with Target Tracking
 *
 * Displays a progress bar showing progress toward a target value.
 * Useful for tracking goals, quotas, or thresholds.
 *
 * Unlike a simple progress bar, this component:
 * - Shows both current value and target
 * - Calculates and displays percentage
 * - Can work with or without a target
 * - Integrates with Tremor's styling system
 *
 * Use cases:
 * - Monthly sales target tracking
 * - Quota achievement progress
 * - Inventory threshold indicators
 * - Project completion status
 *
 * @see https://www.tremor.so/docs/visualizations/progress-bar
 */

import { Card, Title, Flex, Text, ProgressBar, type Color } from '@tremor/react'
import { cn } from '@/utils/cn'

/**
 * Props for the TremorProgressBar component
 *
 * @property title - Optional card title displayed above the progress bar
 * @property label - Label for the metric being tracked (e.g., "Revenue")
 * @property value - Current value achieved
 * @property target - Optional target value (if omitted, value is used as percentage)
 * @property color - Tremor color for the progress bar (default: 'indigo')
 * @property valueFormatter - Custom function to format the values
 * @property className - Optional additional CSS classes
 * @property showAnimation - Whether to animate on load (default: true)
 */
interface TremorProgressBarProps {
  title?: string
  label: string
  value: number
  target?: number
  color?: Color
  valueFormatter?: (value: number) => string
  className?: string
  showAnimation?: boolean
}

/**
 * TremorProgressBar - Progress indicator with target tracking
 *
 * Great for sales targets, quota progress, or inventory thresholds.
 *
 * Behavior:
 * - With target: Shows "value / target" and calculates percentage
 * - Without target: Uses value directly as percentage (0-100)
 * - Percentage is capped at 100% to prevent overflow
 *
 * Layout:
 * - Optional title at top
 * - Label on left, value/target on right
 * - Progress bar below
 * - Percentage text at bottom (when target is provided)
 *
 * @example
 * <TremorProgressBar
 *   title="Monthly Sales Target"
 *   label="Revenue"
 *   value={750000}
 *   target={1000000}
 *   valueFormatter={(v) => `R${(v / 1000).toFixed(0)}K`}
 * />
 */
export function TremorProgressBar({
  title,
  label,
  value,
  target,
  color = 'indigo',
  valueFormatter,
  className,
  showAnimation = true,
}: TremorProgressBarProps): JSX.Element {
  // Default formatter adds locale-aware number formatting
  const defaultFormatter = (v: number): string => v.toLocaleString()
  const formatter = valueFormatter ?? defaultFormatter

  /**
   * Calculate the percentage for the progress bar
   * - With target: (value / target) * 100, capped at 100
   * - Without target: use value directly (assumed to be 0-100)
   */
  const percentage = target ? Math.min((value / target) * 100, 100) : value

  return (
    // Tremor Card with custom styling
    <Card className={cn('ring-0 bg-card', className)}>
      {/* Optional title */}
      {title && <Title className="text-foreground mb-4">{title}</Title>}

      {/* Row showing label and current/target values */}
      <Flex>
        {/* Metric label on the left */}
        <Text className="text-foreground font-medium">{label}</Text>
        {/* Current value and optional target on the right */}
        <Text className="text-muted-foreground">
          {formatter(value)}
          {/* Only show target if provided */}
          {target && ` / ${formatter(target)}`}
        </Text>
      </Flex>

      {/* The progress bar itself */}
      <ProgressBar value={percentage} color={color} className="mt-2" showAnimation={showAnimation} />

      {/* Percentage text - only shown when target is provided */}
      {target && <Text className="mt-2 text-xs text-muted-foreground">{percentage.toFixed(0)}% of target</Text>}
    </Card>
  )
}
