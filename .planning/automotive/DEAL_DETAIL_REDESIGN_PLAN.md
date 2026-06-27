# Deal Detail Page Redesign - Implementation Plan

## Overview

Redesign the DealDetail page to follow the established compact UI patterns used in VehicleDetail and BranchDetail. Focus on automotive features while ensuring main platform isn't broken.

---

## Audit Summary

### Current Problems

#### Header (Line 266)
- Uses `text-2xl font-bold` (should be `text-sm font-semibold`)
- Back button is a link, not a compact button like VehicleDetail
- Icon sizes `h-4 w-4` (should be `h-3.5 w-3.5`)

#### Sidebar Section Headers (Lines 606, 663, 697, 709, 720, 831)
- Uses `font-semibold` without uppercase/tracking
- Should be `text-xs font-medium uppercase tracking-wider text-muted-foreground`

#### Icon Sizes
- Throughout file uses `h-4 w-4` and `h-5 w-5`
- Should be `h-3.5 w-3.5` consistently

#### Spacing
- Uses `gap-3`, `gap-4`, `space-y-4`
- Should use `gap-1.5`, `gap-2`, `space-y-1.5`

#### Tabs (Lines 416-449)
- Uses custom button styling `px-4 py-2`
- Should be compact `h-7` styling

#### Stage Progress (Lines 327-379)
- Stage circles `h-8 w-8` (should be `h-7 w-7`)

#### Activity Cards (Lines 545-567)
- Icon circle `h-8 w-8` (should be `h-6 w-6`)
- Gap `gap-4` (should be `gap-2`)

#### Sidebar Sections (Lines 604-881)
- No DataList usage - should use semantic DataList component
- Details section has inconsistent layout

#### Delete Confirmation (Lines 966-993)
- Missing DialogDescription
- Doesn't warn about cascading deletions

---

## Design Patterns to Apply

### From VehicleDetail/BranchDetail
```tsx
// Header pattern
<div className="flex items-start justify-between gap-4">
  <div className="flex items-start gap-3">
    <Button variant="ghost" size="icon" asChild className="h-7 w-7 shrink-0">
      <Link to="/deals"><ArrowLeft className="h-4 w-4" /></Link>
    </Button>
    <div className="min-w-0">
      <h1 className="text-sm font-semibold">{deal.name}</h1>
      <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
        {/* metadata inline */}
      </div>
    </div>
  </div>
</div>

// Section header pattern
<h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
  Section Title
</h3>

// DataList pattern
<DataList>
  <DataListItem label="Expected Close" value={formatDate(...)} icon={<Calendar />} />
</DataList>
```

---

## Implementation Steps

### Step 1: Update Header
- Change `text-2xl font-bold` → `text-sm font-semibold`
- Change back link to button pattern
- Fix icon sizes to `h-3.5 w-3.5`
- Add subtitle with metadata inline

### Step 2: Update Sidebar Sections
- Add DataList import
- Convert "Deal Value" section to use DataList
- Convert "Details" section to use DataList
- Update all section headers to uppercase pattern
- Reduce spacing throughout

### Step 3: Update Stage Progress
- Reduce stage circles from `h-8 w-8` to `h-7 w-7`
- Compact spacing

### Step 4: Update Tabs & Activity
- Reduce tab button padding
- Reduce activity icon circles to `h-6 w-6`
- Reduce gap in activity items

### Step 5: Fix Icon Sizes
- Global find/replace `h-4 w-4` → `h-3.5 w-3.5` in appropriate places
- Global find/replace `h-5 w-5` → `h-3.5 w-3.5` or `h-4 w-4`

### Step 6: Update Delete Dialog
- Add DialogDescription
- Add loading state styling

---

## Files to Modify

1. `frontend/src/pages/DealDetail.tsx` - Main updates

### Dependencies
- Uses DataList from `@/components/ui/data-list`
- Uses formatDate utility (already imported via date-fns)

---

## Testing Checklist

- [ ] Deal detail page loads correctly
- [ ] Header displays compactly with back button
- [ ] Sidebar sections use DataList pattern
- [ ] Stage progress displays correctly
- [ ] Tabs switch correctly
- [ ] Timeline/Activity tabs work
- [ ] Products tab works
- [ ] Create activity modal works
- [ ] Edit deal dialog works
- [ ] Delete confirmation works
- [ ] Automotive sections display (vehicle, trade-in, finance)
- [ ] TypeScript passes
- [ ] Build succeeds

---

*Created: 2026-01-23*
*Status: Planning*
