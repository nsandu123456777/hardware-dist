import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import {
  Activity as ActivityIcon,
  AlertTriangle,
  Briefcase,
  CalendarClock,
  Clock,
  Crosshair,
  FileText,
  Gauge,
  Layers,
  Maximize2,
  Plus,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { Button } from '@/components/ui/button'
import {
  useDashboardAnalytics,
  useOperationsAnalytics,
  usePeopleAnalytics,
  useComplianceAnalytics,
} from '@/hooks/api/useAnalytics'
import { useCalendar, useCalendarSummary } from '@/hooks/api/useAssignments'
import { useQuoteRequests } from '@/hooks/api/useQuoteRequests'
import { usePipeline, usePipelines } from '@/hooks/api/usePipelines'
import { useDeals } from '@/hooks/api/useDeals'
import { CalendarTimeline } from '@/components/security-calendar/CalendarTimeline'
import { QuoteRequestStatusBadge } from '@/components/security-quoting/QuoteRequestStatusBadge'
import { CommandPanel, CommandHeader, StatCard, AllocationBar } from '@/components/command/CommandKit'
import { SADeploymentMapLive } from '@/components/command/SADeploymentMapLive'
import { CONTRACTOR_ROLE_LABELS } from '@/types/assignment'
import type { ContractorRoleValue } from '@/types/assignment'
import { cn } from '@/utils/cn'

const SECURITY_PIPELINE_NAME = 'Security Operations'
const zar = new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR', maximumFractionDigits: 0 })
const num = new Intl.NumberFormat('en-ZA')

function startOfTodayUtc(): Date {
  const d = new Date()
  d.setUTCHours(0, 0, 0, 0)
  return d
}
function plusDays(d: Date, n: number): Date {
  const out = new Date(d)
  out.setUTCDate(out.getUTCDate() + n)
  return out
}
function timeSince(iso: string): string {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}
const sparkValues = (pts?: { value: number }[]) => (pts ?? []).map((p) => p.value)

const ROLE_COLOR: Record<ContractorRoleValue, string> = {
  armed_guard: 'bg-rose-400',
  close_protection: 'bg-violet-400',
  tactical: 'bg-amber-400',
  driver: 'bg-sky-400',
  escort: 'bg-emerald-400',
  unarmed_guard: 'bg-primary',
}
const SEVERITY_DOT: Record<string, string> = {
  high: 'bg-rose-400',
  medium: 'bg-amber-400',
  low: 'bg-sky-400',
}

export default function SecurityDashboard() {
  useDocumentTitle('Command Center')

  const today = useMemo(() => startOfTodayUtc(), [])
  const weekFromIso = useMemo(() => today.toISOString(), [today])
  const weekToIso = useMemo(() => plusDays(today, 7).toISOString(), [today])

  const { data: dash } = useDashboardAnalytics()
  const { data: ops } = useOperationsAnalytics()
  const { data: ppl } = usePeopleAnalytics()
  const { data: comp } = useComplianceAnalytics()

  const { data: calendar, isLoading: calendarLoading } = useCalendar(weekFromIso, weekToIso)
  const { data: weekSummary } = useCalendarSummary(weekFromIso, weekToIso)

  const { data: pipelines } = usePipelines()
  const securityPipeline = useMemo(() => pipelines?.find((p) => p.name === SECURITY_PIPELINE_NAME), [pipelines])
  const { data: pipelineDetail } = usePipeline(securityPipeline?.id ?? '')
  const stages = useMemo(() => pipelineDetail?.stages ?? [], [pipelineDetail])
  const stageIndex = useMemo(() => new Map(stages.map((s, i) => [s.id, i])), [stages])
  const terminalStageIds = useMemo(
    () => new Set(stages.filter((s) => s.isWon || s.isLost).map((s) => s.id)),
    [stages]
  )
  const { data: dealsPage } = useDeals({ pipelineId: securityPipeline?.id, limit: 100 })
  const allDeals = dealsPage?.data ?? []

  const { data: qrParsed } = useQuoteRequests({ status: 'parsed', limit: 50 })
  const { data: qrReviewed } = useQuoteRequests({ status: 'reviewed', limit: 50 })
  const { data: qrRecent } = useQuoteRequests({ limit: 12, sortBy: 'createdAt', sortOrder: 'desc' })
  const pendingQR = (qrParsed?.pagination?.total ?? 0) + (qrReviewed?.pagination?.total ?? 0)

  const assignments = calendar?.assignments ?? []

  // Contractors assigned per deal (distinct) — drives the job table.
  const contractorsByDeal = useMemo(() => {
    const m = new Map<string, Set<string>>()
    for (const a of assignments) {
      if (!a.deal || !a.contractor) continue
      if (!m.has(a.deal.id)) m.set(a.deal.id, new Set())
      m.get(a.deal.id)!.add(a.contractor.id)
    }
    return m
  }, [assignments])

  const activeJobs = useMemo(
    () =>
      allDeals
        .filter((d) => !terminalStageIds.has(d.stageId))
        .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
        .slice(0, 7),
    [allDeals, terminalStageIds]
  )

  // Personnel by role from the live week.
  const roleCounts = useMemo(() => {
    const m = new Map<ContractorRoleValue, Set<string>>()
    for (const a of assignments) {
      if (!a.contractor) continue
      if (!m.has(a.role)) m.set(a.role, new Set())
      m.get(a.role)!.add(a.contractor.id)
    }
    return [...m.entries()].map(([role, set]) => ({ role, count: set.size })).sort((a, b) => b.count - a.count)
  }, [assignments])
  const roleTotal = roleCounts.reduce((s, r) => s + r.count, 0)

  const deployments = useMemo(
    () =>
      assignments
        .filter((a) => a.status === 'on_site' || a.status === 'confirmed' || a.status === 'assigned')
        .map((a) => ({
          location: `${a.deal?.name ?? ''} ${a.deal?.branchName ?? ''}`.trim(),
          contractorId: a.contractor?.id ?? null,
          dealId: a.deal?.id ?? null,
        })),
    [assignments]
  )

  const topUtilization = useMemo(() => (ppl?.utilization ?? []).slice(0, 6), [ppl])
  const pipelineDist = ops?.pipelineDistribution ?? []
  const pipelineMax = Math.max(1, ...pipelineDist.map((p) => p.count))

  const firearm = ppl?.firearmRoster
  const scorecard = comp?.scorecard
  const complianceScore = dash?.kpis.complianceScore ?? 0

  return (
    <PageContainer className="space-y-4">
      <CommandHeader
        title="Security Command Center"
        subtitle="NSA Security Consultants · live operations"
        icon={ShieldCheck}
        status={{ label: 'Operational', tone: 'emerald' }}
        showClock
        stats={[
          { label: 'Running', value: ops?.todaySnapshot.jobsRunning ?? '—', tone: 'emerald' },
          { label: 'Deployed', value: dash?.kpis.activeManpower ?? '—', tone: 'sky' },
          { label: 'Hours/wk', value: num.format(ops?.thisWeek.contractedHours ?? 0), tone: 'violet' },
          {
            label: 'Conflicts',
            value: weekSummary?.unexpectedOverlapCount ?? 0,
            tone: (weekSummary?.unexpectedOverlapCount ?? 0) > 0 ? 'amber' : 'default',
          },
        ]}
      >
        <Button asChild size="sm">
          <Link to="/deals?action=create">
            <Plus className="h-3.5 w-3.5" /> Create job
          </Link>
        </Button>
      </CommandHeader>

      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Active jobs"
          value={dash?.kpis.activeJobs ?? '—'}
          spark={sparkValues(dash?.sparklines.jobsCompleted)}
          tone="primary"
          icon={Briefcase}
          href="/deals"
          deltaCaption={`${ops?.todaySnapshot.jobsStartingToday ?? 0} starting today`}
        />
        <StatCard
          label="Manpower deployed"
          value={dash?.kpis.activeManpower ?? '—'}
          spark={sparkValues(dash?.sparklines.utilization)}
          tone="sky"
          icon={Users}
          href="/security/contractors"
          deltaCaption={`of ${ppl?.roster.totalActive ?? 0} active`}
        />
        <StatCard
          label="Contracted hours"
          value={num.format(ops?.thisWeek.contractedHours ?? 0)}
          tone="violet"
          icon={Clock}
          deltaCaption="this week"
        />
        <StatCard
          label="Running value"
          value={zar.format(ops?.thisWeek.runningValue ?? 0)}
          spark={sparkValues(dash?.sparklines.revenue)}
          tone="emerald"
          icon={ActivityIcon}
          delta={dash?.kpis.revenueDeltaPct ?? undefined}
          deltaCaption="vs last month"
        />
        <StatCard
          label="Compliance"
          value={`${complianceScore}%`}
          spark={sparkValues(dash?.sparklines.compliance)}
          tone="amber"
          icon={ShieldCheck}
          href="/analytics?tab=compliance"
          deltaCaption={`${scorecard?.currentlyExpired ?? 0} expired`}
        />
        <StatCard
          label="Quote requests"
          value={pendingQR}
          tone="rose"
          icon={FileText}
          href="/security/quote-requests"
          deltaCaption="pending review"
        />
      </div>

      {/* Operations + jobs (left) · activity feed (tall right rail) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <CommandPanel
            title="Live operations"
            eyebrow="Live"
            subtitle="Jobs & deployments · next 7 days"
            icon={CalendarClock}
            bodyClassName="p-0"
            action={
              <Button asChild variant="ghost" size="sm">
                <Link to="/security/calendar">
                  <Maximize2 className="mr-1.5 h-3.5 w-3.5" /> Calendar
                </Link>
              </Button>
            }
          >
            <div className="max-h-[340px] overflow-y-auto p-3">
              <CalendarTimeline
                assignments={assignments}
                windowFromIso={weekFromIso}
                windowToIso={weekToIso}
                isLoading={calendarLoading}
              />
            </div>
          </CommandPanel>

          <CommandPanel
            title="Active jobs"
            subtitle="Security Operations pipeline"
            icon={Briefcase}
            bodyClassName="p-0"
            action={
              <Button asChild variant="ghost" size="sm">
                <Link to="/deals">Board</Link>
              </Button>
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-2 font-medium">Job</th>
                    <th className="px-3 py-2 font-medium">Stage</th>
                    <th className="px-3 py-2 text-right font-medium">Value</th>
                    <th className="px-3 py-2 text-center font-medium">Team</th>
                    <th className="px-4 py-2 font-medium">Progress</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {activeJobs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-6 text-center text-sm text-muted-foreground">
                        No active jobs in the pipeline.
                      </td>
                    </tr>
                  ) : (
                    activeJobs.map((d) => {
                      const idx = stageIndex.get(d.stageId) ?? 0
                      const pct = stages.length > 1 ? Math.round(((idx + 1) / stages.length) * 100) : 0
                      const team = contractorsByDeal.get(d.id)?.size ?? 0
                      const color = d.stage?.color ?? null
                      return (
                        <tr key={d.id} className="transition-colors hover:bg-accent/30">
                          <td className="px-4 py-2.5">
                            <Link to={`/security/jobs/${d.id}`} className="font-medium hover:underline">
                              {d.name}
                            </Link>
                          </td>
                          <td className="px-3 py-2.5">
                            <span
                              className="inline-flex items-center rounded-sm px-1.5 py-0.5 text-xs"
                              style={color ? { backgroundColor: `${color}22`, color } : undefined}
                            >
                              {d.stage?.name ?? '—'}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{zar.format(d.value ?? 0)}</td>
                          <td className="px-3 py-2.5 text-center tabular-nums text-muted-foreground">{team}</td>
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-2">
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-primary/60 to-primary transition-all"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="w-9 shrink-0 text-right text-[11px] tabular-nums text-muted-foreground">
                                {pct}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </CommandPanel>
        </div>

        {/* Tall activity rail */}
        <CommandPanel
          title="Activity feed"
          eyebrow="Live"
          subtitle="Inbound quote requests"
          icon={ActivityIcon}
          fill
          bodyClassName="p-0"
          className="min-h-[400px]"
          action={
            <Button asChild variant="ghost" size="sm">
              <Link to="/security/quote-requests">All</Link>
            </Button>
          }
        >
          <div className="divide-y">
            {(qrRecent?.data ?? []).length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">No quote requests yet.</p>
            ) : (
              (qrRecent?.data ?? []).map((qr) => {
                const summary =
                  qr.roleType && qr.personnelCount
                    ? `${qr.personnelCount} × ${CONTRACTOR_ROLE_LABELS[qr.roleType]}`
                    : 'Unparsed details'
                return (
                  <Link
                    key={qr.id}
                    to={`/security/quote-requests/${qr.id}`}
                    className="flex items-start gap-3 px-4 py-2.5 transition-colors hover:bg-accent/30"
                  >
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{qr.clientName ?? 'Unknown client'}</p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {summary}
                        {qr.location && <span> · {qr.location}</span>}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <QuoteRequestStatusBadge status={qr.status} />
                      <span className="text-[11px] tabular-nums text-muted-foreground">{timeSince(qr.createdAt)}</span>
                    </div>
                  </Link>
                )
              })
            )}
          </div>
        </CommandPanel>
      </div>

      {/* Resource allocation · compliance · utilisation */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <CommandPanel title="Resource allocation" subtitle="Armoury + personnel" icon={Crosshair}>
          <div className="space-y-4">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Firearm allocation
                </span>
                <span className="text-xs tabular-nums text-muted-foreground">{firearm?.total ?? 0} in armoury</span>
              </div>
              <div className="space-y-2">
                <AllocationBar label="Deployed" value={firearm?.deployed ?? 0} total={firearm?.total ?? 1} barClassName="bg-rose-400" dotClassName="bg-rose-400" />
                <AllocationBar label="In service" value={firearm?.inService ?? 0} total={firearm?.total ?? 1} barClassName="bg-amber-400" dotClassName="bg-amber-400" />
                <AllocationBar label="Available" value={firearm?.available ?? 0} total={firearm?.total ?? 1} barClassName="bg-emerald-400" dotClassName="bg-emerald-400" />
              </div>
            </div>
            <div className="border-t pt-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Personnel by role
                </span>
                <span className="text-xs tabular-nums text-muted-foreground">{roleTotal} deployed</span>
              </div>
              <div className="space-y-2">
                {roleCounts.length === 0 ? (
                  <p className="py-2 text-xs text-muted-foreground">No active deployments this week.</p>
                ) : (
                  roleCounts.map((r) => (
                    <AllocationBar
                      key={r.role}
                      label={CONTRACTOR_ROLE_LABELS[r.role]}
                      value={r.count}
                      total={roleTotal}
                      barClassName={ROLE_COLOR[r.role]}
                      dotClassName={ROLE_COLOR[r.role]}
                    />
                  ))
                )}
              </div>
            </div>
          </div>
        </CommandPanel>

        <CommandPanel
          title="Compliance status"
          subtitle="Certifications & readiness"
          icon={ShieldCheck}
          action={
            <Button asChild variant="ghost" size="sm">
              <Link to="/analytics?tab=compliance">Details</Link>
            </Button>
          }
        >
          <div className="space-y-4">
            <div className="flex items-center gap-4 rounded-lg border bg-muted/30 p-3">
              <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
                <svg viewBox="0 0 36 36" className="h-16 w-16 -rotate-90">
                  <circle cx="18" cy="18" r="15.5" fill="none" stroke="hsl(var(--muted))" strokeWidth="3" />
                  <circle
                    cx="18"
                    cy="18"
                    r="15.5"
                    fill="none"
                    stroke="hsl(var(--primary))"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray={`${(complianceScore / 100) * 97.4} 97.4`}
                  />
                </svg>
                <span className="absolute text-sm font-semibold tabular-nums">{complianceScore}%</span>
              </div>
              <div className="min-w-0 text-sm">
                <p className="font-medium">Roster readiness</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {scorecard?.fullyCompliant ?? 0} compliant ·{' '}
                  <span className="text-amber-400">{scorecard?.expiringWithin30 ?? 0}</span> expiring soon
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-center">
              <StatusTile label="Compliant" value={scorecard?.fullyCompliant ?? 0} tone="emerald" />
              <StatusTile label="Expiring 30d" value={scorecard?.expiringWithin30 ?? 0} tone="amber" />
              <StatusTile label="Expiring 60d" value={scorecard?.expiringWithin60 ?? 0} tone="sky" />
              <StatusTile label="Expired" value={scorecard?.currentlyExpired ?? 0} tone="rose" />
            </div>
            {(dash?.attention ?? []).length > 0 && (
              <div className="space-y-1.5 border-t pt-3">
                {(dash?.attention ?? []).slice(0, 3).map((a) => (
                  <Link
                    key={a.key}
                    to={a.link}
                    className="flex items-center gap-2 rounded-md px-1.5 py-1 text-xs transition-colors hover:bg-accent/40"
                  >
                    <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', SEVERITY_DOT[a.severity] ?? 'bg-muted')} />
                    <span className="min-w-0 flex-1 truncate text-muted-foreground">{a.title}</span>
                    <span className="shrink-0 font-semibold tabular-nums">{a.count}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </CommandPanel>

        <CommandPanel
          title="Top utilisation"
          subtitle="Hours deployed this period"
          icon={Gauge}
          action={
            <Button asChild variant="ghost" size="sm">
              <Link to="/analytics?tab=people">People</Link>
            </Button>
          }
        >
          <div className="space-y-2.5">
            {topUtilization.length === 0 ? (
              <p className="py-2 text-xs text-muted-foreground">No utilisation data.</p>
            ) : (
              topUtilization.map((u) => {
                const over = u.utilizationPct > 100
                return (
                  <div key={u.id} className="flex items-center gap-3">
                    <span className="w-28 shrink-0 truncate text-xs font-medium">{u.name}</span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn('h-full rounded-full transition-all', over ? 'bg-rose-400' : 'bg-primary')}
                        style={{ width: `${Math.min(100, u.utilizationPct)}%` }}
                      />
                    </div>
                    <span
                      className={cn(
                        'w-10 shrink-0 text-right text-xs font-semibold tabular-nums',
                        over && 'text-rose-400'
                      )}
                    >
                      {u.utilizationPct}%
                    </span>
                  </div>
                )
              })
            )}
          </div>
        </CommandPanel>
      </div>

      {/* Deployment map (wide) · pipeline distribution */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <CommandPanel
          title="Deployment map"
          subtitle="Active deployments across South Africa"
          icon={Crosshair}
          className="xl:col-span-2"
          bodyClassName="p-0"
        >
          <div className="h-[380px] w-full overflow-hidden rounded-lg">
            <SADeploymentMapLive deployments={deployments} />
          </div>
        </CommandPanel>

        <CommandPanel title="Pipeline distribution" subtitle="Jobs by stage" icon={Layers}>
          <div className="space-y-2.5">
            {pipelineDist.length === 0 ? (
              <p className="py-2 text-xs text-muted-foreground">No pipeline data.</p>
            ) : (
              pipelineDist.map((p) => (
                <div key={p.stage} className="flex items-center gap-3">
                  <span className="w-24 shrink-0 truncate text-xs text-muted-foreground">{p.stage}</span>
                  <div className="h-6 flex-1 overflow-hidden rounded-md bg-muted">
                    <div
                      className="flex h-full items-center justify-end rounded-md bg-gradient-to-r from-primary/50 to-primary px-2 text-xs font-semibold text-primary-foreground transition-all"
                      style={{ width: `${Math.max((p.count / pipelineMax) * 100, p.count > 0 ? 14 : 0)}%` }}
                    >
                      {p.count > 0 ? p.count : ''}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </CommandPanel>
      </div>

      {/* Conflict banner */}
      {(weekSummary?.unexpectedOverlapCount ?? 0) > 0 && (
        <Link
          to="/security/calendar"
          className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-sm text-amber-300 transition-colors hover:bg-amber-500/15"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            {weekSummary?.unexpectedOverlapCount} scheduling{' '}
            {weekSummary?.unexpectedOverlapCount === 1 ? 'conflict' : 'conflicts'} detected this week — review on the
            calendar.
          </span>
          <span className="ml-auto text-xs underline">Investigate →</span>
        </Link>
      )}
    </PageContainer>
  )
}

function StatusTile({
  label,
  value,
  tone,
}: {
  label: string
  value: number
  tone: 'emerald' | 'amber' | 'sky' | 'rose'
}) {
  const toneClass = { emerald: 'text-emerald-400', amber: 'text-amber-400', sky: 'text-sky-400', rose: 'text-rose-400' }[
    tone
  ]
  return (
    <div className="rounded-lg border bg-muted/20 px-2 py-2">
      <p className={cn('text-xl font-semibold tabular-nums', toneClass)}>{value}</p>
      <p className="mt-0.5 text-[11px] text-muted-foreground">{label}</p>
    </div>
  )
}
