# Automotive Settings Page - Implementation Plan

> **Status**: ✅ Implemented
> **Created**: 2026-02-11
> **Completed**: 2026-02-11
> **Estimated Effort**: 6-8 hours
> **Risk Level**: LOW

## Overview

Create a new Settings page at `/settings/automotive` for configuring dealership-specific trade-in workflow requirements.

**Parent Document**: [TRADE_IN_WORKFLOW_REDESIGN.md](./TRADE_IN_WORKFLOW_REDESIGN.md)

---

## Prerequisites

Before starting, ensure you understand:
1. Existing settings page patterns (see `frontend/src/pages/settings/OrganizationPage.tsx`)
2. Settings component patterns (see `frontend/src/components/settings/TenantSettings.tsx`)
3. Tenant API hooks (see `frontend/src/hooks/api/useTenant.ts`)

---

## Implementation Steps

### Step 1: Create Type Definitions

**File**: `frontend/src/types/tenant.ts` (create or extend)

```typescript
/**
 * Trade-in workflow settings stored in Tenant.settings.tradeIn
 */
export interface TradeInSettings {
  // Photo Requirements
  minPhotosRequired: number
  requireDamagePhotos: boolean

  // Appraisal Requirements
  requireAllConditionRatings: boolean
  requireVinBeforeAppraisal: boolean
  requiredConditionRatings: ConditionRatingType[]

  // Approval Workflow
  approvalThreshold: number | null
  requireManagerApproval: boolean

  // SA Compliance
  requireRoadworthy: boolean
  roadworthyValidityDays: number
  enforceNatisDeadline: boolean
  requireFinanceClearance: boolean

  // Field Locking
  lockVehicleAfterAppraisal: boolean
  lockConditionAfterApproval: boolean
}

export type ConditionRatingType = 'exterior' | 'interior' | 'mechanical' | 'overall'

export const DEFAULT_TRADE_IN_SETTINGS: TradeInSettings = {
  // Photo Requirements
  minPhotosRequired: 4,
  requireDamagePhotos: true,

  // Appraisal Requirements
  requireAllConditionRatings: true,
  requireVinBeforeAppraisal: true,
  requiredConditionRatings: ['exterior', 'interior', 'mechanical', 'overall'],

  // Approval Workflow
  approvalThreshold: 150000, // R150,000
  requireManagerApproval: true,

  // SA Compliance
  requireRoadworthy: true,
  roadworthyValidityDays: 60,
  enforceNatisDeadline: true,
  requireFinanceClearance: true,

  // Field Locking
  lockVehicleAfterAppraisal: true,
  lockConditionAfterApproval: true,
}

/**
 * Extended tenant settings type including trade-in config
 */
export interface TenantSettings {
  tradeIn?: Partial<TradeInSettings>
  // Other settings can be added here
}
```

---

### Step 2: Create Settings Access Hook

**File**: `frontend/src/hooks/useTradeInSettings.ts`

```typescript
import { useTenant } from '@/hooks/api/useTenant'
import { DEFAULT_TRADE_IN_SETTINGS } from '@/types/tenant'
import type { TradeInSettings } from '@/types/tenant'

/**
 * Hook to access trade-in settings with defaults applied
 */
export function useTradeInSettings(): {
  settings: TradeInSettings
  isLoading: boolean
  error: Error | null
} {
  const { data: tenant, isLoading, error } = useTenant()

  const settings: TradeInSettings = {
    ...DEFAULT_TRADE_IN_SETTINGS,
    ...(tenant?.settings?.tradeIn ?? {}),
  }

  return { settings, isLoading, error }
}
```

---

### Step 3: Create Settings Form Component

**File**: `frontend/src/components/settings/TradeInSettings.tsx`

```typescript
import { useState, useEffect } from 'react'
import { Loader2, Car, Camera, ClipboardCheck, Shield, Lock } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useTenant, useUpdateTenant } from '@/hooks/api/useTenant'
import { SettingsSection } from './SettingsSection'
import { DEFAULT_TRADE_IN_SETTINGS } from '@/types/tenant'
import type { TradeInSettings as TradeInSettingsType, ConditionRatingType } from '@/types/tenant'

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
    if (tenant?.settings?.tradeIn) {
      setFormData({
        ...DEFAULT_TRADE_IN_SETTINGS,
        ...tenant.settings.tradeIn,
      })
      setHasChanges(false)
    }
  }, [tenant])

  const handleChange = <K extends keyof TradeInSettingsType>(
    field: K,
    value: TradeInSettingsType[K]
  ) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    setHasChanges(true)
  }

  const handleConditionToggle = (rating: ConditionRatingType, checked: boolean) => {
    const current = formData.requiredConditionRatings
    const updated = checked
      ? [...current, rating]
      : current.filter(r => r !== rating)
    handleChange('requiredConditionRatings', updated)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    try {
      await updateTenant.mutateAsync({
        settings: {
          ...tenant?.settings,
          tradeIn: formData,
        },
      })
      toast.success('Trade-in settings saved')
      setHasChanges(false)
    } catch (err) {
      toast.error('Failed to save settings')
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
                onValueChange={v => handleChange('minPhotosRequired', parseInt(v))}
              >
                <SelectTrigger id="minPhotos">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PHOTO_OPTIONS.map(opt => (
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
                <p className="text-xs text-muted-foreground">
                  When damage is indicated on the appraisal
                </p>
              </div>
              <Switch
                id="damagePhotos"
                checked={formData.requireDamagePhotos}
                onCheckedChange={v => handleChange('requireDamagePhotos', v)}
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
              {CONDITION_RATINGS.map(rating => (
                <label
                  key={rating.id}
                  className="flex items-center gap-2 rounded-lg border p-3 cursor-pointer hover:bg-muted/50"
                >
                  <Checkbox
                    checked={formData.requiredConditionRatings.includes(rating.id)}
                    onCheckedChange={checked => handleConditionToggle(rating.id, !!checked)}
                  />
                  <span className="text-sm">{rating.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border p-3">
            <div className="space-y-0.5">
              <Label htmlFor="requireVin">Require VIN before appraisal</Label>
              <p className="text-xs text-muted-foreground">
                VIN must be entered before appraisal can be completed
              </p>
            </div>
            <Switch
              id="requireVin"
              checked={formData.requireVinBeforeAppraisal}
              onCheckedChange={v => handleChange('requireVinBeforeAppraisal', v)}
            />
          </div>
        </div>
      </SettingsSection>

      {/* Approval Workflow */}
      <SettingsSection
        title="Approval Workflow"
        description="Configure approval thresholds and manager requirements"
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="threshold">Auto-approve threshold (ZAR)</Label>
            <div className="flex gap-2 items-center">
              <span className="text-sm text-muted-foreground">R</span>
              <Input
                id="threshold"
                type="number"
                value={formData.approvalThreshold ?? ''}
                onChange={e => handleChange(
                  'approvalThreshold',
                  e.target.value ? parseInt(e.target.value) : null
                )}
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
              <p className="text-xs text-muted-foreground">
                For trade-ins above the threshold
              </p>
            </div>
            <Switch
              id="managerApproval"
              checked={formData.requireManagerApproval}
              onCheckedChange={v => handleChange('requireManagerApproval', v)}
            />
          </div>
        </div>
      </SettingsSection>

      {/* SA Compliance */}
      <SettingsSection
        title="SA Compliance"
        description="South African regulatory compliance requirements"
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-lg border p-3">
              <div className="space-y-0.5">
                <Label htmlFor="roadworthy">Require roadworthy certificate</Label>
                <p className="text-xs text-muted-foreground">
                  Before sale completion
                </p>
              </div>
              <Switch
                id="roadworthy"
                checked={formData.requireRoadworthy}
                onCheckedChange={v => handleChange('requireRoadworthy', v)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="rwValidity">Roadworthy validity (days)</Label>
              <Input
                id="rwValidity"
                type="number"
                value={formData.roadworthyValidityDays}
                onChange={e => handleChange('roadworthyValidityDays', parseInt(e.target.value) || 60)}
                className="max-w-[100px]"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border p-3">
            <div className="space-y-0.5">
              <Label htmlFor="natis">Enforce NaTIS 21-day deadline</Label>
              <p className="text-xs text-muted-foreground">
                Show warning countdown for ownership transfer
              </p>
            </div>
            <Switch
              id="natis"
              checked={formData.enforceNatisDeadline}
              onCheckedChange={v => handleChange('enforceNatisDeadline', v)}
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border p-3">
            <div className="space-y-0.5">
              <Label htmlFor="financeClearance">Require finance clearance</Label>
              <p className="text-xs text-muted-foreground">
                When outstanding finance exists on the vehicle
              </p>
            </div>
            <Switch
              id="financeClearance"
              checked={formData.requireFinanceClearance}
              onCheckedChange={v => handleChange('requireFinanceClearance', v)}
            />
          </div>
        </div>
      </SettingsSection>

      {/* Field Locking */}
      <SettingsSection
        title="Field Locking"
        description="Control when fields become read-only during the workflow"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-lg border p-3">
            <div className="space-y-0.5">
              <Label htmlFor="lockVehicle">Lock vehicle details after appraisal</Label>
              <p className="text-xs text-muted-foreground">
                Make, Model, Year, VIN, Registration become read-only
              </p>
            </div>
            <Switch
              id="lockVehicle"
              checked={formData.lockVehicleAfterAppraisal}
              onCheckedChange={v => handleChange('lockVehicleAfterAppraisal', v)}
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border p-3">
            <div className="space-y-0.5">
              <Label htmlFor="lockCondition">Lock condition after approval</Label>
              <p className="text-xs text-muted-foreground">
                Condition ratings become read-only after manager approval
              </p>
            </div>
            <Switch
              id="lockCondition"
              checked={formData.lockConditionAfterApproval}
              onCheckedChange={v => handleChange('lockConditionAfterApproval', v)}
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
```

---

### Step 4: Create Settings Page

**File**: `frontend/src/pages/settings/AutomotivePage.tsx`

```typescript
import { SettingsPageWrapper } from '@/components/settings'
import { TradeInSettings } from '@/components/settings/TradeInSettings'

/**
 * Automotive settings page.
 *
 * Configures trade-in workflow requirements, photo minimums,
 * approval thresholds, and SA compliance toggles.
 */
export default function AutomotivePage() {
  return (
    <SettingsPageWrapper
      title="Automotive"
      description="Configure trade-in workflow and compliance settings"
      breadcrumbs={[{ label: 'Automotive' }]}
      maxWidth="2xl"
    >
      <TradeInSettings />
    </SettingsPageWrapper>
  )
}
```

---

### Step 5: Update Settings Landing Page

**File**: `frontend/src/pages/SettingsLanding.tsx`

Add to the `settingsGroups` array, in the "Account Settings" group:

```typescript
import { Car } from 'lucide-react'

// Add to Account Settings group (or create new "Industry Settings" group)
{
  to: '/settings/automotive',
  icon: Car,
  title: 'Automotive',
  description: 'Trade-in workflow, approval thresholds, and compliance settings',
}
```

**Full diff:**

```diff
+ import { Car } from 'lucide-react'

const settingsGroups: SettingsGroup[] = [
  {
    title: 'Personal Settings',
    // ...existing cards
  },
  {
    title: 'Account Settings',
    description: 'Manage your workspace and team',
    cards: [
      // ...existing cards
+     {
+       to: '/settings/automotive',
+       icon: Car,
+       title: 'Automotive',
+       description: 'Trade-in workflow, approval thresholds, and compliance settings',
+     },
    ],
  },
  // ...
]
```

---

### Step 6: Add Route to App.tsx

**File**: `frontend/src/App.tsx`

Add lazy import and route:

```typescript
// Add with other settings page imports (~line 50-60)
const AutomotivePage = lazy(() => import('@/pages/settings/AutomotivePage'))

// Add route inside the settings routes section (~line 430-445)
<Route
  path="settings/automotive"
  element={
    <Suspense fallback={<PageLoader />}>
      <AutomotivePage />
    </Suspense>
  }
/>
```

---

### Step 7: Export from Settings Components Index

**File**: `frontend/src/components/settings/index.ts`

```typescript
// Add export
export { TradeInSettings } from './TradeInSettings'
```

---

### Step 8: Update useTenant Hook Types (if needed)

**File**: `frontend/src/hooks/api/useTenant.ts`

Ensure the tenant type supports the settings JSON with tradeIn:

```typescript
// Add to UpdateTenantInput type (if not already flexible)
interface UpdateTenantInput {
  // ...existing fields
  settings?: {
    tradeIn?: Partial<TradeInSettings>
    // other settings...
  }
}
```

---

## Testing Checklist

After implementation, verify:

- [x] Navigate to Settings → click Automotive card
- [x] Page loads without errors
- [x] Form shows default values on first load
- [x] Change photo requirement → Save → Refresh → Value persists
- [x] Toggle all switches → Save → Refresh → Values persist
- [x] Change threshold → Save → Refresh → Value persists
- [x] "Save Changes" button disabled when no changes
- [x] Toast shows on successful save
- [x] Toast shows on error

---

## Files Summary

### New Files (4)

| File | Lines (est.) |
|------|--------------|
| `frontend/src/types/tenant.ts` | ~50 |
| `frontend/src/hooks/useTradeInSettings.ts` | ~25 |
| `frontend/src/components/settings/TradeInSettings.tsx` | ~250 |
| `frontend/src/pages/settings/AutomotivePage.tsx` | ~20 |

### Modified Files (3)

| File | Changes |
|------|---------|
| `frontend/src/pages/SettingsLanding.tsx` | Add 1 card (~10 lines) |
| `frontend/src/App.tsx` | Add import + route (~15 lines) |
| `frontend/src/components/settings/index.ts` | Add 1 export (~1 line) |

**Total Estimated Lines**: ~370

---

## Future Enhancements (Out of Scope)

These are not part of this implementation but noted for future:

1. **Branch-level overrides** - Allow different settings per branch
2. **Role-based access** - Limit who can change settings
3. **Audit log** - Track settings changes
4. **Import/Export** - Bulk settings management
5. **Vehicle-specific settings** - Different requirements for different vehicle types

---

## Next Steps After Completion

Once this settings page is complete:

1. ~~**Stage 4**: Implement the Overview Tab workflow form that reads these settings~~ ✅ Complete
2. ~~The workflow form will use `useTradeInSettings()` hook to determine required fields~~ ✅ Implemented
3. ~~Field validation and locking will respect the settings values~~ ✅ Implemented

## Implementation Notes

**Files Created:**
- `frontend/src/types/tenant-settings.ts` - Type definitions (not `tenant.ts` as planned)
- `frontend/src/hooks/useTradeInSettings.ts` - Settings access hook
- `frontend/src/components/settings/TradeInSettings.tsx` - Settings form component
- `frontend/src/pages/settings/AutomotivePage.tsx` - Settings page wrapper

**Files Modified:**
- `frontend/src/pages/SettingsLanding.tsx` - Added Automotive card
- `frontend/src/App.tsx` - Added route
- `frontend/src/components/settings/index.ts` - Added export
