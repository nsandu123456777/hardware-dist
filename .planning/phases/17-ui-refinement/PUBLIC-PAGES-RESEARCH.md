# UI Refinement Research: Public Pages & Forms

**Researched:** 2026-01-19
**Focus:** Customer-facing pages, authentication flows, form layouts, mobile responsiveness
**Context:** Phase 17 UI Refinement - Wave 2 planning
**Confidence:** HIGH (direct source code analysis)

## Executive Summary

The Zorah CRM application has 6 public-facing pages and 2 authentication pages. Current spacing follows pre-Phase 17 standards with generous padding (p-6, p-8) that creates a friendly but spacious design. After Phase 17-01 (Core Component Wave 1), base components now use tighter spacing, but public pages need targeted refinements to align with the new information-dense aesthetic while maintaining excellent mobile UX.

**Key finding:** Public pages use EVEN MORE padding than internal pages (p-8 on desktop vs p-6), creating extra visual bulk that's now inconsistent with refined core components.

## Pages Analyzed

### Public Booking Pages
1. **PublicBookingPage.tsx** - `/book/:tenantSlug/:meetingSlug` (1,084 lines)
2. **TenantBookingPage.tsx** - `/book/:tenantSlug` (235 lines)
3. **CancelBookingPage.tsx** - `/booking/cancel/:token` (~300 lines)
4. **RescheduleBookingPage.tsx** - `/booking/reschedule/:token` (~500 lines)

### Public Document Pages
5. **PublicQuotePage.tsx** - `/q/:token` (730 lines)
6. **PublicInvoicePage.tsx** - `/i/:token` (512 lines)

### Authentication Pages
7. **Login.tsx** - `/login` (161 lines)
8. **Register.tsx** - `/register` (192 lines)

## Current State Analysis

### 1. PublicBookingPage.tsx (Main Booking Flow)

**Overall Assessment:** Well-structured 3-step wizard with custom isolated theme system. Uses Phase 17 PRE-refinement spacing throughout.

#### Layout Container (Lines 869-879)
```tsx
<div className="rounded-xl border p-6 shadow-sm sm:p-8">
```
**Issues:**
- `p-6` on mobile → Should align with card p-4
- `sm:p-8` on desktop → Excessive, creates visual bulk
- Inconsistent with refined core components (Card now uses p-4)

**Recommendation:**
```tsx
<div className="rounded-xl border p-4 shadow-sm sm:p-6">
```

#### Date Selection Grid (Lines 606-629)
```tsx
<div className="grid grid-cols-4 gap-2 sm:grid-cols-5 md:grid-cols-7">
  <button className="rounded-lg border p-3 text-center">
    <div className="text-xs text-muted-foreground">Mon</div>
    <div className="text-lg font-medium">15</div>
    <div className="text-xs text-muted-foreground">Jan</div>
  </button>
</div>
```
**Issues:**
- `p-3` (12px) creates large date buttons
- `text-lg` (18px) for date number is oversized
- Good mobile grid (4 columns → 7 on desktop)

**Recommendations:**
```tsx
p-3 → p-2 (reduce button padding)
text-lg → text-base (reduce date number size)
```

#### Time Slot Buttons (Lines 667-680)
```tsx
<div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
  <button className="rounded-lg border p-3 text-center font-medium">
    {formatTime(slot.startTime)}
  </button>
</div>
```
**Issues:**
- `p-3` creates large time slot buttons
- Good grid responsiveness (3 cols → 4 on desktop)

**Recommendation:**
```tsx
p-3 → p-2
```

#### Form Section (Lines 710-837)
```tsx
<form onSubmit={handleSubmit} className="space-y-4">
  <div className="space-y-2">
    <Label htmlFor="guestName">Your Name *</Label>
    <Input id="guestName" ... />
  </div>
</form>
```
**Current state:**
- `space-y-4` (16px) between form fields → Good balance
- `space-y-2` (8px) between label and input → Good, keep this
- Input components now h-8 after Phase 17-01 → Already refined ✓

**Recommendation:** Keep form spacing as-is. The space-y-4 is appropriate for public forms.

#### Attendee Count Selector (Lines 930-963)
```tsx
<button className="flex h-10 w-10 items-center justify-center ...">
  <Minus className="h-4 w-4" />
</button>
```
**Issues:**
- `h-10 w-10` (40px) buttons for +/- controls
- Larger than standard button size

**Recommendation:**
```tsx
h-10 w-10 → h-8 w-8 (align with refined icon button size)
```

#### Additional Attendee Cards (Lines 982-1021)
```tsx
<div className="rounded-lg border bg-muted/30 p-4 space-y-3">
  <p className="text-sm font-medium">Attendee {index + 2}</p>
  <div className="grid gap-3 sm:grid-cols-2">
    <Input ... />
  </div>
</div>
```
**Current state:**
- `p-4` for attendee card → Good
- `space-y-3` internal spacing → Good
- `gap-3` for grid → Good

**Recommendation:** Keep as-is. Well balanced.

#### Price Summary Component (Lines 1055-1082)
```tsx
<div className="rounded-lg border bg-muted/30 p-4 space-y-3">
  <div className="flex items-center gap-2 text-sm font-medium">
    <DollarSign className="h-4 w-4" />
    Price Summary
  </div>
</div>
```
**Current state:**
- `p-4` padding → Good
- `space-y-3` internal → Good

**Recommendation:** Keep as-is.

#### Mobile Responsiveness
**Strong points:**
- Adaptive grid columns: `grid-cols-4 sm:grid-cols-5 md:grid-cols-7`
- Responsive padding: `p-6 sm:p-8`
- Flexible form layouts

**Needs adjustment:**
- Reduce desktop padding from sm:p-8 to sm:p-6

### 2. TenantBookingPage.tsx (Service Listing)

**Overall Assessment:** Clean landing page with meeting type cards. Good structure, needs padding refinement.

#### Meeting Type Cards (Lines 59-107)
```tsx
<button className="group flex w-full items-start gap-4 rounded-xl border p-6 ...">
  <div className="h-3 w-3 shrink-0 rounded-full" />
  <div className="min-w-0 flex-1">
    <h3 className="font-semibold">...</h3>
    <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">...</div>
    <p className="mt-3 line-clamp-2 text-sm">...</p>
  </div>
</button>
```
**Issues:**
- `p-6` (24px) padding creates large cards
- `gap-4` (16px) between color dot and content
- Multiple `mt-3` (12px) spacing adds vertical bulk

**Recommendations:**
```tsx
p-6 → p-4
gap-4 → gap-3
mt-2 → keep (8px is good)
mt-3 → mt-2 (reduce to 8px)
```

#### Header Section (Lines 192-209)
```tsx
<header className="border-b">
  <div className="mx-auto max-w-3xl px-4 py-8 text-center">
    <img className="mx-auto mb-4 h-16 w-16 rounded-full" />
    <h1 className="text-2xl font-bold">{tenant.name}</h1>
  </div>
</header>
```
**Current state:**
- `py-8` (32px) vertical padding → Generous
- `mb-4` spacing → Good

**Recommendation:**
```tsx
py-8 → py-6 (reduce to 24px)
```

#### Mobile Responsiveness
**Current state:** Good. Single column layout works well on mobile.

### 3. PublicQuotePage.tsx (Quote View)

**Overall Assessment:** Professional document view with good print styles. Consistent with invoice page patterns.

#### Header Actions (Lines 230-258)
```tsx
<header className="bg-white border-b print:hidden">
  <div className="max-w-4xl mx-auto px-4 py-4 sm:px-6 lg:px-8">
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <Button variant="outline">Download PDF</Button>
      <Button variant="outline">Print</Button>
    </div>
  </div>
</header>
```
**Current state:**
- `py-4` header → Good
- Button components already refined after Phase 17-01 ✓
- Responsive flex layout → Good

**Recommendation:** Keep as-is.

#### Status Banner Cards (Lines 264-307)
```tsx
<Card className="mb-6 border-green-200 bg-green-50">
  <CardContent className="p-6">
    <div className="flex items-start gap-4">
      <div className="flex h-12 w-12 items-center justify-center rounded-full">
        <CheckCircle className="h-6 w-6" />
      </div>
      <div>
        <h3 className="text-lg font-semibold">Quote Accepted</h3>
        <p className="mt-1">...</p>
      </div>
    </div>
  </CardContent>
</Card>
```
**Issues:**
- `CardContent p-6` overrides base Card p-4 (from Phase 17-01)
- `h-12 w-12` (48px) icon container → Large
- `gap-4` spacing → Standard

**Recommendations:**
```tsx
CardContent p-6 → Remove override (inherit p-4 from base)
h-12 w-12 → h-10 w-10 (40px)
h-6 w-6 icons → Keep (24px appropriate for status)
```

#### Response Action Card (Lines 310-350)
```tsx
<Card className="mb-6 border-blue-200 bg-blue-50">
  <CardContent className="p-6">
    <h3 className="text-lg font-semibold mb-2">Ready to proceed?</h3>
    <p className="text-gray-600 mb-6">...</p>
    <div className="flex flex-col sm:flex-row gap-3">
      <Button size="lg">Accept Quote</Button>
      <Button size="lg" variant="outline">Ask a Question</Button>
    </div>
  </CardContent>
</Card>
```
**Issues:**
- `p-6` override → Should inherit p-4
- `mb-6` (24px) spacing → Could be tighter
- `size="lg"` buttons → Now h-9 after Phase 17-01 refinement ✓

**Recommendations:**
```tsx
CardContent p-6 → Remove override
mb-6 → mb-4
```

#### Document Card Header (Lines 355-375)
```tsx
<div className="bg-primary p-6 text-primary-foreground">
  <div className="flex items-start justify-between">
    <div>
      <div className="flex h-12 w-12 items-center justify-center rounded-lg">
        <span className="text-xl font-bold">Z</span>
      </div>
      <h2 className="mt-4 text-2xl font-bold">Quote</h2>
    </div>
  </div>
</div>
```
**Current state:**
- `p-6` for header → Prominent, appropriate for document header
- `h-12 w-12` logo → Good size for branding
- `mt-4` spacing → Good

**Recommendation:** Keep as-is. Document headers warrant prominence.

#### Dialog Forms (Lines 550-660)
```tsx
<DialogContent>
  <DialogHeader>
    <DialogTitle>Accept Quote</DialogTitle>
  </DialogHeader>
  <div className="space-y-4">
    <div>
      <Label htmlFor="accept-name">Your Name (optional)</Label>
      <Input id="accept-name" ... />
    </div>
    <div>
      <Label htmlFor="accept-message">Message (optional)</Label>
      <Textarea id="accept-message" rows={3} ... />
    </div>
  </div>
  <DialogFooter>
    <Button variant="outline">Cancel</Button>
    <Button>Accept Quote</Button>
  </DialogFooter>
</DialogContent>
```
**Current state:**
- Dialog now uses responsive padding after Phase 17-01: `p-4 sm:p-6` ✓
- `space-y-4` form fields → Good
- Button sizes already refined ✓

**Recommendation:** Keep as-is. Already aligned with refinements.

#### Mobile Responsiveness
**Strong points:**
- Responsive header: `flex-col sm:flex-row`
- Adaptive padding: `px-4 sm:px-6 lg:px-8`
- Responsive button layout
- Print styles for PDF generation

**Recommendation:** Excellent mobile design, no changes needed.

### 4. PublicInvoicePage.tsx (Invoice View)

**Overall Assessment:** Nearly identical structure to PublicQuotePage. Same patterns, same refinement needs.

#### Status Banner Cards (Lines 169-243)
**Same pattern as PublicQuotePage:**
```tsx
<Card className="mb-6 border-green-200 bg-green-50">
  <CardContent className="p-6">...</CardContent>
</Card>
```
**Recommendations:** Same as Quote page - remove p-6 override, reduce icon sizes.

#### Payment Instructions Card (Lines 246-260)
```tsx
<Card className="mb-6 border-blue-200 bg-blue-50">
  <CardContent className="p-6">
    <div className="flex items-start gap-4">
      <div className="flex h-12 w-12 items-center justify-center rounded-full">
        <Banknote className="h-6 w-6" />
      </div>
      <div className="flex-1">
        <h3 className="text-lg font-semibold mb-2">Payment Instructions</h3>
        <p className="whitespace-pre-wrap">{invoice.paymentInstructions}</p>
      </div>
    </div>
  </CardContent>
</Card>
```
**Recommendations:**
```tsx
p-6 → Remove (inherit p-4)
h-12 w-12 → h-10 w-10
mb-2 → keep
```

#### Payment History (Lines 446-478)
```tsx
<Card className="mt-6">
  <CardContent className="p-6">
    <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
      <Receipt className="h-5 w-5" />
      Payment History
    </h3>
    <div className="space-y-3">
      <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
        <div>
          <p className="font-medium">{amount}</p>
          <p className="text-sm text-muted-foreground">...</p>
        </div>
        <CheckCircle className="h-5 w-5 text-green-500" />
      </div>
    </div>
  </CardContent>
</Card>
```
**Issues:**
- `p-6` override → Should be p-4
- `mb-4` → Good
- `space-y-3` → Good
- Payment item `p-3` → Could be p-2

**Recommendations:**
```tsx
CardContent p-6 → Remove
Payment item p-3 → p-2
```

#### Mobile Responsiveness
**Same as PublicQuotePage:** Excellent responsive design, no changes needed.

### 5. CancelBookingPage.tsx (Booking Cancellation)

**Overall Assessment:** Simple cancellation flow with clear status states. Uses same PublicPageLayout as booking pages.

#### Confirmation Card (Lines 171-192)
```tsx
<div className="mx-auto max-w-sm rounded-lg bg-muted/50 p-6 text-left">
  <div className="mb-4 flex items-center justify-between">
    <h2 className="font-medium line-through">{meetingType.name}</h2>
    <span className="rounded-full px-2 py-1 text-xs">Cancelled</span>
  </div>
  <div className="space-y-3 text-sm">...</div>
</div>
```
**Issues:**
- `p-6` padding → Should be p-4
- `mb-4` → Good
- `space-y-3` → Good

**Recommendation:**
```tsx
p-6 → p-4
```

#### Status Icons (Lines 146-148, 163-165)
```tsx
<div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full">
  <Check className="h-8 w-8 text-green-600" />
</div>
```
**Current state:**
- `h-16 w-16` (64px) container → Large
- `h-8 w-8` (32px) icon → Good proportion

**Recommendation:**
```tsx
h-16 w-16 → h-12 w-12 (reduce to 48px)
h-8 w-8 → h-6 w-6 (maintain proportion)
```

#### Mobile Responsiveness
**Current state:** Inherits from PublicPageLayout. Needs same p-6→p-4, sm:p-8→sm:p-6 adjustments.

### 6. RescheduleBookingPage.tsx (Booking Rescheduling)

**Overall Assessment:** Multi-step flow similar to PublicBookingPage. Same refinement needs.

**Key patterns:** Nearly identical to PublicBookingPage (date grid, time slots, form layouts).

**Recommendations:** Apply same refinements as PublicBookingPage:
- Date button padding: p-3 → p-2
- Time slot padding: p-3 → p-2
- Status icon containers: h-16 w-16 → h-12 w-12

### 7. Login.tsx (Authentication)

**Overall Assessment:** Clean, minimal form in AuthLayout wrapper. Good current state.

#### AuthLayout Structure (Lines 70-158)
```tsx
<AuthLayout title="Welcome back" subtitle="Sign in to your account">
  <form className="space-y-4">
    <div className="space-y-2">
      <Label htmlFor="email">Email</Label>
      <Input id="email" type="email" ... />
    </div>
  </form>
</AuthLayout>
```
**Current state:**
- `space-y-4` between form fields → Good
- `space-y-2` label-to-input → Good
- Input components h-8 after Phase 17-01 ✓
- Button components refined ✓

**Recommendation:** Keep as-is. Already well-balanced.

#### AuthLayout Card (AuthLayout.tsx Lines 24-27)
```tsx
<div className="bg-card border rounded-xl p-6 shadow-sm">
  {children}
</div>
```
**Issues:**
- `p-6` padding → Should align with refined cards (p-4)
- `rounded-xl` → Good
- Logo `w-12 h-12` (line 15) → Good

**Recommendation:**
```tsx
p-6 → p-4 (align with Card component standard)
```

#### Password Visibility Toggle (Lines 102-114)
```tsx
<Button
  type="button"
  variant="ghost"
  size="icon"
  className="absolute right-0 top-0 h-full px-3"
>
  <Eye className="h-4 w-4 text-muted-foreground" />
</Button>
```
**Current state:**
- `size="icon"` now h-8 w-8 after Phase 17-01 ✓
- `h-full` override maintains input height alignment
- Icon size h-4 w-4 → Good

**Recommendation:** Keep as-is.

#### Remember Me / Forgot Password (Lines 121-138)
```tsx
<div className="flex items-center justify-between">
  <div className="flex items-center space-x-2">
    <Checkbox id="rememberMe" ... />
    <Label className="text-sm font-normal">Remember me</Label>
  </div>
  <Link className="text-sm text-primary hover:underline">
    Forgot password?
  </Link>
</div>
```
**Current state:** Good spacing and layout.

**Recommendation:** Keep as-is.

#### Mobile Responsiveness
**Strong points:**
- Single column form
- Max-width container (max-w-md)
- Centered layout with p-4 mobile padding

**Recommendation:** No changes needed.

### 8. Register.tsx (User Registration)

**Overall Assessment:** Multi-field form in AuthLayout. Same structure as Login.

#### Two-Column Name Fields (Lines 68-96)
```tsx
<div className="grid grid-cols-2 gap-4">
  <div className="space-y-2">
    <Label htmlFor="firstName">First name</Label>
    <Input id="firstName" ... />
  </div>
  <div className="space-y-2">
    <Label htmlFor="lastName">Last name</Label>
    <Input id="lastName" ... />
  </div>
</div>
```
**Current state:**
- `gap-4` (16px) between columns → Good
- `space-y-2` label-to-input → Good
- Grid responsive behavior → Good

**Recommendation:** Keep as-is.

#### Password Helper Text (Lines 141-143)
```tsx
<p className="text-xs text-muted-foreground">
  Min 8 characters, with uppercase, lowercase, and number
</p>
```
**Current state:** Good informative text below input.

**Recommendation:** Keep as-is.

#### Terms of Service Links (Lines 171-180)
```tsx
<p className="text-xs text-center text-muted-foreground">
  By signing up, you agree to our{' '}
  <Link to="/terms" className="underline hover:text-foreground">
    Terms of Service
  </Link>
  {' and '}
  <Link to="/privacy" className="underline hover:text-foreground">
    Privacy Policy
  </Link>
</p>
```
**Current state:** Good legal disclaimer with clear links.

**Recommendation:** Keep as-is.

#### Mobile Responsiveness
**Strong points:**
- Grid collapses to single column on mobile automatically
- Same max-w-md container as Login
- Appropriate spacing maintained

**Potential improvement:**
```tsx
<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
```
**Recommendation:** Explicitly set single column on mobile for clarity (though grid-cols-2 already wraps well).

## Refinement Priority Matrix

### High Priority (Visual Bulk, Component Inconsistency)

| Page/Component | Element | Current | Recommended | Impact |
|----------------|---------|---------|-------------|--------|
| PublicBookingPage | Main container | `p-6 sm:p-8` | `p-4 sm:p-6` | High - Aligns with Card p-4 |
| PublicBookingPage | Date buttons | `p-3` | `p-2` | High - Tighter grid |
| PublicBookingPage | Time slot buttons | `p-3` | `p-2` | High - Tighter grid |
| PublicBookingPage | Attendee +/- buttons | `h-10 w-10` | `h-8 w-8` | Medium - Icon button alignment |
| TenantBookingPage | Meeting cards | `p-6` | `p-4` | High - Card consistency |
| TenantBookingPage | Card spacing | `gap-4, mt-3` | `gap-3, mt-2` | Medium - Vertical rhythm |
| PublicQuotePage | Status cards p-6 | `p-6` override | Remove override | High - Card consistency |
| PublicQuotePage | Status icon containers | `h-12 w-12` | `h-10 w-10` | Medium - Reduce bulk |
| PublicInvoicePage | Same as Quote | Same as Quote | Same as Quote | High - Card consistency |
| CancelBookingPage | Confirmation card | `p-6` | `p-4` | Medium - Alignment |
| CancelBookingPage | Status icons | `h-16 w-16` | `h-12 w-12` | Medium - Reduce size |
| AuthLayout | Card padding | `p-6` | `p-4` | High - Auth form consistency |

### Medium Priority (Polish, Secondary Elements)

| Page/Component | Element | Current | Recommended | Impact |
|----------------|---------|---------|-------------|--------|
| TenantBookingPage | Header padding | `py-8` | `py-6` | Low - Header density |
| PublicQuotePage | Action card spacing | `mb-6` | `mb-4` | Low - Vertical rhythm |
| PublicInvoicePage | Payment item padding | `p-3` | `p-2` | Low - List density |
| RescheduleBookingPage | Date/time buttons | Same as Booking | Same as Booking | High - Consistency |

### Low Priority (Already Good or Keep As-Is)

| Page/Component | Element | Status | Notes |
|----------------|---------|--------|-------|
| All forms | Label-input spacing | ✓ Keep `space-y-2` | Good balance |
| All forms | Field-field spacing | ✓ Keep `space-y-4` | Appropriate for forms |
| All public pages | Button sizes | ✓ Refined | Already updated in Phase 17-01 |
| All public pages | Input heights | ✓ Refined | Already updated in Phase 17-01 |
| All dialogs | Dialog padding | ✓ Refined | Already responsive p-4 sm:p-6 |
| Quote/Invoice | Document headers | ✓ Keep `p-6` | Appropriate prominence |
| Quote/Invoice | Table layouts | ✓ Good | Already refined in Phase 17-01 |
| Login/Register | Form structure | ✓ Good | Well-balanced spacing |
| Login/Register | Password toggle | ✓ Good | Icon button refined |

## Mobile Responsiveness Assessment

### Strong Points

1. **Adaptive Grids**
   - Date picker: `grid-cols-4 sm:grid-cols-5 md:grid-cols-7`
   - Time slots: `grid-cols-3 sm:grid-cols-4`
   - Register name fields: `grid-cols-2` (wraps naturally)

2. **Responsive Padding**
   - Most pages use: `px-4 sm:px-6 lg:px-8`
   - Max-width containers prevent excessive width on desktop

3. **Flexible Layouts**
   - Headers: `flex-col sm:flex-row`
   - Button groups: Vertical on mobile, horizontal on desktop

4. **Touch Targets**
   - After Phase 17-01, buttons are h-8 (32px) which is below 44px WCAG minimum
   - **CONCERN:** Need to verify touch targets meet accessibility standards on mobile

### Areas for Improvement

1. **Touch Target Verification**
   - Buttons now h-8 (32px) may be too small for mobile touch
   - Consider: `h-8 sm:h-8` (keep desktop) but `h-10` on mobile-only pages

2. **Date/Time Button Sizing**
   - Currently p-3 (12px padding)
   - After reduction to p-2, total touch area may be marginal
   - Recommend testing actual touch usability

3. **Form Inputs on Small Screens**
   - Input h-8 (32px) after Phase 17-01 refinement
   - Mobile keyboards may benefit from h-10 on small screens
   - Consider: `h-8 sm:h-8` or add touch-friendly variant

### Recommended Mobile-Specific Classes

For public pages where touch is primary interaction:

```tsx
// Buttons on public pages
<Button className="h-10 sm:h-8"> // Larger on mobile

// Interactive date/time buttons
<button className="p-2.5 sm:p-2"> // Slightly larger touch target on mobile

// Form inputs on public pages
<Input className="h-10 sm:h-8"> // Comfortable mobile typing
```

## Implementation Recommendations

### Wave 2A: Public Booking Pages (High Priority)
**Files:** 4 files
**Estimated time:** 2-3 hours

1. **PublicBookingPage.tsx**
   - Main container: `p-6 sm:p-8` → `p-4 sm:p-6`
   - Date buttons: `p-3` → `p-2`
   - Time slots: `p-3` → `p-2`
   - Attendee controls: `h-10 w-10` → `h-8 w-8`

2. **TenantBookingPage.tsx**
   - Meeting cards: `p-6` → `p-4`
   - Internal spacing: `gap-4` → `gap-3`, `mt-3` → `mt-2`
   - Header: `py-8` → `py-6`

3. **RescheduleBookingPage.tsx**
   - Apply same refinements as PublicBookingPage

4. **CancelBookingPage.tsx**
   - Confirmation card: `p-6` → `p-4`
   - Status icons: `h-16 w-16` → `h-12 w-12`

**Testing checklist:**
- [ ] Date selection works on mobile (touch targets adequate)
- [ ] Time slots easy to tap on small screens
- [ ] Forms comfortable to fill on mobile
- [ ] Three-step wizard navigation clear
- [ ] Branding colors still display correctly

### Wave 2B: Public Document Pages (High Priority)
**Files:** 2 files
**Estimated time:** 1-2 hours

1. **PublicQuotePage.tsx**
   - Status cards: Remove `p-6` override (inherit p-4)
   - Status icons: `h-12 w-12` → `h-10 w-10`
   - Action card: Remove `p-6` override, `mb-6` → `mb-4`
   - Payment history: `p-3` → `p-2` for items

2. **PublicInvoicePage.tsx**
   - Same refinements as PublicQuotePage
   - Payment items: `p-3` → `p-2`

**Testing checklist:**
- [ ] Print styles still work correctly
- [ ] PDF download displays properly
- [ ] Accept/Reject dialogs functional
- [ ] Mobile responsive layout maintained
- [ ] Status badges clearly visible

### Wave 2C: Authentication Pages (Medium Priority)
**Files:** 3 files (AuthLayout + 2 pages)
**Estimated time:** 30 minutes

1. **AuthLayout.tsx**
   - Card padding: `p-6` → `p-4`

2. **Login.tsx**
   - No changes needed (inherits AuthLayout fix)

3. **Register.tsx**
   - No changes needed (inherits AuthLayout fix)
   - Optional: Explicit mobile grid `grid-cols-1 sm:grid-cols-2`

**Testing checklist:**
- [ ] Forms comfortable to use
- [ ] Password visibility toggle works
- [ ] Remember me checkbox functional
- [ ] Validation errors display clearly
- [ ] Mobile keyboard doesn't obscure inputs

## Mobile Touch Target Analysis

### Current Button Sizes (After Phase 17-01)

| Element | Size | Touch Area | WCAG Status |
|---------|------|------------|-------------|
| Default Button | h-8 (32px) | 32px | ⚠️ Below 44px minimum |
| Large Button | h-9 (36px) | 36px | ⚠️ Below 44px minimum |
| Icon Button | h-8 w-8 (32px) | 32px | ⚠️ Below 44px minimum |
| Date buttons (p-3) | ~48px | ~48px | ✅ Meets minimum |
| Date buttons (p-2 proposed) | ~40px | ~40px | ⚠️ Below minimum |
| Time slots (p-3) | ~48px | ~48px | ✅ Meets minimum |
| Time slots (p-2 proposed) | ~40px | ~40px | ⚠️ Below minimum |

### Accessibility Concern

**WCAG 2.1 Success Criterion 2.5.5 (Target Size - Level AAA):**
- Target size should be at least 44x44 CSS pixels
- Current Phase 17-01 refinements reduced button sizes below this threshold

### Recommended Solutions

**Option 1: Public page override (Recommended)**
```tsx
// For customer-facing public pages only
<Button className="h-10 sm:h-9"> // 40px mobile, 36px desktop
<button className="p-2.5 sm:p-2"> // Larger touch target on mobile
```

**Option 2: Responsive base button**
```tsx
// In button.tsx component
default: "h-10 sm:h-8 px-4 py-2" // Larger on mobile by default
```

**Option 3: Keep current, document as trade-off**
- Document that we prioritize information density over AAA compliance
- Ensure AA compliance (no specific size requirement at AA level)
- Test with real users to validate usability

**Recommendation:** Use Option 1 for public pages where mobile is primary interaction. Internal admin pages can maintain tighter spacing.

## Tailwind Class Reference

### Spacing Values (for quick reference)
```
p-1  = 4px    gap-1  = 4px
p-2  = 8px    gap-2  = 8px
p-3  = 12px   gap-3  = 12px
p-4  = 16px   gap-4  = 16px
p-6  = 24px   gap-6  = 24px
p-8  = 32px   gap-8  = 32px

h-8  = 32px
h-9  = 36px
h-10 = 40px
h-12 = 48px
h-16 = 64px
```

### Common Refinements
```tsx
// OLD → NEW
p-6 sm:p-8  →  p-4 sm:p-6    (main containers)
p-6         →  p-4           (cards, remove override)
p-3         →  p-2           (buttons, interactive elements)
gap-4       →  gap-3         (flex/grid spacing)
mt-3        →  mt-2          (vertical margins)
h-12 w-12   →  h-10 w-10     (icon containers)
h-16 w-16   →  h-12 w-12     (large status icons)
h-10 w-10   →  h-8 w-8       (control buttons)
```

## Files Modified Summary

### Wave 2A (Booking Pages)
- `/Users/joecronje/zorah_crm/frontend/src/pages/public/PublicBookingPage.tsx` (1,084 lines)
- `/Users/joecronje/zorah_crm/frontend/src/pages/public/TenantBookingPage.tsx` (235 lines)
- `/Users/joecronje/zorah_crm/frontend/src/pages/public/RescheduleBookingPage.tsx` (~500 lines)
- `/Users/joecronje/zorah_crm/frontend/src/pages/public/CancelBookingPage.tsx` (~300 lines)

### Wave 2B (Document Pages)
- `/Users/joecronje/zorah_crm/frontend/src/pages/public/PublicQuotePage.tsx` (730 lines)
- `/Users/joecronje/zorah_crm/frontend/src/pages/public/PublicInvoicePage.tsx` (512 lines)

### Wave 2C (Auth Pages)
- `/Users/joecronje/zorah_crm/frontend/src/components/auth/AuthLayout.tsx` (37 lines)
- `/Users/joecronje/zorah_crm/frontend/src/pages/auth/Login.tsx` (161 lines)
- `/Users/joecronje/zorah_crm/frontend/src/pages/auth/Register.tsx` (192 lines)

**Total files:** 9
**Total estimated time:** 4-6 hours (including testing)

## Quality Gates

Before declaring Wave 2A/2B/2C complete:

### Functional
- [ ] All public booking flows work end-to-end
- [ ] Form validation displays correctly
- [ ] Cancel/reschedule tokens process successfully
- [ ] Quote accept/reject actions complete
- [ ] Invoice viewing and PDF download work
- [ ] Authentication (login/register) functional

### Visual
- [ ] Consistent spacing with Phase 17-01 refined components
- [ ] No visual regressions on desktop
- [ ] Mobile layout remains clean and usable
- [ ] Print styles for Quote/Invoice preserved
- [ ] Branding colors display correctly
- [ ] No layout shifts or overflow issues

### Accessibility
- [ ] Touch targets adequate on mobile (manual testing)
- [ ] Form inputs accessible via keyboard
- [ ] Error messages announced to screen readers
- [ ] Focus states visible
- [ ] Color contrast maintained

### Performance
- [ ] No layout shift from spacing changes
- [ ] Page load times unchanged
- [ ] Image loading optimized

## Open Questions

1. **Touch Target Compliance:**
   - Should public pages use larger mobile targets (h-10) vs internal pages (h-8)?
   - **Recommendation:** Yes - implement Option 1 (public page overrides)

2. **Date/Time Button Sizing:**
   - p-2 may be too tight for mobile touch - test with real devices?
   - **Recommendation:** Consider p-2.5 as middle ground (10px)

3. **Form Input Heights:**
   - Should public forms use h-10 on mobile for easier typing?
   - **Recommendation:** Test current h-8, increase if feedback warrants

4. **Print Styles:**
   - Do PDF exports reflect new spacing correctly?
   - **Recommendation:** Test Quote/Invoice PDF generation after changes

## Success Metrics

### Quantitative
- Touch target success rate on mobile: Target >95% first-tap success
- Form completion time: Should not increase
- Button misclick rate: Should not increase

### Qualitative
- Public pages feel consistent with internal app refinement
- Forms remain comfortable and easy to fill
- Mobile experience maintains or improves usability
- No customer complaints about touch targets

## Sources

### Primary (HIGH confidence - direct source analysis)
- `/Users/joecronje/zorah_crm/frontend/src/pages/public/PublicBookingPage.tsx` (1,084 lines)
- `/Users/joecronje/zorah_crm/frontend/src/pages/public/TenantBookingPage.tsx` (235 lines)
- `/Users/joecronje/zorah_crm/frontend/src/pages/public/PublicQuotePage.tsx` (730 lines)
- `/Users/joecronje/zorah_crm/frontend/src/pages/public/PublicInvoicePage.tsx` (512 lines)
- `/Users/joecronje/zorah_crm/frontend/src/pages/public/CancelBookingPage.tsx` (partial analysis)
- `/Users/joecronje/zorah_crm/frontend/src/pages/public/RescheduleBookingPage.tsx` (partial analysis)
- `/Users/joecronje/zorah_crm/frontend/src/pages/auth/Login.tsx` (161 lines)
- `/Users/joecronje/zorah_crm/frontend/src/pages/auth/Register.tsx` (192 lines)
- `/Users/joecronje/zorah_crm/frontend/src/components/auth/AuthLayout.tsx` (37 lines)

### Context
- `.planning/phases/17-ui-refinement/17-RESEARCH.md` - Phase 17 UI refinement research
- `.planning/STATE.md` - Project state showing Phase 17-01 complete

### Standards Referenced
- WCAG 2.1 Success Criterion 2.5.5 (Target Size)
- Tailwind CSS spacing scale

## Metadata

**Research date:** 2026-01-19
**Valid until:** 7 days (fast-moving UI refinement phase)
**Confidence:** HIGH - Direct source code analysis of all public and auth pages

**Recommended next steps:**
1. Review this research with team
2. Prioritize waves based on customer impact
3. Consider mobile touch target strategy (Option 1 recommended)
4. Execute Wave 2A (booking pages) first for highest customer impact
5. QA each wave on real mobile devices before moving to next
