import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowLeft, Send, PackageCheck, Factory, ShoppingCart } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { usePurchaseOrder, useSendPO, useReceivePO } from '@/hooks/api/useLifecycle'
import { formatCurrency } from '@/lib/currency'
import { cn } from '@/utils/cn'

const PO_COLOR: Record<string, string> = {
  DRAFT: 'bg-gray-500/15 text-gray-500', SUBMITTED: 'bg-blue-500/15 text-blue-500', CONFIRMED: 'bg-violet-500/15 text-violet-500',
  PARTIALLY_RECEIVED: 'bg-amber-500/15 text-amber-500', RECEIVED: 'bg-emerald-500/15 text-emerald-500',
}
const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString('en-ZA', { day: '2-digit', month: 'short', year: 'numeric' }) : '—')

export default function PurchaseOrderDetail() {
  const { id = '' } = useParams()
  const { data: po, isLoading } = usePurchaseOrder(id)
  const send = useSendPO()
  const receive = useReceivePO()

  if (isLoading || !po) return <PageContainer><Skeleton className="h-8 w-48" /><Skeleton className="mt-4 h-64" /></PageContainer>

  const onSend = async () => { await send.mutateAsync({ id }); toast.success('PO sent to supplier') }
  const onReceive = async () => {
    const res: any = await receive.mutateAsync({ id })
    if (res?.progressedOrder) toast.success(`Received — order ${res.progressedOrder.orderNumber} progressed`)
    else toast.success('PO received — stock updated')
  }

  return (
    <PageContainer>
      <Link to="/procurement" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Procurement</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold">{po.poNumber}</h1>
            <Badge className={cn(PO_COLOR[po.status])}>{po.status.replace(/_/g, ' ')}</Badge>
          </div>
          <Link to={`/suppliers/${po.supplier?.id}`} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary">
            <Factory className="h-3.5 w-3.5" /> {po.supplier?.name}
          </Link>
        </div>
        <div className="flex gap-2">
          {po.status === 'DRAFT' && <Button onClick={onSend} disabled={send.isPending}><Send className="mr-1.5 h-4 w-4" />Send to supplier</Button>}
          {['SUBMITTED', 'CONFIRMED', 'PARTIALLY_RECEIVED'].includes(po.status) && <Button onClick={onReceive} disabled={receive.isPending}><PackageCheck className="mr-1.5 h-4 w-4" />Receive</Button>}
        </div>
      </div>

      {po.sourceOrder && (
        <Link to={`/orders/${po.sourceOrder.id}`} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-1.5 text-sm text-primary hover:bg-primary/10">
          <ShoppingCart className="h-4 w-4" /> Raised for order {po.sourceOrder.orderNumber}
        </Link>
      )}

      <Card className="mt-4">
        <CardContent className="grid grid-cols-2 gap-4 pt-6 sm:grid-cols-4">
          <div><div className="text-xs text-muted-foreground">FX (USD→ZAR)</div><div className="text-sm font-medium tabular-nums">{po.fxRate}</div></div>
          <div><div className="text-xs text-muted-foreground">Total ({po.supplier?.currency})</div><div className="text-sm font-medium tabular-nums">{po.totalAmount?.toLocaleString()}</div></div>
          <div><div className="text-xs text-muted-foreground">Landed cost (ZAR)</div><div className="text-sm font-medium tabular-nums">{formatCurrency(po.landedCostZar)}</div></div>
          <div><div className="text-xs text-muted-foreground">Expected</div><div className="text-sm font-medium">{fmtDate(po.expectedAt)}</div></div>
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardHeader><CardTitle className="text-base">Line items</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>SKU</TableHead><TableHead>Item</TableHead><TableHead className="text-right">Ordered</TableHead><TableHead className="text-right">Received</TableHead><TableHead className="text-right">Unit (USD)</TableHead><TableHead className="text-right">Total (USD)</TableHead></TableRow></TableHeader>
            <TableBody>
              {po.items.map((it: any) => (
                <TableRow key={it.id}>
                  <TableCell className="font-mono text-xs">{it.partNumber}</TableCell>
                  <TableCell className="max-w-[18rem] truncate">{it.partName}</TableCell>
                  <TableCell className="text-right tabular-nums">{it.quantityOrdered}</TableCell>
                  <TableCell className="text-right tabular-nums">{it.quantityReceived}</TableCell>
                  <TableCell className="text-right tabular-nums">${it.unitCost}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">${it.totalCost?.toLocaleString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </PageContainer>
  )
}
