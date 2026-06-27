# Automotive Feature Isolation Requirements

**Purpose:** Quick reference for maintaining strict isolation between CRM and Automotive features.

**Created:** 2026-01-23

---

## Core Isolation Principles

### 1. Feature Flags Control Everything

```typescript
// Tenant.featureFlags JSON structure
{
  "automotive": {
    "enabled": true  // or false
  }
}
```

**Rule:** Every automotive feature MUST check this flag.

**Hook:**
```typescript
const automotiveEnabled = useAutomotiveEnabled()
```

---

## 2. Route Protection Matrix

### ✅ Automotive Routes (MUST be guarded)

```typescript
// Already implemented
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

**Paths:**
- `/branches`
- `/branches/:id`
- `/vehicles`
- `/vehicles/:id`
- `/vehicles/:id/edit`
- `/trade-ins`
- `/trade-ins/new`
- `/trade-ins/:id`

### ⚠️ CRM-Only Routes (NEED guards)

```typescript
// TODO: Add CRMOnlyRouteGuard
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

**Paths:**
- `/companies`
- `/companies/:id`
- `/products`
- `/products/new`
- `/products/:id`
- `/products/:id/edit`

---

## 3. Sidebar Navigation Filtering

**Constants:**
```typescript
// src/lib/constants.ts
export const AUTOMOTIVE_ONLY_PATHS = ['/branches', '/vehicles', '/trade-ins']
export const CRM_ONLY_PATHS = ['/companies', '/products']
```

**Filter logic:**
```typescript
// Already implemented in Sidebar.tsx
const filteredItems = automotiveEnabled
  ? NAVIGATION_ITEMS.filter(item => !CRM_ONLY_PATHS.includes(item.href))
  : NAVIGATION_ITEMS.filter(item => !AUTOMOTIVE_ONLY_PATHS.includes(item.href))
```

**Result:**
| Feature Flag | Visible Nav Items |
|--------------|-------------------|
| `automotive: false` | Companies, Products (CRM mode) |
| `automotive: true` | Branches, Vehicles, Trade-Ins (Automotive mode) |

---

## 4. Database Isolation Rules

### ❌ NEVER MODIFY

**Core CRM tables:**
- `Contact` - shared, use custom fields for automotive data
- `Company` - CRM only
- `Deal` - shared, use custom fields for automotive data
- `Product` - CRM only
- `Quote` - shared
- `Invoice` - shared
- `Activity` - shared
- `Pipeline`, `PipelineStage` - shared
- `CustomTable`, `CustomField`, `CustomRecord` - shared

### ✅ ALWAYS CREATE SEPARATE

**Automotive tables:**
- `Branch` - automotive locations
- `BranchStaff` - staff assignments
- `Vehicle` - vehicle inventory
- `VehicleMediaItem` - vehicle photos
- `TradeIn` - trade-in records
- `TradeInMediaItem` - trade-in photos
- `TradeInApproval` - approval workflow
- `FinanceApplication` - finance apps

**Naming pattern:** Use clear automotive prefixes or separate tables entirely.

---

## 5. Component Organization

### ✅ Separate folders
```
src/
  components/
    branches/         # Automotive
    vehicles/         # Automotive
    trade-in/         # Automotive
    contacts/         # Shared
    deals/            # Shared
    companies/        # CRM only
    products/         # CRM only
    quotes/           # Shared
    invoices/         # Shared
    scheduler/        # Shared
    ui/               # Shared (NEVER modify for automotive)
```

### ❌ NEVER mix automotive and CRM components

Bad:
```typescript
// DON'T: Adding automotive props to CRM component
interface CompanyCardProps {
  company: Company
  isBranch?: boolean  // ❌ NO
}
```

Good:
```typescript
// DO: Separate components
<CompanyCard company={company} />  // CRM only
<BranchCard branch={branch} />     // Automotive only
```

---

## 6. API Endpoint Separation

### Shared endpoints (both modes use)
- `GET /api/contacts`
- `GET /api/deals`
- `GET /api/activities`
- `GET /api/quotes`
- `GET /api/invoices`
- `GET /api/scheduler/*`

### CRM-only endpoints
- `GET /api/companies`
- `GET /api/products`

### Automotive-only endpoints
- `GET /api/automotive/branches`
- `GET /api/automotive/vehicles`
- `GET /api/automotive/trade-ins`
- `GET /api/automotive/finance-applications`

**Rule:** Use `/api/automotive/*` prefix for all automotive endpoints.

---

## 7. Hook Isolation

### ✅ Shared hooks (both modes use)
```typescript
useContacts()    // Both create contacts
useDeals()       // Both create deals
useActivities()  // Both schedule activities
useQuotes()      // Both create quotes
useInvoices()    // Both create invoices
```

### ❌ CRM-only hooks
```typescript
useCompanies()   // CRM only
useProducts()    // CRM only
```

### ✅ Automotive-only hooks
```typescript
useBranches()    // Automotive only
useVehicles()    // Automotive only
useTradeIns()    // Automotive only
```

**Pattern:** Create separate hooks in `src/hooks/api/` with clear names.

---

## 8. Shared Entity Relationships

### Contacts (shared)
```typescript
// CRM mode:
Contact -> Company (CRM entity)
Contact -> Deal -> Product (CRM entity)

// Automotive mode:
Contact -> Deal -> Vehicle (Automotive entity)
TradeIn -> Contact (shared)
FinanceApplication -> Contact (shared)
```

**Rule:** Link automotive entities to contacts via foreign keys.

### Deals (shared)
```typescript
// CRM mode:
Deal -> Contact
Deal -> Company
Deal -> Quote -> Product

// Automotive mode:
Deal -> Contact
Deal -> Branch (Automotive)
Deal -> TradeIn (Automotive)
TradeIn -> Deal (optional)
```

**Rule:** Deals work in both modes. Use custom fields or linked entities to distinguish.

---

## 9. Testing Checklist

### CRM-only tenant (`automotive: false`)
- [ ] No automotive nav items in sidebar
- [ ] `/branches` redirects to 404
- [ ] `/vehicles` redirects to 404
- [ ] `/trade-ins` redirects to 404
- [ ] Companies page works
- [ ] Products page works
- [ ] Can create contacts
- [ ] Can create deals
- [ ] Can create quotes
- [ ] Can create invoices
- [ ] Scheduler works

### Automotive tenant (`automotive: true`)
- [ ] Automotive nav items in sidebar (Branches, Vehicles, Trade-Ins)
- [ ] No Companies nav item
- [ ] No Products nav item
- [ ] `/branches` works
- [ ] `/vehicles` works
- [ ] `/trade-ins` works
- [ ] `/companies` hidden or redirected
- [ ] `/products` hidden or redirected
- [ ] Can create contacts
- [ ] Can create deals
- [ ] Can create quotes
- [ ] Can create invoices
- [ ] Scheduler works

---

## 10. Quick Decision Tree

```
┌─────────────────────────────────────┐
│ Need to add new feature?            │
└────────────┬────────────────────────┘
             │
    ┌────────▼───────┐
    │ Is it for      │
    │ automotive     │
    │ only?          │
    └────┬───────┬───┘
         │       │
      YES│       │NO
         │       │
         ▼       ▼
    ┌─────┐  ┌──────────┐
    │AUTO │  │ SHARED   │
    │ONLY │  │ FEATURE  │
    └──┬──┘  └─────┬────┘
       │           │
       ▼           ▼
┌──────────────┐ ┌────────────────┐
│1. Check flag │ │1. Add to core  │
│2. New table  │ │2. Test both    │
│3. Guard route│ │   modes        │
│4. Filter nav │ │3. Use shared   │
│5. Separate   │ │   entities     │
│   components │ │4. Document     │
└──────────────┘ └────────────────┘
```

---

## 11. Common Mistakes to Avoid

### ❌ DON'T: Modify shared components
```typescript
// BAD: Adding automotive logic to shared component
export function DealCard({ deal, showVehicle = false }) {
  return (
    <Card>
      {showVehicle && <VehicleInfo />}  // ❌ NO
    </Card>
  )
}
```

### ✅ DO: Create separate component
```typescript
// GOOD: Separate automotive component
export function AutomotiveDealCard({ deal }) {
  return (
    <Card>
      <DealInfo deal={deal} />
      <VehicleInfo vehicle={deal.vehicle} />
    </Card>
  )
}
```

---

### ❌ DON'T: Add automotive fields to CRM tables
```prisma
// BAD
model Company {
  id              String   @id
  name            String
  isDealership    Boolean? // ❌ NO
  inventoryCount  Int?     // ❌ NO
}
```

### ✅ DO: Use separate table
```prisma
// GOOD
model Branch {
  id         String  @id
  tenantId   String
  name       String
  // automotive fields
}
```

---

### ❌ DON'T: Mix CRM and automotive in same endpoint
```typescript
// BAD
router.get('/api/entities', async (req, res) => {
  const { type } = req.query

  if (type === 'company') {
    return companies  // ❌ Mixing concerns
  } else if (type === 'branch') {
    return branches   // ❌ Mixing concerns
  }
})
```

### ✅ DO: Separate endpoints
```typescript
// GOOD
router.get('/api/companies', ...)        // CRM
router.get('/api/automotive/branches', ...) // Automotive
```

---

## 12. Adding New Automotive Features

**Step-by-step:**

1. **Check feature flag:**
   ```typescript
   const automotiveEnabled = useAutomotiveEnabled()
   if (!automotiveEnabled) return null
   ```

2. **Create database table:**
   ```prisma
   model NewAutomotiveEntity {
     id       String  @id @default(uuid())
     tenantId String  @map("tenant_id")
     // ... fields
   }
   ```

3. **Create API endpoints:**
   ```typescript
   // backend/src/modules/automotive/new-entity/
   // new-entity.controller.ts
   // new-entity.service.ts
   // new-entity.routes.ts
   ```

4. **Create React hooks:**
   ```typescript
   // src/hooks/api/useNewEntity.ts
   export function useNewEntities() { ... }
   export function useCreateNewEntity() { ... }
   ```

5. **Create components:**
   ```typescript
   // src/components/new-entity/
   // NewEntityList.tsx
   // NewEntityCard.tsx
   // NewEntityForm.tsx
   ```

6. **Add routes with guards:**
   ```typescript
   <Route path="new-entity" element={
     <AutomotiveRouteGuard>
       <NewEntityPage />
     </AutomotiveRouteGuard>
   } />
   ```

7. **Add to navigation constants:**
   ```typescript
   export const AUTOMOTIVE_ONLY_PATHS = [
     '/branches',
     '/vehicles',
     '/trade-ins',
     '/new-entity',  // Add here
   ]
   ```

8. **Test both modes:**
   - CRM mode: nav item hidden, route blocked
   - Automotive mode: nav item visible, route accessible

---

## Summary

**Golden Rules:**

1. ✅ **Always check feature flag** before showing automotive features
2. ✅ **Always guard routes** with `<AutomotiveRouteGuard>`
3. ✅ **Always create separate tables** for automotive entities
4. ✅ **Always use separate components** for automotive UI
5. ✅ **Always filter navigation** based on mode
6. ❌ **Never modify CRM tables** for automotive needs
7. ❌ **Never modify shared components** for automotive
8. ❌ **Never mix CRM and automotive** in same endpoint
9. ✅ **Always test both modes** (CRM-only and Automotive)
10. ✅ **Always link to shared entities** (Contact, Deal) via foreign keys

**Quick reference files:**
- Feature flag check: `/src/hooks/useAutomotiveEnabled.ts`
- Route guard: `/src/components/guards/AutomotiveRouteGuard.tsx`
- Navigation filtering: `/src/components/layout/Sidebar.tsx`
- Path constants: `/src/lib/constants.ts`
- Full architecture: `MAIN_CRM_PLATFORM_ARCHITECTURE.md`
