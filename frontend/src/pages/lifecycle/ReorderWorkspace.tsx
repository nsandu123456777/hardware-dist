import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ArrowLeft, Sparkles, AlertTriangle, Factory } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'
import { formatCurrency } from '@/lib/currency'
import { useDraftReorderPOs } from '@/hooks/api/useLifecycle'
import { InsightsRail } from '@/components/lifecycle/InsightsRail'

const USD_ZAR = 18.65

export default function ReorderWorkspace() {
  const navigate = useNavigate()
  const { data: parts, isLoading } = useQuery({
    queryKey: ['reorder-candidates'],
    queryFn: async () => ((await api.get('/automotive/parts/reorder')).data.data?.parts ?? []) as any[],
  })
  const draft = useDraftReorderPOs()
  const [selected, setSelected] = useState<Set<string>>(new Set())

  // initialise selection to everything once loaded
  const groups = useMemo(() => {
    const m = new Map<string, { supplier: string; items: any[] }>()
    for (const p of parts ?? []) {
      const key = p.primarySupplier?.id ?? 'none'
      if (!m.has(key)) m.set(key, { supplier: p.primarySupplier?.name ?? 'No supplier', items: [] })
      m.get(key)!.items.push(p)
    }
    return [...m.values()].sort((a, b) => b.items.length - a.items.length)
  }, [parts])

  const allIds = (parts ?? []).map((p) => p.id)
  const initRef = useRef(false)
  useEffect(() => { if (!initRef.current && allIds.length) { setSelected(new Set(allIds)); initRef.current = true } }, [parts]) // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
  const reorderQty = (p: any) => p.reorderQuantity ?? Math.max(1, p.minStockLevel - p.quantityOnHand)
  const estCost = (p: any) => (Number(p.costPrice ?? 0) / USD_ZAR) * reorderQty(p) * USD_ZAR * 1.15

  const doDraft = async (ids: string[]) => {
    if (ids.length === 0) return
    const res: any = await draft.mutateAsync({ partIds: ids })
    const pos = res?.createdPurchaseOrders ?? []
    setSelected((s) => { const n = new Set(s); ids.forEach((i) => n.delete(i)); return n })
    toast.success(`${pos.length} draft PO${pos.length !== 1 ? 's' : ''} created`, {
      description: pos.map((p: any) => `${p.poNumber} → ${p.supplier}`).join(', '),
      action: { label: 'Open Procurement', onClick: () => navigate('/procurement') },
    })
  }

  const selectedCount = (parts ?? []).filter((p) => selected.has(p.id)).length

  return (
    <PageContainer>
      <Link to="/inventory" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Inventory</Link>
      <PageTitle
        title="Reorder"
        description="Items below reorder point, grouped by supplier — each group becomes one purchase order"
        actions={<Button disabled={selectedCount === 0 || draft.isPending} onClick={() => doDraft([...selected])}><Sparkles className="mr-1.5 h-4 w-4" />Draft all POs ({selectedCount})</Button>}
      />
      <InsightsRail className="mb-4" only={['accelerating-drawdown', 'slipping-supplier']} title="Replenishment signals" />
      {isLoading ? (
        <Skeleton className="h-64" />
      ) : groups.length === 0 ? (
        <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">No items below reorder right now. Items appear here when available stock falls below the reorder point.</CardContent></Card>
      ) : (
        <div className="space-y-4">
          {groups.map((g) => {
            const ids = g.items.map((p) => p.id)
            const groupSel = g.items.filter((p) => selected.has(p.id))
            const groupTotal = groupSel.reduce((s, p) => s + estCost(p), 0)
            return (
              <Card key={g.supplier}>
                <div className="flex items-center justify-between border-b px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary"><Factory className="h-4 w-4" /></span>
                    <div><h3 className="text-sm font-semibold">{g.supplier}</h3><p className="text-xs text-muted-foreground">{groupSel.length} of {g.items.length} item{g.items.length !== 1 ? 's' : ''} · est. {formatCurrency(groupTotal)} landed</p></div>
                  </div>
                  <Button size="sm" variant="outline" disabled={groupSel.length === 0 || draft.isPending} onClick={() => doDraft(groupSel.map((p) => p.id))}><Sparkles className="mr-1.5 h-3.5 w-3.5" />Draft PO</Button>
                </div>
                <CardContent className="p-0">
                  {g.items.map((p) => (
                    <label key={p.id} className="flex cursor-pointer items-center gap-3 border-b px-4 py-2.5 last:border-0 hover:bg-accent/30">
                      <Checkbox checked={selected.has(p.id)} onCheckedChange={() => toggle(p.id)} />
                      <Link to={`/parts/${p.id}`} onClick={(e) => e.stopPropagation()} className="w-40 shrink-0 font-mono text-xs hover:text-primary">{p.partNumber}</Link>
                      <span className="min-w-0 flex-1 truncate text-sm">{p.partName}</span>
                      <span className="flex w-24 shrink-0 items-center justify-end gap-1 text-sm font-medium text-amber-500"><AlertTriangle className="h-3 w-3" />{p.quantityOnHand} left</span>
                      <span className="w-28 shrink-0 text-right text-sm"><Badge variant="secondary" className="text-[10px]">order {reorderQty(p)}</Badge></span>
                    </label>
                  ))}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </PageContainer>
  )
}
