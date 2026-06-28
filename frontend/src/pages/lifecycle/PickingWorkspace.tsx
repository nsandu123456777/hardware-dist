import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowLeft, Truck, ClipboardList } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useOrders, useDespatchOrder } from '@/hooks/api/useLifecycle'
import { formatCurrency } from '@/lib/currency'

export default function PickingWorkspace() {
  const { data: orders, isLoading } = useOrders()
  const despatch = useDespatchOrder()
  const ready = (orders ?? []).filter((o) => ['allocated', 'picking', 'picked'].includes(o.status))

  const onDespatch = async (id: string) => { await despatch.mutateAsync({ id }); toast.success('Despatched — waybill recorded', { description: 'Invoice ready to generate on the order.' }) }

  const Group = ({ title, items }: { title: string; items: any[] }) => (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base">{title}<Badge variant="secondary" className="ml-auto">{items.length}</Badge></CardTitle></CardHeader>
      <CardContent className="space-y-2">
        {items.length === 0 ? <p className="text-xs text-muted-foreground">Nothing here.</p> : items.map((o) => (
          <div key={o.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
            <div><Link to={`/orders/${o.id}`} className="font-medium hover:text-primary">{o.orderNumber}</Link><span className="ml-2 text-sm text-muted-foreground">{o.accountName} · {formatCurrency(o.total)}</span></div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" asChild><Link to={`/orders/${o.id}`}><ClipboardList className="mr-1.5 h-3.5 w-3.5" />Pick</Link></Button>
              <Button size="sm" disabled={despatch.isPending} onClick={() => onDespatch(o.id)}><Truck className="mr-1.5 h-3.5 w-3.5" />Despatch</Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )

  return (
    <PageContainer>
      <Link to="/orders" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Orders</Link>
      <PageTitle title="Picking & despatch" description="Allocated orders ready to pick and ship" />
      {isLoading ? <Skeleton className="h-64" /> : ready.length === 0 ? (
        <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">No orders ready to pick. Allocate stock on an order to queue it here.</CardContent></Card>
      ) : <Group title="Ready to pick & despatch" items={ready} />}
    </PageContainer>
  )
}
