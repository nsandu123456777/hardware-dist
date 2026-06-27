import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, ShieldAlert, Users } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { CommandHeader } from '@/components/command/CommandKit'
import { CardGridSkeleton } from '@/components/ui/table-skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { Button } from '@/components/ui/button'
import { useBranches } from '@/hooks/api/useBranches'
import { useContractors } from '@/hooks/api/useContractors'
import { ContractorCard } from '@/components/security-contractors/ContractorCard'
import { ContractorFilters } from '@/components/security-contractors/ContractorFilters'
import { PsiraGradeBadge } from '@/components/security-contractors/PsiraGradeBadge'
import type { ContractorListParams, PsiraGrade } from '@/types/contractor'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useTenantLabels } from '@/hooks/useTenantLabels'

// PSIRA grades in order — used for the grade summary rail at the top of
// the list, so Nick can eyeball roster composition at a glance during the demo.
const GRADES: PsiraGrade[] = ['A', 'B', 'C', 'D', 'E']

export default function ContractorsList() {
  const { contractorLabel, contractorLabelCap, contractorLabelPlural } = useTenantLabels()
  useDocumentTitle(contractorLabelPlural)
  // Default to on-roster contractors only; user can flip to inactive/all
  // in the filters sidebar.
  const [params, setParams] = useState<ContractorListParams>({
    page: 1,
    limit: 48,
    active: true,
    sortBy: 'lastName',
    sortOrder: 'asc',
  })

  const { data: branchPage } = useBranches({ limit: 50 })
  const branches = useMemo(
    () => (branchPage?.data ?? []).map((b) => ({ id: b.id, name: b.name })),
    [branchPage]
  )

  const { data, isLoading } = useContractors(params)
  const contractors = data?.data ?? []
  const total = data?.pagination?.total ?? 0

  // Per-grade counts based on the active filter window. Done client-side over
  // the current page; for the demo (20 contractors total) this is exact.
  const gradeCounts = useMemo(() => {
    const counts = new Map<PsiraGrade, number>()
    for (const c of contractors) {
      if (c.psiraGrade) counts.set(c.psiraGrade, (counts.get(c.psiraGrade) ?? 0) + 1)
    }
    return counts
  }, [contractors])

  return (
    <PageContainer className="space-y-4">
      <CommandHeader
        title={contractorLabelPlural}
        subtitle={`${total} on roster · NSA Security Consultants`}
        icon={Users}
        status={{ label: 'Roster', tone: 'emerald' }}
      >
        <Button asChild size="sm">
          <Link to="/security/contractors/new">
            <Plus className="mr-1.5 h-4 w-4" />
            Add {contractorLabel}
          </Link>
        </Button>
      </CommandHeader>

      <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card px-4 py-3">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Roster</span>
        {GRADES.map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => setParams({ ...params, psiraGrade: params.psiraGrade === g ? undefined : g, page: 1 })}
            className="flex items-center gap-1.5 rounded-md px-1 py-0.5 transition-colors hover:bg-accent/50"
          >
            <PsiraGradeBadge grade={g} />
            <span className="text-xs tabular-nums text-muted-foreground">{gradeCounts.get(g) ?? 0}</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_1fr]">
        <ContractorFilters value={params} onChange={setParams} branches={branches} />

        <div>
          {isLoading ? (
            // Skeleton grid matches the card layout (3-up) so the page keeps its
            // shape while data loads — no blank flash, no layout shift.
            <CardGridSkeleton count={6} columns={3} />
          ) : contractors.length === 0 ? (
            <EmptyState
              icon={params.search || params.psiraGrade ? ShieldAlert : Users}
              title={
                params.search || params.psiraGrade
                  ? `No ${contractorLabel} matches these filters`
                  : `No ${contractorLabel} yet`
              }
              description={
                params.search || params.psiraGrade
                  ? 'Try widening your filters or clearing the search term.'
                  : `Add your first ${contractorLabel} to start staffing security jobs.`
              }
              action={
                params.search || params.psiraGrade
                  ? undefined
                  : {
                      label: `Add ${contractorLabelCap}`,
                      onClick: () => window.location.assign('/security/contractors/new'),
                    }
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {contractors.map((contractor) => (
                <ContractorCard key={contractor.id} contractor={contractor} />
              ))}
            </div>
          )}
        </div>
      </div>
    </PageContainer>
  )
}
