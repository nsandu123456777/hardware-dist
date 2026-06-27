import { Shield } from 'lucide-react'
import { cn } from '@/utils/cn'
import type { PsiraGrade } from '@/types/contractor'

// PSIRA grades are a rank ladder (A = highest authority, E = lowest), not a
// risk axis. Palette descends through navy → slate → muted gray. No red — red
// would read as "alarm" rather than "senior operator". A is the most saturated
// authoritative color; E is the most muted.
const GRADE_STYLES: Record<PsiraGrade, { className: string; label: string }> = {
  A: { className: 'border-slate-800 bg-slate-900 text-slate-100 dark:border-slate-300 dark:bg-slate-100 dark:text-slate-900', label: 'A' },
  B: { className: 'border-slate-300 bg-slate-700 text-slate-100 dark:border-slate-700 dark:bg-slate-300 dark:text-slate-900', label: 'B' },
  C: { className: 'border-slate-300 bg-slate-200 text-slate-800 dark:border-slate-700 dark:bg-slate-700 dark:text-slate-100', label: 'C' },
  D: { className: 'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200', label: 'D' },
  E: { className: 'border-dashed border-slate-300 bg-slate-50 text-slate-500 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-400', label: 'E' },
}

interface PsiraGradeBadgeProps {
  grade: PsiraGrade | null
  size?: 'sm' | 'md'
  showIcon?: boolean
  className?: string
}

export function PsiraGradeBadge({ grade, size = 'sm', showIcon = true, className }: PsiraGradeBadgeProps) {
  if (!grade) {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 rounded-md border border-dashed border-muted-foreground/30 px-1.5 py-0.5 text-xs text-muted-foreground',
          size === 'md' && 'px-2 py-1 text-sm',
          className
        )}
      >
        — PSIRA
      </span>
    )
  }
  const { className: gradeClass, label } = GRADE_STYLES[grade]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs font-semibold tracking-wide',
        size === 'md' && 'px-2 py-1 text-sm',
        gradeClass,
        className
      )}
      title={`PSIRA Grade ${label}`}
    >
      {showIcon && <Shield className={cn('h-3 w-3', size === 'md' && 'h-3.5 w-3.5')} aria-hidden />}
      <span>Grade {label}</span>
    </span>
  )
}
