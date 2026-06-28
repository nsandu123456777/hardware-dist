import { Link } from 'react-router-dom'
import { ClipboardList, FileClock, Banknote } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useOrders, type OrderSummary } from '@/hooks/api/useLifecycle'
import { formatCurrency } from '@/lib/currency'
import { cn } from '@/utils/cn'

const COLUMNS: { key: string; label: string }[] = [
  { key: 'draft', label: 'Draft' },
  { key: 'partially_allocated', label: 'Partially Allocated' },
  { key: 'allocated', label: 'Allocated' },
  { key: 'picking', label: 'Picking' },
  { key: 'despatched', label: 'Despatched' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'closed', label: 'Closed' },
]

export default function Orders() {
  const { data: orders, isLoading } = useOrders()
  const grouped = (status: string) => (orders ?? []).filter((o) => o.status === status)

  return (
    <PageContainer variant="wide">
      {/* UI discipline: sidebar names the page — lead with the pipeline + workspaces */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Fulfilment pipeline — enquiry to despatch</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild><Link to="/orders/picking"><ClipboardList className="mr-1.5 h-3.5 w-3.5" />Picking &amp; despatch</Link></Button>
          <Button variant="outline" size="sm" asChild><Link to="/orders/quotations"><FileClock className="mr-1.5 h-3.5 w-3.5" />Quotations</Link></Button>
          <Button variant="outline" size="sm" asChild><Link to="/orders/aged-debtor"><Banknote className="mr-1.5 h-3.5 w-3.5" />Aged debtor</Link></Button>
        </div>
      </div>
      {isLoading ? (
        <div className="flex gap-4">
          {COLUMNS.map((c) => (
            <Skeleton key={c.key} className="h-64 w-72 shrink-0" />
          ))}
        </div>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {COLUMNS.map((col) => {
            const items = grouped(col.key)
            return (
              <div key={col.key} className="flex w-72 shrink-0 flex-col">
                <div className="mb-2 flex items-center justify-between px-1">
                  <span className="text-sm font-semibold">{col.label}</span>
                  <Badge variant="secondary" className="text-xs">{items.length}</Badge>
                </div>
                <div className="flex flex-col gap-2">
                  {items.map((o) => (
                    <OrderCard key={o.id} order={o} />
                  ))}
                  {items.length === 0 && (
                    <div className="rounded-lg border border-dashed border-border/60 py-6 text-center text-xs text-muted-foreground">
                      None
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </PageContainer>
  )
}

function OrderCard({ order }: { order: OrderSummary }) {
  return (
    <Link
      to={`/orders/${order.id}`}
      className={cn('block rounded-lg border bg-card p-3 transition-colors hover:border-primary/50 hover:bg-accent/40')}
    >
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">{order.orderNumber}</span>
        <span className="text-sm font-medium tabular-nums">{formatCurrency(order.total)}</span>
      </div>
      <div className="mt-1 truncate text-xs text-muted-foreground">{order.accountName}</div>
      <div className="mt-2 flex items-center gap-2">
        <span className="text-[11px] text-muted-foreground">{order.lineCount} line{order.lineCount !== 1 ? 's' : ''}</span>
        {order.backordered > 0 && (
          <Badge className="border-amber-500/30 bg-amber-500/10 text-[10px] text-amber-600 dark:text-amber-400">
            {order.backordered} backordered
          </Badge>
        )}
        {order.waybillNumber && <span className="ml-auto text-[10px] text-muted-foreground">{order.waybillNumber}</span>}
      </div>
    </Link>
  )
}
