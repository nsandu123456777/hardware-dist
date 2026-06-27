import type { ReactNode } from 'react'

export const ZAR = (n: number) =>
  new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR', maximumFractionDigits: 0 }).format(n)

export function SectionCard({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section
      className="relative overflow-hidden rounded-xl border bg-card p-5 shadow-sm
        before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-px
        before:bg-gradient-to-r before:from-transparent before:via-primary/40 before:to-transparent"
    >
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-semibold tracking-tight">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  )
}

export function StatTile({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: string }) {
  return (
    <div
      className="group relative overflow-hidden rounded-xl border bg-card p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md
        before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-px
        before:bg-gradient-to-r before:from-transparent before:via-primary/30 before:to-transparent"
    >
      <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={`mt-1 text-2xl font-semibold leading-none tabular-nums ${accent ?? ''}`}>{value}</div>
      {sub && <div className="mt-1 text-xs text-muted-foreground">{sub}</div>}
    </div>
  )
}

export function KpiRow({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{children}</div>
}

export function EmptyHint({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">{children}</div>
}

export function TabSkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-20 animate-pulse rounded-lg border bg-muted/40" />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-xl border bg-muted/40" />
      <div className="h-48 animate-pulse rounded-xl border bg-muted/40" />
    </div>
  )
}

// Simple horizontal funnel: each stage a bar proportional to the max count.
export function Funnel({ stages }: { stages: { stage: string; count: number; value?: number }[] }) {
  const max = Math.max(1, ...stages.map((s) => s.count))
  return (
    <div className="space-y-2">
      {stages.map((s, i) => {
        const pct = Math.round((s.count / max) * 100)
        const conv = i > 0 && stages[i - 1].count > 0 ? Math.round((s.count / stages[i - 1].count) * 100) : null
        return (
          <div key={s.stage} className="flex items-center gap-3">
            <div className="w-40 shrink-0 text-xs text-muted-foreground">{s.stage}</div>
            <div className="relative h-8 flex-1 overflow-hidden rounded-md bg-muted">
              <div
                className="flex h-full items-center justify-end rounded-md bg-gradient-to-r from-primary/70 to-primary px-2 text-xs font-semibold text-primary-foreground"
                style={{ width: `${Math.max(pct, 8)}%` }}
              >
                {s.count}
              </div>
            </div>
            {s.value !== undefined && <div className="w-24 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{ZAR(s.value)}</div>}
            <div className="w-12 shrink-0 text-right text-xs font-medium tabular-nums">
              {conv !== null ? `${conv}%` : ''}
            </div>
          </div>
        )
      })}
    </div>
  )
}
