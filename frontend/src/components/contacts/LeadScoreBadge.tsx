/**
 * LeadScoreBadge.tsx - Visual Badge for Contact Lead Scores
 *
 * This component displays a contact's lead score as a colored badge with
 * an optional breakdown popover showing the scoring algorithm's components.
 *
 * Lead scores are computed automatically based on:
 * - Intent: Test drives, trade-ins, quotes, finance applications
 * - Engagement: Activities, meetings, campaign interactions
 * - Fit: Lifecycle stage, company association, contact completeness
 * - Value: Historical revenue, pipeline value, payment behavior
 * - Recency: Time-decay bonus for recent engagement
 * - Negative: Deductions for no-shows, bounces, lost deals
 *
 * Score classifications:
 * - 80-100: Hot (ready to buy)
 * - 60-79: Qualified (active prospect)
 * - 40-59: Warm (engaged lead)
 * - 20-39: Cold (needs nurturing)
 * - 0-19: Inactive (minimal engagement)
 *
 * @module LeadScoreBadge
 */

import { cn } from '@/utils/cn'
import { getLeadScoreConfig, LEAD_SCORE_CATEGORIES } from '@/lib/constants'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Progress } from '@/components/ui/progress'
import { formatDistanceToNow } from 'date-fns'
import type { LeadScoreBreakdown } from '@/types/api'

/**
 * Props for the LeadScoreBadge component
 *
 * @property score - The numeric lead score value (0-100)
 * @property breakdown - Optional breakdown of score components
 * @property updatedAt - When the score was last calculated
 * @property showLabel - Whether to show the text label (default: true)
 * @property showBreakdown - Whether to show breakdown on hover (default: true)
 * @property className - Optional additional CSS classes
 */
interface LeadScoreBadgeProps {
  score: number
  breakdown?: LeadScoreBreakdown | null
  updatedAt?: string | null
  showLabel?: boolean
  showBreakdown?: boolean
  className?: string
}

/**
 * Score category bar component for breakdown display
 */
function ScoreBar({
  label,
  value,
  max,
  description,
  isNegative = false,
}: {
  label: string
  value: number
  max: number
  description: string
  isNegative?: boolean
}) {
  const percentage = (Math.abs(value) / max) * 100

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className={cn('font-medium', isNegative && value < 0 ? 'text-red-600' : '')}>
          {isNegative && value < 0 ? '' : '+'}
          {value}
        </span>
      </div>
      <Progress value={percentage} className={cn('h-1.5', isNegative && value < 0 ? '[&>div]:bg-red-500' : '')} />
      <p className="text-[10px] text-muted-foreground/70">{description}</p>
    </div>
  )
}

/**
 * LeadScoreBadge - Displays a contact's lead score with visual indicator
 *
 * Shows the numeric score in a colored badge. When breakdown data is available
 * and showBreakdown is true, clicking the badge shows a popover with the
 * detailed score breakdown by category.
 *
 * @example
 * // Simple badge
 * <LeadScoreBadge score={75} />
 *
 * @example
 * // With breakdown popover
 * <LeadScoreBadge
 *   score={75}
 *   breakdown={contact.leadScoreBreakdown}
 *   updatedAt={contact.leadScoreUpdatedAt}
 * />
 *
 * @example
 * // Compact version (no label, no breakdown)
 * <LeadScoreBadge score={42} showLabel={false} showBreakdown={false} />
 */
export function LeadScoreBadge({
  score,
  breakdown,
  updatedAt,
  showLabel = true,
  showBreakdown = true,
  className,
}: LeadScoreBadgeProps) {
  const config = getLeadScoreConfig(score)

  const badge = (
    <div className={cn('flex items-center gap-2', className)}>
      {/* Score circle */}
      <div
        className={cn(
          'inline-flex items-center justify-center min-w-[2rem] px-2 py-0.5 rounded-full text-xs font-medium',
          config.color,
          showBreakdown && breakdown && 'cursor-pointer hover:opacity-80 transition-opacity'
        )}
      >
        {score}
      </div>
      {/* Optional text label */}
      {showLabel && <span className="text-xs text-muted-foreground">{config.label}</span>}
    </div>
  )

  // If no breakdown or showBreakdown is false, just render the badge
  if (!showBreakdown || !breakdown) {
    return badge
  }

  // Render badge with breakdown popover
  return (
    <Popover>
      <PopoverTrigger asChild>{badge}</PopoverTrigger>
      <PopoverContent className="w-72 p-4" align="start">
        <div className="space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-sm font-semibold">Lead Score Breakdown</h4>
              <p className="text-xs text-muted-foreground">Calculated automatically from engagement data</p>
            </div>
            <div
              className={cn(
                'inline-flex items-center justify-center w-10 h-10 rounded-full text-lg font-bold',
                config.color
              )}
            >
              {score}
            </div>
          </div>

          {/* Score bars */}
          <div className="space-y-3">
            <ScoreBar
              label={LEAD_SCORE_CATEGORIES.intent.label}
              value={breakdown.intent}
              max={35}
              description={LEAD_SCORE_CATEGORIES.intent.description}
            />
            <ScoreBar
              label={LEAD_SCORE_CATEGORIES.engagement.label}
              value={breakdown.engagement}
              max={25}
              description={LEAD_SCORE_CATEGORIES.engagement.description}
            />
            <ScoreBar
              label={LEAD_SCORE_CATEGORIES.fit.label}
              value={breakdown.fit}
              max={15}
              description={LEAD_SCORE_CATEGORIES.fit.description}
            />
            <ScoreBar
              label={LEAD_SCORE_CATEGORIES.value.label}
              value={breakdown.value}
              max={15}
              description={LEAD_SCORE_CATEGORIES.value.description}
            />
            <ScoreBar
              label={LEAD_SCORE_CATEGORIES.recency.label}
              value={breakdown.recency}
              max={10}
              description={LEAD_SCORE_CATEGORIES.recency.description}
            />
            {breakdown.negative < 0 && (
              <ScoreBar
                label={LEAD_SCORE_CATEGORIES.negative.label}
                value={breakdown.negative}
                max={20}
                description={LEAD_SCORE_CATEGORIES.negative.description}
                isNegative
              />
            )}
          </div>

          {/* Signals */}
          {breakdown.signals && breakdown.signals.length > 0 && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-1.5">Key Signals</p>
              <div className="flex flex-wrap gap-1">
                {breakdown.signals.slice(0, 6).map((signal) => (
                  <span
                    key={signal}
                    className="inline-flex px-1.5 py-0.5 rounded text-[10px] bg-muted text-muted-foreground"
                  >
                    {signal.replace(/_/g, ' ')}
                  </span>
                ))}
                {breakdown.signals.length > 6 && (
                  <span className="inline-flex px-1.5 py-0.5 rounded text-[10px] bg-muted text-muted-foreground">
                    +{breakdown.signals.length - 6} more
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Updated timestamp */}
          {updatedAt && (
            <p className="text-[10px] text-muted-foreground/70 pt-2 border-t">
              Last calculated {formatDistanceToNow(new Date(updatedAt), { addSuffix: true })}
            </p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
