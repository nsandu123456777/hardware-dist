import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, FileText, FileSignature, ShieldCheck, ScrollText, Banknote, ShoppingCart, Receipt, CheckCircle2 } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useAccountFeed } from '@/hooks/api/useLifecycle'
import { formatCurrency } from '@/lib/currency'
import { cn } from '@/utils/cn'

const EVENT_ICON: Record<string, any> = { quote: FileText, order: ShoppingCart, invoice: Receipt, payment: Banknote, sla: ShieldCheck }
const EVENT_TONE: Record<string, string> = { quote: 'text-blue-500', order: 'text-violet-500', invoice: 'text-amber-500', payment: 'text-emerald-500', sla: 'text-cyan-500' }
const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString('en-ZA', { day: '2-digit', month: 'short', year: 'numeric' }) : '—')

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={cn('text-lg font-semibold tabular-nums', tone)}>{value}</div>
    </div>
  )
}

export default function AccountDetail() {
  const { id = '' } = useParams()
  const { data, isLoading } = useAccountFeed(id)

  if (isLoading || !data) {
    return <PageContainer><Skeleton className="h-8 w-48" /><Skeleton className="mt-4 h-96" /></PageContainer>
  }
  const { account, summary, documents, slaContracts, feed } = data

  return (
    <PageContainer>
      <Link to="/accounts" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Accounts
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">{account.name}</h1>
          <p className="text-sm text-muted-foreground">{account.legalName}{account.vatNumber ? ` · VAT ${account.vatNumber}` : ''}</p>
        </div>
        {account.territory && <Badge variant="secondary">{account.territory === 'AFRICA_IOI' ? 'Africa & IOI' : 'South Africa'}</Badge>}
      </div>

      {/* Summary */}
      <Card className="mt-4">
        <CardContent className="grid grid-cols-2 gap-4 pt-6 sm:grid-cols-4 lg:grid-cols-5">
          <Stat label="Outstanding" value={formatCurrency(summary.outstanding)} tone={summary.outstanding > 0 ? 'text-amber-500' : undefined} />
          <Stat label="Lifetime value" value={formatCurrency(summary.lifetimeValue)} tone="text-emerald-500" />
          <Stat label="Win rate" value={summary.winRate != null ? `${summary.winRate}%` : '—'} />
          <Stat label="Open orders" value={`${summary.openOrders}`} />
          <Stat label="Last activity" value={fmtDate(summary.lastActivity)} />
        </CardContent>
      </Card>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* History feed — hero */}
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><ScrollText className="h-4 w-4" /> History</CardTitle></CardHeader>
          <CardContent>
            {feed.length === 0 ? (
              <p className="text-sm text-muted-foreground">No activity yet.</p>
            ) : (
              <div className="relative space-y-4 before:absolute before:left-[15px] before:top-1 before:h-full before:w-px before:bg-border">
                {feed.map((e: any, i: number) => {
                  const Icon = EVENT_ICON[e.type] ?? FileText
                  const to =
                    e.type === 'order' && e.entityId ? `/orders/${e.entityId}`
                      : e.type === 'quote' && e.entityId ? `/billing/quotes/${e.entityId}`
                        : e.type === 'invoice' || e.type === 'payment' ? '/invoicing'
                          : null
                  const inner = (
                    <>
                      <span className={cn('z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border bg-card', EVENT_TONE[e.type])}><Icon className="h-4 w-4" /></span>
                      <div className="flex-1 pt-0.5">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium">{e.label}</span>
                          {e.amount ? <span className="text-sm tabular-nums">{formatCurrency(e.amount)}</span> : null}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span>{fmtDate(e.at)}</span>
                          {e.status && <Badge variant="secondary" className="text-[10px] capitalize">{e.status.replace(/_/g, ' ')}</Badge>}
                        </div>
                      </div>
                    </>
                  )
                  return to ? (
                    <Link key={i} to={to} className="relative -mx-1 flex gap-3 rounded-md px-1 transition-colors hover:bg-accent/40">{inner}</Link>
                  ) : (
                    <div key={i} className="relative flex gap-3 pl-0">{inner}</div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right rail: details, docs, SLA */}
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Account</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <Row label="Reg no." value={account.registrationNumber} />
              <Row label="Terms" value={account.creditTermsDays ? `${account.creditTermsDays} days` : '—'} />
              <Row label="Credit limit" value={account.creditLimit ? formatCurrency(account.creditLimit) : '—'} />
              <Row label="Billing" value={account.billingAddress} />
              <Row label="Delivery" value={account.deliveryAddress} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2 text-base"><FileSignature className="h-4 w-4" /> Documents</CardTitle></CardHeader>
            <CardContent className="space-y-1.5">
              {documents.length === 0 ? <p className="text-sm text-muted-foreground">None</p> : documents.map((d: any) => (
                <div key={d.id} className="flex items-center gap-2 text-sm"><FileText className="h-3.5 w-3.5 text-muted-foreground" /><span className="truncate">{d.name}</span></div>
              ))}
            </CardContent>
          </Card>
          {slaContracts.length > 0 && (
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2 text-base"><ShieldCheck className="h-4 w-4" /> SLA contracts</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {slaContracts.map((s: any) => (
                  <div key={s.id} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />{s.title}</span>
                    <span className="text-xs tabular-nums text-muted-foreground">{formatCurrency(s.annualValue)}/yr</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </PageContainer>
  )
}

function Row({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right">{value || '—'}</span>
    </div>
  )
}
