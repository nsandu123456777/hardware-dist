import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Search, Loader2 } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useFirearms } from '@/hooks/api'
import type { FirearmStatus } from '@/types/firearm'
import { FIREARM_STATUS_CONFIG } from '@/types/firearm'
import { AddFirearmDialog } from './AddFirearmDialog'

const FILTERS: { label: string; value: FirearmStatus | 'all' }[] = [
  { label: 'All', value: 'all' },
  { label: 'In Stock', value: 'in_stock' },
  { label: 'Allocated', value: 'allocated' },
  { label: 'In Service', value: 'in_service' },
  { label: 'Decommissioned', value: 'decommissioned' },
]

function expiryTone(iso: string): { label: string; className: string } {
  const days = Math.ceil((new Date(iso).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
  const label = new Date(iso).toLocaleDateString('en-ZA', { year: 'numeric', month: 'short', day: 'numeric' })
  if (days < 0) return { label: `${label} (expired)`, className: 'text-red-600 dark:text-red-400 font-medium' }
  if (days <= 60) return { label: `${label} (${days}d)`, className: 'text-amber-600 dark:text-amber-400 font-medium' }
  return { label, className: 'text-muted-foreground' }
}

export default function FirearmsList() {
  useDocumentTitle('Firearms')
  const navigate = useNavigate()
  const [filter, setFilter] = useState<FirearmStatus | 'all'>('all')
  const [search, setSearch] = useState('')
  const [addOpen, setAddOpen] = useState(false)

  const { data, isLoading } = useFirearms({
    status: filter === 'all' ? undefined : filter,
    search: search.trim() || undefined,
  })
  const firearms = useMemo(() => data?.data ?? [], [data])

  return (
    <PageContainer className="space-y-6">
      <PageTitle
        title="Firearms"
        description="Company firearm registry, licences and allocations"
        actions={
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Firearm
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => setFilter(f.value)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                filter === f.value
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-muted-foreground hover:bg-muted'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search serial, make, holder…"
            className="pl-8"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : firearms.length === 0 ? (
        <div className="flex h-64 flex-col items-center justify-center rounded-lg border border-dashed text-muted-foreground">
          <p>No firearms found.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Serial</th>
                <th className="px-4 py-2.5 font-medium">Make / Model</th>
                <th className="px-4 py-2.5 font-medium">Calibre</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Licence expiry</th>
                <th className="px-4 py-2.5 font-medium">Current holder</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {firearms.map((f) => {
                const tone = expiryTone(f.licenceExpiryAt)
                const status = FIREARM_STATUS_CONFIG[f.status]
                return (
                  <tr
                    key={f.id}
                    onClick={() => navigate(`/firearms/${f.id}`)}
                    className="cursor-pointer transition-colors hover:bg-muted/40"
                  >
                    <td className="px-4 py-3 font-mono text-xs">{f.serialNumber}</td>
                    <td className="px-4 py-3">
                      {f.make} {f.model}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{f.calibre}</td>
                    <td className="px-4 py-3">
                      <Badge variant="outline" className={`${status.bgColor} ${status.color} border-transparent`}>
                        {status.label}
                      </Badge>
                    </td>
                    <td className={`px-4 py-3 ${tone.className}`}>{tone.label}</td>
                    <td className="px-4 py-3 text-muted-foreground">{f.currentHolderName ?? '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <AddFirearmDialog open={addOpen} onOpenChange={setAddOpen} />
    </PageContainer>
  )
}
