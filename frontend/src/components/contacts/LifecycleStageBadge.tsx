/**
 * LifecycleStageBadge.tsx - Visual Badge for Contact Lifecycle Stages
 *
 * This component displays a contact's lifecycle stage as a colored badge.
 * Lifecycle stages represent where a contact is in the customer journey:
 *
 * Common stages:
 * - subscriber: Has opted in to receive communications
 * - lead: Has shown interest but not qualified
 * - marketing_qualified: Marketing team has qualified as potential customer
 * - sales_qualified: Sales team has qualified as ready to buy
 * - opportunity: Active deal in progress
 * - customer: Has made a purchase
 * - evangelist: Loyal customer who promotes the brand
 * - other: Catch-all for custom stages
 *
 * The component uses a centralized configuration (getLifecycleStageConfig)
 * to ensure consistent colors and labels across the application.
 *
 * @module LifecycleStageBadge
 */

import { cn } from '@/utils/cn'
import { getLifecycleStageConfig } from '@/lib/constants'
import type { LifecycleStage } from '@/types/api'

/**
 * Props for the LifecycleStageBadge component
 *
 * @property stage - The lifecycle stage value to display
 * @property className - Optional additional CSS classes
 */
interface LifecycleStageBadgeProps {
  stage: LifecycleStage
  className?: string
}

/**
 * LifecycleStageBadge - Displays a contact's lifecycle stage
 *
 * This is a presentational component that takes a stage value and
 * renders it as a styled badge. The styling (colors, labels) comes
 * from a centralized configuration to ensure consistency.
 *
 * @example
 * // Display a lead stage badge
 * <LifecycleStageBadge stage="lead" />
 *
 * @example
 * // With custom className for additional styling
 * <LifecycleStageBadge stage="customer" className="ml-2" />
 */
export function LifecycleStageBadge({ stage, className }: LifecycleStageBadgeProps) {
  // Get the configuration for this stage (label, colors)
  const config = getLifecycleStageConfig(stage)

  return (
    <span
      className={cn(
        // Base badge styles: pill shape with small text
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
        // Dynamic background color from config
        config.bgClass,
        // Additional custom classes
        className
      )}
    >
      {config.label}
    </span>
  )
}
