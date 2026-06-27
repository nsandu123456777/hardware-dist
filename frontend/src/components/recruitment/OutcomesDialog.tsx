// Record outcomes dialog — Phase R.5.
//
// Per-candidate Passed / Failed radio + optional notes. All 6 outcomes must
// be recorded at once (the assessment is a single event — partial submission
// doesn't reflect reality, and the backend completes the group atomically on
// this call).
//
// Failed candidates will be moved to do_not_use; we surface that as an amber
// warning above the submit button so the operator can't accidentally lose
// someone they meant to pass.

import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Loader2 } from 'lucide-react'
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
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Textarea } from '@/components/ui/textarea'
import { useRecordOutcomes } from '@/hooks/api/useAssessmentGroups'
import type { AssessmentGroupMember } from '@/types/assessment-groups'

type Outcome = 'passed' | 'failed' | null

interface Row {
  candidateId: string
  candidateName: string
  outcome: Outcome
  notes: string
}

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  groupId: string
  groupNumber: number
  members: AssessmentGroupMember[]
}

export function OutcomesDialog({ open, onOpenChange, groupId, groupNumber, members }: Props) {
  const mutation = useRecordOutcomes()
  const [rows, setRows] = useState<Row[]>([])

  useEffect(() => {
    if (open) {
      setRows(
        members.map((m) => ({ candidateId: m.candidateId, candidateName: m.candidateName, outcome: null, notes: '' }))
      )
    }
  }, [open, members])

  const updateOutcome = (id: string, outcome: Outcome) => {
    setRows((prev) => prev.map((r) => (r.candidateId === id ? { ...r, outcome } : r)))
  }

  const updateNotes = (id: string, notes: string) => {
    setRows((prev) => prev.map((r) => (r.candidateId === id ? { ...r, notes } : r)))
  }

  const allRecorded = rows.length > 0 && rows.every((r) => r.outcome !== null)
  const failedCount = useMemo(() => rows.filter((r) => r.outcome === 'failed').length, [rows])

  const submit = async () => {
    if (!allRecorded) return
    try {
      const result = await mutation.mutateAsync({
        id: groupId,
        outcomes: rows.map((r) => ({
          candidateId: r.candidateId,
          outcome: r.outcome as 'passed' | 'failed',
          notes: r.notes.trim() || null,
        })),
      })
      const passedCount = result.promotions.length
      const failedRecorded = result.group.members.filter((m) => m.outcome === 'failed').length
      toast.success(`Outcomes recorded: ${passedCount} passed, ${failedRecorded} failed`)
      if (result.failures.length > 0) {
        toast.warning(`${result.failures.length} candidate(s) need reconciliation — see group detail`)
      }
      onOpenChange(false)
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to record outcomes'))
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Record Outcomes — Group #{groupNumber}</DialogTitle>
          <DialogDescription>
            Mark each candidate as passed or failed. Passed candidates are promoted to manpower; failed candidates move
            to do-not-use.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[440px] space-y-3 overflow-y-auto" data-testid="outcomes-rows">
          {rows.map((row) => (
            <div
              key={row.candidateId}
              className="rounded-md border bg-card p-3"
              data-testid={`outcomes-row-${row.candidateId}`}
            >
              <p className="text-sm font-medium">{row.candidateName}</p>
              <RadioGroup
                value={row.outcome ?? ''}
                onValueChange={(v) => updateOutcome(row.candidateId, v as Outcome)}
                className="mt-2 grid grid-cols-2 gap-2"
              >
                <Label
                  className="flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted/30 data-[state=checked]:border-green-500"
                  data-state={row.outcome === 'passed' ? 'checked' : undefined}
                >
                  <RadioGroupItem value="passed" />
                  <span className="text-green-700 dark:text-green-300">Passed</span>
                </Label>
                <Label
                  className="flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted/30 data-[state=checked]:border-red-500"
                  data-state={row.outcome === 'failed' ? 'checked' : undefined}
                >
                  <RadioGroupItem value="failed" />
                  <span className="text-red-700 dark:text-red-300">Failed</span>
                </Label>
              </RadioGroup>
              <Textarea
                placeholder="Notes (optional)"
                value={row.notes}
                onChange={(e) => updateNotes(row.candidateId, e.target.value)}
                className="mt-2 min-h-[60px]"
              />
            </div>
          ))}
        </div>

        {failedCount > 0 && (
          <div
            data-testid="outcomes-failed-warning"
            className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50/60 p-3 text-sm dark:border-amber-900/40 dark:bg-amber-900/10"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
            <p className="text-amber-800 dark:text-amber-200">
              {failedCount} candidate{failedCount === 1 ? '' : 's'} marked failed will be moved to{' '}
              <span className="font-medium">Do Not Use</span> and notified by email.
            </p>
          </div>
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={!allRecorded || mutation.isPending}>
            {mutation.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
            Submit outcomes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
