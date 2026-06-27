// Horizontal lifecycle stepper for an assessment group — Phase R.5.
//
// Renders four happy-path steps with the current position highlighted. The
// cancelled state is rendered as a red interrupt line below the stepper so
// the visual position of the group at the time of cancellation is preserved.

import { Check, X } from 'lucide-react'
import { cn } from '@/utils/cn'
import type { AssessmentGroupStatus } from '@/types/assessment-groups'

interface Step {
  key: AssessmentGroupStatus
  label: string
}

// Happy-path steps; 'date_selected' is a transient internal status that
// collapses into 'Confirmed' for the operator-facing UI.
const STEPS: Step[] = [
  { key: 'forming', label: 'Forming' },
  { key: 'range_contacted', label: 'Range Contacted' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'completed', label: 'Completed' },
]

// Map every status onto a happy-path index so we know how many steps to
// fill regardless of transient states.
const ORDINAL: Record<AssessmentGroupStatus, number> = {
  forming: 0,
  range_contacted: 1,
  date_selected: 2,
  confirmed: 2,
  completed: 3,
  cancelled: -1,
}

interface Props {
  status: AssessmentGroupStatus
  className?: string
}

export function GroupLifecycleStepper({ status, className }: Props) {
  const cancelled = status === 'cancelled'
  const currentIdx = ORDINAL[status]

  return (
    <div className={cn('space-y-2', className)} data-testid="group-lifecycle-stepper">
      <ol className="flex items-center" aria-label="Group lifecycle">
        {STEPS.map((step, idx) => {
          const completed = !cancelled && currentIdx > idx
          const current = !cancelled && currentIdx === idx
          const dimmed = cancelled || currentIdx < idx
          return (
            <li key={step.key} className="flex flex-1 items-center last:flex-none">
              <div className="flex flex-col items-center gap-1" data-step={step.key}>
                <div
                  data-state={completed ? 'completed' : current ? 'current' : 'pending'}
                  className={cn(
                    'flex h-7 w-7 items-center justify-center rounded-full border text-xs font-semibold',
                    completed && 'border-green-500 bg-green-500 text-white',
                    current && 'border-blue-500 bg-blue-500 text-white',
                    dimmed && 'border-muted bg-background text-muted-foreground'
                  )}
                >
                  {completed ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                </div>
                <span
                  className={cn(
                    'whitespace-nowrap text-xs font-medium',
                    current ? 'text-foreground' : 'text-muted-foreground'
                  )}
                >
                  {step.label}
                </span>
              </div>
              {idx < STEPS.length - 1 && (
                <div className={cn('mx-2 h-px flex-1', completed ? 'bg-green-500' : 'bg-muted')} />
              )}
            </li>
          )
        })}
      </ol>

      {cancelled && (
        <div
          data-testid="group-lifecycle-cancelled"
          className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50/60 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900/40 dark:bg-red-900/10 dark:text-red-300"
        >
          <X className="h-3.5 w-3.5" />
          <span>Group cancelled — members reverted to awaiting assessment.</span>
        </div>
      )}
    </div>
  )
}
