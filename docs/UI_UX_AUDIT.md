# UI/UX Audit Report: Zorah CRM

**Date:** January 12, 2026
**Auditor:** QC Agent
**Scope:** Complete frontend UI/UX modernization assessment

---

## Executive Summary

Zorah CRM is functionally complete but feels dated compared to modern apps like Slack, Notion, and Linear. The UI suffers from:

1. **No custom font** - Falls back to system fonts, missing personality
2. **Generic shadcn/ui defaults** - Components lack customization
3. **Excessive visual weight** - Too many borders, shadows, and separators
4. **Missing micro-interactions** - No subtle animations, feedback feels flat
5. **Inconsistent spacing** - Mix of tight and loose areas
6. **Dated color palette** - Gray-heavy, insufficient brand color usage
7. **Heavy data displays** - Tables and lists feel like spreadsheets

**Estimated modernization effort:** 3-4 weeks for comprehensive overhaul

---

## 1. Typography System

### Current State

```css
/* No custom font defined */
/* Falls back to Tailwind's default: system-ui, sans-serif */
/* No font loading in index.html */
```

### Issues

| Issue | Impact | Location |
|-------|--------|----------|
| No custom font | Lacks personality, feels generic | `index.html`, `tailwind.config.js` |
| Inconsistent heading sizes | `text-xl`, `text-2xl`, `text-3xl` used randomly | Throughout pages |
| No font weight variation | Only `font-medium`, `font-semibold`, `font-bold` | Components |
| Poor line-height | Default Tailwind line-height feels cramped | Tables, lists |
| Small base text | `text-sm` overused, hard to read | Tables, descriptions |

### Recommendations

**Install a modern font stack:**

```bash
npm install @fontsource/inter
# or
npm install @fontsource-variable/inter
```

**Option A: Inter (Widely adopted, Figma/GitHub/Linear)**
```css
/* index.css */
@import '@fontsource-variable/inter';

body {
  font-family: 'Inter Variable', system-ui, sans-serif;
  font-feature-settings: 'cv02', 'cv03', 'cv04', 'cv11';
}
```

**Option B: Geist (Vercel's font, very modern)**
```css
@import '@fontsource/geist-sans';
@import '@fontsource/geist-mono';

body {
  font-family: 'Geist Sans', system-ui, sans-serif;
}
code {
  font-family: 'Geist Mono', monospace;
}
```

**Typography scale:**
```js
// tailwind.config.js - extend theme
fontSize: {
  '2xs': ['0.625rem', { lineHeight: '0.875rem' }],  // 10px
  xs: ['0.75rem', { lineHeight: '1rem' }],          // 12px
  sm: ['0.8125rem', { lineHeight: '1.25rem' }],     // 13px
  base: ['0.875rem', { lineHeight: '1.375rem' }],   // 14px (up from 16)
  lg: ['1rem', { lineHeight: '1.5rem' }],           // 16px
  xl: ['1.125rem', { lineHeight: '1.75rem' }],      // 18px
  '2xl': ['1.25rem', { lineHeight: '1.75rem' }],    // 20px
  '3xl': ['1.5rem', { lineHeight: '2rem' }],        // 24px
}
```

---

## 2. Color System & Visual Weight

### Current State

```css
:root {
  --primary: 222.2 47.4% 11.2%;        /* Very dark navy - almost black */
  --muted-foreground: 215.4 16.3% 46.9%; /* Gray overused */
  --border: 214.3 31.8% 91.4%;          /* Visible borders everywhere */
}
```

### Issues

| Issue | Impact | Location |
|-------|--------|----------|
| Primary color too dark | Buttons look almost black, no brand identity | `index.css:14` |
| No accent/brand color | Missing vibrant color for CTAs, highlights | Throughout |
| `muted-foreground` overused | Everything feels washed out | All secondary text |
| Hard border everywhere | `border` class on every container | Cards, tables, inputs |
| `shadow-sm` on cards | Adds visual weight | Card component |
| No color gradients | Flat, lifeless appearance | Buttons, backgrounds |

### Recommendations

**Define a proper brand palette:**

```css
:root {
  /* Primary - A vibrant brand color (example: Indigo) */
  --primary: 239 84% 67%;           /* #6366f1 - Vibrant indigo */
  --primary-hover: 239 84% 60%;     /* Darker on hover */
  --primary-foreground: 0 0% 100%;  /* White text */

  /* Accent - For highlights and focus */
  --accent: 262 83% 58%;            /* Purple accent */

  /* Success/Error/Warning */
  --success: 142 76% 36%;           /* Green */
  --warning: 38 92% 50%;            /* Amber */
  --destructive: 0 72% 51%;         /* Red */

  /* Neutral grays - Warmer tones */
  --muted: 220 14% 96%;             /* Very light gray */
  --muted-foreground: 220 9% 46%;   /* Medium gray */

  /* Reduce border visibility */
  --border: 220 13% 91%;            /* Lighter, subtler */

  /* Remove shadows from cards, use subtle backgrounds instead */
}
```

**Remove excessive borders:**

```tsx
// card.tsx - Before
"rounded-lg border bg-card text-card-foreground shadow-sm"

// card.tsx - After
"rounded-xl bg-card text-card-foreground"
// Use hover:bg-muted/50 for interactivity instead of borders
```

---

## 3. Spacing & Layout

### Current State

```tsx
// PageContainer.tsx
default: 'container mx-auto px-4 py-6 sm:px-6 lg:px-8'

// Card component
"flex flex-col space-y-1.5 p-6"
"p-6 pt-0"
```

### Issues

| Issue | Impact | Location |
|-------|--------|----------|
| Inconsistent padding | `p-4`, `p-6`, `px-3`, `px-4` mixed | Throughout |
| `gap-1`, `gap-2` too tight | Elements feel cramped | Nav items, buttons |
| No rhythm to spacing | Spacing values seem random | All pages |
| Header takes 64px fixed | Wastes vertical space on small screens | `Layout.tsx:51` |
| Sidebar 256px too wide | Content area feels cramped | `Sidebar.tsx:133` |

### Recommendations

**Establish spacing scale:**

```js
// tailwind.config.js
spacing: {
  // Use multiples of 4 for rhythm
  px: '1px',
  0.5: '0.125rem',  // 2px
  1: '0.25rem',     // 4px
  1.5: '0.375rem',  // 6px
  2: '0.5rem',      // 8px
  2.5: '0.625rem',  // 10px
  3: '0.75rem',     // 12px
  4: '1rem',        // 16px - base
  5: '1.25rem',     // 20px
  6: '1.5rem',      // 24px
  8: '2rem',        // 32px - section gaps
  10: '2.5rem',     // 40px
  12: '3rem',       // 48px - major sections
}
```

**Reduce sidebar width:**

```tsx
// Sidebar.tsx - Current
isCollapsed ? 'w-16' : 'w-64'

// Sidebar.tsx - Modern
isCollapsed ? 'w-14' : 'w-56'  // 224px vs 256px
```

**Reduce header height:**

```tsx
// Layout.tsx / Header.tsx - Current
'h-16' // 64px

// Modern approach
'h-14' // 56px - matches Slack/Notion
```

---

## 4. Animation & Micro-interactions

### Current State

```tsx
// button.tsx
"transition-colors"  // Only color transitions

// table.tsx
"transition-colors hover:bg-muted/50"  // Basic hover

// No hover scale, no focus ring animation
// No loading state animations beyond spinner
```

### Issues

| Issue | Impact | Location |
|-------|--------|----------|
| Only `transition-colors` | No movement, feels static | All components |
| No hover lift/scale | Cards/buttons don't respond to interaction | Cards, buttons |
| Spinners instead of skeletons | Loading feels jarring | Loading states |
| No entrance animations | Content pops in abruptly | Page transitions |
| Dialog animations too fast | `duration-200` feels abrupt | `dialog.tsx:38` |
| No optimistic updates | Actions feel slow | Mutations |

### Recommendations

**Enhanced button transitions:**

```tsx
// button.tsx
"transition-all duration-150 ease-out"
"hover:scale-[1.02] active:scale-[0.98]"
"focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:ring-offset-2"
```

**Card hover effects:**

```tsx
// card.tsx or list items
"transition-all duration-150"
"hover:bg-muted/50 hover:shadow-sm hover:-translate-y-0.5"
```

**Smoother dialog animations:**

```tsx
// dialog.tsx
"duration-300"  // Slower, more graceful
"data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
"data-[state=open]:slide-in-from-bottom-4"  // Slide up from bottom
```

**Add skeleton loading:**

```tsx
// Create TableSkeleton, CardSkeleton components
function TableSkeleton({ rows = 5 }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  )
}
```

---

## 5. Component Design

### 5.1 Buttons

**Current:**
```tsx
"h-9 px-4 py-2"  // 36px height, generic
"bg-primary text-primary-foreground shadow hover:bg-primary/90"
```

**Modern:**
```tsx
// Primary button with gradient
"h-9 px-4 py-2 rounded-lg font-medium"
"bg-gradient-to-b from-primary to-primary/90"
"shadow-[0_1px_2px_rgba(0,0,0,0.1),inset_0_1px_0_rgba(255,255,255,0.1)]"
"hover:brightness-110 active:brightness-95"
"transition-all duration-150"

// Ghost button with better hover
"hover:bg-muted hover:text-foreground"
"transition-colors duration-150"
```

### 5.2 Inputs

**Current:**
```tsx
"h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
```

**Modern:**
```tsx
"h-10 w-full rounded-lg border-0 bg-muted/50 px-3 py-2 text-sm"
"placeholder:text-muted-foreground/60"
"focus:bg-background focus:ring-2 focus:ring-primary/20"
"transition-all duration-150"
```

### 5.3 Cards

**Current:**
```tsx
"rounded-lg border bg-card text-card-foreground shadow-sm"
```

**Modern:**
```tsx
"rounded-xl bg-card text-card-foreground"
"hover:bg-muted/30 transition-colors duration-150"
// Remove border, remove shadow
// Use subtle background change on hover
```

### 5.4 Tables

**Current:**
```tsx
// TableHead
"h-12 px-4 text-left align-middle font-medium text-muted-foreground"

// TableCell
"p-4 align-middle"

// TableRow
"border-b transition-colors hover:bg-muted/50"
```

**Modern:**
```tsx
// TableHead - Smaller, lighter
"h-10 px-3 text-left text-xs font-medium text-muted-foreground/70 uppercase tracking-wider"

// TableCell - Tighter padding
"px-3 py-3 align-middle"

// TableRow - Remove border, subtle hover
"transition-colors hover:bg-muted/30"
// Use divide-y on tbody instead of border-b on each row
```

### 5.5 Badges

**Current:**
```tsx
"rounded-full border px-2.5 py-0.5 text-xs font-semibold"
```

**Modern:**
```tsx
"rounded-md px-2 py-0.5 text-xs font-medium"
// Softer corners (rounded-md vs rounded-full)
// Remove border
// Use colored backgrounds: bg-blue-500/10 text-blue-600
```

---

## 6. Sidebar & Navigation

### Current State

```tsx
// Width: 256px expanded, 64px collapsed
// Fixed position with border-r
// Search button visible but generic
// Icons: 20px (h-5 w-5)
```

### Issues

| Issue | Impact | Location |
|-------|--------|----------|
| Too wide (256px) | Eats content space | `Sidebar.tsx:133` |
| Hard border separator | Visual weight | `border-r` |
| Icons too large | Looks clunky | `h-5 w-5` |
| Nav items too tall | Wasted vertical space | `py-2` |
| No section grouping | Long flat list | Navigation items |
| Collapse button outside | Awkward placement | `Sidebar.tsx:222` |

### Recommendations

```tsx
// Reduce width
isCollapsed ? 'w-14' : 'w-52'  // 208px vs 256px

// Softer separator
'border-r border-border/50'  // Lighter border

// Smaller icons
'h-4 w-4'  // 16px instead of 20px

// Tighter nav items
'px-2 py-1.5'  // Reduced padding
'gap-2'  // Tighter gap between icon and text

// Group navigation
<NavGroup label="CRM">
  <NavItem ... />
</NavGroup>
<NavGroup label="Communication">
  ...
</NavGroup>

// Move collapse toggle into sidebar
// At bottom, inline with settings
```

---

## 7. Data Display Patterns

### Current Issues

1. **Tables look like spreadsheets**
   - Too many borders
   - Checkboxes feel utilitarian
   - No visual hierarchy

2. **Lists lack personality**
   - No avatars/icons in lists
   - Text-heavy, hard to scan
   - Missing metadata indicators

3. **Cards are generic**
   - All cards look the same
   - No visual differentiation by type
   - Missing hover states

### Recommendations

**Table modernization:**
```tsx
// Remove horizontal borders
// Use bg stripes or divide-y for separation
// Sticky header with blur backdrop
<thead className="sticky top-0 bg-background/80 backdrop-blur-sm">

// Nicer checkboxes
<Checkbox className="rounded border-muted-foreground/30" />

// Status indicators as dots, not badges
<span className="inline-block h-2 w-2 rounded-full bg-green-500" />
```

**List items:**
```tsx
// Add subtle left border for status
<div className="border-l-2 border-green-500 pl-4">

// Use avatars/icons consistently
<Avatar className="h-8 w-8 bg-gradient-to-br from-blue-400 to-blue-600">

// Metadata line with muted colors
<div className="flex items-center gap-2 text-xs text-muted-foreground">
  <Clock className="h-3 w-3" />
  <span>2 hours ago</span>
  <span className="text-muted-foreground/50">•</span>
  <span>John Doe</span>
</div>
```

---

## 8. Empty States & Loading

### Current State

```tsx
// Empty state
<div className="flex flex-col items-center justify-center h-64 text-center">
  <p className="text-muted-foreground mb-4">No contacts found</p>
  <Button>Add your first contact</Button>
</div>

// Loading state
<Loader2 className="h-8 w-8 animate-spin text-primary" />
```

### Issues

| Issue | Impact |
|-------|--------|
| No illustrations | Empty states feel lifeless |
| Generic messages | No personality or guidance |
| Spinner-only loading | Jarring, no layout preservation |
| No skeleton screens | Content jump when loaded |

### Recommendations

**Empty state component:**
```tsx
interface EmptyStateProps {
  icon: React.ElementType
  title: string
  description: string
  action?: {
    label: string
    onClick: () => void
  }
}

function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="rounded-full bg-muted p-4 mb-4">
        <Icon className="h-8 w-8 text-muted-foreground" />
      </div>
      <h3 className="font-medium mb-1">{title}</h3>
      <p className="text-sm text-muted-foreground max-w-sm mb-4">{description}</p>
      {action && (
        <Button variant="outline" onClick={action.onClick}>
          {action.label}
        </Button>
      )}
    </div>
  )
}
```

**Skeleton screens:**
```tsx
// ContactListSkeleton
function ContactListSkeleton() {
  return (
    <div className="space-y-4">
      {[...Array(5)].map((_, i) => (
        <div key={i} className="flex items-center gap-4 p-4">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-3 w-32" />
          </div>
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
      ))}
    </div>
  )
}
```

---

## 9. Specific Component Fixes

### Header

```tsx
// Current: 480 lines, does too much
// Fix: Extract notification dropdown, user menu to separate components

// Reduce visual weight
'border-b border-border/50'  // Lighter border
'bg-background/95'  // Keep backdrop blur

// Page title smaller
'text-lg font-medium'  // Instead of text-xl font-semibold
```

### Dashboard

```tsx
// StatCard - remove shadow, add gradient
"rounded-xl bg-gradient-to-br from-background to-muted/30"
"hover:from-muted/30 hover:to-muted/50 transition-all duration-300"

// Stats numbers - lighter weight
"text-2xl font-semibold"  // Instead of text-3xl font-bold

// Icon backgrounds - use brand colors
"rounded-full bg-primary/10"  // Good
// But use different colors per stat for visual interest
```

### Forms

```tsx
// Label styling
"text-sm font-medium text-foreground/80"

// Input groups - add visual grouping
<div className="space-y-4">
  <div className="rounded-lg bg-muted/30 p-4 space-y-4">
    <h4 className="text-sm font-medium text-muted-foreground">Basic Info</h4>
    {/* fields */}
  </div>
</div>
```

---

## 10. Implementation Roadmap

### Phase 1: Foundation (Week 1)
1. **Install Inter font** and configure typography
2. **Update color palette** with vibrant primary
3. **Standardize spacing** across components
4. **Add base transitions** to all interactive elements

### Phase 2: Components (Week 2)
1. **Modernize buttons** - gradients, better hover
2. **Update inputs** - remove borders, use background
3. **Fix cards** - remove shadows, subtle hover
4. **Improve tables** - cleaner headers, row styles

### Phase 3: Layout (Week 3)
1. **Slim down sidebar** - width, nav items
2. **Reduce header height** - 56px
3. **Add skeleton loaders** for all list pages
4. **Create EmptyState component**

### Phase 4: Polish (Week 4)
1. **Add micro-interactions** - hover lifts, focus rings
2. **Smooth page transitions** - fade in/out
3. **Optimize loading states** - optimistic updates
4. **Test dark mode** - ensure all colors work

---

## Quick Wins (Can Do Immediately)

1. **Add Inter font** (30 minutes)
2. **Brighten primary color** (15 minutes)
3. **Add `transition-all` to buttons** (15 minutes)
4. **Reduce sidebar width** (15 minutes)
5. **Reduce header height** (15 minutes)
6. **Remove card shadows** (30 minutes)
7. **Lighten borders** (30 minutes)

---

## Inspiration References

| App | What to Learn |
|-----|---------------|
| **Slack** | Sidebar navigation, message threading, real-time feel |
| **Notion** | Clean typography, generous whitespace, subtle animations |
| **Linear** | Fast, responsive, keyboard shortcuts, command palette |
| **Vercel Dashboard** | Modern dark theme, status indicators, clean tables |
| **Figma** | Tab navigation, right panels, toolbar design |
| **Supabase** | Table design, SQL editor, monospace fonts |
| **Resend** | Simple dashboard, clean cards, good empty states |

---

## Summary

The Zorah CRM UI is **functional but dated**. The core issues are:

1. **No personality** - Generic system fonts, no brand color
2. **Too much visual weight** - Borders and shadows everywhere
3. **Missing polish** - No animations, no skeleton loaders
4. **Spreadsheet feel** - Tables and lists lack design

With the changes outlined above, Zorah CRM can feel like a modern, premium SaaS product that users enjoy using rather than just tolerating.

**Priority order:**
1. Typography (biggest impact)
2. Color (brand identity)
3. Spacing (breathing room)
4. Animation (responsiveness)
5. Components (polish)
