/**
 * KPICard.tsx - Key Performance Indicator Display Card
 *
 * A reusable card component for displaying business metrics/KPIs on dashboards.
 * Designed for flexibility - can show just a value, or include subtitle, trend
 * indicators, and an icon.
 *
 * Use cases:
 * - Revenue metrics (e.g., "Revenue This Month: R125,000")
 * - Activity counts (e.g., "Calls Today: 15")
 * - Performance ratios (e.g., "Conversion Rate: 24%")
 * - Status indicators (e.g., "Active Deals: 47")
 *
 * The trend indicator shows how the metric has changed, with color coding:
 * - Positive (green): Upward trend with up arrow
 * - Negative (red): Downward trend with down arrow
 * - Neutral (gray): No change with horizontal line
 */

import type { LucideIcon } from 'lucide-react'
import { TrendingUp, TrendingDown, Minus } from 'lucide-react'
import { cn } from '@/utils/cn'

/**
 * Props for the KPICard component
 *
 * @property title - Label for the metric (e.g., "Revenue", "Leads")
 * @property value - The metric value to display (string or number)
 * @property subtitle - Optional additional context below the value
 * @property trend - Optional trend indicator object:
 *   - value: Percentage change (positive, negative, or zero)
 *   - label: Text describing the comparison period (e.g., "vs last month")
 * @property icon - Optional Lucide icon to display
 * @property iconColor - CSS color class for the icon (default: 'text-primary')
 * @property className - Optional additional CSS classes
 */
interface KPICardProps {
  title: string
  value: string | number
  subtitle?: string
  trend?: {
    value: number
    label: string
  }
  icon?: LucideIcon
  iconColor?: string
  className?: string
}

/**
 * KPICard - Displays a single KPI metric with optional trend and icon
 *
 * Layout:
 * - Left side: Title, value, optional subtitle, optional trend
 * - Right side: Optional icon in a rounded container
 *
 * The component uses a two-column layout with the icon floating to the right.
 * All content is contained within a bordered card with consistent padding.
 */
export function KPICard({
  title,
  value,
  subtitle,
  trend,
  icon: Icon,
  iconColor = 'text-primary',
  className,
}: KPICardProps) {
  /**
   * Returns the appropriate trend icon based on the trend value
   * - Positive value: Up arrow (indicates growth)
   * - Negative value: Down arrow (indicates decline)
   * - Zero: Horizontal line (indicates no change)
   */
  const getTrendIcon = () => {
    if (!trend) return null
    if (trend.value > 0) return <TrendingUp className="h-3 w-3" />
    if (trend.value < 0) return <TrendingDown className="h-3 w-3" />
    return <Minus className="h-3 w-3" />
  }

  /**
   * Returns the CSS color class for the trend indicator
   * Colors provide semantic meaning:
   * - Green: Positive change (usually good)
   * - Red: Negative change (usually needs attention)
   * - Muted: No change (neutral)
   *
   * Note: Depending on the metric, positive/negative semantics might be inverted
   * (e.g., "Complaints" going down is good). This component doesn't handle that
   * logic - it's up to the parent to pass appropriate data.
   */
  const getTrendColor = () => {
    if (!trend) return ''
    if (trend.value > 0) return 'text-green-600 dark:text-green-400'
    if (trend.value < 0) return 'text-red-600 dark:text-red-400'
    return 'text-muted-foreground'
  }

  return (
    <div className={cn('rounded-lg border bg-card p-4', className)}>
      {/* Two-column layout: content on left, icon on right */}
      <div className="flex items-start justify-between">
        {/* Left column: All text content stacked vertically */}
        <div className="space-y-1">
          {/* Title/label in small uppercase text for visual hierarchy */}
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{title}</p>

          {/* The main value - largest and most prominent text */}
          <p className="text-2xl font-bold">{value}</p>

          {/* Optional subtitle for additional context */}
          {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}

          {/* Optional trend indicator with icon, percentage, and label */}
          {trend && (
            <div className={cn('flex items-center gap-1 text-xs', getTrendColor())}>
              {/* Directional icon */}
              {getTrendIcon()}
              {/* Absolute percentage value (sign is indicated by icon/color) */}
              <span>{Math.abs(trend.value)}%</span>
              {/* Comparison period label in muted color */}
              <span className="text-muted-foreground">{trend.label}</span>
            </div>
          )}
        </div>

        {/* Right column: Optional icon in rounded container */}
        {Icon && (
          <div className={cn('p-2 rounded-lg bg-muted/50', iconColor)}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  )
}
