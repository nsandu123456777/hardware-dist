# UI Refinement: Custom Card Components - Focused Research

**Date:** 2026-01-19
**Focus:** Custom card components that feel "big and blocky"
**Status:** Ready for implementation (Plan 17-02)

## Executive Summary

Analysis of custom card components reveals **4 primary offenders** that need refinement:

1. **MeetingTypeCard** - Uses `p-6` padding with multiple `mt-4` spacings (the "big booking card")
2. **ProductCard** - Uses `p-4` with `h-12 w-12` icon, multiple `mt-4` sections
3. **DealCard** - Uses `p-2.5` (already optimized, but icon/spacing tweaks possible)
4. **ActionItemCard** - Uses `p-2.5` (already optimized and compact)

**Key finding:** MeetingTypeCard and ProductCard are the main targets. DealCard and ActionItemCard are already well-optimized.

## 1. MeetingTypeCard (HIGHEST PRIORITY)

**File:** `/Users/joecronje/zorah_crm/frontend/src/components/scheduler/MeetingTypeCard.tsx`

### Current State

```tsx
<Card className={cn(!meeting.isActive && 'opacity-60')}>
  <CardContent className="p-6">                        // Line 61: 24px padding
    {/* Color bar + menu */}
    <div className="flex items-start justify-between">
      <div className="h-2 w-12 rounded-full" />        // Color indicator
      <DropdownMenu>
        <Button variant="ghost" size="icon" className="h-8 w-8">  // Menu button
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenu>
    </div>

    <div className="mt-4">                             // Line 107: 16px spacing
      <div className="flex items-center gap-2">
        <h3 className="font-semibold">{meeting.name}</h3>
        {!meeting.isActive && <Badge>Disabled</Badge>}
      </div>
      <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
        {meeting.description || 'No description'}
      </p>
    </div>

    <div className="mt-4 flex items-center gap-4">    // Line 119: Another 16px spacing
      <div className="flex items-center gap-1">
        <Clock className="h-4 w-4" />
        {meeting.duration} min
      </div>
      <div className="flex items-center gap-1">
        <TypeIcon className="h-4 w-4" />
        {locationTypeLabels[meeting.locationType]}
      </div>
    </div>

    <Separator className="my-4" />                     // Line 130: 16px top+bottom

    <div className="flex items-center justify-between">
      <span className="text-sm">{meeting._count?.bookings || 0} bookings</span>
      <Button variant="ghost" size="sm" onClick={() => onCopyLink(meeting.slug)}>
        <Link className="mr-2 h-4 w-4" />
        Copy Link
      </Button>
    </div>
  </CardContent>
</Card>
```

### Problems Identified

| Issue | Current | Impact |
|-------|---------|--------|
| Card padding | `p-6` (24px) | Excessive whitespace around all content |
| Content sections | `mt-4` (16px) x3 | Creates tall vertical rhythm |
| Separator margins | `my-4` (16px both) | Adds 32px of vertical space |
| Total vertical space | ~200px+ | Card feels very tall in grid layout |

### Recommended Changes

```tsx
<Card className={cn(!meeting.isActive && 'opacity-60')}>
  <CardContent className="p-4">                        // CHANGE: p-6 → p-4
    {/* Color bar + menu */}
    <div className="flex items-start justify-between">
      <div className="h-2 w-12 rounded-full" />
      <DropdownMenu>
        <Button variant="ghost" size="icon" className="h-8 w-8">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenu>
    </div>

    <div className="mt-3">                             // CHANGE: mt-4 → mt-3
      <div className="flex items-center gap-2">
        <h3 className="font-semibold">{meeting.name}</h3>
        {!meeting.isActive && <Badge>Disabled</Badge>}
      </div>
      <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
        {meeting.description || 'No description'}
      </p>
    </div>

    <div className="mt-3 flex items-center gap-4">    // CHANGE: mt-4 → mt-3
      <div className="flex items-center gap-1">
        <Clock className="h-4 w-4" />
        {meeting.duration} min
      </div>
      <div className="flex items-center gap-1">
        <TypeIcon className="h-4 w-4" />
        {locationTypeLabels[meeting.locationType]}
      </div>
    </div>

    <Separator className="my-3" />                     // CHANGE: my-4 → my-3

    <div className="flex items-center justify-between">
      <span className="text-sm">{meeting._count?.bookings || 0} bookings</span>
      <Button variant="ghost" size="sm" onClick={() => onCopyLink(meeting.slug)}>
        <Link className="mr-2 h-4 w-4" />
        Copy Link
      </Button>
    </div>
  </CardContent>
</Card>
```

### Impact

- **Height reduction:** ~40px per card (~20% reduction)
- **Grid density:** 3-column grid will feel less "blocky"
- **Visual breathing room:** Still maintains hierarchy and readability
- **Lines to modify:** 4 lines (61, 107, 119, 130)

---

## 2. ProductCard (HIGH PRIORITY)

**File:** `/Users/joecronje/zorah_crm/frontend/src/components/products/ProductCard.tsx`

### Current State

```tsx
<Link
  to={linkTo}
  className="group rounded-lg border bg-card p-4 transition-all hover:shadow-md"  // Line 145
>
  {/* Header: Icon + Menu */}
  <div className="flex items-start justify-between">
    <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">  // Line 149
      <Package className="h-6 w-6 text-primary" />
    </div>
    {/* Dropdown menu */}
  </div>

  {/* Name and SKU */}
  <div className="mt-4">                                // Line 205
    <h3 className="font-semibold">{name}</h3>
    <p className="text-sm text-muted-foreground">{sku || 'No SKU'}</p>
  </div>

  {/* Badges */}
  <div className="mt-2 flex flex-wrap items-center gap-2">  // Line 211
    {/* Category, active status, custom badges */}
  </div>

  {/* Price */}
  <div className="mt-4 flex items-center justify-between">  // Line 248
    <span className="text-lg font-bold text-primary">   // Line 249
      {formatCurrency(price, currency)}
      {priceUnit && <span className="text-sm font-normal">{priceUnit}</span>}
    </span>
    {billingType && <span className="text-sm">{BILLING_TYPE_LABELS[billingType]}</span>}
  </div>
</Link>
```

### Problems Identified

| Issue | Current | Impact |
|-------|---------|--------|
| Card padding | `p-4` (16px) | Reasonable but could go tighter |
| Icon container | `h-12 w-12` (48px) | Large icon dominates header |
| Icon size | `h-6 w-6` (24px) | Could be smaller for subtlety |
| Section spacing | `mt-4` (16px) x2 | Creates tall vertical rhythm |
| Price text | `text-lg` (18px) | Larger than necessary |

### Recommended Changes

```tsx
<Link
  to={linkTo}
  className="group rounded-lg border bg-card p-3 transition-all hover:shadow-md"  // CHANGE: p-4 → p-3
>
  {/* Header: Icon + Menu */}
  <div className="flex items-start justify-between">
    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">  // CHANGE: h-12 w-12 → h-10 w-10
      <Package className="h-5 w-5 text-primary" />     // CHANGE: h-6 w-6 → h-5 w-5
    </div>
    {/* Dropdown menu - unchanged */}
  </div>

  {/* Name and SKU */}
  <div className="mt-3">                                // CHANGE: mt-4 → mt-3
    <h3 className="font-semibold">{name}</h3>
    <p className="text-sm text-muted-foreground">{sku || 'No SKU'}</p>
  </div>

  {/* Badges - unchanged */}
  <div className="mt-2 flex flex-wrap items-center gap-2">
    {/* badges */}
  </div>

  {/* Price */}
  <div className="mt-3 flex items-center justify-between">  // CHANGE: mt-4 → mt-3
    <span className="text-base font-bold text-primary">   // CHANGE: text-lg → text-base (or keep text-lg)
      {formatCurrency(price, currency)}
      {priceUnit && <span className="text-sm font-normal">{priceUnit}</span>}
    </span>
    {billingType && <span className="text-sm">{BILLING_TYPE_LABELS[billingType]}</span>}
  </div>
</Link>
```

### Impact

- **Height reduction:** ~30px per card (~15-20% reduction)
- **Icon subtlety:** Less dominant header icon
- **Grid density:** More products visible in grid view
- **Lines to modify:** 6 lines (145, 149-150, 205, 248, 249)

### Optional: Price Text Size

**Consider keeping `text-lg`** for price if it's the primary CTA/value prop. The price being prominent is not necessarily bad. Test both options.

---

## 3. DealCard (ALREADY OPTIMIZED)

**File:** `/Users/joecronje/zorah_crm/frontend/src/components/deals/DealCard.tsx`

### Current State (Well-Optimized)

```tsx
<div
  className={cn(
    'group block rounded-lg border bg-card p-2.5 shadow-sm',  // Line 81: Already tight!
    isDragging && 'opacity-50 ring-2 ring-primary',
    pastDue && 'border-red-200 bg-red-50/50'
  )}
>
  {/* Content with tight spacing */}
  <div className="flex items-start justify-between gap-1">
    <div className="flex items-center gap-1.5 flex-1 min-w-0">
      <GripVertical className="h-4 w-4 text-muted-foreground" />
      <Link to={`/deals/${deal.id}`}>
        <p className="font-medium text-sm truncate">{deal.name}</p>
        {associationName && (
          <p className="text-xs text-muted-foreground truncate">{associationName}</p>
        )}
      </Link>
    </div>
    <DropdownMenu>
      <Button variant="ghost" size="icon" className="h-7 w-7" />  // Already compact!
    </DropdownMenu>
  </div>

  {/* Value + Probability */}
  <div className="mt-2 flex items-center justify-between gap-2">
    <span className="text-base font-semibold">{formatCurrency(deal.value)}</span>
    <Badge className="text-[10px] px-1.5 py-0 h-5">{probability}%</Badge>
  </div>

  {/* Date + Days in stage */}
  <div className="mt-1.5 flex items-center justify-between text-xs">
    <span>{formatDate(deal.expectedCloseDate)}</span>
    <span><Clock className="h-3 w-3" />{daysInStage}d</span>
  </div>

  {/* Tags + Owner */}
  {(deal.tags?.length > 0 || deal.owner) && (
    <div className="mt-2 flex items-center justify-between gap-2">
      {/* Compact tags and avatar */}
    </div>
  )}
</div>
```

### Analysis: Already Excellent

| Element | Current | Status |
|---------|---------|--------|
| Padding | `p-2.5` (10px) | ✓ Optimal for Kanban cards |
| Spacing | `mt-2`, `mt-1.5` | ✓ Tight vertical rhythm |
| Button | `h-7 w-7` (28px) | ✓ Compact icon button |
| Text sizes | `text-sm`, `text-xs`, `text-[10px]` | ✓ Information-dense |
| Badges | `h-5 px-1.5` | ✓ Minimal badge sizing |
| Avatar | `h-6 w-6` | ✓ Small but readable |

### Recommendation

**NO CHANGES NEEDED.** This card is already well-optimized for Kanban density. It follows the principles we're trying to apply elsewhere.

---

## 4. ActionItemCard (ALREADY OPTIMIZED)

**File:** `/Users/joecronje/zorah_crm/frontend/src/components/dashboard/ActionItemCard.tsx`

### Current State (Well-Optimized)

```tsx
<Link
  to={item.href}
  className={cn(
    'group flex items-center gap-2.5 rounded-md border border-transparent p-2.5',  // Line 64: Tight!
    isOverdue
      ? 'bg-red-50/50 hover:bg-red-50'
      : 'hover:bg-muted/50'
  )}
>
  {/* Type icon */}
  <div className={cn('shrink-0', iconColor)}>
    <Icon className="h-4 w-4" />                        // Small icon
  </div>

  {/* Main content */}
  <div className="min-w-0 flex-1">
    <div className="flex items-center gap-2">
      <p className="text-sm font-medium truncate flex-1">{item.title}</p>
      <span className="shrink-0 text-xs font-medium">  // Small urgency label
        {isOverdue && <AlertTriangle className="h-3 w-3" />}
        {item.urgencyLabel}
      </span>
    </div>

    {/* Metadata row - single line */}
    <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
      {/* Priority badge */}
      {item.metadata.priority && (
        <span className="inline-flex items-center rounded px-1 py-0.5 text-[10px]">
          {item.metadata.priority}
        </span>
      )}
      {/* Other compact metadata */}
    </div>
  </div>

  {/* Optional complete button */}
  {isCompletable && (
    <button className="shrink-0 rounded-full p-1 opacity-0 group-hover:opacity-100">
      <CheckCircle2 className="h-4 w-4" />
    </button>
  )}
</Link>
```

### Analysis: Already Excellent

| Element | Current | Status |
|---------|---------|--------|
| Padding | `p-2.5` (10px) | ✓ Optimal for list items |
| Spacing | `gap-2.5`, `gap-2`, `mt-0.5` | ✓ Tight and consistent |
| Icons | `h-4 w-4`, `h-3 w-3` | ✓ Appropriately small |
| Text sizes | `text-sm`, `text-xs`, `text-[10px]` | ✓ Information-dense hierarchy |
| Layout | Horizontal, single-line wrapping | ✓ Maximizes vertical density |

### Recommendation

**NO CHANGES NEEDED.** This is a reference example of information-dense card design. Other cards should aspire to this level of optimization.

---

## Summary: Implementation Priority

### Phase 1: Critical Changes (Recommended for Plan 17-02)

**1. MeetingTypeCard** (MUST FIX)
- Change `p-6` → `p-4` (line 61)
- Change `mt-4` → `mt-3` (lines 107, 119)
- Change `my-4` → `my-3` (line 130)
- **Impact:** Fixes the "big booking card" issue
- **Effort:** 5 minutes

**2. ProductCard** (SHOULD FIX)
- Change `p-4` → `p-3` (line 145)
- Change `h-12 w-12` → `h-10 w-10` (line 149)
- Change `h-6 w-6` → `h-5 w-5` (line 150)
- Change `mt-4` → `mt-3` (lines 205, 248)
- Optional: Change `text-lg` → `text-base` (line 249) - test both
- **Impact:** Grid feels less blocky, more products visible
- **Effort:** 10 minutes

### Phase 2: Reference for Future Components

**DealCard and ActionItemCard** serve as examples of well-optimized information-dense design:
- Padding: `p-2.5` (10px) for list/kanban items
- Spacing: `mt-2`, `mt-1.5`, `gap-2.5` for tight rhythm
- Icons: `h-4 w-4` standard, `h-3 w-3` for inline metadata
- Text: `text-sm` for primary, `text-xs` for metadata, `text-[10px]` for badges
- Buttons: `h-7 w-7` or `h-8 w-8` for icon buttons

---

## Testing Checklist

After applying changes:

- [ ] **MeetingTypeCard**: Check 3-column grid layout on Scheduler page
  - Verify cards don't feel cramped
  - Ensure all content still readable
  - Check hover states and dropdown positioning

- [ ] **ProductCard**: Check grid view on Products page
  - Test with products with many badges
  - Verify icon still visible and attractive
  - Check that price remains prominent enough

- [ ] **Responsive**: Test on mobile (320px, 375px, 414px)
  - Ensure cards don't break on small screens
  - Verify touch targets still accessible

- [ ] **Dark Mode**: Test both light and dark themes
  - Ensure spacing looks balanced in both modes

---

## Files to Modify

### Priority 1: MeetingTypeCard
- **File:** `frontend/src/components/scheduler/MeetingTypeCard.tsx`
- **Lines:** 61, 107, 119, 130
- **Changes:** 4 spacing adjustments

### Priority 2: ProductCard
- **File:** `frontend/src/components/products/ProductCard.tsx`
- **Lines:** 145, 149, 150, 205, 248, (optional: 249)
- **Changes:** 5-6 spacing and sizing adjustments

### No Changes Needed
- `frontend/src/components/deals/DealCard.tsx` (already optimized)
- `frontend/src/components/dashboard/ActionItemCard.tsx` (already optimized)

---

## Appendix: Other Card Components

The grep search revealed 25+ files with card-like patterns. Most fall into these categories:

1. **Settings cards** (15+ files) - Generally use `p-4` or `p-6`, could be refined in future
2. **Dashboard widgets** - Handled by Plan 17-01 (core component changes)
3. **Detail panels** - Generally need more breathing room, keep as-is
4. **Dialog/Modal content** - Handled by Plan 17-01 (dialog padding changes)

**Recommendation:** Focus on MeetingTypeCard and ProductCard for Plan 17-02. Other cards can be addressed in future refinement phases if needed.

---

## Confidence: HIGH

- All measurements verified from source code
- Specific line numbers provided for modifications
- DealCard and ActionItemCard serve as proof that tighter spacing works well
- Changes are conservative and maintain accessibility
- Estimated implementation time: 15-20 minutes total

**Research date:** 2026-01-19
**Valid until:** 30 days (design stable, focused on specific components)
