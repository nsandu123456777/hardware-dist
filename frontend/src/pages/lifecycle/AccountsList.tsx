import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Building2, MapPin, Plus, ArrowRight, Search } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { api } from '@/lib/api'
import { formatCurrency } from '@/lib/currency'
import { cn } from '@/utils/cn'
import { useAccounts, useSetAccountState, type AccountRow, type AccountState } from '@/hooks/api/useLifecycle'

const STATE_BADGE: Record<AccountState, string> = {
  lead: 'bg-zinc-500/15 text-zinc-400',
  prospect: 'bg-blue-500/15 text-blue-500',
  active: 'bg-emerald-500/15 text-emerald-500',
  dormant: 'bg-amber-500/15 text-amber-600',
}
const SOURCE_LABEL: Record<string, string> = { cold_rfq: 'Cold RFQ', outbound: 'Outbound', referral: 'Referral' }
const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString('en-ZA', { day: '2-digit', month: 'short' }) : '—')
const accountName = (a: AccountRow) => a.tradingName ?? `${a.firstName} ${a.lastName}`

type Tab = 'active' | 'new-business' | 'all' | 'dormant'
const TABS: { id: Tab; label: string }[] = [
  { id: 'active', label: 'Active' },
  { id: 'new-business', label: 'New Business' },
  { id: 'all', label: 'All' },
  { id: 'dormant', label: 'Dormant' },
]
const isNewBusiness = (a: AccountRow) => a.state === 'lead' || a.state === 'prospect' || (a.state === 'active' && !a.hasWonDeal)

const empty = { company: '', firstName: '', lastName: '', email: '', phone: '', jobTitle: '', territory: 'SA', creditTermsDays: '30' }

export default function AccountsList() {
  const qc = useQueryClient()
  const [tab, setTab] = useState<Tab>('active')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(empty)

  const { data, isLoading } = useAccounts()
  const setState = useSetAccountState()

  const counts = useMemo(() => {
    const all = data ?? []
    return {
      active: all.filter((a) => a.state === 'active').length,
      'new-business': all.filter(isNewBusiness).length,
      all: all.length,
      dormant: all.filter((a) => a.state === 'dormant').length,
    } as Record<Tab, number>
  }, [data])

  const rows = useMemo(() => {
    let r = data ?? []
    if (tab === 'active') r = r.filter((a) => a.state === 'active')
    else if (tab === 'new-business') r = r.filter(isNewBusiness)
    else if (tab === 'dormant') r = r.filter((a) => a.state === 'dormant')
    if (q.trim()) {
      const needle = q.toLowerCase()
      r = r.filter((a) => accountName(a).toLowerCase().includes(needle) || (a.email ?? '').toLowerCase().includes(needle))
    }
    return r
  }, [data, tab, q])

  const create = useMutation({
    mutationFn: async () =>
      (await api.post('/contacts', {
        firstName: form.firstName || form.company || 'New', lastName: form.lastName || 'Account',
        tradingName: form.company || null, email: form.email || null, phone: form.phone || null,
        jobTitle: form.jobTitle || null, territory: form.territory,
        creditTermsDays: form.creditTermsDays ? Number(form.creditTermsDays) : null,
        contactType: 'client', lifecycleStage: 'customer', source: 'Account',
      })).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lifecycle', 'accounts'] })
      toast.success('Account created')
      setOpen(false); setForm(empty)
    },
    onError: () => toast.error('Could not create the account'),
  })

  const promote = async (a: AccountRow) => {
    const next: AccountState | null = a.state === 'lead' ? 'prospect' : a.state === 'prospect' ? 'active' : a.state === 'dormant' ? 'active' : null
    if (!next) return
    await setState.mutateAsync({ id: a.id, state: next })
    const label = next === 'prospect' ? 'KYC complete — promoted to Prospect' : next === 'active' ? 'First deal won — promoted to Active' : 'Reactivated'
    toast.success(label, { description: accountName(a) })
  }
  const promoteLabel = (a: AccountRow) => (a.state === 'lead' ? 'KYC done → Prospect' : a.state === 'prospect' ? 'Won deal → Active' : a.state === 'dormant' ? 'Reactivate' : null)

  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }))

  return (
    <PageContainer>
      {/* UI discipline: no page title repeating the sidebar — tabs + inline filter carry context */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-lg border p-0.5 text-sm">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} className={cn('flex items-center gap-1.5 rounded-md px-3 py-1.5', tab === t.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>
              {t.label}<span className={cn('rounded px-1 text-[10px] tabular-nums', tab === t.id ? 'bg-primary-foreground/20' : 'bg-muted')}>{counts[t.id]}</span>
            </button>
          ))}
        </div>
        <div className="relative ml-auto">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search accounts…" className="h-9 w-48 pl-8" />
        </div>
        <Button onClick={() => setOpen(true)}><Plus className="mr-1.5 h-4 w-4" />New account</Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-32" />)}</div>
      ) : rows.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">No accounts in this view{q ? ' match your search' : ''}.</CardContent></Card>
      ) : tab === 'new-business' ? (
        /* New Business funnel — table with source / pipeline age / open quote value / promote */
        <Card>
          <div className="grid grid-cols-[1.6fr_0.8fr_0.7fr_0.9fr_0.8fr_1fr_auto] gap-3 border-b px-4 py-2.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            <span>Account</span><span>Source</span><span>Days in</span><span>Owner</span><span>Last activity</span><span className="text-right">Open quotes</span><span></span>
          </div>
          {rows.map((a) => (
            <div key={a.id} className="grid grid-cols-[1.6fr_0.8fr_0.7fr_0.9fr_0.8fr_1fr_auto] items-center gap-3 border-b px-4 py-2.5 text-sm last:border-0 hover:bg-accent/30">
              <Link to={`/accounts/${a.id}`} className="flex min-w-0 items-center gap-2 font-medium hover:text-primary">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Building2 className="h-3.5 w-3.5" /></span>
                <span className="min-w-0"><span className="block truncate">{accountName(a)}</span><Badge className={cn('mt-0.5 text-[9px] capitalize', STATE_BADGE[a.state])}>{a.state}</Badge></span>
              </Link>
              <span className="text-xs text-muted-foreground">{a.source ? SOURCE_LABEL[a.source] ?? a.source : '—'}</span>
              <span className="tabular-nums text-muted-foreground">{a.daysInPipeline}d</span>
              <span className="truncate text-xs text-muted-foreground">{a.owner ?? 'Unassigned'}</span>
              <span className="text-xs text-muted-foreground">{a.lastActivityDays != null ? `${a.lastActivityDays}d ago` : '—'}</span>
              <span className="text-right tabular-nums">{a.openQuoteValue ? formatCurrency(a.openQuoteValue) : '—'}</span>
              {promoteLabel(a) ? (
                <Button size="sm" variant="outline" className="h-7 whitespace-nowrap text-xs" disabled={setState.isPending} onClick={() => promote(a)}>{promoteLabel(a)}<ArrowRight className="ml-1 h-3 w-3" /></Button>
              ) : <span />}
            </div>
          ))}
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {rows.map((a) => (
            <Link key={a.id} to={`/accounts/${a.id}`}>
              <Card className="h-full transition-colors hover:border-primary/50">
                <CardContent className="pt-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Building2 className="h-4 w-4" /></span>
                      <div className="min-w-0">
                        <div className="truncate font-semibold leading-tight">{accountName(a)}</div>
                        <div className="truncate text-xs text-muted-foreground">{a.firstName} {a.lastName}{a.jobTitle ? ` · ${a.jobTitle}` : ''}</div>
                      </div>
                    </div>
                    <Badge className={cn('shrink-0 text-[10px] capitalize', STATE_BADGE[a.state])}>{a.state}</Badge>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">{a.territory && <><MapPin className="h-3 w-3" />{a.territory === 'AFRICA_IOI' ? 'Africa & IOI' : 'SA'}</>}</span>
                    <span>{a.openOrders > 0 ? `${a.openOrders} open order${a.openOrders !== 1 ? 's' : ''}` : a.creditTermsDays ? `${a.creditTermsDays}-day terms` : ''}</span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>New account</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2"><Label className="text-xs">Company (trading name)</Label><Input value={form.company} onChange={set('company')} placeholder="e.g. Vumatel" /></div>
            <div><Label className="text-xs">Contact first name</Label><Input value={form.firstName} onChange={set('firstName')} /></div>
            <div><Label className="text-xs">Contact last name</Label><Input value={form.lastName} onChange={set('lastName')} /></div>
            <div><Label className="text-xs">Email</Label><Input type="email" value={form.email} onChange={set('email')} /></div>
            <div><Label className="text-xs">Phone</Label><Input value={form.phone} onChange={set('phone')} /></div>
            <div><Label className="text-xs">Role</Label><Input value={form.jobTitle} onChange={set('jobTitle')} placeholder="e.g. Procurement" /></div>
            <div><Label className="text-xs">Credit terms (days)</Label><Input type="number" value={form.creditTermsDays} onChange={set('creditTermsDays')} /></div>
            <div className="col-span-2">
              <Label className="text-xs">Territory</Label>
              <div className="mt-1 inline-flex rounded-lg border p-0.5 text-sm">
                {(['SA', 'AFRICA_IOI'] as const).map((t) => (
                  <button key={t} type="button" onClick={() => setForm((f) => ({ ...f, territory: t }))} className={cn('rounded-md px-3 py-1', form.territory === t ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}>
                    {t === 'SA' ? 'South Africa' : 'Africa & IOI'}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => create.mutate()} disabled={create.isPending || (!form.company && !form.firstName)}>
              {create.isPending ? 'Creating…' : 'Create account'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  )
}
