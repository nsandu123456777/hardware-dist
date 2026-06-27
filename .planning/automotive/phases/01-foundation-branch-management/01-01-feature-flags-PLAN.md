# Plan 01-01: Feature Flag Middleware and Tenant Setup

> ⚠️ **CRITICAL MISSING REQUIREMENT IN THIS PLAN**
>
> This plan does NOT include a critical task: updating authentication response types
> to return `featureFlags` to the frontend. This omission caused CRITICAL-01 bug
> where automotive features were completely broken.
>
> **Missing task that should have been included:**
> - Add `featureFlags` to `TenantResponse` interface in `auth.schema.ts`
> - Update `toTenantResponse()` in `auth.service.ts` to return `featureFlags`
> - Add `featureFlags` to frontend `Tenant` interface in `types/api.ts`
>
> This was fixed in Phase 02.2-01 (Critical Auth Fixes).
>
> See `.planning/automotive/API_PATTERNS.md` for correct patterns.

## Objective

Create the feature flag system that isolates automotive features from non-automotive tenants. All `/automotive/*` routes will return 404 for tenants without automotive enabled.

## Requirements Addressed

- **AUTO-03.1**: Tenant feature flags - `Tenant.featureFlags` JSON includes automotive config
- **AUTO-03.2**: Middleware check - `requireAutomotiveFeature` middleware for all /automotive routes
- **AUTO-03.3**: 404 for non-automotive - Non-automotive tenants get 404 (not 403)
- **AUTO-03.6**: Module-level flags - Individual modules can be enabled/disabled

## Tasks

### 1. Define Feature Flag Types
**File:** `backend/src/modules/automotive/types.ts`

```typescript
export interface AutomotiveFeatureFlags {
  automotive: {
    enabled: boolean;
    enabledAt?: string;     // ISO date
    enabledBy?: string;     // User ID
    modules: {
      inventory: boolean;   // Vehicle management
      service: boolean;     // Service jobs
      tradeIn: boolean;     // Trade-in processing
      fi: boolean;          // F&I products
    };
  };
}

export type AutomotiveModule = 'inventory' | 'service' | 'tradeIn' | 'fi';
```

**Acceptance:** Types compile, exported correctly

---

### 2. Create Feature Flag Middleware
**File:** `backend/src/modules/automotive/middleware/requireAutomotiveFeature.ts`

```typescript
import type { FastifyRequest, FastifyReply } from 'fastify';
import { NotFoundError } from '../../../utils/errors.js';
import type { AutomotiveFeatureFlags, AutomotiveModule } from '../types.js';

/**
 * Middleware that checks if automotive feature is enabled for tenant.
 * Returns 404 (not 403) to hide feature existence from non-automotive tenants.
 */
export function requireAutomotiveFeature(module?: AutomotiveModule) {
  return async function (request: FastifyRequest, _reply: FastifyReply) {
    const tenant = request.tenant;

    if (!tenant) {
      throw new NotFoundError('Route', 'automotive');
    }

    const featureFlags = tenant.featureFlags as AutomotiveFeatureFlags | null;

    // Check if automotive is enabled
    if (!featureFlags?.automotive?.enabled) {
      throw new NotFoundError('Route', 'automotive');
    }

    // If specific module required, check module flag
    if (module && !featureFlags.automotive.modules?.[module]) {
      throw new NotFoundError('Route', `automotive/${module}`);
    }
  };
}
```

**Acceptance:** Middleware throws 404 for disabled tenants, passes for enabled

---

### 3. Create Feature Flag Helper Functions
**File:** `backend/src/modules/automotive/utils/feature-flags.ts`

```typescript
import type { Tenant } from '@prisma/client';
import type { AutomotiveFeatureFlags, AutomotiveModule } from '../types.js';

export function isAutomotiveEnabled(tenant: Tenant): boolean {
  const flags = tenant.featureFlags as AutomotiveFeatureFlags | null;
  return flags?.automotive?.enabled === true;
}

export function isAutomotiveModuleEnabled(tenant: Tenant, module: AutomotiveModule): boolean {
  const flags = tenant.featureFlags as AutomotiveFeatureFlags | null;
  if (!flags?.automotive?.enabled) return false;
  return flags.automotive.modules?.[module] === true;
}

export function getAutomotiveFlags(tenant: Tenant): AutomotiveFeatureFlags['automotive'] | null {
  const flags = tenant.featureFlags as AutomotiveFeatureFlags | null;
  return flags?.automotive ?? null;
}

export function buildAutomotiveFlags(
  enabled: boolean,
  enabledBy?: string,
  modules?: Partial<AutomotiveFeatureFlags['automotive']['modules']>
): AutomotiveFeatureFlags {
  return {
    automotive: {
      enabled,
      enabledAt: enabled ? new Date().toISOString() : undefined,
      enabledBy: enabled ? enabledBy : undefined,
      modules: {
        inventory: modules?.inventory ?? enabled,
        service: modules?.service ?? enabled,
        tradeIn: modules?.tradeIn ?? enabled,
        fi: modules?.fi ?? enabled,
      },
    },
  };
}
```

**Acceptance:** Helper functions return correct values for various flag states

---

### 4. Create Automotive Routes Entry Point
**File:** `backend/src/modules/automotive/automotive.routes.ts`

```typescript
import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/authenticate.js';
import { requireTenant } from '../../middleware/requireTenant.js';
import { requireAutomotiveFeature } from './middleware/requireAutomotiveFeature.js';

export default async function automotiveRoutes(app: FastifyInstance) {
  // Apply automotive feature check to all routes in this plugin
  app.addHook('preHandler', authenticate);
  app.addHook('preHandler', requireTenant);
  app.addHook('preHandler', requireAutomotiveFeature());

  // Health check endpoint for automotive module
  app.get('/health', async (request, reply) => {
    return { status: 'ok', module: 'automotive' };
  });

  // Branch routes will be registered here in 01-02
  // await app.register(branchRoutes, { prefix: '/branches' });
}
```

**Acceptance:** `/automotive/health` returns 200 for automotive tenants, 404 for others

---

### 5. Register Automotive Routes in App
**File:** `backend/src/app.ts` (modify)

Add import and register:
```typescript
import automotiveRoutes from './modules/automotive/automotive.routes.js';

// In buildApp(), add after other route registrations:
await registerVersionedRoutesWithLegacy(app, automotiveRoutes, '/automotive');
```

**Acceptance:** Routes registered at `/v1/automotive/*`

---

### 6. Create Module Index
**File:** `backend/src/modules/automotive/index.ts`

```typescript
// Export types
export * from './types.js';

// Export utilities
export * from './utils/feature-flags.js';

// Export middleware
export { requireAutomotiveFeature } from './middleware/requireAutomotiveFeature.js';
```

**Acceptance:** All exports available from module index

---

### 7. Write Unit Tests for Middleware
**File:** `backend/src/modules/automotive/middleware/__tests__/requireAutomotiveFeature.test.ts`

Test cases:
- Returns 404 when tenant has no feature flags
- Returns 404 when automotive.enabled is false
- Passes when automotive.enabled is true
- Returns 404 when specific module is disabled
- Passes when specific module is enabled

**Acceptance:** All test cases pass

---

### 8. Write Integration Tests
**File:** `backend/src/modules/automotive/__tests__/automotive.routes.test.ts`

Test cases:
- GET /v1/automotive/health returns 404 for non-automotive tenant
- GET /v1/automotive/health returns 200 for automotive tenant
- Module-level flag blocking works

**Acceptance:** Integration tests pass

---

## Files Created/Modified

| File | Action | Purpose |
|------|--------|---------|
| `backend/src/modules/automotive/types.ts` | Create | Feature flag types |
| `backend/src/modules/automotive/middleware/requireAutomotiveFeature.ts` | Create | Feature check middleware |
| `backend/src/modules/automotive/utils/feature-flags.ts` | Create | Helper functions |
| `backend/src/modules/automotive/automotive.routes.ts` | Create | Route entry point |
| `backend/src/modules/automotive/index.ts` | Create | Module exports |
| `backend/src/app.ts` | Modify | Register routes |
| `backend/src/modules/automotive/middleware/__tests__/requireAutomotiveFeature.test.ts` | Create | Unit tests |
| `backend/src/modules/automotive/__tests__/automotive.routes.test.ts` | Create | Integration tests |

## Verification

```bash
# Run tests
npm test -- --grep "automotive"

# Manual verification
# 1. Create test tenant without automotive flag
# 2. GET /v1/automotive/health → expect 404
# 3. Enable automotive flag on tenant
# 4. GET /v1/automotive/health → expect 200
```

## Definition of Done

- [ ] All 8 tasks completed
- [ ] Unit tests passing
- [ ] Integration tests passing
- [ ] No TypeScript errors
- [ ] Code follows existing patterns

---

*Plan: 01-01*
*Phase: 1 - Foundation & Branch Management*
*Estimated tasks: 8*
