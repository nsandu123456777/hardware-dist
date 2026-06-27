import { useMemo } from 'react'
import { useNavigate, Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { TradeInForm } from '@/components/trade-ins/TradeInForm'
import { useCreateTradeIn } from '@/hooks/api/useTradeIns'
import { useDeal } from '@/hooks/api/useDeals'
import { toast } from 'sonner'
import type { TradeInFormValues } from '@/components/trade-ins/trade-in-form-schema'
import type { DealContext } from '@/components/trade-in/ContactSourceSelector'

export default function TradeInCreate() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const dealId = searchParams.get('dealId')

  const createMutation = useCreateTradeIn()

  // Fetch deal if dealId is provided
  const { data: deal, isLoading: isDealLoading } = useDeal(dealId || '')

  // Build deal context from fetched deal
  const dealContext: DealContext | null = useMemo(() => {
    if (!deal || !dealId) return null

    // Find primary contact from deal
    const primaryContact = deal.contacts?.find((c) => c.isPrimary) || deal.contacts?.[0]
    if (!primaryContact) return null

    return {
      dealId: deal.id,
      dealName: deal.name,
      contact: {
        id: primaryContact.contact.id,
        firstName: primaryContact.contact.firstName,
        lastName: primaryContact.contact.lastName,
        email: primaryContact.contact.email,
        // Deal contact type doesn't include phone, so we set it to null
        phone: null,
      },
    }
  }, [deal, dealId])

  const handleSubmit = async (data: TradeInFormValues) => {
    try {
      const tradeIn = await createMutation.mutateAsync({
        branchId: data.branchId,
        contactId: data.contactId,
        vin: data.vin || undefined,
        registrationNo: data.registrationNo || undefined,
        make: data.make,
        model: data.model,
        variant: data.variant || undefined,
        year: data.year,
        bodyType: data.bodyType || undefined,
        engineSize: data.engineSize || undefined,
        fuelType: data.fuelType || undefined,
        transmission: data.transmission || undefined,
        drivetrain: data.drivetrain || undefined,
        mileage: data.mileage,
        mileageUnit: data.mileageUnit,
        exteriorColor: data.exteriorColor || undefined,
        interiorColor: data.interiorColor || undefined,
        customerNotes: data.customerNotes || undefined,
      })
      toast.success('Trade-in created successfully')
      navigate(`/trade-ins/${tradeIn.id}`)
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } }
      toast.error(err.response?.data?.message || 'Failed to create trade-in')
    }
  }

  // Show loading state while fetching deal
  if (dealId && isDealLoading) {
    return (
      <PageContainer>
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </PageContainer>
    )
  }

  // Determine back link - go to deal if we came from one
  const backLink = dealId && deal ? `/deals/${dealId}` : '/trade-ins'

  return (
    <PageContainer>
      <div className="flex items-center gap-4 mb-6">
        <Button variant="ghost" size="icon" asChild>
          <Link to={backLink}>
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <PageTitle
          title="New Trade-In"
          description={
            dealContext
              ? `Trade-in for ${dealContext.contact.firstName} ${dealContext.contact.lastName} (${dealContext.dealName})`
              : 'Enter the vehicle details for the trade-in appraisal'
          }
        />
      </div>

      <Card>
        <CardContent className="pt-6">
          <TradeInForm
            onSubmit={handleSubmit}
            onCancel={() => navigate(backLink)}
            isLoading={createMutation.isPending}
            dealContext={dealContext}
          />
        </CardContent>
      </Card>
    </PageContainer>
  )
}
