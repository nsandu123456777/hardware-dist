import { AlertTriangle, Briefcase, Calendar, ShieldAlert, Users } from 'lucide-react'
import { cn } from '@/utils/cn'
import type { CalendarSummary as CalendarSummaryData } from '@/types/assignment'

interface CalendarSummaryProps {
  data: CalendarSummaryData | undefined
  isLoading?: boolean
}

interface StatCardProps {
  label: string
  value: number | string
  icon: typeof Calendar
  /** Three tones:
   *  - neutral: standard count (primary accent)
   *  - info: deliberate signal (overrides count > 0). Stays muted; not a problem.
   *  - alert: amber, "investigate this" — used only when unexpectedOverlapCount > 0.
   */
  tone?: 'neutral' | 'info' | 'alert'
}

function StatCard({ label, value, icon: Icon, tone = 'neutral' }: StatCardProps) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-xl border bg-card p-3 shadow-sm',
        'before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-px',
        'before:bg-gradient-to-r before:from-transparent before:to-transparent',
        tone === 'neutral' && 'before:via-primary/40',
        tone === 'info' && 'before:via-sky-400/40',
        tone === 'alert' && 'border-amber-500/40 before:via-amber-400/60'
      )}
    >
      <div className="flex items-center gap-3">
        <div
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
            tone === 'neutral' && 'bg-primary/10 text-primary',
            tone === 'info' && 'bg-sky-400/10 text-sky-400',
            tone === 'alert' && 'bg-amber-400/15 text-amber-400'
          )}
        >
          <Icon className="h-4 w-4" aria-hidden />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
          <p
            className={cn(
              'mt-0.5 text-2xl font-semibold leading-none tabular-nums',
              tone === 'alert' && 'text-amber-400'
            )}
          >
            {value}
          </p>
        </div>
      </div>
    </div>
  )
}

export function CalendarSummary({ data, isLoading }: CalendarSummaryProps) {
  const skel = isLoading || !data
  const overrideCount = skel ? '—' : data.overrideCount
  const unexpectedCount = skel ? '—' : data.unexpectedOverlapCount
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      <StatCard label="Assignments" icon={Calendar} value={skel ? '—' : data.totalAssignments} />
      <StatCard label="Contractors deployed" icon={Users} value={skel ? '—' : data.totalContractorsDeployed} />
      <StatCard label="Active jobs" icon={Briefcase} value={skel ? '—' : data.totalJobs} />
      {/* Overrides — always informational. Deliberate calls, not a problem to surface. */}
      <StatCard label="Overrides" icon={ShieldAlert} value={overrideCount} tone="info" />
      {/* Unexpected overlaps — amber alert ONLY when > 0. Stays neutral otherwise. */}
      <StatCard
        label="Unexpected overlaps"
        icon={AlertTriangle}
        value={unexpectedCount}
        tone={!skel && data.unexpectedOverlapCount > 0 ? 'alert' : 'neutral'}
      />
    </div>
  )
}
