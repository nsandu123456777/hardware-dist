// Form New Group dialog — Phase R.5.
//
// Three-step wizard:
//   1. Select exactly 6 awaiting-assessment candidates.
//   2. Confirm or override the round-robin range assignment.
//   3. Final summary + submit (POST /recruitment/groups).
//
// Backend enforces the 6-candidate rule via Zod; we mirror it on the client so
// the Next button is disabled until exactly 6 are checked.

import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, ExternalLink, Loader2 } from 'lucide-react'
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
import { Checkbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useCandidates } from '@/hooks/api/useRecruitment'
import { useFormGroup } from '@/hooks/api/useAssessmentGroups'
import { GROUP_SIZE } from '@/types/assessment-groups'
import type { ShootingRange } from '@/types/shooting-ranges'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  ranges: ShootingRange[]
}

type Step = 1 | 2 | 3

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-ZA', { year: 'numeric', month: 'short', day: 'numeric' })
}

// Round-robin: prefer ranges with the oldest lastAssignedAt; null = never
// assigned, ranks oldest. Mirrors backend selectNextRange() — keeps the
// dialog's default highlight in sync with what the server would pick.
function pickRoundRobinRange(ranges: ShootingRange[]): ShootingRange | null {
  if (ranges.length === 0) return null
  const sorted = [...ranges].sort((a, b) => {
    const ta = a.lastAssignedAt ? new Date(a.lastAssignedAt).getTime() : -Infinity
    const tb = b.lastAssignedAt ? new Date(b.lastAssignedAt).getTime() : -Infinity
    if (ta !== tb) return ta - tb
    return a.name.localeCompare(b.name)
  })
  return sorted[0]
}

export function FormGroupDialog({ open, onOpenChange, ranges }: Props) {
  const navigate = useNavigate()
  const [step, setStep] = useState<Step>(1)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [overrideRange, setOverrideRange] = useState(false)
  const [chosenRangeId, setChosenRangeId] = useState<string>('')

  const formGroup = useFormGroup()

  // Reset dialog state every time it opens.
  useEffect(() => {
    if (open) {
      setStep(1)
      setSelectedIds(new Set())
      setOverrideRange(false)
      const rr = pickRoundRobinRange(ranges)
      setChosenRangeId(rr?.id ?? '')
    }
  }, [open, ranges])

  // Pull the candidate pool — we cap at 100 since the operator practically
  // cannot scroll past that, and the awaiting_assessment pool rarely exceeds
  // a few dozen.
  const { data, isLoading } = useCandidates({
    status: 'awaiting_assessment',
    limit: 100,
    sortBy: 'statusChangedAt',
    sortOrder: 'asc', // FIFO — longest-waiting candidates appear first
  })
  // Stabilise the reference so the useMemo below doesn't refire every render
  // when TanStack Query returns the same data object with a new array literal.
  const candidates = useMemo(() => data?.items ?? [], [data])

  const selectedCandidates = useMemo(() => candidates.filter((c) => selectedIds.has(c.id)), [candidates, selectedIds])

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else if (next.size < GROUP_SIZE) {
        next.add(id)
      }
      return next
    })
  }

  const effectiveRange = overrideRange
    ? (ranges.find((r) => r.id === chosenRangeId) ?? null)
    : pickRoundRobinRange(ranges)

  const submit = async () => {
    if (selectedIds.size !== GROUP_SIZE) return
    try {
      const result = await formGroup.mutateAsync({
        candidateIds: Array.from(selectedIds),
        shootingRangeId: effectiveRange?.id,
      })
      toast.success(`Group #${result.groupNumber} formed`)
      onOpenChange(false)
      navigate(`/recruitment/groups/${result.id}`)
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to form group'))
    }
  }

  const noRanges = ranges.length === 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Form New Assessment Group</DialogTitle>
          <DialogDescription>
            Step {step} of 3 — {step === 1 ? 'Select 6 candidates' : step === 2 ? 'Assign range' : 'Confirm'}
          </DialogDescription>
        </DialogHeader>

        {step === 1 && (
          <div className="space-y-3" data-testid="form-group-step-1">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">
                {selectedIds.size} of {GROUP_SIZE} selected
              </span>
              <span className="text-muted-foreground">{candidates.length} candidates awaiting assessment</span>
            </div>

            {isLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : candidates.length === 0 ? (
              <div className="rounded-md border border-dashed bg-muted/30 p-6 text-center text-sm text-muted-foreground">
                No candidates currently awaiting assessment.
              </div>
            ) : (
              <div className="max-h-[400px] overflow-y-auto rounded-md border">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 border-b bg-muted/40">
                    <tr>
                      <th className="w-10 px-3 py-2"></th>
                      <th className="px-3 py-2 text-left font-medium text-muted-foreground">Candidate</th>
                      <th className="px-3 py-2 text-left font-medium text-muted-foreground">Email</th>
                      <th className="px-3 py-2 text-left font-medium text-muted-foreground">PSIRA</th>
                      <th className="px-3 py-2 text-right font-medium text-muted-foreground">Cleared</th>
                    </tr>
                  </thead>
                  <tbody>
                    {candidates.map((c) => {
                      const isSelected = selectedIds.has(c.id)
                      const atCap = selectedIds.size >= GROUP_SIZE && !isSelected
                      return (
                        <tr
                          key={c.id}
                          className="border-b last:border-b-0 hover:bg-muted/30 data-[disabled=true]:opacity-50"
                          data-disabled={atCap}
                        >
                          <td className="px-3 py-2">
                            <Checkbox
                              checked={isSelected}
                              disabled={atCap}
                              onCheckedChange={() => toggleSelect(c.id)}
                              aria-label={`Select ${c.fullName}`}
                            />
                          </td>
                          <td className="px-3 py-2 font-medium">{c.fullName}</td>
                          <td className="px-3 py-2 text-muted-foreground">{c.email}</td>
                          <td className="px-3 py-2 text-muted-foreground">
                            {c.extractedData?.training?.psiraGrade ?? '—'}
                          </td>
                          <td className="px-3 py-2 text-right text-muted-foreground">{fmtDate(c.statusChangedAt)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4" data-testid="form-group-step-2">
            {noRanges ? (
              <div className="space-y-3 rounded-md border border-amber-200 bg-amber-50/60 p-4 dark:border-amber-900/40 dark:bg-amber-900/10">
                <p className="text-sm font-medium text-amber-800 dark:text-amber-200">No active shooting ranges.</p>
                <p className="text-sm text-amber-700 dark:text-amber-300">
                  Add a shooting range before forming a group — the system needs one to send the booking request email.
                </p>
                <Button asChild variant="outline" size="sm">
                  <Link to="/recruitment/ranges" onClick={() => onOpenChange(false)}>
                    Manage ranges
                    <ExternalLink className="ml-1 h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>
            ) : (
              <>
                <div className="rounded-md border bg-card p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Round-robin selection
                  </p>
                  <p className="mt-2 text-base font-semibold">{effectiveRange?.name}</p>
                  <p className="text-sm text-muted-foreground">{effectiveRange?.contactEmail}</p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Last assigned: {fmtDate(effectiveRange?.lastAssignedAt ?? null)}
                  </p>
                </div>

                <div className="flex items-center justify-between">
                  <p className="text-sm text-muted-foreground">
                    {overrideRange
                      ? 'Pick a different range below.'
                      : 'The booking request email will go to this range.'}
                  </p>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setOverrideRange((v) => !v)
                      if (!overrideRange && effectiveRange) setChosenRangeId(effectiveRange.id)
                    }}
                  >
                    {overrideRange ? 'Use round-robin' : 'Change range'}
                  </Button>
                </div>

                {overrideRange && (
                  <Select value={chosenRangeId} onValueChange={setChosenRangeId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a range" />
                    </SelectTrigger>
                    <SelectContent>
                      {ranges.map((r) => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.name} — {r.contactEmail}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4" data-testid="form-group-step-3">
            <div className="rounded-md border bg-card p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Members ({selectedCandidates.length})
              </h4>
              <ul className="mt-2 space-y-1 text-sm">
                {selectedCandidates.map((c) => (
                  <li key={c.id} className="flex items-center justify-between">
                    <span className="font-medium">{c.fullName}</span>
                    <span className="text-muted-foreground">{c.email}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-md border bg-card p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Range</h4>
              <p className="mt-2 text-sm font-medium">
                {effectiveRange?.name ?? '— (group will be created without a range)'}
              </p>
              {effectiveRange && <p className="text-sm text-muted-foreground">{effectiveRange.contactEmail}</p>}
            </div>

            <div className="rounded-md border border-blue-200 bg-blue-50/60 p-4 text-sm dark:border-blue-900/40 dark:bg-blue-900/10">
              <p className="font-medium text-blue-900 dark:text-blue-200">Forming this group will:</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-blue-800 dark:text-blue-300">
                <li>
                  Move all 6 candidates to <span className="font-medium">grouped</span> status.
                </li>
                {effectiveRange ? (
                  <>
                    <li>
                      Send the <span className="font-mono">range_booking_request</span> email to{' '}
                      <span className="font-medium">{effectiveRange.name}</span>.
                    </li>
                    <li>The range will respond with available weekends — record those on the group detail page.</li>
                  </>
                ) : (
                  <li>
                    Create the group in <span className="font-medium">forming</span> status — assign a range later.
                  </li>
                )}
              </ul>
            </div>
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-2">
          {step > 1 && (
            <Button variant="ghost" onClick={() => setStep((s) => (s - 1) as Step)} disabled={formGroup.isPending}>
              <ArrowLeft className="mr-1 h-4 w-4" /> Back
            </Button>
          )}
          {step < 3 ? (
            <Button
              onClick={() => setStep((s) => (s + 1) as Step)}
              disabled={
                (step === 1 && selectedIds.size !== GROUP_SIZE) ||
                (step === 2 && noRanges) ||
                (step === 2 && overrideRange && !chosenRangeId)
              }
            >
              Next <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          ) : (
            <Button onClick={submit} disabled={formGroup.isPending}>
              {formGroup.isPending ? (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
              ) : (
                <Check className="mr-1 h-4 w-4" />
              )}
              Form group
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
