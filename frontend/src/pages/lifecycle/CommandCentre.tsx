import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useCommandCentre } from '@/hooks/api/useLifecycle'
import { formatCurrency } from '@/lib/currency'
import { Clock, Trophy, PackageOpen, AlertTriangle, Truck, Banknote, Timer, Users } from 'lucide-react'

function Kpi({ icon: Icon, label, value, sub, tone = 'default' }: { icon: any; label: string; value: string; sub?: string; tone?: 'default' | 'good' | 'warn' }) {
  const toneClass = tone === 'good' ? 'text-emerald-500' : tone === 'warn' ? 'text-amber-500' : 'text-primary'
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
          <Icon className={`h-4 w-4 ${toneClass}`} />
        </div>
        <div className="mt-2 text-2xl font-semibold tabular-nums">{value}</div>
        {sub && <div className="mt-1 text-xs text-muted-foreground">{sub}</div>}
      </CardContent>
    </Card>
  )
}

export default function CommandCentre() {
  const { data, isLoading } = useCommandCentre()

  return (
    <PageContainer>
      <PageTitle title="Command Centre" description="Live cross-module operating view" />
      {isLoading || !data ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Kpi icon={Clock} label="Quote turnaround" value={`${data.quoteTurnaroundDays} days`} sub="avg enquiry → quote" tone="good" />
            <Kpi icon={Trophy} label="Win rate" value={`${data.winRatePct}%`} sub="accepted vs decided quotes" />
            <Kpi icon={PackageOpen} label="Open orders" value={`${data.openOrders}`} sub="in fulfilment" />
            <Kpi icon={AlertTriangle} label="Below reorder" value={`${data.itemsBelowReorder}`} sub="SKUs needing replenishment" tone="warn" />
            <Kpi icon={Truck} label="Supplier on-time" value={`${data.supplierOnTimePct}%`} sub="6-month average" tone="good" />
            <Kpi icon={Timer} label="Despatch SLA" value={`${data.despatchSlaPct}%`} sub="orders out ≤ 2 days" />
            <Kpi icon={Banknote} label="DSO" value={`${data.dsoDays} days`} sub="days sales outstanding" />
            <Kpi icon={Users} label="Top accounts" value={`${data.topAccounts.length}`} sub="by paid revenue" />
          </div>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle className="text-base">Top accounts by revenue</CardTitle>
            </CardHeader>
            <CardContent>
              {data.topAccounts.length === 0 ? (
                <p className="text-sm text-muted-foreground">No paid revenue yet.</p>
              ) : (
                <div className="space-y-2">
                  {data.topAccounts.map((a: { name: string; revenue: number }, i: number) => {
                    const max = data.topAccounts[0].revenue || 1
                    return (
                      <div key={i} className="flex items-center gap-3">
                        <span className="w-44 shrink-0 truncate text-sm">{a.name}</span>
                        <div className="h-2 flex-1 rounded-full bg-muted">
                          <div className="h-2 rounded-full bg-primary" style={{ width: `${Math.max(4, (a.revenue / max) * 100)}%` }} />
                        </div>
                        <span className="w-28 shrink-0 text-right text-sm font-medium tabular-nums">{formatCurrency(a.revenue)}</span>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </PageContainer>
  )
}
