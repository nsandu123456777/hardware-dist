// Phase R.6 — "Promoted to Manpower" surface on the candidate detail page.
//
// Rendered near the top of the candidate sidebar (just below the status badge)
// when RecruitmentCandidate.promotedContractorProfileId is set. This is the
// "happy outcome" surface for a recruitment lineage — green-tinted card,
// prominent but not garish, with a direct link to the resulting roster
// record.
//
// Label is tenant-aware: NSA tenants see "Manpower", others see "Contractor".
// The card is generic over the entity label so it stays useful if the
// recruitment workflow is later reused outside NSA.

import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2 } from 'lucide-react'
import { useTenantLabels } from '@/hooks/useTenantLabels'

interface PromotedToManpowerCardProps {
  contractorProfileId: string
  promotedAt: string | null
}

function fmtDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-ZA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export function PromotedToManpowerCard({ contractorProfileId, promotedAt }: PromotedToManpowerCardProps) {
  const { contractorLabelCap } = useTenantLabels()

  return (
    <section
      aria-labelledby="promoted-card-heading"
      className="rounded-lg border border-emerald-300 bg-emerald-50/70 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/30"
    >
      <header className="flex items-center gap-2">
        <CheckCircle2
          className="h-4 w-4 text-emerald-700 dark:text-emerald-400"
          aria-hidden
        />
        <h3
          id="promoted-card-heading"
          className="text-xs font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-300"
        >
          Promoted to {contractorLabelCap}
        </h3>
      </header>
      <p className="mt-2 text-sm text-emerald-900 dark:text-emerald-100">
        Promoted on <span className="font-medium">{fmtDate(promotedAt)}</span>
      </p>
      <div className="mt-3">
        <Link
          to={`/security/contractors/${contractorProfileId}`}
          className="inline-flex items-center gap-1.5 rounded-md border border-emerald-300 bg-white px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200 dark:hover:bg-emerald-900/50"
        >
          View {contractorLabelCap.toLowerCase()} record
          <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </div>
    </section>
  )
}
