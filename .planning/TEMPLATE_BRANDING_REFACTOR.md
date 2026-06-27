# Template & Branding System Refactor Plan

## Overview

This document outlines the investigation findings and implementation plan for:
1. Enhancing the Quote Template Builder with Brand Hub integration
2. Centralizing branding components across email templates, quote templates, and marketing
3. Fixing the hardcoded preview issues in QuoteDetail and public pages

---

## Current State Analysis

### Systems Comparison

| System | Brand Hub Integration | Logo Support | Color Management | Preview Quality |
|--------|----------------------|--------------|------------------|-----------------|
| **Quote Template Builder** | None | No (field exists, no UI) | Manual hex entry | Mini lofi preview |
| **Email Template Builder** | Full (BrandSelector) | Yes (via brand) | Via brand selection | Full iframe preview |
| **Brand Hub** | Core system | Full upload/analysis | Full palette management | N/A |

### Key Files

| File | Lines | Purpose |
|------|-------|---------|
| `frontend/src/pages/QuoteTemplateBuilder.tsx` | 760 | Quote template creation |
| `frontend/src/pages/settings/EmailTemplateBuilder.tsx` | 415 | Email template creation |
| `frontend/src/components/quotes/QuotePDFPreview.tsx` | 433 | Quote preview component |
| `frontend/src/components/email-templates/EmailPreview.tsx` | 311 | Email preview component |
| `frontend/src/components/email-templates/BrandSelector.tsx` | 122 | Brand dropdown selector |
| `frontend/src/components/email-templates/BrandPreviewCard.tsx` | 103 | Brand preview card |
| `frontend/src/components/brand-hub/BrandColorPicker.tsx` | 73 | Color picker component |
| `frontend/src/components/brand-hub/BrandAssetPicker.tsx` | 150 | Asset selection modal |
| `frontend/src/pages/QuoteDetail.tsx` | 1133 | Quote detail page (has hardcoded preview) |
| `frontend/src/pages/public/PublicQuotePage.tsx` | 670+ | Public quote viewing |
| `frontend/src/pages/public/PublicInvoicePage.tsx` | 650+ | Public invoice viewing |

---

## Problems Identified

### 1. Quote Template Builder Isolation

The Quote Template Builder doesn't use Brand Hub at all, despite Brand Hub having:
- Logo management with AI analysis
- Color palettes (9 colors per brand)
- Typography settings
- Asset library

**Current Quote Template Branding (useQuoteTemplates.ts:8-18):**
```typescript
export interface TemplateBranding {
  logo?: string | null                  // Field exists but NO UI to set it
  primaryColor?: string | null
  accentColor?: string | null
  companyNameOverride?: string | null
  headerText?: string | null
  footerText?: string | null
  showPageNumbers?: boolean
  showCompanyAddress?: boolean
  showWebsite?: boolean
}
```

### 2. Duplicate Branding Types (6 separate definitions!)

| Type | Location |
|------|----------|
| `TemplateBranding` | `hooks/api/useQuoteTemplates.ts` |
| `QuoteBranding` | `components/quotes/types.ts` |
| `EmailBranding` | `components/email-templates/types.ts` |
| `EmailTemplateBranding` | `types/email-template.ts` |
| `PublicTestDriveBranding` | `hooks/api/usePublicTestDriveBooking.ts` |
| `TenantBranding` | `pages/public/TenantBookingPage.tsx` |

### 3. Duplicate Color Picker Implementations

- **QuoteTemplateBuilder.tsx (lines 67-169)**: ~100 lines inline implementation
- **BrandColorPicker.tsx**: 73 lines standalone component

### 4. QuoteDetail.tsx Hardcoded Preview (lines 467-628)

The "Quote Preview" in QuoteDetail.tsx is completely hardcoded:
- Uses `bg-primary` (app theme colors, not template colors)
- Shows hardcoded "Z" logo and "Zorah CRM" company name
- Doesn't use the `QuotePDFPreview` component
- Has no reference to the template that was used to create the quote

### 5. Quote Entity Missing Template Reference

The `Quote` interface (types/api.ts:1366-1416) has:
- No `templateId` field
- No `pdfLayout` field
- No `branding` field stored

Template branding is only used during quote creation, not persisted.

---

## Reusable Components That Already Exist

These components in the email template system could be shared with quote templates:

| Component | Location | Purpose |
|-----------|----------|---------|
| `BrandSelector` | `components/email-templates/BrandSelector.tsx` | Dropdown to select brand identity |
| `BrandPreviewCard` | `components/email-templates/BrandPreviewCard.tsx` | Shows selected brand's logo, colors |
| `BrandColorPicker` | `components/brand-hub/BrandColorPicker.tsx` | Hex color input with picker |
| `BrandAssetPicker` | `components/brand-hub/BrandAssetPicker.tsx` | Modal to select logos/images |

---

## Implementation Plan

### Phase 1: Type Consolidation (Low effort, high impact)

1. Create unified branding types in `/frontend/src/types/branding.ts`:
```typescript
export interface BaseBranding {
  primaryColor?: string | null
  accentColor?: string | null
  logoUrl?: string | null
  headerText?: string | null
  footerText?: string | null
}

export interface QuoteBranding extends BaseBranding {
  companyNameOverride?: string | null
  showPageNumbers?: boolean
  showCompanyAddress?: boolean
  showWebsite?: boolean
}

export interface EmailBranding extends BaseBranding {
  // Email-specific fields if any
}
```

2. Update imports across all files using branding types

### Phase 2: Component Extraction (Medium effort)

1. **Extract ColorPicker** to `/frontend/src/components/ui/color-picker.tsx`
   - Merge best features from both implementations
   - Support preset colors + custom hex
   - Reuse in QuoteTemplateBuilder and BrandColorPicker

2. **Move shared components** to `/frontend/src/components/branding/`:
   - BrandSelector (from email-templates)
   - BrandPreviewCard (from email-templates)
   - Create new BrandingOptionsCard for toggles

3. **Create shared preview infrastructure** in `/frontend/src/components/preview/`:
   - PreviewFrame (iframe wrapper)
   - DocumentPreview (full-page preview)

### Phase 3: Quote Template Builder Enhancement (Medium effort)

1. **Add Brand Hub integration:**
   - Add BrandSelector component (like EmailTemplateBuilder has)
   - Add BrandPreviewCard to show selected brand
   - Auto-populate colors/logo from selected brand

2. **Add logo selection:**
   - Use BrandAssetPicker to select logo from Brand Hub
   - Show logo preview in template settings
   - Store logo URL in template branding

3. **Improve preview:**
   - Replace mini preview with full-fidelity iframe preview
   - Apply actual template branding to preview
   - Support all three layouts properly

4. **Add branding presets:**
   - Quick-select from existing brand identities
   - "Import from brand" button

### Phase 4: Quote/Invoice Entity Enhancement (Backend required)

1. **Add fields to Quote model:**
   - `templateId` - Reference to template used
   - `pdfLayout` - Layout style at time of creation
   - `branding` - Snapshot of branding settings used

2. **Update Quote creation API:**
   - Store template reference and branding snapshot
   - Apply template settings during creation

3. **Update QuoteDetail.tsx:**
   - Replace hardcoded preview with QuotePDFPreview
   - Pass stored branding/layout to preview component

### Phase 5: Public Page Fixes (Medium effort)

1. **Update PublicQuotePage.tsx:**
   - Use stored branding from quote entity
   - Render with correct template styling

2. **Update PublicInvoicePage.tsx:**
   - Same treatment as quotes

---

## Proposed Directory Structure

```
/frontend/src/
├── types/
│   └── branding.ts              # NEW: Unified branding types
├── components/
│   ├── ui/
│   │   └── color-picker.tsx     # NEW: Shared color picker
│   ├── branding/                # NEW: Shared branding components
│   │   ├── BrandSelector.tsx    # MOVE from email-templates
│   │   ├── BrandPreviewCard.tsx # MOVE from email-templates
│   │   ├── BrandedAssetPicker.tsx
│   │   └── BrandingOptionsCard.tsx
│   └── preview/                 # NEW: Shared preview infrastructure
│       ├── PreviewFrame.tsx     # iframe wrapper
│       └── DocumentPreview.tsx  # Full-page document preview
```

---

## Priority Order

1. **Phase 3** - Quote Template Builder enhancement (most user-visible improvement)
2. **Phase 1** - Type consolidation (prevents future duplication)
3. **Phase 2** - Component extraction (enables reuse)
4. **Phase 4** - Entity enhancement (requires backend changes)
5. **Phase 5** - Public page fixes (depends on Phase 4)

---

## Related Styling Fixes (Already Completed)

The following styling fixes were made to align quotes/invoices with the platform's compact design:

### Quote Components
- `QuoteClientSection.tsx` - Compact CardHeader, text-sm titles, text-xs labels
- `QuoteLineItemsTable.tsx` - Compact styling, smaller icons
- `QuoteSummaryCard.tsx` - Compact spacing
- `QuoteNotesTerms.tsx` - Compact styling

### Invoice Components
- `InvoiceClientSection.tsx` - Compact styling
- `InvoiceLineItemsEditor.tsx` - Compact styling
- `InvoiceSummaryCard.tsx` - Compact styling
- `InvoiceNotesFields.tsx` - Compact styling
- `InvoiceHeader.tsx` - text-sm font-semibold title
- `InvoiceCustomerCard.tsx` - Smaller icons, compact layout
- `InvoiceDetailsCard.tsx` - Compact CardHeader
- `InvoiceQuickActions.tsx` - Compact CardHeader
- `InvoicePaymentHistory.tsx` - Compact styling
- `InvoiceNotesDisplay.tsx` - text-xs headers

### Detail Pages
- `QuoteDetail.tsx` - Compact header, sidebar cards, dialogs
- `ContactGroupDetail.tsx` - text-sm font-semibold title
- `QuoteBuilder.tsx` - space-y-6, text-sm descriptions
- `InvoiceBuilder.tsx` - Compact header with description
- `QuoteTemplateBuilder.tsx` - Compact card styling

### Design Standards Applied
- Page titles: `text-sm font-semibold`
- Card titles: `text-sm`
- Card descriptions: `text-xs`
- Labels: `text-xs`
- Icons in headers: `h-4 w-4`
- Back buttons: `h-8 w-8` container with `h-4 w-4` icon
- Card header padding: `pb-3`
- Field spacing: `space-y-1.5`
- Info boxes: `h-8 w-8` with `h-4 w-4` icons

---

## Preview System Deep Dive

### Current Preview Analysis

**QuotePDFPreview.tsx** (335 lines) renders a miniature representation of the quote:

```
┌─────────────────────────────┐
│ Logo or Company Name        │  ← 5-7px font, truncated
│ 123 Business St (static)    │  ← Placeholder, not real data
│ ─────────────────────────── │
│ Item 1.............. R1,000 │  ← Max 3 items shown
│ Item 2.............. R2,000 │
│ +3 more items               │
│ ─────────────────────────── │
│ Subtotal          R3,000    │
│ VAT (15%)           R450    │
│ Total             R3,450    │
│ ─────────────────────────── │
│ Terms: Payment due... (cut) │  ← Truncated to 25-35 chars
└─────────────────────────────┘
```

**Key Limitations:**
- Fonts: 5-7px (barely legible)
- Content: Aggressively truncated (18-40 chars max)
- Line items: Max 2-3 shown, rest collapsed
- Data: Static placeholders instead of real tenant data

### Field Visibility Matrix

| Field in Builder | Shows in Preview | Shows in PDF | Gap |
|------------------|------------------|--------------|-----|
| Logo | ✅ Yes (small) | ✅ Yes | Size only |
| Primary Color | ✅ Yes | ✅ Yes | None |
| Accent Color | ⚠️ Minimal layout only | ✅ Yes | Missing in Standard/Modern |
| Company Name Override | ✅ Truncated | ✅ Full | Truncation |
| Header Text | ✅ Truncated | ✅ Full | Truncation |
| Footer Text | ✅ Truncated | ✅ Full | Truncation |
| Show Page Numbers | ❌ No | ✅ Yes | **Not visible** |
| Show Company Address | ✅ Static "123 Business St" | ✅ Real address | **Placeholder** |
| Show Website | ✅ Static "www.company.com" | ✅ Real website | **Placeholder** |
| Default Terms | ⚠️ 25-35 chars | ✅ Full | Truncation |
| Default Notes | ⚠️ 25-30 chars | ✅ Full | Truncation |
| **Payment Instructions** | ❌ No | ✅ Yes | **Missing entirely** |
| Currency | ✅ Yes | ✅ Yes | None |
| Tax Rate | ✅ Yes | ✅ Yes | None |
| Default Discount | ❌ No | ✅ Yes | **Missing** |
| Validity Days | ✅ Yes | ✅ Yes | None |
| Line Items | ⚠️ Max 2-3 | ✅ All | Partial |

### PDF Service Comparison

**backend/src/services/pdf.service.ts** (2120 lines) generates actual PDFs with:

| Section | PDF Service | Preview Component |
|---------|-------------|-------------------|
| Header | Full company name, logo, address, website from tenant | Truncated, static placeholders |
| Line Items | Full table with 6 columns (desc, qty, price, discount, tax%, total) | 2 columns, 2-3 rows max |
| Totals | Subtotal, discount, tax, total with proper formatting | Basic subtotal + total |
| Notes | Full text with proper wrapping | Truncated to ~30 chars |
| Payment Instructions | Full section with heading | **Not shown at all** |
| Terms | Full text with proper formatting | Truncated to ~30 chars |
| Footer | Page numbers, custom footer text | No page numbers shown |

---

## Industry Research: Template Builder Best Practices

### Competitor Analysis

| Platform | Preview Type | Customization Depth | Key Strength |
|----------|--------------|---------------------|--------------|
| **Stripe** | Side-by-side HTML | Limited (brand-focused) | Simplicity, real-time updates |
| **FreshBooks** | Full-screen + PDF | Medium (10+ templates) | Template variety, font selection |
| **QuickBooks** | Toggle + drag-drop | Advanced (section reorder) | Power user flexibility |
| **Wave** | Modal preview | Basic | Free, simple |
| **Canva** | WYSIWYG canvas | Extensive | Visual design freedom |
| **Notion** | Inline editing | Modular blocks | Clean defaults, building blocks |

### Customization Feature Tiers

**Tier 1: Essential (Every builder has these)**
- Logo upload
- Primary brand color
- Business information (name, address, phone, email)
- Show/hide fields
- Footer text/terms

**Tier 2: Standard (Most builders)**
- Font selection (3-8 professional fonts)
- Secondary/accent colors
- Custom field labels
- Template selection (2-5 pre-designed options)
- Header/footer customization

**Tier 3: Advanced (Sophisticated builders)**
- Drag-and-drop layout editing
- Custom sections
- Conditional content (show if X)
- Multiple color zones (header, body, footer)
- Spacing/padding controls
- Border styles

**Tier 4: Professional (Enterprise features)**
- Formula/calculated fields
- Multi-page layouts
- Custom CSS injection
- Template versioning
- A/B testing
- Dynamic content based on recipient

### Preview Implementation Patterns

**Pattern 1: Side-by-Side (Recommended)**
```
┌──────────────────────┬─────────────────────────────┐
│  Settings Panel      │  Live Preview               │
│  (30% width)         │  (70% width)                │
│                      │                             │
│  [Branding Tab]      │  ┌─────────────────────┐   │
│  - Logo picker       │  │ Company Logo        │   │
│  - Color picker      │  │ ─────────────────── │   │
│  - Font selector     │  │ QUOTE #Q-2024-001   │   │
│                      │  │                     │   │
│  [Content Tab]       │  │ Line items...       │   │
│  - Terms textarea    │  │                     │   │
│  - Notes textarea    │  │ Total: R10,000      │   │
│                      │  └─────────────────────┘   │
│  [Financial Tab]     │                             │
│  - Currency          │  [View Full Size] [Get PDF] │
│  - Tax rate          │                             │
└──────────────────────┴─────────────────────────────┘
```
**Used by:** Stripe, FreshBooks, Canva, Mailchimp
**Pros:** Always visible, instant feedback
**Cons:** Requires wider screen

**Pattern 2: Toggle Mode**
```
[Edit Mode]  [Preview Mode]
     ↓            ↓
Full editor   Full preview
```
**Used by:** QuickBooks, Wave, Zoho
**Pros:** Full-screen preview, works on mobile
**Cons:** Requires switching, slower feedback

**Pattern 3: Hybrid (Best of Both)**
```
Desktop: Side-by-side
Mobile: Toggle mode
+ "View Full PDF" modal for exact preview
```

### Technical Approaches

| Method | Speed | PDF Fidelity | Complexity |
|--------|-------|--------------|------------|
| **HTML/CSS Preview** | Fast (<100ms) | ~85% match | Low |
| **Canvas Rendering** | Medium | ~95% match | High |
| **PDF.js Display** | Slow (1-2s) | 100% match | Medium |
| **Hybrid** | Fast + accurate on demand | Best of both | Medium |

**Recommended: Hybrid Approach**
- HTML/CSS for live preview (fast, responsive)
- "Generate PDF Preview" button for exact match
- Same React components drive both HTML preview and PDF generation

---

## Gap Analysis: Zorah vs Industry Standard

### Missing Features

| Feature | Stripe | FreshBooks | QuickBooks | Zorah | Priority |
|---------|--------|------------|------------|-------|----------|
| Live side-by-side preview | ✅ | ✅ | ✅ | ⚠️ Mini only | **High** |
| Full-size preview modal | ✅ | ✅ | ✅ | ❌ | **High** |
| PDF download from builder | ✅ | ✅ | ✅ | ❌ | **High** |
| Font selection | ❌ | ✅ | ✅ | ❌ | Medium |
| Template presets | ✅ | ✅ | ✅ | ⚠️ 3 layouts | Medium |
| Sample data toggle | ✅ | ✅ | ❌ | ❌ | Medium |
| Section reordering | ❌ | ❌ | ✅ | ❌ | Low |
| Custom field labels | ❌ | ✅ | ✅ | ❌ | Low |
| Mobile preview | ✅ | ✅ | ✅ | ❌ | Low |

### Preview Quality Issues

1. **Too small** - 5-7px fonts are barely legible
2. **Too truncated** - Content cut off aggressively
3. **Static placeholders** - "123 Business St" instead of tenant data
4. **No PDF fidelity** - HTML preview doesn't match PDF output
5. **Missing fields** - Payment instructions, discount, page numbers not shown
6. **No zoom/expand** - Can't see actual size

---

## Preview Enhancement Plan

### Phase A: Fix Field Visibility (Quick Win)

**Goal:** Show all configured fields in preview

| Task | Effort | Impact |
|------|--------|--------|
| Add payment instructions to preview | 1h | High |
| Add discount display to preview | 30m | Medium |
| Show page numbers indicator | 30m | Low |
| Use real tenant data (not placeholders) | 1h | High |

### Phase B: Improve Preview Fidelity (Medium)

**Goal:** Preview matches PDF more closely

| Task | Effort | Impact |
|------|--------|--------|
| Increase preview size (larger container) | 1h | High |
| Improve font sizes (8-10px minimum) | 1h | High |
| Show more line items (5-6 vs 2-3) | 1h | Medium |
| Reduce truncation (50+ chars) | 1h | Medium |
| Match PDF column layout | 2h | High |

### Phase C: Add Full Preview Modal (High Impact)

**Goal:** See exactly what PDF will look like

```typescript
// New component: QuotePreviewModal.tsx
interface QuotePreviewModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  layout: PDFLayout
  branding: QuoteBranding
  content: QuoteContent
  lineItems: PreviewLineItem[]
  tenantData?: TenantPreviewData // Real tenant info
}
```

Features:
- Full A4-ratio preview (scales to fit screen)
- Zoom controls (50%, 75%, 100%, fit)
- Page navigation (if multi-page)
- "Download PDF" button
- "Print" button
- Toggle: Sample data vs Empty template

### Phase D: Sample Data System (Polish)

**Goal:** Show realistic preview with populated data

```typescript
const SAMPLE_DATA = {
  company: {
    name: 'Acme Motors',
    address: '123 Main Street, Sandton, 2196',
    website: 'www.acmemotors.co.za',
  },
  customer: {
    name: 'John Smith',
    email: 'john@example.com',
    company: 'Smith Enterprises',
  },
  lineItems: [
    { description: '2024 Toyota Hilux 2.8 GD-6', quantity: 1, unitPrice: 750000, discount: 0 },
    { description: 'Delivery and Registration', quantity: 1, unitPrice: 15000, discount: 0 },
    { description: 'Extended Warranty (5 years)', quantity: 1, unitPrice: 25000, discount: 10 },
  ],
  quote: {
    number: 'Q-2024-0042',
    validityDays: 30,
  },
}
```

---

## Recommended Implementation Order

### Immediate (This Session)
1. **Add payment instructions to preview** - Currently missing entirely
2. **Add full-size preview modal** - Most impactful UX improvement
3. **Use real tenant data** - Replace static placeholders

### Next Session
4. **Improve preview fidelity** - Larger fonts, less truncation
5. **Add PDF download from builder** - Generate actual PDF
6. **Add sample data toggle** - See realistic preview

### Future
7. Font selection
8. Section reordering
9. Template versioning
10. Mobile preview

---

## Technical Implementation Notes

### Preview Modal Component Structure

```
/frontend/src/components/quotes/
├── QuotePDFPreview.tsx       # Existing mini preview
├── QuotePreviewModal.tsx     # NEW: Full-size modal
├── QuotePreviewFrame.tsx     # NEW: Shared preview renderer
└── types.ts                  # Existing types
```

### Props Flow

```typescript
// QuoteTemplateBuilder.tsx
<QuotePDFPreview
  layout={formData.pdfLayout}
  branding={formData.branding}
  content={{...}}
  lineItems={formData.defaultLineItems}
  // NEW: Pass tenant data
  tenant={tenantData}
/>

// Add button to open modal
<Button onClick={() => setShowPreviewModal(true)}>
  <Expand className="h-4 w-4 mr-2" />
  View Full Preview
</Button>

<QuotePreviewModal
  open={showPreviewModal}
  onOpenChange={setShowPreviewModal}
  layout={formData.pdfLayout}
  branding={formData.branding}
  content={{...}}
  lineItems={formData.defaultLineItems}
  tenant={tenantData}
/>
```

### API Integration for Tenant Data

```typescript
// Use existing tenant hook
const { data: tenant } = useTenant()

// Map to preview format
const tenantPreviewData = {
  companyName: tenant?.companyName || tenant?.name,
  address: tenant?.physicalAddress,
  website: tenant?.website,
  logo: tenant?.branding?.logo,
}
```

### PDF Generation from Builder

```typescript
// Add to QuoteTemplateBuilder
async function handlePreviewPDF() {
  const response = await api.post('/quotes/preview-pdf', {
    layout: formData.pdfLayout,
    branding: formData.branding,
    content: {
      terms: formData.defaultTerms,
      notes: formData.defaultNotes,
      paymentInstructions: formData.paymentInstructions,
    },
    lineItems: formData.defaultLineItems,
  })

  // Open PDF in new tab or download
  const blob = new Blob([response.data], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  window.open(url, '_blank')
}
```

---

## Implementation Progress

### ✅ Completed (2024-02-08)

#### Phase A: Field Visibility Fixes - COMPLETE

| Task | Status | Notes |
|------|--------|-------|
| Add payment instructions to preview | ✅ Done | Shows in all 3 layouts |
| Add discount display to preview | ✅ Done | Shows discount line when > 0 |
| Use real tenant data | ✅ Done | Fetches from `useTenant()` hook |

#### Phase C: Full Preview Modal - COMPLETE

| Task | Status | Notes |
|------|--------|-------|
| Create `QuotePreviewModal` component | ✅ Done | 500+ lines, full A4 preview |
| Add zoom controls | ✅ Done | Fit, 75%, 100% options |
| Add "Full Preview" button | ✅ Done | In QuoteTemplateBuilder preview card |
| Support all 3 layouts | ✅ Done | Standard, Modern, Minimal |

### Files Changed

| File | Change |
|------|--------|
| `components/quotes/types.ts` | Added `PreviewTenantData` interface |
| `components/quotes/QuotePDFPreview.tsx` | Added payment instructions, discount, tenant data support |
| `components/quotes/QuotePreviewModal.tsx` | **NEW** - Full-size modal with zoom |
| `components/quotes/index.ts` | Exported new component and types |
| `pages/quotes/QuoteTemplateBuilder.tsx` | Integrated tenant data, added preview modal button |

### Updated Field Visibility Matrix

| Field in Builder | Mini Preview | Full Modal | Gap |
|------------------|--------------|------------|-----|
| Logo | ✅ Yes | ✅ Yes (larger) | None |
| Primary Color | ✅ Yes | ✅ Yes | None |
| Accent Color | ✅ Minimal only | ✅ Minimal only | Layout-specific |
| Company Name Override | ✅ Truncated | ✅ Full | None |
| Header Text | ✅ Truncated | ✅ Full | None |
| Footer Text | ✅ Truncated | ✅ Full | None |
| Show Page Numbers | ⚠️ No | ✅ Yes | Mini only |
| Show Company Address | ✅ Real data | ✅ Real data | None |
| Show Website | ✅ Real data | ✅ Real data | None |
| Default Terms | ✅ Truncated | ✅ Full | None |
| Default Notes | ✅ Truncated | ✅ Full | None |
| **Payment Instructions** | ✅ Yes | ✅ Full section | **Fixed** |
| Currency | ✅ Yes | ✅ Yes | None |
| Tax Rate | ✅ Yes | ✅ Yes | None |
| **Default Discount** | ✅ Yes | ✅ Yes | **Fixed** |
| Validity Days | ✅ Yes | ✅ Yes | None |
| Line Items | ⚠️ Max 3 | ✅ All | Mini truncates |

### Updated Gap Analysis

| Feature | Stripe | FreshBooks | QuickBooks | Zorah | Status |
|---------|--------|------------|------------|-------|--------|
| Live side-by-side preview | ✅ | ✅ | ✅ | ✅ | **Done** |
| Full-size preview modal | ✅ | ✅ | ✅ | ✅ | **Done** |
| PDF download from builder | ✅ | ✅ | ✅ | ✅ | **Done** |
| Font selection | ❌ | ✅ | ✅ | ❌ | Future |
| Template presets | ✅ | ✅ | ✅ | ⚠️ 3 layouts | Partial |
| Sample data toggle | ✅ | ✅ | ❌ | ❌ | Future |
| Real tenant data in preview | ✅ | ✅ | ✅ | ✅ | **Done** |

---

## PDF Download from Builder - COMPLETE ✅

### Overview

Added the ability to download a preview PDF directly from the Quote Template Builder. Users can now see exactly what their PDF will look like with their current template settings before saving.

### Implementation

#### Backend

**New Endpoint:** `POST /quote-templates/preview-pdf`

Accepts template settings and generates a PDF with sample data:

```typescript
// quote-template.schema.ts
export const previewPDFSchema = z.object({
  pdfLayout: z.enum(pdfLayouts).optional().default('standard'),
  branding: templateBrandingSchema.optional().default({}),
  defaultTerms: z.string().max(5000).optional().nullable(),
  defaultNotes: z.string().max(2000).optional().nullable(),
  defaultValidityDays: z.number().int().min(1).max(365).optional().default(30),
  defaultCurrency: z.string().max(3).optional().default('ZAR'),
  defaultTaxRate: z.coerce.number().min(0).max(100).optional().default(15),
  defaultDiscount: z.coerce.number().min(0).optional().default(0),
  defaultLineItems: z.array(lineItemTemplateSchema).optional().default([]),
  paymentInstructions: z.string().max(2000).optional().nullable(),
});
```

**Sample Data:** If no line items provided, generates sample automotive data:
- "Sample Vehicle - 2024 Model" at R450,000
- "Registration & Licensing" at R2,500

#### Frontend

**New Hook:** `useDownloadQuoteTemplatePDF` in `hooks/api/useQuoteTemplates.ts`

```typescript
export function useDownloadQuoteTemplatePDF() {
  return useMutation({
    mutationFn: async (data: PreviewPDFData) => {
      const response = await api.post('/quote-templates/preview-pdf', data, {
        responseType: 'blob',
      })
      // Create download link...
    },
  })
}
```

**UI:** Added "PDF" button next to "Full Preview" in QuoteTemplateBuilder preview card:
- Shows loading spinner while generating
- Downloads as `template-preview.pdf`
- Uses same pattern as existing `useDownloadQuotePDF` for consistency

### Files Changed

| File | Change |
|------|--------|
| `backend/src/modules/quote-templates/quote-template.schema.ts` | Added `previewPDFSchema` |
| `backend/src/modules/quote-templates/quote-template.service.ts` | Added `generatePreviewPDF` method |
| `backend/src/modules/quote-templates/quote-template.controller.ts` | Added `previewPDF` handler |
| `backend/src/modules/quote-templates/quote-template.routes.ts` | Added `POST /preview-pdf` route |
| `frontend/src/hooks/api/useQuoteTemplates.ts` | Added `useDownloadQuoteTemplatePDF` hook |
| `frontend/src/pages/quotes/QuoteTemplateBuilder.tsx` | Added PDF download button |

### Validation

- ✅ Frontend TypeScript compiles without errors
- ✅ Frontend lint passes
- ✅ Follows existing patterns from `useDownloadQuotePDF`
- ✅ Reuses existing `generateQuotePDF` service

---

## Next Steps

### Medium Priority
1. **Add sample data toggle** - Switch between empty/populated preview
2. **Font selection** - 5-6 professional font options

### Future
3. Section reordering (drag-drop)
4. Template versioning
5. Mobile preview mode

---

## Phase B: Mini Preview Fidelity Improvements - COMPLETE ✅

### Overview

Improved the mini preview readability and content visibility by increasing font sizes, truncation limits, line item counts, and adding page number indicators.

### Changes Made

#### 1. Centralized Configuration Constants

Created well-documented configuration objects at the top of `QuotePDFPreview.tsx`:

```typescript
// Preview display configuration
const PREVIEW_CONFIG = {
  maxLineItems: 5,         // Was: 3
  maxLineItemsModern: 4,   // Was: 2
} as const

// Font size tokens for consistent typography
const FONT_SIZES = {
  xs: '6px',       // Was: 5px (metadata, hints)
  sm: '7px',       // Was: 5px (addresses, dates)
  base: 'text-[8px]', // Was: text-[7px] (line items, labels)
  md: 'text-[9px]',   // (section headers)
  lg: 'text-[10px]',  // (company name, QUOTE title)
  xl: 'text-[11px]',  // (emphasized headings)
} as const

// Text truncation limits (more generous)
const TRUNCATE_LIMITS = {
  companyName: 35,        // Was: 20
  address: 45,            // Was: 30
  website: 35,            // Was: 25
  headerText: 50,         // Was: 40
  footerText: 50,         // Was: 40
  terms: 50,              // Was: 35
  notes: 50,              // Was: 35
  paymentInstructions: 50,// Was: 35
  lineItemDescription: 30,// Was: 22
} as const

// Logo container dimensions
const LOGO_SIZE = {
  width: 'w-16',   // Was: w-12/w-14
  height: 'h-6',   // Was: h-5
} as const
```

#### 2. Font Size Improvements

| Element | Before | After | Change |
|---------|--------|-------|--------|
| Base text (line items) | 7px | 8px | +14% |
| Secondary text (addresses, dates) | 5px | 6-7px | +20-40% |
| Company name | 9-10px | 10px | Consistent |
| QUOTE title | 9-11px | 10-11px | Consistent |
| Totals row | 8px | 9px | +12% |

#### 3. Truncation Improvements

| Field | Before | After | Improvement |
|-------|--------|-------|-------------|
| Company name | 20 chars | 35 chars | +75% |
| Address | 30 chars | 45 chars | +50% |
| Website | 25 chars | 35 chars | +40% |
| Terms/Notes/Payment | 35 chars | 50 chars | +43% |
| Line item description | 22 chars | 30 chars | +36% |

#### 4. Line Items Shown

| Layout | Before | After | Improvement |
|--------|--------|-------|-------------|
| Standard | 3 | 5 | +67% |
| Modern | 2 | 4 | +100% |
| Minimal | 3 | 5 | +67% |

#### 5. Page Number Indicator

Added page number display when `showPageNumbers` is enabled:

- Standard layout: Footer shows "1 / 1" on right side
- Modern layout: Footer shows "1 / 1" on right side
- Minimal layout: Footer shows "• 1 / 1" centered with footer text

#### 6. Logo Size

Increased logo container from `h-5 w-12` (20×48px) to `h-6 w-16` (24×64px), providing 33% more logo visibility.

### Benefits

1. **Readability** - Minimum 6px font ensures text is legible
2. **Content visibility** - Users can see more meaningful content without excessive truncation
3. **Maintainability** - All magic numbers centralized in constants with JSDoc comments
4. **Consistency** - Font size tokens ensure uniform typography across layouts
5. **Feature parity** - Page numbers now visible in preview when enabled

### Files Changed

| File | Change |
|------|--------|
| `components/quotes/QuotePDFPreview.tsx` | Centralized constants, improved all three layouts |

### Validation

- ✅ TypeScript compiles without errors
- ✅ No lint issues in modified file
- ✅ All three layouts (Standard, Modern, Minimal) updated consistently

---

## Phase 1: Type Consolidation - COMPLETE ✅

### Overview

Consolidated 6 duplicate branding type definitions into a unified type system at `/frontend/src/types/branding.ts`.

### Before: Scattered Type Definitions

| Type | Location | Fields |
|------|----------|--------|
| `TemplateBranding` | `hooks/api/useQuoteTemplates.ts` | logo, primaryColor, accentColor, companyNameOverride, headerText, footerText, showPageNumbers, showCompanyAddress, showWebsite |
| `QuoteBranding` | `components/quotes/types.ts` | Same as TemplateBranding (duplicate) |
| `EmailBranding` | `components/email-templates/types.ts` | primaryColor, accentColor, logoUrl, headerText, footerText |
| `EmailTemplateBranding` | `types/email-template.ts` | Same as EmailBranding (duplicate) |
| `PublicTestDriveBranding` | `hooks/api/usePublicTestDriveBooking.ts` | primaryColor, accentColor, logo |
| `TenantBranding` | `pages/public/TenantBookingPage.tsx` | primaryColor, accentColor, logo |

### After: Unified Type Hierarchy

```typescript
// /frontend/src/types/branding.ts

// Base type with core visual identity fields
interface BaseBranding {
  primaryColor?: string | null
  accentColor?: string | null
  logo?: string | null
}

// Document branding (quotes, invoices) - extends base with document-specific options
interface DocumentBranding extends BaseBranding {
  headerText?: string | null
  footerText?: string | null
  companyNameOverride?: string | null
  showPageNumbers?: boolean
  showCompanyAddress?: boolean
  showWebsite?: boolean
}

// Public branding (booking pages, public quotes) - just the base
interface PublicBranding extends BaseBranding {}

// Backward-compatible aliases
type QuoteBranding = DocumentBranding
type TemplateBranding = DocumentBranding
type QuoteTemplateBranding = DocumentBranding
type TenantBranding = PublicBranding
type PublicTestDriveBranding = PublicBranding

// Default values
const DEFAULT_BRANDING = {
  primaryColor: '#1f8a4c',
  accentColor: '#10b981',
  logo: '',
  headerText: '',
  footerText: '',
  companyNameOverride: '',
  showPageNumbers: true,
  showCompanyAddress: true,
  showWebsite: true,
} as const
```

### Files Changed

| File | Change |
|------|--------|
| `types/branding.ts` | **NEW** - Central branding types with hierarchy |
| `components/quotes/types.ts` | Re-exports from `@/types/branding` |
| `hooks/api/useQuoteTemplates.ts` | Re-exports `TemplateBranding` from `@/types/branding` |
| `types/api.ts` | Re-exports `QuoteTemplateBranding` from `@/types/branding` |
| `hooks/api/usePublicTestDriveBooking.ts` | Uses `PublicBranding` from `@/types/branding` |
| `pages/public/TenantBookingPage.tsx` | Imports `TenantBranding` from `@/types/branding` |

### Email Branding Special Case

Email branding uses `logoUrl` instead of `logo` for backward compatibility with existing email template code. This is defined separately in `types/email-template.ts`:

```typescript
// types/email-template.ts
interface EmailTemplateBranding {
  primaryColor?: string | null
  accentColor?: string | null
  logoUrl?: string | null  // Note: logoUrl, not logo
  headerText?: string | null
  footerText?: string | null
}

// components/email-templates/types.ts re-exports this
export type { EmailTemplateBranding as EmailBranding } from '@/types/email-template'
```

### Benefits

1. **Single source of truth** - All branding types defined in one file
2. **Type inheritance** - `DocumentBranding` extends `BaseBranding`, reducing duplication
3. **Backward compatibility** - Type aliases ensure existing code continues to work
4. **Shared defaults** - `DEFAULT_BRANDING` constant used across components
5. **Clear documentation** - JSDoc comments explain each type's purpose
6. **Utility types** - `BrandingColors`, `RequiredColorBranding` for specific use cases

### Migration Pattern

For any file that was using a local branding type:

```typescript
// Before
interface QuoteBranding {
  primaryColor?: string | null
  // ... duplicate fields
}

// After
import type { QuoteBranding } from '@/types/branding'
// or for default values
import { DEFAULT_BRANDING, type QuoteBranding } from '@/types/branding'
```

### Validation

- ✅ TypeScript compiles without errors
- ✅ All imports resolve correctly
- ✅ No circular dependencies
- ✅ Backward-compatible type aliases work

### Dead Code Cleanup

After consolidation, the following unused code was removed:

| Removed Code | Reason |
|--------------|--------|
| `EmailBranding` interface in branding.ts | Dead - email templates use `logoUrl` not `logo`, actual type is in `types/email-template.ts` |
| `EmailTemplateBranding` type alias in branding.ts | Dead - same as above |
| `BrandingColors` utility type | Unused - can be added back when needed |
| `RequiredColorBranding` interface | Unused - can be added back when needed |
| `DEFAULT_PUBLIC_BRANDING` constant | Unused - can be added back when needed |

Final `types/branding.ts`: 123 lines (down from 171)

---

## Quote System Code Audit - COMPLETE ✅

### Overview

Conducted a comprehensive audit of the quote and quote template system for code quality, maintainability, and DRY compliance. Identified and fixed multiple sources of duplication.

### Issues Found & Fixed

#### 1. Duplicate PDFLayout Type Definition

| Before | After |
|--------|-------|
| Defined in `hooks/api/useQuoteTemplates.ts` | Single source in `components/quotes/types.ts` |
| Defined in `components/quotes/types.ts` | Re-exported from types.ts in hooks file |

#### 2. Duplicate PLACEHOLDER_TENANT Constant

| Before | After |
|--------|-------|
| Defined in `QuotePDFPreview.tsx` | Single source in `components/quotes/types.ts` |
| Defined in `QuotePreviewModal.tsx` | Imported from types.ts |

#### 3. Duplicate Calculation Utilities

| Function | Before | After |
|----------|--------|-------|
| `calculateSubtotal` | Duplicated in QuotePDFPreview.tsx and QuotePreviewModal.tsx | Single source in `components/quotes/types.ts` |
| `calculateTotalDiscount` | Same duplication | Single source in `components/quotes/types.ts` |

#### 4. Duplicate Layout Configuration

| Before | After |
|--------|-------|
| `pdfLayouts` array in QuoteTemplateBuilder.tsx | `PDF_LAYOUTS` in `components/quotes/types.ts` |
| `layoutConfig` object in QuoteTemplates.tsx | `PDF_LAYOUT_CONFIG` in `components/quotes/types.ts` |

#### 5. Local formatDate Instead of Import

| Before | After |
|--------|-------|
| Local `formatDate` function in QuoteTemplates.tsx | Imports from `@/utils/format` |

### Files Modified

| File | Change |
|------|--------|
| `components/quotes/types.ts` | Added `PLACEHOLDER_TENANT`, `PDF_LAYOUT_CONFIG`, `PDF_LAYOUTS`, `calculateSubtotal`, `calculateTotalDiscount` |
| `components/quotes/index.ts` | Added exports for new shared utilities |
| `components/quotes/QuotePDFPreview.tsx` | Removed local duplicates, imports from types.ts |
| `components/quotes/QuotePreviewModal.tsx` | Removed local duplicates, imports from types.ts |
| `hooks/api/useQuoteTemplates.ts` | Re-exports `PDFLayout` from types.ts instead of defining locally |
| `pages/quotes/QuoteTemplates.tsx` | Uses `PDF_LAYOUT_CONFIG` from types.ts, imports `formatDate` from utils |
| `pages/quotes/QuoteTemplateBuilder.tsx` | Uses `PDF_LAYOUTS` from types.ts |

### New Shared Utilities in `components/quotes/types.ts`

```typescript
// Placeholder tenant for previews
export const PLACEHOLDER_TENANT: Required<PreviewTenantData> = {
  companyName: 'Your Company',
  address: '123 Business Street, City, 0000',
  website: 'www.yourcompany.com',
  phone: '+27 11 000 0000',
  logo: null,
}

// Layout configuration with labels and descriptions
export const PDF_LAYOUT_CONFIG: Record<PDFLayout, { label: string; description: string }> = {
  standard: { label: 'Standard', description: 'Clean, professional layout' },
  modern: { label: 'Modern', description: 'Contemporary with accent colors' },
  minimal: { label: 'Minimal', description: 'Elegant and understated' },
}

// Array format for Select components
export const PDF_LAYOUTS: { value: PDFLayout; label: string; description: string }[] = ...

// Calculation utilities
export function calculateSubtotal(items: PreviewLineItem[]): number { ... }
export function calculateTotalDiscount(items: PreviewLineItem[]): number { ... }
```

### Validation

- ✅ TypeScript compiles without errors
- ✅ ESLint passes for all modified files
- ✅ All imports resolve correctly
- ✅ No circular dependencies
