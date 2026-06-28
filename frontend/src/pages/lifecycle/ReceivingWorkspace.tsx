import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowLeft, PackageCheck } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { usePurchaseOrders, useReceivePO } from '@/hooks/api/useLifecycle'
import { InsightsRail } from '@/components/lifecycle/InsightsRail'
import { formatCurrency } from '@/lib/currency'

const dayMs = 86400000
const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString('en-ZA', { day: '2-digit', month: 'short' }) : '—')

export default function ReceivingWorkspace() {
  const { data: pos, isLoading } = usePurchaseOrders()
  const receive = useReceivePO()
  const inFlight = (pos ?? []).filter((p: any) => ['SUBMITTED', 'CONFIRMED', 'PARTIALLY_RECEIVED'].includes(p.status))
  const now = Date.now()
  const bucket = (p: any) => { const eta = p.expectedAt ? new Date(p.expectedAt).getTime() : now; return eta < now - dayMs ? 'overdue' : eta <= now + 7 * dayMs ? 'week' : 'later' }
  const groups: Record<string, any[]> = { overdue: [], week: [], later: [] }
  inFlight.forEach((p: any) => groups[bucket(p)].push(p))

  const onReceive = async (id: string) => {
    const res: any = await receive.mutateAsync({ id })
    toast.success('PO received — stock updated', { description: res?.progressedOrder ? `Order ${res.progressedOrder.orderNumber} progressed.` : 'Stock levels updated.' })
  }

  const Group = ({ title, items, tone }: { title: string; items: any[]; tone?: string }) => (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base">{title}<Badge variant="secondary" className="ml-auto">{items.length}</Badge></CardTitle></CardHeader>
      <CardContent className="space-y-2">
        {items.length === 0 ? <p className="text-xs text-muted-foreground">Nothing here.</p> : items.map((p) => (
          <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
            <div><Link to={`/procurement/po/${p.id}`} className="font-medium hover:text-primary">{p.poNumber}</Link><span className="ml-2 text-sm text-muted-foreground">{p.supplier} · {formatCurrency(p.totalAmount)} · ETA <span className={tone}>{fmtDate(p.expectedAt)}</span></span></div>
            <Button size="sm" variant="outline" disabled={receive.isPending} onClick={() => onReceive(p.id)}><PackageCheck className="mr-1.5 h-3.5 w-3.5" />Receive</Button>
          </div>
        ))}
      </CardContent>
    </Card>
  )

  return (
    <PageContainer>
      <Link to="/procurement" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Procurement</Link>
      <PageTitle title="Receiving" description="Goods inbound from suppliers" />
      <InsightsRail className="mb-4" only={['slipping-supplier', 'fx-swing']} title="Supply watch" />
      {isLoading ? <Skeleton className="h-64" /> : inFlight.length === 0 ? (
        <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">No POs in transit. Send a draft PO from Procurement to expect a receipt here.</CardContent></Card>
      ) : (
        <div className="space-y-4">
          <Group title="Overdue" items={groups.overdue} tone="text-red-500" />
          <Group title="Expected this week" items={groups.week} tone="text-amber-500" />
          <Group title="Later" items={groups.later} />
        </div>
      )}
    </PageContainer>
  )
}
