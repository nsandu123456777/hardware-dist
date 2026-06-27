/**
 * WorkflowProgress Component
 *
 * Sticky header showing overall progress and save status.
 */

import { Check, Loader2 } from 'lucide-react'
import { cn } from '@/utils/cn'
import type { SaveStatus } from '@/hooks/useAutoSave'
import type { StageInfo } from '@/hooks/useTradeInWorkflow'

interface WorkflowProgressProps {
  stages: StageInfo[]
  currentStageNumber: number
  progressPercent: number
  saveStatus: SaveStatus
}

export function WorkflowProgress({ stages, currentStageNumber, progressPercent, saveStatus }: WorkflowProgressProps) {
  return (
    <div className="sticky top-0 z-10 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 border-b px-4 py-3">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">Progress</span>
          <span className="text-xs text-muted-foreground">
            Stage {currentStageNumber} of {stages.length}
          </span>
        </div>

        {/* Save Status Indicator */}
        <SaveStatusIndicator status={saveStatus} />
      </div>

      {/* Progress Bar */}
      <div className="h-2 bg-muted rounded-full overflow-hidden">
        <div
          className="h-full bg-primary transition-all duration-300 ease-out"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Stage Pills */}
      <div className="flex items-center gap-1 mt-3">
        {stages.map((stage, index) => (
          <StagePill key={stage.id} stage={stage} isLast={index === stages.length - 1} />
        ))}
      </div>
    </div>
  )
}

function SaveStatusIndicator({ status }: { status: SaveStatus }) {
  if (status === 'idle') return null

  return (
    <div
      className={cn(
        'flex items-center gap-1.5 text-xs transition-opacity duration-300',
        status === 'saving' && 'text-muted-foreground',
        status === 'saved' && 'text-green-600',
        status === 'error' && 'text-destructive'
      )}
    >
      {status === 'saving' && (
        <>
          <Loader2 className="h-3 w-3 animate-spin" />
          <span>Saving...</span>
        </>
      )}
      {status === 'saved' && (
        <>
          <Check className="h-3 w-3" />
          <span>Saved</span>
        </>
      )}
      {status === 'error' && <span>Save failed</span>}
    </div>
  )
}

function StagePill({ stage, isLast }: { stage: StageInfo; isLast: boolean }) {
  return (
    <div className="flex items-center flex-1">
      <div
        className={cn(
          'flex items-center justify-center gap-1 px-2 py-1 rounded-full text-xs font-medium transition-colors',
          'min-w-0 w-full',
          stage.isComplete && 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
          stage.isActive && !stage.isComplete && 'bg-primary/10 text-primary',
          stage.isLocked && 'bg-muted text-muted-foreground',
          !stage.isComplete && !stage.isActive && !stage.isLocked && 'bg-muted/50 text-muted-foreground'
        )}
      >
        {stage.isComplete ? <Check className="h-3 w-3 shrink-0" /> : <span className="shrink-0">{stage.number}</span>}
        <span className="truncate hidden sm:inline">{stage.label}</span>
      </div>
      {!isLast && <div className="w-2 h-px bg-border mx-0.5 shrink-0" />}
    </div>
  )
}
