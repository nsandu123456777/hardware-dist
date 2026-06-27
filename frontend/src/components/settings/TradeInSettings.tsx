/**
 * Trade-In Settings Component
 *
 * Configures trade-in workflow requirements including photo minimums,
 * appraisal requirements, approval thresholds, SA compliance, and field locking.
 * Settings are stored in Tenant.settings.tradeIn JSON field.
 */

import { useState, useEffect } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useTenant, useUpdateTenant } from '@/hooks/api/useTenant'
import { SettingsSection } from './SettingsSection'
import { DEFAULT_TRADE_IN_SETTINGS } from '@/types/tenant-settings'
import type { TradeInSettings as TradeInSettingsType, ConditionRatingType } from '@/types/tenant-settings'

const PHOTO_OPTIONS = [
  { value: '0', label: 'Not required' },
  { value: '2', label: '2 photos' },
  { value: '4', label: '4 photos (recommended)' },
  { value: '6', label: '6 photos' },
  { value: '8', label: '8 photos' },
]

const CONDITION_RATINGS: { id: ConditionRatingType; label: string }[] = [
  { id: 'exterior', label: 'Exterior' },
  { id: 'interior', label: 'Interior' },
  { id: 'mechanical', label: 'Mechanical' },
  { id: 'overall', label: 'Overall' },
]

export function TradeInSettings() {
  const { data: tenant, isLoading, error } = useTenant()
  const updateTenant = useUpdateTenant()

  const [formData, setFormData] = useState<TradeInSettingsType>(DEFAULT_TRADE_IN_SETTINGS)
  const [hasChanges, setHasChanges] = useState(false)

  // Initialize form from tenant settings
  useEffect(() => {
    if (tenant) {
      const tenantSettings = (tenant.settings as { tradeIn?: Partial<TradeInSettingsType> })?.tradeIn
      setFormData({
        ...DEFAULT_TRADE_IN_SETTINGS,
        ...(tenantSettings ?? {}),
      })
      setHasChanges(false)
    }
  }, [tenant])

  const handleChange = <K extends keyof TradeInSettingsType>(field: K, value: TradeInSettingsType[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    setHasChanges(true)
  }

  const handleConditionToggle = (rating: ConditionRatingType, checked: boolean) => {
    const current = formData.requiredConditionRatings
    const updated = checked ? [...current, rating] : current.filter((r) => r !== rating)
    handleChange('requiredConditionRatings', updated)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    try {
      await updateTenant.mutateAsync({
        settings: {
          ...(tenant?.settings ?? {}),
          tradeIn: formData,
        },
      })
      toast.success('Trade-in settings saved')
      setHasChanges(false)
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } }
      toast.error(error.response?.data?.message || 'Failed to save settings')
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-6 text-center">
        <p className="text-destructive">Failed to load settings</p>
        <Button variant="outline" size="sm" className="mt-4" onClick={() => window.location.reload()}>
          Retry
        </Button>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Photo Requirements */}
      <SettingsSection
        title="Photo Requirements"
        description="Configure minimum photo requirements for trade-in appraisals"
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="minPhotos">Minimum photos required</Label>
              <Select
                value={formData.minPhotosRequired.toString()}
                onValueChange={(v) => handleChange('minPhotosRequired', parseInt(v))}
              >
                <SelectTrigger id="minPhotos">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PHOTO_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between rounded-lg border p-3">
              <div className="space-y-0.5">
                <Label htmlFor="damagePhotos">Require damage photos</Label>
                <p className="text-xs text-muted-foreground">When damage is indicated on the appraisal</p>
              </div>
              <Switch
                id="damagePhotos"
                checked={formData.requireDamagePhotos}
                onCheckedChange={(v) => handleChange('requireDamagePhotos', v)}
              />
            </div>
          </div>
        </div>
      </SettingsSection>

      {/* Appraisal Requirements */}
      <SettingsSection
        title="Appraisal Requirements"
        description="Define which fields are required to complete an appraisal"
      >
        <div className="space-y-4">
          <div className="space-y-3">
            <Label>Required condition ratings</Label>
            <div className="grid grid-cols-2 gap-2">
              {CONDITION_RATINGS.map((rating) => (
                <label
                  key={rating.id}
                  className="flex items-center gap-2 rounded-lg border p-3 cursor-pointer hover:bg-muted/50"
                >
                  <Checkbox
                    checked={formData.requiredConditionRatings.includes(rating.id)}
                    onCheckedChange={(checked) => handleConditionToggle(rating.id, !!checked)}
                  />
                  <span className="text-sm">{rating.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border p-3">
            <div className="space-y-0.5">
              <Label htmlFor="requireVin">Require VIN before appraisal</Label>
              <p className="text-xs text-muted-foreground">VIN must be entered before appraisal can be completed</p>
            </div>
            <Switch
              id="requireVin"
              checked={formData.requireVinBeforeAppraisal}
              onCheckedChange={(v) => handleChange('requireVinBeforeAppraisal', v)}
            />
          </div>
        </div>
      </SettingsSection>

      {/* Approval Workflow */}
      <SettingsSection title="Approval Workflow" description="Configure approval thresholds and manager requirements">
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="threshold">Auto-approve threshold (ZAR)</Label>
            <div className="flex gap-2 items-center">
              <span className="text-sm text-muted-foreground">R</span>
              <Input
                id="threshold"
                type="number"
                value={formData.approvalThreshold ?? ''}
                onChange={(e) => handleChange('approvalThreshold', e.target.value ? parseInt(e.target.value) : null)}
                placeholder="150000"
                className="max-w-[200px]"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Trade-ins below this value are auto-approved. Leave empty to always require approval.
            </p>
          </div>

          <div className="flex items-center justify-between rounded-lg border p-3">
            <div className="space-y-0.5">
              <Label htmlFor="managerApproval">Require manager approval</Label>
              <p className="text-xs text-muted-foreground">For trade-ins above the threshold</p>
            </div>
            <Switch
              id="managerApproval"
              checked={formData.requireManagerApproval}
              onCheckedChange={(v) => handleChange('requireManagerApproval', v)}
            />
          </div>
        </div>
      </SettingsSection>

      {/* SA Compliance */}
      <SettingsSection title="SA Compliance" description="South African regulatory compliance requirements">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-lg border p-3">
              <div className="space-y-0.5">
                <Label htmlFor="roadworthy">Require roadworthy certificate</Label>
                <p className="text-xs text-muted-foreground">Before sale completion</p>
              </div>
              <Switch
                id="roadworthy"
                checked={formData.requireRoadworthy}
                onCheckedChange={(v) => handleChange('requireRoadworthy', v)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="rwValidity">Roadworthy validity (days)</Label>
              <Input
                id="rwValidity"
                type="number"
                value={formData.roadworthyValidityDays}
                onChange={(e) => handleChange('roadworthyValidityDays', parseInt(e.target.value) || 60)}
                className="max-w-[100px]"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border p-3">
            <div className="space-y-0.5">
              <Label htmlFor="natis">Enforce NaTIS 21-day deadline</Label>
              <p className="text-xs text-muted-foreground">Show warning countdown for ownership transfer</p>
            </div>
            <Switch
              id="natis"
              checked={formData.enforceNatisDeadline}
              onCheckedChange={(v) => handleChange('enforceNatisDeadline', v)}
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border p-3">
            <div className="space-y-0.5">
              <Label htmlFor="financeClearance">Require finance clearance</Label>
              <p className="text-xs text-muted-foreground">When outstanding finance exists on the vehicle</p>
            </div>
            <Switch
              id="financeClearance"
              checked={formData.requireFinanceClearance}
              onCheckedChange={(v) => handleChange('requireFinanceClearance', v)}
            />
          </div>
        </div>
      </SettingsSection>

      {/* Field Locking */}
      <SettingsSection title="Field Locking" description="Control when fields become read-only during the workflow">
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-lg border p-3">
            <div className="space-y-0.5">
              <Label htmlFor="lockVehicle">Lock vehicle details after appraisal</Label>
              <p className="text-xs text-muted-foreground">Make, Model, Year, VIN, Registration become read-only</p>
            </div>
            <Switch
              id="lockVehicle"
              checked={formData.lockVehicleAfterAppraisal}
              onCheckedChange={(v) => handleChange('lockVehicleAfterAppraisal', v)}
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border p-3">
            <div className="space-y-0.5">
              <Label htmlFor="lockCondition">Lock condition after approval</Label>
              <p className="text-xs text-muted-foreground">Condition ratings become read-only after manager approval</p>
            </div>
            <Switch
              id="lockCondition"
              checked={formData.lockConditionAfterApproval}
              onCheckedChange={(v) => handleChange('lockConditionAfterApproval', v)}
            />
          </div>
        </div>
      </SettingsSection>

      {/* Save Button */}
      <div className="flex justify-end">
        <Button type="submit" disabled={updateTenant.isPending || !hasChanges}>
          {updateTenant.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          Save Changes
        </Button>
      </div>
    </form>
  )
}

export default TradeInSettings
