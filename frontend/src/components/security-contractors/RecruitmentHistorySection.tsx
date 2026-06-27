// Phase R.6 — recruitment lineage block on the contractor detail page.
//
// Rendered between "Upcoming" and "Job history" when ContractorProfile has a
// recruitmentSource (i.e. promoted from a passed_assessment candidate).
// Compact card; neutral colors so it doesn't dominate the operational
// surfaces above and below it. The card is purely informational — links
// out to the source candidate record for the full timeline.

import { Link } from 'react-router-dom'
import { ExternalLink, Sparkles } from 'lucide-react'
import type { ContractorRecruitmentSource } from '@/types/contractor'

interface RecruitmentHistorySectionProps {
  source: ContractorRecruitmentSource
}

function fmtDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-ZA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export function RecruitmentHistorySection({ source }: RecruitmentHistorySectionProps) {
  const { candidateId, candidateFullName, promotedAt, assessmentGroup } = source

  return (
    <section
      className="rounded-lg border bg-card p-4"
      aria-labelledby="recruitment-history-heading"
    >
      <header className="mb-3 flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-muted-foreground" aria-hidden />
        <h3 id="recruitment-history-heading" className="text-sm font-semibold">
          Recruitment History
        </h3>
      </header>

      <dl className="grid grid-cols-1 gap-x-4 gap-y-1.5 text-sm sm:grid-cols-2">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-xs uppercase tracking-wide text-muted-foreground">Promoted</dt>
          <dd className="text-right">{fmtDate(promotedAt)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-xs uppercase tracking-wide text-muted-foreground">From candidate</dt>
          <dd className="truncate text-right">
            <Link
              to={`/recruitment/candidates/${candidateId}`}
              className="text-primary hover:underline"
            >
              {candidateFullName}
            </Link>
          </dd>
        </div>
        {assessmentGroup && (
          <div className="flex items-baseline justify-between gap-3 sm:col-span-2">
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Assessment</dt>
            <dd className="truncate text-right">
              Group #{assessmentGroup.groupNumber}
              {assessmentGroup.shootingRangeName ? ` at ${assessmentGroup.shootingRangeName}` : ''}
              {assessmentGroup.selectedDate ? ` on ${fmtDate(assessmentGroup.selectedDate)}` : ''}
            </dd>
          </div>
        )}
      </dl>

      <div className="mt-3 border-t pt-3">
        <Link
          to={`/recruitment/candidates/${candidateId}`}
          className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
        >
          View full recruitment record
          <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </div>
    </section>
  )
}
