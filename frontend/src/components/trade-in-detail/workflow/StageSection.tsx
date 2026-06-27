/**
 * StageSection Component
 *
 * Wrapper for each workflow stage with header, completion status, and lock state.
 */

import type { ReactNode } from 'react'
import { Check, Lock, AlertCircle } from 'lucide-react'
import { cn } from '@/utils/cn'
import type { StageInfo } from '@/hooks/useTradeInWorkflow'

interface StageSectionProps {
  stage: StageInfo
  children: ReactNode
  className?: string
}

export function StageSection({ stage, children, className }: StageSectionProps) {
  return (
    <section
      className={cn('rounded-lg border', stage.isLocked && 'opacity-60', className)}
      aria-label={`Stage ${stage.number}: ${stage.label}`}
    >
      {/* Stage Header */}
      <div
        className={cn(
          'flex items-center justify-between px-4 py-3 border-b',
          stage.isActive && 'bg-primary/5',
          stage.isComplete && 'bg-green-50 dark:bg-green-900/10'
        )}
      >
        <div className="flex items-center gap-3">
          {/* Stage Number Badge */}
          <div
            className={cn(
              'flex items-center justify-center w-6 h-6 rounded-full text-xs font-semibold',
              stage.isComplete && 'bg-green-600 text-white',
              stage.isActive && !stage.isComplete && 'bg-primary text-primary-foreground',
              stage.isLocked && 'bg-muted text-muted-foreground',
              !stage.isComplete && !stage.isActive && !stage.isLocked && 'bg-muted text-muted-foreground'
            )}
          >
            {stage.isComplete ? <Check className="h-3.5 w-3.5" /> : stage.number}
          </div>

          <div>
            <h3 className="text-sm font-semibold">{stage.label}</h3>
            {!stage.isLocked && stage.totalCount > 0 && (
              <p className="text-xs text-muted-foreground">
                {stage.completedCount} of {stage.totalCount} complete
              </p>
            )}
          </div>
        </div>

        {/* Status Indicator */}
        <StageStatusBadge stage={stage} />
      </div>

      {/* Stage Content */}
      <div className={cn('p-4', stage.isLocked && 'pointer-events-none')}>
        {stage.isLocked ? <LockedContent stage={stage} /> : children}
      </div>
    </section>
  )
}

function StageStatusBadge({ stage }: { stage: StageInfo }) {
  if (stage.isComplete) {
    return (
      <span className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400 font-medium">
        <Check className="h-3.5 w-3.5" />
        Complete
      </span>
    )
  }

  if (stage.isLocked) {
    return (
      <span className="flex items-center gap-1 text-xs text-muted-foreground">
        <Lock className="h-3.5 w-3.5" />
        Locked
      </span>
    )
  }

  if (stage.isActive) {
    const missingCount = stage.totalCount - stage.completedCount
    if (missingCount > 0) {
      return (
        <span className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
          <AlertCircle className="h-3.5 w-3.5" />
          {missingCount} required
        </span>
      )
    }
  }

  return null
}

function LockedContent({ stage }: { stage: StageInfo }) {
  return (
    <div className="flex flex-col items-center justify-center py-8 text-center">
      <Lock className="h-8 w-8 text-muted-foreground/50 mb-2" />
      <p className="text-sm text-muted-foreground">{stage.lockReason || 'This stage is locked'}</p>

      {/* Show what's needed to unlock */}
      {stage.requirements.length > 0 && (
        <div className="mt-3 text-xs text-muted-foreground">
          <p className="font-medium mb-1">Required to unlock:</p>
          <ul className="space-y-0.5">
            {stage.requirements
              .filter((r) => !r.met)
              .slice(0, 3)
              .map((req) => (
                <li key={req.field}>• {req.label}</li>
              ))}
          </ul>
        </div>
      )}
    </div>
  )
}
