import { Link } from 'react-router-dom'
import { ArrowLeft, Banknote } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAgedDebtor } from '@/hooks/api/useLifecycle'
import { formatCurrency } from '@/lib/currency'
import { cn } from '@/utils/cn'

export default function AgedDebtor() {
  const { data: aged, isLoading } = useAgedDebtor()
  const empty = !isLoading && (aged?.accounts ?? []).length === 0

  return (
    <PageContainer>
      <Link to="/orders" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Orders</Link>
      <PageTitle title="Aged debtor" description="Outstanding receivables by age" />
      {isLoading ? <Skeleton className="h-64" /> : empty ? (
        <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">No overdue invoices. This view shows 30/60/90 buckets when invoices age past their terms.</CardContent></Card>
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {(['current', 'd30', 'd60', 'd90'] as const).map((k) => (
              <Card key={k}><CardContent className="pt-6">
                <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{k === 'current' ? 'Current' : k === 'd30' ? '1–30 days' : k === 'd60' ? '31–60 days' : '60+ days'}</div>
                <div className={cn('mt-1 text-xl font-semibold tabular-nums', k === 'd90' && 'text-red-500')}>{formatCurrency(aged?.buckets[k] ?? 0)}</div>
              </CardContent></Card>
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
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </PageContainer>
  )
}
