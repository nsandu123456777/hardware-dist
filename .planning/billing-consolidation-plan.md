# Billing Page Consolidation - Implementation Plan

## Overview

Consolidate Quotes, Invoices, and Templates into a single "Billing" page with tabs, following the Trade-Ins pattern for tab navigation.

## Architecture Decision

**Approach:** Nested routes under `/billing` with legacy route redirects

```
/billing                    → Billing.tsx (tabs: Overview, Quotes, Invoices, Templates)
/billing?tab=quotes         → Quotes tab active
/billing?tab=invoices       → Invoices tab active
/billing?tab=templates      → Templates tab active

/billing/quotes/new         → QuoteBuilder
/billing/quotes/:id         → QuoteDetail
/billing/quotes/:id/edit    → QuoteBuilder (edit mode)

/billing/invoices/new       → InvoiceBuilder
/billing/invoices/:id       → InvoiceDetail
/billing/invoices/:id/edit  → InvoiceBuilder (edit mode)

/billing/templates/new      → QuoteTemplateBuilder
/billing/templates/:id      → QuoteTemplateBuilder (edit mode)

# Legacy redirects (backward compatibility)
/quotes                     → /billing?tab=quotes
/quotes/*                   → /billing/quotes/*
/invoices                   → /billing?tab=invoices
/invoices/*                 → /billing/invoices/*
```

---

## Implementation Steps

### Step 1: Create Billing Page Container

**File:** `frontend/src/pages/billing/Billing.tsx`

```typescript
import { useState } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { Plus, FileText, Receipt, LayoutTemplate, CreditCard } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Button } from '@/components/ui/button'
import { UnderlineTabs } from '@/components/ui/tabs'

// Tab content components (extracted from existing pages)
import { QuotesContent } from './QuotesContent'
import { InvoicesContent } from './InvoicesContent'
import { TemplatesContent } from './TemplatesContent'
import { BillingOverview } from './BillingOverview'

type BillingTab = 'overview' | 'quotes' | 'invoices' | 'templates'

const BILLING_TABS: { value: BillingTab; label: string }[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'quotes', label: 'Quotes' },
  { value: 'invoices', label: 'Invoices' },
  { value: 'templates', label: 'Templates' },
]

export default function Billing() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  // Read tab from URL, default to 'overview'
  const urlTab = searchParams.get('tab') as BillingTab | null
  const [activeTab, setActiveTab] = useState<BillingTab>(
    urlTab && BILLING_TABS.some(t => t.value === urlTab) ? urlTab : 'overview'
  )

  const handleTabChange = (value: string) => {
    const newTab = value as BillingTab
    setActiveTab(newTab)
    setSearchParams((prev) => {
      const newParams = new URLSearchParams(prev)
      if (newTab === 'overview') {
        newParams.delete('tab')
      } else {
        newParams.set('tab', newTab)
      }
      return newParams
    })
  }

  // Dynamic action button based on active tab
  const getActions = () => {
    switch (activeTab) {
      case 'quotes':
        return (
          <Button onClick={() => navigate('/billing/quotes/new')}>
            <Plus className="mr-2 h-4 w-4" />
            Create Quote
          </Button>
        )
      case 'invoices':
        return (
          <Button onClick={() => navigate('/billing/invoices/new')}>
            <Plus className="mr-2 h-4 w-4" />
            Create Invoice
          </Button>
        )
      case 'templates':
        return (
          <Button onClick={() => navigate('/billing/templates/new')}>
            <Plus className="mr-2 h-4 w-4" />
            Create Template
          </Button>
        )
      default:
        return null
    }
  }

  return (
    <PageContainer>
      <PageTitle
        title="Billing"
        description="Manage quotes, invoices, and templates"
        actions={getActions()}
      />

      {/* Tabs */}
      <div className="mt-4">
        <UnderlineTabs
          tabs={BILLING_TABS}
          value={activeTab}
          onValueChange={handleTabChange}
        />
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {activeTab === 'overview' && <BillingOverview />}
        {activeTab === 'quotes' && <QuotesContent />}
        {activeTab === 'invoices' && <InvoicesContent />}
        {activeTab === 'templates' && <TemplatesContent />}
      </div>
    </PageContainer>
  )
}
```

---

### Step 2: Extract Content Components

Extract the content from existing pages into reusable components:

**File:** `frontend/src/pages/billing/QuotesContent.tsx`
- Extract everything from `Quotes.tsx` except `PageContainer` and `PageTitle`
- Keep stats, filters, and table
- Update navigation links: `/quotes/new` → `/billing/quotes/new`

**File:** `frontend/src/pages/billing/InvoicesContent.tsx`
- Extract everything from `Invoices.tsx` except `PageContainer` and `PageTitle`
- Keep stats, filters, and table
- Update navigation links: `/invoices/new` → `/billing/invoices/new`

**File:** `frontend/src/pages/billing/TemplatesContent.tsx`
- Extract everything from `QuoteTemplates.tsx` except `PageContainer` and `PageTitle`
- Update navigation links: `/quotes/templates/new` → `/billing/templates/new`

**File:** `frontend/src/pages/billing/BillingOverview.tsx`
- Placeholder component for now
- Future: Combined stats dashboard

---

### Step 3: Update App.tsx Routes

```typescript
// Lazy imports
const Billing = lazy(() => import('@/pages/billing/Billing'))
// Keep existing builders/detail pages
const QuoteBuilder = lazy(() => import('@/pages/quotes/QuoteBuilder'))
const QuoteDetail = lazy(() => import('@/pages/quotes/QuoteDetail'))
const QuoteTemplateBuilder = lazy(() => import('@/pages/quotes/QuoteTemplateBuilder'))
const InvoiceBuilder = lazy(() => import('@/pages/invoices/InvoiceBuilder'))
const InvoiceDetail = lazy(() => import('@/pages/invoices/InvoiceDetail'))

// Routes (inside protected Layout)
{/* Billing - consolidated quotes/invoices/templates */}
<Route path="billing" element={<Billing />} />
<Route path="billing/quotes/new" element={<QuoteBuilder />} />
<Route path="billing/quotes/:id" element={<QuoteDetail />} />
<Route path="billing/quotes/:id/edit" element={<QuoteBuilder />} />
<Route path="billing/invoices/new" element={<InvoiceBuilder />} />
<Route path="billing/invoices/:id" element={<InvoiceDetail />} />
<Route path="billing/invoices/:id/edit" element={<InvoiceBuilder />} />
<Route path="billing/templates/new" element={<QuoteTemplateBuilder />} />
<Route path="billing/templates/:id" element={<QuoteTemplateBuilder />} />

{/* Legacy redirects */}
<Route path="quotes" element={<Navigate to="/billing?tab=quotes" replace />} />
<Route path="quotes/templates" element={<Navigate to="/billing?tab=templates" replace />} />
<Route path="quotes/templates/new" element={<Navigate to="/billing/templates/new" replace />} />
<Route path="quotes/templates/:id" element={<Navigate to="/billing/templates/:id" replace />} />
<Route path="quotes/new" element={<Navigate to="/billing/quotes/new" replace />} />
<Route path="quotes/:id" element={<Navigate to="/billing/quotes/:id" replace />} />
<Route path="quotes/:id/edit" element={<Navigate to="/billing/quotes/:id/edit" replace />} />
<Route path="invoices" element={<Navigate to="/billing?tab=invoices" replace />} />
<Route path="invoices/new" element={<Navigate to="/billing/invoices/new" replace />} />
<Route path="invoices/:id" element={<Navigate to="/billing/invoices/:id" replace />} />
<Route path="invoices/:id/edit" element={<Navigate to="/billing/invoices/:id/edit" replace />} />
```

**Note:** For dynamic redirects like `/quotes/:id`, we need redirect components:

```typescript
// frontend/src/pages/billing/redirects.tsx
import { Navigate, useParams } from 'react-router-dom'

export function QuoteRedirect() {
  const { id } = useParams()
  return <Navigate to={`/billing/quotes/${id}`} replace />
}

export function QuoteEditRedirect() {
  const { id } = useParams()
  return <Navigate to={`/billing/quotes/${id}/edit`} replace />
}

// ... similar for invoices and templates
```

---

### Step 4: Update Navigation Constants

**File:** `frontend/src/lib/constants.ts`

```typescript
export const NAVIGATION_ITEMS = [
  { name: 'Dashboard', href: '/' },
  { name: 'Inbox', href: '/inbox' },
  { name: 'Team', href: '/team' },
  { name: 'Contacts', href: '/contacts' },
  { name: 'Deals', href: '/deals' },
  { name: 'Billing', href: '/billing' },  // NEW - replaces Quotes + Invoices
  // REMOVE: { name: 'Quotes', href: '/quotes' },
  // REMOVE: { name: 'Invoices', href: '/invoices' },
  { name: 'Activities', href: '/activities' },
  // ... rest unchanged
] as const

export const NAV_GROUPS: readonly NavGroup[] = [
  // ...
  {
    id: 'sales',
    label: 'Sales',
    items: ['/billing', '/counter-sales', '/test-drives'],  // Updated
  },
  // ...
] as const
```

---

### Step 5: Update Sidebar Icons

**File:** `frontend/src/components/layout/Sidebar.tsx`

```typescript
import { /* existing imports */, CreditCard } from 'lucide-react'

const navigationIcons: Record<string, NavIconConfig> = {
  // ...existing icons
  '/billing': { icon: CreditCard, animation: 'bounce' },  // NEW
  // REMOVE: '/quotes': { icon: FileText, animation: 'flip' },
  // REMOVE: '/invoices': { icon: Receipt, animation: 'slide-up' },
  // ...rest unchanged
}
```

---

### Step 6: Update Internal Navigation Links

Search and update all internal links in these files:

| File | Change |
|------|--------|
| `QuoteBuilder.tsx` | Back links, success redirects → `/billing/quotes/*` |
| `QuoteDetail.tsx` | Edit link, back link → `/billing/quotes/*` |
| `QuoteTemplates.tsx` | Links → `/billing/templates/*` |
| `QuoteTemplateBuilder.tsx` | Back links → `/billing?tab=templates` |
| `InvoiceBuilder.tsx` | Back links, success redirects → `/billing/invoices/*` |
| `InvoiceDetail.tsx` | Edit link, back link → `/billing/invoices/*` |
| `DealDetail.tsx` | Quote/Invoice creation links |
| Any component with `navigate('/quotes')` or `navigate('/invoices')` |

---

### Step 7: Update Public Routes (if applicable)

Check if any public pages link to quote/invoice paths:
- `/q/:token` (PublicQuotePage) - internal links should work via redirects
- `/i/:token` (PublicInvoicePage) - internal links should work via redirects

---

## File Structure

```
frontend/src/pages/
├── billing/
│   ├── Billing.tsx              # Main page with tabs
│   ├── BillingOverview.tsx      # Overview tab (placeholder)
│   ├── QuotesContent.tsx        # Quotes tab content
│   ├── InvoicesContent.tsx      # Invoices tab content
│   ├── TemplatesContent.tsx     # Templates tab content
│   └── redirects.tsx            # Legacy route redirects
├── quotes/
│   ├── QuoteBuilder.tsx         # Keep (update links)
│   ├── QuoteDetail.tsx          # Keep (update links)
│   ├── QuoteTemplateBuilder.tsx # Keep (update links)
│   ├── Quotes.tsx               # DEPRECATED - redirect only
│   └── QuoteTemplates.tsx       # DEPRECATED - redirect only
└── invoices/
    ├── InvoiceBuilder.tsx       # Keep (update links)
    ├── InvoiceDetail.tsx        # Keep (update links)
    └── Invoices.tsx             # DEPRECATED - redirect only
```

---

## Migration Checklist

- [ ] Create `pages/billing/` directory
- [ ] Create `Billing.tsx` main container
- [ ] Create `BillingOverview.tsx` placeholder
- [ ] Extract `QuotesContent.tsx` from `Quotes.tsx`
- [ ] Extract `InvoicesContent.tsx` from `Invoices.tsx`
- [ ] Extract `TemplatesContent.tsx` from `QuoteTemplates.tsx`
- [ ] Create `redirects.tsx` for parameterized redirects
- [ ] Update `App.tsx` with new routes and redirects
- [ ] Update `constants.ts` navigation items
- [ ] Update `Sidebar.tsx` icon mapping
- [ ] Update `QuoteBuilder.tsx` internal links
- [ ] Update `QuoteDetail.tsx` internal links
- [ ] Update `QuoteTemplateBuilder.tsx` internal links
- [ ] Update `InvoiceBuilder.tsx` internal links
- [ ] Update `InvoiceDetail.tsx` internal links
- [ ] Search codebase for remaining `/quotes` or `/invoices` links
- [ ] Test all navigation flows
- [ ] Test legacy redirects work correctly
- [ ] Verify deep links with query params work

---

## Testing Scenarios

1. **Direct navigation:** `/billing` → shows Overview tab
2. **Tab navigation:** Click Quotes tab → URL becomes `/billing?tab=quotes`
3. **Create quote:** Click "Create Quote" → `/billing/quotes/new`
4. **View quote:** Click quote row → `/billing/quotes/:id`
5. **Legacy redirect:** Navigate to `/quotes` → redirects to `/billing?tab=quotes`
6. **Legacy deep link:** `/quotes/123` → redirects to `/billing/quotes/123`
7. **Browser back:** After viewing quote detail, back button returns to billing page with correct tab

---

## Notes

- Keep existing `QuoteBuilder`, `QuoteDetail`, `InvoiceBuilder`, `InvoiceDetail`, `QuoteTemplateBuilder` files unchanged (just update internal links)
- The content extraction is a refactor, not rewrite - preserve all existing functionality
- Redirects ensure bookmarks and external links continue working
- Tab state synced to URL for shareability
