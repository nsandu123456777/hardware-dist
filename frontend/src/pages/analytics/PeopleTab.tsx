import { Link } from 'react-router-dom'
import { usePeopleAnalytics } from '@/hooks/api'
import { Funnel, TabSkeleton, EmptyHint } from './_shared'
import { Panel, Metric, Donut, Legend, HBars, MiniBars, RadialGauge, CHART_COLORS } from './AnalyticsKit'

const STATUS_LABEL: Record<string, string> = { on_duty: 'On duty', booked: 'Booked', available: 'Available' }
const STATUS_COLOR: Record<string, string> = { on_duty: '#10b981', booked: '#3b82f6', available: '#8b5cf6' }
const STATUS_ORDER = ['on_duty', 'booked', 'available'] as const

const UTIL_BUCKETS = [
  { label: '0–50%', test: (v: number) => v <= 50 },
  { label: '51–80%', test: (v: number) => v > 50 && v <= 80 },
  { label: '81–100%', test: (v: number) => v > 80 && v <= 100 },
  { label: '101–150%', test: (v: number) => v > 100 && v <= 150 },
  { label: '150%+', test: (v: number) => v > 150 },
]

export function PeopleTab({ from, to }: { from: string; to: string }) {
  const { data, isLoading } = usePeopleAnalytics(from, to)
  if (isLoading || !data) return <TabSkeleton />

  const { roster, psiraBreakdown, certBreakdown, firearmRoster, utilization, recruitmentFunnel, avgAppToPromotionDays } = data

  // --- Derived: firearms ---
  const inSafe = Math.max(0, firearmRoster.total - firearmRoster.deployed - firearmRoster.inService - firearmRoster.available)
  const firearmData = [
    { name: 'Deployed', value: firearmRoster.deployed },
    { name: 'In service', value: firearmRoster.inService },
    { name: 'Available', value: firearmRoster.available },
    { name: 'In safe', value: inSafe },
  ]
  const deployedPct = firearmRoster.total > 0 ? Math.round((firearmRoster.deployed / firearmRoster.total) * 100) : 0

  // --- Derived: PSIRA ---
  const psiraData = psiraBreakdown.map((p) => ({ name: `Grade ${p.grade}`, value: p.count }))

  // --- Derived: certifications (as % of active roster) ---
  const certBase = Math.max(1, roster.totalActive)
  const certs = [
    { label: 'Firearm competent', count: certBreakdown.firearmCompetent, color: '#10b981' },
    { label: 'First aid', count: certBreakdown.firstAid, color: '#06b6d4' },
    { label: 'Defensive driving', count: certBreakdown.defensiveDriving, color: '#8b5cf6' },
  ]

  // --- Derived: workforce status ---
  const statusCounts = STATUS_ORDER.map((s) => ({
    name: STATUS_LABEL[s],
    value: utilization.filter((u) => u.status === s).length,
    color: STATUS_COLOR[s],
  }))

  // --- Derived: utilisation distribution + extremes ---
  const utilBuckets = UTIL_BUCKETS.map((b) => ({ label: b.label, value: utilization.filter((u) => b.test(u.utilizationPct)).length }))
  const overUtilised = utilization.filter((u) => u.utilizationPct > 100).length
  const underUtilised = utilization.filter((u) => u.utilizationPct < 50).length
  const totalHours = utilization.reduce((s, u) => s + u.hours, 0)

  // --- Derived: top utilisation ranking ---
  const topUtil = [...utilization]
    .sort((a, b) => b.utilizationPct - a.utilizationPct)
    .slice(0, 8)
    .map((u) => ({ label: u.name, value: u.utilizationPct, color: u.utilizationPct > 100 ? '#ef4444' : '#10b981' }))

  return (
    <div className="space-y-6">
      {/* 1. Headline metrics */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <Metric label="Active contractors" value={roster.totalActive} tone="emerald" sub="On the books" />
        <Metric
          label="Avg utilisation"
          value={`${roster.avgUtilization}%`}
          tone={roster.avgUtilization > 100 ? 'rose' : roster.avgUtilization >= 80 ? 'amber' : 'sky'}
          sub="Across roster"
          spark={utilBuckets.map((b) => b.value)}
        />
        <Metric label="Idle this period" value={roster.idle} tone={roster.idle > 0 ? 'amber' : 'default'} sub="No deployments" />
        <Metric label="Heavy load 200h+" value={roster.heavy} tone={roster.heavy > 0 ? 'rose' : 'default'} sub="At capacity" />
        <Metric
          label="Firearms deployed"
          value={firearmRoster.deployed}
          tone="violet"
          sub={`of ${firearmRoster.total} · ${deployedPct}%`}
        />
        <Metric
          label="Avg app → promotion"
          value={avgAppToPromotionDays !== null ? `${avgAppToPromotionDays}d` : '—'}
          tone="cyan"
          sub="Pipeline velocity"
        />
      </div>

      {/* 2. Distribution panels */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Panel title="PSIRA grade distribution" subtitle="Registered grading across the roster">
          {psiraData.length === 0 ? (
            <EmptyHint>No PSIRA data.</EmptyHint>
          ) : (
            <>
              <Donut data={psiraData} centerValue={psiraData.reduce((s, d) => s + d.value, 0)} centerLabel="graded" />
              <Legend items={psiraData} />
            </>
          )}
        </Panel>

        <Panel title="Firearm roster" subtitle="Allocation of the firearm pool">
          {firearmRoster.total === 0 ? (
            <EmptyHint>No firearms on record.</EmptyHint>
          ) : (
            <>
              <Donut data={firearmData} centerValue={firearmRoster.total} centerLabel="firearms" />
              <Legend items={firearmData} />
            </>
          )}
        </Panel>

        <Panel title="Certifications" subtitle="Share of active roster certified">
          {roster.totalActive === 0 ? (
            <EmptyHint>No active contractors.</EmptyHint>
          ) : (
            <div className="flex items-center justify-around gap-2 pt-2">
              {certs.map((c) => (
                <RadialGauge key={c.label} value={(c.count / certBase) * 100} label={c.label} color={c.color} size={104} />
              ))}
            </div>
          )}
        </Panel>
      </div>

      {/* 3 + 4. Workforce status & utilisation distribution */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Panel title="Workforce status" subtitle="Current deployment state">
          {utilization.length === 0 ? (
            <EmptyHint>No contractors.</EmptyHint>
          ) : (
            <>
              <Donut
                data={statusCounts}
                colors={statusCounts.map((s) => s.color)}
                centerValue={utilization.length}
                centerLabel="contractors"
              />
              <Legend items={statusCounts} colors={statusCounts.map((s) => s.color)} />
            </>
          )}
        </Panel>

        <Panel
          title="Utilisation distribution"
          subtitle="Contractors per utilisation band"
          className="lg:col-span-2"
          action={
            <div className="flex gap-2">
              <span className="rounded-md bg-rose-500/10 px-2 py-1 text-[11px] font-medium text-rose-400 tabular-nums">
                {overUtilised} over 100%
              </span>
              <span className="rounded-md bg-amber-500/10 px-2 py-1 text-[11px] font-medium text-amber-400 tabular-nums">
                {underUtilised} under 50%
              </span>
            </div>
          }
        >
          {utilization.length === 0 ? (
            <EmptyHint>No contractors.</EmptyHint>
          ) : (
            <>
              <MiniBars data={utilBuckets} color={CHART_COLORS[4]} />
              <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
                <Metric label="Over-utilised" value={overUtilised} tone="rose" sub=">100%" />
                <Metric label="Under-utilised" value={underUtilised} tone="amber" sub="<50%" />
                <Metric label="Tracked hours" value={totalHours} tone="sky" sub="This period" />
                <Metric label="On the bench" value={statusCounts[2]?.value ?? 0} tone="violet" sub="Available now" />
              </div>
            </>
          )}
        </Panel>
      </div>

      {/* 5. Top utilisation ranking */}
      <Panel title="Top utilisation" subtitle="Highest-loaded contractors — red exceeds 100%">
        {topUtil.length === 0 ? (
          <EmptyHint>No contractors.</EmptyHint>
        ) : (
          <HBars items={topUtil} valueFormat={(v) => `${v}%`} />
        )}
      </Panel>

      {/* 6. Full utilisation table */}
      <Panel title="Utilisation detail" subtitle={`${utilization.length} contractors`}>
        {utilization.length === 0 ? (
          <EmptyHint>No contractors.</EmptyHint>
        ) : (
          <div className="max-h-96 overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 z-10 bg-card text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3 font-medium">Contractor</th>
                  <th className="py-2 pr-3 text-right font-medium">Hours</th>
                  <th className="py-2 pr-3 text-right font-medium">Utilisation</th>
                  <th className="py-2 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {utilization.map((u) => (
                  <tr key={u.id} className="transition-colors hover:bg-muted/30">
                    <td className="py-2 pr-3">
                      <Link to={`/security/contractors/${u.id}`} className="hover:text-primary hover:underline">
                        {u.name}
                      </Link>
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">{u.hours}</td>
                    <td className="py-2 pr-3 text-right">
                      <span
                        className={
                          'inline-flex items-center gap-2 tabular-nums ' +
                          (u.utilizationPct > 100 ? 'text-rose-400' : u.utilizationPct < 50 ? 'text-amber-400' : 'text-foreground')
                        }
                      >
                        <span className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
                          <span
                            className="block h-full rounded-full"
                            style={{
                              width: `${Math.min(100, u.utilizationPct)}%`,
                              backgroundColor: u.utilizationPct > 100 ? '#ef4444' : '#10b981',
                            }}
                          />
                        </span>
                        {u.utilizationPct}%
                      </span>
                    </td>
                    <td className="py-2 text-right">
                      <span
                        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
                      >
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: STATUS_COLOR[u.status] ?? '#64748b' }} />
                        {STATUS_LABEL[u.status] ?? u.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {/* 7. Recruitment funnel */}
      <Panel
        title="Recruitment funnel"
        subtitle="Applicant flow through to promotion"
        action={
          avgAppToPromotionDays !== null ? (
            <span className="text-xs text-muted-foreground">
              Avg app → promotion: <span className="font-semibold text-foreground tabular-nums">{avgAppToPromotionDays}d</span>
            </span>
          ) : null
        }
      >
        {recruitmentFunnel.length === 0 ? <EmptyHint>No recruitment activity.</EmptyHint> : <Funnel stages={recruitmentFunnel} />}
      </Panel>
    </div>
  )
}
