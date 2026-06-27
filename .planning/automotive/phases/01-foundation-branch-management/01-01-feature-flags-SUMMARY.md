---
phase: 01
plan: 01-01
subsystem: automotive/foundation
tags: [feature-flags, middleware, authentication, typescript]

# Dependency graph
requires: []  # First plan in automotive project
provides:
  - automotive-feature-flags
  - automotive-middleware
  - automotive-routes-foundation
affects:
  - 01-02  # Branch management will use automotive feature flags

# Tech tracking
tech-stack:
  added: []  # Uses existing Fastify, TypeScript
  patterns:
    - Feature flag middleware pattern
    - Module-level feature toggles
    - 404-based feature hiding

# File tracking
key-files:
  created:
    - backend/src/modules/automotive/types.ts
    - backend/src/modules/automotive/middleware/requireAutomotiveFeature.ts
    - backend/src/modules/automotive/utils/feature-flags.ts
    - backend/src/modules/automotive/automotive.routes.ts
    - backend/src/modules/automotive/index.ts
    - backend/src/modules/automotive/middleware/__tests__/requireAutomotiveFeature.test.ts
    - backend/src/modules/automotive/__tests__/automotive.routes.test.ts
  modified:
    - backend/src/app.ts
    - backend/tests/helpers/test-server.ts

# Decisions
decisions:
  - decision: Use 404 (not 403) for non-automotive tenants
    rationale: Hides feature existence from tenants without automotive enabled
    alternatives: 403 Forbidden (reveals feature exists)
  - decision: Module-level flags (inventory, service, tradeIn, fi)
    rationale: Allows granular control of automotive features per tenant
    alternatives: All-or-nothing automotive flag
  - decision: Middleware factory pattern
    rationale: Supports optional module-specific checks via parameter
    alternatives: Separate middleware functions per module

# Metrics
duration: 9.9 min
completed: 2026-01-21
---

# Phase 01 Plan 01-01: Feature Flag Middleware and Tenant Setup Summary

**One-liner:** Feature flag system isolating automotive features via tenant.featureFlags with 404-based hiding and module-level toggles

## What Was Built

Created the foundation for automotive CRM features with a feature flag system that:
- Defines automotive feature flags in `Tenant.featureFlags` JSON
- Provides middleware to return 404 for non-automotive tenants
- Supports module-level flags (inventory, service, tradeIn, fi)
- Establishes `/automotive/*` routes infrastructure

## Files Created

| File | Purpose | Lines |
|------|---------|-------|
| `backend/src/modules/automotive/types.ts` | AutomotiveFeatureFlags interface | 15 |
| `backend/src/modules/automotive/middleware/requireAutomotiveFeature.ts` | Feature check middleware | 29 |
| `backend/src/modules/automotive/utils/feature-flags.ts` | Helper functions | 38 |
| `backend/src/modules/automotive/automotive.routes.ts` | Routes entry point | 19 |
| `backend/src/modules/automotive/index.ts` | Module exports | 8 |
| `backend/src/modules/automotive/middleware/__tests__/requireAutomotiveFeature.test.ts` | Unit tests | 256 |
| `backend/src/modules/automotive/__tests__/automotive.routes.test.ts` | Integration tests | 295 |

**Total:** 660 lines

## Files Modified

- `backend/src/app.ts`: Imported and registered automotive routes at `/automotive`
- `backend/tests/helpers/test-server.ts`: Added automotive routes to test server

## Key Implementation Details

### Feature Flag Structure

```typescript
interface AutomotiveFeatureFlags {
  automotive: {
    enabled: boolean;
    enabledAt?: string;
    enabledBy?: string;
    modules: {
      inventory: boolean;   // Vehicle management
      service: boolean;     // Service jobs
      tradeIn: boolean;     // Trade-in processing
      fi: boolean;          // F&I products
    };
  };
}
```

### Middleware Pattern

```typescript
// Apply to all automotive routes
app.addHook('preHandler', requireAutomotiveFeature());

// Apply with module-specific check
app.addHook('preHandler', requireAutomotiveFeature('inventory'));
```

Returns `NotFoundError` (404) instead of `ForbiddenError` (403) to hide feature existence from non-automotive tenants.

### Helper Functions

- `isAutomotiveEnabled(tenant)`: Check if automotive enabled
- `isAutomotiveModuleEnabled(tenant, module)`: Check specific module
- `getAutomotiveFlags(tenant)`: Retrieve automotive config
- `buildAutomotiveFlags(enabled, enabledBy, modules)`: Construct flags with defaults

## Test Coverage

**Unit Tests (11):**
- Middleware throws 404 when tenant missing
- Middleware throws 404 when automotive disabled
- Middleware passes when automotive enabled
- Module-level flag checking for all 4 modules
- Edge cases: missing/partial modules object

**Integration Tests (6):**
- Returns 404 for non-automotive tenants
- Returns 404 when automotive.enabled is false
- Returns 200 when automotive enabled
- Works with partial module enablement
- Verifies middleware stack (authenticate, requireTenant, requireAutomotiveFeature)

All 17 tests passing.

## Commits

| Hash | Message |
|------|---------|
| 5b435750 | feat(01-01): define automotive feature flag types |
| 4b9ae2fb | feat(01-01): create feature flag middleware |
| 74656c84 | feat(01-01): create feature flag helper functions |
| 8eef9a2f | feat(01-01): create automotive routes entry point |
| 52cca466 | feat(01-01): register automotive routes in app |
| 68eb3fed | feat(01-01): create automotive module index |
| da0b0d89 | test(01-01): add unit tests for requireAutomotiveFeature middleware |
| c162e3be | test(01-01): add integration tests for automotive routes |

## Deviations from Plan

None - plan executed exactly as written.

## Next Phase Readiness

**Ready for 01-02 (Branch Management):**
- Feature flag infrastructure complete
- Automotive routes foundation established
- `/automotive/health` endpoint operational
- Module-level flags available for branch-specific features

**No blockers identified.**

## Usage Example

```typescript
// Enable automotive for tenant
const flags = buildAutomotiveFlags(true, 'user-123', {
  inventory: true,
  service: true,
  tradeIn: false,  // Not enabled yet
  fi: false,
});

await prisma.tenant.update({
  where: { id: tenantId },
  data: { featureFlags: flags },
});

// Now tenant can access /v1/automotive/health
// GET /v1/automotive/health → 200 { status: 'ok', module: 'automotive' }
```

## Performance Notes

- Middleware check is O(1) - simple flag lookup
- No database queries in middleware (uses request.tenant from tenantContext)
- Middleware factory pattern allows zero overhead when module param not provided

## Documentation

Health endpoint available at:
- `/v1/automotive/health` (versioned)
- `/automotive/health` (legacy fallback)

Returns 404 for:
- Missing tenant
- Tenant without featureFlags
- automotive.enabled = false
- Module disabled (when checking specific module)

Returns 200 with `{ status: 'ok', module: 'automotive' }` for enabled tenants.
