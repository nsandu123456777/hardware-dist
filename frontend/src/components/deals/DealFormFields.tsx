/**
 * DealFormFields
 *
 * Shared form fields component for Deal create/edit dialogs.
 * Extracts common form logic to avoid duplication between CreateDealDialog and EditDealDialog.
 *
 * Features:
 * - Vehicle selection with auto-fill value from listPrice
 * - Pipeline/Stage selection (create mode only)
 * - Owner assignment
 * - Multi-contact and multi-assignee support with roles
 * - Custom fields support
 */

import { useMemo } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DatePicker } from '@/components/ui/date-picker'
import { MultiContactSelector } from './MultiContactSelector'
import { MultiAssigneeSelector } from './MultiAssigneeSelector'
import { VehicleCombobox } from './VehicleCombobox'
import { BranchCombobox } from './BranchCombobox'
import type { DealContactInput, DealAssigneeInput } from '@/types/api'
import type { Vehicle } from '@/types/vehicle'

// Shared interfaces for form data
export interface DealFormFieldsData {
  name: string
  value: number
  stageId: string
  pipelineId?: string
  contactId?: string
  companyId?: string
  productId?: string
  vehicleId?: string // For automotive tenants
  branchId?: string // For automotive tenants
  ownerId?: string
  expectedCloseDate?: string
  probability?: number
  notes?: string
  // Multi-contact and multi-assignee support
  contacts?: DealContactInput[]
  assignees?: DealAssigneeInput[]
}

export interface Pipeline {
  id: string
  name: string
  stages?: Stage[]
}

export interface Stage {
  id: string
  name: string
}

export interface Contact {
  id: string
  firstName: string
  lastName: string
  company?: { id: string; name: string } | null
}

export interface TeamMember {
  id: string
  user: {
    id: string
    firstName: string
    lastName: string
  }
}

/** Fields that can be hidden based on tenant configuration */
export type HideableDealField = 'probability'

interface DealFormFieldsProps {
  /**
   * React Hook Form instance - accepts forms with DealFormFieldsData fields.
   * Using 'any' here due to react-hook-form's complex generic types that don't support
   * contravariant form type narrowing for shared components. The component only accesses
   * fields defined in DealFormFieldsData, so runtime safety is maintained.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  form: UseFormReturn<any>
  /** Available pipeline stages */
  stages: Stage[]
  /** Available contacts */
  contacts: Contact[]
  /** Available team members for owner selection */
  teamMembers: TeamMember[]
  /** Available pipelines (only shown in create mode) */
  pipelines?: Pipeline[]
  /** Whether to show pipeline selector (create mode only) */
  showPipelineSelector?: boolean
  /** Enable multi-contact and multi-assignee selection */
  enableMultiSelect?: boolean
  /** Fields to hide (e.g., for automotive tenants that don't use products/companies) */
  hideFields?: HideableDealField[]
  /** Show vehicle picker (for automotive tenants) */
  showVehicle?: boolean
}

export function DealFormFields({
  form,
  stages,
  contacts,
  teamMembers,
  pipelines,
  showPipelineSelector = false,
  enableMultiSelect = false,
  hideFields = [],
  showVehicle = false,
}: DealFormFieldsProps): JSX.Element {
  const {
    register,
    setValue,
    watch,
    formState: { errors },
  } = form

  const watchedPipelineId = watch('pipelineId') as string | undefined
  const watchedContactId = watch('contactId') as string | undefined
  const watchedVehicleId = watch('vehicleId') as string | undefined
  const watchedBranchId = watch('branchId') as string | undefined
  const watchedStageId = watch('stageId') as string | undefined
  const watchedOwnerId = watch('ownerId') as string | undefined
  const watchedContacts = watch('contacts') as DealContactInput[] | undefined
  const watchedAssignees = watch('assignees') as DealAssigneeInput[] | undefined

  // Get stages from selected pipeline (create mode) or use provided stages (edit mode)
  const selectedPipeline = pipelines?.find((p) => p.id === watchedPipelineId)
  const availableStages = showPipelineSelector && selectedPipeline?.stages ? selectedPipeline.stages : stages

  // Handle vehicle selection - auto-fill value from listPrice
  const handleVehicleChange = (vehicleId: string | null, vehicle?: Vehicle) => {
    setValue('vehicleId', vehicleId ?? undefined)
    if (vehicle?.listPrice) {
      setValue('value', vehicle.listPrice)
    }
  }

  // All contacts are available (no company filtering in automotive)
  const filteredContacts = useMemo(() => contacts, [contacts])

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {/* Deal Name */}
      <div className="space-y-2">
        <Label htmlFor="name">Deal Name *</Label>
        <Input id="name" {...register('name')} placeholder="Enter deal name" />
        {errors.name && <p className="text-sm text-destructive">{errors.name.message as string}</p>}
      </div>

      {/* Vehicle - shown for automotive tenants */}
      {showVehicle && (
        <div className="space-y-2">
          <Label>Vehicle</Label>
          <VehicleCombobox
            value={watchedVehicleId}
            onChange={handleVehicleChange}
            placeholder="Search vehicle..."
            allowClear
          />
        </div>
      )}

      {/* Branch - shown for automotive tenants, auto-fills with user's branch */}
      {showVehicle && (
        <div className="space-y-2">
          <Label>Branch</Label>
          <BranchCombobox
            value={watchedBranchId}
            onChange={(branchId) => setValue('branchId', branchId ?? undefined)}
            placeholder="Select branch..."
            autoFill
          />
        </div>
      )}

      {/* Value */}
      <div className="space-y-2">
        <Label htmlFor="value">Value *</Label>
        <Input id="value" type="number" {...register('value')} placeholder="0" />
        {errors.value && <p className="text-sm text-destructive">{errors.value.message as string}</p>}
      </div>

      {/* Probability - hidden for automotive tenants */}
      {!hideFields.includes('probability') && (
        <div className="space-y-2">
          <Label htmlFor="probability">Probability (%)</Label>
          <Input id="probability" type="number" {...register('probability')} placeholder="50" min={0} max={100} />
        </div>
      )}

      {/* Pipeline (create mode only) */}
      {showPipelineSelector && pipelines && (
        <div className="space-y-2">
          <Label>Pipeline *</Label>
          <Select value={watchedPipelineId} onValueChange={(value) => setValue('pipelineId', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select pipeline" />
            </SelectTrigger>
            <SelectContent>
              {pipelines.map((pipeline) => (
                <SelectItem key={pipeline.id} value={pipeline.id}>
                  {pipeline.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.pipelineId && <p className="text-sm text-destructive">{errors.pipelineId.message as string}</p>}
        </div>
      )}

      {/* Stage */}
      <div className="space-y-2">
        <Label>Stage *</Label>
        <Select value={watchedStageId} onValueChange={(value) => setValue('stageId', value)}>
          <SelectTrigger>
            <SelectValue placeholder="Select stage" />
          </SelectTrigger>
          <SelectContent>
            {availableStages.map((stage) => (
              <SelectItem key={stage.id} value={stage.id}>
                {stage.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {errors.stageId && <p className="text-sm text-destructive">{errors.stageId.message as string}</p>}
      </div>

      {/* Contact(s) - Show multi-select or single-select based on mode */}
      {enableMultiSelect ? (
        <div className="space-y-2 sm:col-span-2">
          <Label>Contacts</Label>
          <MultiContactSelector
            value={watchedContacts || []}
            onChange={(newContacts) => setValue('contacts', newContacts)}
          />
        </div>
      ) : (
        <div className="space-y-2">
          <Label>Contact</Label>
          <Select value={watchedContactId || undefined} onValueChange={(value) => setValue('contactId', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select contact" />
            </SelectTrigger>
            <SelectContent>
              {filteredContacts.map((contact) => (
                <SelectItem key={contact.id} value={contact.id}>
                  {contact.firstName} {contact.lastName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Expected Close Date */}
      <div className="space-y-2">
        <Label htmlFor="expectedCloseDate">Expected Close Date</Label>
        <DatePicker
          id="expectedCloseDate"
          value={watch('expectedCloseDate')}
          onChange={(date) => setValue('expectedCloseDate', date || undefined)}
          placeholder="Select date"
        />
      </div>

      {/* Owner/Assignees - Show multi-select or single-select based on mode */}
      {enableMultiSelect ? (
        <div className="space-y-2 sm:col-span-2">
          <Label>Assignees</Label>
          <MultiAssigneeSelector
            value={watchedAssignees || []}
            onChange={(newAssignees) => setValue('assignees', newAssignees)}
          />
        </div>
      ) : (
        <div className="space-y-2">
          <Label>Owner</Label>
          <Select value={watchedOwnerId || undefined} onValueChange={(value) => setValue('ownerId', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select owner" />
            </SelectTrigger>
            <SelectContent>
              {teamMembers.map((member) => (
                <SelectItem key={member.user.id} value={member.user.id}>
                  {member.user.firstName} {member.user.lastName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Notes */}
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="notes">Notes</Label>
        <Textarea id="notes" {...register('notes')} placeholder="Add any notes about this deal..." rows={3} />
      </div>
    </div>
  )
}
