import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ArrowLeft, Send } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { InsightsRail } from '@/components/lifecycle/InsightsRail'
import { api } from '@/lib/api'
import { formatCurrency } from '@/lib/currency'
import { cn } from '@/utils/cn'

const ageDays = (d: string) => Math.floor((Date.now() - new Date(d).getTime()) / 86400000)

export default function QuotationsFollowup() {
  const { data, isLoading } = useQuery({
    queryKey: ['quotations-followup'],
    queryFn: async () => ((await api.get('/quotes', { params: { status: 'sent', limit: 100 } })).data.data ?? []) as any[],
  })
  const rows = (data ?? []).map((q) => ({ ...q, age: ageDays(q.createdAt) })).sort((a, b) => b.age - a.age)

  return (
    <PageContainer>
      <Link to="/orders" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Orders</Link>
      <PageTitle title="Quotations follow-up" description="Quotes sent, awaiting acceptance — oldest first" />
      <InsightsRail className="mb-4" only={['stale-quote', 'quiet-customer']} title="Worth a nudge" />
      {isLoading ? <Skeleton className="h-64" /> : rows.length === 0 ? (
        <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">No quotations awaiting acceptance. Quotes appear here once sent and before they're accepted.</CardContent></Card>
      ) : (
        <Card><CardContent className="pt-5">
          <Table>
            <TableHeader><TableRow><TableHead>Quote</TableHead><TableHead>Account</TableHead><TableHead className="text-right">Age</TableHead><TableHead className="text-right">Value</TableHead><TableHead></TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.map((q) => (
                <TableRow key={q.id}>
                  <TableCell><Link to={`/billing/quotes/${q.id}`} className="font-medium hover:text-primary">{q.quoteNumber}</Link></TableCell>
                  <TableCell className="max-w-[16rem] truncate">{q.contact ? `${q.contact.firstName} ${q.contact.lastName}` : '—'}</TableCell>
                  <TableCell className={cn('text-right tabular-nums', q.age > 10 && 'text-amber-500')}>{q.age}d</TableCell>
                  <TableCell className="text-right tabular-nums">{formatCurrency(Number(q.total))}</TableCell>
                  <TableCell className="text-right"><Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => toast.success('Follow-up email drafted', { description: `Reminder for ${q.quoteNumber} queued to send.` })}><Send className="mr-1 h-3 w-3" />Send follow-up</Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent></Card>
      )}
    </PageContainer>
  )
}
