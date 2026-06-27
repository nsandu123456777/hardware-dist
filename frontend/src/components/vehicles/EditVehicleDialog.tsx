import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { VehicleForm } from './VehicleForm'
import { useUpdateVehicle } from '@/hooks/api/useVehicles'
import { toast } from 'sonner'
import { getApiErrorMessage } from '@/lib/api-errors'
import type { Vehicle } from '@/types/vehicle'
import type { VehicleFormValues } from './vehicle-form-schema'

interface EditVehicleDialogProps {
  vehicle: Vehicle
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function EditVehicleDialog({ vehicle, open, onOpenChange }: EditVehicleDialogProps) {
  const updateMutation = useUpdateVehicle()

  const handleSubmit = async (data: VehicleFormValues) => {
    try {
      // VehicleFormValues extends UpdateVehicleInput with additional form-specific fields
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Form values are a superset of API input
      await updateMutation.mutateAsync({ id: vehicle.id, data: data as any })
      toast.success('Vehicle updated successfully')
      onOpenChange(false)
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, 'Failed to update vehicle'))
    }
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Vehicle</DialogTitle>
        </DialogHeader>
        <VehicleForm
          defaultValues={defaultValues}
          onSubmit={handleSubmit}
          onCancel={() => onOpenChange(false)}
          isLoading={updateMutation.isPending}
        />
      </DialogContent>
    </Dialog>
  )
}
