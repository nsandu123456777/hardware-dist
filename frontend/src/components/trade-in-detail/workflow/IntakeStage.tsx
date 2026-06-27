/**
 * IntakeStage Component
 *
 * Stage 1: Vehicle details and contact information.
 */

import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { WorkflowField, WorkflowFieldGrid, WorkflowFieldFull } from './WorkflowField'
import { StageSection } from './StageSection'
import type { TradeIn } from '@/types/trade-in'
import type { StageInfo } from '@/hooks/useTradeInWorkflow'

const FUEL_OPTIONS = [
  { value: 'PETROL', label: 'Petrol' },
  { value: 'DIESEL', label: 'Diesel' },
  { value: 'HYBRID', label: 'Hybrid' },
  { value: 'ELECTRIC', label: 'Electric' },
  { value: 'PLUGIN_HYBRID', label: 'Plug-in Hybrid' },
]

const TRANSMISSION_OPTIONS = [
  { value: 'MANUAL', label: 'Manual' },
  { value: 'AUTOMATIC', label: 'Automatic' },
  { value: 'CVT', label: 'CVT' },
  { value: 'DCT', label: 'DCT' },
]

interface IntakeStageProps {
  tradeIn: TradeIn
  stage: StageInfo
  isFieldLocked: (field: string) => boolean
  isFieldRequired: (field: string) => boolean
  onFieldChange: (field: string, value: unknown) => void
}

export function IntakeStage({ tradeIn, stage, isFieldLocked, isFieldRequired, onFieldChange }: IntakeStageProps) {
  const handleBlur = (field: string) => (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    onFieldChange(field, e.target.value)
  }

  const handleSelectChange = (field: string) => (value: string) => {
    onFieldChange(field, value || null)
  }

  return (
    <StageSection stage={stage}>
      {/* Vehicle Identification */}
      <div className="space-y-4">
        <h4 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Vehicle Identification</h4>

        <WorkflowFieldGrid>
          <WorkflowField
            label="VIN"
            htmlFor="vin"
            required={isFieldRequired('vin')}
            complete={!!tradeIn.vin}
            locked={isFieldLocked('vin')}
          >
            <Input
              id="vin"
              defaultValue={tradeIn.vin || ''}
              onBlur={handleBlur('vin')}
              placeholder="Enter VIN"
              disabled={isFieldLocked('vin')}
              className="font-mono"
            />
          </WorkflowField>

          <WorkflowField
            label="Registration"
            htmlFor="registrationNo"
            complete={!!tradeIn.registrationNo}
            locked={isFieldLocked('registrationNo')}
          >
            <Input
              id="registrationNo"
              defaultValue={tradeIn.registrationNo || ''}
              onBlur={handleBlur('registrationNo')}
              placeholder="e.g., CA 123-456"
              disabled={isFieldLocked('registrationNo')}
              className="uppercase"
            />
          </WorkflowField>
        </WorkflowFieldGrid>
      </div>

      {/* Vehicle Details */}
      <div className="space-y-4 mt-6">
        <h4 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Vehicle Details</h4>

        <WorkflowFieldGrid>
          <WorkflowField
            label="Make"
            htmlFor="make"
            required={isFieldRequired('make')}
            complete={!!tradeIn.make}
            locked={isFieldLocked('make')}
          >
            <Input
              id="make"
              defaultValue={tradeIn.make}
              onBlur={handleBlur('make')}
              placeholder="e.g., Toyota"
              disabled={isFieldLocked('make')}
            />
          </WorkflowField>

          <WorkflowField
            label="Model"
            htmlFor="model"
            required={isFieldRequired('model')}
            complete={!!tradeIn.model}
            locked={isFieldLocked('model')}
          >
            <Input
              id="model"
              defaultValue={tradeIn.model}
              onBlur={handleBlur('model')}
              placeholder="e.g., Corolla"
              disabled={isFieldLocked('model')}
            />
          </WorkflowField>

          <WorkflowField
            label="Variant"
            htmlFor="variant"
            complete={!!tradeIn.variant}
            locked={isFieldLocked('variant')}
          >
            <Input
              id="variant"
              defaultValue={tradeIn.variant || ''}
              onBlur={handleBlur('variant')}
              placeholder="e.g., 1.8 XR"
              disabled={isFieldLocked('variant')}
            />
          </WorkflowField>

          <WorkflowField
            label="Year"
            htmlFor="year"
            required={isFieldRequired('year')}
            complete={!!tradeIn.year}
            locked={isFieldLocked('year')}
          >
            <Input
              id="year"
              type="number"
              defaultValue={tradeIn.year}
              onBlur={(e) => onFieldChange('year', parseInt(e.target.value) || null)}
              min={1900}
              max={new Date().getFullYear() + 1}
              disabled={isFieldLocked('year')}
            />
          </WorkflowField>

          <WorkflowField
            label="Mileage"
            htmlFor="mileage"
            required={isFieldRequired('mileage')}
            complete={tradeIn.mileage > 0}
            locked={isFieldLocked('mileage')}
          >
            <div className="flex gap-2">
              <Input
                id="mileage"
                type="number"
                defaultValue={tradeIn.mileage}
                onBlur={(e) => onFieldChange('mileage', parseInt(e.target.value) || 0)}
                min={0}
                className="flex-1"
                disabled={isFieldLocked('mileage')}
              />
              <Select
                defaultValue={tradeIn.mileageUnit}
                onValueChange={handleSelectChange('mileageUnit')}
                disabled={isFieldLocked('mileageUnit')}
              >
                <SelectTrigger className="w-20">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="km">km</SelectItem>
                  <SelectItem value="mi">mi</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </WorkflowField>

          <WorkflowField label="Body Type" htmlFor="bodyType" complete={!!tradeIn.bodyType}>
            <Input
              id="bodyType"
              defaultValue={tradeIn.bodyType || ''}
              onBlur={handleBlur('bodyType')}
              placeholder="e.g., Sedan, SUV"
            />
          </WorkflowField>
        </WorkflowFieldGrid>
      </div>

      {/* Technical Specs */}
      <div className="space-y-4 mt-6">
        <h4 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Technical Specifications</h4>

        <WorkflowFieldGrid>
          <WorkflowField label="Fuel Type" htmlFor="fuelType" complete={!!tradeIn.fuelType}>
            <Select defaultValue={tradeIn.fuelType || ''} onValueChange={handleSelectChange('fuelType')}>
              <SelectTrigger id="fuelType">
                <SelectValue placeholder="Select fuel type" />
              </SelectTrigger>
              <SelectContent>
                {FUEL_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </WorkflowField>

          <WorkflowField label="Transmission" htmlFor="transmission" complete={!!tradeIn.transmission}>
            <Select defaultValue={tradeIn.transmission || ''} onValueChange={handleSelectChange('transmission')}>
              <SelectTrigger id="transmission">
                <SelectValue placeholder="Select transmission" />
              </SelectTrigger>
              <SelectContent>
                {TRANSMISSION_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </WorkflowField>

          <WorkflowField label="Engine Size" htmlFor="engineSize" complete={!!tradeIn.engineSize}>
            <Input
              id="engineSize"
              defaultValue={tradeIn.engineSize || ''}
              onBlur={handleBlur('engineSize')}
              placeholder="e.g., 1.8L, 2.0T"
            />
          </WorkflowField>

          <WorkflowField label="Drivetrain" htmlFor="drivetrain" complete={!!tradeIn.drivetrain}>
            <Select defaultValue={tradeIn.drivetrain || ''} onValueChange={handleSelectChange('drivetrain')}>
              <SelectTrigger id="drivetrain">
                <SelectValue placeholder="Select drivetrain" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="FWD">Front-Wheel Drive</SelectItem>
                <SelectItem value="RWD">Rear-Wheel Drive</SelectItem>
                <SelectItem value="AWD">All-Wheel Drive</SelectItem>
                <SelectItem value="FOUR_WD">4x4</SelectItem>
              </SelectContent>
            </Select>
          </WorkflowField>

          <WorkflowField label="Exterior Color" htmlFor="exteriorColor" complete={!!tradeIn.exteriorColor}>
            <Input
              id="exteriorColor"
              defaultValue={tradeIn.exteriorColor || ''}
              onBlur={handleBlur('exteriorColor')}
              placeholder="e.g., Silver Metallic"
            />
          </WorkflowField>

          <WorkflowField label="Interior Color" htmlFor="interiorColor" complete={!!tradeIn.interiorColor}>
            <Input
              id="interiorColor"
              defaultValue={tradeIn.interiorColor || ''}
              onBlur={handleBlur('interiorColor')}
              placeholder="e.g., Black Leather"
            />
          </WorkflowField>
        </WorkflowFieldGrid>
      </div>

      {/* Customer Notes */}
      <div className="space-y-4 mt-6">
        <h4 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Notes</h4>

        <WorkflowFieldFull>
          <WorkflowField label="Customer Notes" htmlFor="customerNotes" complete={!!tradeIn.customerNotes}>
            <Textarea
              id="customerNotes"
              defaultValue={tradeIn.customerNotes || ''}
              onBlur={handleBlur('customerNotes')}
              placeholder="Notes from the customer about the vehicle..."
              rows={3}
            />
          </WorkflowField>
        </WorkflowFieldFull>
      </div>

      {/* Contact Display */}
      {tradeIn.contacts.length > 0 && (
        <div className="space-y-4 mt-6">
          <h4 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Contact</h4>
          <div className="rounded-lg border p-3 bg-muted/30">
            {tradeIn.contacts.map((tc) => (
              <div key={tc.id} className="flex items-center gap-2">
                <span className="text-sm font-medium">
                  {tc.contact.firstName} {tc.contact.lastName}
                </span>
                {tc.isPrimary && (
                  <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded">Primary</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </StageSection>
  )
}
