# Quick Reference Guide - CRM vs Automotive Features

**Purpose:** Quick lookup table for determining feature ownership and isolation patterns.

**Created:** 2026-01-23

---

## Feature Ownership Matrix

| Feature | CRM Mode | Automotive Mode | Isolation Pattern |
|---------|----------|-----------------|-------------------|
| **Dashboard** | ✅ Visible | ✅ Visible | ✅ Shared - Action queue works for both |
| **Inbox** | ✅ Visible | ✅ Visible | ✅ Shared - Unified messaging |
| **Team Chat** | ✅ Visible | ✅ Visible | ✅ Shared - Team collaboration |
| **Contacts** | ✅ Visible | ✅ Visible | ✅ Shared - Both modes use contacts |
| **Companies** | ✅ Visible | ❌ Hidden | 🔴 CRM ONLY - Replace with Branches |
| **Branches** | ❌ Hidden | ✅ Visible | 🔵 AUTOMOTIVE ONLY - Dealership locations |
| **Deals** | ✅ Visible | ✅ Visible | ✅ Shared - Both modes create deals |
| **Products** | ✅ Visible | ❌ Hidden | 🔴 CRM ONLY - Replace with Vehicles |
| **Vehicles** | ❌ Hidden | ✅ Visible | 🔵 AUTOMOTIVE ONLY - Vehicle inventory |
| **Trade-Ins** | ❌ Hidden | ✅ Visible | 🔵 AUTOMOTIVE ONLY - Trade-in processing |
| **Quotes** | ✅ Visible | ✅ Visible | ✅ Shared - Both modes generate quotes |
| **Invoices** | ✅ Visible | ✅ Visible | ✅ Shared - Both modes generate invoices |
| **Promotions** | ✅ Visible | ✅ Visible | ✅ Shared - Promo codes and discounts |
| **Activities** | ✅ Visible | ✅ Visible | ✅ Shared - Tasks, calls, meetings, notes |
| **Calls** | ✅ Visible | ✅ Visible | ✅ Shared - Phone system integration |
| **Scheduler** | ✅ Visible | ✅ Visible | ✅ Shared - Booking system |
| **AI Agents** | ✅ Visible | ✅ Visible | ✅ Shared - Automation assistants |
| **Knowledge** | ✅ Visible | ✅ Visible | ✅ Shared - Knowledge base |
| **Automations** | ✅ Visible | ✅ Visible | ✅ Shared - Workflow automation |
| **Sequences** | ✅ Visible | ✅ Visible | ✅ Shared - Email sequences |
| **Data Builder** | ✅ Visible | ✅ Visible | ✅ Shared - Custom tables |
| **Import/Export** | ✅ Visible | ✅ Visible | ✅ Shared - Data management |
| **Reports** | ✅ Visible | ✅ Visible | ✅ Shared - Analytics |

---

## Database Table Ownership

| Table | Shared | CRM Only | Automotive Only | Notes |
|-------|--------|----------|-----------------|-------|
| `Tenant` | ✅ | - | - | Feature flags control mode |
| `User` | ✅ | - | - | Users work in both modes |
| `TenantUser` | ✅ | - | - | Memberships + `isCorporate` flag |
| `Role` | ✅ | - | - | Permissions system |
| **CRM Entities** |
| `Contact` | ✅ | - | - | Shared by both modes |
| `Company` | - | ✅ | - | CRM only |
| `Deal` | ✅ | - | - | Shared by both modes |
| `Product` | - | ✅ | - | CRM only |
| **Automotive Entities** |
| `Branch` | - | - | ✅ | Dealership locations |
| `BranchStaff` | - | - | ✅ | Staff assignments |
| `Vehicle` | - | - | ✅ | Vehicle inventory |
| `VehicleMediaItem` | - | - | ✅ | Vehicle photos/videos |
| `TradeIn` | - | - | ✅ | Trade-in records |
| `TradeInMediaItem` | - | - | ✅ | Trade-in photos |
| `TradeInApproval` | - | - | ✅ | Approval workflow |
| `FinanceApplication` | - | - | ✅ | Finance apps |
| **Sales Documents** |
| `Quote` | ✅ | - | - | Both modes generate quotes |
| `QuoteLineItem` | ✅ | - | - | Line items for quotes |
| `QuoteTemplate` | ✅ | - | - | Reusable templates |
| `Invoice` | ✅ | - | - | Both modes generate invoices |
| `InvoiceLineItem` | ✅ | - | - | Line items for invoices |
| `PaymentTransaction` | ✅ | - | - | Payment records |
| `Promotion` | ✅ | - | - | Promo codes/discounts |
| **Activities** |
| `Activity` | ✅ | - | - | Tasks, calls, meetings, notes |
| **Scheduling** |
| `MeetingType` | ✅ | - | - | Appointment types |
| `Booking` | ✅ | - | - | Scheduled appointments |
| `UserAvailability` | ✅ | - | - | Weekly schedules |
| **Custom Data** |
| `CustomTable` | ✅ | - | - | Dynamic tables |
| `CustomField` | ✅ | - | - | Field definitions |
| `CustomRecord` | ✅ | - | - | Custom data records |
| **Custom Fields (CRM)** |
| `CrmCustomFieldDefinition` | ✅ | - | - | Contact/Company/Deal fields |
| `ContactCustomFieldValue` | ✅ | - | - | Contact field values |
| `CompanyCustomFieldValue` | - | ✅ | - | Company field values (CRM only) |
| `DealCustomFieldValue` | ✅ | - | - | Deal field values |
| **Pipelines** |
| `Pipeline` | ✅ | - | - | Deal stages |
| `PipelineStage` | ✅ | - | - | Stage definitions |
| **Integrations** |
| `EmailConnection` | ✅ | - | - | Email accounts |
| `CalendarConnection` | ✅ | - | - | Calendar sync |
| `ZoomConnection` | ✅ | - | - | Video meetings |
| `ChatwootConnection` | ✅ | - | - | Live chat |
| **Messaging** |
| `Conversation` | ✅ | - | - | Unified inbox |
| `Message` | ✅ | - | - | Email, SMS, chat |
| `InboxFolder` | ✅ | - | - | Custom folders |
| `InboxTag` | ✅ | - | - | Message tags |
| **Team** |
| `TeamChannel` | ✅ | - | - | Team chat channels |
| `TeamChannelMessage` | ✅ | - | - | Messages |
| `TeamChannelMember` | ✅ | - | - | Memberships |
| **Automations** |
| `Sequence` | ✅ | - | - | Email sequences |
| `SequenceEmail` | ✅ | - | - | Sequence steps |
| `GroupAutomation` | ✅ | - | - | Contact automations |

---

## API Endpoint Patterns

| Endpoint Pattern | CRM Mode | Automotive Mode | Notes |
|------------------|----------|-----------------|-------|
| `/api/contacts/*` | ✅ | ✅ | Shared |
| `/api/companies/*` | ✅ | ❌ | CRM only |
| `/api/deals/*` | ✅ | ✅ | Shared |
| `/api/products/*` | ✅ | ❌ | CRM only |
| `/api/quotes/*` | ✅ | ✅ | Shared |
| `/api/invoices/*` | ✅ | ✅ | Shared |
| `/api/activities/*` | ✅ | ✅ | Shared |
| `/api/scheduler/*` | ✅ | ✅ | Shared |
| `/api/data/*` | ✅ | ✅ | Shared (Data Builder) |
| `/api/automotive/branches/*` | ❌ | ✅ | Automotive only |
| `/api/automotive/vehicles/*` | ❌ | ✅ | Automotive only |
| `/api/automotive/trade-ins/*` | ❌ | ✅ | Automotive only |
| `/api/automotive/finance/*` | ❌ | ✅ | Automotive only |

---

## Component Location Patterns

| Component Type | Location | CRM Only | Automotive Only | Shared |
|----------------|----------|----------|-----------------|--------|
| Contacts | `src/components/contacts/` | - | - | ✅ |
| Companies | `src/components/companies/` | ✅ | - | - |
| Branches | `src/components/branches/` | - | ✅ | - |
| Deals | `src/components/deals/` | - | - | ✅ |
| Products | `src/components/products/` | ✅ | - | - |
| Vehicles | `src/components/vehicles/` | - | ✅ | - |
| Trade-Ins | `src/components/trade-in/` | - | ✅ | - |
| Quotes | `src/components/quotes/` | - | - | ✅ |
| Invoices | `src/components/invoices/` | - | - | ✅ |
| Activities | `src/components/activities/` | - | - | ✅ |
| Scheduler | `src/components/scheduler/` | - | - | ✅ |
| Dashboard | `src/components/dashboard/` | - | - | ✅ |
| Inbox | `src/components/inbox/` | - | - | ✅ |
| UI Components | `src/components/ui/` | - | - | ✅ |
| Layout | `src/components/layout/` | - | - | ✅ |
| Settings | `src/components/settings/` | - | - | ✅ |

---

## Hook Patterns

| Hook | Location | CRM Only | Automotive Only | Shared |
|------|----------|----------|-----------------|--------|
| `useContacts()` | `src/hooks/api/useContacts.ts` | - | - | ✅ |
| `useCompanies()` | `src/hooks/api/useCompanies.ts` | ✅ | - | - |
| `useBranches()` | `src/hooks/api/useBranches.ts` | - | ✅ | - |
| `useDeals()` | `src/hooks/api/useDeals.ts` | - | - | ✅ |
| `useProducts()` | `src/hooks/api/useProducts.ts` | ✅ | - | - |
| `useVehicles()` | `src/hooks/api/useVehicles.ts` | - | ✅ | - |
| `useTradeIns()` | `src/hooks/api/useTradeIns.ts` | - | ✅ | - |
| `useQuotes()` | `src/hooks/api/useQuotes.ts` | - | - | ✅ |
| `useInvoices()` | `src/hooks/api/useInvoices.ts` | - | - | ✅ |
| `useActivities()` | `src/hooks/api/useActivities.ts` | - | - | ✅ |
| `useScheduler()` | `src/hooks/api/useScheduler.ts` | - | - | ✅ |
| `useDataBuilder()` | `src/hooks/api/useDataBuilder.ts` | - | - | ✅ |

---

## Route Protection Patterns

### CRM-Only Routes

```typescript
<Route path="companies" element={
  <CRMOnlyRouteGuard>
    <Companies />
  </CRMOnlyRouteGuard>
} />

<Route path="products" element={
  <CRMOnlyRouteGuard>
    <Products />
  </CRMOnlyRouteGuard>
} />
```

### Automotive-Only Routes

```typescript
<Route path="branches" element={
  <AutomotiveRouteGuard>
    <Branches />
  </AutomotiveRouteGuard>
} />

<Route path="vehicles" element={
  <AutomotiveRouteGuard>
    <Vehicles />
  </AutomotiveRouteGuard>
} />

<Route path="trade-ins" element={
  <AutomotiveRouteGuard>
    <TradeIns />
  </AutomotiveRouteGuard>
} />
```

### Shared Routes (No Guard)

```typescript
<Route path="contacts" element={<Contacts />} />
<Route path="deals" element={<Deals />} />
<Route path="quotes" element={<Quotes />} />
<Route path="invoices" element={<Invoices />} />
<Route path="scheduler" element={<Scheduler />} />
```

---

## Feature Flag Checks

### Frontend

```typescript
// Hook
import { useAutomotiveEnabled } from '@/hooks/useAutomotiveEnabled'

const automotiveEnabled = useAutomotiveEnabled()

if (automotiveEnabled) {
  // Show automotive features
}

// Or direct access
import { useAuthStore } from '@/store/auth'

const currentTenant = useAuthStore((state) => state.currentTenant)
const isAutomotive = currentTenant?.featureFlags?.automotive?.enabled === true
```

### Backend

```typescript
// Middleware
const automotiveEnabled = req.tenant?.featureFlags?.automotive?.enabled === true

if (!automotiveEnabled) {
  return res.status(403).json({ error: 'Feature not enabled' })
}
```

---

## Sidebar Navigation Constants

```typescript
// src/lib/constants.ts

// Hidden when automotive is ENABLED
export const CRM_ONLY_PATHS = [
  '/companies',
  '/products'
]

// Hidden when automotive is DISABLED
export const AUTOMOTIVE_ONLY_PATHS = [
  '/branches',
  '/vehicles',
  '/trade-ins'
]

// Always visible
export const SHARED_PATHS = [
  '/',          // Dashboard
  '/inbox',
  '/team',
  '/contacts',
  '/deals',
  '/quotes',
  '/invoices',
  '/promotions',
  '/activities',
  '/calls',
  '/scheduler',
  '/agents',
  '/knowledge',
  '/automations',
  '/sequences',
  '/data',
  '/import-export',
  '/reports',
  '/settings'
]
```

---

## Data Relationships

### CRM Mode
```
Contact
  ↓
Company
  ↓
Deal
  ↓
Product → Quote → Invoice
```

### Automotive Mode
```
Contact
  ↓
Branch
  ↓
Deal
  ↓
Vehicle → Quote → Invoice
  ↓
TradeIn → FinanceApplication
```

### Shared Entities (Both Modes)
```
Contact (shared)
  ↓
Deal (shared)
  ↓
Quote (shared)
  ↓
Invoice (shared)
```

---

## Quick Decision Guide

### Should I create a new automotive feature?

```
START
  │
  ├─ Is it tenant-specific?
  │    │
  │    ├─ NO → Add to core CRM (shared)
  │    └─ YES → Continue
  │
  ├─ Does it replace CRM entity?
  │    │
  │    ├─ YES → Create separate table (e.g., Branch replaces Company)
  │    └─ NO → Continue
  │
  ├─ Does it extend shared entity?
  │    │
  │    ├─ YES → Use custom fields or link via FK
  │    └─ NO → Create new automotive table
  │
  ├─ Add feature flag check
  ├─ Create separate components
  ├─ Guard routes
  ├─ Filter navigation
  └─ Test both modes
```

---

## Testing Checklist

### For Every New Feature

- [ ] Test with `automotive: false` (CRM mode)
  - [ ] Nav item hidden or visible as expected
  - [ ] Route blocked or accessible as expected
  - [ ] No errors in console
  - [ ] CRM workflows unaffected

- [ ] Test with `automotive: true` (Automotive mode)
  - [ ] Nav item hidden or visible as expected
  - [ ] Route blocked or accessible as expected
  - [ ] No errors in console
  - [ ] Automotive workflows work correctly

- [ ] Test data isolation
  - [ ] CRM tenant data not visible in automotive
  - [ ] Automotive tenant data not visible in CRM
  - [ ] Shared entities (Contacts, Deals) work in both

---

## Common Patterns

### Creating a New Automotive Entity

**Example: Vehicle Inspections**

1. **Database:**
   ```prisma
   model VehicleInspection {
     id         String   @id @default(uuid())
     tenantId   String   @map("tenant_id")
     vehicleId  String   @map("vehicle_id")
     vehicle    Vehicle  @relation(...)
     // fields
   }
   ```

2. **Backend:**
   ```typescript
   // backend/src/modules/automotive/inspections/
   // inspection.controller.ts
   // inspection.service.ts
   // inspection.routes.ts
   ```

3. **API Hook:**
   ```typescript
   // src/hooks/api/useVehicleInspections.ts
   export function useVehicleInspections(vehicleId: string) {
     return useQuery({
       queryKey: ['vehicles', vehicleId, 'inspections'],
       queryFn: () => api.get(`/automotive/vehicles/${vehicleId}/inspections`)
     })
   }
   ```

4. **Component:**
   ```typescript
   // src/components/vehicles/inspection/
   // VehicleInspectionList.tsx
   // VehicleInspectionForm.tsx
   ```

5. **Route:**
   ```typescript
   <Route path="vehicles/:id/inspections" element={
     <AutomotiveRouteGuard>
       <VehicleInspections />
     </AutomotiveRouteGuard>
   } />
   ```

---

## Summary Tables

### Feature Flag Impact

| Feature Flag Value | Sidebar Shows | Routes Accessible |
|--------------------|---------------|-------------------|
| `automotive: false` | Companies, Products | `/companies`, `/products` |
| `automotive: true` | Branches, Vehicles, Trade-Ins | `/branches`, `/vehicles`, `/trade-ins` |
| Both | Contacts, Deals, Quotes, Invoices, Scheduler, etc. | All shared routes |

### Entity Replacements

| CRM Entity | Automotive Replacement | Shared Alternative |
|------------|------------------------|-------------------|
| Company | Branch | N/A |
| Product | Vehicle | N/A |
| N/A | TradeIn | Deal with custom fields |
| N/A | FinanceApplication | Deal with custom fields |

### Navigation Groups

| Group | CRM Items | Automotive Items | Shared Items |
|-------|-----------|------------------|--------------|
| **Overview** | - | - | Dashboard, Inbox, Team |
| **CRM** | Companies | Branches, Vehicles, Trade-Ins | Contacts, Deals, Activities |
| **Sales** | Products | - | Quotes, Invoices, Promotions, Calls, Scheduler |
| **AI & Automation** | - | - | Agents, Knowledge, Automations, Sequences |
| **Data** | - | - | Data, Import/Export, Reports |

---

## File Path Reference

| Purpose | Path |
|---------|------|
| Feature flag hook | `src/hooks/useAutomotiveEnabled.ts` |
| Route guard | `src/components/guards/AutomotiveRouteGuard.tsx` |
| Navigation constants | `src/lib/constants.ts` |
| Sidebar filtering | `src/components/layout/Sidebar.tsx` |
| Main routes | `src/App.tsx` |
| Auth store | `src/store/auth.ts` |
| API client | `src/lib/api.ts` |
| Query client | `src/lib/queryClient.ts` |
| Full architecture doc | `.planning/automotive/MAIN_CRM_PLATFORM_ARCHITECTURE.md` |
| Isolation requirements | `.planning/automotive/ISOLATION_REQUIREMENTS.md` |

---

**Quick Lookup:** Use Ctrl+F to search for entity, feature, or pattern names in this document.
