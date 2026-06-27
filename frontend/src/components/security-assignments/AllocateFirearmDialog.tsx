import { useMemo, useState } from 'react'
import { Loader2, AlertTriangle } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { getApiErrorMessage } from '@/lib/api-errors'
import { toast } from 'sonner'
import { useFirearms, useAllocateFirearm } from '@/hooks/api'

interface Props {
  open: boolean
  onOpenChange: (v: boolean) => void
  dealId: string
  assignmentId: string
  contractorName: string
}

export function AllocateFirearmDialog({ open, onOpenChange, dealId, assignmentId, contractorName }: Props) {
  const { data, isLoading } = useFirearms({})
  const allocate = useAllocateFirearm()
  const [firearmId, setFirearmId] = useState('')
  const [conflict, setConflict] = useState(false)
  const [overrideReason, setOverrideReason] = useState('')

  // Eligible firearms: anything not in service or decommissioned
  const firearms = useMemo(
    () => (data?.data ?? []).filter((f) => f.status !== 'in_service' && f.status !== 'decommissioned'),
    [data]
  )

  const reset = () => {
    setFirearmId('')
    setConflict(false)
    setOverrideReason('')
  }

  const submit = () => {
    if (!firearmId) return
    allocate.mutate(
      {
        dealId,
        assignmentId,
        firearmId,
        isOverride: conflict || undefined,
        overrideReason: conflict ? overrideReason : undefined,
      },
      {
        onSuccess: () => {
          toast.success('Firearm allocated')
          reset()
          onOpenChange(false)
        },
        onError: (error) => {
          const msg = getApiErrorMessage(error)
          // Surface the conflict path: reveal override UI rather than just erroring
          if (/overlap/i.test(msg) && !conflict) {
            setConflict(true)
          }
        },
      }
    )
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) reset()
        onOpenChange(v)
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Allocate firearm to {contractorName}</DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="flex h-24 items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Firearm</Label>
              <select
                value={firearmId}
                onChange={(e) => {
                  setFirearmId(e.target.value)
                  setConflict(false)
                }}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm"
              >
                <option value="">Select a firearm…</option>
                {firearms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.make} {f.model} · {f.serialNumber} ({f.status})
                  </option>
                ))}
              </select>
            </div>

            {conflict && (
              <div className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950/30">
                <div className="flex items-center gap-2 text-sm font-medium text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="h-4 w-4" />
                  This firearm has an overlapping allocation
                </div>
                <Label className="text-xs">Override reason (required to proceed)</Label>
                <Textarea
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  rows={2}
                  placeholder="Why is the double-allocation acceptable?"
                />
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={submit}
            disabled={!firearmId || allocate.isPending || (conflict && !overrideReason.trim())}
          >
            {allocate.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {conflict ? 'Allocate with override' : 'Allocate'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
