// Per-criterion checklist card — Phase R.4.
//
// Used by CandidateDetail's checklist grid. Pure presentational; no data
// fetching, just renders one CriterionResult from the candidate's stored
// checklistResult.

import { Check, X } from 'lucide-react'
import { cn } from '@/utils/cn'
import type { ChecklistCriterionResult } from '@/types/recruitment'

interface ChecklistResultCardProps {
  result: ChecklistCriterionResult
}

export function ChecklistResultCard({ result }: ChecklistResultCardProps) {
  return (
    <div
      data-testid={`checklist-card-${result.key}`}
      data-pass={result.pass}
      className={cn(
        'flex flex-col gap-1 rounded-lg border p-3 transition-colors',
        result.pass
          ? 'border-green-200 bg-green-50 dark:border-green-900/40 dark:bg-green-900/20'
          : 'border-red-200 bg-red-50 dark:border-red-900/40 dark:bg-red-900/20'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {result.label}
        </span>
        <span
          className={cn(
            'flex h-5 w-5 shrink-0 items-center justify-center rounded-full',
            result.pass ? 'bg-green-600 text-white' : 'bg-red-600 text-white'
          )}
          aria-label={result.pass ? 'Passed' : 'Failed'}
        >
          {result.pass ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
        </span>
      </div>
      <p className="text-sm font-medium text-foreground">{result.reason}</p>
      {result.value !== null && result.value !== undefined && (
        <p className="truncate text-xs text-muted-foreground" title={String(result.value)}>
          {typeof result.value === 'object' ? JSON.stringify(result.value) : String(result.value)}
        </p>
      )}
    </div>
  )
}
