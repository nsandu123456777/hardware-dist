import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { PartForm } from './PartForm'
import { useUpdatePart } from '@/hooks/api/useParts'
import { toast } from 'sonner'
import { getApiErrorMessage } from '@/lib/api-errors'
import type { Part } from '@/types/part'
import type { PartFormValues } from './part-form-schema'

interface EditPartDialogProps {
  part: Part
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function EditPartDialog({ part, open, onOpenChange }: EditPartDialogProps): React.ReactElement {
  const updateMutation = useUpdatePart()

  async function handleSubmit(data: PartFormValues): Promise<void> {
    try {
      // PartFormValues extends UpdatePartInput with additional form-specific fields
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Form values are a superset of API input
      await updateMutation.mutateAsync({ id: part.id, data: data as any })
      toast.success('Part updated successfully')
      onOpenChange(false)
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, 'Failed to update part'))
    }
  }

  const defaultValues = partToFormValues(part)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Part</DialogTitle>
          <DialogDescription>Update the part details for {part.partNumber}.</DialogDescription>
        </DialogHeader>
        <PartForm
          defaultValues={defaultValues}
          onSubmit={handleSubmit}
          onCancel={() => onOpenChange(false)}
          isLoading={updateMutation.isPending}
        />
      </DialogContent>
    </Dialog>
  )
}

function partToFormValues(part: Part): Partial<PartFormValues> {
  return {
    branchId: part.branchId,
    brand: part.brand,
    compatibleModels: part.compatibleModels,
    partName: part.partName,
    partNumber: part.partNumber,
    oemPartNumber: part.oemPartNumber ?? undefined,
    barcode: part.barcode ?? undefined,
    partType: part.partType,
    partClassification: part.partClassification,
    description: part.description ?? undefined,
    yearFrom: part.yearFrom,
    yearTo: part.yearTo,
    engineType: part.engineType ?? undefined,
    variants: part.variants,
    fitmentNotes: part.fitmentNotes ?? undefined,
    costPrice: part.costPrice,
    retailPrice: part.retailPrice,
    tradePrice: part.tradePrice,
    wholesalePrice: part.wholesalePrice,
    coreCharge: part.coreCharge,
    isCorePart: part.isCorePart,
    quantityOnHand: part.quantityOnHand,
    minStockLevel: part.minStockLevel,
    maxStockLevel: part.maxStockLevel,
    reorderQuantity: part.reorderQuantity,
    autoReorder: part.autoReorder,
    binLocation: part.binLocation ?? undefined,
    weight: part.weight,
    length: part.length,
    width: part.width,
    height: part.height,
    unitOfMeasure: part.unitOfMeasure,
    primarySupplierId: part.primarySupplierId,
    supplierPartNumber: part.supplierPartNumber ?? undefined,
    leadTimeDays: part.leadTimeDays,
    minOrderQuantity: part.minOrderQuantity,
    supersedesPartId: part.supersedesPartId,
    images: part.images,
    status: part.status,
  }
}
