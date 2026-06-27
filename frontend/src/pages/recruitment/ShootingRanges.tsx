// Shooting Ranges page — Phase R.5.
//
// Cards layout (operator picks ranges visually more often than they scan a
// table). Filter toggle for Active / All / Inactive. Each card shows contact
// info, capacity, last-assigned timestamp, and edit/deactivate actions.

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Mail, Pencil, Phone, Plus, Power, Target } from 'lucide-react'
import { toast } from 'sonner'
import { getApiErrorMessage } from '@/lib/api-errors'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { cn } from '@/utils/cn'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useDeactivateRange, useShootingRanges } from '@/hooks/api/useShootingRanges'
import { RangeFormDialog } from '@/components/recruitment/RangeFormDialog'
import type { ShootingRange } from '@/types/shooting-ranges'

type Filter = 'active' | 'all' | 'inactive'

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return 'Never'
  return new Date(iso).toLocaleDateString('en-ZA', { year: 'numeric', month: 'short', day: 'numeric' })
}

export default function ShootingRanges() {
  useDocumentTitle('Shooting Ranges')
  const [filter, setFilter] = useState<Filter>('active')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<ShootingRange | null>(null)
  const [deactivating, setDeactivating] = useState<ShootingRange | null>(null)

  const params = filter === 'all' ? { limit: 100 } : { active: filter === 'active', limit: 100 }
  const { data, isLoading } = useShootingRanges(params)
  const ranges = data?.items ?? []

  const deactivate = useDeactivateRange()

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }
  const openEdit = (range: ShootingRange) => {
    setEditing(range)
    setFormOpen(true)
  }

  const confirmDeactivate = async () => {
    if (!deactivating) return
    try {
      await deactivate.mutateAsync(deactivating.id)
      toast.success(`Deactivated ${deactivating.name}`)
      setDeactivating(null)
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to deactivate range'))
    }
  }

  return (
    <PageContainer className="space-y-4">
      <PageTitle
        title="Shooting Ranges"
        description="Partner ranges used for the practical firearm assessment. Round-robin selection orders new bookings."
        actions={
          <Button size="sm" onClick={openCreate}>
            <Plus className="mr-1 h-4 w-4" />
            Add range
          </Button>
        }
      />

      <div className="flex items-center gap-1 rounded-md border bg-card p-1 w-fit">
        {(['active', 'all', 'inactive'] as Filter[]).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={cn(
              'rounded px-3 py-1 text-sm font-medium capitalize transition-colors',
              filter === f ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {f}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-44 w-full" />
          ))}
        </div>
      ) : ranges.length === 0 ? (
        <EmptyState
          icon={Target}
          title={filter === 'active' ? 'No active ranges' : 'No ranges configured'}
          description={
            filter === 'active'
              ? 'All ranges are currently inactive. Switch the filter to All to see them, or add a new range.'
              : 'Add a range to enable assessment group formation.'
          }
          action={{
            label: 'Add range',
            onClick: openCreate,
          }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ranges.map((range) => (
            <RangeCard
              key={range.id}
              range={range}
              onEdit={() => openEdit(range)}
              onDeactivate={() => setDeactivating(range)}
            />
          ))}
        </div>
      )}

      <RangeFormDialog open={formOpen} onOpenChange={setFormOpen} initial={editing} />

      <AlertDialog open={!!deactivating} onOpenChange={(o) => !o && setDeactivating(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deactivate {deactivating?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Inactive ranges are skipped by round-robin selection and hidden from the default list. Existing groups
              keep their range link for historical reference. You can re-activate via Edit.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deactivate.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeactivate} disabled={deactivate.isPending}>
              Deactivate
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageContainer>
  )
}

function RangeCard({
  range,
  onEdit,
  onDeactivate,
}: {
  range: ShootingRange
  onEdit: () => void
  onDeactivate: () => void
}) {
  return (
    <div className={cn('flex flex-col gap-3 rounded-lg border bg-card p-4', !range.active && 'opacity-70')}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-base font-semibold">
            <Link to={`/recruitment/ranges/${range.id}`} className="hover:underline">
              {range.name}
            </Link>
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Capacity: <span className="font-medium text-foreground">{range.capacity}</span>
          </p>
        </div>
        <span
          className={cn(
            'rounded-full px-2 py-0.5 text-xs font-medium',
            range.active
              ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
              : 'bg-muted text-muted-foreground'
          )}
        >
          {range.active ? 'Active' : 'Inactive'}
        </span>
      </div>

      <div className="space-y-1.5 text-sm">
        <a href={`mailto:${range.contactEmail}`} className="flex items-center gap-2 text-primary hover:underline">
          <Mail className="h-3.5 w-3.5" />
          <span className="truncate">{range.contactEmail}</span>
        </a>
        {range.contactPhone && (
          <a
            href={`tel:${range.contactPhone}`}
            className="flex items-center gap-2 text-muted-foreground hover:underline"
          >
            <Phone className="h-3.5 w-3.5" />
            <span>{range.contactPhone}</span>
          </a>
        )}
      </div>

      <div className="border-t pt-2 text-xs text-muted-foreground">
        Last assigned: <span className="font-medium text-foreground">{fmtDate(range.lastAssignedAt)}</span>
      </div>

      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={onEdit}>
          <Pencil className="mr-1 h-3.5 w-3.5" />
          Edit
        </Button>
        {range.active && (
          <Button variant="outline" size="sm" onClick={onDeactivate}>
            <Power className="mr-1 h-3.5 w-3.5" />
            Deactivate
          </Button>
        )}
      </div>
    </div>
  )
}
