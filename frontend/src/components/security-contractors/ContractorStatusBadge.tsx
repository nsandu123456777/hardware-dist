// Phase 8.5 — operational status badge for a contractor.
//
//   available  — neutral/green: no current or upcoming work
//   on_duty    — blue: currently deployed (assignment.status='on_site')
//   booked     — amber: future / time-active commitments but not on_site
//   off_roster — grey/muted: contractor.active === false
//
// Reused in two places: prominently near the contractor's name on the detail
// page, and as a small pill on each card in the list.

import { Circle, CircleCheck, CircleDot, CirclePause } from 'lucide-react'
import { cn } from '@/utils/cn'
import type { ContractorStatusValue } from '@/types/contractor'

const SPECS: Record<
  ContractorStatusValue,
  { label: string; classes: string; Icon: typeof Circle }
> = {
  available: {
    label: 'Available',
    classes:
      'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300',
    Icon: CircleCheck,
  },
  on_duty: {
    label: 'On duty',
    classes:
      'border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300',
    Icon: CircleDot,
  },
  booked: {
    label: 'Booked',
    classes:
      'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200',
    Icon: CirclePause,
  },
  off_roster: {
    label: 'Off roster',
    classes:
      'border-muted-foreground/30 bg-muted text-muted-foreground',
    Icon: Circle,
  },
}

interface ContractorStatusBadgeProps {
  status: ContractorStatusValue
  size?: 'sm' | 'md'
  className?: string
}

export function ContractorStatusBadge({
  status,
  size = 'sm',
  className,
}: ContractorStatusBadgeProps) {
  const spec = SPECS[status]
  const { Icon } = spec
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-sm border font-medium',
        size === 'sm' ? 'h-5 px-1.5 text-[10px]' : 'h-6 px-2 text-xs',
        spec.classes,
        className
      )}
    >
      <Icon className={cn(size === 'sm' ? 'h-2.5 w-2.5' : 'h-3 w-3')} aria-hidden />
      {spec.label}
    </span>
  )
}
