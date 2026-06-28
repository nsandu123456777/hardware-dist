import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Mail, Phone, Globe, MapPin, CreditCard, Clock, User, Package } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useSupplier } from '@/hooks/api/useLifecycle'
import { formatCurrency } from '@/lib/currency'
import { cn } from '@/utils/cn'

const PO_COLOR: Record<string, string> = {
  DRAFT: 'bg-gray-500/15 text-gray-500', SUBMITTED: 'bg-blue-500/15 text-blue-500', CONFIRMED: 'bg-violet-500/15 text-violet-500',
  PARTIALLY_RECEIVED: 'bg-amber-500/15 text-amber-500', RECEIVED: 'bg-emerald-500/15 text-emerald-500',
}
const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString('en-ZA', { day: '2-digit', month: 'short' }) : '—')

function Field({ icon: Icon, label, value }: { icon: any; label: string; value?: string | null }) {
  return (
    <div className="flex items-start gap-2">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0"><div className="text-xs text-muted-foreground">{label}</div><div className="truncate text-sm">{value || '—'}</div></div>
    </div>
  )
}

export default function SupplierDetail() {
  const { id = '' } = useParams()
  const { data, isLoading } = useSupplier(id)
  if (isLoading || !data) return <PageContainer><Skeleton className="h-8 w-48" /><Skeleton className="mt-4 h-96" /></PageContainer>
  const { supplier, scorecard, purchaseOrders, products } = data
  const good = (scorecard.onTimePct ?? 0) >= (supplier.onTimeTarget ?? 95)

  return (
    <PageContainer>
      <Link to="/procurement" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Procurement</Link>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">{supplier.name}</h1>
          <p className="text-sm text-muted-foreground">Brand partner · {supplier.code}</p>
        </div>
        <Badge variant="secondary">{supplier.currency}</Badge>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Contact + terms */}
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-base">Contact &amp; terms</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field icon={User} label="Contact person" value={supplier.contactPerson} />
            <Field icon={Mail} label="Email" value={supplier.email} />
            <Field icon={Phone} label="Phone" value={supplier.phone} />
            <Field icon={Globe} label="Website" value={supplier.website} />
            <Field icon={MapPin} label="Location" value={[supplier.city, supplier.country].filter(Boolean).join(', ')} />
            <Field icon={CreditCard} label="Payment terms" value={supplier.paymentTerms} />
            <Field icon={Clock} label="Default lead time" value={supplier.leadTimeDays ? `${supplier.leadTimeDays} days` : null} />
            <Field icon={CreditCard} label="Tax / VAT" value={supplier.taxNumber} />
          </CardContent>
        </Card>
        {/* Scorecard */}
        <Card>
          <CardHeader><CardTitle className="text-base">Scorecard</CardTitle></CardHeader>
          <CardContent>
            <div className="flex items-baseline justify-between"><span className="text-sm text-muted-foreground">On-time delivery</span><span className={cn('text-2xl font-semibold tabular-nums', good ? 'text-emerald-500' : 'text-amber-500')}>{scorecard.onTimePct ?? '—'}%</span></div>
            <div className="mt-2 h-1.5 rounded-full bg-muted"><div className={cn('h-1.5 rounded-full', good ? 'bg-emerald-500' : 'bg-amber-500')} style={{ width: `${scorecard.onTimePct ?? 0}%` }} /></div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
              <div><div className="font-semibold tabular-nums">{scorecard.avgLeadDays ?? '—'}d</div><div className="text-muted-foreground">avg lead</div></div>
              <div><div className="font-semibold tabular-nums">{scorecard.openPoCount}</div><div className="text-muted-foreground">open POs</div></div>
              <div><div className="font-semibold tabular-nums">{scorecard.receivedCount}</div><div className="text-muted-foreground">received</div></div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Purchase orders */}
        <Card>
          <CardHeader><CardTitle className="text-base">Purchase orders</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>PO</TableHead><TableHead>Status</TableHead><TableHead>ETA</TableHead><TableHead className="text-right">Total</TableHead></TableRow></TableHeader>
              <TableBody>
                {purchaseOrders.map((p: any) => (
                  <TableRow key={p.id}>
                    <TableCell><Link to={`/procurement/po/${p.id}`} className="font-medium hover:text-primary">{p.poNumber}</Link></TableCell>
                    <TableCell><Badge className={cn('text-[10px]', PO_COLOR[p.status])}>{p.status.replace(/_/g, ' ')}</Badge></TableCell>
                    <TableCell className="text-sm text-muted-foreground">{fmtDate(p.expectedAt)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatCurrency(p.totalAmount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        {/* Products supplied */}
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Package className="h-4 w-4" /> Products supplied</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>SKU</TableHead><TableHead>Item</TableHead><TableHead className="text-right">On hand</TableHead><TableHead className="text-right">Lead</TableHead></TableRow></TableHeader>
              <TableBody>
                {products.map((p: any) => (
                  <TableRow key={p.id}>
                    <TableCell><Link to={`/parts/${p.id}`} className="font-mono text-xs hover:text-primary">{p.partNumber}</Link></TableCell>
                    <TableCell className="max-w-[12rem] truncate">{p.partName}</TableCell>
                    <TableCell className="text-right tabular-nums">{p.quantityOnHand}</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">{p.leadTimeDays ?? '—'}d</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  )
}
