# Main CRM Platform Architecture

**Document Purpose:** Preserve core CRM features that must remain unaffected when isolating automotive features.

**Created:** 2026-01-23
**Status:** Reference Architecture

---

## 1. Core CRM Features (Must Preserve)

### 1.1 Scheduler/Booking System

**Location:** `/src/pages/Scheduler.tsx`

**How it works:**
- Multi-tab interface: Calendar, Meeting Types, Bookings, Availability, Defaults, Booking Page
- Uses public booking URLs: `/book/:tenantSlug` and `/book/:tenantSlug/:meetingSlug`
- Meeting types define appointment types with duration, location, and scheduling rules
- Weekly availability editor with timezone support
- Conflict detection when changing availability (can cancel bookings or request reschedule)
- Integration with Google Calendar and Zoom

**Database tables:**
- `MeetingType` - appointment type definitions
- `Booking` - scheduled appointments
- `UserAvailability` - weekly schedule with timezone
- Links to `CalendarConnection` and `ZoomConnection`

**Key API hooks:**
- `useMeetingTypes()` - CRUD meeting type definitions
- `useAvailability()` - get/set weekly schedule
- `useBookings()` - list all bookings
- `useCalendarBookings()` - bookings in date range for calendar view
- `useBookingUrl()` - generates tenant-specific booking URLs

**Must preserve:**
- Public booking page URLs and flow
- Availability conflict detection logic
- Calendar integration hooks
- Scheduler settings (branding, defaults)

---

### 1.2 Quotes System

**Location:** `/src/pages/Quotes.tsx`, `/src/pages/QuoteBuilder.tsx`, `/src/pages/QuoteDetail.tsx`

**Workflow:**
1. Create quote from scratch or from deal
2. Add line items (products/services with quantities and pricing)
3. Apply discounts/promotions
4. Save as draft or send to client
5. Client views quote via public URL `/q/:token`
6. Client accepts/rejects quote
7. Quote can be converted to invoice

**Database tables:**
- `Quote` - quote header with totals, status, validity period
- `QuoteLineItem` - individual line items
- `QuoteTemplate` - reusable templates with pre-filled items
- Links to `Contact`, `Company`, `Deal`, `Product`, `Promotion`

**Status flow:**
- `draft` → `sent` → `viewed` → `accepted` / `rejected` / `expired`

**Key API hooks:**
- `useQuotes()` - list quotes with filtering
- `useSendQuote()` - send to client via email
- `useQuoteTemplates()` - manage reusable templates
- `useDeleteQuote()` - soft delete

**Must preserve:**
- Quote builder line item editor
- Template system
- Public quote view URL
- Status workflow
- Link to deals and products

---

### 1.3 Invoices System

**Location:** `/src/pages/Invoices.tsx`, `/src/pages/InvoiceBuilder.tsx`, `/src/pages/InvoiceDetail.tsx`

**Workflow:**
1. Create invoice from scratch or from accepted quote
2. Define billing details, line items, payment terms
3. Draft → Finalize (locks invoice number)
4. Send to client via email
5. Client views invoice via `/i/:token`
6. Record payments (full or partial)
7. Track overdue invoices
8. Download PDF

**Database tables:**
- `Invoice` - invoice header with totals, due date, payment tracking
- `InvoiceLineItem` - line items
- `PaymentTransaction` - payment records
- Links to `Contact`, `Company`, `Quote`, `Deal`

**Status flow:**
- `draft` → `pending` → `sent` → `viewed` → `paid` / `partially_paid` / `overdue` / `cancelled` / `written_off`

**Payment tracking:**
- `total` - invoice total
- `amountPaid` - sum of payments
- `amountDue` - remaining balance
- Auto-updates status based on payments

**Key API hooks:**
- `useInvoices()` - list with filtering
- `useFinalizeInvoice()` - lock and assign number
- `useSendInvoice()` - email to client
- `useDownloadInvoicePDF()` - generate PDF
- `useCancelInvoice()` - cancel invoice

**Integration:**
- Payfast payment gateway for online payments
- Public invoice page allows payment

**Must preserve:**
- Invoice numbering system
- Payment tracking logic
- Quote-to-invoice conversion
- Public invoice page with payment
- PDF generation

---

### 1.4 Dashboard

**Location:** `/src/pages/DashboardV2.tsx` (current), `/src/pages/Dashboard.tsx` (legacy)

**Current implementation (V2):**
- Action queue with urgency tiers (overdue, today, this week)
- Pipeline pulse (collapsible summary of deal stages)
- Task completion
- Greeting based on time of day

**API endpoint:**
- `GET /api/dashboard/v2` - returns structured action items and pipeline summary

**Key components:**
- `DashboardSummary` - greeting
- `ActionQueue` - urgent items grouped by tier
- `PipelinePulse` - collapsible pipeline metrics

**Must preserve:**
- Dashboard V2 as default landing page
- Action queue logic
- Pipeline pulse integration
- Task completion flow

---

### 1.5 Reports

**Location:** `/src/pages/Reports.tsx`

**Current implementation:**
- Static placeholder with mock data
- Key metrics cards (revenue, deals won, conversion rate, avg deal size)
- Revenue chart placeholder
- Pipeline by stage visualization
- Team performance table
- Activity summary cards

**Status:** Basic visualization, not connected to real data yet

**Must preserve:**
- Page structure and layout
- Placeholder for future analytics
- Mock data patterns (can be reference for automotive reports)

---

### 1.6 Data Builder (Custom Tables)

**Location:** `/src/pages/Data.tsx`, `/src/pages/DataTable.tsx`

**What it does:**
- Create custom tables with flexible field types
- Define fields: text, number, currency, date, select, multi-select, checkbox, formula, etc.
- Create custom views: table, kanban, calendar, gallery
- CRUD records with dynamic schema
- Import/export CSV/JSON
- Search across custom fields
- Soft delete with trash/restore

**Database tables:**
- `CustomTable` - table definitions
- `CustomField` - field schemas with config
- `CustomRecord` - records with JSONB data column
- `CustomView` - saved view configurations

**Key API hooks:**
- `useCustomTables()` - list all tables
- `useCustomTable()` - get table with fields
- `useCustomRecords()` - paginated records
- `useCreateField()` - add new field to table
- `useReorderFields()` - change field order
- `useExportRecords()` - CSV/JSON export

**Field types:**
- `text`, `long_text` - string inputs
- `number`, `currency`, `percent` - numeric
- `date`, `datetime` - temporal
- `checkbox` - boolean
- `select`, `multi_select` - options
- `url`, `email`, `phone` - validated inputs
- `user`, `contact`, `company`, `deal` - relations
- `file` - attachments
- `formula` - computed fields

**Must preserve:**
- Dynamic schema system
- All field types
- View types (table, kanban, calendar, gallery)
- Import/export functionality
- Soft delete and restore
- Formula evaluation

---

## 2. Isolation Patterns (Already in Place)

### 2.1 Feature Flag System

**Implementation:** `featureFlags` JSON column in `Tenant` table

**Example automotive flag:**
```typescript
{
  "automotive": {
    "enabled": true
  }
}
```

**Accessing flags:**
```typescript
const currentTenant = useAuthStore((state) => state.currentTenant)
const featureFlags = currentTenant?.featureFlags as { automotive?: { enabled?: boolean } }
const automotiveEnabled = featureFlags?.automotive?.enabled === true
```

**Hook:**
```typescript
// src/hooks/useAutomotiveEnabled.ts
export function useAutomotiveEnabled() {
  const currentTenant = useAuthStore((state) => state.currentTenant)
  return currentTenant?.featureFlags?.automotive?.enabled === true
}
```

---

### 2.2 Route Guards

**Implementation:** `<AutomotiveRouteGuard>` wrapper component

**Location:** `/src/components/guards/AutomotiveRouteGuard.tsx`

**How it works:**
```typescript
export function AutomotiveRouteGuard({ children }: { children: React.ReactNode }) {
  const currentTenant = useAuthStore((state) => state.currentTenant)
  const featureFlags = currentTenant?.featureFlags as AutomotiveFeatureFlags | null
  const automotiveEnabled = featureFlags?.automotive?.enabled === true

  if (!automotiveEnabled) {
    return <Navigate to="/404" replace />
  }

  return <>{children}</>
}
```

**Usage in routes:**
```typescript
<Route path="branches" element={
  <AutomotiveRouteGuard>
    <Branches />
  </AutomotiveRouteGuard>
} />
```

**All automotive routes wrapped:**
- `/branches` - branch list
- `/branches/:id` - branch detail
- `/vehicles` - vehicle inventory
- `/vehicles/:id` - vehicle detail
- `/vehicles/:id/edit` - vehicle edit
- `/trade-ins` - trade-in list
- `/trade-ins/new` - trade-in create
- `/trade-ins/:id` - trade-in detail

---

### 2.3 Conditional Sidebar Navigation

**Implementation:** Filter navigation based on feature flags

**Location:** `/src/components/layout/Sidebar.tsx` (lines 486-536)

**Constants:**
```typescript
// src/lib/constants.ts
export const AUTOMOTIVE_ONLY_PATHS = ['/branches', '/vehicles', '/trade-ins'] as const
export const CRM_ONLY_PATHS = ['/companies', '/products'] as const
```

**Filter logic:**
```typescript
const filteredNavigationItems = useMemo(() => {
  if (automotiveEnabled) {
    // Automotive tenant: hide CRM-only paths
    return NAVIGATION_ITEMS.filter(
      item => !(CRM_ONLY_PATHS as readonly string[]).includes(item.href)
    )
  } else {
    // Core CRM tenant: hide automotive-only paths
    return NAVIGATION_ITEMS.filter(
      item => !(AUTOMOTIVE_ONLY_PATHS as readonly string[]).includes(item.href)
    )
  }
}, [automotiveEnabled])
```

**Groups filtered:**
```typescript
const filteredNavGroups = useMemo(() => {
  if (automotiveEnabled) {
    return NAV_GROUPS.map(group => ({
      ...group,
      items: group.items.filter(
        href => !(CRM_ONLY_PATHS as readonly string[]).includes(href)
      )
    }))
  } else {
    return NAV_GROUPS.map(group => ({
      ...group,
      items: group.items.filter(
        href => !(AUTOMOTIVE_ONLY_PATHS as readonly string[]).includes(href)
      )
    }))
  }
}, [automotiveEnabled])
```

**Result:**
- Automotive tenants see: Branches, Vehicles, Trade-Ins
- Automotive tenants DON'T see: Companies, Products
- CRM tenants see: Companies, Products
- CRM tenants DON'T see: Branches, Vehicles, Trade-Ins

---

## 3. Reusable Components (Leverage These)

### 3.1 UI Components

**Location:** `/src/components/ui/`

**Key components to use:**

**Layout:**
- `page-title.tsx` - consistent page headers with actions
- `page-loader.tsx` - loading spinners
- `page-container.tsx` - page wrapper with consistent padding

**Data display:**
- `table.tsx` - data tables
- `badge.tsx` - status badges
- `card.tsx` - content cards
- `dashboard-card.tsx` - metric cards
- `empty-state.tsx` - no data states
- `pagination.tsx` - pagination controls
- `data-list.tsx` - list with details

**Forms:**
- `input.tsx` - text inputs
- `select.tsx` - dropdowns
- `checkbox.tsx` - checkboxes
- `switch.tsx` - toggles
- `textarea.tsx` - multi-line text
- `form.tsx` - form utilities
- `search-input.tsx` - search with icon

**Overlays:**
- `dialog.tsx` - modals
- `sheet.tsx` - side panels
- `popover.tsx` - popovers
- `dropdown-menu.tsx` - context menus
- `alert-dialog.tsx` - confirmation dialogs

**Feedback:**
- `alert.tsx` - inline alerts
- `toast` - notifications (via sonner)
- `skeleton.tsx` - loading skeletons
- `progress.tsx` - progress bars

**Navigation:**
- `tabs.tsx` - tab navigation
- `button.tsx` - buttons with variants

**Media:**
- `avatar.tsx` - user avatars
- `lightbox.tsx` - image viewer

**Utilities:**
- `tooltip.tsx` - tooltips
- `separator.tsx` - dividers
- `scroll-area.tsx` - custom scrollbars
- `collapsible.tsx` - collapsible sections
- `command.tsx` - command palette

---

### 3.2 Shared Hooks

**Location:** `/src/hooks/api/`

**Pattern:** All API hooks use React Query for caching and state management

**Common patterns:**

**List hooks:**
```typescript
useContacts({ search?, filters?, page?, limit? })
useDeals({ status?, pipelineId?, ownerId? })
useQuotes({ search?, status?, limit? })
```

**Detail hooks:**
```typescript
useContact(id) // Single contact
useDeal(id)    // Single deal
```

**Mutation hooks:**
```typescript
const createMutation = useCreateContact()
const updateMutation = useUpdateContact()
const deleteMutation = useDeleteContact()

// Usage:
await createMutation.mutateAsync(data)
```

**Available hooks to leverage:**
- `useContacts`, `useContact`, `useCreateContact`, `useUpdateContact`, `useDeleteContact`
- `useCompanies`, `useCompany`, `useCreateCompany`, `useUpdateCompany`, `useDeleteCompany`
- `useDeals`, `useDeal`, `useCreateDeal`, `useUpdateDeal`, `useDeleteDeal`
- `useProducts`, `useProduct`, `useCreateProduct`, `useUpdateProduct`, `useDeleteProduct`
- `useQuotes`, `useQuote`, `useCreateQuote`, `useUpdateQuote`, `useDeleteQuote`
- `useInvoices`, `useInvoice`, `useCreateInvoice`, `useUpdateInvoice`, `useDeleteInvoice`
- `useActivities`, `useCreateActivity`, `useUpdateActivity`, `useDeleteActivity`
- `usePipelines`, `usePipeline`, `useCreatePipeline`, `useUpdatePipeline`, `useDeletePipeline`
- `useCustomFields` - for CRM custom fields
- `useDataBuilder` hooks - for custom tables
- `useScheduler` hooks - for booking system

---

### 3.3 Shared Services/Patterns

**Query client:**
```typescript
import { queryClient } from '@/lib/queryClient'

// Invalidate cache
queryClient.invalidateQueries({ queryKey: ['contacts'] })

// Optimistic updates
queryClient.setQueryData(['contact', id], newData)
```

**API client:**
```typescript
import api from '@/lib/api'

// Automatically includes auth token
const response = await api.get('/endpoint')
const response = await api.post('/endpoint', data)
```

**Auth store:**
```typescript
import { useAuthStore } from '@/store/auth'

const { currentTenant, user, tenants } = useAuthStore()
```

**Formatting utilities:**
```typescript
import { formatCurrency, formatDate, formatDateTime } from '@/utils/format'

formatCurrency(123456.78) // "$123,456.78"
formatDate('2026-01-23')  // "Jan 23, 2026"
```

**Class name utilities:**
```typescript
import { cn } from '@/utils/cn'

className={cn(
  'base-classes',
  condition && 'conditional-classes',
  { 'dynamic': isDynamic }
)}
```

---

## 4. Pages to Hide for Automotive Tenants

**Current implementation:** Paths filtered in sidebar, but routes still accessible

**CRM-only pages (hidden for automotive):**
- `/companies` - Companies list
- `/companies/:id` - Company detail
- `/products` - Products catalog
- `/products/new` - Product builder
- `/products/:id` - Product detail
- `/products/:id/edit` - Product edit

**Why hidden:**
- Automotive uses **Branches** instead of **Companies**
- Automotive uses **Vehicles** instead of **Products**
- Different workflows and data models

**Implementation:**
- ✅ Already hidden in sidebar via `CRM_ONLY_PATHS`
- ⚠️ Routes NOT guarded (direct URL access still works)

**Recommendation:** Add route guards to redirect automotive tenants away from these pages:

```typescript
// Example guard for companies
<Route path="companies" element={
  <CRMOnlyRouteGuard>
    <Companies />
  </CRMOnlyRouteGuard>
} />
```

---

## 5. Database Schema Overview

### 5.1 Core CRM Tables

**Contacts:**
- `Contact` - contact records
- `ContactCustomFieldValue` - custom field data
- `ContactGroup` - contact groups/segments
- `ContactGroupMembership` - group assignments

**Companies:**
- `Company` - company records
- `CompanyCustomFieldValue` - custom field data

**Deals:**
- `Deal` - deal records
- `DealCustomFieldValue` - custom field data
- `DealAssignee` - team assignments
- `Pipeline` - deal stages
- `PipelineStage` - stage definitions

**Products & Sales:**
- `Product` - product catalog (simple + dynamic products)
- `Quote` - quote headers
- `QuoteLineItem` - quote line items
- `QuoteTemplate` - reusable templates
- `Invoice` - invoice headers
- `InvoiceLineItem` - invoice line items
- `PaymentTransaction` - payment records
- `Promotion` - promo codes/discounts

**Activities:**
- `Activity` - tasks, calls, meetings, notes
- Types: `task`, `call`, `meeting`, `note`, `email`

**Scheduling:**
- `MeetingType` - appointment types
- `Booking` - scheduled appointments
- `UserAvailability` - weekly schedules

**Custom Data:**
- `CustomTable` - table definitions
- `CustomField` - field schemas
- `CustomRecord` - custom data records

**Custom Fields (CRM entities):**
- `CrmCustomFieldDefinition` - field definitions for Contact/Company/Deal
- `ContactCustomFieldValue` - contact field values
- `CompanyCustomFieldValue` - company field values
- `DealCustomFieldValue` - deal field values

**Integrations:**
- `EmailConnection` - email accounts
- `CalendarConnection` - calendar sync
- `ZoomConnection` - video meetings
- `ChatwootConnection` - live chat

**Automations:**
- `Sequence` - email sequences
- `SequenceEmail` - sequence steps
- `GroupAutomation` - contact group automations

**Team:**
- `TeamChannel` - team chat channels
- `TeamChannelMessage` - messages
- `TeamChannelMember` - memberships

**Messaging:**
- `Conversation` - unified inbox conversations
- `Message` - messages (email, SMS, chat)
- `InboxFolder` - custom folders
- `InboxTag` - message tags

---

### 5.2 Automotive Tables (Already Separate)

**Branches:**
- `Branch` - dealership locations
- `BranchStaff` - staff assignments to branches

**Vehicles:**
- `Vehicle` - vehicle inventory
- `VehicleMediaItem` - vehicle photos/videos

**Trade-Ins:**
- `TradeIn` - trade-in records
- `TradeInMediaItem` - trade-in photos/videos
- `TradeInApproval` - approval workflow

**Finance:**
- `FinanceApplication` - finance applications

**Key differences:**
- Automotive tables are tenant-scoped but separate from CRM entities
- No mixing: Vehicles are NOT products, Branches are NOT companies
- Different workflows, fields, and relationships

---

## 6. Integration Points (Shared)

### 6.1 Contacts

**Automotive uses Contacts:**
- Trade-in applicants are contacts
- Vehicle buyers are contacts
- Finance applicants link to contacts

**How automotive interacts:**
- `TradeIn.contactId` → `Contact.id`
- `FinanceApplication.contactId` → `Contact.id`
- `Deal.contactId` → `Contact.id` (when deal involves automotive)

**Pattern:**
- Automotive creates contacts via standard contact API
- No special automotive contact fields (use custom fields if needed)

---

### 6.2 Deals

**Automotive uses Deals:**
- Vehicle sales are deals
- Trade-ins can be linked to deals
- Finance applications can be linked to deals

**How automotive interacts:**
- `TradeIn.dealId` → `Deal.id`
- `FinanceApplication.dealId` → `Deal.id`
- `Deal` has standard stages and pipeline

**Pattern:**
- Automotive creates deals via standard deal API
- Can use pipeline customization for automotive stages
- Deal custom fields can store automotive-specific data

---

### 6.3 Custom Fields

**Both CRM and Automotive can use:**
- `CrmCustomFieldDefinition` for Contact/Company/Deal fields
- `CustomTable` system for arbitrary data structures

**Pattern:**
- If automotive needs extra vehicle data → use custom fields on Deal or create CustomTable
- If automotive needs extra contact data → use CrmCustomFieldDefinition for Contact

---

### 6.4 Activities

**Automotive uses Activities:**
- Test drive scheduled → Activity (type: meeting)
- Follow-up call → Activity (type: call)
- Trade-in appraisal task → Activity (type: task)

**Pattern:**
- Use standard Activity API
- Link activities to contacts, deals, or custom entities
- `Activity.metadata` JSON can store automotive-specific context

---

## 7. Critical Preservation Rules

### 7.1 DO NOT MODIFY

**Database tables (core CRM):**
- ❌ Don't add automotive fields to `Contact`, `Company`, `Deal`, `Product`
- ❌ Don't modify `Quote`, `Invoice`, `Activity` schemas for automotive
- ❌ Don't change `Pipeline`, `PipelineStage` behavior

**API endpoints (core CRM):**
- ❌ Don't change `/api/contacts`, `/api/deals`, `/api/quotes`, `/api/invoices`
- ❌ Don't add automotive filtering to core CRM endpoints
- ❌ Don't modify authentication, tenant, or user endpoints

**UI components (shared):**
- ❌ Don't modify core UI components for automotive-specific needs
- ✅ Create automotive-specific variants if needed

**Hooks (shared):**
- ❌ Don't modify `useContacts`, `useDeals`, `useQuotes`, etc. for automotive
- ✅ Create automotive-specific hooks that wrap these

---

### 7.2 DO ADD

**Isolation layers:**
- ✅ Add feature flags for new automotive features
- ✅ Add route guards for automotive pages
- ✅ Add sidebar filtering for automotive nav items

**Separate tables:**
- ✅ Create automotive tables with `automotive_*` prefix (already done: `branches`, `vehicles`, `trade_ins`)
- ✅ Use foreign keys to link to core entities (Contact, Deal)

**Separate routes:**
- ✅ Use `/branches`, `/vehicles`, `/trade-ins` namespaces (already done)
- ✅ Guard with `<AutomotiveRouteGuard>`

**Separate components:**
- ✅ Create components in `/src/components/branches/`, `/src/components/vehicles/`, `/src/components/trade-in/`
- ✅ Reuse core UI components, don't modify them

---

## 8. Testing Isolation

**How to verify automotive doesn't break CRM:**

1. **Feature flag test:**
   - Create tenant with `automotive.enabled: false`
   - Verify no automotive nav items appear
   - Verify `/branches`, `/vehicles`, `/trade-ins` redirect to 404

2. **CRM workflow test:**
   - Create contact → success
   - Create deal → success
   - Create quote → success
   - Create invoice → success
   - Schedule booking → success

3. **Automotive workflow test:**
   - Create tenant with `automotive.enabled: true`
   - Verify automotive nav items appear
   - Verify CRM-only items (companies, products) are hidden
   - Create branch → success
   - Create vehicle → success
   - Create trade-in → success

4. **Data isolation test:**
   - Automotive tenant should not see data from CRM-only tenants
   - CRM tenant should not see automotive tables
   - Both should share contacts and deals normally

---

## 9. Architecture Diagrams

### 9.1 Navigation Flow

```
┌─────────────────────────────────────────────────┐
│           Feature Flag System                   │
│   featureFlags.automotive.enabled = true/false  │
└────────────────┬────────────────────────────────┘
                 │
                 ├──────────────────────────────────┐
                 │                                  │
                 ▼                                  ▼
       ┌──────────────────┐              ┌──────────────────┐
       │  CRM Mode        │              │  Automotive Mode │
       │  (automotive:    │              │  (automotive:    │
       │   false)         │              │   true)          │
       └────────┬─────────┘              └────────┬─────────┘
                │                                  │
                │                                  │
    ┌───────────▼───────────┐          ┌─────────▼─────────┐
    │ Show in Sidebar:      │          │ Show in Sidebar:  │
    │ - Dashboard           │          │ - Dashboard       │
    │ - Inbox               │          │ - Inbox           │
    │ - Contacts            │          │ - Contacts        │
    │ - Companies ✓         │          │ - Branches ✓      │
    │ - Deals               │          │ - Deals           │
    │ - Products ✓          │          │ - Vehicles ✓      │
    │ - Quotes              │          │ - Trade-Ins ✓     │
    │ - Invoices            │          │ - Quotes          │
    │ - ...                 │          │ - Invoices        │
    └───────────────────────┘          │ - ...             │
                                       └───────────────────┘
```

### 9.2 Data Model Isolation

```
┌─────────────────────────────────────────────────────────┐
│                    SHARED ENTITIES                      │
│                                                         │
│  ┌──────────┐    ┌──────────┐    ┌──────────┐        │
│  │ Contact  │    │   Deal   │    │ Activity │        │
│  └────┬─────┘    └────┬─────┘    └────┬─────┘        │
│       │               │               │               │
│       └───────────────┴───────────────┘               │
│                       │                               │
└───────────────────────┼───────────────────────────────┘
                        │
        ┌───────────────┴───────────────┐
        │                               │
        ▼                               ▼
┌──────────────────┐          ┌──────────────────┐
│   CRM ENTITIES   │          │  AUTO ENTITIES   │
│                  │          │                  │
│  ┌──────────┐    │          │  ┌──────────┐    │
│  │ Company  │    │          │  │  Branch  │    │
│  └──────────┘    │          │  └──────────┘    │
│  ┌──────────┐    │          │  ┌──────────┐    │
│  │ Product  │    │          │  │ Vehicle  │    │
│  └──────────┘    │          │  └──────────┘    │
│  ┌──────────┐    │          │  ┌──────────┐    │
│  │  Quote   │    │          │  │ TradeIn  │    │
│  └──────────┘    │          │  └──────────┘    │
│  ┌──────────┐    │          │                  │
│  │ Invoice  │    │          │                  │
│  └──────────┘    │          │                  │
└──────────────────┘          └──────────────────┘
```

### 9.3 Route Guard Flow

```
┌─────────────────────┐
│  User navigates to  │
│  /branches          │
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│ AutomotiveRoute     │
│ Guard checks:       │
│ automotive.enabled? │
└──────────┬──────────┘
           │
     ┌─────┴─────┐
     │           │
     ▼           ▼
┌────────┐  ┌─────────┐
│  Yes   │  │   No    │
└────┬───┘  └─────┬───┘
     │            │
     ▼            ▼
┌────────┐  ┌──────────┐
│ Render │  │ Redirect │
│ Branches│  │ to /404 │
└────────┘  └──────────┘
```

---

## 10. Migration Safety Checklist

Before making ANY architectural changes:

- [ ] Check if it affects shared entities (Contact, Deal, Activity)
- [ ] Check if it affects core CRM pages (Quotes, Invoices, Scheduler, Dashboard)
- [ ] Check if it modifies shared UI components
- [ ] Check if it modifies shared API hooks
- [ ] Check if it modifies database schema for non-automotive tables
- [ ] Check if it requires new feature flags
- [ ] Check if it requires new route guards
- [ ] Check if it requires sidebar filtering updates
- [ ] Test with `automotive.enabled: false` tenant
- [ ] Test with `automotive.enabled: true` tenant
- [ ] Verify no cross-tenant data leaks

---

## 11. Future-Proofing

### 11.1 Adding New Automotive Features

**Pattern:**
1. Add feature flag: `featureFlags.automotive.newFeature.enabled`
2. Create separate tables with `automotive_*` prefix
3. Create separate routes under automotive namespace
4. Add to `AUTOMOTIVE_ONLY_PATHS` in constants
5. Guard routes with `<AutomotiveRouteGuard>`
6. Create separate components in automotive folders
7. Use shared hooks and components where possible
8. Link to shared entities (Contact, Deal) via foreign keys

**Example: Adding Vehicle Inspections**
```typescript
// 1. Feature flag (optional, or use automotive.enabled)
featureFlags: {
  automotive: {
    enabled: true,
    inspections: { enabled: true }
  }
}

// 2. Database table
model VehicleInspection {
  id         String   @id @default(uuid())
  vehicleId  String   @map("vehicle_id")
  vehicle    Vehicle  @relation(fields: [vehicleId], references: [id])
  // ... inspection fields
}

// 3. Routes
<Route path="vehicles/:vehicleId/inspections" element={
  <AutomotiveRouteGuard>
    <VehicleInspections />
  </AutomotiveRouteGuard>
} />

// 4. Components
// src/components/vehicles/VehicleInspectionList.tsx
// src/components/vehicles/VehicleInspectionForm.tsx

// 5. Hooks
// src/hooks/api/useVehicleInspections.ts
```

---

### 11.2 Adding New CRM Features

**Pattern:**
1. Extend existing entities if possible
2. Create new tables only if needed
3. Make compatible with both CRM and Automotive modes
4. Test with both feature flag states

**Example: Adding Lead Scoring**
```typescript
// 1. Extend Contact schema (applies to both CRM and Automotive)
model Contact {
  leadScore    Int?       @default(0) @map("lead_score")
  // ... existing fields
}

// 2. Create separate scoring config table
model LeadScoringRule {
  id          String   @id @default(uuid())
  tenantId    String   @map("tenant_id")
  // ... scoring rules
}

// 3. Feature works for both modes (CRM and Automotive both use Contacts)
```

---

## Summary

**Core principle:** Automotive is an ADDITION, not a MODIFICATION.

**Key takeaways:**
1. ✅ Use feature flags to control visibility
2. ✅ Use route guards to prevent unauthorized access
3. ✅ Create separate tables for automotive entities
4. ✅ Reuse shared entities (Contact, Deal, Activity)
5. ✅ Filter sidebar navigation based on mode
6. ❌ Never modify core CRM schemas for automotive needs
7. ❌ Never modify core CRM API endpoints
8. ❌ Never modify shared UI components
9. ✅ Always test both CRM-only and Automotive tenants
10. ✅ Keep automotive code in separate folders/namespaces

**Documentation references:**
- Feature flags: `Tenant.featureFlags` JSON column
- Route guards: `/src/components/guards/AutomotiveRouteGuard.tsx`
- Navigation filtering: `/src/components/layout/Sidebar.tsx` (lines 486-536)
- Constants: `/src/lib/constants.ts` (`AUTOMOTIVE_ONLY_PATHS`, `CRM_ONLY_PATHS`)

**Test tenants:**
- CRM-only: `automotive.enabled: false`
- Automotive: `automotive.enabled: true`
