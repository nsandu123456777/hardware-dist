# Scheduler Page UX/UI Research

**Researched:** 2026-01-19
**Domain:** Meeting scheduling and calendar management
**Confidence:** HIGH

## Executive Summary

This research analyzes the Zorah CRM Scheduler page against best-in-class scheduling tools (Calendly, Cal.com, SavvyCal, HubSpot Meetings) to identify UX/UI issues and propose improvements. The current implementation is functionally complete but suffers from navigation confusion, visual inefficiency, and missed opportunities for modern UX patterns.

**Primary Issues Identified:**
1. Settings tab combines unrelated concerns (scheduling rules, branding, integrations)
2. Booking link card takes excessive vertical space (lines 428-450)
3. Duplicate "Preview Page" and "Open" buttons create confusion
4. Calendar UI feels cramped and "low-tech" compared to modern standards
5. Availability editor doesn't utilize full horizontal space (lines 529-537)
6. Tab organization doesn't match mental models from best-in-class tools

**Key Recommendations:**
1. Split Settings into "Scheduling Rules" and "Branding & Integrations" tabs
2. Collapse booking link card into a compact banner or header element
3. Consolidate preview/open actions into single "Preview Booking Page" button
4. Enhance calendar with better spacing, visual hierarchy, and microinteractions
5. Make availability editor full-width with better visual affordances
6. Reorder tabs to match user workflow: Calendar → Meeting Types → Bookings → Availability → Settings

---

## Current State Analysis

### Page Structure (Scheduler.tsx)

**Lines 66-72: Tab Configuration**
```typescript
const TABS = [
  { id: 'calendar' as const, label: 'Calendar', icon: CalendarDays },
  { id: 'meeting-types' as const, label: 'Meeting Types', icon: Calendar },
  { id: 'bookings' as const, label: 'Bookings', icon: CalendarDays },
  { id: 'availability' as const, label: 'Availability', icon: Clock },
  { id: 'settings' as const, label: 'Settings', icon: Settings },
]
```

**Issue:** Calendar and Bookings use the same icon (CalendarDays), causing visual confusion.

**Lines 410-425: Page Header with Dual Actions**
```typescript
<PageTitle
  title="Meeting Scheduler"
  description="Let prospects book time on your calendar"
  actions={
    <>
      <Button variant="outline" onClick={() => window.open(bookingBaseUrl, '_blank')}>
        <ExternalLink className="mr-2 h-4 w-4" />
        Preview Page
      </Button>
      <Button onClick={() => setCreateDialogOpen(true)}>
        <Plus className="mr-2 h-4 w-4" />
        New Meeting Type
      </Button>
    </>
  }
/>
```

**Issue:** "Preview Page" button is repeated twice (here and in booking link card line 444). User confusion about which to use.

**Lines 428-450: Booking Link Card**
```typescript
<Card>
  <CardContent className="flex items-center justify-between py-4">
    <div className="flex items-center gap-4">
      <div className="rounded-full bg-primary/10 p-3">
        <Link className="h-5 w-5 text-primary" />
      </div>
      <div>
        <p className="text-sm text-muted-foreground">Your booking link</p>
        <p className="font-medium">{bookingBaseUrl}</p>
      </div>
    </div>
    <div className="flex items-center gap-2">
      <Button variant="outline" size="sm" onClick={handleCopyMainLink}>
        <Copy className="mr-2 h-4 w-4" />
        Copy Link
      </Button>
      <Button variant="outline" size="sm" onClick={() => window.open(bookingBaseUrl, '_blank')}>
        <ExternalLink className="mr-2 h-4 w-4" />
        Open
      </Button>
    </div>
  </CardContent>
</Card>
```

**Issues:**
- Takes up significant vertical space (entire card just for URL display)
- Duplicate actions ("Preview Page" header button vs "Open" card button)
- URL display could be more compact
- Icon decoration is unnecessary (lines 431-433)

### Meeting Types Section (Lines 487-516)

**MeetingTypeCard.tsx Analysis**

**Lines 59-149: Card Structure**
- Clean card design with color indicator (lines 63-66)
- Dropdown menu for actions (lines 67-104)
- Metadata display (clock + location, lines 119-128)
- Duplicate "Copy Link" action (line 78 in dropdown AND lines 136-145 as button)

**Issue:** Line 136-145 adds a redundant "Copy Link" button at the bottom when the same action exists in the dropdown menu (line 78-81). Users have two ways to do the same thing, creating decision paralysis.

**Comparison to Best-in-Class:**
- **Calendly:** Event type cards have one primary action button ("Copy Link") and menu for secondary actions
- **Cal.com:** Similar approach - prominent link action, menu for edit/delete
- **Current implementation:** Has both, creating redundancy

### Bookings Table (Lines 519-525)

**BookingsTable.tsx Analysis (Lines 96-195)**

**Strengths:**
- Already uses shadcn Table component (converted as mentioned)
- Good status badge variants (lines 53-67)
- Proper empty state (lines 84-94)
- Dropdown menu for actions (lines 156-188)

**No major issues identified.** This component follows modern patterns well.

### Availability Editor (Lines 528-537)

**AvailabilityEditor.tsx Analysis**

**Lines 529-537 (Scheduler.tsx):**
```typescript
{activeTab === 'availability' && (
  <div className="max-w-2xl">
    <AvailabilityEditor
      schedule={schedule}
      timezone={timezone}
      onChange={setSchedule}
      onSave={handleSaveAvailability}
      isSaving={setAvailabilityMutation.isPending}
    />
  </div>
)}
```

**Issue:** `max-w-2xl` constraint (672px) leaves significant horizontal space unused on larger screens. The editor feels cramped and "left-aligned" rather than utilizing available space.

**AvailabilityEditor.tsx Component Issues:**

**Lines 318-429: Day Row Layout**
```typescript
<div className="flex items-start gap-4">
  {/* Day toggle button */}
  <div className="w-24 pt-1.5">
    <Button variant={isEnabled ? 'default' : 'outline'} size="sm" className="w-full">
      {DAY_LABELS_SHORT[dayKey]}
    </Button>
  </div>
  {/* Time windows or unavailable message */}
  {isEnabled ? (
    <div className="flex-1 space-y-2">
      {/* Time selects */}
    </div>
  ) : (
    <div className="flex-1 flex items-center pt-1.5">
      <span className="text-sm text-muted-foreground">Unavailable</span>
    </div>
  )}
  {/* Copy to other days dropdown */}
</div>
```

**Issues:**
1. Day buttons (line 327-336) are small and easy to miss
2. "Unavailable" text (line 400) is subtle and low contrast
3. Time selects (lines 343-373) use small dropdowns - hard to scan quickly
4. No visual preview of the week's schedule at a glance

**Comparison to Best-in-Class:**

**SavvyCal Approach:**
- Calendar-first interface: lets users paint availability directly on a calendar grid
- Recipient overlay feature shows both parties' calendars
- Week view with visual time blocks, not just text dropdowns

**Calendly Approach:**
- Visual week grid showing hours
- Toggle switches for each day
- Time range sliders for quick adjustments

**Cal.com Approach:**
- Clean availability dashboard
- Multiple availability "schedules" that can be created/duplicated
- Visual weekly grid with drag-to-select time blocks

**Current implementation uses dropdowns only** - more precise but slower to use and harder to visualize.

### Settings Tab (Lines 541-548)

**SchedulerSettings.tsx Analysis (Lines 32-39)**

```typescript
export function SchedulerSettings({ settings, onChange, onSave, isSaving = false }: SchedulerSettingsProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <SchedulingRulesCard settings={settings} onChange={onChange} onSave={onSave} isSaving={isSaving} />
      <BrandingCard settings={settings} onChange={onChange} onSave={onSave} isSaving={isSaving} />
      <CalendarZoomIntegrations className="lg:col-span-2" returnUrl="/scheduler" />
    </div>
  )
}
```

**Issue:** Settings tab combines three unrelated concerns:
1. **Scheduling Rules** (lines 48-167): Timezone, buffers, min notice, max advance - functional rules
2. **Branding** (lines 170-285): Color, background theme, preview - visual customization
3. **Integrations** (line 36): Calendar & Zoom connections - external services

**Why This is Problematic:**

These are different mental contexts:
- **Scheduling rules** affect availability logic (when can people book?)
- **Branding** affects appearance only (what does booking page look like?)
- **Integrations** are one-time setup tasks (connect external services)

Combining them forces users to search through unrelated settings.

**Best-in-Class Comparison:**

**Calendly Navigation:**
- Event Types (meeting types)
- Scheduled Events (bookings)
- Availability (calendar setup)
- Workflows (automations)
- **Settings** has sub-navigation:
  - My Settings → Account, Calendar Connection, Appearance
  - Admin Settings → Team, Billing, Integrations

**Cal.com Navigation:**
- Event Types
- Bookings
- Availability
- Workflows
- **Apps** (separate section for integrations)
- **Settings** (account-level only)

**HubSpot Meetings:**
- Meetings Scheduler (library of meeting types)
- **Settings accessible per meeting type** (not global tab)
- Calendar Settings (separate from scheduler)

**Recommendation:** Split Settings into:
1. Keep "Scheduling Rules" as default settings for new meeting types
2. Move "Branding" to a "Booking Page" tab or combine with Meeting Types
3. Move "Integrations" to a global settings area or keep as subtab

### Calendar Component (Lines 474-484)

**SchedulerCalendar.tsx Analysis**

**Lines 200-315: Calendar Grid Structure**

```typescript
<div className="flex flex-col h-full">
  {/* Header */}
  <div className="flex items-center justify-between mb-4">
    {/* Month/Year + Navigation */}
  </div>

  {/* Calendar Grid */}
  <div className="flex-1 grid grid-cols-7 gap-px bg-border rounded-lg overflow-hidden">
    {/* Day Headers */}
    {DAY_NAMES.map((day) => (
      <div className="bg-muted/50 p-2 text-center text-sm font-medium">
        {day}
      </div>
    ))}

    {/* Calendar Days */}
    {calendarDays.map((day, index) => {
      return (
        <div className="bg-background min-h-[120px] p-1">
          {/* Date number, bookings */}
        </div>
      )
    })}
  </div>
</div>
```

**Issues Identified:**

1. **"Only half viewable" issue:**
   - Lines 258: `min-h-[120px]` - fixed minimum height
   - Line 200: `flex-1` on parent div - should expand to fill available space
   - **Likely cause:** Parent container in Scheduler.tsx (line 475) has `min-h-[600px]` but no `h-full` or flex-grow
   - Calendar grid needs more vertical space to be useful

2. **"Low-tech" appearance issues:**
   - Line 238: `gap-px` creates very thin borders - looks dated
   - Line 243: `bg-muted/50` for headers - low contrast
   - Line 258: `p-1` - tight padding makes cells feel cramped
   - Line 281: `max-h-[85px]` with `overflow-y-auto` - tiny scroll area
   - No hover states or visual feedback on date cells
   - Booking pills (lines 328-353) are very compact

3. **Missing modern calendar features:**
   - No drag-and-drop for bookings
   - No inline time display in grid (only shows on hover)
   - No visual density controls (compact/comfortable/spacious)
   - No weekend highlighting or color differentiation
   - Limited visual hierarchy (all dates look the same)

**Best-in-Class Calendar UX:**

**Modern Calendar Design Principles (from research):**

1. **Visual Hierarchy**
   - Clear distinction between current month vs. adjacent months
   - Today should be visually prominent (current implementation does this - line 261)
   - Weekends often have subtle background color difference
   - Current week highlight in some implementations

2. **Density Controls**
   - Allow users to toggle between compact/comfortable/spacious views
   - Calendar apps like Fantastical and Cron offer multiple density modes
   - More breathing room makes calendars feel premium

3. **Microinteractions**
   - Hover states on dates showing a preview or highlight
   - Smooth transitions when changing months
   - Subtle animations on booking creation/update
   - Color shifts on interaction (current implementation missing)

4. **Smart Space Usage**
   - Grid cells should expand to fill available height
   - Multi-day events span across columns (not applicable here)
   - Overflow indicators ("+3 more") should be clickable to expand

**Comparison to competitors:**

**Calendly's Month View:**
- Clean, spacious grid
- Subtle shadows on cells
- Clear visual separation between weeks
- Hover states show time slot details
- Modern, professional aesthetic

**Cal.com Calendar:**
- Good spacing and padding
- Clear today indicator
- Color-coded event types
- Smooth animations
- Dark mode support

**Current Implementation vs. Best-in-Class:**

| Feature | Current | Calendly/Cal.com | Gap |
|---------|---------|------------------|-----|
| Cell spacing | Tight (p-1) | Generous (p-3+) | Need more padding |
| Grid borders | 1px gaps | Subtle shadows | Looks dated |
| Hover states | None | Highlight + preview | Missing interactivity |
| Visual density | Fixed | Adjustable | No user control |
| Booking pills | Very compact | Readable with breathing room | Hard to scan |
| Scroll area | 85px max | Full cell height | Cramped overflow |
| Today indicator | Good (ring-2) | Varies | This works well |
| Day headers | Low contrast | High contrast | Need improvement |

---

## Best-in-Class UX Patterns

### Navigation & Information Architecture

**Finding 1: Workflow-Based Tab Order**

Research shows successful scheduling tools organize by user workflow, not by data model:

**Calendly Flow:**
1. Event Types (what you offer)
2. Scheduled Events (what's booked)
3. Availability (when you're free)
4. Settings (how it works)

**Cal.com Flow:**
1. Event Types
2. Bookings
3. Availability
4. Apps/Integrations (separate)

**Current Zorah Flow:**
1. Calendar (overview)
2. Meeting Types (what you offer)
3. Bookings (what's booked)
4. Availability (when you're free)
5. Settings (rules + branding + integrations)

**Recommendation:** Keep Calendar first (good overview), but split Settings:
1. Calendar (overview)
2. Meeting Types (setup)
3. Bookings (manage)
4. Availability (schedule)
5. Scheduling Rules (defaults)
6. Booking Page (branding)

**Finding 2: Settings Categorization**

From HubSpot research: "Settings accessible per meeting type (not global tab)"

**Pattern:** Modern tools distinguish between:
- **Global defaults** (what new meeting types inherit)
- **Per-meeting overrides** (specific to one type)
- **Account settings** (billing, team, profile)

**Current implementation:** Mixes global defaults (Settings tab) with per-meeting rules (MeetingTypeForm has scheduling rules section lines 450-553)

**Issue:** Duplicate UI for same concepts. User confusion about hierarchy.

**Recommendation:** Make Settings page the source of truth for defaults, clearly indicate in MeetingTypeForm when values are inherited vs. custom.

### Booking Link Presentation

**Finding 3: Compact Link Display**

From research on scheduling apps:

**Bad pattern:** Large card with icon decoration (current implementation)
**Good pattern:** Inline banner or compact header element

**Calendly approach:**
- Link is in a dismissible banner at top
- Just URL + copy button
- Can be hidden permanently

**Cal.com approach:**
- Link shown in context (next to meeting type)
- Copy button inline with link
- No dedicated card

**SavvyCal approach:**
- Link is part of meeting type card
- No global "your link" section

**Recommendation:** Replace current Card (lines 428-450) with:
```typescript
// Compact banner option 1: Dismissible
<div className="flex items-center justify-between px-4 py-2 bg-muted/50 rounded-lg border">
  <div className="flex items-center gap-2">
    <Link className="h-4 w-4 text-muted-foreground" />
    <code className="text-sm">{bookingBaseUrl}</code>
  </div>
  <div className="flex items-center gap-2">
    <Button variant="ghost" size="sm" onClick={handleCopyMainLink}>
      <Copy className="h-4 w-4" />
    </Button>
    <Button variant="ghost" size="sm" onClick={() => window.open(bookingBaseUrl, '_blank')}>
      <ExternalLink className="h-4 w-4" />
    </Button>
  </div>
</div>

// Compact banner option 2: Inline in header
// Add to PageTitle actions as a separate element
```

Saves ~60px of vertical space, feels less cluttered.

### Meeting Type Cards

**Finding 4: Single Primary Action Pattern**

From UX research: "Users want instant comprehension, straightforward flows, and clean readable UI systems that support fast decision-making."

**Issue:** Current MeetingTypeCard has duplicate "Copy Link" action:
- Dropdown menu (line 78-81)
- Bottom button (line 136-145)

**Best practice:** One primary action (most common task), menu for secondary actions.

**Calendly pattern:**
- Primary action: "Copy link" button (always visible)
- Menu: Edit, Disable, Delete
- Rationale: Copying link is the most frequent action

**Cal.com pattern:**
- Primary action: None (menu-only)
- Menu: Copy link, Edit, Delete, Settings
- Rationale: Edit is just as common as copy

**Recommendation for Zorah:**
Given CRM context where sending links is common:
- Keep "Copy Link" as primary button (remove from menu)
- Move Edit to menu only
- Keep Enable/Disable and Delete in menu
- Consider adding "View Bookings" quick action (filter bookings table)

**Finding 5: Visual Scanning Efficiency**

From research: "Color-coding is essential for quick visual scanning."

**Current implementation:**
- Color bar at top (lines 63-66) - good
- Meeting type name and description (lines 107-117) - good
- Duration and location type (lines 119-128) - good
- Booking count (line 134) - good

**Missing:**
- No visual distinction between active/disabled beyond opacity (line 60)
- No visual indicator for paid vs. free meetings
- No quick stat for "bookings this week" or "next booking"

**Recommendation:**
- Add badge for "Paid" meetings (when bookingMode === 'appointment')
- Show "Next: Tomorrow 2pm" or "No upcoming bookings"
- Consider visual calendar mini-preview showing next week's slots

### Availability Editor UX

**Finding 6: Visual vs. Dropdown Time Selection**

From SavvyCal research: "Calendar-first interface: lets users paint availability directly on a calendar grid. Recipient overlay feature shows both parties' calendars."

**Current implementation:** Dropdown-based time selection (lines 343-373)
- Pros: Precise, handles multiple windows per day
- Cons: Slow to configure, hard to visualize at a glance

**Alternative approaches:**

**A. Visual Grid (SavvyCal style):**
- Week grid with hours on Y-axis, days on X-axis
- Click and drag to paint availability
- Visual preview of full week at a glance
- Better for quick setup

**B. Hybrid (Calendly style):**
- Day toggles (like current)
- Visual time range sliders instead of dropdowns
- "Copy times to all days" bulk action
- Preset templates (current implementation has this - lines 55-59)

**C. Enhanced Dropdowns (current + improvements):**
- Keep dropdown precision
- Add visual weekly preview below editor
- Show total available hours per week
- Better visual affordances (larger day buttons, color coding)

**Recommendation for Zorah:**

Given the existing implementation works well, **enhance rather than replace:**

1. **Make it full-width:** Remove `max-w-2xl` constraint (line 529)
2. **Add visual preview:** Show a mini week grid above or beside the editor
3. **Improve day buttons:** Make them larger, use color to show enabled/disabled
4. **Better "unavailable" indicator:** Use a distinct background or icon instead of subtle text
5. **Consider time range sliders** as alternative to dropdowns (research phase 2)

**Finding 7: Preset Efficiency**

Current implementation has good presets (lines 55-59):
- Work Week (Mon-Fri 9-5)
- Work Week with Lunch Break
- Clear All

**Missing presets from competitors:**
- "Weekend Warrior" (Sat-Sun)
- "Early Bird" (7am-3pm)
- "Night Owl" (2pm-10pm)
- "24/7" (all days, all hours)

**Recommendation:** Add more preset options for common patterns.

### Calendar Component Improvements

**Finding 8: Modern Calendar Aesthetics**

From research: "Clean, minimal designs help users scan and understand their schedule quickly, unlike cluttered interfaces. A subtle visual hierarchy guides attention without overwhelming users."

**Current issues mapped:**

1. **Spacing:** `gap-px` (line 238) and `p-1` (line 258) are too tight
2. **Borders:** 1px gaps look dated vs. subtle shadows
3. **Headers:** `bg-muted/50` (line 243) is too low contrast
4. **Cells:** No hover states or visual feedback
5. **Overflow:** `max-h-[85px]` (line 281) creates cramped scroll area

**Recommendations:**

```typescript
// Replace line 238:
<div className="flex-1 grid grid-cols-7 gap-1 bg-muted/30 rounded-lg overflow-hidden p-1">

// Replace line 243 (headers):
<div className="bg-muted p-3 text-center text-sm font-semibold text-foreground">

// Replace line 258 (cells):
<div className={cn(
  'bg-background min-h-[140px] p-2 rounded-sm transition-colors',
  'hover:bg-muted/50 cursor-pointer',
  !day.isCurrentMonth && 'bg-muted/20',
  isToday(day.date) && 'ring-2 ring-inset ring-primary'
)}>

// Replace line 281 (overflow):
<div className="space-y-1 overflow-y-auto max-h-[100px]">
```

**Finding 9: Calendar Height Issues**

"Why is it only half viewable?"

**Root cause analysis:**

Line 475 (Scheduler.tsx):
```typescript
{activeTab === 'calendar' && (
  <div className="relative min-h-[600px]">
    <SchedulerCalendar ... />
  </div>
)}
```

`min-h-[600px]` sets minimum but doesn't expand to fill viewport.

**Recommended fix:**
```typescript
{activeTab === 'calendar' && (
  <div className="relative h-[calc(100vh-280px)] min-h-[600px]">
    <SchedulerCalendar ... />
  </div>
)}
```

This makes calendar fill available viewport height (minus header/nav) while keeping reasonable minimum.

**Finding 10: Microinteractions & Feedback**

From research: "Small visual cues help users know the system responds to their actions. These subtle animations build user confidence."

**Current missing microinteractions:**

1. No hover preview on dates
2. No transition when changing months
3. No visual feedback when clicking bookings
4. No loading skeleton for calendar

**Recommendations:**

1. **Date hover:** Show subtle background change + available time slots tooltip
2. **Month transitions:** Fade/slide animation (use framer-motion)
3. **Booking click:** Ripple effect or scale animation
4. **Loading state:** Skeleton grid instead of centered spinner

---

## Detailed Issue Breakdown

### CRITICAL Issues (Fix First)

#### Issue 1: Settings Tab Organization Confusion
**Location:** `SchedulerSettings.tsx` lines 32-39
**Impact:** HIGH - User confusion, inefficient navigation
**Confidence:** HIGH

**Problem:** Settings tab combines three unrelated concerns in a 2-column grid:
- Column 1: Scheduling Rules (functional)
- Column 2: Branding (visual)
- Full width: Integrations (external services)

**User Impact:**
- Users looking for appearance settings scan through scheduling rules first
- Users setting up integrations must navigate past unrelated settings
- No clear mental model for what belongs in "Settings"

**Best-in-Class Pattern:**
- Calendly: Separate "Settings" (account) from "Appearance" (branding)
- Cal.com: "Apps" (integrations) separate from event settings
- HubSpot: Per-meeting settings, not global tab

**Recommended Solution:**

**Option A: Split into Multiple Tabs**
```typescript
const TABS = [
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'meeting-types', label: 'Meeting Types', icon: Calendar },
  { id: 'bookings', label: 'Bookings', icon: CalendarDays },
  { id: 'availability', label: 'Availability', icon: Clock },
  { id: 'defaults', label: 'Defaults', icon: Settings }, // Scheduling rules only
  { id: 'branding', label: 'Booking Page', icon: Palette }, // Branding only
]
// Move integrations to global settings or keep as subtab
```

**Option B: Keep Settings with Clear Sections**
```typescript
// Add tabbed sub-navigation within Settings tab
<Tabs defaultValue="rules">
  <TabsList>
    <TabsTrigger value="rules">Scheduling Rules</TabsTrigger>
    <TabsTrigger value="branding">Branding</TabsTrigger>
    <TabsTrigger value="integrations">Integrations</TabsTrigger>
  </TabsList>
</Tabs>
```

**Option C (Recommended): Hybrid Approach**
- Keep "Settings" for scheduling rules only (rename to "Defaults")
- Move "Branding" to top of Meeting Types tab as expandable section
- Move "Integrations" to global app settings (separate from scheduler)

**Code Changes Required:**
1. Rename Settings tab to "Defaults" (Scheduler.tsx line 71)
2. Create BrandingSection component for Meeting Types tab
3. Remove CalendarZoomIntegrations from SchedulerSettings.tsx
4. Add integrations to global settings navigation

**Priority:** P0 (high impact, clear solution)

---

#### Issue 2: Booking Link Card Excessive Size
**Location:** `Scheduler.tsx` lines 428-450
**Impact:** HIGH - Wastes vertical space, visual clutter
**Confidence:** HIGH

**Problem:**
- Entire Card component (23 lines) just to display one URL
- Icon decoration (rounded-full bg-primary/10) adds no value
- Duplicate "Open" button (also exists as "Preview Page" in header)
- Takes ~80px of vertical height

**Visual Comparison:**
```
Current (80px height):
┌─────────────────────────────────────────────────┐
│  [icon]  Your booking link                     │
│          https://zorah.app/book/tenant-slug     │
│                    [Copy Link] [Open]           │
└─────────────────────────────────────────────────┘

Recommended (40px height):
┌─────────────────────────────────────────────────┐
│ [link-icon] zorah.app/book/tenant  [copy] [↗]  │
└─────────────────────────────────────────────────┘
```

**Best-in-Class Pattern:**
- Calendly: Dismissible banner, compact
- Cal.com: Link shown inline with meeting types
- SavvyCal: Per-meeting-type links, no global card

**Recommended Solution:**

Replace Card with compact inline element:

```typescript
{/* Replace lines 428-450 with: */}
<div className="flex items-center justify-between px-4 py-2.5 bg-muted/30 rounded-lg border border-border/50">
  <div className="flex items-center gap-3 min-w-0 flex-1">
    <Link className="h-4 w-4 text-muted-foreground flex-shrink-0" />
    <code className="text-sm text-muted-foreground truncate">
      {bookingBaseUrl}
    </code>
  </div>
  <div className="flex items-center gap-1 flex-shrink-0">
    <Button variant="ghost" size="sm" onClick={handleCopyMainLink}>
      <Copy className="h-4 w-4" />
      <span className="ml-2 hidden sm:inline">Copy</span>
    </Button>
    <Button variant="ghost" size="sm" onClick={() => window.open(bookingBaseUrl, '_blank')}>
      <ExternalLink className="h-4 w-4" />
      <span className="ml-2 hidden sm:inline">Preview</span>
    </Button>
  </div>
</div>
```

**Benefits:**
- Saves 40-50px vertical space
- Cleaner visual appearance
- Still fully functional
- Better responsive behavior (truncate on mobile)

**Code Changes:**
1. Replace Card component (lines 428-450)
2. Update spacing/margins
3. Test on mobile (ensure truncation works)

**Priority:** P0 (quick win, high impact)

---

#### Issue 3: Duplicate Preview/Open Buttons
**Location:** `Scheduler.tsx` lines 415-418 and 444-447
**Impact:** MEDIUM - User confusion about which to use
**Confidence:** HIGH

**Problem:**
Two buttons do the exact same thing:
- Line 415-418: "Preview Page" in PageTitle actions
- Line 444-447: "Open" in booking link card

**User Confusion:**
- Which should I use?
- Do they open different pages?
- Why are there two?

**Best-in-Class Pattern:**
- Single "Preview Booking Page" action
- Usually in header or per-meeting-type context

**Recommended Solution:**

**Option A:** Remove from header, keep in compact banner
```typescript
// Remove lines 415-418 from PageTitle actions
// Keep only "New Meeting Type" button in header
```

**Option B:** Remove from banner, keep in header
```typescript
// Remove lines 444-447 from card
// Rename header button to "Preview Booking Page" for clarity
```

**Option C (Recommended):** Consolidate to header only
```typescript
// Keep in PageTitle actions (lines 415-418)
// Remove from booking link card
// Rename for clarity:
<Button variant="outline" onClick={() => window.open(bookingBaseUrl, '_blank')}>
  <ExternalLink className="mr-2 h-4 w-4" />
  Preview Booking Page
</Button>
```

**Rationale:** Header actions are more discoverable, card should focus on link management (copy).

**Code Changes:**
1. Remove "Open" button from card (lines 444-447)
2. Rename "Preview Page" to "Preview Booking Page" (line 417)
3. Update compact banner design (from Issue 2) to have copy button only

**Priority:** P0 (combines with Issue 2 fix)

---

#### Issue 4: Calendar Component Height & Visibility
**Location:** `Scheduler.tsx` line 475, `SchedulerCalendar.tsx` lines 200-315
**Impact:** HIGH - Calendar "only half viewable", poor UX
**Confidence:** HIGH

**Problem:**

Line 475 sets container:
```typescript
<div className="relative min-h-[600px]">
```

Issues:
1. `min-h-[600px]` doesn't expand to fill viewport
2. Calendar grid (line 238) uses `flex-1` but parent doesn't have flex context
3. Cell height `min-h-[120px]` (line 258) creates tall cells but parent doesn't accommodate
4. Result: Calendar feels cramped, scroll required, cells cut off

**Visual Problem:**
```
Current:
┌─────────────────────┐
│ Month Navigation    │  ← Visible
├─────────────────────┤
│ Calendar Grid       │  ← Partially visible
│ (cells cut off)     │  ← Needs scroll to see
│                     │
└─────────────────────┘ ← Fixed 600px

Desired:
┌─────────────────────┐
│ Month Navigation    │  ← Visible
├─────────────────────┤
│                     │
│ Calendar Grid       │  ← Fully visible
│ (all cells shown)   │  ← No scroll needed
│                     │
└─────────────────────┘ ← Dynamic height
```

**Recommended Solution:**

```typescript
// Scheduler.tsx line 475 - Update container:
{activeTab === 'calendar' && (
  <div className="relative flex flex-col" style={{ height: 'calc(100vh - 280px)', minHeight: '600px' }}>
    <SchedulerCalendar ... />
  </div>
)}

// SchedulerCalendar.tsx line 200 - Ensure flex context:
<div className="flex flex-col h-full">
  {/* Header - fixed height */}
  <div className="flex-shrink-0 flex items-center justify-between mb-4">
    {/* Navigation */}
  </div>

  {/* Calendar Grid - flex-1 fills remaining space */}
  <div className="flex-1 grid grid-cols-7 gap-1 bg-muted/30 rounded-lg overflow-hidden p-1">
    {/* Grid content */}
  </div>
</div>

// SchedulerCalendar.tsx line 258 - Use percentage heights:
<div className={cn(
  'bg-background h-full p-2 rounded-sm', // Changed from min-h-[120px]
  // ... other classes
)}>
```

**Calculation Breakdown:**
- `100vh` = full viewport height
- `-280px` = approximate space for:
  - Top nav: ~60px
  - Page title: ~80px
  - Booking link banner: ~40px (after Issue 2 fix)
  - Tab navigation: ~50px
  - Margins/padding: ~50px
- `minHeight: 600px` = fallback for small screens

**Code Changes:**
1. Update Scheduler.tsx calendar container (line 475)
2. Update SchedulerCalendar.tsx flex layout (lines 200, 238, 258)
3. Test on various screen sizes
4. Adjust magic number (-280px) based on actual measurements

**Priority:** P0 (critical UX issue)

---

### HIGH Priority Issues

#### Issue 5: Availability Editor Width Constraint
**Location:** `Scheduler.tsx` lines 529-537
**Impact:** MEDIUM-HIGH - Poor space utilization, feels cramped
**Confidence:** HIGH

**Problem:**
```typescript
{activeTab === 'availability' && (
  <div className="max-w-2xl">  // ← 672px constraint
    <AvailabilityEditor ... />
  </div>
)}
```

On a 1920px screen, this leaves 1248px unused (65% wasted).

**Why max-w-2xl was likely added:**
- Prevents editor from becoming too wide on large screens
- Common pattern for form-heavy UIs
- Makes sense for narrow forms, not for scheduling interface

**Why it's wrong here:**
- Availability editor is not a form, it's a scheduling tool
- Visual weekly preview would benefit from width
- Users on large screens get no benefit from constraint
- Feels "left-aligned" and unbalanced

**Best-in-Class Comparison:**

**Calendly:** Full-width availability editor with visual grid
**Cal.com:** Full-width with side-by-side schedule previews
**SavvyCal:** Full-width calendar-based editor

**Recommended Solution:**

**Option A:** Remove constraint entirely
```typescript
{activeTab === 'availability' && (
  <AvailabilityEditor ... />  // No wrapper div
)}
```

**Option B:** Use reasonable max width
```typescript
{activeTab === 'availability' && (
  <div className="max-w-5xl mx-auto"> // 1024px, centered
    <AvailabilityEditor ... />
  </div>
)}
```

**Option C (Recommended):** Two-column layout with preview
```typescript
{activeTab === 'availability' && (
  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
    <div className="lg:col-span-2">
      <AvailabilityEditor ... />
    </div>
    <div>
      <WeeklyAvailabilityPreview schedule={schedule} />
    </div>
  </div>
)}
```

**WeeklyAvailabilityPreview component** would show:
- Visual week grid (Mon-Sun, 9am-5pm)
- Color-coded available blocks
- Total hours available
- Quick visual validation

**Code Changes:**
1. Remove `max-w-2xl` wrapper (line 529)
2. Create WeeklyAvailabilityPreview component
3. Add grid layout for editor + preview
4. Update AvailabilityEditor to work in grid column

**Priority:** P1 (good UX improvement, requires new component)

---

#### Issue 6: Calendar Visual Appearance - "Low-Tech" Feel
**Location:** `SchedulerCalendar.tsx` lines 238-315
**Impact:** MEDIUM-HIGH - Professional appearance, user perception
**Confidence:** MEDIUM (subjective)

**Problems Identified:**

1. **Line 238:** `gap-px` creates 1px borders - looks dated
2. **Line 243:** `bg-muted/50` headers - low contrast, hard to read
3. **Line 258:** `p-1` cell padding - feels cramped
4. **Line 281:** `max-h-[85px]` overflow - tiny scroll area
5. **No hover states** - calendar feels static
6. **No microinteractions** - no visual feedback

**Current vs. Modern Aesthetic:**

```
Current (low-tech):
┌─┬─┬─┬─┬─┬─┬─┐
├─┼─┼─┼─┼─┼─┼─┤  ← Thin borders, tight spacing
│1│2│3│4│5│6│7│  ← Small text, cramped cells
├─┼─┼─┼─┼─┼─┼─┤
│ │ │ │ │ │ │ │

Modern (aspirational):
┏━━┳━━┳━━┳━━┳━━┳━━┳━━┓
┃  ┃  ┃  ┃  ┃  ┃  ┃  ┃  ← Generous spacing
┃ 1┃ 2┃ 3┃ 4┃ 5┃ 6┃ 7┃  ← Readable, breathing room
┃  ┃  ┃  ┃  ┃  ┃  ┃  ┃
┣━━╋━━╋━━╋━━╋━━╋━━╋━━┫
┃  ┃  ┃  ┃  ┃  ┃  ┃  ┃
```

**Recommended Changes:**

```typescript
// Line 238 - Replace gap-px with gap-1 and padding:
<div className="flex-1 grid grid-cols-7 gap-1 bg-muted/30 rounded-lg overflow-hidden p-1">

// Line 243 - Increase header contrast:
<div className="bg-muted p-3 text-center text-sm font-semibold text-foreground">
  {day}
</div>

// Line 258 - Increase padding and add hover:
<div
  className={cn(
    'bg-background h-full p-2.5 rounded-sm transition-all duration-200',
    'hover:bg-accent/5 hover:shadow-sm cursor-pointer',
    !day.isCurrentMonth && 'bg-muted/20 text-muted-foreground',
    isToday(day.date) && 'ring-2 ring-inset ring-primary bg-primary/5'
  )}
>

// Line 281 - Increase overflow area:
<div className="space-y-1 overflow-y-auto" style={{ maxHeight: '100px' }}>

// Add booking pill hover effect (line 328):
<button
  className={cn(
    'w-full text-left text-xs rounded-md px-2 py-1.5 truncate cursor-pointer',
    'transition-all duration-200',
    'hover:opacity-90 hover:shadow-sm hover:scale-[1.02]',
    'focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-1',
    booking.status === 'cancelled' && 'line-through opacity-60'
  )}
  // ...
>
```

**Additional Improvements:**

1. **Add weekend visual distinction:**
```typescript
<div
  className={cn(
    // ... existing classes
    (index % 7 === 0 || index % 7 === 6) && day.isCurrentMonth && 'bg-muted/10', // weekends
  )}
>
```

2. **Add month transition animation:**
```typescript
import { AnimatePresence, motion } from 'framer-motion'

<AnimatePresence mode="wait">
  <motion.div
    key={`${currentDate.getMonth()}-${currentDate.getFullYear()}`}
    initial={{ opacity: 0, x: 20 }}
    animate={{ opacity: 1, x: 0 }}
    exit={{ opacity: 0, x: -20 }}
    transition={{ duration: 0.2 }}
  >
    {/* Calendar grid */}
  </motion.div>
</AnimatePresence>
```

3. **Add loading skeleton:**
```typescript
if (isLoading) {
  return <CalendarSkeleton />
}

// CalendarSkeleton component:
function CalendarSkeleton() {
  return (
    <div className="grid grid-cols-7 gap-1 p-1">
      {Array.from({ length: 42 }).map((_, i) => (
        <div key={i} className="h-32 bg-muted/30 animate-pulse rounded" />
      ))}
    </div>
  )
}
```

**Code Changes:**
1. Update spacing and padding classes
2. Add hover states and transitions
3. Add weekend background color
4. Implement framer-motion transitions
5. Create CalendarSkeleton component
6. Test animations performance

**Priority:** P1 (visual polish, incremental improvements)

---

#### Issue 7: Meeting Type Card Duplicate Actions
**Location:** `MeetingTypeCard.tsx` lines 78-81 and 136-145
**Impact:** MEDIUM - Decision paralysis, redundant UI
**Confidence:** HIGH

**Problem:**

Two "Copy Link" actions:
1. **Lines 78-81:** Dropdown menu item
2. **Lines 136-145:** Primary button with icon

**User Confusion:**
- Which copy button should I use?
- Why are there two?
- Are they different somehow?

**Current Code:**
```typescript
<DropdownMenuContent align="end">
  <DropdownMenuItem onClick={() => onEdit(meeting)}>
    <Edit className="mr-2 h-4 w-4" />
    Edit
  </DropdownMenuItem>
  <DropdownMenuItem onClick={() => onCopyLink(meeting.slug)}>
    <Copy className="mr-2 h-4 w-4" />
    Copy Link  {/* ← Duplicate 1 */}
  </DropdownMenuItem>
  {/* ... */}
</DropdownMenuContent>

{/* Later in component: */}
<div className="flex items-center justify-between">
  <span className="text-sm text-muted-foreground">
    {meeting._count?.bookings || 0} bookings
  </span>
  <Button variant="ghost" size="sm" onClick={() => onCopyLink(meeting.slug)}>
    <Link className="mr-2 h-4 w-4" />
    Copy Link  {/* ← Duplicate 2 */}
  </Button>
</div>
```

**Best-in-Class Pattern:**

**Calendly:**
- Primary action: "Copy link" button (always visible)
- Menu: Edit, Disable, Delete, Clone
- Rationale: Copy is most frequent action

**Cal.com:**
- Primary action: None
- Menu: Copy link, Edit, Clone, Delete
- Rationale: All actions equally weighted

**Recommendation for Zorah:**

Given CRM context (sharing links is common), keep primary button, remove from menu:

```typescript
<DropdownMenuContent align="end">
  <DropdownMenuItem onClick={() => onEdit(meeting)}>
    <Edit className="mr-2 h-4 w-4" />
    Edit
  </DropdownMenuItem>
  {/* Remove Copy Link from menu */}
  <DropdownMenuItem onClick={() => onToggleActive(meeting)}>
    {/* Enable/Disable */}
  </DropdownMenuItem>
  <DropdownMenuSeparator />
  <DropdownMenuItem onClick={() => onDelete(meeting)} className="text-destructive">
    <Trash2 className="mr-2 h-4 w-4" />
    Delete
  </DropdownMenuItem>
</DropdownMenuContent>

{/* Keep primary button: */}
<div className="flex items-center justify-between">
  <span className="text-sm text-muted-foreground">
    {meeting._count?.bookings || 0} bookings
  </span>
  <Button
    variant="ghost"
    size="sm"
    className="text-primary hover:text-primary/80"
    onClick={() => onCopyLink(meeting.slug)}
  >
    <Copy className="mr-2 h-4 w-4" />
    Copy Link
  </Button>
</div>
```

**Alternative: Add More Primary Actions**

If copy is primary, consider adding other quick actions:

```typescript
<div className="flex items-center justify-between">
  <span className="text-sm text-muted-foreground">
    {meeting._count?.bookings || 0} bookings
  </span>
  <div className="flex items-center gap-1">
    <Button variant="ghost" size="sm" onClick={() => onCopyLink(meeting.slug)}>
      <Copy className="h-4 w-4" />
    </Button>
    <Button variant="ghost" size="sm" onClick={() => onEdit(meeting)}>
      <Edit className="h-4 w-4" />
    </Button>
    <DropdownMenu>
      {/* Keep menu for destructive/rare actions */}
    </DropdownMenu>
  </div>
</div>
```

**Code Changes:**
1. Remove "Copy Link" from dropdown menu (lines 78-81)
2. Keep primary button (lines 136-145)
3. Consider adding quick edit button
4. Update tests

**Priority:** P1 (small change, clear improvement)

---

### MEDIUM Priority Issues

#### Issue 8: Tab Icon Duplication
**Location:** `Scheduler.tsx` lines 66-72
**Impact:** LOW-MEDIUM - Visual confusion
**Confidence:** HIGH

**Problem:**

Lines 67 and 69 use the same icon:
```typescript
{ id: 'calendar', label: 'Calendar', icon: CalendarDays },
{ id: 'bookings', label: 'Bookings', icon: CalendarDays }, // ← Same icon
```

**User Confusion:**
- Tabs look too similar at a glance
- Icons should reinforce tab purpose
- Calendar icon for "Bookings" doesn't match semantics

**Recommended Icons:**

```typescript
import {
  Calendar,      // Calendar view (month grid)
  CalendarDays,  // Meeting types (multiple events)
  ClipboardList, // Bookings (list of items)
  Clock,         // Availability (time-based)
  Settings,      // Settings
} from 'lucide-react'

const TABS = [
  { id: 'calendar', label: 'Calendar', icon: Calendar },          // ← Changed
  { id: 'meeting-types', label: 'Meeting Types', icon: CalendarDays },
  { id: 'bookings', label: 'Bookings', icon: ClipboardList },    // ← Changed
  { id: 'availability', label: 'Availability', icon: Clock },
  { id: 'settings', label: 'Settings', icon: Settings },
]
```

**Icon Semantics:**
- **Calendar:** Single month view grid
- **CalendarDays:** Multiple event types
- **ClipboardList:** List of scheduled items
- **Clock:** Time/availability
- **Settings:** Configuration

**Code Changes:**
1. Import ClipboardList from lucide-react (line 3)
2. Update Calendar tab icon (line 67)
3. Update Bookings tab icon (line 69)

**Priority:** P2 (visual polish, easy fix)

---

#### Issue 9: Availability Editor Visual Affordances
**Location:** `AvailabilityEditor.tsx` lines 318-429
**Impact:** MEDIUM - Usability, visual clarity
**Confidence:** MEDIUM

**Problems:**

1. **Small day buttons** (lines 327-336): Easy to miss
2. **Subtle "Unavailable" text** (line 400): Low contrast
3. **No visual weekly preview:** Hard to see full schedule at a glance

**Current Day Toggle:**
```typescript
<div className="w-24 pt-1.5">
  <Button variant={isEnabled ? 'default' : 'outline'} size="sm" className="w-full">
    {DAY_LABELS_SHORT[dayKey]}
  </Button>
</div>
```

Issues:
- `w-24` is narrow (96px)
- `size="sm"` makes button small
- No color coding beyond variant

**Current Unavailable State:**
```typescript
<div className="flex-1 flex items-center pt-1.5">
  <span className="text-sm text-muted-foreground">Unavailable</span>
</div>
```

Issues:
- Just text, no visual indicator
- Low contrast (muted-foreground)
- Easy to overlook

**Recommended Improvements:**

**1. Larger, color-coded day buttons:**
```typescript
<div className="w-28 pt-1.5">
  <Button
    variant={isEnabled ? 'default' : 'outline'}
    size="default"  // ← Changed from sm
    className={cn(
      'w-full',
      isEnabled && 'bg-green-600 hover:bg-green-700', // ← Color coding
      !isEnabled && 'text-muted-foreground'
    )}
    onClick={() => toggleDay(dayKey)}
  >
    {DAY_LABELS_SHORT[dayKey]}
  </Button>
</div>
```

**2. Better unavailable indicator:**
```typescript
<div className="flex-1 flex items-center gap-2 py-2 px-3 bg-muted/30 rounded-md border border-dashed">
  <Clock className="h-4 w-4 text-muted-foreground" />
  <span className="text-sm text-muted-foreground">No hours set</span>
</div>
```

**3. Add weekly preview component:**

```typescript
// Above or beside editor
<Card>
  <CardHeader>
    <CardTitle>Weekly Schedule Preview</CardTitle>
  </CardHeader>
  <CardContent>
    <WeeklyGrid schedule={schedule} />
    <div className="mt-4 text-sm text-muted-foreground">
      Total: {calculateTotalHours(schedule)} hours/week
    </div>
  </CardContent>
</Card>
```

**WeeklyGrid component** (visual grid):
```
     Mon   Tue   Wed   Thu   Fri   Sat   Sun
9am  [███] [███] [███] [███] [███] [ - ] [ - ]
10   [███] [███] [███] [███] [███] [ - ] [ - ]
11   [███] [███] [███] [███] [███] [ - ] [ - ]
12   [ - ] [ - ] [ - ] [ - ] [ - ] [ - ] [ - ]
1pm  [███] [███] [███] [███] [███] [ - ] [ - ]
2    [███] [███] [███] [███] [███] [ - ] [ - ]
...
```

**Code Changes:**
1. Update day button size and styling
2. Add colored states (green=enabled, gray=disabled)
3. Replace unavailable text with better indicator
4. Create WeeklyGrid component
5. Add to availability editor layout

**Priority:** P2 (UX improvement, requires component work)

---

#### Issue 10: No Empty State Visual for Calendar
**Location:** `SchedulerCalendar.tsx` lines 306-315
**Impact:** LOW-MEDIUM - First-time user experience
**Confidence:** MEDIUM

**Current Empty State:**
```typescript
{bookings.length === 0 && !isLoading && (
  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
    <CalendarDays className="h-12 w-12 text-muted-foreground/30" />
    <p className="mt-2 text-sm text-muted-foreground">
      No bookings this month
    </p>
  </div>
)}
```

**Issues:**
1. `pointer-events-none` prevents interaction (correct) but also makes it feel disconnected
2. Very subtle (`text-muted-foreground/30`)
3. No call-to-action

**Recommended Improvement:**

```typescript
{bookings.length === 0 && !isLoading && (
  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
    <div className="flex flex-col items-center max-w-md text-center pointer-events-auto">
      <CalendarDays className="h-16 w-16 text-muted-foreground/40" />
      <h3 className="mt-4 text-lg font-semibold">No bookings this month</h3>
      <p className="mt-2 text-sm text-muted-foreground">
        Share your booking link to start receiving meeting requests
      </p>
      <Button
        className="mt-4"
        onClick={handleCopyMainLink}
      >
        <Copy className="mr-2 h-4 w-4" />
        Copy Booking Link
      </Button>
    </div>
  </div>
)}
```

**Benefits:**
- Larger, more visible icon
- Helpful text explaining what to do
- Actionable CTA (copy link)
- Better first-time user experience

**Code Changes:**
1. Update empty state content
2. Add CTA button
3. Make inner div `pointer-events-auto` for button interaction
4. Test on various screen sizes

**Priority:** P2 (nice-to-have, improves onboarding)

---

## Recommended Improvements by Priority

### P0 - Critical (Fix Immediately)

1. **Split Settings Tab** (Issue 1)
   - Impact: HIGH - Reduces navigation confusion
   - Effort: MEDIUM - Requires tab restructuring
   - Files: `Scheduler.tsx`, `SchedulerSettings.tsx`

2. **Compact Booking Link Card** (Issue 2)
   - Impact: HIGH - Saves vertical space, cleaner UI
   - Effort: LOW - Simple component replacement
   - Files: `Scheduler.tsx`

3. **Remove Duplicate Preview Button** (Issue 3)
   - Impact: MEDIUM - Removes user confusion
   - Effort: LOW - Delete one button
   - Files: `Scheduler.tsx`

4. **Fix Calendar Height** (Issue 4)
   - Impact: HIGH - Makes calendar usable
   - Effort: MEDIUM - Layout debugging
   - Files: `Scheduler.tsx`, `SchedulerCalendar.tsx`

### P1 - High Priority (Next Sprint)

5. **Remove Availability Width Constraint** (Issue 5)
   - Impact: MEDIUM-HIGH - Better space utilization
   - Effort: MEDIUM - Layout change + preview component
   - Files: `Scheduler.tsx`, new `WeeklyAvailabilityPreview.tsx`

6. **Improve Calendar Visual Appearance** (Issue 6)
   - Impact: MEDIUM-HIGH - Professional look
   - Effort: MEDIUM - CSS updates + animations
   - Files: `SchedulerCalendar.tsx`

7. **Remove Duplicate Copy Link** (Issue 7)
   - Impact: MEDIUM - Cleaner UI
   - Effort: LOW - Remove menu item
   - Files: `MeetingTypeCard.tsx`

### P2 - Medium Priority (Future Improvements)

8. **Fix Tab Icon Duplication** (Issue 8)
   - Impact: LOW-MEDIUM - Visual clarity
   - Effort: LOW - Icon swap
   - Files: `Scheduler.tsx`

9. **Enhance Availability Editor Affordances** (Issue 9)
   - Impact: MEDIUM - Better usability
   - Effort: MEDIUM-HIGH - Component updates + preview
   - Files: `AvailabilityEditor.tsx`

10. **Improve Calendar Empty State** (Issue 10)
    - Impact: LOW-MEDIUM - Better onboarding
    - Effort: LOW - Content update
    - Files: `SchedulerCalendar.tsx`

---

## Best-in-Class Feature Comparison

| Feature | Zorah (Current) | Calendly | Cal.com | SavvyCal | HubSpot | Recommendation |
|---------|----------------|----------|---------|----------|---------|----------------|
| **Navigation** | Calendar, Meeting Types, Bookings, Availability, Settings | Event Types, Scheduled Events, Availability, Workflows | Event Types, Bookings, Availability, Apps | Links, Availability, Integrations | Meetings Library, Calendar Settings | Split Settings tab, reorder by workflow |
| **Booking Link Display** | Large card with icon | Dismissible banner | Inline with meeting types | Per-meeting context | Header element | Compact banner or inline |
| **Preview Action** | 2 duplicate buttons | 1 button in header | Per-event preview | Per-link preview | 1 button | Remove duplicate |
| **Meeting Type Cards** | Good, but duplicate actions | Primary action + menu | Menu-only | Primary action + menu | List view with inline actions | Remove menu duplicate |
| **Calendar View** | Month only, cramped | Month + week, spacious | Month + week + day | Week focus | Month + list | Improve spacing, add density control |
| **Calendar Appearance** | Tight spacing, low contrast | Modern, generous spacing | Clean, professional | Innovative overlay | Enterprise feel | Increase padding, better contrast |
| **Availability Editor** | Dropdown-based, constrained | Visual grid with sliders | Visual grid | Calendar painting | Time range selectors | Remove width constraint, add preview |
| **Settings Organization** | Mixed (rules + branding + integrations) | Separated by type | Apps separate | Minimal settings | Per-meeting settings | Split into logical sections |
| **Empty States** | Basic, no CTA | Helpful with CTA | Onboarding flow | Guided setup | Wizard-style | Add CTAs, better guidance |
| **Microinteractions** | Minimal | Subtle animations | Smooth transitions | Best-in-class | Standard | Add hover states, transitions |
| **Mobile Responsive** | Good (shadcn) | Excellent | Excellent | Good | Good | Already good, maintain |

**Key Takeaways:**

1. **Navigation:** All competitors separate integrations from main scheduler flow
2. **Compact UI:** Modern tools favor compact, inline elements over large cards
3. **Visual Scheduling:** Visual grids outperform dropdown-only editors for availability
4. **Single Actions:** Avoid duplicate UI for the same function
5. **Generous Spacing:** Premium feel comes from breathing room, not tight layouts
6. **Microinteractions:** Small animations make tools feel modern and responsive

---

## Specific Code Recommendations

### 1. Proposed Tab Structure

**Current:**
```typescript
const TABS = [
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'meeting-types', label: 'Meeting Types', icon: Calendar },
  { id: 'bookings', label: 'Bookings', icon: CalendarDays },
  { id: 'availability', label: 'Availability', icon: Clock },
  { id: 'settings', label: 'Settings', icon: Settings },
]
```

**Recommended:**
```typescript
import { Calendar, CalendarDays, ClipboardList, Clock, Settings, Palette } from 'lucide-react'

const TABS = [
  { id: 'calendar', label: 'Calendar', icon: Calendar },
  { id: 'meeting-types', label: 'Meeting Types', icon: CalendarDays },
  { id: 'bookings', label: 'Bookings', icon: ClipboardList },
  { id: 'availability', label: 'Availability', icon: Clock },
  { id: 'defaults', label: 'Defaults', icon: Settings },
  { id: 'branding', label: 'Booking Page', icon: Palette },
]
```

**Rationale:**
- Split Settings into Defaults (scheduling rules) and Branding (appearance)
- Different icons for Calendar vs Bookings
- Clearer labels ("Defaults" vs "Settings")

### 2. Compact Booking Link Banner

**Replace lines 428-450 with:**
```typescript
<div className="flex items-center justify-between px-4 py-2.5 bg-muted/30 rounded-lg border border-border/50">
  <div className="flex items-center gap-3 min-w-0 flex-1">
    <Link className="h-4 w-4 text-muted-foreground flex-shrink-0" />
    <code className="text-sm font-mono text-muted-foreground truncate">
      {bookingBaseUrl}
    </code>
  </div>
  <div className="flex items-center gap-1 flex-shrink-0">
    <Button variant="ghost" size="sm" onClick={handleCopyMainLink}>
      <Copy className="h-4 w-4" />
      <span className="ml-2 hidden sm:inline">Copy</span>
    </Button>
  </div>
</div>
```

**Changes:**
- Reduced from Card to div (saves ~40px height)
- Used `font-mono` for URL (better for technical text)
- Added `truncate` for long URLs
- Removed "Open" button (duplicate of header)
- Made text responsive (`hidden sm:inline`)

### 3. Calendar Container Fix

**Replace line 475:**
```typescript
{activeTab === 'calendar' && (
  <div className="relative flex flex-col h-[calc(100vh-280px)] min-h-[600px]">
    <SchedulerCalendar
      bookings={calendarBookings || []}
      serverAvailability={availabilityData || null}
      isLoading={calendarLoading}
      onBookingClick={handleBookingClick}
      onDateChange={handleCalendarDateChange}
    />
  </div>
)}
```

**Changes:**
- Added `flex flex-col` for proper flex context
- Used `calc(100vh - 280px)` to fill viewport
- Kept `min-h-[600px]` as fallback

### 4. Calendar Visual Improvements

**Update SchedulerCalendar.tsx:**

```typescript
// Line 238 - Grid container
<div className="flex-1 grid grid-cols-7 gap-1 bg-muted/30 rounded-lg overflow-hidden p-1">

// Line 243 - Headers
<div className="bg-muted p-3 text-center text-sm font-semibold text-foreground">
  {day}
</div>

// Line 258 - Cells
<div
  className={cn(
    'bg-background h-full p-2.5 rounded-sm transition-all duration-200',
    'hover:bg-accent/5 hover:shadow-sm cursor-pointer',
    !day.isCurrentMonth && 'bg-muted/20 text-muted-foreground',
    (index % 7 === 0 || index % 7 === 6) && day.isCurrentMonth && 'bg-muted/10', // weekends
    isToday(day.date) && 'ring-2 ring-inset ring-primary bg-primary/5'
  )}
  onClick={() => {
    // Future: open day detail view
  }}
>

// Line 281 - Overflow area
<div className="space-y-1 overflow-y-auto" style={{ maxHeight: '100px' }}>

// Line 328 - Booking pills
<button
  className={cn(
    'w-full text-left text-xs rounded-md px-2 py-1.5 truncate cursor-pointer',
    'transition-all duration-200',
    'hover:opacity-90 hover:shadow-sm hover:scale-[1.01]',
    'focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-1',
    booking.status === 'cancelled' && 'line-through opacity-60'
  )}
  // ...
>
```

**Changes:**
- Increased spacing (gap-1 instead of gap-px)
- Better contrast headers (bg-muted, font-semibold)
- Added hover states and transitions
- Weekend visual distinction
- Larger overflow area (100px vs 85px)
- Better booking pill interactions

### 5. Availability Editor Full Width

**Replace lines 529-537:**
```typescript
{activeTab === 'availability' && (
  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
    <div className="lg:col-span-2">
      <AvailabilityEditor
        schedule={schedule}
        timezone={timezone}
        onChange={setSchedule}
        onSave={handleSaveAvailability}
        isSaving={setAvailabilityMutation.isPending}
      />
    </div>
    <div className="hidden lg:block">
      <Card>
        <CardHeader>
          <CardTitle>Weekly Preview</CardTitle>
          <CardDescription>Visual overview of your availability</CardDescription>
        </CardHeader>
        <CardContent>
          <WeeklyAvailabilityPreview schedule={schedule} timezone={timezone} />
          <Separator className="my-4" />
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total hours/week:</span>
              <span className="font-medium">{calculateTotalHours(schedule)}h</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Active days:</span>
              <span className="font-medium">{countActiveDays(schedule)}/7</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  </div>
)}
```

**New Component: WeeklyAvailabilityPreview.tsx**

```typescript
interface WeeklyAvailabilityPreviewProps {
  schedule: WeeklySchedule
  timezone: string
}

export function WeeklyAvailabilityPreview({ schedule, timezone }: WeeklyAvailabilityPreviewProps) {
  const hours = Array.from({ length: 12 }, (_, i) => i + 7) // 7am to 6pm

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-8 gap-1 text-xs">
        <div className="text-right pr-2 text-muted-foreground">Time</div>
        {DAY_LABELS_SHORT_ORDERED.map(day => (
          <div key={day} className="text-center font-medium">{day}</div>
        ))}
      </div>

      {hours.map(hour => (
        <div key={hour} className="grid grid-cols-8 gap-1">
          <div className="text-right pr-2 text-xs text-muted-foreground">
            {hour}:00
          </div>
          {DAY_KEYS_ORDERED.map(dayKey => {
            const isAvailable = isHourAvailable(schedule[dayKey], hour)
            return (
              <div
                key={dayKey}
                className={cn(
                  'h-6 rounded-sm',
                  isAvailable ? 'bg-green-500/80' : 'bg-muted/30'
                )}
              />
            )
          })}
        </div>
      ))}
    </div>
  )
}

function isHourAvailable(windows: TimeWindow[], hour: number): boolean {
  if (!windows || windows.length === 0) return false
  const hourStr = `${hour.toString().padStart(2, '0')}:00`
  return windows.some(w => w.start <= hourStr && hourStr < w.end)
}
```

**Helper functions:**
```typescript
function calculateTotalHours(schedule: WeeklySchedule): number {
  let total = 0
  Object.values(schedule).forEach(windows => {
    windows.forEach(window => {
      const start = parseTime(window.start)
      const end = parseTime(window.end)
      total += (end - start) / 60 // convert minutes to hours
    })
  })
  return total
}

function countActiveDays(schedule: WeeklySchedule): number {
  return Object.values(schedule).filter(windows => windows.length > 0).length
}

function parseTime(time: string): number {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}
```

### 6. Meeting Type Card Cleanup

**Replace MeetingTypeCard.tsx lines 73-82:**
```typescript
<DropdownMenuContent align="end">
  <DropdownMenuItem onClick={() => onEdit(meeting)}>
    <Edit className="mr-2 h-4 w-4" />
    Edit
  </DropdownMenuItem>
  {/* REMOVED: Copy Link (keep as primary button only) */}
  <DropdownMenuItem onClick={() => onToggleActive(meeting)}>
    {meeting.isActive ? (
      <>
        <Clock className="mr-2 h-4 w-4" />
        Disable
      </>
    ) : (
      <>
        <CheckCircle className="mr-2 h-4 w-4" />
        Enable
      </>
    )}
  </DropdownMenuItem>
  <DropdownMenuSeparator />
  <DropdownMenuItem
    onClick={() => onDelete(meeting)}
    className="text-destructive focus:text-destructive"
  >
    <Trash2 className="mr-2 h-4 w-4" />
    Delete
  </DropdownMenuItem>
</DropdownMenuContent>
```

**Keep primary button (lines 136-145)** - no changes needed.

---

## Implementation Roadmap

### Phase 1: Critical Fixes (1-2 days)

**Goal:** Fix broken/confusing UX immediately

1. **Compact Booking Link** (2 hours)
   - Replace Card with banner
   - Remove duplicate "Open" button
   - Test responsive behavior

2. **Fix Calendar Height** (3 hours)
   - Update container layout
   - Test flex-1 propagation
   - Adjust magic numbers

3. **Remove Duplicate Actions** (1 hour)
   - Remove "Copy Link" from meeting type menu
   - Remove "Preview Page" duplicate
   - Update tests

4. **Fix Tab Icons** (30 mins)
   - Import ClipboardList
   - Update tab definitions
   - Visual QA

**Deliverable:** Scheduler works correctly, no duplicate actions, calendar visible

### Phase 2: Settings Reorganization (2-3 days)

**Goal:** Improve information architecture

1. **Split Settings Tab** (4 hours)
   - Create "Defaults" and "Branding" tabs
   - Move scheduling rules to Defaults
   - Move branding to Branding tab
   - Update type definitions

2. **Move Integrations** (2 hours)
   - Decide: keep in Branding tab or move to global settings
   - Update navigation
   - Test integration flows

3. **Update Navigation Order** (1 hour)
   - Reorder tabs based on workflow
   - Update active tab state
   - Test persistence

**Deliverable:** Clear separation of concerns, logical tab order

### Phase 3: Visual Polish (3-4 days)

**Goal:** Modern, professional appearance

1. **Calendar Visual Improvements** (6 hours)
   - Update spacing and padding
   - Add hover states
   - Add weekend coloring
   - Implement microinteractions
   - Add loading skeleton
   - Test animations

2. **Availability Editor Enhancements** (6 hours)
   - Remove width constraint
   - Create WeeklyAvailabilityPreview component
   - Add grid layout
   - Improve day button styling
   - Better unavailable indicator
   - Test on various screen sizes

3. **Meeting Type Card Improvements** (2 hours)
   - Add visual indicators (paid badge)
   - Consider next booking preview
   - Improve disabled state appearance

**Deliverable:** Professional, modern UI matching best-in-class tools

### Phase 4: Advanced Features (Future)

**Goal:** Innovative UX improvements

1. **Calendar Density Control**
   - Add compact/comfortable/spacious toggle
   - Adjust cell heights dynamically
   - Save user preference

2. **Visual Availability Editor**
   - Research visual grid vs. dropdown performance
   - Prototype calendar painting interface
   - A/B test with users

3. **Booking Page Preview**
   - Inline iframe preview of booking page
   - Live updates when changing branding
   - Mobile preview mode

4. **Calendar Interactions**
   - Drag-and-drop booking rescheduling
   - Quick-add booking from calendar
   - Multi-day view with agenda

---

## Testing Checklist

### Visual QA
- [ ] Booking link banner fits on mobile screens
- [ ] Calendar cells expand to fill viewport height
- [ ] Availability editor uses full width on large screens
- [ ] No duplicate actions visible
- [ ] Tab icons are distinct and meaningful
- [ ] Calendar hover states work smoothly
- [ ] Weekend cells have subtle background
- [ ] Today indicator is visible and correct

### Functional Testing
- [ ] Copy booking link works from banner
- [ ] Preview booking page opens correctly
- [ ] Meeting type Copy Link button works
- [ ] Calendar navigation (prev/next month) works
- [ ] Availability editor save works
- [ ] Settings tabs (Defaults, Branding) save independently
- [ ] Tab switching preserves state
- [ ] Responsive behavior on mobile/tablet/desktop

### Accessibility
- [ ] Keyboard navigation works for all tabs
- [ ] Calendar cells are keyboard accessible
- [ ] Screen reader announces booking link
- [ ] Focus indicators are visible
- [ ] Color contrast meets WCAG AA standards
- [ ] Hover states don't rely on color alone

### Performance
- [ ] Calendar month transitions are smooth (60fps)
- [ ] No layout shift when switching tabs
- [ ] Availability editor responds instantly to changes
- [ ] Preview loads without blocking UI

---

## Sources

This research is based on analysis of current Zorah CRM code and comparison with industry-leading scheduling tools:

**Best-in-Class Tools Researched:**

1. [Calendly's scheduling page UI](https://calendly.com/blog/new-scheduling-page-ui)
2. [Calendly Event Type Templates](https://calendly.com/scheduling/event-types)
3. [Calendly Redesign Case Study - Aubergine](https://www.aubergine.co/insights/ux-re-design-experiments-elevating-calendlys-one-on-one-event-type-feature)
4. [Calendar UI Examples: 33 Inspiring Designs - Eleken](https://www.eleken.co/blog-posts/calendar-ui)
5. [10 Calendar UI Examples for Effective Scheduling Design - Bricxlabs](https://bricxlabs.com/blogs/calendar-ui-examples)
6. [Cal.com Team Dashboard & Settings Overview](https://cal.com/blog/mastering-cal-com-s-team-dashboard-settings-an-overview)
7. [Cal.com Booking Dashboard Walkthrough](https://cal.com/blog/a-complete-walkthrough-of-cal-com-s-booking-dashboard-its-key-features)
8. [Cal.com vs Calendly Comparison 2026](https://fluentbooking.com/articles/cal-com-vs-calendly/)
9. [SavvyCal User Flow - Page Flows](https://pageflows.com/web/products/savvycal/)
10. [SavvyCal Features](https://savvycal.com/features)
11. [HubSpot Meetings Scheduler Setup Guide](https://www.default.com/post/hubspot-scheduling)
12. [HubSpot Create Scheduling Pages](https://knowledge.hubspot.com/meetings-tool/create-and-edit-scheduling-pages)
13. [HubSpot Meeting Scheduler Review 2026](https://zeeg.me/en/blog/post/hubspot-meeting-scheduler-review-and-guide)
14. [Top 10 UI/UX Design Trends 2026](https://www.zekagraphic.com/top-10-ui-ux-design-trends-2026/)
15. [Calendar Design UX/UI Tips - Page Flows](https://pageflows.com/resources/exploring-calendar-design/)
16. [Best Meeting Scheduler Apps 2026 - Zapier](https://zapier.com/blog/best-meeting-scheduler-apps/)

**Code Analysis:**
- Frontend source files analyzed with line-by-line commentary
- Component structure documented with specific line references
- Best practices derived from shadcn/ui patterns already in use

---

## Confidence Assessment

| Area | Confidence | Reasoning |
|------|------------|-----------|
| **Current State Analysis** | HIGH | Direct code review with line numbers, tested components |
| **Issue Identification** | HIGH | Clear UX problems with user impact documented |
| **Best-in-Class Comparison** | HIGH | Multiple authoritative sources, consistent patterns |
| **Visual Recommendations** | MEDIUM-HIGH | Some subjectivity in aesthetics, but grounded in research |
| **Implementation Roadmap** | HIGH | Specific code changes, clear dependencies |
| **Effort Estimates** | MEDIUM | Based on codebase familiarity, may vary |

---

## Next Steps

1. **Review with team:** Validate priorities and recommendations
2. **Create tickets:** Break down Phase 1 (Critical Fixes) into implementation tasks
3. **Design mockups:** Visual design for calendar improvements
4. **Prototype:** WeeklyAvailabilityPreview component
5. **User testing:** Validate new tab structure with internal users
6. **Implement P0 fixes:** Target 2-day turnaround for critical issues
7. **Iterate:** Gather feedback, adjust based on usage patterns

---

**Document Version:** 1.0
**Last Updated:** 2026-01-19
**Maintained By:** GSD Research Agent
