import { cn } from '@/utils/cn'
import type { AssignmentStatusValue } from '@/types/assignment'

// Status palette follows the rank-vs-risk principle: status colors signal
// *action needed*, not "good/bad". An assignment in `on_site` is great; it's
// also the only status that's an active deployment, so it gets green.
const STATUS_STYLES: Record<AssignmentStatusValue, { className: string; label: string }> = {
  assigned: {
    label: 'Assigned',
    className:
      'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200',
  },
  confirmed: {
    label: 'Confirmed',
    className: 'border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200',
  },
  on_site: {
    label: 'On site',
    className:
      'border-emerald-400 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200',
  },
  completed: {
    label: 'Completed',
    className:
      'border-slate-300 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-400',
  },
  cancelled: {
    label: 'Cancelled',
    className: 'border-red-300 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300',
  },
}

interface AssignmentStatusBadgeProps {
  status: AssignmentStatusValue
  size?: 'sm' | 'md'
  className?: string
}

export function AssignmentStatusBadge({ status, size = 'sm', className }: AssignmentStatusBadgeProps) {
  const { label, className: statusClass } = STATUS_STYLES[status]
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md border px-1.5 py-0.5 text-xs font-medium tracking-wide',
        size === 'md' && 'px-2 py-1 text-sm',
        statusClass,
        className
      )}
    >
      {label}
    </span>
  )
}
