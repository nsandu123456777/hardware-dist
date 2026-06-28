import { Link } from 'react-router-dom'
import { Clock, Trophy, AlertTriangle, Truck, Inbox, FileClock, PackageCheck, Banknote, LayoutDashboard, ArrowRight, CheckCircle2, Sparkles } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useToday } from '@/hooks/api/useLifecycle'
import { InsightsRail } from '@/components/lifecycle/InsightsRail'
import { formatCurrency } from '@/lib/currency'
import { cn } from '@/utils/cn'

const SOURCE_LABEL: Record<string, string> = { cold_rfq: 'Cold RFQ', outbound: 'Outbound', referral: 'Referral' }

const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString('en-ZA', { day: '2-digit', month: 'short' }) : '—')

function Kpi({ icon: Icon, label, value, tone }: { icon: any; label: string; value: string; tone?: string }) {
  return (
    <Card>
      <CardContent className="pt-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
          <Icon className={cn('h-4 w-4', tone ?? 'text-primary')} />
        </div>
        <div className="mt-1 text-xl font-semibold tabular-nums">{value}</div>
      </CardContent>
    </Card>
  )
}

function Section({ icon: Icon, title, count, children, empty }: { icon: any; title: string; count?: number; children: React.ReactNode; empty?: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Icon className="h-4 w-4 text-muted-foreground" /> {title}
          {count != null && <Badge variant="secondary" className="ml-auto">{count}</Badge>}
        </CardTitle>
      </CardHeader>
      <CardContent>{count === 0 ? <p className="text-sm text-muted-foreground">{empty}</p> : children}</CardContent>
    </Card>
  )
}

function Row({ to, primary, secondary, amount }: { to: string; primary: string; secondary?: string; amount?: number }) {
  return (
    <Link to={to} className="flex items-center justify-between rounded-md px-1 py-1.5 text-sm transition-colors hover:bg-accent/40">
      <div className="min-w-0">
        <div className="truncate font-medium">{primary}</div>
        {secondary && <div className="truncate text-xs text-muted-foreground">{secondary}</div>}
      </div>
      {amount != null ? <span className="ml-2 shrink-0 tabular-nums text-muted-foreground">{formatCurrency(amount)}</span> : <ArrowRight className="ml-2 h-4 w-4 shrink-0 text-muted-foreground" />}
    </Link>
  )
}

export default function Today() {
  const { data, isLoading } = useToday()

  return (
    <PageContainer>
      {/* UI discipline: sidebar already says "Today" — lead with the work, not a repeated title */}
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">What needs your attention today</p>
        <Button variant="outline" size="sm" asChild><Link to="/command-centre"><LayoutDashboard className="mr-1.5 h-4 w-4" />Command Centre</Link></Button>
      </div>
      {isLoading || !data ? (
        <Skeleton className="h-64" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Kpi icon={Clock} label="Quote turnaround" value={`${data.kpis.quoteTurnaroundDays}d`} tone="text-emerald-500" />
            <Kpi icon={Trophy} label="Win rate" value={`${data.kpis.winRatePct}%`} />
            <Kpi icon={AlertTriangle} label="Below reorder" value={`${data.kpis.itemsBelowReorder}`} tone="text-amber-500" />
            <Kpi icon={Truck} label="Supplier on-time" value={`${data.kpis.supplierOnTimePct}%`} tone="text-emerald-500" />
          </div>

          <InsightsRail className="mt-6" />

          {data.openEnquiries === 0 && data.staleQuotations.length === 0 && data.overdueInvoices.length === 0 && data.reorderCandidates.length === 0 && (
            <Card className="mt-6"><CardContent className="py-10 text-center text-sm text-muted-foreground"><CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-emerald-500" />You're caught up. Check back tomorrow.</CardContent></Card>
          )}

          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
            {data.newBusiness?.length > 0 && (
              <Section icon={Sparkles} title="New business" count={data.newBusiness.length}>
                {data.newBusiness.map((l: any) => (
                  <Row key={l.id} to={`/accounts/${l.id}`} primary={l.name} secondary={`${l.source ? SOURCE_LABEL[l.source] ?? l.source : 'Lead'}${l.ageDays != null ? ` · ${l.ageDays === 0 ? 'today' : `${l.ageDays}d ago`}` : ''}`} />
                ))}
              </Section>
            )}

            <Section icon={Inbox} title="Open enquiries" count={data.openEnquiries} empty="No open enquiries.">
              <Link to="/inbox" className="flex items-center justify-between rounded-md px-1 py-1.5 text-sm hover:bg-accent/40">
                <span>{data.openEnquiries} RFQ{data.openEnquiries !== 1 ? 's' : ''} in triage</span><ArrowRight className="h-4 w-4 text-muted-foreground" />
              </Link>
            </Section>

            <Section icon={FileClock} title="Stale quotations (>5 days)" count={data.staleQuotations.length} empty="No quotations awaiting follow-up.">
              {data.staleQuotations.map((q: any) => (
                <Row key={q.id} to={`/billing/quotes/${q.id}`} primary={`${q.quoteNumber} · ${q.account}`} secondary={`${q.ageDays} days old`} amount={q.total} />
              ))}
            </Section>

            <Section icon={Banknote} title="Overdue invoices" count={data.overdueInvoices.length} empty="No overdue invoices.">
              {data.overdueInvoices.map((i: any) => (
                <Row key={i.id} to={i.sourceOrderId ? `/orders/${i.sourceOrderId}` : '/invoicing'} primary={`${i.invoiceNumber} · ${i.account}`} secondary={`${i.ageDays} days overdue`} amount={i.total} />
              ))}
            </Section>

            <Section icon={AlertTriangle} title="Reorder candidates" count={data.reorderCandidates.length} empty="No items below reorder right now.">
              {data.reorderCandidates.map((p: any) => (
                <Row key={p.id} to={`/parts/${p.id}`} primary={`${p.partNumber} — ${p.partName}`} secondary={`${p.onHand} available · reorder at ${p.minStock}`} />
              ))}
            </Section>

            {data.expectedReceipts.length > 0 && (
              <Section icon={PackageCheck} title="Expected PO receipts (next 7 days)" count={data.expectedReceipts.length}>
                {data.expectedReceipts.map((p: any) => (
                  <Row key={p.id} to={`/procurement/po/${p.id}`} primary={`${p.poNumber} · ${p.supplier}`} secondary={`ETA ${fmtDate(p.expectedAt)}`} />
                ))}
              </Section>
            )}
          </div>
        </>
      )}
    </PageContainer>
  )
}
