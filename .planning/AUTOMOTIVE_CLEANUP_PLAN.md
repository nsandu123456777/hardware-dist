# Automotive Platform Cleanup Plan

**Created:** February 2026
**Purpose:** Remove all CRM vs Automotive separation logic - this is purely an automotive platform now.

---

## Executive Summary

The codebase contains remnants of a feature flag system that was designed to allow tenants to enable/disable "automotive mode". Since this is now **purely an automotive platform**, all this conditional logic should be removed. Every tenant is automotive by default.

---

## Current State

### Feature Flag System (TO BE REMOVED)

The system currently uses `featureFlags.automotive.enabled` on the Tenant model to gate automotive features:

```typescript
// Current pattern - tenant.featureFlags structure
{
  automotive: {
    enabled: boolean,        // Master toggle
    enabledAt?: string,      // ISO date
    enabledBy?: string,      // User ID
    modules: {
      inventory: boolean,    // Vehicle management
      service: boolean,      // Service jobs
      tradeIn: boolean,      // Trade-in processing
      fi: boolean            // F&I products
    }
  }
}
```

### Files Involved

| Category | File Count | Key Files |
|----------|------------|-----------|
| Backend Feature Flags | 4 | types.ts, feature-flags.ts, middleware, provisioning |
| Backend Routes | 1 | automotive.routes.ts |
| Frontend Context | 2 | BranchContext.tsx, Sidebar.tsx |
| Database Schema | 1 | schema.prisma |
| Documentation | 2 | AUTOMOTIVE_SEPARATION_CONTEXT.md, Notion |

---

## Cleanup Tasks

### Phase 1: Backend - Remove Feature Flag System

#### Task 1.1: Remove Feature Flag Utilities
**File:** `backend/src/modules/automotive/utils/feature-flags.ts`
**Action:** DELETE entire file

**Current content to remove:**
```typescript
export interface AutomotiveFeatureFlags { ... }
export function isAutomotiveEnabled(tenant: { featureFlags?: unknown }): boolean
export function isAutomotiveModuleEnabled(tenant, module): boolean
export function getAutomotiveFlags(tenant): AutomotiveFeatureFlags | null
export function buildAutomotiveFlags(enabled, enabledBy, modules): AutomotiveFeatureFlags
```

#### Task 1.2: Remove Feature Flag Types
**File:** `backend/src/modules/automotive/types.ts`
**Action:** DELETE entire file (only contains AutomotiveFeatureFlags type)

#### Task 1.3: Remove Feature Gate Middleware
**File:** `backend/src/modules/automotive/middleware/requireAutomotiveFeature.ts`
**Action:** DELETE entire file

**Current content (30 lines):**
```typescript
export function requireAutomotiveFeature(module?: AutomotiveModule) {
  return async function (request: FastifyRequest, _reply: FastifyReply) {
    const tenant = request.tenant;
    if (!tenant) {
      throw new NotFoundError('Route', 'automotive');
    }
    const featureFlags = tenant.featureFlags as AutomotiveFeatureFlags | null;
    if (!featureFlags?.automotive?.enabled) {
      throw new NotFoundError('Route', 'automotive');
    }
    if (module && !featureFlags.automotive.modules?.[module]) {
      throw new NotFoundError('Route', `automotive/${module}`);
    }
  };
}
```

#### Task 1.4: Update Automotive Index Exports
**File:** `backend/src/modules/automotive/index.ts`
**Action:** EDIT - Remove feature flag exports

**Before:**
```typescript
export * from './types.js';
export * from './utils/feature-flags.js';
export { requireAutomotiveFeature } from './middleware/requireAutomotiveFeature.js';
```

**After:**
```typescript
// Automotive module - no exports needed (routes handle everything)
export {};
```

Or delete the file entirely if nothing else needs to be exported.

#### Task 1.5: Simplify Route Registration
**File:** `backend/src/modules/automotive/automotive.routes.ts`
**Action:** EDIT - Remove requireAutomotiveFeature hook

**Before (lines 23-35):**
```typescript
export default async function automotiveRoutes(app: FastifyInstance) {
  // Register provisioning routes SEPARATELY (no automotive feature check)
  await app.register(async (provisioningApp) => {
    provisioningApp.addHook('preHandler', authenticate);
    provisioningApp.addHook('preHandler', requireTenant);
    await provisioningApp.register(provisioningRoutes, { prefix: '/provisioning' });
  }, { prefix: '' });

  // Apply automotive feature check to ALL other routes
  app.addHook('preHandler', authenticate);
  app.addHook('preHandler', requireTenant);
  app.addHook('preHandler', requireAutomotiveFeature());  // <-- REMOVE THIS LINE

  // Register all automotive sub-routes
  await app.register(branchRoutes, { prefix: '/branches' });
  // ...
}
```

**After:**
```typescript
export default async function automotiveRoutes(app: FastifyInstance) {
  // All routes require authentication and tenant context
  app.addHook('preHandler', authenticate);
  app.addHook('preHandler', requireTenant);

  // Register all automotive sub-routes
  await app.register(provisioningRoutes, { prefix: '/provisioning' });
  await app.register(branchRoutes, { prefix: '/branches' });
  // ...
}
```

Also remove the import:
```typescript
// REMOVE THIS IMPORT
import { requireAutomotiveFeature } from './middleware/requireAutomotiveFeature.js';
```

#### Task 1.6: Simplify Provisioning Service
**File:** `backend/src/modules/automotive/provisioning/provisioning.service.ts`
**Action:** EDIT - Remove enable/disable feature flag logic

**Methods to REMOVE:**
- `enableAutomotive()` - No longer needed, automotive is always enabled
- `disableAutomotive()` - Cannot disable automotive
- `updateModuleFlags()` - No module-level flags

**Methods to KEEP (but simplify):**
- `getProvisioningStatus()` - Useful for checking if branch/pipeline setup is complete
- `repairProvisioning()` - Useful for fixing missing infrastructure
- `ensureDefaultBranch()` - Creates default branch for new tenants
- `ensureAutomotivePipeline()` - Creates vehicle sales pipeline

**Simplification:**
- Remove all `featureFlags` updates from these methods
- Focus on infrastructure setup (branches, pipelines, stages)

#### Task 1.7: Simplify Provisioning Routes
**File:** `backend/src/modules/automotive/provisioning/provisioning.routes.ts`
**Action:** EDIT - Remove enable/disable endpoints

**Endpoints to REMOVE:**
- `POST /provisioning/enable` - No longer needed
- `POST /provisioning/disable` - No longer needed
- `PATCH /provisioning/modules` - No module flags

**Endpoints to KEEP:**
- `GET /provisioning/status` - Check setup status
- `POST /provisioning/repair` - Fix missing infrastructure

#### Task 1.8: Update Provisioning Schema
**File:** `backend/src/modules/automotive/provisioning/provisioning.schema.ts`
**Action:** EDIT - Remove enable/disable schemas

**Remove:**
- `enableAutomotiveSchema`
- `disableAutomotiveSchema`
- `updateModuleFlagsSchema`
- Any response schemas for these endpoints

---

### Phase 2: Backend - Clean Up References

#### Task 2.1: Auth Service Import Cleanup
**File:** `backend/src/modules/auth/auth.service.ts`
**Action:** Verify no feature flag imports remain

Check line 38 area for:
```typescript
import { DIRECTOR_POSITION_LEVEL } from '../automotive/constants.js';
```
This import is fine - it's for position levels, not feature flags.

#### Task 2.2: Search and Remove Feature Flag References
**Action:** Search entire backend for these patterns and remove/update:

```bash
# Search patterns
grep -r "isAutomotiveEnabled" backend/src/
grep -r "isAutomotiveModuleEnabled" backend/src/
grep -r "requireAutomotiveFeature" backend/src/
grep -r "AutomotiveFeatureFlags" backend/src/
grep -r "featureFlags.*automotive" backend/src/
grep -r "automotive.*enabled" backend/src/
```

#### Task 2.3: Update Middleware Cache Types
**File:** `backend/src/utils/middleware-cache.ts`
**Action:** REVIEW - May need to update PartialTenant type

**Current:**
```typescript
export type PartialTenant = Pick<
  Tenant,
  'id' | 'slug' | 'customDomain' | 'name' | 'type' | 'isActive' | 'settings' | 'featureFlags'
>;
```

**Decision:** Keep `featureFlags` in type for now - it may be used for other non-automotive flags in future. Just ensure automotive-specific flag logic is removed.

---

### Phase 3: Frontend - Remove Conditional Logic

#### Task 3.1: Simplify BranchContext
**File:** `frontend/src/contexts/BranchContext.tsx`
**Action:** EDIT - Remove automotive enabled check

**Before (lines ~15-25):**
```typescript
export function BranchProvider({ children }: { children: ReactNode }) {
  const user = useAuthStore((state) => state.user);
  const currentTenant = useAuthStore((state) => state.currentTenant);

  // Check if automotive is enabled
  const featureFlags = currentTenant?.featureFlags as any;
  const automotiveEnabled = featureFlags?.automotive?.enabled === true;

  // Only fetch branches if automotive enabled
  const { data: branches = [], isLoading } = useUserBranches(user?.id || '', {
    enabled: automotiveEnabled && !!user?.id,
  });

  const isCorporateUser = automotiveEnabled && (isCorporate || isOwner);
```

**After:**
```typescript
export function BranchProvider({ children }: { children: ReactNode }) {
  const user = useAuthStore((state) => state.user);
  const currentTenant = useAuthStore((state) => state.currentTenant);

  // Always fetch branches - this is an automotive platform
  const { data: branches = [], isLoading } = useUserBranches(user?.id || '', {
    enabled: !!user?.id,
  });

  const isCorporateUser = isCorporate || isOwner;
```

**Remove:**
- `featureFlags` variable
- `automotiveEnabled` variable
- All conditional checks based on `automotiveEnabled`

#### Task 3.2: Clean Up Sidebar Comments
**File:** `frontend/src/components/layout/Sidebar.tsx`
**Action:** EDIT - Update comments that reference CRM vs Automotive

**Find and update comments like:**
```typescript
// "Context section - Branches for automotive staff, Workspaces for others"
// "shouldShowBranchContext ? (hasMultipleBranches ? 'Branches' : 'Branch') : 'Workspaces'"
```

**Update to:**
```typescript
// Context section - Branch display for staff, all branches for corporate/owner
```

#### Task 3.3: Search and Remove Frontend Feature Flag References
**Action:** Search entire frontend for these patterns:

```bash
grep -r "automotiveEnabled" frontend/src/
grep -r "automotive.*enabled" frontend/src/
grep -r "featureFlags.*automotive" frontend/src/
grep -r "isAutomotive" frontend/src/
```

---

### Phase 4: Database Schema

#### Task 4.1: Evaluate featureFlags Field
**File:** `backend/prisma/schema.prisma`
**Line:** 21

**Current:**
```prisma
model Tenant {
  // ...
  featureFlags Json @default("{}")
  // ...
}
```

**Decision:** KEEP the field but repurpose

**Rationale:**
- May be useful for other feature flags (beta features, A/B tests, etc.)
- Removing requires migration
- No harm in keeping empty JSON field

**Alternative:** If you want to remove it entirely:
1. Create migration: `npx prisma migrate dev --name remove_feature_flags`
2. Remove the field from schema
3. Update all code that references `tenant.featureFlags`

#### Task 4.2: Clean Up Existing Data
**Action:** Create a one-time migration or script to clear automotive flags from existing tenants

```sql
-- Clear automotive feature flags from all tenants
UPDATE "Tenant"
SET "featureFlags" = '{}'::jsonb
WHERE "featureFlags" ? 'automotive';
```

Or in Prisma:
```typescript
await prisma.tenant.updateMany({
  where: {
    featureFlags: {
      path: ['automotive'],
      not: Prisma.JsonNull
    }
  },
  data: {
    featureFlags: {}
  }
});
```

---

### Phase 5: Documentation Cleanup

#### Task 5.1: Archive Separation Context Doc
**File:** `AUTOMOTIVE_SEPARATION_CONTEXT.md`
**Action:** DELETE or move to `.archive/`

This document describes the CRM vs Automotive separation which is no longer relevant.

#### Task 5.2: Update CLAUDE.md
**File:** `CLAUDE.md`
**Action:** EDIT - Remove any references to feature flags or CRM vs Automotive

Search for and update/remove:
- References to "Core CRM"
- References to feature flags for automotive
- Any conditional automotive logic descriptions

#### Task 5.3: Update Notion Documentation
**Action:** Update the following Notion pages:

1. **Modules page** - Remove "Core CRM" vs "Automotive" categorization
2. **Architecture page** - Remove feature flag system description
3. **Development page** - Remove any feature flag setup instructions

---

### Phase 6: Testing

#### Task 6.1: Run Full Test Suite
```bash
cd backend && npm run test
cd frontend && npm run test
```

#### Task 6.2: Manual Verification Checklist

- [ ] Backend starts without errors
- [ ] Frontend starts without errors
- [ ] Can create new tenant (auto-provisions automotive infrastructure)
- [ ] Branches page loads
- [ ] Vehicles page loads
- [ ] Trade-ins page loads
- [ ] Test drives page loads
- [ ] F&I products page loads
- [ ] Branch context works in sidebar
- [ ] Corporate users see all branches
- [ ] Staff users see assigned branches

#### Task 6.3: TypeScript Compilation
```bash
cd backend && npm run typecheck
cd frontend && npm run typecheck
```

---

## File Checklist

### Files to DELETE

| File | Reason |
|------|--------|
| `backend/src/modules/automotive/utils/feature-flags.ts` | Feature flag utilities no longer needed |
| `backend/src/modules/automotive/types.ts` | Only contains AutomotiveFeatureFlags type |
| `backend/src/modules/automotive/middleware/requireAutomotiveFeature.ts` | Feature gate middleware no longer needed |
| `AUTOMOTIVE_SEPARATION_CONTEXT.md` | Outdated separation documentation |

### Files to EDIT

| File | Changes |
|------|---------|
| `backend/src/modules/automotive/index.ts` | Remove feature flag exports |
| `backend/src/modules/automotive/automotive.routes.ts` | Remove requireAutomotiveFeature hook and import |
| `backend/src/modules/automotive/provisioning/provisioning.service.ts` | Remove enable/disable methods, simplify |
| `backend/src/modules/automotive/provisioning/provisioning.routes.ts` | Remove enable/disable endpoints |
| `backend/src/modules/automotive/provisioning/provisioning.schema.ts` | Remove enable/disable schemas |
| `frontend/src/contexts/BranchContext.tsx` | Remove automotiveEnabled checks |
| `frontend/src/components/layout/Sidebar.tsx` | Update comments |

### Files to VERIFY (may have references)

| File | Check For |
|------|-----------|
| `backend/src/modules/auth/auth.service.ts` | Feature flag imports |
| `backend/src/modules/tenants/tenant.service.ts` | Feature flag handling |
| `backend/src/utils/middleware-cache.ts` | PartialTenant type |
| `frontend/src/types/api.ts` | Tenant.featureFlags type |

---

## Execution Order

1. **Phase 1** - Backend feature flag removal (most critical)
2. **Phase 2** - Backend reference cleanup
3. **Phase 3** - Frontend conditional logic removal
4. **Phase 4** - Database cleanup (optional, low priority)
5. **Phase 5** - Documentation updates
6. **Phase 6** - Testing and verification

---

## Rollback Plan

If issues are discovered after cleanup:

1. **Git tag before starting:** `git tag pre-automotive-cleanup`
2. **Revert if needed:** `git revert HEAD~N` or `git reset --hard pre-automotive-cleanup`

---

## Post-Cleanup State

After cleanup, the codebase will:

1. **No longer have** feature flag checks for automotive
2. **Always provision** automotive infrastructure for new tenants
3. **Always show** automotive navigation items
4. **Always fetch** branches in BranchContext
5. **Treat every tenant** as an automotive dealership

The `featureFlags` JSON field on Tenant can remain for future non-automotive feature flags.

---

## Questions for Clarification

1. **Provisioning on tenant creation:** Should new tenants automatically get a default branch and vehicle sales pipeline created? (Current behavior requires calling `/provisioning/enable`)

2. **featureFlags field:** Keep for potential future use, or remove entirely?

3. **Module-level flags:** Were `inventory`, `service`, `tradeIn`, `fi` module flags ever used? Can we assume all modules are always enabled?

---

*Plan created: February 2026*
*Estimated effort: 2-4 hours*
*Risk level: Medium (touches auth/routing)*
