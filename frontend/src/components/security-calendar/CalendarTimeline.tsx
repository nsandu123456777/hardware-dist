import { useMemo } from 'react'
import { Briefcase } from 'lucide-react'
import { EmptyState } from '@/components/ui/empty-state'
import { TooltipProvider } from '@/components/ui/tooltip'
import type { Assignment } from '@/types/assignment'
import { JobRow } from './JobRow'

interface CalendarTimelineProps {
  assignments: Assignment[]
  windowFromIso: string
  windowToIso: string
  isLoading?: boolean
}

/**
 * Phase 8.4 — split conflict detection into two assignment-level sets so the
 * chip can show a different visual treatment for deliberate vs unexpected
 * overlaps.
 *
 * - detectOverrides returns assignment ids where isOverride=true (status not
 *   cancelled/completed). These are the "we knew, here's why" calls. Display
 *   as a red ring + AlertTriangle.
 * - detectUnexpectedOverlaps returns assignment ids that overlap with another
 *   assignment from the same contractor where NEITHER side is an override.
 *   After Phase 8.3 these shouldn't be createable, so non-empty means legacy
 *   or bug. Display as an amber dashed outline (different signal weight).
 */
interface ConflictBuckets {
  overrideIds: Set<string>
  unexpectedOverlapIds: Set<string>
}

function detectConflicts(assignments: Assignment[]): ConflictBuckets {
  const overrideIds = new Set<string>()
  const unexpectedOverlapIds = new Set<string>()

  const byContractor = new Map<string, Assignment[]>()
  for (const a of assignments) {
    if (!a.contractor) continue
    if (a.status === 'cancelled' || a.status === 'completed') continue
    if (a.isOverride) overrideIds.add(a.id)
    const list = byContractor.get(a.contractor.id) ?? []
    list.push(a)
    byContractor.set(a.contractor.id, list)
  }

  for (const list of byContractor.values()) {
    if (list.length < 2) continue
    const sorted = [...list].sort(
      (x, y) => new Date(x.startAt).getTime() - new Date(y.startAt).getTime()
    )
    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        const iEnd = new Date(sorted[i].endAt).getTime()
        const jStart = new Date(sorted[j].startAt).getTime()
        if (jStart >= iEnd) break
        // Skip pairs where either side is an override — those are signaled by
        // the override styling on the override side itself.
        if (sorted[i].isOverride || sorted[j].isOverride) continue
        unexpectedOverlapIds.add(sorted[i].id)
        unexpectedOverlapIds.add(sorted[j].id)
      }
    }
  }

  return { overrideIds, unexpectedOverlapIds }
}

interface DealGroup {
  dealId: string
  dealName: string
  stageName: string
  stageColor: string | null
  branchName: string | null
  assignments: Assignment[]
  earliestStart: number
}

// Group assignments by deal, derive metadata from the first assignment that
// carries it. Sort groups by their earliest assignment's start time.
function groupByDeal(assignments: Assignment[]): DealGroup[] {
  const groups = new Map<string, DealGroup>()
  for (const a of assignments) {
    if (!a.deal) continue
    const start = new Date(a.startAt).getTime()
    const existing = groups.get(a.deal.id)
    if (!existing) {
      groups.set(a.deal.id, {
        dealId: a.deal.id,
        dealName: a.deal.name,
        stageName: a.deal.stageName,
        stageColor: a.deal.stageColor,
        branchName: a.deal.branchName,
        assignments: [a],
        earliestStart: start,
      })
    } else {
      existing.assignments.push(a)
      if (start < existing.earliestStart) existing.earliestStart = start
    }
  }
  return [...groups.values()].sort((x, y) => x.earliestStart - y.earliestStart)
}

// Render the date axis header — one tick per day for the week view, one tick
// per week for the 30-day view. Tries to stay readable at typical viewport widths.
function DateAxis({ fromIso, toIso }: { fromIso: string; toIso: string }) {
  const from = new Date(fromIso)
  const to = new Date(toIso)
  const span = to.getTime() - from.getTime()
  const days = Math.round(span / (24 * 60 * 60 * 1000))
  // Tick every day if <=14 days, otherwise every ~5 days.
  const tickDays = days <= 14 ? 1 : days <= 31 ? 5 : 7

  const ticks: { iso: string; label: string; leftPct: number }[] = []
  for (let d = 0; d <= days; d += tickDays) {
    const cursor = new Date(from)
    cursor.setUTCDate(cursor.getUTCDate() + d)
    const leftPct = (d / days) * 100
    ticks.push({
      iso: cursor.toISOString(),
      label: cursor.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
      leftPct,
    })
  }

  return (
    <div className="grid grid-cols-[280px_1fr] border-b bg-muted/40">
      <div className="border-r p-2 text-xs uppercase tracking-wide text-muted-foreground">
        Job
      </div>
      <div className="relative h-8">
        {ticks.map((t, i) => (
          <div
            key={t.iso}
            className="absolute top-0 h-full border-l border-muted-foreground/20 pl-1 text-[10px] tabular-nums text-muted-foreground"
            style={{ left: `${t.leftPct}%` }}
          >
            {/* Hide the first tick label so it doesn't overlap the column edge */}
            {i === 0 ? '' : t.label}
          </div>
        ))}
        {/* Today marker if today is within the window */}
        <TodayMarker fromIso={fromIso} toIso={toIso} />
      </div>
    </div>
  )
}

function TodayMarker({ fromIso, toIso }: { fromIso: string; toIso: string }) {
  const from = new Date(fromIso).getTime()
  const to = new Date(toIso).getTime()
  const now = Date.now()
  if (now < from || now > to) return null
  const leftPct = ((now - from) / (to - from)) * 100
  return (
    <div
      className="pointer-events-none absolute top-0 z-10 h-full w-px bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]"
      style={{ left: `${leftPct}%` }}
      aria-label="Now"
    >
      <span className="absolute -top-px left-1/2 -translate-x-1/2 rounded-sm bg-emerald-400 px-1 py-px text-[9px] font-bold uppercase leading-none tracking-wider text-emerald-950">
        Now
      </span>
      <span className="absolute -left-[2px] top-0 h-1.5 w-1.5 rounded-full bg-emerald-400" />
    </div>
  )
}

export function CalendarTimeline({
  assignments,
  windowFromIso,
  windowToIso,
  isLoading,
}: CalendarTimelineProps) {
  const groups = useMemo(() => groupByDeal(assignments), [assignments])
  const { overrideIds, unexpectedOverlapIds } = useMemo(() => detectConflicts(assignments), [assignments])

  // Position of "now" across the 1fr timeline column (null when out of window).
  // Drawn as a full-height overlay so the NOW line runs through every job row.
  const nowLeftPct = useMemo(() => {
    const from = new Date(windowFromIso).getTime()
    const to = new Date(windowToIso).getTime()
    const now = Date.now()
    if (now < from || now > to) return null
    return ((now - from) / (to - from)) * 100
  }, [windowFromIso, windowToIso])

  if (isLoading) {
    return (
      <div className="overflow-hidden rounded-lg border">
        <DateAxis fromIso={windowFromIso} toIso={windowToIso} />
        {[0, 1, 2].map((i) => (
          <div key={i} className="grid grid-cols-[280px_1fr] border-b">
            <div className="border-r p-3">
              <div className="h-3 w-32 animate-pulse rounded bg-muted" />
              <div className="mt-2 h-3 w-20 animate-pulse rounded bg-muted/60" />
            </div>
            <div className="min-h-[72px] p-2">
              <div className="h-5 w-1/3 animate-pulse rounded bg-muted" />
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (groups.length === 0) {
    return (
      <div className="rounded-lg border">
        <DateAxis fromIso={windowFromIso} toIso={windowToIso} />
        <EmptyState
          icon={Briefcase}
          title="No assignments in this range"
          description="Try widening the date range or clearing the filters."
        />
      </div>
    )
  }

  return (
    <TooltipProvider delayDuration={150}>
      <div className="relative overflow-hidden rounded-lg border">
        <DateAxis fromIso={windowFromIso} toIso={windowToIso} />
        {groups.map((g) => (
          <JobRow
            key={g.dealId}
            dealId={g.dealId}
            dealName={g.dealName}
            stageName={g.stageName}
            stageColor={g.stageColor}
            branchName={g.branchName}
            assignments={g.assignments}
            windowFromIso={windowFromIso}
            windowToIso={windowToIso}
            overrideAssignmentIds={overrideIds}
            unexpectedOverlapAssignmentIds={unexpectedOverlapIds}
          />
        ))}
        {/* Full-height NOW line, aligned to the 1fr timeline column (after the
            280px job label column). */}
        {nowLeftPct !== null && (
          <div
            className="pointer-events-none absolute bottom-0 top-8 z-20 w-px bg-emerald-400/60 shadow-[0_0_8px_rgba(52,211,153,0.5)]"
            style={{ left: `calc(280px + (100% - 280px) * ${nowLeftPct} / 100)` }}
            aria-hidden
          />
        )}
      </div>
    </TooltipProvider>
  )
}
