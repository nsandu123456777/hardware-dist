# VehicleDetail Page Redesign - Implementation Plan

## Overview

Redesign the VehicleDetail page to follow the established compact UI patterns (text-xs, h-7 heights, gap-1.5 spacing) and implement a DataList component following Chakra UI's semantic HTML pattern.

---

## Current Problems

### Functional Issues
1. **Status dropdown** - May have click handling issues with Badge as trigger
2. **Delete confirmation** - Uses `window.confirm()` instead of Dialog
3. **No loading states** - Status changes don't show pending state

### Layout Issues
1. **Typography too large** - `text-2xl` title, `text-sm` labels (should be `text-xs`)
2. **Icons too large** - `h-5 w-5` (should be `h-3.5 w-3.5`)
3. **Spacing too generous** - `gap-3/4`, `space-y-6` (should be `gap-1.5/2`, `space-y-3/4`)
4. **Gallery hidden in tab** - Primary image not visible immediately
5. **Too many Card wrappers** - Visual noise, wastes vertical space
6. **Missing key info** - Days in stock, notes, trade-in source not shown

---

## Design Patterns to Follow

### Typography Scale (from button.tsx, input.tsx)
| Element | Size |
|---------|------|
| Page title | `text-sm font-medium` |
| Section headers | `text-xs font-medium uppercase tracking-wider text-muted-foreground` |
| Labels | `text-xs text-muted-foreground` |
| Values | `text-xs` or `text-xs font-medium` |
| Prices | `text-sm font-semibold` for primary, `text-xs` for secondary |

### Spacing
| Context | Value |
|---------|-------|
| Between items in list | `space-y-1.5` or `gap-1.5` |
| Between sections | `space-y-4` |
| Page sections | `space-y-6` |
| Icon to text | `gap-1.5` |

### Icons
- Standard: `h-3.5 w-3.5`
- Hero/feature: `h-4 w-4`

---

## Components to Create

### 1. DataList Component (`components/ui/data-list.tsx`)

Following Chakra UI's semantic HTML pattern with `<dl>`, `<dt>`, `<dd>`:

```tsx
// Root wrapper
export function DataList({ children, className, orientation = 'horizontal' })

// Individual item
export function DataListItem({ label, value, icon, className, labelClassName, valueClassName })
```

Features:
- Semantic HTML (`<dl>`, `<dt>`, `<dd>`)
- Horizontal (label left, value right) and vertical (label above value) orientations
- Optional icon support
- Consistent text-xs sizing

### 2. VehicleHero Component (`components/vehicles/VehicleHero.tsx`)

Displays primary image with overlaid status/condition badges and price:

```tsx
export function VehicleHero({
  vehicle,
  onStatusChange,
  isStatusPending
})
```

Features:
- Large primary image (or placeholder)
- Status badge (clickable dropdown)
- Condition badge
- Price display overlay

---

## File Changes

### New Files
1. `frontend/src/components/ui/data-list.tsx` - DataList component
2. `frontend/src/components/vehicles/VehicleHero.tsx` - Hero image section

### Modified Files
1. `frontend/src/pages/VehicleDetail.tsx` - Complete redesign
2. `frontend/src/components/vehicles/VehicleStatusBadge.tsx` - Fix click handling, add loading state

---

## New VehicleDetail Layout Structure

```
┌─────────────────────────────────────────────────────────────┐
│ ← Back to Vehicles                          [Edit] [More▾] │
│ 2024 Toyota Hilux 2.8 GD-6 Legend                          │
│ Stock: 1488-40GO... | Branch: Cape Town | 45 days in stock │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────────────┐  ┌──────────────────────────┐ │
│  │                         │  │ Status    [In Stock ▾]   │ │
│  │     PRIMARY IMAGE       │  │ Condition  Used          │ │
│  │     (hero section)      │  ├──────────────────────────┤ │
│  │                         │  │ PRICING                  │ │
│  │  [Status] [Condition]   │  │ List       R 549,900     │ │
│  │                         │  │ Sale       R 529,000     │ │
│  └─────────────────────────┘  │ Cost       R 485,000     │ │
│                               ├──────────────────────────┤ │
│  SPECIFICATIONS               │ IDENTIFIERS              │ │
│  ─────────────────────────    │ VIN   AHTC...4352        │ │
│  Engine    2.8L Turbo Diesel  │ Reg   CA 123-456         │ │
│  Trans     Automatic          ├──────────────────────────┤ │
│  Drivetrain 4x4               │ TIMELINE                 │ │
│  Fuel      Diesel             │ Purchased  15 Jan 2024   │ │
│  Mileage   45,000 km          │ Arrived    20 Jan 2024   │ │
│  Body      Bakkie             │ In Stock   45 days       │ │
│  Seats     5                  ├──────────────────────────┤ │
│  Doors     4                  │ BRANCH                   │ │
│  Exterior  White              │ Group1 Auto Cape Town    │ │
│  Interior  Black              ├──────────────────────────┤ │
│                               │ SOURCE                   │ │
│  FEATURES                     │ Trade-In (View →)        │ │
│  ─────────────────────────    └──────────────────────────┘ │
│  [Leather] [Sunroof] [Nav]                                 │
│                                                             │
│  ACCESSORIES                                                │
│  ─────────────────────────                                  │
│  Exterior: Nudge Bar, Tonneau Cover                        │
│  Interior: Floor Mats, Dash Cam                            │
│                                                             │
│  DESCRIPTION                                                │
│  ─────────────────────────                                  │
│  Well-maintained vehicle with full service history...      │
│                                                             │
│  GALLERY                                                    │
│  ─────────────────────────                                  │
│  [VehicleMediaGallery component]                           │
└─────────────────────────────────────────────────────────────┘
```

---

## Implementation Steps

### Step 1: Create DataList Component
- Semantic HTML with `<dl>`, `<dt>`, `<dd>`
- Horizontal orientation (label-value on same row)
- Support for icons
- Consistent with text-xs pattern

### Step 2: Create VehicleHero Component
- Display primary image or placeholder
- Overlay status dropdown (functional)
- Show condition badge
- Optional price overlay

### Step 3: Fix VehicleStatusBadge
- Add loading state (isPending prop)
- Ensure dropdown works properly
- Disable during mutation

### Step 4: Redesign VehicleDetail
- Remove excessive Card wrappers
- Apply new typography scale
- Use DataList for info sections
- Add VehicleHero at top
- Add delete confirmation Dialog
- Calculate and show "Days in Stock"
- Show internal notes if present
- Link to source trade-in if exists

### Step 5: Verification
- TypeScript check passes
- Build succeeds
- Status dropdown works
- Delete dialog works
- All vehicle data displays correctly

---

## API Dependencies

Existing hooks to use:
- `useVehicle(id)` - Fetch vehicle details
- `useUpdateVehicleStatus()` - Update status
- `useDeleteVehicle()` - Delete vehicle
- `useBranch(id)` - Fetch branch details (if needed)

No new API endpoints needed.

---

## Accessibility Considerations

- DataList uses semantic `<dl>`, `<dt>`, `<dd>` elements
- Status dropdown has proper keyboard navigation
- Delete dialog has focus trap and ESC to close
- All interactive elements have visible focus states

---

## Testing Checklist

- [ ] Vehicle with all fields populated displays correctly
- [ ] Vehicle with minimal fields (only required) displays correctly
- [ ] Status dropdown opens and changes status
- [ ] Status change shows loading state
- [ ] Delete button opens confirmation dialog
- [ ] Delete confirmation works
- [ ] Back button navigates to /vehicles
- [ ] Edit button opens edit dialog
- [ ] Gallery displays and works
- [ ] Trade-in source link works (when present)
- [ ] Mobile responsive layout

---

*Created: 2024-01-23*
*Status: Planning*
