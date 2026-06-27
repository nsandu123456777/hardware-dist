// Assessment Groups list — Phase R.5.
//
// Status filter tabs across the top, counts per tab, primary "Form New Group"
// button gated on having ≥6 awaiting-assessment candidates. Compact table of
// group rows; click → AssessmentGroupDetail.

import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronRight, Plus, UsersRound } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/utils/cn'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useAssessmentGroups } from '@/hooks/api/useAssessmentGroups'
import { useCandidateStats } from '@/hooks/api/useRecruitment'
import { useShootingRanges } from '@/hooks/api/useShootingRanges'
import { ASSESSMENT_GROUP_STATUS_LABEL, GROUP_SIZE, type AssessmentGroup, type AssessmentGroupStatus } from '@/types/assessment-groups'
import { GroupStatusBadge } from '@/components/recruitment/GroupStatusBadge'
import { FormGroupDialog } from '@/components/recruitment/FormGroupDialog'

// Tabs render in lifecycle order, omitting the transient 'date_selected'
// internal status which collapses into 'Range Contacted' for the operator.
const TAB_ORDER: AssessmentGroupStatus[] = ['forming', 'range_contacted', 'confirmed', 'completed', 'cancelled']

const TAB_DESCRIPTION: Record<AssessmentGroupStatus, string> = {
  forming: 'No groups currently being formed.',
  range_contacted: 'No groups waiting on a range to propose dates.',
  date_selected: 'No groups with a date selected.',
  confirmed: 'No groups with a confirmed assessment date.',
  completed: 'No completed groups yet — outcomes will appear here after the assessment runs.',
  cancelled: 'No cancelled groups.',
}

function isStatus(value: string | null): value is AssessmentGroupStatus {
  return !!value && (TAB_ORDER as readonly string[]).includes(value)
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-ZA', { year: 'numeric', month: 'short', day: 'numeric' })
}

export default function AssessmentGroups() {
  useDocumentTitle('Assessment Groups')
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [dialogOpen, setDialogOpen] = useState(false)

  const activeStatus: AssessmentGroupStatus = isStatus(searchParams.get('status'))
    ? (searchParams.get('status') as AssessmentGroupStatus)
    : 'forming'

  const setStatus = (s: AssessmentGroupStatus) => {
    const next = new URLSearchParams(searchParams)
    next.set('status', s)
    setSearchParams(next, { replace: true })
  }

  // Per-tab counts: one list query per status with limit:1 so we only fetch
  // pagination metadata. All five fire in parallel via TanStack Query. No
  // dedicated /stats endpoint exists for groups (and only 5 statuses, so this
  // is cheap). Calls are top-level here to keep hook order deterministic.
  const formingQuery = useAssessmentGroups({ status: 'forming', limit: 1 })
  const contactedQuery = useAssessmentGroups({ status: 'range_contacted', limit: 1 })
  const confirmedQuery = useAssessmentGroups({ status: 'confirmed', limit: 1 })
  const completedQuery = useAssessmentGroups({ status: 'completed', limit: 1 })
  const cancelledQuery = useAssessmentGroups({ status: 'cancelled', limit: 1 })
  const counts: Record<AssessmentGroupStatus, number | undefined> = {
    forming: formingQuery.data?.pagination.total,
    range_contacted: contactedQuery.data?.pagination.total,
    date_selected: undefined,
    confirmed: confirmedQuery.data?.pagination.total,
    completed: completedQuery.data?.pagination.total,
    cancelled: cancelledQuery.data?.pagination.total,
  }

  // Main list query for the active tab. R.12: poll the Forming tab so the
  // operator watches groups grow as candidates are auto-routed in.
  const { data, isLoading } = useAssessmentGroups(
    { status: activeStatus, limit: 50 },
    { poll: activeStatus === 'forming' }
  )
  const groups = data?.items ?? []

  // Form-New-Group button gating: need ≥6 candidates in awaiting_assessment.
  const { data: stats } = useCandidateStats()
  const awaitingCount = stats?.byStatus?.awaiting_assessment ?? 0
  const canFormGroup = awaitingCount >= GROUP_SIZE

  // Pre-fetch active ranges so the dialog opens instantly (and we can show a
  // helpful empty state if none exist).
  const { data: rangesData } = useShootingRanges({ active: true, limit: 100 })
  const activeRanges = rangesData?.items ?? []

  return (
    <PageContainer className="space-y-4">
      <PageTitle
        title="Assessment Groups"
        description="Batch six awaiting-assessment candidates per group, coordinate with a shooting range, and record outcomes."
        actions={
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <span>
                  <Button onClick={() => setDialogOpen(true)} disabled={!canFormGroup} size="sm">
                    <Plus className="mr-1 h-4 w-4" />
                    Form New Group
                  </Button>
                </span>
              </TooltipTrigger>
              {!canFormGroup && (
                <TooltipContent>
                  Need {GROUP_SIZE} cleared candidates to form a group. Currently: {awaitingCount}/{GROUP_SIZE}
                </TooltipContent>
              )}
            </Tooltip>
          </TooltipProvider>
        }
      />

      <div className="-mx-1 flex flex-wrap gap-1 overflow-x-auto border-b pb-0.5">
        {TAB_ORDER.map((status) => {
          const count = counts[status]
          const active = status === activeStatus
          return (
            <button
              key={status}
              type="button"
              onClick={() => setStatus(status)}
              className={cn(
                'group flex items-center gap-1.5 rounded-t-md border-b-2 px-3 py-2 text-sm font-medium transition-colors',
                active
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              {ASSESSMENT_GROUP_STATUS_LABEL[status]}
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-xs tabular-nums',
                  active ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
                )}
              >
                {count ?? '—'}
              </span>
            </button>
          )
        })}
      </div>

      {isLoading ? (
        <ListSkeleton />
      ) : groups.length === 0 ? (
        <EmptyState
          icon={UsersRound}
          title={`No groups — ${ASSESSMENT_GROUP_STATUS_LABEL[activeStatus]}`}
          description={TAB_DESCRIPTION[activeStatus]}
        />
      ) : activeStatus === 'forming' ? (
        <FormingGroupsList groups={groups} />
      ) : (
        <div className="rounded-lg border bg-card">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40">
              <tr>
                <th className="px-3 py-2 text-left font-medium text-muted-foreground">Group</th>
                <th className="px-3 py-2 text-left font-medium text-muted-foreground">Status</th>
                <th className="px-3 py-2 text-left font-medium text-muted-foreground">Range</th>
                <th className="px-3 py-2 text-right font-medium text-muted-foreground">Members</th>
                <th className="px-3 py-2 text-left font-medium text-muted-foreground">Selected date</th>
                <th className="px-3 py-2 text-right font-medium text-muted-foreground">Created</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <tr
                  key={g.id}
                  className="cursor-pointer border-b last:border-b-0 hover:bg-muted/30"
                  onClick={() => navigate(`/recruitment/groups/${g.id}`)}
                >
                  <td className="px-3 py-2 font-medium text-foreground">Group #{g.groupNumber}</td>
                  <td className="px-3 py-2">
                    <GroupStatusBadge status={g.status} />
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">{g.shootingRangeName ?? '—'}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{g.members.length}</td>
                  <td className="px-3 py-2 text-muted-foreground">{fmtDate(g.selectedDate)}</td>
                  <td className="px-3 py-2 text-right text-muted-foreground">{fmtDate(g.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <FormGroupDialog open={dialogOpen} onOpenChange={setDialogOpen} ranges={activeRanges} />
    </PageContainer>
  )
}

function ListSkeleton() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 5 }).map((_, i) => (
        <Skeleton key={i} className="h-10 w-full" />
      ))}
    </div>
  )
}

// R.12: Forming tab renders one expandable card per group instead of a
// compact table. Operator sees Group # + fill ratio at a glance; clicks the
// chevron to inspect current members or the header to navigate into the
// detail page.
function FormingGroupsList({ groups }: { groups: AssessmentGroup[] }) {
  return (
    <div className="space-y-2">
      {groups.map((g) => (
        <FormingGroupCard key={g.id} group={g} />
      ))}
    </div>
  )
}

function FormingGroupCard({ group }: { group: AssessmentGroup }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const full = group.members.length >= GROUP_SIZE
  return (
    <div className="rounded-lg border bg-card">
      <div className="flex items-center gap-3 px-3 py-3">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label={open ? 'Collapse members' : 'Expand members'}
        >
          <ChevronRight className={cn('h-4 w-4 transition-transform', open && 'rotate-90')} />
        </button>
        <button
          type="button"
          onClick={() => navigate(`/recruitment/groups/${group.id}`)}
          className="flex flex-1 items-center justify-between text-left hover:underline"
        >
          <div className="flex items-center gap-3">
            <span className="text-base font-semibold">Group #{group.groupNumber}</span>
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-xs font-medium tabular-nums',
                full
                  ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
                  : 'bg-muted text-muted-foreground'
              )}
            >
              {group.members.length} / {GROUP_SIZE}
            </span>
            {full && (
              <span className="text-xs font-medium text-green-700 dark:text-green-300">Ready to send</span>
            )}
          </div>
          <span className="text-xs text-muted-foreground">{group.shootingRangeName ?? 'No range assigned'}</span>
        </button>
      </div>
      {open && (
        <div className="border-t bg-muted/10 px-3 py-2">
          {group.members.length === 0 ? (
            <p className="text-xs text-muted-foreground">No members yet — candidates will appear here as they're auto-routed.</p>
          ) : (
            <ul className="space-y-1">
              {group.members.map((m) => (
                <li key={m.candidateId} className="flex items-center justify-between text-sm">
                  <span className="font-medium">{m.candidateName}</span>
                  <span className="text-xs text-muted-foreground">{m.candidateEmail}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
