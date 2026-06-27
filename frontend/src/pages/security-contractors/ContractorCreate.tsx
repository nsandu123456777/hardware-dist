import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { useBranches } from '@/hooks/api/useBranches'
import { useCreateContractor } from '@/hooks/api/useContractors'
import { ContractorForm } from '@/components/security-contractors/ContractorForm'
import { useTenantLabels } from '@/hooks/useTenantLabels'

export default function ContractorCreate() {
  const navigate = useNavigate()
  const { contractorLabel, contractorLabelCap } = useTenantLabels()
  const { data: branchPage } = useBranches({ limit: 50 })
  const branches = useMemo(
    () => (branchPage?.data ?? []).map((b) => ({ id: b.id, name: b.name })),
    [branchPage]
  )

  const create = useCreateContractor()

  return (
    <PageContainer className="max-w-3xl space-y-4">
      <PageTitle
        title={`Add ${contractorLabelCap}`}
        description="Register a new security operator on the NSA roster."
      />

      <div className="rounded-lg border bg-card p-6">
        <ContractorForm
          branches={branches}
          submitting={create.isPending}
          submitLabel={`Create ${contractorLabel}`}
          onCancel={() => navigate('/security/contractors')}
          onSubmit={(data) => {
            create.mutate(data, {
              onSuccess: (contractor) => {
                toast.success(`${contractor.firstName} ${contractor.lastName} added to roster`)
                navigate(`/security/contractors/${contractor.id}`)
              },
              onError: (err) => {
                const fallback = `Failed to create ${contractorLabel}`
                const message =
                  err && typeof err === 'object' && 'response' in err
                    ? // axios error shape
                      ((err as { response?: { data?: { error?: { message?: string } } } }).response?.data?.error
                        ?.message ?? fallback)
                    : fallback
                toast.error(message)
              },
            })
          }}
        />
      </div>
    </PageContainer>
  )
}
