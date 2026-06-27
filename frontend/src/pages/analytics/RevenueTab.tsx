import { Link } from 'react-router-dom'
import { useRevenueAnalytics } from '@/hooks/api'
import { SectionCard, Funnel, TabSkeleton, EmptyHint, ZAR } from './_shared'
import { Panel, Metric, TrendArea, MiniBars, HBars } from './AnalyticsKit'

const dayLabel = (n: number | null) => (n === null ? '—' : `${n}d`)
const dayFmt = (n: number) => `${n}d`
const pctFmt = (n: number) => `${n}%`

export function RevenueTab({ from, to }: { from: string; to: string }) {
  const { data, isLoading } = useRevenueAnalytics(from, to)
  if (isLoading || !data) return <TabSkeleton />

  const { funnel, timeToStage, consultants, clients, revenueTrend } = data

  // ---- Derived headline metrics -------------------------------------------
  const trendValues = revenueTrend.map((p) => p.value)
  const totalInvoiced = trendValues.reduce((s, v) => s + v, 0)
  const pipelineValue = funnel.reduce((s, f) => s + f.value, 0)

  const firstCount = funnel.length > 0 ? funnel[0].count : 0
  const lastCount = funnel.length > 0 ? funnel[funnel.length - 1].count : 0
  const winRate = firstCount > 0 ? Math.round((lastCount / firstCount) * 100) : 0
  const totalQuoteCount = funnel.reduce((s, f) => s + f.count, 0)

  const quotesSent = consultants.reduce((s, c) => s + c.quotesSent, 0)
  const dealSizes = consultants.map((c) => c.avgDealSize).filter((v) => v > 0)
  const avgDealSize =
    dealSizes.length > 0
      ? Math.round(dealSizes.reduce((s, v) => s + v, 0) / dealSizes.length)
      : totalQuoteCount > 0
        ? Math.round(pipelineValue / totalQuoteCount)
        : 0

  const dormantCount = clients.dormant.length
  const openQuotes = consultants.reduce((s, c) => s + c.openQuotes, 0)
  const overdueFollowups = consultants.reduce((s, c) => s + c.overdueFollowups, 0)

  // ---- Cycle time ---------------------------------------------------------
  const cycleRaw = [
    { label: 'Enquiry → Sent', value: timeToStage.enquiryToSent },
    { label: 'Sent → Accepted', value: timeToStage.sentToAccepted },
    { label: 'Accepted → Invoice', value: timeToStage.acceptedToInvoice },
    { label: 'Invoice → Paid', value: timeToStage.invoiceToPaid },
  ]
  const cycleItems = cycleRaw.map((c) => ({ label: c.label, value: c.value ?? 0 }))
  const totalCycle = cycleRaw.reduce((s, c) => s + (c.value ?? 0), 0)

  // ---- Best month ---------------------------------------------------------
  const bestMonth = revenueTrend.reduce<{ label: string; value: number } | null>(
    (best, p) => (best === null || p.value > best.value ? p : best),
    null
  )

  return (
    <div className="space-y-6">
      {/* Headline metric tiles */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <Metric label="Total invoiced" value={ZAR(totalInvoiced)} tone="emerald" spark={trendValues} sub="Last 12 months" />
        <Metric label="Pipeline value" value={ZAR(pipelineValue)} tone="sky" sub={`${totalQuoteCount} quotes in funnel`} />
        <Metric label="Win rate" value={pctFmt(winRate)} tone="violet" sub="Enquiry → closed" />
        <Metric label="Avg deal size" value={ZAR(avgDealSize)} tone="cyan" sub="Per accepted quote" />
        <Metric label="Quotes sent" value={quotesSent} tone="default" sub={`${openQuotes} still open`} />
        <Metric label="Dormant clients" value={dormantCount} tone="amber" sub="60+ days inactive" />
      </div>

      {/* Invoiced revenue trend */}
      <Panel
        title="Invoiced revenue — last 12 months"
        subtitle={bestMonth ? `Best month: ${bestMonth.label} · ${ZAR(bestMonth.value)}` : undefined}
      >
        {revenueTrend.length === 0 ? (
          <EmptyHint>No invoiced revenue in range.</EmptyHint>
        ) : (
          <TrendArea data={revenueTrend} color="#10b981" valueFormat={ZAR} height={240} />
        )}
      </Panel>

      {/* Funnel + cycle time */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <SectionCard title="Revenue funnel">
          {funnel.length === 0 ? <EmptyHint>No funnel activity in range.</EmptyHint> : <Funnel stages={funnel} />}
        </SectionCard>

        <Panel title="Cycle time between stages" subtitle="Average days a quote spends moving forward" className="xl:col-span-2">
          <HBars items={cycleItems} valueFormat={dayFmt} color="#06b6d4" />
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Metric label="Total cycle" value={`${totalCycle}d`} tone="cyan" sub="Enquiry → paid" />
            <Metric label="Quote response" value={dayLabel(timeToStage.enquiryToSent)} tone="default" />
            <Metric label="Close speed" value={dayLabel(timeToStage.sentToAccepted)} tone="default" />
            <Metric label="Time to cash" value={dayLabel(timeToStage.invoiceToPaid)} tone="default" />
          </div>
        </Panel>
      </div>

      {/* Consultant performance */}
      <SectionCard title="Consultant performance">
        {consultants.length === 0 ? (
          <EmptyHint>No consultant activity in range.</EmptyHint>
        ) : (
          <div className="space-y-6">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Consultant</th>
                    <th className="py-2 pr-3 text-right font-medium">Quotes sent</th>
                    <th className="py-2 pr-3 text-right font-medium">Avg response</th>
                    <th className="py-2 pr-3 text-right font-medium">Conversion</th>
                    <th className="py-2 pr-3 text-right font-medium">Avg deal</th>
                    <th className="py-2 pr-3 text-right font-medium">Open</th>
                    <th className="py-2 text-right font-medium">Overdue</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {consultants.map((c) => (
                    <tr key={c.name}>
                      <td className="py-2 pr-3 font-medium">{c.name}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{c.quotesSent}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{dayLabel(c.avgResponseDays)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{c.conversionRate}%</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{ZAR(c.avgDealSize)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{c.openQuotes}</td>
                      <td className={`py-2 text-right tabular-nums ${c.overdueFollowups > 0 ? 'font-semibold text-amber-400' : ''}`}>
                        {c.overdueFollowups}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t text-xs text-muted-foreground">
                  <tr>
                    <td className="py-2 pr-3 font-medium uppercase tracking-wider">Team</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{quotesSent}</td>
                    <td className="py-2 pr-3 text-right">—</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{pctFmt(winRate)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{ZAR(avgDealSize)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{openQuotes}</td>
                    <td className={`py-2 text-right tabular-nums ${overdueFollowups > 0 ? 'font-semibold text-amber-400' : ''}`}>
                      {overdueFollowups}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div>
                <p className="mb-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Quotes sent per consultant</p>
                <MiniBars data={consultants.map((c) => ({ label: c.name, value: c.quotesSent }))} color="#3b82f6" height={200} />
              </div>
              <div>
                <p className="mb-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Conversion rate</p>
                <HBars items={consultants.map((c) => ({ label: c.name, value: c.conversionRate }))} valueFormat={pctFmt} color="#8b5cf6" />
              </div>
            </div>
          </div>
        )}
      </SectionCard>

      {/* Client breakdowns */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <SectionCard title="Top clients by revenue">
          {clients.topByRevenue.length === 0 ? (
            <EmptyHint>No client revenue in range.</EmptyHint>
          ) : (
            <HBars
              items={clients.topByRevenue.map((c) => ({ label: c.name, value: c.totalRevenue }))}
              valueFormat={ZAR}
              color="#10b981"
            />
          )}
        </SectionCard>

        <SectionCard title="Top clients by quote volume">
          {clients.topByVolume.length === 0 ? (
            <EmptyHint>No quote volume in range.</EmptyHint>
          ) : (
            <HBars items={clients.topByVolume.map((c) => ({ label: c.name, value: c.quoteCount }))} color="#06b6d4" />
          )}
        </SectionCard>

        <SectionCard title="Dormant clients (60+ days)">
          {clients.dormant.length === 0 ? (
            <EmptyHint>No dormant clients.</EmptyHint>
          ) : (
            <ul className="space-y-1.5">
              {clients.dormant.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-2 text-sm">
                  <Link to={`/contacts/${c.id}`} className="truncate hover:text-primary hover:underline">
                    {c.name}
                  </Link>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    {c.lastActivityAt ? new Date(c.lastActivityAt).toLocaleDateString('en-ZA') : 'inactive'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
    </div>
  )
}
