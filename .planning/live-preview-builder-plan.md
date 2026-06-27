# Live Preview Document Builder Implementation Plan

## Overview

Redesign the Quote and Invoice builder pages to feature a split-screen layout with live PDF preview, inspired by Stripe's invoice builder but with distinct Zorah styling. This creates a more intuitive document creation experience where users see changes reflected immediately.

## Goals

1. **Live Preview**: Real-time PDF preview that updates as users fill in fields
2. **Template Integration**: Clear visual feedback when templates are applied, with easy template switching
3. **Consolidated Layout**: Move summary totals inside line items section, simplify sidebar
4. **Collapsible Preview**: Allow users to hide preview for more form space
5. **Production Quality**: Maintainable code, comprehensive tests, proper documentation

## Architecture

### New Shared Components

```
frontend/src/components/documents/
├── builder/
│   ├── DocumentBuilderLayout.tsx      # Main split-screen layout wrapper
│   ├── DocumentPreviewPanel.tsx       # Right panel with preview + tabs
│   ├── DocumentPreviewToggle.tsx      # Header toggle button for preview
│   ├── LineItemsWithSummary.tsx       # Line items table + totals combined
│   ├── TemplateSelector.tsx           # Template picker dropdown/modal
│   ├── TemplateAppliedBanner.tsx      # Shows which template is active
│   └── index.ts
├── preview/
│   ├── DocumentPDFPreview.tsx         # Unified PDF preview (quote/invoice)
│   ├── DocumentWebPreview.tsx         # Web page preview simulation
│   ├── PreviewTabs.tsx                # Tab switcher (PDF/Web)
│   └── index.ts
└── index.ts
```

### Component Hierarchy

```
QuoteBuilder / InvoiceBuilder
└── DocumentBuilderLayout
    ├── Header (title, template selector, actions)
    ├── FormPanel (scrollable left side)
    │   ├── ClientSection
    │   ├── LineItemsWithSummary
    │   │   ├── LineItemsTable/Editor
    │   │   └── TotalsSummary (inline)
    │   └── NotesTermsSection (collapsible)
    └── PreviewPanel (sticky right side, collapsible)
        ├── PreviewTabs
        ├── DocumentPDFPreview / DocumentWebPreview
        └── PreviewActions (expand, download)
```

## Detailed Component Specifications

### 1. DocumentBuilderLayout

**Purpose**: Main layout wrapper providing split-screen structure with responsive behavior.

**Props**:
```typescript
interface DocumentBuilderLayoutProps {
  // Header
  title: string
  description: string
  onBack: () => void
  actions: ReactNode  // Save, Send buttons

  // Template
  templateSelector?: ReactNode
  appliedTemplate?: { id: string; name: string } | null
  onClearTemplate?: () => void

  // Preview
  previewContent: ReactNode
  showPreview?: boolean
  onTogglePreview?: () => void

  // Form content
  children: ReactNode
}
```

**Layout**:
- Desktop (lg+): 55%/45% split, preview sticky
- Tablet: Full width with floating preview button
- Mobile: Full width, preview in modal

**State**: `showPreview` controlled by parent, persisted to localStorage

### 2. DocumentPreviewPanel

**Purpose**: Right-side panel containing preview tabs and content.

**Props**:
```typescript
interface DocumentPreviewPanelProps {
  // Preview type
  documentType: 'quote' | 'invoice'

  // Data for preview
  previewData: DocumentPreviewData

  // Template/branding
  template?: QuoteTemplate | null
  branding?: TemplateBranding

  // Tenant info
  tenant: PreviewTenantData

  // Actions
  onExpandPreview: () => void
  onDownloadPDF?: () => void
}
```

**Features**:
- Tabs: "PDF Preview" | "Web Page"
- Sticky positioning with max-height scroll
- Expand button opens full modal
- Download PDF button (when available)

### 3. LineItemsWithSummary

**Purpose**: Combined line items editor with inline totals display.

**Props**:
```typescript
interface LineItemsWithSummaryProps {
  // Line items
  lineItems: LineItemState[]
  onAddItem: () => void
  onUpdateItem: (id: string, updates: Partial<LineItemState>) => void
  onRemoveItem: (id: string) => void

  // Calculations
  subtotal: number
  taxAmount: number
  discountAmount: number
  total: number

  // Settings
  defaultTaxRate: number
  currency: string

  // Variant
  variant: 'quote' | 'invoice'

  // Automotive mode
  enableAutomotive?: boolean
}
```

**Layout**:
```
┌─────────────────────────────────────────┐
│ Line Items                    [+ Add]   │
├─────────────────────────────────────────┤
│ Description    Qty   Price   Tax   Total│
│ ─────────────────────────────────────── │
│ Item 1         1     R100    15%   R115 │
│ Item 2         2     R50     15%   R115 │
│ ─────────────────────────────────────── │
│                          Subtotal  R150 │
│                          VAT (15%)  R22 │
│                          ─────────────  │
│                          Total     R172 │
└─────────────────────────────────────────┘
```

### 4. TemplateSelector

**Purpose**: Dropdown/modal for selecting and applying templates.

**Props**:
```typescript
interface TemplateSelectorProps {
  // Data
  templates: QuoteTemplate[]
  selectedTemplateId: string | null
  isLoading: boolean

  // Handlers
  onSelectTemplate: (template: QuoteTemplate) => void
  onClearTemplate: () => void

  // Display
  variant?: 'dropdown' | 'button-modal'
}
```

**Features**:
- Dropdown for quick selection
- Shows template name, description, color swatch
- "Clear template" option when one is selected
- Loading state while fetching templates

### 5. TemplateAppliedBanner

**Purpose**: Visual indicator showing which template is applied.

**Props**:
```typescript
interface TemplateAppliedBannerProps {
  template: QuoteTemplate
  onChangeTemplate: () => void
  onClearTemplate: () => void
}
```

**Design**:
- Subtle banner below header or above form
- Shows template name and color
- "Change" and "Clear" buttons
- Dismissible but re-shows on template change

### 6. DocumentPDFPreview

**Purpose**: Unified preview component for both quotes and invoices.

**Props**:
```typescript
interface DocumentPDFPreviewProps {
  // Document type
  type: 'quote' | 'invoice'

  // Layout
  layout: PDFLayout

  // Branding
  branding: QuoteBranding

  // Document data
  documentNumber?: string
  clientName?: string
  clientEmail?: string
  issueDate?: string
  dueDate?: string  // invoice
  validUntil?: string  // quote

  // Line items
  lineItems: PreviewLineItem[]

  // Totals
  subtotal: number
  taxAmount: number
  discountAmount: number
  total: number

  // Content
  notes?: string
  terms?: string
  paymentInstructions?: string

  // Tenant
  tenant: PreviewTenantData

  // Size
  size?: 'small' | 'medium' | 'large'
}
```

**Implementation**: Extend existing `QuotePDFPreview` to handle both document types.

### 7. DocumentWebPreview

**Purpose**: Preview of hosted quote/invoice web page.

**Props**:
```typescript
interface DocumentWebPreviewProps {
  type: 'quote' | 'invoice'
  // ... similar to PDF preview
}
```

**Design**:
- Simulates the public-facing quote/invoice page
- Shows browser chrome mockup (optional)
- Different styling than PDF (more interactive look)

## Page Refactoring

### QuoteBuilder Refactoring

**Current Structure**:
```
PageContainer
├── Header (back, title, actions)
├── Template Selector Bar
└── Grid (3 cols)
    ├── Main (2 cols)
    │   ├── QuoteClientSection
    │   ├── AutomotiveQuoteLineItemsEditor
    │   └── QuoteNotesTerms
    └── Sidebar (1 col)
        ├── Quote Settings Card
        └── QuoteSummaryCard
```

**New Structure**:
```
DocumentBuilderLayout
├── templateSelector={<TemplateSelector />}
├── previewContent={<DocumentPreviewPanel type="quote" />}
└── children:
    ├── TemplateAppliedBanner (when template selected)
    ├── QuoteClientSection
    ├── QuoteSettingsInline (validity date, tax rate)
    └── LineItemsWithSummary
        ├── AutomotiveQuoteLineItemsEditor
        ├── QuoteNotesTerms (collapsible)
        └── TotalsSummary
```

### InvoiceBuilder Refactoring

**Current Structure**:
```
PageContainer
├── Header
└── Grid (3 cols)
    ├── Main (2 cols)
    │   ├── InvoiceClientSection
    │   ├── AutomotiveLineItemsEditor
    │   └── InvoiceNotesFields
    └── Sidebar (1 col)
        ├── Invoice Settings Card
        └── InvoiceSummaryCard
```

**New Structure**:
```
DocumentBuilderLayout
├── previewContent={<DocumentPreviewPanel type="invoice" />}
└── children:
    ├── InvoiceClientSection
    ├── InvoiceSettingsInline (due date)
    └── LineItemsWithSummary
        ├── AutomotiveLineItemsEditor
        ├── InvoiceNotesFields (collapsible)
        └── TotalsSummary
```

## State Management

### Preview State Hook

```typescript
// hooks/useDocumentPreview.ts
interface UseDocumentPreviewOptions {
  documentType: 'quote' | 'invoice'
  template?: QuoteTemplate | null
}

interface UseDocumentPreviewReturn {
  showPreview: boolean
  togglePreview: () => void
  activeTab: 'pdf' | 'web'
  setActiveTab: (tab: 'pdf' | 'web') => void
  isFullscreen: boolean
  openFullscreen: () => void
  closeFullscreen: () => void
}

export function useDocumentPreview(options: UseDocumentPreviewOptions): UseDocumentPreviewReturn
```

### Template Application Hook

Extend existing `useQuoteTemplate` hook:

```typescript
// Add to existing hook
interface UseQuoteTemplateReturn {
  // ... existing
  isTemplateApplied: boolean
  templateSource: Record<string, 'template' | 'manual'>  // Track which fields came from template
}
```

## Implementation Phases

### Phase 1: Shared Components (Foundation)
1. Create `frontend/src/components/documents/` directory structure
2. Implement `DocumentBuilderLayout` component
3. Implement `DocumentPreviewPanel` component
4. Implement `LineItemsWithSummary` component
5. Write unit tests for new components

### Phase 2: Preview Components
1. Create `DocumentPDFPreview` (extend QuotePDFPreview)
2. Create `DocumentWebPreview` component
3. Create `PreviewTabs` component
4. Implement `useDocumentPreview` hook
5. Write unit tests

### Phase 3: Template Components
1. Create `TemplateSelector` component
2. Create `TemplateAppliedBanner` component
3. Enhance `useQuoteTemplate` hook
4. Write unit tests

### Phase 4: QuoteBuilder Integration
1. Refactor `QuoteBuilder.tsx` to use new layout
2. Update quote-specific components as needed
3. Ensure all existing functionality preserved
4. Write integration tests

### Phase 5: InvoiceBuilder Integration
1. Refactor `InvoiceBuilder.tsx` to use new layout
2. Create invoice-specific preview styling
3. Ensure all existing functionality preserved
4. Write integration tests

### Phase 6: Polish & Documentation
1. Responsive design refinements
2. Animation/transitions for preview toggle
3. Accessibility audit (keyboard nav, ARIA)
4. Update Notion documentation
5. Update CLAUDE.md if needed

## File Changes Summary

### New Files
```
frontend/src/components/documents/
├── builder/
│   ├── DocumentBuilderLayout.tsx
│   ├── DocumentBuilderLayout.test.tsx
│   ├── DocumentPreviewPanel.tsx
│   ├── DocumentPreviewPanel.test.tsx
│   ├── DocumentPreviewToggle.tsx
│   ├── LineItemsWithSummary.tsx
│   ├── LineItemsWithSummary.test.tsx
│   ├── TemplateSelector.tsx
│   ├── TemplateSelector.test.tsx
│   ├── TemplateAppliedBanner.tsx
│   └── index.ts
├── preview/
│   ├── DocumentPDFPreview.tsx
│   ├── DocumentWebPreview.tsx
│   ├── PreviewTabs.tsx
│   └── index.ts
├── types.ts
└── index.ts

frontend/src/hooks/
└── useDocumentPreview.ts

frontend/tests/components/documents/
├── DocumentBuilderLayout.test.tsx
├── DocumentPreviewPanel.test.tsx
├── LineItemsWithSummary.test.tsx
└── TemplateSelector.test.tsx
```

### Modified Files
```
frontend/src/pages/quotes/QuoteBuilder.tsx  # Major refactor
frontend/src/pages/invoices/InvoiceBuilder.tsx  # Major refactor
frontend/src/components/quotes/index.ts  # May add exports
frontend/src/components/invoices/index.ts  # May add exports
```

### Test Files
```
frontend/tests/pages/quotes/QuoteBuilder.test.tsx  # New/update
frontend/tests/pages/invoices/InvoiceBuilder.test.tsx  # New/update
```

## Design Specifications

### Colors & Styling
- Use existing Tailwind theme tokens
- Preview panel: `bg-muted/30` background
- Active template indicator: Primary color accent
- Collapsible sections: Chevron icons, smooth transitions

### Responsive Breakpoints
- `lg` (1024px+): Full split-screen layout
- `md` (768px-1023px): Stacked with floating preview button
- `sm` (<768px): Full-width form, preview in sheet/modal

### Animations
- Preview panel slide: 300ms ease-out
- Tab transitions: 150ms fade
- Collapse/expand: 200ms with height animation

## Accessibility

- Preview toggle: `aria-expanded`, `aria-controls`
- Tab navigation: Proper `role="tablist"`, `role="tab"`, `role="tabpanel"`
- Form sections: Proper heading hierarchy
- Keyboard: Tab through all interactive elements
- Screen readers: Announce preview state changes

## Testing Strategy

### Unit Tests
- Each new component has dedicated test file
- Test props, rendering, user interactions
- Mock API hooks consistently

### Integration Tests
- QuoteBuilder full flow: create, edit, template apply
- InvoiceBuilder full flow: create, edit
- Preview toggle persistence

### Test Coverage Targets
- New components: 80%+ coverage
- Critical paths: 90%+ coverage

## Documentation Updates

### Notion Updates
- Update Billing/Quotes documentation
- Add screenshots of new UI
- Document template workflow

### CLAUDE.md Updates
- Add DocumentBuilder components to file structure
- Document new component patterns
- Update route descriptions if needed

## Risk Mitigation

### Backwards Compatibility
- Existing URLs continue to work
- No data model changes required
- Feature flag option if needed (can skip)

### Performance
- Lazy load preview components
- Debounce preview updates (300ms)
- Memoize expensive calculations

### Rollback Plan
- Keep old QuoteBuilder/InvoiceBuilder until stable
- Feature flag to switch between old/new
- Git tags for easy revert

## Success Criteria

1. ✅ Live preview updates within 300ms of input change
2. ✅ Template selection clearly reflected in preview
3. ✅ Preview can be hidden/shown with state persistence
4. ✅ Mobile experience is usable (preview in modal)
5. ✅ All existing QuoteBuilder/InvoiceBuilder functionality preserved
6. ✅ Unit test coverage > 80% for new components
7. ✅ No accessibility regressions
8. ✅ Documentation updated in Notion

## Estimated Effort

| Phase | Components | Estimated Time |
|-------|-----------|----------------|
| Phase 1 | Foundation | 4-6 hours |
| Phase 2 | Preview | 3-4 hours |
| Phase 3 | Templates | 2-3 hours |
| Phase 4 | Quote Integration | 3-4 hours |
| Phase 5 | Invoice Integration | 2-3 hours |
| Phase 6 | Polish & Docs | 2-3 hours |
| **Total** | | **16-23 hours** |

---

## Approval Checklist

- [ ] Architecture approved
- [ ] Component API approved
- [ ] Design specifications approved
- [ ] Testing strategy approved
- [ ] Ready to proceed with Phase 1
