import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ArrowLeft, Sparkles, AlertTriangle } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api } from '@/lib/api'
import { useDraftReorderPOs } from '@/hooks/api/useLifecycle'

export default function ReorderWorkspace() {
  const navigate = useNavigate()
  const { data: parts, isLoading } = useQuery({
    queryKey: ['reorder-candidates'],
    queryFn: async () => ((await api.get('/automotive/parts/reorder')).data.data?.parts ?? []) as any[],
  })
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const draft = useDraftReorderPOs()

  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
  const all = (parts ?? []).map((p) => p.id)
  const allSelected = all.length > 0 && all.every((id) => selected.has(id))

  const onDraft = async () => {
    const res: any = await draft.mutateAsync({ partIds: [...selected] })
    const pos = res?.createdPurchaseOrders ?? []
    setSelected(new Set())
    toast.success(`${pos.length} draft PO${pos.length !== 1 ? 's' : ''} created`, {
      description: `Grouped by supplier: ${pos.map((p: any) => `${p.poNumber} (${p.supplier})`).join(', ')}.`,
      action: { label: 'Open Procurement', onClick: () => navigate('/procurement') },
    })
  }

  return (
    <PageContainer>
      <Link to="/inventory" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Inventory</Link>
      <PageTitle
        title="Reorder workspace"
        description="Select items below reorder point and draft purchase orders"
        actions={<Button disabled={selected.size === 0 || draft.isPending} onClick={onDraft}><Sparkles className="mr-1.5 h-4 w-4" />Draft POs ({selected.size})</Button>}
      />
      {isLoading ? (
        <Skeleton className="h-64" />
      ) : (parts ?? []).length === 0 ? (
        <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">No items below reorder right now. Items appear here when available stock falls below the reorder point.</CardContent></Card>
      ) : (
        <Card>
          <CardContent className="pt-5">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8"><Checkbox checked={allSelected} onCheckedChange={(c) => setSelected(c ? new Set(all) : new Set())} /></TableHead>
                  <TableHead>SKU</TableHead><TableHead>Item</TableHead><TableHead>Supplier</TableHead>
                  <TableHead className="text-right">Available</TableHead><TableHead className="text-right">Reorder pt</TableHead><TableHead className="text-right">Reorder qty</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(parts ?? []).map((p) => (
                  <TableRow key={p.id} className="cursor-pointer" onClick={() => toggle(p.id)}>
                    <TableCell onClick={(e) => e.stopPropagation()}><Checkbox checked={selected.has(p.id)} onCheckedChange={() => toggle(p.id)} /></TableCell>
                    <TableCell className="font-mono text-xs">{p.partNumber}</TableCell>
                    <TableCell className="max-w-[16rem] truncate">{p.partName}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{p.primarySupplier?.name ?? '—'}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums text-amber-500"><AlertTriangle className="mr-1 inline h-3 w-3" />{p.quantityOnHand}</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">{p.minStockLevel}</TableCell>
                    <TableCell className="text-right tabular-nums">{p.reorderQuantity ?? '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </PageContainer>
  )
}
