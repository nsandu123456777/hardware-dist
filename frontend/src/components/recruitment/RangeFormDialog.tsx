// Add/Edit shooting range dialog — Phase R.5.
//
// Create vs edit is keyed off the `initial` prop. Email validation is browser-
// native via type="email"; the backend also validates with z.string().email()
// so we lean on that for the authoritative check.

import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { getApiErrorMessage } from '@/lib/api-errors'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { useCreateRange, useUpdateRange } from '@/hooks/api/useShootingRanges'
import type { ShootingRange } from '@/types/shooting-ranges'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  initial?: ShootingRange | null
}

export function RangeFormDialog({ open, onOpenChange, initial }: Props) {
  const isEdit = !!initial
  const createMutation = useCreateRange()
  const updateMutation = useUpdateRange()

  const [name, setName] = useState('')
  const [contactEmail, setContactEmail] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [capacity, setCapacity] = useState<number>(6)
  const [notes, setNotes] = useState('')
  const [active, setActive] = useState(true)

  // Reset form whenever the dialog re-opens (covers both add + edit flows).
  useEffect(() => {
    if (open) {
      setName(initial?.name ?? '')
      setContactEmail(initial?.contactEmail ?? '')
      setContactPhone(initial?.contactPhone ?? '')
      setCapacity(initial?.capacity ?? 6)
      setNotes(initial?.notes ?? '')
      setActive(initial?.active ?? true)
    }
  }, [open, initial])

  const isPending = createMutation.isPending || updateMutation.isPending
  const canSubmit = name.trim().length > 0 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    const payload = {
      name: name.trim(),
      contactEmail: contactEmail.trim(),
      contactPhone: contactPhone.trim() || null,
      capacity,
      notes: notes.trim() || null,
      active,
    }
    try {
      if (isEdit && initial) {
        await updateMutation.mutateAsync({ id: initial.id, data: payload })
        toast.success(`Updated ${payload.name}`)
      } else {
        await createMutation.mutateAsync(payload)
        toast.success(`Added ${payload.name}`)
      }
      onOpenChange(false)
    } catch (err) {
      toast.error(getApiErrorMessage(err, isEdit ? 'Failed to update range' : 'Failed to create range'))
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? `Edit ${initial?.name}` : 'Add shooting range'}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? 'Update contact details, capacity, or active status.'
              : 'Add a partner range to enable assessment group formation.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="range-name">Range name</Label>
            <Input id="range-name" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="range-email">Contact email</Label>
            <Input
              id="range-email"
              type="email"
              required
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="range-phone">Phone (optional)</Label>
              <Input
                id="range-phone"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+27 ..."
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="range-capacity">Capacity</Label>
              <Input
                id="range-capacity"
                type="number"
                min={1}
                max={20}
                value={capacity}
                onChange={(e) => setCapacity(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="range-notes">Notes (optional)</Label>
            <Textarea
              id="range-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="min-h-[80px]"
            />
          </div>

          <div className="flex items-center justify-between rounded-md border p-3">
            <div>
              <Label htmlFor="range-active" className="text-sm font-medium">
                Active
              </Label>
              <p className="text-xs text-muted-foreground">
                Inactive ranges are skipped by round-robin and hidden by default.
              </p>
            </div>
            <Switch id="range-active" checked={active} onCheckedChange={setActive} />
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={!canSubmit || isPending}>
              {isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
              {isEdit ? 'Save changes' : 'Add range'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
