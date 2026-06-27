import { useMemo } from 'react'
import { CalendarClock } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { useBranches } from '@/hooks/api/useBranches'
import { useContractors } from '@/hooks/api/useContractors'
import { usePipeline, usePipelines } from '@/hooks/api/usePipelines'
import { useCalendar, useCalendarSummary } from '@/hooks/api/useAssignments'
import { useCalendarFilters } from '@/hooks/useCalendarFilters'
import { CalendarSummary } from '@/components/security-calendar/CalendarSummary'
import { CalendarFilters } from '@/components/security-calendar/CalendarFilters'
import { DateRangeNav } from '@/components/security-calendar/DateRangeNav'
import { CalendarTimeline } from '@/components/security-calendar/CalendarTimeline'
import { CalendarSideRail } from '@/components/security-calendar/CalendarSideRail'
import { CalendarJobTable } from '@/components/security-calendar/CalendarJobTable'
import { CommandHeader } from '@/components/command/CommandKit'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

// Chips are shaded by PSIRA grade (A darkest → E lightest); conflict states add
// a ring. Legend mirrors AssignmentChip exactly so it stays truthful.
const GRADE_LEGEND: { label: string; className: string }[] = [
  { label: 'A', className: 'bg-slate-900' },
  { label: 'B', className: 'bg-slate-700' },
  { label: 'C', className: 'bg-slate-400' },
  { label: 'D', className: 'bg-slate-300' },
  { label: 'E', className: 'bg-slate-200' },
]

const SECURITY_PIPELINE_NAME = 'Security Operations'

export default function CalendarPage() {
  useDocumentTitle('Calendar')
  const { range, viewMode, filters, setViewMode, jumpBy, jumpToToday, setFilter } = useCalendarFilters()

  // Branches for the filter dropdown — single-branch tenants get a no-op filter.
  const { data: branchPage } = useBranches({ limit: 50 })
  const branches = useMemo(
    () => (branchPage?.data ?? []).map((b) => ({ id: b.id, name: b.name })),
    [branchPage]
  )

  // Stages — derived from the Security Operations pipeline.
  const { data: pipelines } = usePipelines()
  const securityPipelineId = useMemo(
    () => pipelines?.find((p) => p.name === SECURITY_PIPELINE_NAME)?.id ?? '',
    [pipelines]
  )
  const { data: pipelineDetail } = usePipeline(securityPipelineId)
  const stages = useMemo(
    () =>
      (pipelineDetail?.stages ?? []).map((s) => ({
        id: s.id,
        name: s.name,
        color: s.color ?? null,
      })),
    [pipelineDetail]
  )

  // Contractors for the filter dropdown — active roster only.
  const { data: contractorsPage } = useContractors({ limit: 100, active: true })
  const contractors = useMemo(
    () =>
      (contractorsPage?.data ?? []).map((c) => ({
        id: c.id,
        firstName: c.firstName,
        lastName: c.lastName,
        psiraGrade: c.psiraGrade,
      })),
    [contractorsPage]
  )

  const { data: calendarData, isLoading: calendarLoading } = useCalendar(
    range.from,
    range.to,
    filters
  )
  const { data: summary, isLoading: summaryLoading } = useCalendarSummary(
    range.from,
    range.to,
    filters
  )

  const assignments = calendarData?.assignments ?? []

  return (
    <PageContainer className="space-y-4">
      <CommandHeader
        title="Operations Calendar"
        subtitle="Jobs and contractor deployments across the roster"
        icon={CalendarClock}
        status={{ label: 'Live', tone: 'emerald' }}
        showClock
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <DateRangeNav
          fromIso={range.from}
          toIso={range.to}
          viewMode={viewMode}
          onJump={jumpBy}
          onToday={jumpToToday}
          onViewModeChange={setViewMode}
        />
        <CalendarFilters
          value={filters}
          onChange={setFilter}
          branches={branches}
          stages={stages}
          contractors={contractors}
        />
      </div>

      <CalendarSummary data={summary} isLoading={summaryLoading} />

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border bg-card/60 px-4 py-2.5">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">PSIRA grade</span>
        {GRADE_LEGEND.map((l) => (
          <span key={l.label} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className={`h-3 w-3 rounded-sm ${l.className}`} />
            {l.label}
          </span>
        ))}
        <span className="mx-1 h-4 w-px bg-border" />
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="h-3 w-3 rounded-sm bg-muted ring-2 ring-red-500" />
          Override
        </span>
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="h-3 w-3 rounded-sm bg-muted ring-2 ring-dashed ring-amber-500/80" />
          Overlap
        </span>
        <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="h-3 w-px bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.7)]" />
          Now
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <CalendarTimeline
            assignments={assignments}
            windowFromIso={range.from}
            windowToIso={range.to}
            isLoading={calendarLoading}
          />
        </div>
        <CalendarSideRail assignments={assignments} />
      </div>

      <CalendarJobTable assignments={assignments} />
    </PageContainer>
  )
}
