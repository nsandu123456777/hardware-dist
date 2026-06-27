// Record range response dialog — Phase R.5.
//
// Operator types or pastes the dates the range proposed (one per line; ISO or
// human-readable). Frontend normalises each to an ISO datetime string (set to
// 09:00 local) before POSTing, which is what the backend Zod schema expects.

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
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { useRecordRangeResponse } from '@/hooks/api/useAssessmentGroups'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  groupId: string
  groupNumber: number
}

// One input row per proposed date. The range typically proposes 2-4 dates.
const MIN_ROWS = 2
const MAX_ROWS = 10

function emptyRows(n: number): string[] {
  return Array.from({ length: n }, () => '')
}

// Convert YYYY-MM-DD to an ISO datetime at 09:00 local time. Empty/invalid
// dates are filtered out by the caller.
function toIsoDateTime(dateStr: string): string | null {
  if (!dateStr) return null
  const d = new Date(`${dateStr}T09:00:00`)
  if (Number.isNaN(d.getTime())) return null
  return d.toISOString()
}

export function RecordRangeResponseDialog({ open, onOpenChange, groupId, groupNumber }: Props) {
  const [rows, setRows] = useState<string[]>(emptyRows(MIN_ROWS))
  const mutation = useRecordRangeResponse()

  useEffect(() => {
    if (open) setRows(emptyRows(MIN_ROWS))
  }, [open])

  const updateRow = (idx: number, value: string) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? value : r)))
  }

  const addRow = () => {
    if (rows.length < MAX_ROWS) setRows([...rows, ''])
  }

  const removeRow = (idx: number) => {
    if (rows.length > 1) setRows(rows.filter((_, i) => i !== idx))
  }

  const proposedDates = rows.map(toIsoDateTime).filter((v): v is string => !!v)
  const canSubmit = proposedDates.length >= 1

  const submit = async () => {
    if (!canSubmit) return
    try {
      await mutation.mutateAsync({ id: groupId, proposedDates })
      toast.success(`Recorded ${proposedDates.length} proposed date(s) for Group #${groupNumber}`)
      onOpenChange(false)
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to record range response'))
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record Range Response — Group #{groupNumber}</DialogTitle>
          <DialogDescription>
            Enter the dates the range proposed in their reply. The operator will pick one from these.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {rows.map((value, idx) => (
            <div key={idx} className="flex items-end gap-2">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor={`date-${idx}`} className="text-xs text-muted-foreground">
                  Proposed date {idx + 1}
                </Label>
                <Input id={`date-${idx}`} type="date" value={value} onChange={(e) => updateRow(idx, e.target.value)} />
              </div>
              {rows.length > 1 && (
                <Button variant="ghost" size="sm" onClick={() => removeRow(idx)}>
                  Remove
                </Button>
              )}
            </div>
          ))}
          {rows.length < MAX_ROWS && (
            <Button variant="outline" size="sm" onClick={addRow}>
              + Add another date
            </Button>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={!canSubmit || mutation.isPending}>
            {mutation.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
            Save proposed dates
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
