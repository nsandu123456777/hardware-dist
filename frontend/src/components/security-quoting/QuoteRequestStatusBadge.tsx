import { cn } from '@/utils/cn'
import type { QuoteRequestStatusValue } from '@/types/quoteRequest'

const STYLES: Record<QuoteRequestStatusValue, { className: string; label: string }> = {
  parsed: {
    label: 'Parsed by AI',
    className:
      'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200',
  },
  reviewed: {
    label: 'Reviewed',
    className: 'border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200',
  },
  quoted: {
    label: 'Quoted',
    className:
      'border-emerald-400 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200',
  },
  rejected: {
    label: 'Rejected',
    className: 'border-red-300 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300',
  },
}

interface Props {
  status: QuoteRequestStatusValue
  size?: 'sm' | 'md'
  className?: string
}

export function QuoteRequestStatusBadge({ status, size = 'sm', className }: Props) {
  const { className: c, label } = STYLES[status]
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md border px-1.5 py-0.5 text-xs font-medium tracking-wide',
        size === 'md' && 'px-2 py-1 text-sm',
        c,
        className
      )}
    >
      {label}
    </span>
  )
}
