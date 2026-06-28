import { useState } from 'react'
import { Link } from 'react-router-dom'
import { LifeBuoy, ShieldCheck, CalendarClock, Wrench, ArrowRight, CheckCircle2, Circle, Dot } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { formatCurrency } from '@/lib/currency'
import { cn } from '@/utils/cn'
import { useServiceOverview, type ServiceTicket, type ServiceContract } from '@/hooks/api/useLifecycle'

const PRIORITY: Record<string, string> = {
  Critical: 'bg-red-500/15 text-red-500', High: 'bg-amber-500/15 text-amber-600', Normal: 'bg-blue-500/15 text-blue-500',
}
const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString('en-ZA', { day: '2-digit', month: 'short', year: 'numeric' }) : '—')
const fmtShort = (d?: string | null) => (d ? new Date(d).toLocaleDateString('en-ZA', { day: '2-digit', month: 'short' }) : '—')

function Stage4Tag() {
  return <Badge className="ml-2 border-primary/30 bg-primary/10 text-[9px] text-primary">Stage 4</Badge>
}

function TicketDrawer({ ticket, onClose }: { ticket: ServiceTicket | null; onClose: () => void }) {
  return (
    <Sheet open={!!ticket} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        {ticket && (
          <div className="space-y-5">
            <div>
              <div className="flex items-center gap-2"><Badge className={cn('text-[10px]', PRIORITY[ticket.priority])}>{ticket.priority}</Badge><span className="text-xs text-muted-foreground">{ticket.kind}</span></div>
              <h2 className="mt-1.5 text-lg font-semibold leading-tight">{ticket.subject}</h2>
              <p className="mt-1 text-xs text-muted-foreground">{ticket.id} · {ticket.account} · opened {fmtShort(ticket.opened)}</p>
            </div>

            <div className="rounded-lg border p-3 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Serial</span><span className="font-mono text-xs">{ticket.serialNumber}</span></div>
              <div className="mt-1 flex justify-between"><span className="text-muted-foreground">Part</span><span className="font-mono text-xs">{ticket.partNumber}</span></div>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Workflow</h3>
              <ol className="space-y-1.5">
                {ticket.stages.map((s, i) => {
                  const done = i < ticket.stageIndex, current = i === ticket.stageIndex
                  return (
                    <li key={s} className="flex items-center gap-2 text-sm">
                      {done ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : current ? <Dot className="h-4 w-4 text-primary" /> : <Circle className="h-4 w-4 text-muted-foreground/40" />}
                      <span className={cn(current && 'font-medium', !done && !current && 'text-muted-foreground')}>{s}</span>
                      {current && <Badge variant="secondary" className="ml-auto text-[10px]">current</Badge>}
                    </li>
                  )
                })}
              </ol>
            </div>

            <div className="space-y-2 border-t pt-4">
              <p className="text-xs text-muted-foreground">Ticket actions land in Stage 4 — the workflow above is illustrative for the demo.</p>
              <Button disabled className="w-full justify-start" variant="outline">Advance stage<Stage4Tag /></Button>
              <Button disabled className="w-full justify-start" variant="outline">Order replacement part<Stage4Tag /></Button>
              <Button disabled className="w-full justify-start" variant="outline">Close ticket<Stage4Tag /></Button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

function ContractDrawer({ contract, onClose }: { contract: ServiceContract | null; onClose: () => void }) {
  return (
    <Sheet open={!!contract} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        {contract && (
          <div className="space-y-5">
            <div>
              <Badge className={cn('text-[10px]', contract.status === 'active' ? 'bg-emerald-500/15 text-emerald-500' : 'bg-muted text-muted-foreground')}>{contract.status}</Badge>
              <h2 className="mt-1.5 text-lg font-semibold leading-tight">{contract.title}</h2>
              <p className="mt-1 text-xs text-muted-foreground">{contract.contractNumber} · <Link to={`/accounts/${contract.contactId}`} className="hover:text-primary">{contract.account}</Link></p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg border p-3"><div className="text-xs text-muted-foreground">Response tier</div><div className="mt-0.5 font-medium">{contract.responseTier}</div></div>
              <div className="rounded-lg border p-3"><div className="text-xs text-muted-foreground">Annual value</div><div className="mt-0.5 font-medium tabular-nums">{formatCurrency(contract.annualValue)}</div></div>
              <div className="rounded-lg border p-3"><div className="text-xs text-muted-foreground">Started</div><div className="mt-0.5 font-medium">{fmtDate(contract.startDate)}</div></div>
              <div className={cn('rounded-lg border p-3', contract.renewalInDays <= 90 && 'border-amber-500/30 bg-amber-500/5')}>
                <div className="text-xs text-muted-foreground">Renews</div><div className="mt-0.5 font-medium">{fmtDate(contract.endDate)}<span className="ml-1 text-xs text-muted-foreground">({contract.renewalInDays}d)</span></div>
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Covered serials</h3>
              <div className="space-y-1.5">
                {contract.coveredSerials.length === 0 ? <p className="text-sm text-muted-foreground">No serials linked.</p> : contract.coveredSerials.map((s) => (
                  <div key={s.serialNumber} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
                    <span className="font-mono text-xs">{s.serialNumber}</span>
                    <span className="text-xs text-muted-foreground">{s.partNumber}</span>
                    <Badge variant="secondary" className="text-[10px]">{s.state.replace(/_/g, ' ')}</Badge>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-blue-500/20 bg-blue-500/5 p-3 text-sm">
              <div className="flex items-center gap-1.5 text-xs font-medium text-blue-500"><ShieldCheck className="h-3.5 w-3.5" />Replacement-stock obligation</div>
              <p className="mt-1 text-muted-foreground">{contract.replacementObligation}</p>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

export default function Service() {
  const [tab, setTab] = useState<'tickets' | 'contracts'>('tickets')
  const [ticket, setTicket] = useState<ServiceTicket | null>(null)
  const [contract, setContract] = useState<ServiceContract | null>(null)
  const { data, isLoading } = useServiceOverview()

  return (
    <PageContainer>
      <div className="mb-4 flex items-center gap-3">
        <div className="inline-flex rounded-lg border p-0.5 text-sm">
          {(['tickets', 'contracts'] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={cn('flex items-center gap-1.5 rounded-md px-3 py-1.5 capitalize', tab === t ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>
              {t === 'tickets' ? <Wrench className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}{t}
              <span className={cn('rounded px-1 text-[10px] tabular-nums', tab === t ? 'bg-primary-foreground/20' : 'bg-muted')}>{t === 'tickets' ? data?.tickets.length ?? 0 : data?.contracts.length ?? 0}</span>
            </button>
          ))}
        </div>
        <span className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground"><LifeBuoy className="h-3.5 w-3.5" />Full ticket workflow ships in Stage 4</span>
      </div>

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : tab === 'tickets' ? (
        <div className="space-y-2">
          {(data?.tickets ?? []).map((t) => (
            <button key={t.id} onClick={() => setTicket(t)} className="flex w-full items-center gap-4 rounded-lg border bg-card px-4 py-3 text-left transition-colors hover:border-primary/50">
              <Badge className={cn('shrink-0 text-[10px]', PRIORITY[t.priority])}>{t.priority}</Badge>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{t.subject}</div>
                <div className="truncate text-xs text-muted-foreground">{t.id} · {t.kind} · {t.account}</div>
              </div>
              <div className="hidden shrink-0 items-center gap-2 sm:flex">
                <Badge variant="secondary" className="text-[10px]">{t.stage}</Badge>
                <span className="text-xs text-muted-foreground">opened {fmtShort(t.opened)}</span>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </button>
          ))}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Renewal calendar — next 90 days */}
          <Card>
            <div className="flex items-center justify-between border-b px-4 py-3">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold"><CalendarClock className="h-4 w-4 text-amber-500" />Renewals — next 90 days</h3>
              <Badge variant="secondary">{data?.renewals.length ?? 0}</Badge>
            </div>
            {(data?.renewals.length ?? 0) === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-muted-foreground">No contracts up for renewal in the next 90 days.</p>
            ) : (
              <div>
                {data!.renewals.map((c) => (
                  <button key={c.id} onClick={() => setContract(c)} className="flex w-full items-center gap-4 border-b px-4 py-2.5 text-left text-sm last:border-0 hover:bg-accent/30">
                    <span className="w-16 shrink-0 text-xs font-medium text-amber-600">{c.renewalInDays}d</span>
                    <span className="min-w-0 flex-1 truncate font-medium">{c.account}</span>
                    <span className="hidden truncate text-xs text-muted-foreground sm:block">{c.responseTier}</span>
                    <span className="w-24 shrink-0 text-right tabular-nums">{formatCurrency(c.annualValue)}</span>
                    <span className="w-20 shrink-0 text-right text-xs text-muted-foreground">{fmtShort(c.endDate)}</span>
                  </button>
                ))}
              </div>
            )}
          </Card>

          {/* All contracts */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {(data?.contracts ?? []).map((c) => (
              <button key={c.id} onClick={() => setContract(c)} className="rounded-lg border bg-card p-4 text-left transition-colors hover:border-primary/50">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-semibold leading-tight">{c.title}</div>
                    <div className="truncate text-xs text-muted-foreground">{c.contractNumber} · {c.account}</div>
                  </div>
                  <Badge className={cn('shrink-0 text-[10px]', c.status === 'active' ? 'bg-emerald-500/15 text-emerald-500' : 'bg-muted text-muted-foreground')}>{c.status}</Badge>
                </div>
                <div className="mt-3 flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">{c.responseTier}</span>
                  <span className={cn(c.renewalInDays <= 90 ? 'font-medium text-amber-600' : 'text-muted-foreground')}>renews {fmtShort(c.endDate)}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      <TicketDrawer ticket={ticket} onClose={() => setTicket(null)} />
      <ContractDrawer contract={contract} onClose={() => setContract(null)} />
    </PageContainer>
  )
}
