/**
 * AnalyticsKit — polished, dark-themed chart primitives for the analytics tabs.
 * Built on recharts with gradient fills, glow, and a consistent multi-hue data
 * palette (emerald primary + blue/violet/amber/cyan series).
 */
import * as React from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
} from 'recharts'
import { Sparkline } from '@/components/command/CommandKit'
import { cn } from '@/utils/cn'

export const CHART_COLORS = ['#10b981', '#3b82f6', '#8b5cf6', '#f59e0b', '#06b6d4', '#ef4444', '#ec4899']

const tooltipStyle = {
  backgroundColor: 'hsl(var(--popover))',
  border: '1px solid hsl(var(--border))',
  borderRadius: 8,
  fontSize: 12,
  boxShadow: '0 8px 24px -8px rgba(0,0,0,0.5)',
}
const tooltipItem = { color: 'hsl(var(--foreground))' }
const tooltipLabel = { color: 'hsl(var(--muted-foreground))', fontSize: 11 }

/* -------------------------------------------------------------------------- */
/* Panel — premium titled surface for analytics widgets.                       */
/* -------------------------------------------------------------------------- */
export function Panel({
  title,
  subtitle,
  action,
  className,
  children,
}: {
  title: string
  subtitle?: string
  action?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  return (
    <section
      className={cn(
        'relative overflow-hidden rounded-xl border bg-card p-4 shadow-sm ring-1 ring-white/[0.02]',
        'before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-px',
        'before:bg-gradient-to-r before:from-transparent before:via-primary/40 before:to-transparent',
        className
      )}
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold tracking-tight">{title}</h3>
          {subtitle && <p className="mt-0.5 text-[11px] text-muted-foreground">{subtitle}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children}
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/* Metric — derived KPI tile with optional sparkline + delta.                  */
/* -------------------------------------------------------------------------- */
const METRIC_TONE = {
  default: 'text-foreground',
  emerald: 'text-emerald-400',
  sky: 'text-sky-400',
  violet: 'text-violet-400',
  amber: 'text-amber-400',
  rose: 'text-rose-400',
  cyan: 'text-cyan-400',
} as const

export function Metric({
  label,
  value,
  sub,
  tone = 'default',
  spark,
}: {
  label: string
  value: React.ReactNode
  sub?: string
  tone?: keyof typeof METRIC_TONE
  spark?: number[]
}) {
  return (
    <div
      className="relative overflow-hidden rounded-xl border bg-card p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md
        before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-px
        before:bg-gradient-to-r before:from-transparent before:via-primary/30 before:to-transparent"
    >
      <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
      <div className="mt-1 flex items-end justify-between gap-2">
        <p className={cn('text-2xl font-semibold leading-none tabular-nums', METRIC_TONE[tone])}>{value}</p>
        {spark && spark.length > 1 && <Sparkline data={spark} className={cn('h-7 w-20', METRIC_TONE[tone])} />}
      </div>
      {sub && <p className="mt-1 text-[11px] text-muted-foreground">{sub}</p>}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* TrendArea — gradient area chart for time series.                            */
/* -------------------------------------------------------------------------- */
export function TrendArea({
  data,
  color = '#10b981',
  height = 220,
  valueFormat,
}: {
  data: { label: string; value: number }[]
  color?: string
  height?: number
  valueFormat?: (n: number) => string
}) {
  const id = React.useId()
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 6, right: 6, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={`area-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.35} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis dataKey="label" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} minTickGap={20} />
          <RTooltip
            contentStyle={tooltipStyle}
            itemStyle={tooltipItem}
            labelStyle={tooltipLabel}
            formatter={(v) => [valueFormat ? valueFormat(Number(v ?? 0)) : Number(v ?? 0), '']}
          />
          <Area
            dataKey="value"
            stroke={color}
            strokeWidth={2}
            fill={`url(#area-${id})`}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 0 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* MiniBars — vertical bar chart (counts / categorical).                       */
/* -------------------------------------------------------------------------- */
export function MiniBars({
  data,
  color = '#3b82f6',
  height = 200,
  valueFormat,
}: {
  data: { label: string; value: number }[]
  color?: string
  height?: number
  valueFormat?: (n: number) => string
}) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 6, right: 6, bottom: 0, left: 0 }}>
          <XAxis dataKey="label" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} interval={0} angle={-12} textAnchor="end" height={42} />
          <RTooltip
            cursor={{ fill: 'hsl(var(--muted)/0.3)' }}
            contentStyle={tooltipStyle}
            itemStyle={tooltipItem}
            labelStyle={tooltipLabel}
            formatter={(v) => [valueFormat ? valueFormat(Number(v ?? 0)) : Number(v ?? 0), '']}
          />
          <Bar dataKey="value" fill={color} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Donut — proportions with a value in the center.                             */
/* -------------------------------------------------------------------------- */
export function Donut({
  data,
  height = 220,
  centerValue,
  centerLabel,
  colors = CHART_COLORS,
}: {
  data: { name: string; value: number }[]
  height?: number
  centerValue?: React.ReactNode
  centerLabel?: string
  colors?: string[]
}) {
  const total = data.reduce((s, d) => s + d.value, 0)
  return (
    <div className="relative" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="88%" paddingAngle={2} stroke="none">
            {data.map((_, i) => (
              <Cell key={i} fill={colors[i % colors.length]} />
            ))}
          </Pie>
          <RTooltip contentStyle={tooltipStyle} itemStyle={tooltipItem} labelStyle={tooltipLabel} />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-semibold tabular-nums">{centerValue ?? total}</span>
        {centerLabel && <span className="text-[11px] text-muted-foreground">{centerLabel}</span>}
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Legend — colored key for donut/bar series.                                  */
/* -------------------------------------------------------------------------- */
export function Legend({ items, colors = CHART_COLORS }: { items: { name: string; value: number }[]; colors?: string[] }) {
  return (
    <div className="mt-3 grid grid-cols-2 gap-1.5">
      {items.map((it, i) => (
        <div key={it.name} className="flex items-center gap-1.5 text-xs">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: colors[i % colors.length] }} />
          <span className="min-w-0 flex-1 truncate text-muted-foreground">{it.name}</span>
          <span className="shrink-0 font-medium tabular-nums">{it.value}</span>
        </div>
      ))}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* HBars — horizontal labeled bars with values (great for rankings).           */
/* -------------------------------------------------------------------------- */
export function HBars({
  items,
  valueFormat,
  color = '#10b981',
}: {
  items: { label: string; value: number; color?: string }[]
  valueFormat?: (n: number) => string
  color?: string
}) {
  const max = Math.max(1, ...items.map((i) => i.value))
  return (
    <div className="space-y-2">
      {items.map((it) => (
        <div key={it.label} className="flex items-center gap-3">
          <span className="w-28 shrink-0 truncate text-xs text-muted-foreground">{it.label}</span>
          <div className="h-5 flex-1 overflow-hidden rounded-md bg-muted">
            <div
              className="flex h-full items-center justify-end rounded-md px-2 text-[11px] font-semibold text-white transition-all"
              style={{
                width: `${Math.max((it.value / max) * 100, it.value > 0 ? 12 : 0)}%`,
                background: `linear-gradient(90deg, ${it.color ?? color}88, ${it.color ?? color})`,
              }}
            >
              {it.value > 0 ? (valueFormat ? valueFormat(it.value) : it.value) : ''}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* RadialGauge — single percentage ring with glow.                            */
/* -------------------------------------------------------------------------- */
export function RadialGauge({
  value,
  label,
  color = 'hsl(var(--primary))',
  size = 96,
}: {
  value: number
  label?: string
  color?: string
  size?: number
}) {
  const r = 15.5
  const circ = 2 * Math.PI * r
  const pct = Math.max(0, Math.min(100, value))
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg viewBox="0 0 36 36" className="-rotate-90" style={{ width: size, height: size }}>
          <circle cx="18" cy="18" r={r} fill="none" stroke="hsl(var(--muted))" strokeWidth="3" />
          <circle
            cx="18"
            cy="18"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={`${(pct / 100) * circ} ${circ}`}
          />
        </svg>
        <span className="absolute text-base font-semibold tabular-nums">{Math.round(pct)}%</span>
      </div>
      {label && <span className="text-center text-[11px] text-muted-foreground">{label}</span>}
    </div>
  )
}
