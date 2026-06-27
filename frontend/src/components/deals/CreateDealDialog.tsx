import { useState, useEffect, useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { CustomFieldsSection } from '@/components/custom-fields'
import { PipelineFieldsSection } from '@/components/pipeline-fields'
import { DealFormFields, type Pipeline, type Contact, type TeamMember, type HideableDealField } from './DealFormFields'
import type { DealContactInput, DealAssigneeInput } from '@/types/api'

// Contact input schema for multi-contact support
const dealContactInputSchema = z.object({
  contactId: z.string(),
  role: z.string().nullable().optional(),
  isPrimary: z.boolean().optional(),
})

// Assignee input schema for multi-assignee support
const dealAssigneeInputSchema = z.object({
  userId: z.string(),
  role: z.string().nullable().optional(),
  isPrimary: z.boolean().optional(),
})

const createDealSchema = z.object({
  name: z.string().min(1, 'Deal name is required'),
  value: z.coerce.number().min(0, 'Value must be positive'),
  stageId: z.string().min(1, 'Stage is required'),
  pipelineId: z.string().min(1, 'Pipeline is required'),
  // Legacy single contact/owner fields (backward compatible)
  contactId: z.string().optional(),
  companyId: z.string().optional(),
  productId: z.string().optional(),
  vehicleId: z.string().optional(), // For automotive tenants
  branchId: z.string().optional(), // For automotive tenants
  ownerId: z.string().optional(),
  expectedCloseDate: z.string().optional(),
  probability: z.coerce.number().min(0).max(100).optional(),
  notes: z.string().optional(),
  // Multi-contact and multi-assignee support
  contacts: z.array(dealContactInputSchema).optional(),
  assignees: z.array(dealAssigneeInputSchema).optional(),
})

export interface CreateDealFormData extends z.infer<typeof createDealSchema> {
  customFields?: Record<string, unknown>
  pipelineFields?: Record<string, unknown>
  contacts?: DealContactInput[]
  assignees?: DealAssigneeInput[]
}

interface CreateDealDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (data: CreateDealFormData) => Promise<void>
  isSubmitting: boolean
  pipelines: Pipeline[]
  contacts: Contact[]
  teamMembers: TeamMember[]
  defaultPipelineId?: string
  defaultStageId?: string
}

export function CreateDealDialog({
  open,
  onOpenChange,
  onSubmit,
  isSubmitting,
  pipelines,
  contacts,
  teamMembers,
  defaultPipelineId,
  defaultStageId,
}: CreateDealDialogProps) {
  // Automotive platform hides probability field (deals use vehicle value directly)
  const hideFields = useMemo<HideableDealField[]>(() => ['probability'], [])

  const form = useForm<CreateDealFormData>({
    resolver: zodResolver(createDealSchema),
    defaultValues: {
      pipelineId: defaultPipelineId || '',
      stageId: defaultStageId || '',
      contacts: [],
      assignees: [],
    },
  })

  const { reset, setValue, handleSubmit } = form

  // Custom fields state (managed separately from react-hook-form)
  const [customFields, setCustomFields] = useState<Record<string, unknown>>({})
  // Pipeline-specific fields state
  const [pipelineFields, setPipelineFields] = useState<Record<string, unknown>>({})

  // Update pipelineId when default changes
  useEffect(() => {
    if (defaultPipelineId) {
      setValue('pipelineId', defaultPipelineId)
    }
  }, [defaultPipelineId, setValue])

  // Update stageId when default changes
  useEffect(() => {
    if (defaultStageId) {
      setValue('stageId', defaultStageId)
    }
  }, [defaultStageId, setValue])

  // Watch pipelineId to reset pipeline fields when pipeline changes
  const watchedPipelineId = form.watch('pipelineId')

  // Reset pipeline fields when pipeline changes
  useEffect(() => {
    setPipelineFields({})
  }, [watchedPipelineId])

  const handleFormSubmit = async (data: CreateDealFormData) => {
    await onSubmit({ ...data, customFields, pipelineFields })
    reset({
      pipelineId: defaultPipelineId || '',
      stageId: defaultStageId || '',
      contacts: [],
      assignees: [],
    })
    setCustomFields({})
    setPipelineFields({})
  }

  const handleClose = () => {
    onOpenChange(false)
    reset({
      pipelineId: defaultPipelineId || '',
      stageId: defaultStageId || '',
      contacts: [],
      assignees: [],
    })
    setCustomFields({})
    setPipelineFields({})
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Deal</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
          <DealFormFields
            form={form}
            stages={[]} // Stages come from selected pipeline
            contacts={contacts}
            teamMembers={teamMembers}
            pipelines={pipelines}
            showPipelineSelector
            enableMultiSelect
            hideFields={hideFields}
            showVehicle
          />

          {/* Pipeline-Specific Fields */}
          {watchedPipelineId && (
            <>
              <Separator />
              <div>
                <h3 className="text-sm font-medium mb-4">Pipeline Fields</h3>
                <PipelineFieldsSection
                  pipelineId={watchedPipelineId}
                  values={pipelineFields}
                  onChange={setPipelineFields}
                />
              </div>
            </>
          )}

          {/* Custom Fields */}
          <Separator />
          <div>
            <h3 className="text-sm font-medium mb-4">Custom Fields</h3>
            <CustomFieldsSection entityType="deal" values={customFields} onChange={setCustomFields} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create Deal
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
