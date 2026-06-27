/**
 * AppraisalStage Component
 *
 * Stage 2: Condition assessment, valuation, and photos.
 * Photos are uploaded inline via PhotoSlotsGrid.
 */

import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { TooltipProvider } from '@/components/ui/tooltip'
import { WorkflowField, WorkflowFieldGrid, WorkflowFieldFull } from './WorkflowField'
import { StageSection } from './StageSection'
import { PhotoSlotsGrid } from './PhotoSlotsGrid'
import { formatCurrency } from '@/lib/currency'
import type { TradeIn, ConditionRating, TradeInMediaItem } from '@/types/trade-in'
import type { StageInfo } from '@/hooks/useTradeInWorkflow'
import type { TradeInSettings } from '@/types/tenant-settings'
import type { TradeInPhotoType } from '@/types/trade-in-media'

const CONDITION_OPTIONS: { value: ConditionRating; label: string; color: string }[] = [
  { value: 'EXCELLENT', label: 'Excellent', color: 'text-green-600' },
  { value: 'GOOD', label: 'Good', color: 'text-blue-600' },
  { value: 'FAIR', label: 'Fair', color: 'text-amber-600' },
  { value: 'POOR', label: 'Poor', color: 'text-red-600' },
]

interface AppraisalStageProps {
  tradeIn: TradeIn
  stage: StageInfo
  settings: TradeInSettings
  mediaItems: TradeInMediaItem[]
  isFieldLocked: (field: string) => boolean
  onFieldChange: (field: string, value: unknown) => void
  onPhotoUpload: (file: File, photoType: TradeInPhotoType) => Promise<void>
  onPhotoDelete: (mediaItem: TradeInMediaItem) => Promise<void>
}

export function AppraisalStage({
  tradeIn,
  stage,
  settings,
  mediaItems,
  isFieldLocked,
  onFieldChange,
  onPhotoUpload,
  onPhotoDelete,
}: AppraisalStageProps) {
  const [hasDamage, setHasDamage] = useState(tradeIn.hasDamage)
  const [hasServiceHistory, setHasServiceHistory] = useState(tradeIn.hasServiceHistory)

  const handleConditionChange = (field: string) => (value: string) => {
    onFieldChange(field, value || null)
  }

  const handleNumberChange = (field: string) => (e: React.FocusEvent<HTMLInputElement>) => {
    const value = e.target.value ? parseFloat(e.target.value) : null
    onFieldChange(field, value)
  }

  const handleDamageToggle = (checked: boolean) => {
    setHasDamage(checked)
    onFieldChange('hasDamage', checked)
    if (!checked) {
      onFieldChange('damageDescription', null)
    }
  }

  const handleServiceHistoryToggle = (checked: boolean) => {
    setHasServiceHistory(checked)
    onFieldChange('hasServiceHistory', checked)
  }

  return (
    <StageSection stage={stage}>
      {/* Condition Assessment */}
      <div className="space-y-4">
        <h4 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Condition Assessment</h4>

        <WorkflowFieldGrid>
          {settings.requiredConditionRatings.includes('exterior') && (
            <WorkflowField
              label="Exterior Condition"
              htmlFor="exteriorCondition"
              required
              complete={!!tradeIn.exteriorCondition}
              locked={isFieldLocked('exteriorCondition')}
            >
              <Select
                defaultValue={tradeIn.exteriorCondition || ''}
                onValueChange={handleConditionChange('exteriorCondition')}
                disabled={isFieldLocked('exteriorCondition')}
              >
                <SelectTrigger id="exteriorCondition">
                  <SelectValue placeholder="Select condition" />
                </SelectTrigger>
                <SelectContent>
                  {CONDITION_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      <span className={opt.color}>{opt.label}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </WorkflowField>
          )}

          {settings.requiredConditionRatings.includes('interior') && (
            <WorkflowField
              label="Interior Condition"
              htmlFor="interiorCondition"
              required
              complete={!!tradeIn.interiorCondition}
              locked={isFieldLocked('interiorCondition')}
            >
              <Select
                defaultValue={tradeIn.interiorCondition || ''}
                onValueChange={handleConditionChange('interiorCondition')}
                disabled={isFieldLocked('interiorCondition')}
              >
                <SelectTrigger id="interiorCondition">
                  <SelectValue placeholder="Select condition" />
                </SelectTrigger>
                <SelectContent>
                  {CONDITION_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      <span className={opt.color}>{opt.label}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </WorkflowField>
          )}

          {settings.requiredConditionRatings.includes('mechanical') && (
            <WorkflowField
              label="Mechanical Condition"
              htmlFor="mechanicalCondition"
              required
              complete={!!tradeIn.mechanicalCondition}
              locked={isFieldLocked('mechanicalCondition')}
            >
              <Select
                defaultValue={tradeIn.mechanicalCondition || ''}
                onValueChange={handleConditionChange('mechanicalCondition')}
                disabled={isFieldLocked('mechanicalCondition')}
              >
                <SelectTrigger id="mechanicalCondition">
                  <SelectValue placeholder="Select condition" />
                </SelectTrigger>
                <SelectContent>
                  {CONDITION_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      <span className={opt.color}>{opt.label}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </WorkflowField>
          )}

          {settings.requiredConditionRatings.includes('overall') && (
            <WorkflowField
              label="Overall Condition"
              htmlFor="overallCondition"
              required
              complete={!!tradeIn.overallCondition}
              locked={isFieldLocked('overallCondition')}
            >
              <Select
                defaultValue={tradeIn.overallCondition || ''}
                onValueChange={handleConditionChange('overallCondition')}
                disabled={isFieldLocked('overallCondition')}
              >
                <SelectTrigger id="overallCondition">
                  <SelectValue placeholder="Select condition" />
                </SelectTrigger>
                <SelectContent>
                  {CONDITION_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      <span className={opt.color}>{opt.label}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </WorkflowField>
          )}
        </WorkflowFieldGrid>

        {/* Service History & Damage Toggles */}
        <div className="flex flex-wrap gap-6 pt-2">
          <div className="flex items-center gap-2">
            <Checkbox id="hasServiceHistory" checked={hasServiceHistory} onCheckedChange={handleServiceHistoryToggle} />
            <Label htmlFor="hasServiceHistory" className="text-sm cursor-pointer">
              Has service history
            </Label>
          </div>

          <div className="flex items-center gap-2">
            <Checkbox id="hasDamage" checked={hasDamage} onCheckedChange={handleDamageToggle} />
            <Label htmlFor="hasDamage" className="text-sm cursor-pointer">
              Has damage
            </Label>
          </div>
        </div>

        {/* Damage Description */}
        {hasDamage && (
          <WorkflowFieldFull>
            <WorkflowField
              label="Damage Description"
              htmlFor="damageDescription"
              required
              complete={!!tradeIn.damageDescription}
            >
              <Textarea
                id="damageDescription"
                defaultValue={tradeIn.damageDescription || ''}
                onBlur={(e) => onFieldChange('damageDescription', e.target.value || null)}
                placeholder="Describe all damage, dents, scratches, mechanical issues..."
                rows={3}
              />
            </WorkflowField>
          </WorkflowFieldFull>
        )}
      </div>

      {/* Photos - Inline Upload Grid */}
      <div className="space-y-4 mt-6">
        <h4 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Vehicle Photos</h4>

        <TooltipProvider>
          <PhotoSlotsGrid
            tradeInId={tradeIn.id}
            mediaItems={mediaItems}
            onUpload={onPhotoUpload}
            onDelete={onPhotoDelete}
            disabled={isFieldLocked('photos')}
            showDamageSection={settings.requireDamagePhotos}
            hasDamage={hasDamage}
          />
        </TooltipProvider>
      </div>

      {/* Valuation */}
      <div className="space-y-4 mt-6">
        <h4 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Valuation</h4>

        <WorkflowFieldGrid>
          <WorkflowField
            label="Market Value"
            htmlFor="marketValue"
            complete={tradeIn.marketValue !== null}
            locked={isFieldLocked('marketValue')}
            description="Estimated market value for this vehicle"
          >
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">R</span>
              <Input
                id="marketValue"
                type="number"
                defaultValue={tradeIn.marketValue || ''}
                onBlur={handleNumberChange('marketValue')}
                placeholder="0"
                disabled={isFieldLocked('marketValue')}
              />
            </div>
          </WorkflowField>

          <WorkflowField
            label="Offered Value"
            htmlFor="offeredValue"
            required
            complete={tradeIn.offeredValue !== null}
            locked={isFieldLocked('offeredValue')}
            description="Our offer to the customer"
          >
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">R</span>
              <Input
                id="offeredValue"
                type="number"
                defaultValue={tradeIn.offeredValue || ''}
                onBlur={handleNumberChange('offeredValue')}
                placeholder="0"
                disabled={isFieldLocked('offeredValue')}
              />
            </div>
          </WorkflowField>
        </WorkflowFieldGrid>

        {/* Value Summary */}
        {(tradeIn.marketValue || tradeIn.offeredValue) && (
          <div className="rounded-lg bg-muted/30 p-3 mt-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Market Value</span>
              <span>{tradeIn.marketValue ? formatCurrency(tradeIn.marketValue, tradeIn.currency) : '-'}</span>
            </div>
            <div className="flex justify-between text-sm mt-1">
              <span className="text-muted-foreground">Offered Value</span>
              <span className="font-medium">
                {tradeIn.offeredValue ? formatCurrency(tradeIn.offeredValue, tradeIn.currency) : '-'}
              </span>
            </div>
            {tradeIn.marketValue && tradeIn.offeredValue && (
              <div className="flex justify-between text-xs mt-2 pt-2 border-t border-border/50">
                <span className="text-muted-foreground">Margin</span>
                <span className={tradeIn.marketValue > tradeIn.offeredValue ? 'text-green-600' : 'text-amber-600'}>
                  {formatCurrency(tradeIn.marketValue - tradeIn.offeredValue, tradeIn.currency)}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Appraisal Notes */}
      <div className="space-y-4 mt-6">
        <h4 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Appraisal Notes</h4>

        <WorkflowFieldFull>
          <WorkflowField label="Internal Appraisal Notes" htmlFor="appraisalNotes" complete={!!tradeIn.appraisalNotes}>
            <Textarea
              id="appraisalNotes"
              defaultValue={tradeIn.appraisalNotes || ''}
              onBlur={(e) => onFieldChange('appraisalNotes', e.target.value || null)}
              placeholder="Internal notes about the appraisal, valuation rationale..."
              rows={3}
            />
          </WorkflowField>
        </WorkflowFieldFull>
      </div>
    </StageSection>
  )
}
