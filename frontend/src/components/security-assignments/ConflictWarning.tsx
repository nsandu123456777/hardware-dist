import { AlertTriangle } from 'lucide-react'
import { cn } from '@/utils/cn'
import type { Assignment } from '@/types/assignment'

interface ConflictWarningProps {
  conflicts: Assignment[]
  className?: string
  /** Optional verb tweak — defaults to "is already". */
  subject?: string
}

function formatRange(startAt: string, endAt: string): string {
  const s = new Date(startAt)
  const e = new Date(endAt)
  const fmt = (d: Date) =>
    d.toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    })
  return `${fmt(s)} → ${fmt(e)}`
}

export function ConflictWarning({ conflicts, className, subject = 'Already on' }: ConflictWarningProps) {
  if (conflicts.length === 0) return null
  return (
    <div
      className={cn(
        'flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-2 py-1.5 text-xs text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200',
        className
      )}
      role="alert"
    >
      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        {conflicts.map((c) => (
          <div key={c.id} className="truncate">
            <span className="font-medium">{subject}:</span> {c.deal?.name ?? 'unknown job'} ·{' '}
            <span className="text-red-700 dark:text-red-300">{formatRange(c.startAt, c.endAt)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
