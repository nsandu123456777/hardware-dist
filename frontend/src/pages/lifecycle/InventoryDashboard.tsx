import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Boxes, Lock, Truck, Wallet, AlertTriangle, ArrowRight } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useParts } from '@/hooks/api/useParts'
import { useStockHealth, useStockMovements } from '@/hooks/api/useLifecycle'
import { formatCurrency } from '@/lib/currency'
import { cn } from '@/utils/cn'

const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString('en-ZA', { day: '2-digit', month: 'short' }) : '—')

function Tile({ icon: Icon, label, value, tone }: { icon: any; label: string; value: string; tone?: string }) {
  return (
    <Card><CardContent className="pt-5">
      <div className="flex items-center justify-between"><span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</span><Icon className={cn('h-4 w-4', tone ?? 'text-primary')} /></div>
      <div className="mt-1.5 text-xl font-semibold tabular-nums">{value}</div>
    </CardContent></Card>
  )
}

function stockStatus(available: number, minStock: number) {
  if (available <= 0) return { label: 'Out of stock', tone: 'bg-red-500/15 text-red-500' }
  if (minStock > 0 && available <= minStock) return { label: 'Low', tone: 'bg-amber-500/15 text-amber-500' }
  return { label: 'In stock', tone: 'bg-emerald-500/15 text-emerald-500' }
}

export default function InventoryDashboard() {
  const [tab, setTab] = useState<'stock' | 'inbound' | 'movements'>('stock')
  const { data: health, isLoading } = useStockHealth()
  const { data: partsResp } = useParts({ limit: 100 })
  const { data: movements } = useStockMovements()
  const parts = (partsResp?.data ?? []) as any[]
  const inboundUnits = (health?.inbound ?? []).reduce((s: number, b: any) => s + (b.units ?? 0), 0)

  return (
    <PageContainer>
      {/* UI discipline: sidebar names the page — compact strip carries action */}
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Stock levels, replenishment &amp; movement history</p>
        <Button asChild><Link to="/inventory/reorder"><AlertTriangle className="mr-1.5 h-4 w-4" />Reorder</Link></Button>
      </div>
      {isLoading || !health ? (
        <Skeleton className="h-64" />
      ) : (
        <>
          {/* Health tiles */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Tile icon={Boxes} label="Available" value={`${health.totals.available}`} tone="text-emerald-500" />
            <Tile icon={Lock} label="Allocated" value={`${health.totals.allocated}`} tone="text-blue-500" />
            <Tile icon={Truck} label="In transit" value={`${health.totals.inTransit || inboundUnits}`} tone="text-cyan-500" />
            <Tile icon={Wallet} label="Stock value" value={formatCurrency(health.totals.stockValue)} />
          </div>

          {/* Reorder callout */}
          {health.totals.belowReorder > 0 && (
            <Link to="/inventory/reorder" className="mt-4 flex items-center gap-3 rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-3 transition-colors hover:bg-amber-500/10">
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-500" />
              <div className="flex-1"><div className="font-medium text-amber-600 dark:text-amber-400">{health.totals.belowReorder} SKUs are below their reorder point</div><div className="text-xs text-muted-foreground">Review and draft purchase orders to replenish.</div></div>
              <span className="flex items-center gap-1 text-sm font-medium text-amber-600 dark:text-amber-400">Reorder <ArrowRight className="h-4 w-4" /></span>
            </Link>
          )}

          {/* Tabs */}
          <div className="mb-4 mt-6 inline-flex rounded-lg border p-0.5 text-sm">
            {(['stock', 'inbound', 'movements'] as const).map((t) => (
              <button key={t} onClick={() => setTab(t)} className={cn('rounded-md px-3 py-1.5 capitalize', tab === t ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>
                {t === 'stock' ? 'Stock on hand' : t === 'inbound' ? `Inbound (${health.inbound.length})` : 'Movements'}
              </button>
            ))}
          </div>

          {tab === 'stock' && (
            <Card><CardContent className="pt-5">
              <Table>
                <TableHeader><TableRow><TableHead>SKU</TableHead><TableHead>Item</TableHead><TableHead className="text-right">Available</TableHead><TableHead className="text-right">Allocated</TableHead><TableHead className="text-right">On order</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
                <TableBody>
                  {parts.map((p) => {
                    const available = p.quantityAvailable ?? p.quantityOnHand - p.quantityReserved
                    const st = stockStatus(available, p.minStockLevel)
                    return (
                      <TableRow key={p.id}>
                        <TableCell><Link to={`/parts/${p.id}`} className="font-mono text-xs hover:text-primary">{p.partNumber}</Link></TableCell>
                        <TableCell className="max-w-[20rem] truncate">{p.partName}</TableCell>
                        <TableCell className={cn('text-right font-medium tabular-nums', available <= p.minStockLevel && 'text-amber-500')}>{available}</TableCell>
                        <TableCell className="text-right tabular-nums text-muted-foreground">{p.quantityReserved || '—'}</TableCell>
                        <TableCell className="text-right tabular-nums text-muted-foreground">{p.quantityOnOrder || '—'}</TableCell>
                        <TableCell><Badge className={cn('text-[10px]', st.tone)}>{st.label}</Badge></TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </CardContent></Card>
          )}

          {tab === 'inbound' && (
            <Card><CardContent className="pt-5">
              {health.inbound.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">Nothing inbound. POs in transit appear here with their ETA.</p> : (
                <div className="space-y-2">
                  {health.inbound.map((b: any, i: number) => (
                    <Link key={i} to="/procurement" className="flex items-center justify-between rounded-lg border p-3 text-sm transition-colors hover:border-primary/50">
                      <div><div className="font-medium">{b.poNumber}</div><div className="text-xs text-muted-foreground">{b.supplier} · {b.units} units</div></div>
                      <Badge variant="secondary" className="text-xs">ETA {fmtDate(b.expectedAt)}</Badge>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent></Card>
          )}

          {tab === 'movements' && (
            <Card><CardContent className="pt-5">
              <Table>
                <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>SKU</TableHead><TableHead>Type</TableHead><TableHead className="text-right">Qty</TableHead><TableHead className="text-right">Balance</TableHead><TableHead>Reference</TableHead></TableRow></TableHeader>
                <TableBody>
                  {(movements ?? []).slice(0, 25).map((m: any) => (
                    <TableRow key={m.id}>
                      <TableCell className="text-sm text-muted-foreground">{fmtDate(m.at)}</TableCell>
                      <TableCell className="font-mono text-xs">{m.partNumber}</TableCell>
                      <TableCell><Badge variant="secondary" className="text-[10px]">{m.type}</Badge></TableCell>
                      <TableCell className={cn('text-right tabular-nums', m.quantity < 0 ? 'text-red-500' : 'text-emerald-500')}>{m.quantity > 0 ? `+${m.quantity}` : m.quantity}</TableCell>
                      <TableCell className="text-right tabular-nums">{m.balanceAfter}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{m.referenceType ?? '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent></Card>
          )}
        </>
      )}
    </PageContainer>
  )
}
