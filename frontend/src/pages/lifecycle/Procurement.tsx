import { useState } from 'react'
import { toast } from 'sonner'
import { Send, PackageCheck, Sparkles, Factory } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatCurrency } from '@/lib/currency'
import { cn } from '@/utils/cn'
import { usePurchaseOrders, usePurchaseOrder, useSuppliers, useSendPO, useReceivePO } from '@/hooks/api/useLifecycle'

const PO_COLOR: Record<string, string> = {
  DRAFT: 'bg-gray-500/15 text-gray-500',
  SUBMITTED: 'bg-blue-500/15 text-blue-500',
  CONFIRMED: 'bg-violet-500/15 text-violet-500',
  PARTIALLY_RECEIVED: 'bg-amber-500/15 text-amber-500',
  RECEIVED: 'bg-emerald-500/15 text-emerald-500',
}
const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString('en-ZA', { day: '2-digit', month: 'short' }) : '—')

function PoRow({ po, onView, onSend, onReceive, busy }: any) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="flex items-center justify-between">
        <button onClick={() => onView(po.id)} className="text-sm font-semibold hover:text-primary">{po.poNumber}</button>
        <Badge className={cn('text-[10px]', PO_COLOR[po.status])}>{po.status.replace(/_/g, ' ')}</Badge>
      </div>
      <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground">
        <span>{po.supplier}</span>
        <span className="tabular-nums">{formatCurrency(po.totalAmount)}</span>
      </div>
      <div className="mt-1 flex items-center justify-between text-[11px] text-muted-foreground">
        <span>{po.lineCount} line{po.lineCount !== 1 ? 's' : ''} · ETA {fmtDate(po.expectedAt)}</span>
        {po.isAutoDraft && <Badge className="border-primary/30 bg-primary/10 text-[10px] text-primary"><Sparkles className="mr-1 h-3 w-3" />auto</Badge>}
      </div>
      <div className="mt-2 flex gap-2">
        {po.status === 'DRAFT' && <Button size="sm" variant="outline" className="h-7 text-xs" disabled={busy} onClick={() => onSend(po.id)}><Send className="mr-1 h-3 w-3" />Send</Button>}
        {['SUBMITTED', 'CONFIRMED', 'PARTIALLY_RECEIVED'].includes(po.status) && <Button size="sm" variant="outline" className="h-7 text-xs" disabled={busy} onClick={() => onReceive(po.id)}><PackageCheck className="mr-1 h-3 w-3" />Receive</Button>}
      </div>
    </div>
  )
}

export default function Procurement() {
  const { data: pos, isLoading } = usePurchaseOrders()
  const { data: suppliers } = useSuppliers()
  const send = useSendPO()
  const receive = useReceivePO()
  const [viewId, setViewId] = useState<string | null>(null)
  const { data: poDetail } = usePurchaseOrder(viewId ?? '')

  const drafts = (pos ?? []).filter((p: any) => p.status === 'DRAFT')
  const active = (pos ?? []).filter((p: any) => ['SUBMITTED', 'CONFIRMED', 'PARTIALLY_RECEIVED'].includes(p.status))
  const received = (pos ?? []).filter((p: any) => p.status === 'RECEIVED').slice(0, 6)

  const onSend = async (id: string) => { await send.mutateAsync({ id }); toast.success('PO sent to supplier') }
  const onReceive = async (id: string) => {
    const res: any = await receive.mutateAsync({ id })
    if (res?.progressedOrder) toast.success(`Received — order ${res.progressedOrder.orderNumber} progressed to ${res.progressedOrder.status.replace(/_/g, ' ')}`)
    else toast.success('PO received — stock updated')
  }
  const busy = send.isPending || receive.isPending

  return (
    <PageContainer variant="wide">
      <PageTitle title="Procurement" description="Replenishment & supplier purchase orders" />
      {isLoading ? (
        <Skeleton className="h-64" />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Drafts */}
          <div className="lg:col-span-3">
            <h3 className="mb-2 text-sm font-semibold">Draft suggestions <Badge variant="secondary" className="ml-1">{drafts.length}</Badge></h3>
            <div className="flex flex-col gap-2">
              {drafts.map((po: any) => <PoRow key={po.id} po={po} onView={setViewId} onSend={onSend} onReceive={onReceive} busy={busy} />)}
              {drafts.length === 0 && <p className="text-xs text-muted-foreground">No drafts awaiting send.</p>}
            </div>
          </div>
          {/* Active POs */}
          <div className="lg:col-span-6">
            <h3 className="mb-2 text-sm font-semibold">In flight <Badge variant="secondary" className="ml-1">{active.length}</Badge></h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {active.map((po: any) => <PoRow key={po.id} po={po} onView={setViewId} onSend={onSend} onReceive={onReceive} busy={busy} />)}
            </div>
            {received.length > 0 && (
              <>
                <h3 className="mb-2 mt-4 text-sm font-semibold text-muted-foreground">Recently received</h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {received.map((po: any) => <PoRow key={po.id} po={po} onView={setViewId} onSend={onSend} onReceive={onReceive} busy={busy} />)}
                </div>
              </>
            )}
          </div>
          {/* Scorecards */}
          <div className="lg:col-span-3">
            <h3 className="mb-2 text-sm font-semibold">Supplier scorecards</h3>
            <div className="flex flex-col gap-2">
              {(suppliers ?? []).map((s: any) => {
                const ot = s.onTimePct ?? 0
                const good = ot >= (s.onTimeTarget ?? 95)
                return (
                  <Card key={s.id}>
                    <CardContent className="pt-4">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-sm font-medium"><Factory className="h-3.5 w-3.5 text-muted-foreground" />{s.name}</span>
                        <span className="text-xs text-muted-foreground">{s.currency}</span>
                      </div>
                      <div className="mt-2 flex items-baseline justify-between">
                        <span className="text-xs text-muted-foreground">On-time</span>
                        <span className={cn('text-lg font-semibold tabular-nums', good ? 'text-emerald-500' : 'text-amber-500')}>{s.onTimePct ?? '—'}%</span>
                      </div>
                      <div className="mt-1 h-1.5 rounded-full bg-muted"><div className={cn('h-1.5 rounded-full', good ? 'bg-emerald-500' : 'bg-amber-500')} style={{ width: `${ot}%` }} /></div>
                      <div className="mt-2 flex justify-between text-[11px] text-muted-foreground">
                        <span>Avg lead {s.avgLeadDays ?? '—'}d</span>
                        <span>{s.openPoCount} open · {s.receivedCount} done</span>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          </div>
        </div>
      )}

      <Dialog open={!!viewId} onOpenChange={(o) => !o && setViewId(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>{poDetail?.poNumber} — {poDetail?.supplier?.name}</DialogTitle></DialogHeader>
          {poDetail && (
            <div>
              <div className="mb-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                <div><div className="text-xs text-muted-foreground">Status</div>{poDetail.status}</div>
                <div><div className="text-xs text-muted-foreground">FX (USD→ZAR)</div>{poDetail.fxRate}</div>
                <div><div className="text-xs text-muted-foreground">Total ({poDetail.supplier?.currency})</div>{poDetail.totalAmount?.toLocaleString()}</div>
                <div><div className="text-xs text-muted-foreground">Landed (ZAR)</div>{formatCurrency(poDetail.landedCostZar)}</div>
              </div>
              <Table>
                <TableHeader><TableRow><TableHead>SKU</TableHead><TableHead>Item</TableHead><TableHead className="text-right">Ordered</TableHead><TableHead className="text-right">Received</TableHead><TableHead className="text-right">Unit (USD)</TableHead></TableRow></TableHeader>
                <TableBody>
                  {poDetail.items.map((it: any) => (
                    <TableRow key={it.id}><TableCell className="font-mono text-xs">{it.partNumber}</TableCell><TableCell className="max-w-[16rem] truncate">{it.partName}</TableCell><TableCell className="text-right tabular-nums">{it.quantityOrdered}</TableCell><TableCell className="text-right tabular-nums">{it.quantityReceived}</TableCell><TableCell className="text-right tabular-nums">${it.unitCost}</TableCell></TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </PageContainer>
  )
}
