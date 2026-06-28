import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Factory, PackageCheck, Send, ExternalLink } from 'lucide-react'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { usePurchaseOrder, useSendPO, useReceivePO } from '@/hooks/api/useLifecycle'
import { formatCurrency } from '@/lib/currency'
import { cn } from '@/utils/cn'

const PO_COLOR: Record<string, string> = {
  DRAFT: 'bg-gray-500/15 text-gray-500', SUBMITTED: 'bg-blue-500/15 text-blue-500', CONFIRMED: 'bg-violet-500/15 text-violet-500',
  PARTIALLY_RECEIVED: 'bg-amber-500/15 text-amber-500', RECEIVED: 'bg-emerald-500/15 text-emerald-500',
}
const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString('en-ZA', { day: '2-digit', month: 'short', year: 'numeric' }) : '—')

/**
 * Side-drawer view of a purchase order — opened from any linked PO number so
 * the user never loses the page they were on. Send/Receive act inline.
 */
export function PurchaseOrderDrawer({ poId, onClose }: { poId: string | null; onClose: () => void }) {
  const { data: po, isLoading } = usePurchaseOrder(poId ?? '')
  const send = useSendPO()
  const receive = useReceivePO()

  const onSend = async () => { if (!po) return; await send.mutateAsync({ id: po.id }); toast.success('PO sent to supplier') }
  const onReceive = async () => {
    if (!po) return
    const res: any = await receive.mutateAsync({ id: po.id })
    toast.success('PO received — stock updated', { description: res?.progressedOrder ? `Order ${res.progressedOrder.orderNumber} progressed.` : undefined })
  }

  return (
    <Sheet open={!!poId} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        {isLoading || !po ? (
          <div className="space-y-3"><Skeleton className="h-8 w-40" /><Skeleton className="h-40" /></div>
        ) : (
          <div className="space-y-5">
            <div>
              <div className="flex items-center gap-2">
                <Badge className={cn('text-[10px]', PO_COLOR[po.status])}>{po.status.replace(/_/g, ' ')}</Badge>
                {po.sourceOrder && <span className="text-xs text-muted-foreground">covers {po.sourceOrder.orderNumber}</span>}
              </div>
              <h2 className="mt-1.5 flex items-center gap-2 text-lg font-semibold leading-tight">{po.poNumber}</h2>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground"><Factory className="h-3.5 w-3.5" />{po.supplier?.name ?? '—'} · {po.supplier?.paymentTerms ?? ''}</p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg border p-3"><div className="text-xs text-muted-foreground">ETA</div><div className="mt-0.5 font-medium">{fmtDate(po.expectedAt)}</div></div>
              <div className="rounded-lg border p-3"><div className="text-xs text-muted-foreground">Landed cost</div><div className="mt-0.5 font-medium tabular-nums">{formatCurrency(po.landedCostZar || po.totalAmount)}</div></div>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Lines</h3>
              <div className="space-y-1.5">
                {po.items.map((it: any) => (
                  <div key={it.id} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
                    <div className="min-w-0">
                      <Link to={`/parts/${it.partId}`} className="font-mono text-xs hover:text-primary" onClick={onClose}>{it.partNumber}</Link>
                      <div className="truncate text-xs text-muted-foreground">{it.partName}</div>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <div>{it.quantityReceived}/{it.quantityOrdered}</div>
                      <div className="text-xs text-muted-foreground">{formatCurrency(it.totalCost)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 border-t pt-4">
              {po.status === 'DRAFT' && <Button size="sm" disabled={send.isPending} onClick={onSend}><Send className="mr-1.5 h-3.5 w-3.5" />Send to supplier</Button>}
              {['SUBMITTED', 'CONFIRMED', 'PARTIALLY_RECEIVED'].includes(po.status) && <Button size="sm" disabled={receive.isPending} onClick={onReceive}><PackageCheck className="mr-1.5 h-3.5 w-3.5" />Mark received</Button>}
              <Button size="sm" variant="outline" asChild className="ml-auto"><Link to={`/procurement/po/${po.id}`} onClick={onClose}><ExternalLink className="mr-1.5 h-3.5 w-3.5" />Open full page</Link></Button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
