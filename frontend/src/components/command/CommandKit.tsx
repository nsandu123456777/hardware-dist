/**
 * CommandKit — premium "command center" primitives.
 *
 * Small, dependency-free building blocks styled in the existing emerald/dark
 * design tokens (bg-card, border, --primary, tabular-nums). Used by the
 * Security Dashboard and the analytics surfaces to give every widget a
 * consistent, high-end feel.
 */
import * as React from 'react'
import { Link } from 'react-router-dom'
import { ArrowDownRight, ArrowUpRight, Minus, Radio } from 'lucide-react'
import { cn } from '@/utils/cn'

/* -------------------------------------------------------------------------- */
/* LiveClock — ticking date + time, for the command header / office screen.    */
/* -------------------------------------------------------------------------- */
export function LiveClock({ className }: { className?: string }) {
  const [now, setNow] = React.useState(() => new Date())
  React.useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  const date = now.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' })
  const time = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs text-muted-foreground', className)}>
      <Radio className="h-3.5 w-3.5 text-emerald-400" />
      <span className="tabular-nums">
        {date} · {time}
      </span>
    </span>
  )
}

/* -------------------------------------------------------------------------- */
/* CommandHeader — gradient title band used at the top of command surfaces.    */
/* -------------------------------------------------------------------------- */
export interface HeaderStat {
  label: string
  value: React.ReactNode
  tone?: 'default' | 'emerald' | 'amber' | 'rose' | 'sky' | 'violet'
}

export interface CommandHeaderProps {
  title: string
  subtitle?: string
  icon?: React.ComponentType<{ className?: string }>
  status?: { label: string; tone?: 'emerald' | 'amber' | 'rose' | 'sky' }
  showClock?: boolean
  /** Inline live metrics that make the header earn its space. */
  stats?: HeaderStat[]
  /** Right-aligned actions (buttons, etc.). */
  children?: React.ReactNode
  className?: string
}

const STAT_TONE: Record<NonNullable<HeaderStat['tone']>, string> = {
  default: 'text-foreground',
  emerald: 'text-emerald-400',
  amber: 'text-amber-400',
  rose: 'text-rose-400',
  sky: 'text-sky-400',
  violet: 'text-violet-400',
}

/**
 * Slim, data-bearing command strip. Title + status on the left, live metric
 * chips in the middle, clock/actions on the right — one compact row, no empty
 * gradient band.
 */
export function CommandHeader({
  title,
  subtitle,
  icon: Icon,
  status,
  showClock,
  stats,
  children,
  className,
}: CommandHeaderProps) {
  const statusTone = {
    emerald: 'bg-emerald-500/15 text-emerald-400',
    amber: 'bg-amber-500/15 text-amber-400',
    rose: 'bg-rose-500/15 text-rose-400',
    sky: 'bg-sky-500/15 text-sky-400',
  }[status?.tone ?? 'emerald']
  const dotTone = {
    emerald: 'bg-emerald-400',
    amber: 'bg-amber-400',
    rose: 'bg-rose-400',
    sky: 'bg-sky-400',
  }[status?.tone ?? 'emerald']
  return (
    <div
      className={cn(
        'relative flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border bg-card/80 px-4 py-2.5 backdrop-blur',
        className
      )}
    >
      <div className="flex items-center gap-2.5">
        {Icon && (
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 text-primary shadow-[0_0_12px_-2px_hsl(var(--primary)/0.5)]">
            <Icon className="h-4 w-4" />
          </span>
        )}
        <div className="leading-tight">
          <h1 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
            {title}
            {status && (
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider',
                  statusTone
                )}
              >
                <span className={cn('h-1.5 w-1.5 animate-pulse rounded-full', dotTone)} />
                {status.label}
              </span>
            )}
          </h1>
          {subtitle && <p className="text-[11px] text-muted-foreground">{subtitle}</p>}
        </div>
      </div>

      {stats && stats.length > 0 && (
        <div className="flex items-center gap-4 border-l pl-5">
          {stats.map((s, i) => (
            <div key={i} className="leading-none">
              <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{s.label}</p>
              <p className={cn('mt-1 text-sm font-semibold tabular-nums', STAT_TONE[s.tone ?? 'default'])}>{s.value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="ml-auto flex items-center gap-3">
        {showClock && <LiveClock className="hidden md:inline-flex" />}
        {children}
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Sparkline — tiny inline SVG trend. Pure SVG, no chart lib.                  */
/* -------------------------------------------------------------------------- */
export interface SparklineProps {
  data: number[]
  /** CSS color (defaults to currentColor so it inherits tone). */
  color?: string
  width?: number
  height?: number
  /** Draw a soft gradient area under the line. */
  filled?: boolean
  className?: string
  /** Show a glowing dot on the latest point. */
  showEndDot?: boolean
}

export function Sparkline({
  data,
  color = 'currentColor',
  width = 120,
  height = 36,
  filled = true,
  showEndDot = true,
  className,
}: SparklineProps) {
  const id = React.useId()
  const pts = data.length > 0 ? data : [0, 0]
  const min = Math.min(...pts)
  const max = Math.max(...pts)
  const range = max - min || 1
  const stepX = pts.length > 1 ? width / (pts.length - 1) : width
  // Leave 3px headroom top/bottom so the stroke + end dot never clip.
  const pad = 3
  const y = (v: number) => height - pad - ((v - min) / range) * (height - pad * 2)
  const coords = pts.map((v, i) => [i * stepX, y(v)] as const)
  const line = coords.map(([x, yy], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${yy.toFixed(1)}`).join(' ')
  const area = `${line} L${width},${height} L0,${height} Z`
  const [lastX, lastY] = coords[coords.length - 1]

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      preserveAspectRatio="none"
      className={className}
      style={{ color }}
      aria-hidden
    >
      <defs>
        <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.18" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      {filled && <path d={area} fill={`url(#spark-${id})`} stroke="none" />}
      <path
        d={line}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      {showEndDot && <circle cx={lastX} cy={lastY} r={2} fill="currentColor" vectorEffect="non-scaling-stroke" />}
    </svg>
  )
}

/* -------------------------------------------------------------------------- */
/* Delta — signed change pill (+12.4% etc.)                                    */
/* -------------------------------------------------------------------------- */
export interface DeltaProps {
  value: number | null | undefined
  /** Suffix after the number, e.g. "%". */
  suffix?: string
  /** When true, a negative delta is "good" (e.g. fewer conflicts). */
  invert?: boolean
  className?: string
}

export function Delta({ value, suffix = '%', invert = false, className }: DeltaProps) {
  if (value === null || value === undefined) {
    return <span className={cn('text-xs text-muted-foreground', className)}>—</span>
  }
  const positive = value > 0
  const flat = value === 0
  const good = flat ? false : invert ? !positive : positive
  const Icon = flat ? Minus : positive ? ArrowUpRight : ArrowDownRight
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 text-xs font-medium tabular-nums',
        flat && 'text-muted-foreground',
        !flat && good && 'text-emerald-500',
        !flat && !good && 'text-red-400',
        className
      )}
    >
      <Icon className="h-3 w-3" aria-hidden />
      {positive ? '+' : ''}
      {value}
      {suffix}
    </span>
  )
}

/* -------------------------------------------------------------------------- */
/* CommandPanel — titled surface with header + optional action.               */
/* -------------------------------------------------------------------------- */
export interface CommandPanelProps {
  title: string
  /** Small uppercase eyebrow context, e.g. "LIVE". */
  eyebrow?: string
  subtitle?: string
  icon?: React.ComponentType<{ className?: string }>
  action?: React.ReactNode
  /** Stretch to fill the grid cell and let the body scroll (for tall rails). */
  fill?: boolean
  className?: string
  bodyClassName?: string
  children: React.ReactNode
}

export function CommandPanel({
  title,
  eyebrow,
  subtitle,
  icon: Icon,
  action,
  fill,
  className,
  bodyClassName,
  children,
}: CommandPanelProps) {
  return (
    <section
      className={cn(
        'relative overflow-hidden rounded-xl border bg-card shadow-sm ring-1 ring-white/[0.02]',
        'before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-px',
        'before:bg-gradient-to-r before:from-transparent before:via-primary/40 before:to-transparent',
        fill && 'flex h-full flex-col',
        className
      )}
    >
      <header className="flex items-center gap-2 border-b px-4 py-3">
        {Icon && (
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/10 text-primary">
            <Icon className="h-4 w-4" />
          </span>
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm font-semibold tracking-tight">{title}</h3>
            {eyebrow && (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
                {eyebrow}
              </span>
            )}
          </div>
          {subtitle && <p className="mt-0.5 truncate text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        {action && <div className="ml-auto shrink-0">{action}</div>}
      </header>
      <div className={cn('p-4', fill && 'min-h-0 flex-1 overflow-y-auto', bodyClassName)}>{children}</div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/* StatCard — hero metric: big number + delta + inline sparkline.             */
/* -------------------------------------------------------------------------- */
export interface StatCardProps {
  label: string
  value: React.ReactNode
  delta?: number | null
  deltaSuffix?: string
  deltaInvert?: boolean
  deltaCaption?: string
  spark?: number[]
  /** Tone drives the accent color of the sparkline + icon chip. */
  tone?: 'primary' | 'sky' | 'violet' | 'amber' | 'rose' | 'emerald'
  icon?: React.ComponentType<{ className?: string }>
  href?: string
  className?: string
}

const TONE: Record<NonNullable<StatCardProps['tone']>, string> = {
  primary: 'text-primary',
  sky: 'text-sky-400',
  violet: 'text-violet-400',
  amber: 'text-amber-400',
  rose: 'text-rose-400',
  emerald: 'text-emerald-400',
}

export function StatCard({
  label,
  value,
  delta,
  deltaSuffix,
  deltaInvert,
  deltaCaption,
  spark,
  tone = 'primary',
  icon: Icon,
  href,
  className,
}: StatCardProps) {
  const body = (
    <div
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-xl border bg-card p-4 shadow-sm transition-all',
        href && 'hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md',
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
        {Icon && (
          <span className={cn('shrink-0 opacity-70', TONE[tone])}>
            <Icon className="h-4 w-4" />
          </span>
        )}
      </div>
      <p className="mt-1 text-3xl font-semibold leading-none tracking-tight tabular-nums">{value}</p>
      <div className="mt-2 flex items-center gap-1.5">
        {delta !== undefined && <Delta value={delta} suffix={deltaSuffix} invert={deltaInvert} />}
        {deltaCaption && <span className="text-[11px] text-muted-foreground">{deltaCaption}</span>}
      </div>
      {spark && spark.length > 1 && (
        <Sparkline data={spark} filled={false} showEndDot={false} className={cn('mt-auto pt-3 h-7 w-full', TONE[tone])} />
      )}
    </div>
  )
  return href ? (
    <Link to={href} className="block h-full">
      {body}
    </Link>
  ) : (
    body
  )
}

/* -------------------------------------------------------------------------- */
/* AllocationBar — labeled progress row for resource breakdowns.              */
/* -------------------------------------------------------------------------- */
export interface AllocationBarProps {
  label: string
  value: number
  total: number
  /** Tailwind bg-* class for the fill (defaults to primary). */
  barClassName?: string
  /** Optional small swatch dot color (Tailwind bg-*). */
  dotClassName?: string
  className?: string
}

export function AllocationBar({ label, value, total, barClassName, dotClassName, className }: AllocationBarProps) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {dotClassName && <span className={cn('h-2 w-2 shrink-0 rounded-full', dotClassName)} />}
        <span className="truncate text-xs text-foreground/80">{label}</span>
      </div>
      <div className="h-1.5 w-24 shrink-0 overflow-hidden rounded-full bg-muted">
        <div
          className={cn('h-full rounded-full transition-all duration-500', barClassName ?? 'bg-primary')}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="w-10 shrink-0 text-right text-xs font-medium tabular-nums">{value}</span>
      <span className="w-9 shrink-0 text-right text-[11px] tabular-nums text-muted-foreground">{pct}%</span>
    </div>
  )
}
