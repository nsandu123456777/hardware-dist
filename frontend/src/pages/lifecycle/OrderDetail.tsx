import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowLeft, Boxes, Truck, FileText, ClipboardList, Wand2 } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatCurrency } from '@/lib/currency'
import { cn } from '@/utils/cn'
import {
  useOrder, useAllocateOrder, useDespatchOrder, useGenerateInvoice, usePickingList,
} from '@/hooks/api/useLifecycle'

const STATUS_COLOR: Record<string, string> = {
  draft: 'bg-gray-500/15 text-gray-500',
  partially_allocated: 'bg-amber-500/15 text-amber-500',
  allocated: 'bg-blue-500/15 text-blue-500',
  picking: 'bg-violet-500/15 text-violet-500',
  picked: 'bg-violet-500/15 text-violet-500',
  despatched: 'bg-cyan-500/15 text-cyan-500',
  delivered: 'bg-emerald-500/15 text-emerald-500',
  closed: 'bg-emerald-600/15 text-emerald-600',
}

export default function OrderDetail() {
  const { id = '' } = useParams()
  const { data: order, isLoading } = useOrder(id)
  const [showPicking, setShowPicking] = useState(false)
  const { data: picking } = usePickingList(id, showPicking)
  const allocate = useAllocateOrder()
  const despatch = useDespatchOrder()
  const invoice = useGenerateInvoice()

  if (isLoading || !order) {
    return (
      <PageContainer>
        <Skeleton className="h-8 w-48" />
        <Skeleton className="mt-4 h-64" />
      </PageContainer>
    )
  }

  const canAllocate = ['draft', 'partially_allocated'].includes(order.status)
  const canDespatch = ['allocated', 'picking', 'picked'].includes(order.status)
  const canInvoice = order.status === 'despatched' && !order.invoice

  const onAllocate = async () => {
    const res: any = await allocate.mutateAsync({ id })
    const pos = res?.createdPurchaseOrders ?? []
    if (pos.length) toast.success(`Allocated — shortfall raised ${pos.map((p: any) => p.poNumber).join(', ')} to ${pos[0].supplier}`)
    else toast.success('Order fully allocated from stock')
  }
  const onDespatch = async () => {
    await despatch.mutateAsync({ id })
    toast.success('Despatched — waybill recorded')
  }
  const onInvoice = async () => {
    const inv: any = await invoice.mutateAsync({ id })
    toast.success(`Invoice ${inv?.invoiceNumber ?? ''} generated`)
  }

  return (
    <PageContainer>
      <Link to="/orders" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Orders
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold">{order.orderNumber}</h1>
            <Badge className={cn('capitalize', STATUS_COLOR[order.status])}>{order.status.replace(/_/g, ' ')}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {order.contactId ? (
              <Link to={`/accounts/${order.contactId}`} className="hover:text-primary">{order.account?.name ?? order.accountName}</Link>
            ) : (
              order.account?.name ?? order.accountName
            )}
            {' · '}{formatCurrency(order.total)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canAllocate && (
            <Button onClick={onAllocate} disabled={allocate.isPending}>
              <Wand2 className="mr-1.5 h-4 w-4" /> {allocate.isPending ? 'Allocating…' : 'Allocate stock'}
            </Button>
          )}
          <Button variant="outline" onClick={() => setShowPicking((s) => !s)}>
            <ClipboardList className="mr-1.5 h-4 w-4" /> Picking list
          </Button>
          {canDespatch && (
            <Button onClick={onDespatch} disabled={despatch.isPending}>
              <Truck className="mr-1.5 h-4 w-4" /> {despatch.isPending ? 'Despatching…' : 'Despatch'}
            </Button>
          )}
          {canInvoice && (
            <Button onClick={onInvoice} disabled={invoice.isPending}>
              <FileText className="mr-1.5 h-4 w-4" /> {invoice.isPending ? 'Generating…' : 'Generate invoice'}
            </Button>
          )}
        </div>
      </div>

      {/* Lifecycle chain */}
      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
        {order.sourceQuote && <Link to="/billing?tab=quotes" className="rounded-full border px-2.5 py-1 hover:bg-accent">Quote {order.sourceQuote.quoteNumber}</Link>}
        <span className="rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-primary">Order {order.orderNumber}</span>
        {order.relatedPurchaseOrders.map((po) => (
          <Link key={po.id} to={`/procurement/po/${po.id}`} className="rounded-full border px-2.5 py-1 hover:bg-accent">PO {po.poNumber} ({po.status})</Link>
        ))}
        {order.invoice && <Link to="/invoicing" className="rounded-full border px-2.5 py-1 hover:bg-accent">Invoice {order.invoice.invoiceNumber} ({order.invoice.status})</Link>}
      </div>

      {showPicking && picking && (
        <Card className="mt-4 border-dashed">
          <CardHeader><CardTitle className="text-base">Picking list — {picking.orderNumber}</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Bin</TableHead><TableHead>SKU</TableHead><TableHead>Item</TableHead><TableHead className="text-right">Qty</TableHead></TableRow></TableHeader>
              <TableBody>
                {picking.rows.map((r: any, i: number) => (
                  <TableRow key={i}><TableCell className="font-mono text-xs">{r.binLocation}</TableCell><TableCell className="font-mono text-xs">{r.partNumber}</TableCell><TableCell>{r.partName}</TableCell><TableCell className="text-right tabular-nums">{r.quantity}</TableCell></TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Card className="mt-4">
        <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Boxes className="h-4 w-4" /> Line items</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Description</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Allocated</TableHead>
                <TableHead className="text-right">Backordered</TableHead>
                <TableHead className="text-right">Despatched</TableHead>
                <TableHead className="text-right">Unit</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {order.lineItems.map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="max-w-xs truncate">{l.description}</TableCell>
                  <TableCell className="text-right tabular-nums">{l.quantity}</TableCell>
                  <TableCell className="text-right tabular-nums">{l.quantityAllocated}</TableCell>
                  <TableCell className={cn('text-right tabular-nums', l.quantityBackordered > 0 && 'font-medium text-amber-500')}>{l.quantityBackordered || '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">{l.quantityDespatched || '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatCurrency(l.unitPrice)}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{formatCurrency(l.total)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="mt-4 flex flex-col items-end gap-0.5 text-sm">
            <div className="text-muted-foreground">Subtotal <span className="ml-3 tabular-nums text-foreground">{formatCurrency(order.subtotal)}</span></div>
            <div className="text-muted-foreground">VAT <span className="ml-3 tabular-nums text-foreground">{formatCurrency(order.taxAmount)}</span></div>
            <div className="text-base font-semibold">Total <span className="ml-3 tabular-nums">{formatCurrency(order.total)}</span></div>
          </div>
        </CardContent>
      </Card>

      {order.waybillNumber && (
        <Card className="mt-4">
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Truck className="h-4 w-4" /> Despatch</CardTitle></CardHeader>
          <CardContent className="text-sm">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <div><div className="text-xs text-muted-foreground">Courier</div>{order.courierName}</div>
              <div><div className="text-xs text-muted-foreground">Waybill</div><span className="font-mono">{order.waybillNumber}</span></div>
              <div><div className="text-xs text-muted-foreground">Tracking</div><span className="text-primary">{order.trackingUrl}</span></div>
            </div>
          </CardContent>
        </Card>
      )}
    </PageContainer>
  )
}
