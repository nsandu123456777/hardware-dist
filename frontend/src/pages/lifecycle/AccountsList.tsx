import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Building2, MapPin, Plus } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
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

interface AccountRow {
  id: string; firstName: string; lastName: string; tradingName?: string | null; email?: string | null
  jobTitle?: string | null; territory?: string | null; creditTermsDays?: number | null; creditLimit?: number | null
}

const empty = { company: '', firstName: '', lastName: '', email: '', phone: '', jobTitle: '', territory: 'SA', creditTermsDays: '30' }

export default function AccountsList() {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(empty)

  const { data, isLoading } = useQuery({
    queryKey: ['accounts-list'],
    queryFn: async () => (await api.get('/lifecycle/accounts')).data.data as AccountRow[],
  })

  const create = useMutation({
    mutationFn: async () =>
      (await api.post('/contacts', {
        firstName: form.firstName || form.company || 'New',
        lastName: form.lastName || 'Account',
        tradingName: form.company || null,
        email: form.email || null,
        phone: form.phone || null,
        jobTitle: form.jobTitle || null,
        territory: form.territory,
        creditTermsDays: form.creditTermsDays ? Number(form.creditTermsDays) : null,
        contactType: 'client',
        lifecycleStage: 'customer',
        source: 'Account',
      })).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['accounts-list'] })
      toast.success('Account created')
      setOpen(false)
      setForm(empty)
    },
    onError: () => toast.error('Could not create the account'),
  })

  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }))

  return (
    <PageContainer>
      <PageTitle
        title="Accounts"
        description="ISP, FNO, Telco & enterprise customers"
        actions={<Button onClick={() => setOpen(true)}><Plus className="mr-1.5 h-4 w-4" />New account</Button>}
      />
      {isLoading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-32" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {(data ?? []).map((a) => (
            <Link key={a.id} to={`/accounts/${a.id}`}>
              <Card className="h-full transition-colors hover:border-primary/50">
                <CardContent className="pt-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Building2 className="h-4 w-4" /></span>
                      <div className="min-w-0">
                        <div className="truncate font-semibold leading-tight">{a.tradingName ?? `${a.firstName} ${a.lastName}`}</div>
                        <div className="truncate text-xs text-muted-foreground">{a.firstName} {a.lastName}{a.jobTitle ? ` · ${a.jobTitle}` : ''}</div>
                      </div>
                    </div>
                    {a.territory && (
                      <Badge variant="secondary" className="shrink-0 text-[10px]"><MapPin className="mr-1 h-3 w-3" />{a.territory === 'AFRICA_IOI' ? 'Africa & IOI' : 'SA'}</Badge>
                    )}
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                    <span>{a.creditTermsDays ? `${a.creditTermsDays}-day terms` : 'No terms set'}</span>
                    {a.creditLimit ? <span className="tabular-nums">Limit {formatCurrency(a.creditLimit)}</span> : null}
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
