# Plan 01-05: Tenant Provisioning for Automotive

## Objective

Create the provisioning logic that sets up an automotive tenant when the feature is enabled, including default branch, automotive pipeline, and initial configuration.

## Requirements Addressed

- **AUTO-20.1**: Enable automotive flag - Set featureFlags.automotive.enabled
- **AUTO-20.2**: Create default branch - "Main Branch" created on enable
- **AUTO-20.3**: Create automotive pipeline - Default sales pipeline with stages

## Dependencies

- **01-01**: Feature flag types and utilities
- **01-02**: Branch entity must exist

## Tasks

### 1. Create Automotive Provisioning Service
**File:** `backend/src/modules/automotive/provisioning/provisioning.service.ts`

```typescript
import type { FastifyRequest } from 'fastify';
import { prisma } from '../../../config/index.js';
import { BadRequestError } from '../../../utils/errors.js';
import { logger } from '../../../utils/logger.js';
import { buildAutomotiveFlags, isAutomotiveEnabled } from '../utils/feature-flags.js';
import type { AutomotiveFeatureFlags } from '../types.js';

interface EnableAutomotiveOptions {
  defaultBranchName?: string;
  defaultBranchCode?: string;
  createPipeline?: boolean;
  modules?: Partial<AutomotiveFeatureFlags['automotive']['modules']>;
}

const DEFAULT_AUTOMOTIVE_PIPELINE_STAGES = [
  { name: 'Lead', probability: 10, order: 1 },
  { name: 'Test Drive', probability: 25, order: 2 },
  { name: 'Negotiation', probability: 40, order: 3 },
  { name: 'Trade-In', probability: 50, order: 4 },
  { name: 'Financing', probability: 70, order: 5 },
  { name: 'Finalization', probability: 85, order: 6 },
  { name: 'Delivery', probability: 95, order: 7 },
];

export class AutomotiveProvisioningService {
  /**
   * Enable automotive features for a tenant
   */
  async enableAutomotive(
    request: FastifyRequest,
    options: EnableAutomotiveOptions = {}
  ): Promise<{ branch: any; pipeline: any | null }> {
    const tenantId = request.tenant!.id;
    const userId = request.userId!;
    const tenant = request.tenant!;

    // Check if already enabled
    if (isAutomotiveEnabled(tenant)) {
      throw new BadRequestError('Automotive features are already enabled for this tenant');
    }

    const {
      defaultBranchName = 'Main Branch',
      defaultBranchCode = 'MAIN',
      createPipeline = true,
      modules,
    } = options;

    logger.info({ tenantId, userId }, 'Enabling automotive features for tenant');

    // Use transaction to ensure atomicity
    const result = await prisma.$transaction(async (tx) => {
      // 1. Update tenant feature flags
      const newFlags = buildAutomotiveFlags(true, userId, modules);
      const existingFlags = (tenant.featureFlags as Record<string, unknown>) || {};

      await tx.tenant.update({
        where: { id: tenantId },
        data: {
          featureFlags: {
            ...existingFlags,
            ...newFlags,
          },
        },
      });

      // 2. Create default branch
      const branch = await tx.branch.create({
        data: {
          tenantId,
          name: defaultBranchName,
          code: defaultBranchCode,
          isActive: true,
          isHeadquarters: true,
          createdBy: userId,
        },
      });

      // 3. Assign current user to branch as primary
      await tx.branchStaff.create({
        data: {
          branchId: branch.id,
          userId,
          isPrimary: true,
          assignedBy: userId,
        },
      });

      // 4. Create automotive pipeline (if requested)
      let pipeline = null;
      if (createPipeline) {
        pipeline = await tx.pipeline.create({
          data: {
            tenantId,
            name: 'Vehicle Sales',
            description: 'Automotive sales pipeline',
            isDefault: false,
            isActive: true,
            stages: {
              create: DEFAULT_AUTOMOTIVE_PIPELINE_STAGES.map(stage => ({
                tenantId,
                ...stage,
              })),
            },
          },
          include: {
            stages: true,
          },
        });
      }

      return { branch, pipeline };
    });

    logger.info(
      { tenantId, branchId: result.branch.id, pipelineId: result.pipeline?.id },
      'Automotive features enabled successfully'
    );

    return result;
  }

  /**
   * Disable automotive features for a tenant
   */
  async disableAutomotive(request: FastifyRequest): Promise<void> {
    const tenantId = request.tenant!.id;
    const tenant = request.tenant!;

    if (!isAutomotiveEnabled(tenant)) {
      throw new BadRequestError('Automotive features are not enabled for this tenant');
    }

    logger.info({ tenantId }, 'Disabling automotive features for tenant');

    // Update feature flags (keep data, just disable)
    const existingFlags = (tenant.featureFlags as AutomotiveFeatureFlags) || {};

    await prisma.tenant.update({
      where: { id: tenantId },
      data: {
        featureFlags: {
          ...existingFlags,
          automotive: {
            ...existingFlags.automotive,
            enabled: false,
          },
        },
      },
    });

    logger.info({ tenantId }, 'Automotive features disabled');
  }

  /**
   * Get automotive provisioning status
   */
  async getProvisioningStatus(request: FastifyRequest): Promise<{
    enabled: boolean;
    enabledAt: string | null;
    modules: AutomotiveFeatureFlags['automotive']['modules'] | null;
    branchCount: number;
    defaultBranch: any | null;
    automotivePipeline: any | null;
  }> {
    const tenantId = request.tenant!.id;
    const tenant = request.tenant!;
    const flags = tenant.featureFlags as AutomotiveFeatureFlags | null;

    const [branchCount, defaultBranch, automotivePipeline] = await Promise.all([
      prisma.branch.count({ where: { tenantId, deletedAt: null } }),
      prisma.branch.findFirst({
        where: { tenantId, isHeadquarters: true, deletedAt: null },
        select: { id: true, name: true, code: true },
      }),
      prisma.pipeline.findFirst({
        where: { tenantId, name: 'Vehicle Sales' },
        select: { id: true, name: true, isActive: true },
      }),
    ]);

    return {
      enabled: flags?.automotive?.enabled ?? false,
      enabledAt: flags?.automotive?.enabledAt ?? null,
      modules: flags?.automotive?.modules ?? null,
      branchCount,
      defaultBranch,
      automotivePipeline,
    };
  }

  /**
   * Update automotive module flags
   */
  async updateModuleFlags(
    request: FastifyRequest,
    modules: Partial<AutomotiveFeatureFlags['automotive']['modules']>
  ): Promise<void> {
    const tenantId = request.tenant!.id;
    const tenant = request.tenant!;

    if (!isAutomotiveEnabled(tenant)) {
      throw new BadRequestError('Automotive features must be enabled first');
    }

    const existingFlags = (tenant.featureFlags as AutomotiveFeatureFlags) || {};

    await prisma.tenant.update({
      where: { id: tenantId },
      data: {
        featureFlags: {
          ...existingFlags,
          automotive: {
            ...existingFlags.automotive,
            modules: {
              ...existingFlags.automotive?.modules,
              ...modules,
            },
          },
        },
      },
    });
  }
}
```

**Acceptance:** Provisioning service creates branch and pipeline on enable

---

### 2. Create Provisioning Controller
**File:** `backend/src/modules/automotive/provisioning/provisioning.controller.ts`

```typescript
import type { FastifyRequest, FastifyReply } from 'fastify';
import { AutomotiveProvisioningService } from './provisioning.service.js';
import { success, created, badRequest } from '../../../utils/response.js';
import { z } from 'zod';

const enableAutomotiveSchema = z.object({
  defaultBranchName: z.string().max(100).optional(),
  defaultBranchCode: z.string().max(20).optional(),
  createPipeline: z.boolean().optional(),
  modules: z.object({
    inventory: z.boolean().optional(),
    service: z.boolean().optional(),
    tradeIn: z.boolean().optional(),
    fi: z.boolean().optional(),
  }).optional(),
});

const updateModulesSchema = z.object({
  inventory: z.boolean().optional(),
  service: z.boolean().optional(),
  tradeIn: z.boolean().optional(),
  fi: z.boolean().optional(),
});

export class AutomotiveProvisioningController {
  constructor(private provisioningService: AutomotiveProvisioningService) {}

  async enableAutomotive(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = enableAutomotiveSchema.safeParse(request.body || {});
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format());
    }

    const result = await this.provisioningService.enableAutomotive(request, parseResult.data);
    return created(reply, {
      message: 'Automotive features enabled',
      branch: result.branch,
      pipeline: result.pipeline,
    });
  }

  async disableAutomotive(request: FastifyRequest, reply: FastifyReply) {
    await this.provisioningService.disableAutomotive(request);
    return success(reply, { message: 'Automotive features disabled' });
  }

  async getStatus(request: FastifyRequest, reply: FastifyReply) {
    const status = await this.provisioningService.getProvisioningStatus(request);
    return success(reply, { status });
  }

  async updateModules(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = updateModulesSchema.safeParse(request.body);
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format());
    }

    await this.provisioningService.updateModuleFlags(request, parseResult.data);
    return success(reply, { message: 'Module flags updated' });
  }
}
```

**Acceptance:** Controller handles provisioning requests

---

### 3. Create Provisioning Routes
**File:** `backend/src/modules/automotive/provisioning/provisioning.routes.ts`

```typescript
import type { FastifyInstance } from 'fastify';
import { AutomotiveProvisioningService } from './provisioning.service.js';
import { AutomotiveProvisioningController } from './provisioning.controller.js';
import { authenticate } from '../../../middleware/authenticate.js';
import { requireTenant } from '../../../middleware/requireTenant.js';
import { requireAdmin } from '../../../middleware/requireAdmin.js';

export default async function provisioningRoutes(app: FastifyInstance) {
  const provisioningService = new AutomotiveProvisioningService();
  const provisioningController = new AutomotiveProvisioningController(provisioningService);

  // These routes don't require automotive feature (they enable/manage it)
  // But they do require admin access

  // Enable automotive for tenant
  app.post('/enable', {
    preHandler: [authenticate, requireTenant, requireAdmin],
    handler: provisioningController.enableAutomotive.bind(provisioningController),
  });

  // Disable automotive for tenant
  app.post('/disable', {
    preHandler: [authenticate, requireTenant, requireAdmin],
    handler: provisioningController.disableAutomotive.bind(provisioningController),
  });

  // Get provisioning status
  app.get('/status', {
    preHandler: [authenticate, requireTenant, requireAdmin],
    handler: provisioningController.getStatus.bind(provisioningController),
  });

  // Update module flags
  app.patch('/modules', {
    preHandler: [authenticate, requireTenant, requireAdmin],
    handler: provisioningController.updateModules.bind(provisioningController),
  });
}
```

**Acceptance:** Routes available for admins

---

### 4. Register Provisioning Routes
**File:** `backend/src/modules/automotive/automotive.routes.ts` (modify)

```typescript
import provisioningRoutes from './provisioning/provisioning.routes.js';

// Add BEFORE the requireAutomotiveFeature hook (provisioning doesn't require feature enabled):
// Register provisioning routes separately (no automotive feature check)
await app.register(async (provisioningApp) => {
  provisioningApp.addHook('preHandler', authenticate);
  provisioningApp.addHook('preHandler', requireTenant);
  await provisioningApp.register(provisioningRoutes, { prefix: '/provisioning' });
}, { prefix: '' });

// Then the rest of routes with requireAutomotiveFeature...
```

**Acceptance:** Provisioning routes at `/v1/automotive/provisioning/*`

---

### 5. Create Provisioning Module Index
**File:** `backend/src/modules/automotive/provisioning/index.ts`

```typescript
export { AutomotiveProvisioningService } from './provisioning.service.js';
export { AutomotiveProvisioningController } from './provisioning.controller.js';
export { default as provisioningRoutes } from './provisioning.routes.js';
```

**Acceptance:** Module exports available

---

### 6. Write Provisioning Unit Tests
**File:** `backend/src/modules/automotive/provisioning/__tests__/provisioning.service.test.ts`

Test cases:
- enableAutomotive creates default branch
- enableAutomotive creates pipeline when requested
- enableAutomotive assigns user to branch
- enableAutomotive throws if already enabled
- enableAutomotive respects custom branch name/code
- disableAutomotive updates flags
- disableAutomotive throws if not enabled
- getProvisioningStatus returns correct info
- updateModuleFlags updates individual modules

**Acceptance:** All unit tests pass

---

## Files Created/Modified

| File | Action | Purpose |
|------|--------|---------|
| `backend/src/modules/automotive/provisioning/provisioning.service.ts` | Create | Provisioning logic |
| `backend/src/modules/automotive/provisioning/provisioning.controller.ts` | Create | HTTP handlers |
| `backend/src/modules/automotive/provisioning/provisioning.routes.ts` | Create | Route definitions |
| `backend/src/modules/automotive/provisioning/index.ts` | Create | Module exports |
| `backend/src/modules/automotive/automotive.routes.ts` | Modify | Register provisioning routes |
| `backend/src/modules/automotive/provisioning/__tests__/provisioning.service.test.ts` | Create | Unit tests |

## API Endpoints Summary

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/v1/automotive/provisioning/enable` | Enable automotive | Admin |
| POST | `/v1/automotive/provisioning/disable` | Disable automotive | Admin |
| GET | `/v1/automotive/provisioning/status` | Get provisioning status | Admin |
| PATCH | `/v1/automotive/provisioning/modules` | Update module flags | Admin |

## Verification

```bash
# Run tests
npm test -- --grep "provisioning"

# Manual testing
# 1. Get current status (should show disabled)
curl http://localhost:3000/v1/automotive/provisioning/status \
  -H "Authorization: Bearer $ADMIN_TOKEN"

# 2. Enable automotive
curl -X POST http://localhost:3000/v1/automotive/provisioning/enable \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"defaultBranchName": "Head Office", "defaultBranchCode": "HQ"}'

# 3. Verify branch created
curl http://localhost:3000/v1/automotive/branches \
  -H "Authorization: Bearer $ADMIN_TOKEN"

# 4. Verify automotive routes now work
curl http://localhost:3000/v1/automotive/health \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

## Definition of Done

- [ ] All 6 tasks completed
- [ ] Enable creates branch and pipeline
- [ ] User assigned to default branch
- [ ] Disable preserves data
- [ ] Status endpoint works
- [ ] Unit tests pass

---

*Plan: 01-05*
*Phase: 1 - Foundation & Branch Management*
*Depends on: 01-01, 01-02*
*Estimated tasks: 6*
