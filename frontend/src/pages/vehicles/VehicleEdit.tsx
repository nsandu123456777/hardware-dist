import { useParams, useNavigate, Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { PageLoader } from '@/components/ui/page-loader'
import { VehicleForm } from '@/components/vehicles/VehicleForm'
import { useVehicle, useUpdateVehicle } from '@/hooks/api/useVehicles'
import { toast } from 'sonner'
import { getApiErrorMessage } from '@/lib/api-errors'
import type { VehicleFormValues } from '@/components/vehicles/vehicle-form-schema'

export default function VehicleEdit() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const { data: vehicle, isLoading, error } = useVehicle(id!)
  const updateMutation = useUpdateVehicle()

  const handleSubmit = async (data: VehicleFormValues) => {
    try {
      // VehicleFormValues extends UpdateVehicleInput with additional form-specific fields
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Form values are a superset of API input
      await updateMutation.mutateAsync({ id: id!, data: data as any })
      toast.success('Vehicle updated successfully')
      navigate(`/vehicles/${id}`)
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, 'Failed to update vehicle'))
    }
  }

  if (isLoading) return <PageLoader />

  if (error || !vehicle) {
    return (
      <PageContainer>
        <div className="text-center py-12">
          <p className="text-muted-foreground">Vehicle not found</p>
          <Button variant="link" asChild>
            <Link to="/vehicles">Back to vehicles</Link>
          </Button>
        </div>
      </PageContainer>
    )
  }

  const defaultValues: Partial<VehicleFormValues> = {
    branchId: vehicle.branchId,
    vin: vehicle.vin,
    registrationNo: vehicle.registrationNo,
    make: vehicle.make,
    model: vehicle.model,
    variant: vehicle.variant,
    year: vehicle.year,
    bodyType: vehicle.bodyType,
    engineSize: vehicle.engineSize,
    fuelType: vehicle.fuelType,
    transmission: vehicle.transmission,
    drivetrain: vehicle.drivetrain,
    seats: vehicle.seats,
    doors: vehicle.doors,
    mileage: vehicle.mileage,
    mileageUnit: vehicle.mileageUnit as 'km' | 'mi',
    exteriorColor: vehicle.exteriorColor,
    interiorColor: vehicle.interiorColor,
    costPrice: vehicle.costPrice,
    listPrice: vehicle.listPrice,
    salePrice: vehicle.salePrice,
    currency: vehicle.currency,
    status: vehicle.status,
    condition: vehicle.condition as 'New' | 'Used' | 'Demo' | null,
    features: vehicle.features,
    description: vehicle.description,
    purchaseDate: vehicle.purchaseDate?.split('T')[0],
    arrivalDate: vehicle.arrivalDate?.split('T')[0],
    source: vehicle.source,
  }

  return (
    <PageContainer>
      <div className="flex items-center gap-4 mb-6">
        <Button variant="ghost" size="icon" asChild>
          <Link to={`/vehicles/${id}`}>
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <PageTitle
          title={`Edit ${vehicle.year} ${vehicle.make} ${vehicle.model}`}
          description={`Stock #${vehicle.stockNumber}`}
        />
      </div>

      <Card>
        <CardContent className="pt-6">
          <VehicleForm
            defaultValues={defaultValues}
            onSubmit={handleSubmit}
            onCancel={() => navigate(`/vehicles/${id}`)}
            isLoading={updateMutation.isPending}
          />
        </CardContent>
      </Card>
    </PageContainer>
  )
}
