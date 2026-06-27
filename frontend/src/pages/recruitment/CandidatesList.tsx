// Candidates list — Phase R.4.
//
// Status tabs across the top (9 lifecycle states + Manpower link to the
// existing contractors page), URL-persisted active tab + search, dense table
// of rows. Operator's primary triage surface for recruitment.

import { Link, useSearchParams } from 'react-router-dom'
import { Search, Users, ExternalLink } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/utils/cn'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useCandidates, useCandidateStats } from '@/hooks/api/useRecruitment'
import {
  RECRUITMENT_CANDIDATE_STATUSES,
  RECRUITMENT_STATUS_LABEL,
  type RecruitmentCandidateStatus,
} from '@/types/recruitment'
import { StatusBadge } from '@/components/recruitment/StatusBadge'

// Tabs render in the funnel order — recruiters generally scan top-down.
const TAB_ORDER: RecruitmentCandidateStatus[] = [
  'pending_review',
  'flagged_for_review',
  'called_in',
  'awaiting_assessment',
  'grouped',
  'assessment_booked',
  'passed_assessment',
  'rejected',
  'do_not_use',
]

const TAB_DESCRIPTION: Record<RecruitmentCandidateStatus, string> = {
  pending_review: 'No candidates awaiting review — parse a new conversation from the inbox to start.',
  flagged_for_review: 'No flagged candidates — borderline applicants surface here for operator override.',
  called_in: 'No candidates currently called in for an interview.',
  awaiting_assessment: 'No candidates awaiting a range assessment slot.',
  grouped: 'No candidates have been grouped for assessment yet.',
  assessment_booked: 'No candidates have a confirmed assessment date.',
  passed_assessment: 'No candidates have been promoted to manpower yet.',
  rejected: 'No rejected candidates.',
  do_not_use: 'No candidates on the do-not-use list.',
}

function isStatus(value: string | null): value is RecruitmentCandidateStatus {
  return !!value && (RECRUITMENT_CANDIDATE_STATUSES as readonly string[]).includes(value)
}

export default function CandidatesList() {
  useDocumentTitle('Candidates')
  const [searchParams, setSearchParams] = useSearchParams()

  const activeStatus: RecruitmentCandidateStatus = isStatus(searchParams.get('status'))
    ? (searchParams.get('status') as RecruitmentCandidateStatus)
    : 'pending_review'
  const search = searchParams.get('q') ?? ''

  const setSearch = (value: string) => {
    const next = new URLSearchParams(searchParams)
    if (value) next.set('q', value)
    else next.delete('q')
    setSearchParams(next, { replace: true })
  }
  const setStatus = (s: RecruitmentCandidateStatus) => {
    const next = new URLSearchParams(searchParams)
    next.set('status', s)
    setSearchParams(next, { replace: true })
  }

  // Per-tab counts come from a single /stats endpoint (one Prisma groupBy on
  // the server). Zero-filled for every status by the backend so the badges
  // render predictably.
  const { data: stats } = useCandidateStats()
  const countByStatus = stats?.byStatus ?? {}

  // Main page query — drives the visible table.
  const { data, isLoading } = useCandidates({
    status: activeStatus,
    search: search || undefined,
    limit: 50,
    sortBy: 'createdAt',
    sortOrder: 'desc',
  })
  const candidates = data?.items ?? []

  return (
    <PageContainer className="space-y-4">
      <PageTitle
        title="Candidates"
        description="Recruitment funnel — parse incoming applications and progress them to manpower."
      />

      {/* Status tabs — horizontal scroll on narrow viewports, sticky-looking
          row on desktop. */}
      <div className="-mx-1 flex flex-wrap gap-1 overflow-x-auto border-b pb-0.5">
        {TAB_ORDER.map((status) => {
          const count = countByStatus[status] ?? 0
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
              {RECRUITMENT_STATUS_LABEL[status]}
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-xs tabular-nums',
                  active ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
                )}
              >
                {count}
              </span>
            </button>
          )
        })}
        {/* Manpower link — passed candidates promote here (R.6 owns the
            rename). Distinct affordance so operators see the bridge. */}
        <Link
          to="/security/contractors"
          className="ml-auto flex items-center gap-1.5 rounded-t-md border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          Manpower
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="flex items-center gap-2">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name, email, or phone…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-8 pl-9"
          />
        </div>
        {search && (
          <Button variant="ghost" size="sm" onClick={() => setSearch('')}>
            Clear
          </Button>
        )}
      </div>

      {isLoading ? (
        <ListSkeleton />
      ) : candidates.length === 0 ? (
        <EmptyState
          icon={Users}
          title={`No candidates — ${RECRUITMENT_STATUS_LABEL[activeStatus]}`}
          description={search ? 'No matches for that search. Try a different name or email.' : TAB_DESCRIPTION[activeStatus]}
        />
      ) : (
        <div className="rounded-lg border bg-card">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40">
              <tr>
                <th className="px-3 py-2 text-left font-medium text-muted-foreground">Candidate</th>
                <th className="px-3 py-2 text-left font-medium text-muted-foreground">Email</th>
                <th className="px-3 py-2 text-left font-medium text-muted-foreground">Phone</th>
                <th className="px-3 py-2 text-left font-medium text-muted-foreground">Status</th>
                <th className="px-3 py-2 text-right font-medium text-muted-foreground">Checklist</th>
                <th className="px-3 py-2 text-right font-medium text-muted-foreground">Created</th>
              </tr>
            </thead>
            <tbody>
              {candidates.map((c) => (
                <tr key={c.id} className="border-b last:border-b-0 hover:bg-muted/30">
                  <td className="px-3 py-2">
                    <Link
                      to={`/recruitment/candidates/${c.id}`}
                      className="font-medium text-foreground hover:underline"
                    >
                      {c.fullName}
                    </Link>
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">{c.email}</td>
                  <td className="px-3 py-2 text-muted-foreground">{c.phone ?? '—'}</td>
                  <td className="px-3 py-2">
                    <StatusBadge status={c.status} />
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {c.checklistScore !== null ? `${c.checklistScore}/12` : '—'}
                  </td>
                  <td className="px-3 py-2 text-right text-muted-foreground">
                    {new Date(c.createdAt).toLocaleDateString('en-ZA', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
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
