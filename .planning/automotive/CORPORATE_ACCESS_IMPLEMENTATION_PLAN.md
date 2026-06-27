# Corporate/Master Access Implementation Plan

## Executive Summary

This plan addresses the gap between the spec's three-tier access structure (Corporate → Branch → Record) and the current implementation which lacks corporate-level access control.

**Goal:** Implement corporate/master user functionality so that:
1. Corporate users (`isCorporate = true`) see all branches and all branch-scoped data
2. Non-corporate users only see data from their assigned branches
3. Branch management (create/update/delete) is restricted to corporate users or admins

---

## Discovery Summary

### What Exists

| Component | Status | Location |
|-----------|--------|----------|
| `Branch` model | ✅ Implemented | `prisma/schema.prisma:2967` |
| `BranchStaff` junction table | ✅ Implemented | `prisma/schema.prisma:3029` |
| `TenantUser.branchId` | ❌ NOT implemented | Spec says should exist |
| `TenantUser.isCorporate` | ❌ NOT implemented | Spec says should exist |
| `TenantUserContext` type | ✅ Exists | `src/types/index.ts:13` |
| `verifyTenantAccess()` | ✅ Populates tenantUser | `src/middleware/tenantContext.ts:116` |
| `getDataAccessLevel()` | ✅ Returns own/team/all | `src/utils/dataAccess.ts:12` |
| `buildAccessFilter()` | ✅ Builds where clause | `src/utils/dataAccess.ts:33` |
| Branch-scoped filtering | ❌ NOT implemented | Services query all branches |

### Current Access Flow

```
Request → tenantContext() → authenticate() → verifyTenantAccess() → requirePermission()
                                                    ↓
                                         TenantUserContext {
                                           id, roleId, isOwner,
                                           role: { id, name, permissions }
                                         }
```

**Missing in context:** `isCorporate`, `primaryBranchId`, `branchIds[]`

### Existing Patterns

1. **Middleware pattern:** Functions return `async (request, reply) => Promise<void>`, throw errors on failure
2. **Data access pattern:** `getDataAccessLevel()` checks role name, returns `own | team | all`
3. **Filter building:** `buildAccessFilter()` adds tenantId and optionally ownerId
4. **Permission check:** `requirePermission(resource, action)` checks role.permissions JSON

---

## Design Decision

### Option A: Add `isCorporate` to TenantUser (Spec Approach)
- Requires schema migration
- Simple boolean flag check
- Aligns with spec exactly
- **Chosen approach**

### Option B: Infer Corporate from BranchStaff assignments
- No schema change
- User with no branch assignments = corporate
- Could be confusing (unassigned ≠ corporate)
- **Rejected**

### Option C: Special "Corporate" role
- No schema change
- Check role name instead of flag
- Mixes concerns (role permissions vs access scope)
- **Rejected**

---

## Implementation Plan

### Phase 1: Schema & Context Updates

#### 1.1 Add `isCorporate` to TenantUser

**File:** `backend/prisma/schema.prisma`

```prisma
model TenantUser {
  // ... existing fields ...

  // Corporate access flag - users with this flag see ALL branches
  isCorporate Boolean @default(false) @map("is_corporate")

  // ... rest of model
}
```

**Migration:**
```sql
ALTER TABLE tenant_users ADD COLUMN is_corporate BOOLEAN NOT NULL DEFAULT false;
```

#### 1.2 Extend TenantUserContext

**File:** `backend/src/types/index.ts`

```typescript
export interface TenantUserContext {
  id: string;
  roleId: string;
  isOwner: boolean;
  isCorporate: boolean;  // NEW
  primaryBranchId: string | null;  // NEW - from BranchStaff
  branchIds: string[];  // NEW - all assigned branches
  role: {
    id: string;
    name: string;
    permissions: unknown;
  };
}
```

#### 1.3 Update verifyTenantAccess()

**File:** `backend/src/middleware/tenantContext.ts`

Load branch assignments along with tenantUser:

```typescript
export async function verifyTenantAccess(userId: string, tenantId: string) {
  const tenantUser = await prisma.tenantUser.findUnique({
    where: { tenantId_userId: { tenantId, userId } },
    include: { role: true },
  });

  if (!tenantUser) return null;

  // Load branch assignments
  const branchAssignments = await prisma.branchStaff.findMany({
    where: {
      userId,
      branch: { tenantId, deletedAt: null },
    },
    select: {
      branchId: true,
      isPrimary: true,
    },
  });

  const primaryAssignment = branchAssignments.find(a => a.isPrimary);

  return {
    id: tenantUser.id,
    roleId: tenantUser.roleId,
    isOwner: tenantUser.isOwner,
    isCorporate: tenantUser.isCorporate,
    primaryBranchId: primaryAssignment?.branchId ?? null,
    branchIds: branchAssignments.map(a => a.branchId),
    role: {
      id: tenantUser.role.id,
      name: tenantUser.role.name,
      permissions: tenantUser.role.permissions,
    },
  };
}
```

---

### Phase 2: Branch Access Utilities

#### 2.1 Create branchAccess.ts utility

**File:** `backend/src/utils/branchAccess.ts`

```typescript
import type { FastifyRequest } from 'fastify';
import { ForbiddenError } from './errors.js';

/**
 * Check if user has corporate-level access (sees all branches)
 */
export function isCorporateUser(request: FastifyRequest): boolean {
  return request.tenantUser?.isCorporate === true;
}

/**
 * Check if user can access a specific branch
 */
export function canAccessBranch(request: FastifyRequest, branchId: string): boolean {
  if (!request.tenantUser) return false;
  if (request.tenantUser.isCorporate) return true;
  return request.tenantUser.branchIds.includes(branchId);
}

/**
 * Get branchId filter for queries
 * - Corporate users: no filter (see all)
 * - Branch users: filter to their assigned branches
 */
export function getBranchFilter(request: FastifyRequest): { branchId?: string | { in: string[] } } {
  if (!request.tenantUser) return {};
  if (request.tenantUser.isCorporate) return {};

  const branchIds = request.tenantUser.branchIds;
  if (branchIds.length === 0) {
    // User has no branch assignments and is not corporate
    // Return impossible filter to show nothing
    return { branchId: '__NONE__' };
  }
  if (branchIds.length === 1) {
    return { branchId: branchIds[0] };
  }
  return { branchId: { in: branchIds } };
}

/**
 * Build where clause with branch filtering for automotive entities
 */
export function buildBranchAccessFilter(
  request: FastifyRequest,
  additionalFilters: Record<string, unknown> = {}
): Record<string, unknown> {
  const tenantId = request.tenant!.id;
  const branchFilter = getBranchFilter(request);

  return {
    tenantId,
    ...branchFilter,
    ...additionalFilters,
  };
}

/**
 * Require corporate access - middleware
 */
export function requireCorporate() {
  return async (request: FastifyRequest): Promise<void> => {
    if (!request.tenantUser?.isCorporate && !request.tenantUser?.isOwner) {
      throw new ForbiddenError('Corporate access required for this action');
    }
  };
}

/**
 * Require access to a specific branch - middleware factory
 */
export function requireBranchAccess(getBranchId: (request: FastifyRequest) => string) {
  return async (request: FastifyRequest): Promise<void> => {
    const branchId = getBranchId(request);
    if (!canAccessBranch(request, branchId)) {
      throw new ForbiddenError('You do not have access to this branch');
    }
  };
}
```

---

### Phase 3: Update Automotive Services

#### 3.1 Update Vehicle Service

**File:** `backend/src/modules/automotive/vehicle/vehicle.service.ts`

Update `list()` to use branch filtering:

```typescript
import { buildBranchAccessFilter } from '../../../utils/branchAccess.js';

async list(request: FastifyRequest, query: ListVehiclesQuery) {
  const baseFilter = buildBranchAccessFilter(request, {
    deletedAt: null,
    // ... other filters from query
  });

  const vehicles = await prisma.vehicle.findMany({
    where: baseFilter,
    // ...
  });
}
```

#### 3.2 Update Trade-In Service

Same pattern as vehicles.

#### 3.3 Update Branch Service

Branch listing should still show all branches (for dropdowns), but management requires corporate:

```typescript
// List - all users can see branch names (for dropdowns)
async list(request: FastifyRequest) {
  return prisma.branch.findMany({
    where: { tenantId: request.tenant!.id, deletedAt: null },
  });
}

// Create/Update/Delete - require corporate
// Use requireCorporate() middleware on these routes
```

---

### Phase 4: Update Branch Routes

**File:** `backend/src/modules/automotive/branch/branch.routes.ts`

```typescript
import { requireCorporate } from '../../../utils/branchAccess.js';

// List - all authenticated users
fastify.get('/', {
  preHandler: [authenticate, requireTenant, requireAutomotiveFeature],
  handler: branchController.list,
});

// Create - corporate only
fastify.post('/', {
  preHandler: [authenticate, requireTenant, requireAutomotiveFeature, requireCorporate()],
  handler: branchController.create,
});

// Update - corporate only
fastify.patch('/:id', {
  preHandler: [authenticate, requireTenant, requireAutomotiveFeature, requireCorporate()],
  handler: branchController.update,
});

// Delete - corporate only
fastify.delete('/:id', {
  preHandler: [authenticate, requireTenant, requireAutomotiveFeature, requireCorporate()],
  handler: branchController.delete,
});
```

---

### Phase 5: Frontend Updates

#### 5.1 Extend useAutomotiveEnabled hook or create new hook

**File:** `frontend/src/hooks/useBranchAccess.ts`

```typescript
import { useAuthStore } from '@/store/auth';

export function useBranchAccess() {
  const { user } = useAuthStore();

  // This data would need to come from the auth response
  const isCorporate = user?.isCorporate ?? false;
  const primaryBranchId = user?.primaryBranchId ?? null;
  const branchIds = user?.branchIds ?? [];

  return {
    isCorporate,
    primaryBranchId,
    branchIds,
    canManageBranches: isCorporate || user?.role === 'Owner',
    canAccessBranch: (branchId: string) => isCorporate || branchIds.includes(branchId),
  };
}
```

#### 5.2 Update Auth API Response

**File:** `backend/src/modules/auth/auth.service.ts`

Include branch info in login response:

```typescript
// In login response, include:
{
  user: {
    // ... existing fields
    isCorporate: tenantUser.isCorporate,
    primaryBranchId: primaryAssignment?.branchId,
    branchIds: assignments.map(a => a.branchId),
  }
}
```

#### 5.3 Update Branches Page

Conditionally show create/edit/delete buttons based on `canManageBranches`:

```typescript
const { canManageBranches } = useBranchAccess();

// In JSX:
{canManageBranches && (
  <Button onClick={() => setCreateDialogOpen(true)}>
    <Plus className="h-4 w-4 mr-2" />
    Add Branch
  </Button>
)}
```

---

## Files to Change

### Backend

| File | Change |
|------|--------|
| `prisma/schema.prisma` | Add `isCorporate` to TenantUser |
| `src/types/index.ts` | Extend TenantUserContext |
| `src/middleware/tenantContext.ts` | Load branch assignments in verifyTenantAccess |
| `src/utils/branchAccess.ts` | **NEW** - Branch access utilities |
| `src/modules/automotive/branch/branch.routes.ts` | Add requireCorporate to management routes |
| `src/modules/automotive/vehicle/vehicle.service.ts` | Add branch filtering |
| `src/modules/automotive/trade-in/trade-in.service.ts` | Add branch filtering |
| `src/modules/auth/auth.service.ts` | Include branch info in login response |

### Frontend

| File | Change |
|------|--------|
| `src/hooks/useBranchAccess.ts` | **NEW** - Branch access hook |
| `src/store/auth.ts` | Store branch info from login |
| `src/types/auth.ts` | Add branch fields to user type |
| `src/pages/Branches.tsx` | Conditionally show management UI |
| `src/pages/Vehicles.tsx` | Branch filtering (if not already done by API) |
| `src/pages/TradeIns.tsx` | Branch filtering (if not already done by API) |

---

## Migration Strategy

1. **Add column with default:** `isCorporate` defaults to `false`
2. **Set existing owners as corporate:** Update existing tenant owners to `isCorporate = true`
3. **No breaking changes:** Users without branch assignments still work (see nothing until assigned)

```sql
-- Migration
ALTER TABLE tenant_users ADD COLUMN is_corporate BOOLEAN NOT NULL DEFAULT false;

-- Post-migration: Set owners as corporate
UPDATE tenant_users SET is_corporate = true WHERE is_owner = true;
```

---

## Testing Strategy

1. **Unit tests:** branchAccess.ts utilities
2. **Integration tests:**
   - Corporate user sees all branches
   - Non-corporate user only sees assigned branches
   - Non-corporate cannot create/update/delete branches
3. **E2E tests:**
   - Login as corporate → see all data
   - Login as branch user → see filtered data
   - Branch management permissions

---

## Verification Checklist

- [x] Schema migration runs without errors
- [x] TenantUserContext includes new fields
- [x] verifyTenantAccess loads branch assignments
- [x] Corporate users see all branches/vehicles/trade-ins
- [x] Branch users only see their assigned data
- [x] Branch create/update/delete requires corporate
- [x] Frontend shows/hides management UI correctly
- [x] Login response includes branch info
- [x] TypeScript compiles without errors (frontend)
- [ ] Build succeeds (backend has pre-existing errors)

---

## Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| Breaking existing users | Default `isCorporate = false`, set owners as corporate |
| Performance impact of loading branch assignments | Single query with select, cached in request context |
| Complex filtering logic | Centralized in branchAccess.ts utility |
| Frontend/backend type mismatch | Shared types via API contract |

---

## Execution Order

1. **Schema migration** (isCorporate field)
2. **Backend utilities** (branchAccess.ts)
3. **Update verifyTenantAccess** (load branch info)
4. **Update branch routes** (requireCorporate)
5. **Update vehicle/trade-in services** (branch filtering)
6. **Update auth response** (include branch info)
7. **Frontend hook** (useBranchAccess)
8. **Frontend pages** (conditional UI)
9. **Testing & verification**

---

*Created: 2026-01-22*
*Completed: 2026-01-22*
*Estimated Tasks: 15-20*
*Actual Tasks: 12*
*Dependencies: None (builds on existing infrastructure)*
