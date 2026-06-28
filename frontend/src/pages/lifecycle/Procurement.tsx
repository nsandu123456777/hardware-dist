import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Send, PackageCheck, Sparkles, Factory, PackagePlus, Truck } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { formatCurrency } from '@/lib/currency'
import { cn } from '@/utils/cn'
import { usePurchaseOrders, useSuppliers, useSendPO, useReceivePO } from '@/hooks/api/useLifecycle'

const PO_COLOR: Record<string, string> = {
  DRAFT: 'bg-gray-500/15 text-gray-500', SUBMITTED: 'bg-blue-500/15 text-blue-500', CONFIRMED: 'bg-violet-500/15 text-violet-500',
  PARTIALLY_RECEIVED: 'bg-amber-500/15 text-amber-500', RECEIVED: 'bg-emerald-500/15 text-emerald-500',
}
const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString('en-ZA', { day: '2-digit', month: 'short' }) : '—')

function PoRow({ po, action }: { po: any; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b px-4 py-3 last:border-0">
      <Link to={`/procurement/po/${po.id}`} className="w-28 shrink-0 font-medium hover:text-primary">{po.poNumber}</Link>
      <span className="flex w-40 shrink-0 items-center gap-1.5 text-sm text-muted-foreground"><Factory className="h-3.5 w-3.5" />{po.supplier}</span>
      <span className="hidden w-24 shrink-0 text-sm text-muted-foreground sm:block">{po.lineCount} line{po.lineCount !== 1 ? 's' : ''}</span>
      <span className="hidden w-28 shrink-0 text-sm text-muted-foreground md:block">ETA {fmtDate(po.expectedAt)}</span>
      {po.isAutoDraft && <Badge className="border-primary/30 bg-primary/10 text-[10px] text-primary"><Sparkles className="mr-1 h-3 w-3" />auto</Badge>}
      <span className="ml-auto w-28 text-right text-sm font-medium tabular-nums">{formatCurrency(po.totalAmount)}</span>
      <div className="w-32 shrink-0 text-right">{action}</div>
    </div>
  )
}

function PipelineSection({ title, hint, items, action }: { title: string; hint?: string; items: any[]; action?: (po: any) => React.ReactNode }) {
  return (
    <Card>
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div><h3 className="text-sm font-semibold">{title}</h3>{hint && <p className="text-xs text-muted-foreground">{hint}</p>}</div>
        <Badge variant="secondary">{items.length}</Badge>
      </div>
      {items.length === 0 ? <p className="px-4 py-6 text-center text-sm text-muted-foreground">Nothing here.</p> : <div>{items.map((po) => <PoRow key={po.id} po={po} action={action?.(po)} />)}</div>}
    </Card>
  )
}

export default function Procurement() {
  const [tab, setTab] = useState<'pos' | 'suppliers'>('pos')
  const { data: pos, isLoading } = usePurchaseOrders()
  const { data: suppliers } = useSuppliers()
  const send = useSendPO()
  const receive = useReceivePO()

  const drafts = (pos ?? []).filter((p: any) => p.status === 'DRAFT')
  const inTransit = (pos ?? []).filter((p: any) => ['SUBMITTED', 'CONFIRMED', 'PARTIALLY_RECEIVED'].includes(p.status))
  const received = (pos ?? []).filter((p: any) => p.status === 'RECEIVED').slice(0, 8)
  const busy = send.isPending || receive.isPending

  const onSend = async (id: string) => { await send.mutateAsync({ id }); toast.success('PO sent to supplier') }
  const onReceive = async (id: string) => {
    const res: any = await receive.mutateAsync({ id })
    toast.success('PO received — stock updated', { description: res?.progressedOrder ? `Order ${res.progressedOrder.orderNumber} progressed.` : undefined })
  }

  return (
    <PageContainer>
      <PageTitle title="Procurement" description="Purchase orders & supplier replenishment" />
      <div className="mb-4 inline-flex rounded-lg border p-0.5 text-sm">
        {(['pos', 'suppliers'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={cn('rounded-md px-3 py-1.5', tab === t ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>
            {t === 'pos' ? 'Purchase Orders' : 'Suppliers'}
          </button>
        ))}
      </div>

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : tab === 'pos' ? (
        <div className="space-y-4">
          <PipelineSection title="Drafts — ready to send" hint="Auto-raised from order shortfalls or the reorder workspace" items={drafts}
            action={(po) => <Button size="sm" variant="outline" className="h-7 text-xs" disabled={busy} onClick={() => onSend(po.id)}><Send className="mr-1 h-3 w-3" />Send</Button>} />
          <PipelineSection title="In transit — awaiting delivery" hint="Sent to the supplier; receive when goods arrive" items={inTransit}
            action={(po) => <Button size="sm" variant="outline" className="h-7 text-xs" disabled={busy} onClick={() => onReceive(po.id)}><PackageCheck className="mr-1 h-3 w-3" />Receive</Button>} />
          <PipelineSection title="Recently received" items={received} />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-2">
          {(suppliers ?? []).map((s: any) => {
            const ot = s.onTimePct ?? 0
            const good = ot >= (s.onTimeTarget ?? 95)
            return (
              <Link key={s.id} to={`/suppliers/${s.id}`}>
                <Card className="h-full transition-colors hover:border-primary/50">
                  <CardContent className="pt-5">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 font-medium"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary"><Factory className="h-4 w-4" /></span>{s.name}</span>
                      <Badge variant="secondary" className="text-xs">{s.currency}</Badge>
                    </div>
                    <div className="mt-3 flex items-baseline justify-between"><span className="text-xs text-muted-foreground">On-time delivery</span><span className={cn('text-xl font-semibold tabular-nums', good ? 'text-emerald-500' : 'text-amber-500')}>{s.onTimePct ?? '—'}%</span></div>
                    <div className="mt-1 h-1.5 rounded-full bg-muted"><div className={cn('h-1.5 rounded-full', good ? 'bg-emerald-500' : 'bg-amber-500')} style={{ width: `${ot}%` }} /></div>
                    <div className="mt-3 flex justify-between text-xs text-muted-foreground">
                      <span className="flex items-center gap-1"><Truck className="h-3 w-3" />Avg lead {s.avgLeadDays ?? '—'}d</span>
                      <span className="flex items-center gap-1"><PackagePlus className="h-3 w-3" />{s.openPoCount} open · {s.receivedCount} done</span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            )
          })}
        </div>
      )}
    </PageContainer>
  )
}
