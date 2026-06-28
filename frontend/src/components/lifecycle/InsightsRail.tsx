import { Link } from 'react-router-dom'
import { Lightbulb, AlertTriangle, TrendingUp, ArrowRight } from 'lucide-react'
import { cn } from '@/utils/cn'
import { useInsights, type Insight } from '@/hooks/api/useLifecycle'

const TONE: Record<Insight['severity'], { ring: string; icon: string; Icon: typeof Lightbulb }> = {
  info: { ring: 'border-blue-500/25 bg-blue-500/5', icon: 'text-blue-500', Icon: Lightbulb },
  warn: { ring: 'border-amber-500/30 bg-amber-500/5', icon: 'text-amber-500', Icon: AlertTriangle },
  alert: { ring: 'border-red-500/30 bg-red-500/5', icon: 'text-red-500', Icon: TrendingUp },
}

/**
 * Operational-intelligence rail — deterministic "what to do next" prompts
 * computed server-side from seeded history (stale quotes, quiet customers,
 * slipping suppliers, accelerating drawdown, FX swings). Renders nothing when
 * there's nothing worth surfacing.
 */
export function InsightsRail({ limit, only, title = 'What to look at next', className }: { limit?: number; only?: string[]; title?: string; className?: string }) {
  const { data } = useInsights()
  let items = data ?? []
  if (only) items = items.filter((i) => only.includes(i.id))
  items = items.slice(0, limit ?? 5)
  if (!items.length) return null

  return (
    <div className={className}>
      <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        <Lightbulb className="h-3.5 w-3.5" /> {title}
      </h3>
      <div className="space-y-2">
        {items.map((i) => {
          const t = TONE[i.severity]
          const body = (
            <div className={cn('flex items-start gap-2.5 rounded-lg border px-3 py-2.5 transition-colors', t.ring, i.href && 'hover:brightness-110')}>
              <t.Icon className={cn('mt-0.5 h-4 w-4 shrink-0', t.icon)} />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium leading-tight">{i.title}</div>
                <div className="mt-0.5 text-xs text-muted-foreground">{i.detail}</div>
              </div>
              {i.href && <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
            </div>
          )
          return i.href ? <Link key={i.id} to={i.href} className="block">{body}</Link> : <div key={i.id}>{body}</div>
        })}
      </div>
    </div>
  )
}
