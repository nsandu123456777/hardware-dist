import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useComplianceAnalytics } from '@/hooks/api'
import type { ComplianceItem } from '@/types/analytics'
import { COMPLIANCE_STYLE, formatExpiry, daysLabel } from '@/lib/compliance'
import { SectionCard, TabSkeleton, EmptyHint } from './_shared'
import { Panel, Metric, MiniBars, Donut, Legend, HBars, RadialGauge } from './AnalyticsKit'

type Bucket = 'all' | 'expired' | 'lt30' | '30to60' | '60to90' | 'gt90'
const BUCKETS: { key: Bucket; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'expired', label: 'Expired' },
  { key: 'lt30', label: '<30d' },
  { key: '30to60', label: '30–60d' },
  { key: '60to90', label: '60–90d' },
  { key: 'gt90', label: '>90d' },
]

function inBucket(item: ComplianceItem, b: Bucket): boolean {
  const d = item.daysRemaining
  if (b === 'all') return true
  if (d === null) return false
  if (b === 'expired') return d < 0
  if (b === 'lt30') return d >= 0 && d < 30
  if (b === '30to60') return d >= 30 && d < 60
  if (b === '60to90') return d >= 60 && d < 90
  return d >= 90
}

// Status palette for the donut + legend (aligned to ok/watch/action/expired).
const STATUS_ORDER: ComplianceItem['status'][] = ['ok', 'watch', 'action', 'expired']
const STATUS_LABEL: Record<ComplianceItem['status'], string> = {
  ok: 'OK',
  watch: 'Watch',
  action: 'Action',
  expired: 'Expired',
  none: 'No record',
}
const STATUS_COLORS = ['#10b981', '#f59e0b', '#f97316', '#ef4444']

export function ComplianceTab({ from, to }: { from: string; to: string }) {
  const { data, isLoading } = useComplianceAnalytics(from, to)
  const [bucket, setBucket] = useState<Bucket>('all')
  if (isLoading || !data) return <TabSkeleton />

  // Flat view across every tracked document.
  const allItems = Object.values(data.byType).flat()

  // Headline counts derived from daysRemaining.
  const expiredCount = allItems.filter((i) => i.daysRemaining !== null && i.daysRemaining < 0).length
  const within30 = allItems.filter((i) => i.daysRemaining !== null && i.daysRemaining >= 0 && i.daysRemaining < 30).length
  const within60 = allItems.filter((i) => i.daysRemaining !== null && i.daysRemaining >= 0 && i.daysRemaining < 60).length

  // Expiry distribution buckets for the MiniBars chart.
  const distribution = [
    { label: 'Expired', value: allItems.filter((i) => i.daysRemaining !== null && i.daysRemaining < 0).length },
    { label: '<30d', value: allItems.filter((i) => i.daysRemaining !== null && i.daysRemaining >= 0 && i.daysRemaining < 30).length },
    { label: '30–60d', value: allItems.filter((i) => i.daysRemaining !== null && i.daysRemaining >= 30 && i.daysRemaining < 60).length },
    { label: '60–90d', value: allItems.filter((i) => i.daysRemaining !== null && i.daysRemaining >= 60 && i.daysRemaining < 90).length },
    { label: '>90d', value: allItems.filter((i) => i.daysRemaining !== null && i.daysRemaining >= 90).length },
  ]

  // Document-type ranking (count of tracked items per type).
  const byTypeBars = Object.entries(data.byType).map(([type, items]) => ({ label: type, value: items.length }))

  // Status distribution across all tracked documents.
  const statusData = STATUS_ORDER.map((s) => ({
    name: STATUS_LABEL[s],
    value: allItems.filter((i) => i.status === s).length,
  })).filter((d) => d.value > 0)

  const overrideCount =
    data.overrideAudit.contractorDoubleBookings.length + data.overrideAudit.firearmDoubleAllocations.length

  return (
    <div className="space-y-6">
      {/* 1. Scorecard gauges --------------------------------------------------- */}
      <Panel title="Compliance scorecard" subtitle="Share of tracked documents by expiry horizon">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <RadialGauge value={data.scorecard.fullyCompliant} label="Fully compliant" color="hsl(var(--primary))" />
          <RadialGauge value={data.scorecard.expiringWithin30} label="Expiring 30d" color="#f59e0b" />
          <RadialGauge value={data.scorecard.expiringWithin60} label="Expiring 60d" color="#3b82f6" />
          <RadialGauge value={data.scorecard.currentlyExpired} label="Currently expired" color="#ef4444" />
        </div>
      </Panel>

      {/* 2. Derived KPI tiles -------------------------------------------------- */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Metric label="Total tracked" value={allItems.length} sub="Documents monitored" />
        <Metric label="Expired" value={expiredCount} tone="rose" sub="Past expiry date" />
        <Metric label="Expiring <30d" value={within30} tone="amber" sub="Action required" />
        <Metric label="Expiring <60d" value={within60} tone="sky" sub="On the radar" />
        <Metric label="Lineage coverage" value={`${data.lineage.coveragePct}%`} tone="emerald" sub="Traceable recruitment" />
      </div>

      {/* 3. Distribution charts ----------------------------------------------- */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Expiry distribution" subtitle="Tracked documents by days remaining">
          <MiniBars data={distribution} color="#f59e0b" />
        </Panel>

        <Panel title="By document type" subtitle="Tracked count per document type">
          {byTypeBars.length === 0 ? (
            <EmptyHint>No documents tracked in this range.</EmptyHint>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <HBars items={byTypeBars} />
              <div>
                {statusData.length === 0 ? (
                  <EmptyHint>No status data.</EmptyHint>
                ) : (
                  <>
                    <Donut data={statusData} colors={STATUS_COLORS} centerValue={allItems.length} centerLabel="documents" />
                    <Legend items={statusData} colors={STATUS_COLORS} />
                  </>
                )}
              </div>
            </div>
          )}
        </Panel>
      </div>

      {/* 4. Expiry tracker with bucket filter --------------------------------- */}
      <SectionCard
        title="Expiry tracker"
        action={
          <div className="flex flex-wrap gap-1">
            {BUCKETS.map((b) => (
              <button
                key={b.key}
                onClick={() => setBucket(b.key)}
                className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                  bucket === b.key
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border text-muted-foreground hover:bg-muted'
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>
        }
      >
        <div className="space-y-5">
          {Object.entries(data.byType).map(([type, items]) => {
            const filtered = items.filter((i) => inBucket(i, bucket))
            if (filtered.length === 0) return null
            return (
              <div key={type}>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {type} <span className="text-muted-foreground/60">({filtered.length})</span>
                </h4>
                <div className="overflow-hidden rounded-lg border">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50 text-left text-[11px] uppercase text-muted-foreground">
                      <tr>
                        <th className="px-3 py-1.5 font-medium">Holder</th>
                        <th className="px-3 py-1.5 font-medium">Deployment</th>
                        <th className="px-3 py-1.5 font-medium">Expiry</th>
                        <th className="px-3 py-1.5 text-right font-medium">Days</th>
                        <th className="px-3 py-1.5 text-right font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {filtered.map((it, i) => {
                        const s = COMPLIANCE_STYLE[it.status]
                        return (
                          <tr key={i}>
                            <td className="px-3 py-1.5">
                              <Link to={it.link} className="hover:text-primary hover:underline">
                                {it.holder}
                              </Link>
                            </td>
                            <td className="px-3 py-1.5 text-muted-foreground">{it.deployment ?? '—'}</td>
                            <td className="px-3 py-1.5 text-muted-foreground">{formatExpiry(it.expiryAt)}</td>
                            <td className="px-3 py-1.5 text-right tabular-nums">{daysLabel(it.daysRemaining)}</td>
                            <td className="px-3 py-1.5 text-right">
                              <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${s.bg} ${s.text}`}>
                                {s.label}
                              </span>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )
          })}
        </div>
      </SectionCard>

      {/* 5. Override audit + recruitment lineage ------------------------------ */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Override audit (last 30 days)" subtitle={`${overrideCount} flagged ${overrideCount === 1 ? 'event' : 'events'}`}>
          {overrideCount === 0 ? (
            <EmptyHint>No overrides in the last 30 days.</EmptyHint>
          ) : (
            <div className="space-y-3 text-sm">
              {data.overrideAudit.contractorDoubleBookings.map((o) => (
                <div
                  key={o.id}
                  className="rounded-md border border-amber-200 bg-amber-50 p-2 dark:border-amber-900 dark:bg-amber-950/30"
                >
                  <div className="font-medium">{o.holder} · double-booked</div>
                  <div className="text-xs text-muted-foreground">
                    {o.job} — {o.reason ?? 'no reason'}
                  </div>
                </div>
              ))}
              {data.overrideAudit.firearmDoubleAllocations.map((o) => (
                <div
                  key={o.id}
                  className="rounded-md border border-amber-200 bg-amber-50 p-2 dark:border-amber-900 dark:bg-amber-950/30"
                >
                  <div className="font-medium">{o.holder} · double-allocated</div>
                  <div className="text-xs text-muted-foreground">
                    {o.job} — {o.reason ?? 'no reason'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel title="Recruitment lineage" subtitle="Traceability of contractor recruitment records">
          <div className="mb-3">
            <Metric label="Coverage" value={`${data.lineage.coveragePct}%`} tone="emerald" sub="Manpower with traceable recruitment record" />
          </div>
          {data.lineage.withoutLineage.length === 0 ? (
            <EmptyHint>Every contractor has a recruitment record.</EmptyHint>
          ) : (
            <>
              <div className="mb-1 text-xs font-medium uppercase text-muted-foreground">
                Without lineage (manually added)
              </div>
              <ul className="space-y-1 text-sm">
                {data.lineage.withoutLineage.map((c) => (
                  <li key={c.id}>
                    <Link to={`/security/contractors/${c.id}`} className="hover:text-primary hover:underline">
                      {c.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>
      </div>
    </div>
  )
}
