# Sidebar Redesign: Dynamic Expand/Contract + Section Grouping

**Created:** January 13, 2026
**Status:** ✅ Complete
**Author:** QC Agent

---

## Overview

Redesign the sidebar to feel more dynamic and modern, similar to VS Code, Slack, and Notion. The sidebar should:

1. **Expand on hover** when collapsed (auto-expand)
2. **Contract on mouse leave** when not pinned
3. **Pin button** to lock the sidebar open
4. **Section grouping** for better navigation organization
5. **Smooth animations** throughout

---

## Current Architecture Analysis

### Files Involved

| File | Purpose | Changes Needed |
|------|---------|----------------|
| `frontend/src/store/sidebar.ts` | Zustand store for sidebar state | Add `isPinned`, `isHovered` states |
| `frontend/src/components/layout/Sidebar.tsx` | Sidebar component (247 lines) | Major refactor for hover logic, groups |
| `frontend/src/components/layout/Layout.tsx` | Main layout consuming sidebar state | Update offset logic |
| `frontend/src/components/layout/Header.tsx` | Header with sidebar offset | Update offset logic |
| `frontend/src/lib/constants.ts` | Navigation items definition | Add group assignments |

### Current State Model

```typescript
// store/sidebar.ts - CURRENT
interface SidebarState {
  isCollapsed: boolean        // Persisted - user's preference
  toggleCollapsed: () => void
  setCollapsed: (collapsed: boolean) => void
}
```

### Current Behavior

1. User clicks collapse button → `isCollapsed` toggles
2. Sidebar animates to `w-14` (collapsed) or `w-56` (expanded)
3. Layout/Header adjust their `left-*` offset
4. State persisted to localStorage as `zorah-sidebar`

---

## Proposed State Model

```typescript
// store/sidebar.ts - PROPOSED
interface SidebarState {
  // Persisted states
  isPinned: boolean           // User wants sidebar always expanded

  // Runtime states (not persisted)
  isHovered: boolean          // Mouse is over sidebar

  // Derived state (computed)
  // isExpanded = isPinned || isHovered

  // Actions
  setPinned: (pinned: boolean) => void
  togglePinned: () => void
  setHovered: (hovered: boolean) => void
}
```

### State Logic

```
isPinned  |  isHovered  |  Visual State
----------|-------------|---------------
true      |  any        |  EXPANDED (w-56)
false     |  true       |  EXPANDED (w-56) - temporary
false     |  false      |  COLLAPSED (w-14)
```

### Migration from Current State

```typescript
// Current localStorage: { isCollapsed: boolean }
// New localStorage:     { isPinned: boolean }

// Migration logic:
// - If isCollapsed was false → isPinned = true (user wanted it open)
// - If isCollapsed was true → isPinned = false (user wanted it closed)
```

---

## Hover Behavior Specification

### Expand on Hover

```
User moves mouse into collapsed sidebar (w-14 zone)
  ↓
After 150ms delay (prevents accidental triggers)
  ↓
setHovered(true)
  ↓
Sidebar expands to w-56 with 200ms ease-out animation
  ↓
Content pushes right (or overlays - see Design Decision below)
```

### Contract on Mouse Leave

```
User moves mouse out of sidebar
  ↓
If !isPinned:
  After 300ms delay (prevents flickering when moving to submenu)
    ↓
  setHovered(false)
    ↓
  Sidebar contracts to w-14 with 200ms ease-out animation
```

### Important: Debouncing

Must debounce hover state changes to prevent:
- Accidental expand when mouse passes through
- Flickering when moving between nav items
- Jitter when moving to tooltips

```typescript
// Recommended delays
const HOVER_EXPAND_DELAY = 150   // ms before expanding
const HOVER_COLLAPSE_DELAY = 300 // ms before collapsing (longer to prevent flicker)
```

---

## Design Decision: Overlay vs Push

### Option A: Push Content (Current Behavior)
```
[Sidebar w-56][━━━━━ Content ━━━━━]
     ↓ collapse
[w-14][━━━━━━━━━ Content ━━━━━━━━━]
```
- **Pro:** Content always visible, no overlap
- **Con:** Content "jumps" when sidebar expands
- **Con:** Disruptive when reading/working on content

### Option B: Overlay Content (VS Code Style)
```
[Sidebar w-56][━━━━━ Content ━━━━━]
     ↓ collapse
[w-14][━━━━━━━━━ Content ━━━━━━━━━]
     ↓ hover expand (overlay)
[Sidebar w-56 overlaying][Content unchanged underneath]
```
- **Pro:** Content stays stable during hover
- **Pro:** Less disruptive interaction
- **Con:** Sidebar overlaps content temporarily
- **Con:** Need higher z-index management

### Recommendation: **Option B (Overlay)** for hover, **Option A (Push)** for pinned

```typescript
// When pinned → content offset changes (push)
// When hover-expanded → sidebar overlays (z-index: 50)
```

---

## Navigation Grouping

### Current Navigation (Flat List)

```
Dashboard
Inbox
Contacts
Companies
Deals
Products
Quotes
Activities
Calls
Scheduler
AI Agents
Knowledge
Automations
Sequences
Data
Import/Export
Reports
---
Settings
```

### Proposed Groups

```
OVERVIEW
  Dashboard
  Inbox

CRM
  Contacts
  Companies
  Deals
  Activities

SALES
  Products
  Quotes
  Calls
  Scheduler

AI & AUTOMATION
  AI Agents
  Knowledge
  Automations
  Sequences

DATA
  Data
  Import/Export
  Reports

---
Settings
```

### Implementation

```typescript
// lib/constants.ts - PROPOSED

export type NavGroup = 'overview' | 'crm' | 'sales' | 'ai' | 'data'

export const NAV_GROUPS: Record<NavGroup, { label: string; items: string[] }> = {
  overview: {
    label: 'Overview',
    items: ['/', '/inbox'],
  },
  crm: {
    label: 'CRM',
    items: ['/contacts', '/companies', '/deals', '/activities'],
  },
  sales: {
    label: 'Sales',
    items: ['/products', '/quotes', '/calls', '/scheduler'],
  },
  ai: {
    label: 'AI & Automation',
    items: ['/agents', '/knowledge', '/automations', '/sequences'],
  },
  data: {
    label: 'Data',
    items: ['/data', '/import-export', '/reports'],
  },
}
```

### Group Component

```tsx
// In Sidebar.tsx
function NavGroup({ label, children, isCollapsed }: NavGroupProps) {
  if (isCollapsed) {
    // When collapsed, show only a subtle divider, no labels
    return (
      <div className="py-1">
        <div className="h-px bg-sidebar-border/50 mx-2" />
        {children}
      </div>
    )
  }

  return (
    <div className="py-2">
      <h3 className="px-3 mb-1 text-[10px] font-semibold uppercase tracking-wider text-sidebar-foreground/40">
        {label}
      </h3>
      <div className="space-y-0.5">
        {children}
      </div>
    </div>
  )
}
```

---

## Pin Button Design

### Location Options

1. **In header area** (next to logo) - Visible but takes space
2. **Bottom of sidebar** (next to Settings) - Out of the way
3. **Floating button** (like current collapse toggle) - Consistent with existing pattern
4. **Only visible on hover** - Clean but discoverable issue

### Recommendation: **Floating button at top-right of sidebar**

```tsx
// Replace current collapse toggle with pin toggle
<div className="absolute -right-3 top-20">
  <Button onClick={togglePinned}>
    {isPinned ? <Pin className="h-3 w-3" /> : <PinOff className="h-3 w-3" />}
  </Button>
</div>
```

### Visual States

| State | Icon | Tooltip |
|-------|------|---------|
| Pinned | `Pin` (solid) | "Unpin sidebar" |
| Unpinned + Expanded | `Pin` (outline) | "Pin sidebar open" |
| Unpinned + Collapsed | Hidden or `PinOff` | "Pin sidebar open" |

---

## Animation Specifications

### Sidebar Width Transition

```css
/* Current */
transition-all duration-300

/* Proposed - faster for snappier feel */
transition-[width] duration-200 ease-out
```

### Content Text Fade

When sidebar expands/contracts, text should fade:

```tsx
// Nav item text
<span className={cn(
  "transition-opacity duration-150",
  isExpanded ? "opacity-100 delay-75" : "opacity-0"
)}>
  {item.name}
</span>
```

### Group Label Animation

```tsx
// Group label
<h3 className={cn(
  "transition-all duration-200",
  isExpanded
    ? "opacity-100 max-h-6 mb-1"
    : "opacity-0 max-h-0 mb-0 overflow-hidden"
)}>
  {label}
</h3>
```

---

## Implementation Phases

### Phase 1: State Refactor (Low Risk)

1. Update `store/sidebar.ts`:
   - Add `isPinned` and `isHovered` states
   - Add migration from `isCollapsed`
   - Add computed `isExpanded` selector

2. Update components to use new state:
   - Replace `isCollapsed` with `!isExpanded`
   - Keep visual behavior identical initially

**Testing:** Sidebar should work exactly as before

### Phase 2: Hover Logic (Medium Risk)

1. Add `onMouseEnter` / `onMouseLeave` to sidebar
2. Implement debounced hover state changes
3. Add overlay behavior for hover-expanded state

**Testing:**
- Hover expands after delay
- Mouse leave contracts after delay
- No flickering or jitter

### Phase 3: Pin Button (Low Risk)

1. Add pin button UI
2. Wire up `togglePinned` action
3. Update tooltip text based on state

**Testing:**
- Pin locks sidebar open
- Unpin enables hover behavior
- State persists across sessions

### Phase 4: Navigation Grouping (Medium Risk)

1. Update `constants.ts` with group definitions
2. Create `NavGroup` component
3. Refactor `Sidebar.tsx` to render groups
4. Handle collapsed state (dividers only)

**Testing:**
- Groups display correctly when expanded
- Dividers show when collapsed
- All nav items still work

### Phase 5: Polish & Edge Cases

1. Keyboard accessibility (focus management)
2. Mobile responsive behavior
3. Animation timing fine-tuning
4. Edge cases:
   - Rapid hover/leave
   - Click while hover-expanding
   - Pin while collapsed

---

## Technical Considerations

### Z-Index Management

```css
/* Current z-index values */
Sidebar: z-40
Header: z-30
Main content: default

/* With overlay behavior */
Sidebar (pinned): z-40
Sidebar (hover-expanded): z-50  /* Above header to overlay */
Header: z-30
```

### Performance

- Use `will-change: width` on sidebar for GPU acceleration
- Debounce hover events to prevent excessive re-renders
- Consider `pointer-events: none` on text during collapse animation

### Accessibility

- Ensure keyboard users can still navigate
- Pin state should be announced to screen readers
- Focus should not be trapped in collapsed sidebar

---

## Files to Create/Modify

### New Files
- None required (all changes in existing files)

### Modified Files

| File | Changes |
|------|---------|
| `store/sidebar.ts` | New state model, migration |
| `components/layout/Sidebar.tsx` | Hover logic, groups, pin button |
| `components/layout/Layout.tsx` | Conditional offset for pinned vs hover |
| `components/layout/Header.tsx` | Conditional offset for pinned vs hover |
| `lib/constants.ts` | Navigation group definitions |

---

## Rollback Plan

Each phase will be a separate commit. If issues arise:

1. `git revert` the problematic phase
2. Old `isCollapsed` state can be restored from `isPinned`
3. Visual behavior falls back to current click-to-toggle

---

## Open Questions - RESOLVED

1. **Should hover work on mobile?**
   - **Decision:** No - touch doesn't have hover. Mobile uses tap-to-toggle.

2. **Should collapsed sidebar show group dividers?**
   - **Decision:** Yes - subtle 1px dividers for visual structure hint.

3. **What about the search button when collapsed?**
   - **Decision:** Keep current behavior - icon opens command palette popup.

4. **Animation timing preferences?**
   - **Decision:** Snappy (150-200ms). Can adjust if needed.

---

## Success Criteria

- [x] Sidebar expands on hover after 150ms delay
- [x] Sidebar contracts on mouse leave after 300ms delay
- [x] Pin button locks sidebar in expanded state
- [x] Pin state persists across sessions
- [x] Navigation organized into logical groups
- [x] Group labels visible when expanded, dividers when collapsed
- [x] No content jumping when hover-expanding (overlay mode)
- [x] Smooth animations throughout
- [x] No flickering or jitter on rapid hover/leave
- [x] Existing keyboard navigation still works

---

## Implementation Complete

**Completed:** January 13, 2026

### Changes Made

1. **store/sidebar.ts** - Complete rewrite with new state model
   - `isPinned` (persisted) + `isHovered` (runtime) states
   - Computed `isExpanded` and `shouldPushContent` selectors
   - Migration from v0 (isCollapsed) to v1 (isPinned)

2. **components/layout/Sidebar.tsx** - Major refactor
   - Debounced hover handlers (150ms expand, 300ms collapse)
   - NavGroupSection component with animated labels/dividers
   - Pin button with aria-label and aria-pressed
   - `will-change-[width]` for GPU acceleration
   - `role="navigation"` and `aria-label` for accessibility

3. **components/layout/Layout.tsx** - Updated offset logic
   - Uses `shouldPushContent` instead of `isCollapsed`
   - Only pinned mode pushes content (overlay for hover)

4. **components/layout/Header.tsx** - Updated offset logic
   - Same `shouldPushContent` usage

5. **lib/constants.ts** - Added NAV_GROUPS configuration
   - 5 groups: Overview, CRM, Sales, AI & Automation, Data

6. **components/ui/scroll-area.tsx** - Fixed Radix ScrollArea width issue
   - Added `[&>div]:!block` to Viewport to override Radix's `display: table`
   - Fixes icons disappearing when sidebar collapses
   - See: https://github.com/radix-ui/primitives/issues/2722

---

## Known Issues & Fixes

### ScrollArea display:table Bug

**Problem:** When the sidebar collapses, navigation icons inside the ScrollArea disappear.

**Root Cause:** Radix ScrollArea wraps children in a div with inline style `{ minWidth: "100%", display: "table" }`. The `display: table` causes content to expand horizontally to fit children, breaking width inheritance when the parent container (sidebar) collapses.

**Fix:** Override the inner div's display property in `scroll-area.tsx`:
```tsx
<ScrollAreaPrimitive.Viewport className="h-full w-full rounded-[inherit] [&>div]:!block">
```

**Reference:** [Radix UI Primitives Issue #2722](https://github.com/radix-ui/primitives/issues/2722)
