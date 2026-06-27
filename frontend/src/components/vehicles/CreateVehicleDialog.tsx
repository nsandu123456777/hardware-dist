import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { VehicleForm } from './VehicleForm'
import { useCreateVehicle } from '@/hooks/api/useVehicles'
import { toast } from 'sonner'
import { getApiErrorMessage } from '@/lib/api-errors'
import type { VehicleFormValues } from './vehicle-form-schema'

interface CreateVehicleDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function CreateVehicleDialog({ open, onOpenChange }: CreateVehicleDialogProps) {
  const createMutation = useCreateVehicle()

  const handleSubmit = async (data: VehicleFormValues) => {
    try {
      // VehicleFormValues extends CreateVehicleInput with additional form-specific fields
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Form values are a superset of API input
      await createMutation.mutateAsync(data as any)
      toast.success('Vehicle created successfully')
      onOpenChange(false)
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, 'Failed to create vehicle'))
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add New Vehicle</DialogTitle>
          <DialogDescription>Enter the vehicle details. Stock number will be auto-generated.</DialogDescription>
        </DialogHeader>
        <VehicleForm
          onSubmit={handleSubmit}
          onCancel={() => onOpenChange(false)}
          isLoading={createMutation.isPending}
        />
      </DialogContent>
    </Dialog>
  )
}
