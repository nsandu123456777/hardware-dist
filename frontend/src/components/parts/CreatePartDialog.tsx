import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { PartForm } from './PartForm'
import { useCreatePart } from '@/hooks/api/useParts'
import { toast } from 'sonner'
import { getApiErrorMessage } from '@/lib/api-errors'
import type { PartFormValues } from './part-form-schema'

interface CreatePartDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function CreatePartDialog({ open, onOpenChange }: CreatePartDialogProps): React.ReactElement {
  const createMutation = useCreatePart()

  async function handleSubmit(data: PartFormValues): Promise<void> {
    try {
      // PartFormValues extends CreatePartInput with additional form-specific fields
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Form values are a superset of API input
      await createMutation.mutateAsync(data as any)
      toast.success('Part created successfully')
      onOpenChange(false)
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, 'Failed to create part'))
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add New Part</DialogTitle>
          <DialogDescription>
            Enter the part details. Part number will be auto-generated if left blank.
          </DialogDescription>
        </DialogHeader>
        <PartForm onSubmit={handleSubmit} onCancel={() => onOpenChange(false)} isLoading={createMutation.isPending} />
      </DialogContent>
    </Dialog>
  )
}
