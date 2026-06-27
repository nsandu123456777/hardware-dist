// Group status badge — Phase R.5.
//
// Colour mapping aligns with the recruitment StatusBadge + the platform signal
// hierarchy from Phase 8.4:
//   amber = in-progress (forming, range_contacted)
//   indigo = ready to confirm (date_selected)
//   blue   = active / confirmed (confirmed)
//   green  = success terminal (completed)
//   grey   = terminal-neutral (cancelled)

import { cn } from '@/utils/cn'
import { ASSESSMENT_GROUP_STATUS_LABEL, type AssessmentGroupStatus } from '@/types/assessment-groups'

const TONE: Record<AssessmentGroupStatus, string> = {
  forming:
    'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-900/50',
  range_contacted:
    'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-900/50',
  date_selected:
    'bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-300 dark:border-indigo-900/50',
  confirmed: 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-900/50',
  completed:
    'bg-green-100 text-green-700 border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-900/50',
  cancelled: 'bg-muted text-muted-foreground border-muted',
}

interface Props {
  status: AssessmentGroupStatus
  size?: 'sm' | 'md'
  className?: string
}

export function GroupStatusBadge({ status, size = 'sm', className }: Props) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border font-medium',
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-0.5 text-sm',
        TONE[status],
        className
      )}
    >
      {ASSESSMENT_GROUP_STATUS_LABEL[status]}
    </span>
  )
}
