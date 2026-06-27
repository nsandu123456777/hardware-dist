# Plan: 04-01 Deal Schema Extensions

**Phase:** 4 - Enhanced Deals
**Sequence:** 1 of 6
**Estimated Tasks:** 6
**Risk Level:** Low (all nullable fields, backward compatible)

---

## Goal

Add `vehicleId` and `branchId` foreign keys to Deal model, `primaryBranchId` to Contact model, and fix the provisioning bug. All fields are nullable to ensure zero impact on non-automotive tenants.

---

## Prerequisites

- Phase 3 complete (TradeIn, DealTradeIn exist)
- Database is accessible for migrations
- Backend server can be restarted

---

## Context

### Current Deal Model (schema.prisma lines 428-489)
```prisma
model Deal {
  id                    String             @id @default(uuid())
  tenantId              String             @map("tenant_id")
  name                  String
  contactId             String?            @map("contact_id")
  companyId             String?            @map("company_id")
  productId             String?            @map("product_id")
  // ... other existing fields
  dealTradeIns          DealTradeIn[]  // Already exists from Phase 3
}
```

### Existing Optional FK Pattern
The Deal model already uses nullable FKs for `companyId` and `productId`. We follow the same pattern.

### Contact Model (schema.prisma lines 183-270)
```prisma
model Contact {
  companyId             String?            @map("company_id")
  // We add primaryBranchId following same pattern
}
```

---

## Tasks

### Task 1: Add vehicleId FK to Deal model

**File:** `backend/prisma/schema.prisma`

**Location:** Deal model (around line 428-489)

**Changes:**
```prisma
model Deal {
  // ... existing fields ...

  // Automotive extensions (nullable for backward compatibility)
  vehicleId             String?            @map("vehicle_id")
  branchId              String?            @map("branch_id")

  // ... existing relations ...
  vehicle               Vehicle?           @relation(fields: [vehicleId], references: [id])
  branch                Branch?            @relation(fields: [branchId], references: [id])

  // Add to existing indexes section:
  @@index([vehicleId])
  @@index([branchId])
}
```

**Also update Vehicle model** to add reverse relation:
```prisma
model Vehicle {
  // ... existing fields ...
  deals                 Deal[]
}
```

**Also update Branch model** to add reverse relation:
```prisma
model Branch {
  // ... existing fields ...
  deals                 Deal[]
}
```

**Verification:**
- [ ] Schema compiles with `npx prisma validate`
- [ ] Fields are nullable (no migration risk)
- [ ] Indexes are defined

---

### Task 2: Add primaryBranchId FK to Contact model

**File:** `backend/prisma/schema.prisma`

**Location:** Contact model (around line 183-270)

**Changes:**
```prisma
model Contact {
  // ... existing fields ...

  // Automotive extension (nullable for backward compatibility)
  primaryBranchId       String?            @map("primary_branch_id")

  // ... existing relations ...
  primaryBranch         Branch?            @relation(fields: [primaryBranchId], references: [id])

  // Add to existing indexes section:
  @@index([primaryBranchId])
}
```

**Also update Branch model** to add reverse relation:
```prisma
model Branch {
  // ... existing fields ...
  contacts              Contact[]
}
```

**Verification:**
- [ ] Schema compiles with `npx prisma validate`
- [ ] Field is nullable
- [ ] Index is defined

---

### Task 3: Generate and apply migration

**Commands:**
```bash
cd backend
npx prisma migrate dev --name add_automotive_deal_contact_fks
```

**Migration should create:**
1. `vehicle_id` column on `deals` table (nullable)
2. `branch_id` column on `deals` table (nullable)
3. `primary_branch_id` column on `contacts` table (nullable)
4. Indexes on all three columns
5. Foreign key constraints

**Verification:**
- [ ] Migration creates successfully
- [ ] No data loss
- [ ] Existing deals/contacts unaffected
- [ ] New columns are NULL for existing rows

---

### Task 4: Update backend Deal types

**File:** `backend/src/modules/deals/deal.schema.ts`

**Add to CreateDealInput:**
```typescript
const createDealSchema = z.object({
  // ... existing fields ...
  vehicleId: z.string().uuid().optional().nullable(),
  branchId: z.string().uuid().optional().nullable(),
});
```

**Add to UpdateDealInput:**
```typescript
const updateDealSchema = z.object({
  // ... existing fields ...
  vehicleId: z.string().uuid().optional().nullable(),
  branchId: z.string().uuid().optional().nullable(),
});
```

**Add to DealResponse type:**
```typescript
export interface DealResponse {
  // ... existing fields ...
  vehicleId: string | null;
  branchId: string | null;
  vehicle?: {
    id: string;
    stockNumber: string;
    make: string;
    model: string;
    year: number;
    listPrice: number;
  };
  branch?: {
    id: string;
    name: string;
    code: string;
  };
}
```

**Verification:**
- [ ] TypeScript compiles
- [ ] Zod validation accepts new fields
- [ ] Response includes vehicle/branch when present

---

### Task 5: Update backend Deal service

**File:** `backend/src/modules/deals/deal.service.ts`

**Update toDealResponse function** (around line 84):
```typescript
function toDealResponse(deal: {
  // ... existing fields ...
  vehicleId: string | null;
  branchId: string | null;
  vehicle?: {
    id: string;
    stockNumber: string;
    make: string;
    model: string;
    year: number;
    listPrice: Decimal;
  } | null;
  branch?: {
    id: string;
    name: string;
    code: string;
  } | null;
  // ...
}): DealResponse {
  return {
    // ... existing fields ...
    vehicleId: deal.vehicleId,
    branchId: deal.branchId,
    vehicle: deal.vehicle ? {
      id: deal.vehicle.id,
      stockNumber: deal.vehicle.stockNumber,
      make: deal.vehicle.make,
      model: deal.vehicle.model,
      year: deal.vehicle.year,
      listPrice: Number(deal.vehicle.listPrice),
    } : undefined,
    branch: deal.branch ? {
      id: deal.branch.id,
      name: deal.branch.name,
      code: deal.branch.code,
    } : undefined,
  };
}
```

**Update dealInclude constant** (around line 212):
```typescript
const dealInclude = {
  // ... existing includes ...
  vehicle: {
    select: {
      id: true,
      stockNumber: true,
      make: true,
      model: true,
      year: true,
      listPrice: true
    }
  },
  branch: {
    select: {
      id: true,
      name: true,
      code: true
    }
  },
};
```

**Update create method** to validate vehicle/branch if provided:
```typescript
// Verify vehicle belongs to tenant if provided
if (data.vehicleId) {
  const vehicle = await prisma.vehicle.findFirst({
    where: { id: data.vehicleId, tenantId, deletedAt: null },
  });
  if (!vehicle) {
    throw new NotFoundError('Vehicle', data.vehicleId);
  }
}

// Verify branch belongs to tenant if provided
if (data.branchId) {
  const branch = await prisma.branch.findFirst({
    where: { id: data.branchId, tenantId, deletedAt: null },
  });
  if (!branch) {
    throw new NotFoundError('Branch', data.branchId);
  }
}
```

**Verification:**
- [ ] TypeScript compiles
- [ ] Deal responses include vehicle/branch data
- [ ] Validation works for invalid vehicle/branch IDs

---

### Task 6: Update frontend Deal types

**File:** `frontend/src/types/api.ts`

**Update Deal interface:**
```typescript
export interface Deal {
  // ... existing fields ...
  vehicleId: string | null;
  branchId: string | null;
  vehicle?: {
    id: string;
    stockNumber: string;
    make: string;
    model: string;
    year: number;
    listPrice: number;
  };
  branch?: {
    id: string;
    name: string;
    code: string;
  };
}

export interface CreateDealData {
  // ... existing fields ...
  vehicleId?: string | null;
  branchId?: string | null;
}

export interface UpdateDealData {
  // ... existing fields ...
  vehicleId?: string | null;
  branchId?: string | null;
}
```

**Update Contact interface:**
```typescript
export interface Contact {
  // ... existing fields ...
  primaryBranchId: string | null;
  primaryBranch?: {
    id: string;
    name: string;
    code: string;
  };
}
```

**Verification:**
- [ ] TypeScript compiles
- [ ] No type errors in existing components
- [ ] New fields are optional/nullable

---

## Files Modified

| File | Change |
|------|--------|
| `backend/prisma/schema.prisma` | Add vehicleId, branchId to Deal; primaryBranchId to Contact |
| `backend/src/modules/deals/deal.schema.ts` | Add vehicleId, branchId to schemas |
| `backend/src/modules/deals/deal.service.ts` | Add vehicle/branch include and validation |
| `frontend/src/types/api.ts` | Add vehicle/branch to Deal type, primaryBranchId to Contact |

---

## Testing Checklist

- [ ] Existing deals still load correctly
- [ ] Existing contacts still load correctly
- [ ] New deal can be created without vehicleId/branchId (non-automotive path)
- [ ] New deal can be created with vehicleId/branchId (automotive path)
- [ ] Invalid vehicleId returns 404
- [ ] Invalid branchId returns 404
- [ ] Deal response includes vehicle/branch when set
- [ ] Frontend compiles without type errors

---

## Rollback Plan

If issues occur:
```bash
cd backend
npx prisma migrate dev --name rollback_automotive_fks
```

Then remove:
1. vehicleId, branchId from Deal model
2. primaryBranchId from Contact model
3. Reverse relations from Vehicle, Branch models

---

## Non-Automotive Impact: NONE

- All new fields are nullable
- No changes to existing API behavior
- No changes to UI (UI changes in Plan 04-06)
- Non-automotive tenants see exact same behavior

---

*Plan created: 2026-01-22*
