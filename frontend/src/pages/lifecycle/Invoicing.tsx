import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Banknote, CheckCircle2 } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatCurrency } from '@/lib/currency'
import { cn } from '@/utils/cn'
import { useLifecycleInvoices, useAgedDebtor, usePayInvoice } from '@/hooks/api/useLifecycle'

const INV_COLOR: Record<string, string> = {
  paid: 'bg-emerald-500/15 text-emerald-500',
  sent: 'bg-blue-500/15 text-blue-500',
  overdue: 'bg-red-500/15 text-red-500',
  partially_paid: 'bg-amber-500/15 text-amber-500',
  draft: 'bg-gray-500/15 text-gray-500',
}
const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString('en-ZA', { day: '2-digit', month: 'short' }) : '—')

export default function Invoicing() {
  const [tab, setTab] = useState<'invoices' | 'aged'>('invoices')
  const { data: invoices, isLoading } = useLifecycleInvoices()
  const { data: aged } = useAgedDebtor()
  const pay = usePayInvoice()

  const onPay = async (id: string, num: string) => { await pay.mutateAsync({ id }); toast.success(`Payment recorded — ${num} marked paid`) }

  return (
    <PageContainer variant="wide">
      <PageTitle title="Invoicing" description="Accounts receivable & collections" />
      <div className="mb-4 inline-flex rounded-lg border p-0.5 text-sm">
        {(['invoices', 'aged'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={cn('rounded-md px-3 py-1.5', tab === t ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>
            {t === 'invoices' ? 'Invoices' : 'Aged debtor'}
          </button>
        ))}
      </div>

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : tab === 'invoices' ? (
        <Card>
          <CardContent className="pt-6">
            <Table>
              <TableHeader>
                <TableRow><TableHead>Invoice</TableHead><TableHead>Account</TableHead><TableHead>Status</TableHead><TableHead>Issued</TableHead><TableHead>Due</TableHead><TableHead className="text-right">Total</TableHead><TableHead className="text-right">Due</TableHead><TableHead></TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {(invoices ?? []).map((i: any) => (
                  <TableRow key={i.id}>
                    <TableCell className="font-medium">
                      {i.sourceOrderId ? <Link to={`/orders/${i.sourceOrderId}`} className="hover:text-primary">{i.invoiceNumber}</Link> : i.invoiceNumber}
                      {i.glPostedAt && <span className="ml-1.5 text-[10px] text-emerald-500">● GL</span>}
                    </TableCell>
                    <TableCell className="max-w-[16rem] truncate">
                      {i.contactId ? <Link to={`/accounts/${i.contactId}`} className="hover:text-primary">{i.billingName}</Link> : i.billingName}
                    </TableCell>
                    <TableCell><Badge className={cn('capitalize', INV_COLOR[i.status])}>{i.status.replace(/_/g, ' ')}</Badge></TableCell>
                    <TableCell className="text-sm text-muted-foreground">{fmtDate(i.issueDate)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{fmtDate(i.dueDate)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatCurrency(i.total)}</TableCell>
                    <TableCell className="text-right tabular-nums">{i.amountDue > 0 ? formatCurrency(i.amountDue) : '—'}</TableCell>
                    <TableCell className="text-right">
                      {i.status !== 'paid' && (
                        <Button size="sm" variant="outline" className="h-7 text-xs" disabled={pay.isPending} onClick={() => onPay(i.id, i.invoiceNumber)}>
                          <CheckCircle2 className="mr-1 h-3 w-3" />Record payment
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {(['current', 'd30', 'd60', 'd90'] as const).map((k) => (
              <Card key={k}>
                <CardContent className="pt-6">
                  <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{k === 'current' ? 'Current' : k === 'd30' ? '1–30 days' : k === 'd60' ? '31–60 days' : '60+ days'}</div>
                  <div className={cn('mt-1 text-xl font-semibold tabular-nums', k === 'd90' && 'text-red-500')}>{formatCurrency(aged?.buckets[k] ?? 0)}</div>
                </CardContent>
              </Card>
            ))}
          </div>
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Banknote className="h-4 w-4" /> Outstanding by account</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <TableHeader><TableRow><TableHead>Account</TableHead><TableHead className="text-right">Current</TableHead><TableHead className="text-right">1–30</TableHead><TableHead className="text-right">31–60</TableHead><TableHead className="text-right">60+</TableHead><TableHead className="text-right">Total</TableHead></TableRow></TableHeader>
                <TableBody>
                  {(aged?.accounts ?? []).map((a: any, i: number) => (
                    <TableRow key={i}>
                      <TableCell className="max-w-[18rem] truncate font-medium">{a.name}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatCurrency(a.current)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatCurrency(a.d30)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatCurrency(a.d60)}</TableCell>
                      <TableCell className={cn('text-right tabular-nums', a.d90 > 0 && 'text-red-500')}>{formatCurrency(a.d90)}</TableCell>
                      <TableCell className="text-right font-medium tabular-nums">{formatCurrency(a.total)}</TableCell>
                    </TableRow>
                  ))}
                  {(aged?.accounts ?? []).length === 0 && <TableRow><TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">Nothing outstanding.</TableCell></TableRow>}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </PageContainer>
  )
}
