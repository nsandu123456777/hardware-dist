import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useCreateFirearm } from '@/hooks/api'
import type { FirearmStatus } from '@/types/firearm'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const EMPTY = {
  make: '',
  model: '',
  serialNumber: '',
  calibre: '',
  licenceNumber: '',
  licenceHolder: '',
  licenceExpiryAt: '',
  storageLocation: '',
  status: 'in_stock' as FirearmStatus,
  notes: '',
}

export function AddFirearmDialog({ open, onOpenChange }: Props) {
  const [form, setForm] = useState({ ...EMPTY })
  const createMutation = useCreateFirearm()

  const set = (key: keyof typeof EMPTY, value: string) => setForm((f) => ({ ...f, [key]: value }))

  const canSubmit =
    form.make &&
    form.model &&
    form.serialNumber &&
    form.calibre &&
    form.licenceNumber &&
    form.licenceHolder &&
    form.licenceExpiryAt &&
    form.storageLocation

  const handleSubmit = () => {
    if (!canSubmit) return
    createMutation.mutate(
      {
        make: form.make,
        model: form.model,
        serialNumber: form.serialNumber,
        calibre: form.calibre,
        licenceNumber: form.licenceNumber,
        licenceHolder: form.licenceHolder,
        // Send as ISO datetime (start of day) for the date input value
        licenceExpiryAt: new Date(form.licenceExpiryAt).toISOString(),
        storageLocation: form.storageLocation,
        status: form.status,
        notes: form.notes || null,
      },
      {
        onSuccess: () => {
          setForm({ ...EMPTY })
          onOpenChange(false)
        },
      }
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Add firearm</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Make" value={form.make} onChange={(v) => set('make', v)} />
          <Field label="Model" value={form.model} onChange={(v) => set('model', v)} />
          <Field label="Serial number" value={form.serialNumber} onChange={(v) => set('serialNumber', v)} />
          <Field label="Calibre" value={form.calibre} onChange={(v) => set('calibre', v)} />
          <Field label="Licence number" value={form.licenceNumber} onChange={(v) => set('licenceNumber', v)} />
          <Field label="Licence holder" value={form.licenceHolder} onChange={(v) => set('licenceHolder', v)} />
          <div className="space-y-1.5">
            <Label>Licence expiry</Label>
            <Input type="date" value={form.licenceExpiryAt} onChange={(e) => set('licenceExpiryAt', e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Status</Label>
            <select
              value={form.status}
              onChange={(e) => set('status', e.target.value)}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm"
            >
              <option value="in_stock">In Stock</option>
              <option value="allocated">Allocated</option>
              <option value="in_service">In Service</option>
              <option value="decommissioned">Decommissioned</option>
            </select>
          </div>
          <div className="col-span-2 space-y-1.5">
            <Field label="Storage location" value={form.storageLocation} onChange={(v) => set('storageLocation', v)} />
          </div>
          <div className="col-span-2 space-y-1.5">
            <Label>Notes</Label>
            <Textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} rows={2} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!canSubmit || createMutation.isPending}>
            {createMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Add firearm
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}
