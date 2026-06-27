import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Loader2, Plus, Wrench, ShieldCheck, Pencil } from 'lucide-react'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { PageContainer } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { getApiErrorMessage } from '@/lib/api-errors'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useFirearm, useAddFirearmServiceEvent, useUpdateFirearm } from '@/hooks/api'
import { analyticsKeys } from '@/hooks/api/useAnalytics'
import { FIREARM_STATUS_CONFIG } from '@/types/firearm'
import { headerBadge, statusFromDays, daysLabel } from '@/lib/compliance'

const daysUntil = (iso: string | null) => (iso ? Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000) : null)

function fmtDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-ZA', { year: 'numeric', month: 'short', day: 'numeric' })
}
function fmtDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' })
}

export default function FirearmDetail() {
  const { id } = useParams<{ id: string }>()
  const { data: firearm, isLoading } = useFirearm(id || '')
  const [serviceOpen, setServiceOpen] = useState(false)
  const [licenceOpen, setLicenceOpen] = useState(false)

  useDocumentTitle(firearm ? `${firearm.make} ${firearm.model}` : 'Firearm')

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }
  if (!firearm) {
    return (
      <div className="flex h-96 flex-col items-center justify-center gap-2 text-muted-foreground">
        <p>Firearm not found.</p>
        <Button variant="outline" asChild>
          <Link to="/firearms">Back to registry</Link>
        </Button>
      </div>
    )
  }

  const status = FIREARM_STATUS_CONFIG[firearm.status]
  const pastAllocations = firearm.allocations.filter((a) => !a.active)
  const licenceDays = daysUntil(firearm.licenceExpiryAt)
  const licenceBadge = headerBadge(statusFromDays(licenceDays))

  return (
    <PageContainer className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild className="h-7 w-7">
          <Link to="/firearms">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-semibold">
              {firearm.make} {firearm.model}
            </h1>
            <Badge variant="outline" className={`${status.bgColor} ${status.color} border-transparent`}>
              {status.label}
            </Badge>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${licenceBadge.bg} ${licenceBadge.text}`}>
              Licence: {licenceBadge.label}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Serial <span className="font-mono">{firearm.serialNumber}</span> · {firearm.calibre}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_1fr]">
        {/* Sidebar */}
        <div className="space-y-4">
          <div className="rounded-lg border bg-card p-4">
            <h3 className="mb-3 text-sm font-semibold">Firearm</h3>
            <dl className="space-y-2 text-sm">
              <Row label="Make" value={firearm.make} />
              <Row label="Model" value={firearm.model} />
              <Row label="Serial number" value={firearm.serialNumber} />
              <Row label="Calibre" value={firearm.calibre} />
              <Row label="Licence number" value={firearm.licenceNumber} />
            </dl>
          </div>
          <div className="rounded-lg border bg-card p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold">Licence & storage</h3>
              <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={() => setLicenceOpen(true)}>
                <Pencil className="mr-1 h-3 w-3" /> Edit
              </Button>
            </div>
            <dl className="space-y-2 text-sm">
              <Row label="Licence number" value={firearm.licenceNumber} />
              <Row label="Holder" value={firearm.licenceHolder} />
              <Row label="Expiry" value={`${fmtDate(firearm.licenceExpiryAt)} (${daysLabel(licenceDays)})`} />
              <Row label="Status" value={status.label} />
              <Row label="Storage" value={firearm.storageLocation} />
            </dl>
            {firearm.notes && <p className="mt-3 border-t pt-3 text-xs text-muted-foreground">{firearm.notes}</p>}
          </div>
        </div>

        {/* Main */}
        <div className="space-y-6">
          {/* Current allocation / permit */}
          <section className="rounded-lg border bg-card p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck className="h-4 w-4" />
              Allocation &amp; permit
            </h3>
            {firearm.currentAllocation ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className={`${status.bgColor} ${status.color} border-transparent`}>
                    Out of Safe
                  </Badge>
                  {firearm.currentAllocation.isOverride && (
                    <Badge variant="outline" className="border-amber-300 text-amber-700">
                      Override
                    </Badge>
                  )}
                </div>
                <dl className="grid grid-cols-1 gap-x-6 gap-y-2.5 text-sm sm:grid-cols-2">
                  <Field label="Allocated to job">
                    <Link
                      to={`/deals/${firearm.currentAllocation.dealId}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {firearm.currentAllocation.dealName ?? 'job'}
                    </Link>
                  </Field>
                  <Field label="Holder">
                    <span className="font-medium">{firearm.currentAllocation.contractorName ?? '—'}</span>
                  </Field>
                  <Field label="Person / ID number">
                    <span className="font-mono">{firearm.currentAllocation.contractorIdNumber ?? '—'}</span>
                  </Field>
                  <Field label="PSIRA number">
                    <span className="font-mono">{firearm.currentAllocation.contractorPsiraNumber ?? '—'}</span>
                  </Field>
                  <Field label="Permit valid from">{fmtDate(firearm.currentAllocation.startAt)}</Field>
                  <Field label="Permit valid to / ends">{fmtDate(firearm.currentAllocation.endAt)}</Field>
                </dl>
                <p className="border-t pt-2 text-xs text-muted-foreground">
                  Permit validity matches the job duration.
                  {firearm.currentAllocation.overrideReason
                    ? ` Override reason: ${firearm.currentAllocation.overrideReason}`
                    : ''}
                </p>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">In the safe — not currently allocated.</p>
            )}
          </section>

          {/* Allocation history */}
          <section className="rounded-lg border bg-card p-4">
            <h3 className="mb-3 text-sm font-semibold">Allocation history</h3>
            {pastAllocations.length === 0 ? (
              <p className="text-sm text-muted-foreground">No past allocations.</p>
            ) : (
              <div className="overflow-hidden rounded-md border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">Contractor</th>
                      <th className="px-3 py-2 font-medium">Job</th>
                      <th className="px-3 py-2 font-medium">Window</th>
                      <th className="px-3 py-2 font-medium">Returned</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {pastAllocations.map((a) => (
                      <tr key={a.id}>
                        <td className="px-3 py-2">{a.contractorName ?? '—'}</td>
                        <td className="px-3 py-2">
                          <Link to={`/deals/${a.dealId}`} className="text-primary hover:underline">
                            {a.dealName ?? 'job'}
                          </Link>
                        </td>
                        <td className="px-3 py-2 text-muted-foreground">
                          {fmtDate(a.startAt)} – {fmtDate(a.endAt)}
                        </td>
                        <td className="px-3 py-2 text-muted-foreground">{fmtDate(a.returnedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Service log */}
          <section className="rounded-lg border bg-card p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <Wrench className="h-4 w-4" />
                Service log
              </h3>
              <Button size="sm" variant="outline" onClick={() => setServiceOpen(true)}>
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                Add service event
              </Button>
            </div>
            {firearm.serviceEvents.length === 0 ? (
              <p className="text-sm text-muted-foreground">No service events recorded.</p>
            ) : (
              <ul className="space-y-3">
                {firearm.serviceEvents.map((e) => (
                  <li key={e.id} className="border-l-2 border-muted pl-3 text-sm">
                    <p>{e.description}</p>
                    <p className="text-xs text-muted-foreground">
                      {fmtDateTime(e.recordedAt)}
                      {e.recordedByName ? ` · ${e.recordedByName}` : ''}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <AddServiceEventDialog firearmId={firearm.id} open={serviceOpen} onOpenChange={setServiceOpen} />
      <EditLicenceDialog
        firearmId={firearm.id}
        currentExpiry={firearm.licenceExpiryAt}
        open={licenceOpen}
        onOpenChange={setLicenceOpen}
      />
    </PageContainer>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  )
}

// Labelled field that allows rich content (links, mono spans) in the value.
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-0.5">
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

function AddServiceEventDialog({
  firearmId,
  open,
  onOpenChange,
}: {
  firearmId: string
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  const [description, setDescription] = useState('')
  const addMutation = useAddFirearmServiceEvent(firearmId)

  const handleSubmit = () => {
    if (!description.trim()) return
    addMutation.mutate(description.trim(), {
      onSuccess: () => {
        setDescription('')
        onOpenChange(false)
      },
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add service event</DialogTitle>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label>Description</Label>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            placeholder="e.g. Annual service and barrel inspection completed"
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!description.trim() || addMutation.isPending}>
            {addMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Record
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function EditLicenceDialog({
  firearmId,
  currentExpiry,
  open,
  onOpenChange,
}: {
  firearmId: string
  currentExpiry: string | null
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  const [value, setValue] = useState(currentExpiry ? new Date(currentExpiry).toISOString().slice(0, 10) : '')
  const update = useUpdateFirearm()
  const queryClient = useQueryClient()

  const save = () => {
    if (!value) return
    update.mutate(
      { id: firearmId, data: { licenceExpiryAt: new Date(value).toISOString() } },
      {
        onSuccess: () => {
          toast.success('Licence expiry updated')
          queryClient.invalidateQueries({ queryKey: analyticsKeys.all })
          onOpenChange(false)
        },
        onError: (e) => toast.error(getApiErrorMessage(e, 'Update failed')),
      }
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Edit licence expiry</DialogTitle>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label>Licence expiry date</Label>
          <Input type="date" value={value} onChange={(e) => setValue(e.target.value)} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save} disabled={!value || update.isPending}>
            {update.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
