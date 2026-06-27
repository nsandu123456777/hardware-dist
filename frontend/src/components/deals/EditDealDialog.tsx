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
import { DealFormFields, type Stage, type Contact, type TeamMember, type HideableDealField } from './DealFormFields'
import type { DealContactInput, DealAssigneeInput, DealContactResponse, DealAssigneeResponse } from '@/types/api'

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

const editDealSchema = z.object({
  name: z.string().min(1, 'Deal name is required'),
  value: z.coerce.number().min(0, 'Value must be positive'),
  stageId: z.string().min(1, 'Stage is required'),
  // Legacy single contact/owner fields (backward compatible)
  contactId: z.string().optional(),
  companyId: z.string().optional(),
  productId: z.string().optional(),
  ownerId: z.string().optional(),
  expectedCloseDate: z.string().optional(),
  probability: z.coerce.number().min(0).max(100).optional(),
  notes: z.string().optional(),
  // Multi-contact and multi-assignee support
  contacts: z.array(dealContactInputSchema).optional(),
  assignees: z.array(dealAssigneeInputSchema).optional(),
})

export interface EditDealFormData extends z.infer<typeof editDealSchema> {
  customFields?: Record<string, unknown>
  pipelineFields?: Record<string, unknown>
  contacts?: DealContactInput[]
  assignees?: DealAssigneeInput[]
}

interface Deal {
  id: string
  name: string
  value: number
  stageId: string
  contactId?: string | null
  companyId?: string | null
  productId?: string | null
  ownerId?: string | null
  expectedCloseDate?: string | null
  probability?: number | null
  notes?: string | null
  customFields?: Record<string, unknown>
  pipelineFields?: Record<string, unknown>
  stage?: Stage | null
  pipeline?: { id: string; name: string; stages?: Stage[] } | null
  // Multi-contact and multi-assignee support
  contacts?: DealContactResponse[]
  assignees?: DealAssigneeResponse[]
}

interface EditDealDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (data: EditDealFormData) => Promise<void>
  isSubmitting: boolean
  deal: Deal
  stages: Stage[]
  contacts: Contact[]
  teamMembers: TeamMember[]
}

// Convert DealContactResponse to DealContactInput format
function contactResponseToInput(contacts?: DealContactResponse[]): DealContactInput[] {
  if (!contacts) return []
  return contacts.map((dc) => ({
    contactId: dc.contactId,
    role: dc.role,
    isPrimary: dc.isPrimary,
  }))
}

// Convert DealAssigneeResponse to DealAssigneeInput format
function assigneeResponseToInput(assignees?: DealAssigneeResponse[]): DealAssigneeInput[] {
  if (!assignees) return []
  return assignees.map((da) => ({
    userId: da.userId,
    role: da.role,
    isPrimary: da.isPrimary,
  }))
}

export function EditDealDialog({
  open,
  onOpenChange,
  onSubmit,
  isSubmitting,
  deal,
  stages,
  contacts,
  teamMembers,
}: EditDealDialogProps) {
  // Automotive platform hides probability field (deals use vehicle value directly)
  const hideFields = useMemo<HideableDealField[]>(() => ['probability'], [])

  const form = useForm<EditDealFormData>({
    resolver: zodResolver(editDealSchema),
    defaultValues: {
      name: deal.name,
      value: deal.value,
      stageId: deal.stageId,
      contactId: deal.contactId || undefined,
      companyId: deal.companyId || undefined,
      productId: deal.productId || undefined,
      ownerId: deal.ownerId || undefined,
      expectedCloseDate: deal.expectedCloseDate ? deal.expectedCloseDate.slice(0, 10) : undefined,
      probability: deal.probability ?? undefined,
      notes: deal.notes || undefined,
      contacts: contactResponseToInput(deal.contacts),
      assignees: assigneeResponseToInput(deal.assignees),
    },
  })

  const { reset, handleSubmit } = form

  // Custom fields state
  const [customFields, setCustomFields] = useState<Record<string, unknown>>(deal.customFields || {})
  // Pipeline-specific fields state
  const [pipelineFields, setPipelineFields] = useState<Record<string, unknown>>(deal.pipelineFields || {})

  // Reset form when deal changes
  useEffect(() => {
    if (deal) {
      reset({
        name: deal.name,
        value: deal.value,
        stageId: deal.stageId,
        contactId: deal.contactId || undefined,
        companyId: deal.companyId || undefined,
        productId: deal.productId || undefined,
        ownerId: deal.ownerId || undefined,
        expectedCloseDate: deal.expectedCloseDate ? deal.expectedCloseDate.slice(0, 10) : undefined,
        probability: deal.probability ?? undefined,
        notes: deal.notes || undefined,
        contacts: contactResponseToInput(deal.contacts),
        assignees: assigneeResponseToInput(deal.assignees),
      })
      setCustomFields(deal.customFields || {})
      setPipelineFields(deal.pipelineFields || {})
    }
  }, [deal, reset])

  const handleFormSubmit = async (data: EditDealFormData) => {
    await onSubmit({ ...data, customFields, pipelineFields })
  }

  const handleClose = () => {
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Deal</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
          <DealFormFields
            form={form}
            stages={stages}
            contacts={contacts}
            teamMembers={teamMembers}
            enableMultiSelect
            hideFields={hideFields}
          />

          {/* Pipeline-Specific Fields */}
          {deal.pipeline?.id && (
            <>
              <Separator />
              <div>
                <h3 className="text-sm font-medium mb-4">Pipeline Fields</h3>
                <PipelineFieldsSection
                  pipelineId={deal.pipeline.id}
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
              Save Changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
