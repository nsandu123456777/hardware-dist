import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  ArrowLeft, Boxes, Truck, FileText, ClipboardList, Wand2, Mail, ShoppingCart, Receipt, PackageCheck,
  CheckCircle2, Factory, MapPin, ChevronDown, History,
} from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatCurrency } from '@/lib/currency'
import { cn } from '@/utils/cn'
import {
  useOrder, useAllocateOrder, useDespatchOrder, useGenerateInvoice, usePickingList, useReceivePO, usePayInvoice,
} from '@/hooks/api/useLifecycle'
import { PurchaseOrderDrawer } from '@/components/lifecycle/PurchaseOrderDrawer'

const STATUS_COLOR: Record<string, string> = {
  draft: 'bg-gray-500/15 text-gray-500', partially_allocated: 'bg-amber-500/15 text-amber-500',
  allocated: 'bg-blue-500/15 text-blue-500', picking: 'bg-violet-500/15 text-violet-500', picked: 'bg-violet-500/15 text-violet-500',
  despatched: 'bg-cyan-500/15 text-cyan-500', delivered: 'bg-emerald-500/15 text-emerald-500', closed: 'bg-emerald-600/15 text-emerald-600',
}
const INV_COLOR: Record<string, string> = { paid: 'text-emerald-500', overdue: 'text-red-500', sent: 'text-blue-500' }
const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString('en-ZA', { day: '2-digit', month: 'short', year: 'numeric' }) : '—')
const fmtTime = (d?: string | null) => (d ? new Date(d).toLocaleDateString('en-ZA', { day: '2-digit', month: 'short' }) : '—')

function Chip({ href, children, active }: { href: string; children: React.ReactNode; active?: boolean }) {
  return <a href={href} className={cn('rounded-full border px-2.5 py-1 text-xs transition-colors hover:bg-accent', active && 'border-primary/40 bg-primary/10 text-primary')}>{children}</a>
}

export default function OrderDetail() {
  const { id = '' } = useParams()
  const { data: order, isLoading } = useOrder(id)
  const [showPicking, setShowPicking] = useState(false)
  const [showRfq, setShowRfq] = useState(false)
  const [drawerPoId, setDrawerPoId] = useState<string | null>(null)
  const { data: picking } = usePickingList(id, showPicking)
  const allocate = useAllocateOrder()
  const despatch = useDespatchOrder()
  const invoice = useGenerateInvoice()
  const receivePo = useReceivePO()
  const payInvoice = usePayInvoice()

  if (isLoading || !order) {
    return <PageContainer><Skeleton className="h-8 w-48" /><Skeleton className="mt-4 h-96" /></PageContainer>
  }

  const canAllocate = ['draft', 'partially_allocated'].includes(order.status)
  const canDespatch = ['allocated', 'picking', 'picked'].includes(order.status)
  const canInvoice = order.status === 'despatched' && !order.invoice

  const onAllocate = async () => {
    const res: any = await allocate.mutateAsync({ id })
    const pos = res?.createdPurchaseOrders ?? []
    if (pos.length) {
      const back = res.order.lineItems.reduce((s: number, l: any) => s + l.quantityBackordered, 0)
      toast.success('Allocated from stock', {
        description: `${back} units short — ${pos.map((p: any) => p.poNumber).join(', ')} drafted to ${pos[0].supplier} to cover.`,
        action: { label: 'View PO', onClick: () => setDrawerPoId(pos[0].id) },
      })
    } else {
      toast.success('Order fully allocated from stock', { description: 'Ready to pick & despatch.' })
    }
  }
  const onReceive = async (poId: string) => {
    const res: any = await receivePo.mutateAsync({ id: poId })
    toast.success('PO received — stock updated', {
      description: res?.progressedOrder ? `Order ${res.progressedOrder.orderNumber} now ${res.progressedOrder.status.replace(/_/g, ' ')} and ready to pick.` : 'Stock levels updated.',
    })
  }
  const onDespatch = async () => {
    await despatch.mutateAsync({ id })
    toast.success('Despatched — waybill recorded', { description: 'Invoice ready to generate.', action: { label: 'Generate now', onClick: onInvoice } })
  }
  const onInvoice = async () => {
    const inv: any = await invoice.mutateAsync({ id })
    toast.success(`${inv?.invoiceNumber ?? 'Invoice'} created & posted to GL`, { description: 'Ready to send to the customer.' })
  }
  const onPay = async () => {
    if (!order.invoice) return
    await payInvoice.mutateAsync({ id: order.invoice.id })
    toast.success('Payment recorded', { description: `Order ${order.orderNumber} closed. Account balance updated.` })
  }

  const canPay = !!order.invoice && order.invoice.status !== 'paid'

  return (
    <PageContainer>
      {/* Sticky context strip — breadcrumb left, primary action right (stays in view on scroll) */}
      <div className="sticky top-0 z-20 -mx-6 mb-4 flex items-center justify-between gap-3 border-b bg-background/95 px-6 py-2.5 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="flex min-w-0 items-center gap-2 text-sm">
          <Link to="/orders" className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />Orders</Link>
          <span className="text-muted-foreground/50">/</span>
          <span className="truncate font-medium">{order.orderNumber}</span>
          <Badge className={cn('capitalize', STATUS_COLOR[order.status])}>{order.status.replace(/_/g, ' ')}</Badge>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowPicking((s) => !s)}><ClipboardList className="mr-1.5 h-4 w-4" />Picking list</Button>
          {canAllocate && <Button size="sm" onClick={onAllocate} disabled={allocate.isPending}><Wand2 className="mr-1.5 h-4 w-4" />{allocate.isPending ? 'Allocating…' : 'Allocate stock'}</Button>}
          {canDespatch && <Button size="sm" onClick={onDespatch} disabled={despatch.isPending}><Truck className="mr-1.5 h-4 w-4" />{despatch.isPending ? 'Despatching…' : 'Despatch'}</Button>}
          {canInvoice && <Button size="sm" onClick={onInvoice} disabled={invoice.isPending}><FileText className="mr-1.5 h-4 w-4" />{invoice.isPending ? 'Generating…' : 'Generate invoice'}</Button>}
          {canPay && <Button size="sm" onClick={onPay} disabled={payInvoice.isPending}><CheckCircle2 className="mr-1.5 h-4 w-4" />Record payment</Button>}
        </div>
      </div>

      {/* Title + account */}
      <div>
        <h1 className="text-xl font-semibold">{order.orderNumber}</h1>
        <p className="text-sm text-muted-foreground">
          {order.contactId ? <Link to={`/accounts/${order.contactId}`} className="hover:text-primary">{order.account?.name ?? order.accountName}</Link> : order.account?.name}
          {' · '}{formatCurrency(order.total)}
        </p>
      </div>

      {/* Lifecycle-chain chips (anchor to sections below) */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {order.sourceRfq && <Chip href="#rfq"><Mail className="mr-1 inline h-3 w-3" />Enquiry</Chip>}
        {order.sourceQuote && <Chip href="#quote"><FileText className="mr-1 inline h-3 w-3" />Quote {order.sourceQuote.quoteNumber}</Chip>}
        <Chip href="#lines" active><ShoppingCart className="mr-1 inline h-3 w-3" />Order {order.orderNumber}</Chip>
        {order.relatedPurchaseOrders.length > 0 && <Chip href="#pos"><Factory className="mr-1 inline h-3 w-3" />{order.relatedPurchaseOrders.length} PO{order.relatedPurchaseOrders.length > 1 ? 's' : ''}</Chip>}
        {order.invoice && <Chip href="#invoice"><Receipt className="mr-1 inline h-3 w-3" />Invoice {order.invoice.invoiceNumber}</Chip>}
      </div>

      {/* Customer */}
      <Card id="customer" className="mt-4">
        <CardContent className="grid grid-cols-1 gap-4 pt-6 sm:grid-cols-3">
          <div><div className="text-xs text-muted-foreground">Account</div>{order.contactId ? <Link to={`/accounts/${order.contactId}`} className="font-medium hover:text-primary">{order.account?.name}</Link> : order.account?.name} <div className="text-xs text-muted-foreground">{order.account?.contactName}</div></div>
          <div><div className="text-xs text-muted-foreground"><MapPin className="mr-1 inline h-3 w-3" />Delivery</div><div className="text-sm">{order.account?.deliveryAddress ?? '—'}</div></div>
          <div><div className="text-xs text-muted-foreground"><MapPin className="mr-1 inline h-3 w-3" />Billing</div><div className="text-sm">{order.account?.billingAddress ?? '—'}</div></div>
        </CardContent>
      </Card>

      {/* Source RFQ */}
      {order.sourceRfq && (
        <Card id="rfq" className="mt-4">
          <CardHeader className="cursor-pointer pb-2" onClick={() => setShowRfq((s) => !s)}>
            <CardTitle className="flex items-center gap-2 text-base"><Mail className="h-4 w-4" /> Source enquiry — {order.sourceRfq.subject}<ChevronDown className={cn('ml-auto h-4 w-4 transition-transform', showRfq && 'rotate-180')} /></CardTitle>
          </CardHeader>
          {showRfq && (
            <CardContent>
              <pre className="whitespace-pre-wrap rounded-md bg-muted/40 p-3 text-sm">{order.sourceRfq.body}</pre>
              <Link to="/inbox" className="mt-2 inline-block text-xs text-primary hover:underline">View in inbox →</Link>
            </CardContent>
          )}
        </Card>
      )}

      {/* Source quote */}
      {order.sourceQuote && (
        <Card id="quote" className="mt-4">
          <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><FileText className="h-4 w-4" /> Source quote</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <div><span className="text-muted-foreground">Number</span> <span className="font-medium">{order.sourceQuote.quoteNumber}</span></div>
            <div><span className="text-muted-foreground">Status</span> <Badge variant="secondary" className="ml-1 capitalize">{order.sourceQuote.status}</Badge></div>
            <div><span className="text-muted-foreground">Value</span> <span className="font-medium tabular-nums">{formatCurrency(order.sourceQuote.total)}</span></div>
            {order.sourceQuote.version > 1 && <div><span className="text-muted-foreground">Version</span> v{order.sourceQuote.version}</div>}
            {order.sourceQuote.approvalStatus && order.sourceQuote.approvalStatus !== 'none' && <Badge variant="secondary" className="capitalize">Discount {order.sourceQuote.approvalStatus}</Badge>}
            <Button variant="outline" size="sm" className="ml-auto" asChild><Link to={`/billing/quotes/${order.sourceQuote.id}`}><FileText className="mr-1.5 h-3.5 w-3.5" />View / PDF</Link></Button>
          </CardContent>
        </Card>
      )}

      {showPicking && picking && (
        <Card className="mt-4 border-dashed">
          <CardHeader><CardTitle className="text-base">Picking list — {picking.orderNumber}</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Bin</TableHead><TableHead>SKU</TableHead><TableHead>Item</TableHead><TableHead className="text-right">Qty</TableHead></TableRow></TableHeader>
              <TableBody>{picking.rows.map((r: any, i: number) => (<TableRow key={i}><TableCell className="font-mono text-xs">{r.binLocation}</TableCell><TableCell className="font-mono text-xs">{r.partNumber}</TableCell><TableCell>{r.partName}</TableCell><TableCell className="text-right tabular-nums">{r.quantity}</TableCell></TableRow>))}</TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Line items */}
      <Card id="lines" className="mt-4">
        <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><Boxes className="h-4 w-4" /> Line items</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Description</TableHead><TableHead className="text-right">Qty</TableHead><TableHead className="text-right">Allocated</TableHead><TableHead className="text-right">Backordered</TableHead><TableHead className="text-right">Despatched</TableHead><TableHead className="text-right">Unit</TableHead><TableHead className="text-right">Total</TableHead></TableRow></TableHeader>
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

      {/* Linked POs */}
      {order.relatedPurchaseOrders.length > 0 && (
        <Card id="pos" className="mt-4">
          <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><Factory className="h-4 w-4" /> Replenishment — purchase orders covering shortfalls</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {order.relatedPurchaseOrders.map((po: any) => (
              <div key={po.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
                <div>
                  <button onClick={() => setDrawerPoId(po.id)} className="font-medium hover:text-primary">{po.poNumber}</button>
                  <span className="ml-2 text-sm text-muted-foreground">{po.supplier} · ETA {fmtTime(po.expectedAt)} · {formatCurrency(po.landedCostZar)} landed</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="capitalize">{po.status.replace(/_/g, ' ')}</Badge>
                  {po.status !== 'RECEIVED' && <Button size="sm" variant="outline" disabled={receivePo.isPending} onClick={() => onReceive(po.id)}><PackageCheck className="mr-1.5 h-3.5 w-3.5" />Mark received</Button>}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Despatch */}
      {order.waybillNumber && (
        <Card id="fulfil" className="mt-4">
          <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><Truck className="h-4 w-4" /> Despatch</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
            <div><div className="text-xs text-muted-foreground">Courier</div>{order.courierName}</div>
            <div><div className="text-xs text-muted-foreground">Waybill</div><span className="font-mono">{order.waybillNumber}</span></div>
            <div><div className="text-xs text-muted-foreground">Tracker</div><a href={order.trackingUrl ?? '#'} target="_blank" rel="noreferrer" className="text-primary hover:underline">Track shipment →</a></div>
          </CardContent>
        </Card>
      )}

      {/* Invoice & payment */}
      {order.invoice && (
        <Card id="invoice" className="mt-4">
          <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><Receipt className="h-4 w-4" /> Invoice &amp; payment</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <div><span className="text-muted-foreground">Invoice</span> <span className="font-medium">{order.invoice.invoiceNumber}</span></div>
            <div><span className="text-muted-foreground">Status</span> <span className={cn('font-medium capitalize', INV_COLOR[order.invoice.status])}>{order.invoice.status.replace(/_/g, ' ')}</span></div>
            <div><span className="text-muted-foreground">Total</span> <span className="font-medium tabular-nums">{formatCurrency(order.invoice.total)}</span></div>
            {order.invoice.amountDue > 0 && <div><span className="text-muted-foreground">Due</span> <span className="font-medium tabular-nums">{formatCurrency(order.invoice.amountDue)}</span></div>}
            {order.invoice.glPostedAt && <Badge className="border-emerald-500/30 bg-emerald-500/10 text-emerald-600">● Posted to GL {fmtTime(order.invoice.glPostedAt)}</Badge>}
            <div className="ml-auto flex gap-2">
              <Button variant="outline" size="sm" asChild><Link to="/invoicing"><FileText className="mr-1.5 h-3.5 w-3.5" />View</Link></Button>
              {order.invoice.status !== 'paid' && <Button size="sm" onClick={onPay} disabled={payInvoice.isPending}><CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />Record payment</Button>}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Activity timeline */}
      <Card id="activity" className="mt-4">
        <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><History className="h-4 w-4" /> Activity</CardTitle></CardHeader>
        <CardContent>
          <div className="relative space-y-3 before:absolute before:left-[7px] before:top-1 before:h-full before:w-px before:bg-border">
            {order.timeline.map((e: any, i: number) => (
              <div key={i} className="relative flex items-center gap-3 pl-0">
                <span className="z-10 h-3.5 w-3.5 shrink-0 rounded-full border-2 border-primary bg-background" />
                <span className="text-sm">{e.label}</span>
                <span className="ml-auto text-xs text-muted-foreground">{fmtTime(e.at)}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <PurchaseOrderDrawer poId={drawerPoId} onClose={() => setDrawerPoId(null)} />
    </PageContainer>
  )
}
