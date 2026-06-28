import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Activity, Lock, Truck, AlertTriangle, Users, PackageCheck, Sparkles } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { usePartCommitments, useDraftReorderPOs } from '@/hooks/api/useLifecycle'

const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString('en-ZA', { day: '2-digit', month: 'short' }) : '—')

/** Lifts a SKU's live operational state into the catalog — allocations, inbound, reorder, demand. */
export function PartLiveCommitments({ partId }: { partId: string }) {
  const navigate = useNavigate()
  const { data, isLoading } = usePartCommitments(partId)
  const draft = useDraftReorderPOs()
  if (isLoading || !data) return null

  const onDraft = async () => {
    const res: any = await draft.mutateAsync({ partIds: [partId] })
    const po = res?.createdPurchaseOrders?.[0]
    toast.success(po ? `${po.poNumber} drafted to ${po.supplier}` : 'Draft PO created', { action: po ? { label: 'View PO', onClick: () => navigate(`/procurement/po/${po.id}`) } : undefined })
  }

  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><Activity className="h-4 w-4 text-primary" /> Live commitments</CardTitle></CardHeader>
      <CardContent className="space-y-2.5 text-sm">
        {data.isReorderCandidate && (
          <div className="flex items-center justify-between rounded-md border border-amber-500/30 bg-amber-500/5 px-3 py-2">
            <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400"><AlertTriangle className="h-4 w-4" />Reorder candidate — {data.shortBy} below reorder point ({data.available} available)</span>
            <Button size="sm" variant="outline" className="h-7 text-xs" disabled={draft.isPending} onClick={onDraft}><Sparkles className="mr-1 h-3 w-3" />Add to draft PO</Button>
          </div>
        )}
        {data.allocatedTotal > 0 && (
          <div className="flex items-start gap-2"><Lock className="mt-0.5 h-4 w-4 text-blue-500" /><span>{data.allocatedTotal} units allocated against open orders: {data.allocated.map((a: any, i: number) => (<span key={a.orderId}>{i > 0 && ', '}<Link to={`/orders/${a.orderId}`} className="text-primary hover:underline">{a.orderNumber}</Link></span>))}</span></div>
        )}
        {data.inboundTotal > 0 && (
          <div className="flex items-start gap-2"><Truck className="mt-0.5 h-4 w-4 text-cyan-500" /><span>{data.inboundTotal} units inbound: {data.inbound.map((p: any, i: number) => (<span key={p.poId}>{i > 0 && ', '}<Link to={`/procurement/po/${p.poId}`} className="text-primary hover:underline">{p.poNumber}</Link> (ETA {fmtDate(p.expectedAt)})</span>))}</span></div>
        )}
        {data.soldTo.length > 0 && (
          <div className="flex items-start gap-2"><Users className="mt-0.5 h-4 w-4 text-violet-500" /><span>Sold to {data.soldTo.length} account{data.soldTo.length !== 1 ? 's' : ''} in last 30 days: {data.soldTo.map((c: any, i: number) => (<span key={c.id}>{i > 0 && ', '}<Link to={`/accounts/${c.id}`} className="text-primary hover:underline">{c.name}</Link></span>))}</span></div>
        )}
        <div className="flex items-center gap-2 text-muted-foreground"><PackageCheck className="h-4 w-4" /><span>Last received {fmtDate(data.lastReceivedAt)}</span></div>
        {!data.isReorderCandidate && data.allocatedTotal === 0 && data.inboundTotal === 0 && data.soldTo.length === 0 && (
          <Badge variant="secondary">No open commitments — stock is free</Badge>
        )}
      </CardContent>
    </Card>
  )
}
