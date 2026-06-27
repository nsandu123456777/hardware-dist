/**
 * ScoreCard.tsx - Progress Score Display Card
 *
 * A specialized KPI card for displaying percentage-based scores with
 * visual progress indicators. Designed for compliance dashboards,
 * goal tracking, and threshold monitoring.
 *
 * Features:
 * - Large percentage display
 * - Color-coded progress bar based on thresholds
 * - Status icon indicating score level
 * - Optional description text
 * - Icon support
 *
 * Use cases:
 * - Compliance scores (POPIA, GDPR, etc.)
 * - Quality metrics
 * - Performance ratings
 * - Goal completion percentages
 */

import type { LucideIcon } from 'lucide-react'
import { CheckCircle, AlertTriangle, XCircle } from 'lucide-react'
import { ProgressBar, type Color } from '@tremor/react'
import { cn } from '@/utils/cn'

/**
 * Threshold configuration for score coloring
 *
 * @property good - Score at or above this is green (default: 80)
 * @property warning - Score at or above this is amber, below is red (default: 60)
 */
interface ScoreThresholds {
  good: number
  warning: number
}

/**
 * Props for the ScoreCard component
 *
 * @property title - Label for the score (e.g., "Consent Rate", "Data Quality")
 * @property score - Percentage value (0-100)
 * @property description - Optional additional context below the score
 * @property icon - Optional Lucide icon to display
 * @property thresholds - Custom threshold configuration
 * @property showStatusIcon - Whether to show status icon next to score (default: true)
 * @property className - Optional additional CSS classes
 */
interface ScoreCardProps {
  title: string
  score: number
  description?: string
  icon?: LucideIcon
  thresholds?: ScoreThresholds
  showStatusIcon?: boolean
  className?: string
}

const DEFAULT_THRESHOLDS: ScoreThresholds = {
  good: 80,
  warning: 60,
}

/**
 * Returns the appropriate Tremor color based on score and thresholds
 */
function getScoreColor(score: number, thresholds: ScoreThresholds): Color {
  if (score >= thresholds.good) return 'emerald'
  if (score >= thresholds.warning) return 'amber'
  return 'red'
}

/**
 * Returns the appropriate status icon based on score and thresholds
 */
function getStatusIcon(score: number, thresholds: ScoreThresholds) {
  if (score >= thresholds.good) {
    return <CheckCircle className="h-4 w-4 text-green-500" />
  }
  if (score >= thresholds.warning) {
    return <AlertTriangle className="h-4 w-4 text-amber-500" />
  }
  return <XCircle className="h-4 w-4 text-red-500" />
}

/**
 * ScoreCard - Displays a percentage score with visual progress indicator
 *
 * Layout:
 * - Top row: Title label (small, uppercase, muted)
 * - Middle row: Score percentage with optional status icon
 * - Optional: Description text
 * - Bottom: Color-coded progress bar
 *
 * The progress bar color automatically changes based on thresholds:
 * - Green (emerald): Score >= good threshold (default 80%)
 * - Amber: Score >= warning threshold (default 60%)
 * - Red: Score < warning threshold
 *
 * @example
 * // Basic usage
 * <ScoreCard title="Compliance Score" score={85} />
 *
 * @example
 * // With custom thresholds and icon
 * <ScoreCard
 *   title="Data Quality"
 *   score={72}
 *   description="Field completion rate"
 *   icon={Database}
 *   thresholds={{ good: 90, warning: 70 }}
 * />
 */
export function ScoreCard({
  title,
  score,
  description,
  icon: Icon,
  thresholds = DEFAULT_THRESHOLDS,
  showStatusIcon = true,
  className,
}: ScoreCardProps) {
  const color = getScoreColor(score, thresholds)

  return (
    <div className={cn('rounded-lg border bg-card p-4', className)}>
      {/* Header row with title and optional icon */}
      <div className="flex items-start justify-between">
        {/* Left side: Score content */}
        <div className="space-y-1">
          {/* Title label */}
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{title}</p>

          {/* Score value with optional status icon */}
          <div className="flex items-center gap-2">
            <p className="text-2xl font-bold">{score}%</p>
            {showStatusIcon && getStatusIcon(score, thresholds)}
          </div>

          {/* Optional description */}
          {description && <p className="text-xs text-muted-foreground">{description}</p>}
        </div>

        {/* Right side: Optional icon */}
        {Icon && (
          <div className="p-2 rounded-lg bg-muted/50">
            <Icon className="h-5 w-5 text-muted-foreground" />
          </div>
        )}
      </div>

      {/* Progress bar */}
      <ProgressBar value={score} color={color} className="mt-3" showAnimation />
    </div>
  )
}
