import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Boxes, Lock, Truck, AlertTriangle, Wallet, Layers, Sparkles } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api } from '@/lib/api'
import { useStockHealth, useStockMovements } from '@/hooks/api/useLifecycle'
import { formatCurrency } from '@/lib/currency'
import { cn } from '@/utils/cn'

const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString('en-ZA', { day: '2-digit', month: 'short' }) : '—')

function Tile({ icon: Icon, label, value, tone }: { icon: any; label: string; value: string; tone?: string }) {
  return (
    <Card>
      <CardContent className="pt-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
          <Icon className={cn('h-4 w-4', tone ?? 'text-primary')} />
        </div>
        <div className="mt-1.5 text-xl font-semibold tabular-nums">{value}</div>
      </CardContent>
    </Card>
  )
}

export default function InventoryDashboard() {
  const { data: health, isLoading } = useStockHealth()
  const { data: movements } = useStockMovements()
  const { data: reorder } = useQuery({
    queryKey: ['reorder-candidates'],
    queryFn: async () => (await api.get('/automotive/parts/reorder')).data.data?.parts ?? [],
  })

  return (
    <PageContainer variant="wide">
      <PageTitle
        title="Inventory"
        description="Stock health, replenishment & movement audit"
        actions={<Button variant="outline" size="sm" asChild><Link to="/inventory/reorder"><Sparkles className="mr-1.5 h-3.5 w-3.5" />Reorder workspace</Link></Button>}
      />
      {isLoading || !health ? (
        <Skeleton className="h-64" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">
            <Tile icon={Boxes} label="Available" value={`${health.totals.available}`} tone="text-emerald-500" />
            <Tile icon={Lock} label="Allocated" value={`${health.totals.allocated}`} tone="text-blue-500" />
            <Tile icon={Truck} label="In transit" value={`${health.totals.inTransit}`} tone="text-cyan-500" />
            <Tile icon={AlertTriangle} label="Below reorder" value={`${health.totals.belowReorder}`} tone="text-amber-500" />
            <Tile icon={Wallet} label="Stock value" value={formatCurrency(health.totals.stockValue)} />
            <Tile icon={Layers} label="SKUs" value={`${health.totals.skuCount}`} />
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Reorder candidates */}
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2 text-base"><AlertTriangle className="h-4 w-4 text-amber-500" /> Reorder candidates</CardTitle></CardHeader>
              <CardContent>
                <Table>
                  <TableHeader><TableRow><TableHead>SKU</TableHead><TableHead>Item</TableHead><TableHead className="text-right">On hand</TableHead><TableHead className="text-right">Reorder pt</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {(reorder ?? []).slice(0, 12).map((p: any) => (
                      <TableRow key={p.id}>
                        <TableCell className="font-mono text-xs">{p.partNumber}</TableCell>
                        <TableCell className="max-w-[14rem] truncate">{p.partName}</TableCell>
                        <TableCell className="text-right font-medium tabular-nums text-amber-500">{p.quantityOnHand}</TableCell>
                        <TableCell className="text-right tabular-nums text-muted-foreground">{p.minStockLevel}</TableCell>
                      </TableRow>
                    ))}
                    {(reorder ?? []).length === 0 && <TableRow><TableCell colSpan={4} className="py-6 text-center text-sm text-muted-foreground">All stock above reorder points.</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            {/* In-transit timeline */}
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Truck className="h-4 w-4 text-cyan-500" /> Inbound (in transit)</CardTitle></CardHeader>
              <CardContent>
                {health.inbound.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nothing inbound.</p>
                ) : (
                  <div className="space-y-2">
                    {health.inbound.map((b: any, i: number) => (
                      <div key={i} className="flex items-center justify-between rounded-lg border p-2.5 text-sm">
                        <div>
                          <div className="font-medium">{b.poNumber}</div>
                          <div className="text-xs text-muted-foreground">{b.supplier} · {b.units} units</div>
                        </div>
                        <Badge variant="secondary" className="text-xs">ETA {fmtDate(b.expectedAt)}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Movement audit log */}
          <Card className="mt-4">
            <CardHeader><CardTitle className="text-base">Stock movement audit log</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>SKU</TableHead><TableHead>Type</TableHead><TableHead className="text-right">Qty</TableHead><TableHead className="text-right">Balance</TableHead><TableHead>Reference</TableHead></TableRow></TableHeader>
                <TableBody>
                  {(movements ?? []).slice(0, 20).map((m: any) => (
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
            </CardContent>
          </Card>
        </>
      )}
    </PageContainer>
  )
}
