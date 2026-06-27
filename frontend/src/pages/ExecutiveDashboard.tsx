import { useNavigate } from 'react-router-dom'
import { Area, AreaChart, ResponsiveContainer, Tooltip as RTooltip } from 'recharts'
import {
  TrendingUp,
  TrendingDown,
  Briefcase,
  Users,
  ShieldCheck,
  AlertTriangle,
  AlertCircle,
  Info,
  ArrowRight,
  ChevronRight,
} from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useDashboardAnalytics } from '@/hooks/api'
import type { AttentionCardData, ComplianceItem, TrendPoint } from '@/types/analytics'
import { COMPLIANCE_STYLE, formatExpiry, daysLabel } from '@/lib/compliance'

const ZAR = (n: number) =>
  new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR', maximumFractionDigits: 0 }).format(n)

export default function ExecutiveDashboard() {
  useDocumentTitle('Executive Dashboard')
  const navigate = useNavigate()
  const { data, isLoading } = useDashboardAnalytics()

  return (
    <PageContainer className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Executive Dashboard</h1>
        <p className="text-sm text-muted-foreground">The business at a glance</p>
      </div>

      {/* Section A — Headline KPIs */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {isLoading || !data ? (
          Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-32 animate-pulse rounded-xl border bg-muted/40" />)
        ) : (
          <>
            <KPITile
              label="Revenue invoiced (MTD)"
              value={ZAR(data.kpis.revenueThisMonth)}
              delta={data.kpis.revenueDeltaPct}
              accent="emerald"
              onClick={() => navigate('/analytics?tab=revenue')}
            />
            <KPITile
              label="Active jobs running"
              value={String(data.kpis.activeJobs)}
              icon={<Briefcase className="h-5 w-5" />}
              accent="blue"
              onClick={() => navigate('/analytics?tab=operations')}
            />
            <KPITile
              label="Active manpower"
              value={String(data.kpis.activeManpower)}
              icon={<Users className="h-5 w-5" />}
              accent="violet"
              onClick={() => navigate('/analytics?tab=people')}
            />
            <KPITile
              label="Compliance score"
              value={`${data.kpis.complianceScore}`}
              suffix="/100"
              icon={<ShieldCheck className="h-5 w-5" />}
              accent={data.kpis.complianceScore >= 85 ? 'emerald' : data.kpis.complianceScore >= 70 ? 'amber' : 'red'}
              onClick={() => navigate('/analytics?tab=compliance')}
            />
          </>
        )}
      </section>

      {/* Section B — Trend sparklines */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {isLoading || !data ? (
          Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-28 animate-pulse rounded-xl border bg-muted/40" />)
        ) : (
          <>
            <SparklineTile label="Revenue (12w)" data={data.sparklines.revenue} color="#10b981" format={ZAR} />
            <SparklineTile label="Jobs completed (12w)" data={data.sparklines.jobsCompleted} color="#3b82f6" />
            <SparklineTile label="Avg hours/contractor (12w)" data={data.sparklines.utilization} color="#8b5cf6" suffix="h" />
            <SparklineTile label="Compliance score (12w)" data={data.sparklines.compliance} color="#f59e0b" />
          </>
        )}
      </section>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_1.1fr]">
        {/* Section C — Needs attention */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Needs attention</h2>
          {isLoading || !data ? (
            Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-16 animate-pulse rounded-lg border bg-muted/40" />)
          ) : data.attention.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              All clear — nothing needs attention.
            </div>
          ) : (
            data.attention.map((a) => <AttentionCard key={a.key} card={a} onClick={() => navigate(a.link)} />)
          )}
        </section>

        {/* Section D — Compliance watch */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Top compliance watch</h2>
            <button
              onClick={() => navigate('/analytics?tab=compliance')}
              className="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              View full <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          {isLoading || !data ? (
            <div className="h-72 animate-pulse rounded-lg border bg-muted/40" />
          ) : data.complianceWatch.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No documents expiring in the next 90 days.
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left text-[11px] uppercase text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">Type</th>
                    <th className="px-3 py-2 font-medium">Holder</th>
                    <th className="px-3 py-2 font-medium">Expiry</th>
                    <th className="px-3 py-2 text-right font-medium">Days</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.complianceWatch.map((w, i) => (
                    <ComplianceWatchRow key={i} item={w} onClick={() => navigate(w.link)} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </PageContainer>
  )
}

const ACCENT: Record<string, string> = {
  emerald: 'text-emerald-600 dark:text-emerald-400',
  blue: 'text-blue-600 dark:text-blue-400',
  violet: 'text-violet-600 dark:text-violet-400',
  amber: 'text-amber-600 dark:text-amber-400',
  red: 'text-red-600 dark:text-red-400',
}

function KPITile({
  label,
  value,
  suffix,
  delta,
  icon,
  accent,
  onClick,
}: {
  label: string
  value: string
  suffix?: string
  delta?: number | null
  icon?: React.ReactNode
  accent: string
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className="group flex flex-col items-start gap-2 rounded-xl border bg-card p-5 text-left shadow-sm transition-all hover:border-primary/40 hover:shadow-md"
    >
      <div className="flex w-full items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
        <span className={ACCENT[accent]}>{icon}</span>
      </div>
      <div className="flex items-baseline gap-1">
        <span className="text-3xl font-bold tabular-nums">{value}</span>
        {suffix && <span className="text-lg font-medium text-muted-foreground">{suffix}</span>}
      </div>
      {delta !== undefined && delta !== null && (
        <div
          className={`flex items-center gap-1 text-xs font-medium ${delta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}
        >
          {delta >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
          {Math.abs(delta)}% vs last month
        </div>
      )}
      <span className="mt-auto flex items-center gap-0.5 text-[11px] text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
        View details <ChevronRight className="h-3 w-3" />
      </span>
    </button>
  )
}

function SparklineTile({
  label,
  data,
  color,
  format,
  suffix,
}: {
  label: string
  data: TrendPoint[]
  color: string
  format?: (n: number) => string
  suffix?: string
}) {
  const latest = data.length ? data[data.length - 1].value : 0
  const id = label.replace(/\W/g, '')
  return (
    <div className="rounded-xl border bg-card p-4 shadow-sm">
      <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="text-xl font-bold tabular-nums">{format ? format(latest) : `${latest}${suffix ?? ''}`}</div>
      <div className="mt-2 h-12">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id={`grad-${id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.35} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <RTooltip
              contentStyle={{ fontSize: 11, padding: '2px 6px', borderRadius: 6 }}
              labelFormatter={(l) => `Week ${l}`}
              formatter={(v) => {
                const n = Number(v ?? 0)
                return [format ? format(n) : `${n}${suffix ?? ''}`, '']
              }}
            />
            <Area type="monotone" dataKey="value" stroke={color} strokeWidth={2} fill={`url(#grad-${id})`} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

const SEVERITY_ICON = {
  high: <AlertTriangle className="h-5 w-5 text-red-500" />,
  medium: <AlertCircle className="h-5 w-5 text-amber-500" />,
  low: <Info className="h-5 w-5 text-muted-foreground" />,
}

function AttentionCard({ card, onClick }: { card: AttentionCardData; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="group flex w-full items-center gap-3 rounded-lg border bg-card px-4 py-3 text-left transition-colors hover:border-primary/40 hover:bg-accent/30"
    >
      <span className="flex-shrink-0">{SEVERITY_ICON[card.severity]}</span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{card.title}</p>
        {card.examples.length > 0 && <p className="truncate text-xs text-muted-foreground">{card.examples.join(' · ')}</p>}
      </div>
      <span className="text-2xl font-bold tabular-nums">{card.count}</span>
      <ChevronRight className="h-4 w-4 flex-shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
    </button>
  )
}

function ComplianceWatchRow({ item, onClick }: { item: ComplianceItem; onClick: () => void }) {
  const style = COMPLIANCE_STYLE[item.status]
  return (
    <tr onClick={onClick} className="cursor-pointer transition-colors hover:bg-muted/40">
      <td className="px-3 py-2">
        <span className="inline-flex items-center gap-1.5">
          <span className={`h-2 w-2 rounded-full ${style.dot}`} />
          {item.documentType}
        </span>
      </td>
      <td className="px-3 py-2">
        <div className="truncate font-medium">{item.holder}</div>
        {item.deployment && <div className="truncate text-[11px] text-muted-foreground">{item.deployment}</div>}
      </td>
      <td className="px-3 py-2 text-muted-foreground">{formatExpiry(item.expiryAt)}</td>
      <td className={`px-3 py-2 text-right font-medium ${style.text}`}>{daysLabel(item.daysRemaining)}</td>
    </tr>
  )
}
