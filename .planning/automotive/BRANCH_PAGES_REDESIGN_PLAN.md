# Branch Pages Redesign - Implementation Plan

## Overview

Redesign the Branch pages (BranchDetail, Branches list, BranchStaffList) to follow the established compact UI patterns used in VehicleDetail and Deals pages.

---

## Audit Summary

### Current Problems

#### BranchDetail.tsx
1. **Header too large** - Uses `text-2xl font-bold` (should be `text-sm font-semibold`)
2. **Card-based layout** - Uses Card wrappers (should use bordered sections like VehicleDetail)
3. **No DataList usage** - Manual key-value pairs without semantic HTML
4. **Icon sizes wrong** - Uses `h-4 w-4` (should be `h-3.5 w-3.5`)
5. **Spacing too loose** - Uses `space-y-4`, `gap-4` (should be `space-y-1.5`, `gap-1.5`)
6. **Missing data display** - Business hours, timezone not shown
7. **Actions button pattern** - Uses dropdown with "Actions" label (modern pattern: icon-only More button)

#### Branches.tsx (List)
1. **Delete uses confirm()** - Should use AlertDialog for consistency
2. **Icon sizes wrong** - Mix of `h-4 w-4` and `h-3 w-3`
3. **Button in PageTitle** - Uses default sizing (should be compact)

#### BranchStaffList.tsx
1. **Icon sizes wrong** - `h-4 w-4` throughout (should be `h-3.5 w-3.5`)
2. **Button sizes wrong** - Uses `size="sm"` without height class
3. **Avatar too large** - Default Avatar (should be smaller for compact table)
4. **No formatDate usage** - Uses raw date-fns instead of util

---

## Design Patterns to Apply

### From VehicleDetail.tsx
```tsx
// Header pattern
<div className="flex items-start justify-between gap-4">
  <div className="flex items-start gap-3">
    <Button variant="ghost" size="icon" asChild className="h-7 w-7 shrink-0">
      <Link to="/branches"><ArrowLeft className="h-4 w-4" /></Link>
    </Button>
    <div className="min-w-0">
      <h1 className="text-sm font-semibold">{branch.name}</h1>
      <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
        <span className="font-mono">{branch.code}</span>
        {/* badges inline */}
      </div>
    </div>
  </div>
  {/* Action buttons */}
</div>

// Section header pattern
<h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
  Section Title
</h3>

// DataList pattern
<DataList>
  <DataListItem label="Phone" value={branch.phone} icon={<Phone className="h-3.5 w-3.5" />} />
</DataList>
```

### From Deals.tsx
```tsx
// Toolbar layout: controls left, actions right
<div className="flex items-center justify-between">
  <div className="flex gap-2">{/* filters */}</div>
  <div className="flex gap-2">{/* actions */}</div>
</div>

// Compact icons
<Plus className="h-3.5 w-3.5" />
```

---

## Implementation Steps

### Step 1: BranchDetail.tsx Redesign

**Header Changes:**
- Replace `text-2xl font-bold` with `text-sm font-semibold`
- Add back button with `h-7 w-7` sizing
- Move badges inline with title subtitle
- Replace "Actions" dropdown with Edit button + icon-only More menu

**Layout Changes:**
- Remove Card wrappers, use bordered sections (`rounded-lg border p-4`)
- Use DataList component for all info sections
- Two-column layout: main content (2/3) + sidebar (1/3) like VehicleDetail

**Info Sections:**
1. Branch Information - Description, address (using DataList)
2. Contact - Phone, email
3. Manager - Link to user profile
4. Brands - Badge list
5. Settings - Business hours (if exists), timezone, HQ flag
6. Staff Members - BranchStaffList component

### Step 2: BranchStaffList.tsx Updates

- Reduce icon sizes to `h-3.5 w-3.5`
- Reduce Avatar to `h-8 w-8`
- Add `formatDate` usage instead of raw date-fns
- Button heights to `h-7`
- Add header row with count on left, Add Staff on right

### Step 3: Branches.tsx Fixes

- Replace `confirm()` with AlertDialog
- Fix icon sizes
- Ensure button sizing is compact

---

## New BranchDetail Layout

```
┌─────────────────────────────────────────────────────────────┐
│ ← Branch Name                               [Edit] [More▾]  │
│   CODE-123 · Active · HQ                                    │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│ ┌─────────────────────────────┐ ┌─────────────────────────┐│
│ │ STAFF MEMBERS         (12)  │ │ BRANCH INFO             ││
│ │                             │ │                         ││
│ │ [BranchStaffList component] │ │ ADDRESS                 ││
│ │                             │ │ 123 Main Street         ││
│ │                             │ │ Cape Town, WC 8001      ││
│ │                             │ │                         ││
│ │                             │ │ CONTACT                 ││
│ │                             │ │ Phone  +27 21 123 4567  ││
│ │                             │ │ Email  branch@co.za     ││
│ │                             │ │                         ││
│ │                             │ │ MANAGER                 ││
│ │                             │ │ John Smith (View →)     ││
│ │                             │ │                         ││
│ │                             │ │ BRANDS                  ││
│ │                             │ │ [Toyota] [Ford] [VW]    ││
│ │                             │ │                         ││
│ │                             │ │ SETTINGS                ││
│ │                             │ │ Timezone  Africa/Jhb    ││
│ └─────────────────────────────┘ └─────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
```

---

## File Changes

### Modified Files
1. `frontend/src/pages/BranchDetail.tsx` - Complete redesign
2. `frontend/src/pages/Branches.tsx` - Delete confirmation fix
3. `frontend/src/components/branches/BranchStaffList.tsx` - Compact patterns

### Dependencies
- Uses existing DataList component from `@/components/ui/data-list`
- Uses formatDate from `@/utils/format`

---

## Testing Checklist

- [ ] BranchDetail loads correctly
- [ ] Branch info displays with DataList
- [ ] Edit button opens dialog
- [ ] Delete confirmation uses Dialog
- [ ] Staff list shows and loads
- [ ] Add staff works
- [ ] Remove staff works
- [ ] Set primary branch works
- [ ] Back button navigates to /branches
- [ ] Branches list delete uses AlertDialog
- [ ] TypeScript passes
- [ ] Build succeeds

---

*Created: 2026-01-23*
*Status: Planning*
