import { useMemo, useState } from 'react'
import { Plus, Users, CheckCircle2, ArrowRight, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import {
  useDealAssignments,
  useStaffingStatus,
  useMoveDealToStaffed,
  type StaffingStatus,
} from '@/hooks/api/useAssignments'
import { getApiErrorMessage } from '@/lib/api-errors'
import { CONTRACTOR_ROLE_LABELS, type ContractorRoleValue } from '@/types/assignment'
import { AssignmentRow } from './AssignmentRow'
import { AssignContractorDialog } from './AssignContractorDialog'

interface AssignmentsSectionProps {
  dealId: string
  /** Default start/end for the assign dialog. Usually inferred from the deal's expectedCloseDate. */
  defaultStartAt?: Date
  defaultEndAt?: Date
}

export function AssignmentsSection({ dealId, defaultStartAt, defaultEndAt }: AssignmentsSectionProps) {
  const { data: assignments, isLoading } = useDealAssignments(dealId)
  const { data: staffing } = useStaffingStatus(dealId)
  const [assignOpen, setAssignOpen] = useState(false)

  const sorted = useMemo(() => {
    if (!assignments) return []
    // Order: active deployments first, then pending/upcoming, then completed/cancelled.
    const statusRank: Record<string, number> = {
      on_site: 0,
      confirmed: 1,
      assigned: 2,
      completed: 3,
      cancelled: 4,
    }
    return [...assignments].sort((a, b) => {
      const sa = statusRank[a.status] ?? 99
      const sb = statusRank[b.status] ?? 99
      if (sa !== sb) return sa - sb
      return a.startAt.localeCompare(b.startAt)
    })
  }, [assignments])

  const activeCount = sorted.filter(
    (a) => a.status === 'on_site' || a.status === 'confirmed' || a.status === 'assigned'
  ).length

  return (
    <section className="rounded-lg border bg-card">
      <header className="flex items-center justify-between border-b px-4 py-3">
        <div>
          <h3 className="text-sm font-semibold">Assignments</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {sorted.length === 0 ? 'No contractors assigned yet' : `${activeCount} active · ${sorted.length} total`}
          </p>
        </div>
        <Button size="sm" onClick={() => setAssignOpen(true)}>
          <Plus className="mr-1.5 h-3.5 w-3.5" />
          Assign contractor
        </Button>
      </header>

      {staffing && staffing.required > 0 && <StaffingProgress dealId={dealId} staffing={staffing} />}

      <div className="space-y-2 p-3">
        {isLoading ? (
          <div className="py-6 text-center text-xs text-muted-foreground">Loading assignments…</div>
        ) : sorted.length === 0 ? (
          <EmptyState
            icon={Users}
            size="sm"
            title="No contractors on this job"
            description="Assign your first contractor to start staffing."
            action={{ label: 'Assign contractor', onClick: () => setAssignOpen(true) }}
          />
        ) : (
          sorted.map((a) => <AssignmentRow key={a.id} assignment={a} dealId={dealId} />)
        )}
      </div>

      <AssignContractorDialog
        open={assignOpen}
        onOpenChange={setAssignOpen}
        dealId={dealId}
        defaultStartAt={defaultStartAt}
        defaultEndAt={defaultEndAt}
      />
    </section>
  )
}

/** Per-role staffing progress (e.g. "2 of 6 armed guards") + Move-to-Staffed action. */
function StaffingProgress({ dealId, staffing }: { dealId: string; staffing: StaffingStatus }) {
  const moveToStaffed = useMoveDealToStaffed(dealId)
  const roles = Object.entries(staffing.byRole).filter(([, v]) => v.required > 0)
  const remaining = Math.max(staffing.required - staffing.filled, 0)
  const alreadyStaffed = staffing.stageName !== null && staffing.stageName !== 'Inquiry' &&
    staffing.stageName !== 'Quoted' && staffing.stageName !== 'Confirmed'

  const onMove = () => {
    if (!staffing.staffedStageId) return
    moveToStaffed.mutate(staffing.staffedStageId, {
      onSuccess: () => toast.success('Job moved to Staffed'),
      onError: (e) => toast.error(getApiErrorMessage(e, 'Could not move to Staffed')),
    })
  }

  return (
    <div className="border-b bg-muted/30 px-4 py-3">
      <div className="mb-2 flex items-center justify-between">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Staffing required</h4>
        <span className="text-xs font-medium">
          {staffing.filled} of {staffing.required} filled
        </span>
      </div>

      <div className="space-y-2">
        {roles.map(([role, v]) => {
          const label = CONTRACTOR_ROLE_LABELS[role as ContractorRoleValue] ?? role
          const pct = v.required > 0 ? Math.min(100, Math.round((v.filled / v.required) * 100)) : 0
          const done = v.filled >= v.required
          return (
            <div key={role}>
              <div className="mb-0.5 flex items-center justify-between text-xs">
                <span className="font-medium">
                  {v.filled} of {v.required} {label}
                  {v.required > 1 ? 's' : ''}
                </span>
                {done ? (
                  <span className="inline-flex items-center gap-1 text-emerald-600">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                  </span>
                ) : (
                  <span className="text-muted-foreground">{v.required - v.filled} more needed</span>
                )}
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full rounded-full ${done ? 'bg-emerald-500' : 'bg-primary'}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          )
        })}
      </div>

      <div className="mt-3 flex items-center justify-between">
        {alreadyStaffed ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600">
            <CheckCircle2 className="h-4 w-4" /> Fully staffed — job is {staffing.stageName}
          </span>
        ) : staffing.isFullyStaffed ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600">
            <CheckCircle2 className="h-4 w-4" /> All roles filled
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">
            Assign {remaining} more {remaining === 1 ? 'contractor' : 'contractors'} to fully staff this job.
          </span>
        )}

        {staffing.canAdvanceToStaffed && staffing.staffedStageId && (
          <Button size="sm" onClick={onMove} disabled={moveToStaffed.isPending}>
            {moveToStaffed.isPending ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <ArrowRight className="mr-1.5 h-3.5 w-3.5" />
            )}
            Move to Staffed
          </Button>
        )}
      </div>
    </div>
  )
}
