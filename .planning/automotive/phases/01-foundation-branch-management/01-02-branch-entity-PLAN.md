# Plan 01-02: Branch Entity and API

## Objective

Create the Branch entity and full CRUD API for managing dealership locations within an automotive tenant.

## Requirements Addressed

- **AUTO-01.1**: Branch model exists - Prisma model with id, tenantId, name, code, location fields
- **AUTO-01.2**: Branch CRUD API - POST/GET/PATCH/DELETE `/automotive/branches` endpoints
- **AUTO-01.5**: Branch code uniqueness - Unique constraint on [tenantId, code]
- **AUTO-01.6**: Soft delete support - Branch has deletedAt, queries exclude deleted

## Dependencies

- **01-01**: Feature flag middleware must exist (requireAutomotiveFeature)

## Tasks

### 1. Create Branch Prisma Model
**File:** `backend/prisma/schema.prisma`

Add model:
```prisma
model Branch {
  id              String       @id @default(uuid())
  tenantId        String       @map("tenant_id")

  // Core fields
  name            String       // "Johannesburg North"
  code            String       // "JHB-N" (short code for UI)
  description     String?

  // Location
  address         String?
  city            String?
  province        String?      // State/province
  postalCode      String?      @map("postal_code")
  country         String?      @default("ZA")
  latitude        Decimal?     @db.Decimal(10, 8)
  longitude       Decimal?     @db.Decimal(11, 8)

  // Contact
  phone           String?
  email           String?

  // Business
  brands          String[]     @default([])    // ["Toyota", "Ford"]
  businessHours   Json         @default("{}") @map("business_hours")
  timezone        String?      @default("Africa/Johannesburg")

  // Management
  managerId       String?      @map("manager_id")

  // Status
  isActive        Boolean      @default(true) @map("is_active")
  isHeadquarters  Boolean      @default(false) @map("is_headquarters")

  // Settings
  settings        Json         @default("{}")

  // Audit
  createdBy       String       @map("created_by")
  createdAt       DateTime     @default(now()) @map("created_at")
  updatedAt       DateTime     @updatedAt @map("updated_at")
  deletedAt       DateTime?    @map("deleted_at")

  // Relations
  tenant          Tenant       @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  manager         User?        @relation("BranchManager", fields: [managerId], references: [id], onDelete: SetNull)
  createdByUser   User         @relation("BranchCreator", fields: [createdBy], references: [id])
  branchStaff     BranchStaff[]

  // Indexes
  @@unique([tenantId, code])
  @@index([tenantId])
  @@index([tenantId, isActive])
  @@index([managerId])
  @@index([createdBy])

  @@map("branches")
}
```

**Also update Tenant and User models:**
```prisma
// Add to Tenant model
branches        Branch[]

// Add to User model
managedBranches  Branch[]     @relation("BranchManager")
createdBranches  Branch[]     @relation("BranchCreator")
```

**Acceptance:** `npx prisma migrate dev` succeeds, model generates

---

### 2. Run Database Migration
```bash
npx prisma migrate dev --name add_branch_entity
npx prisma generate
```

**Acceptance:** Migration created, Prisma client regenerated

---

### 3. Create Branch Zod Schemas
**File:** `backend/src/modules/automotive/branch/branch.schema.ts`

```typescript
import { z } from 'zod';
import type { PaginationMeta } from '../../../utils/pagination.js';

// Business hours schema
const businessHoursSchema = z.object({
  monday: z.object({ open: z.string(), close: z.string(), closed: z.boolean().optional() }).optional(),
  tuesday: z.object({ open: z.string(), close: z.string(), closed: z.boolean().optional() }).optional(),
  wednesday: z.object({ open: z.string(), close: z.string(), closed: z.boolean().optional() }).optional(),
  thursday: z.object({ open: z.string(), close: z.string(), closed: z.boolean().optional() }).optional(),
  friday: z.object({ open: z.string(), close: z.string(), closed: z.boolean().optional() }).optional(),
  saturday: z.object({ open: z.string(), close: z.string(), closed: z.boolean().optional() }).optional(),
  sunday: z.object({ open: z.string(), close: z.string(), closed: z.boolean().optional() }).optional(),
}).optional();

// Create schema
export const createBranchSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  code: z.string().min(1, 'Code is required').max(20).regex(/^[A-Z0-9-]+$/, 'Code must be uppercase letters, numbers, and hyphens only'),
  description: z.string().max(500).optional().nullable(),

  // Location
  address: z.string().max(200).optional().nullable(),
  city: z.string().max(100).optional().nullable(),
  province: z.string().max(100).optional().nullable(),
  postalCode: z.string().max(20).optional().nullable(),
  country: z.string().length(2).default('ZA'),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),

  // Contact
  phone: z.string().max(20).optional().nullable(),
  email: z.string().email().max(100).optional().nullable(),

  // Business
  brands: z.array(z.string().max(50)).default([]),
  businessHours: businessHoursSchema,
  timezone: z.string().max(50).default('Africa/Johannesburg'),

  // Management
  managerId: z.string().uuid().optional().nullable(),

  // Status
  isActive: z.boolean().default(true),
  isHeadquarters: z.boolean().default(false),

  // Settings
  settings: z.record(z.unknown()).default({}),
});

// Update schema - all fields optional
export const updateBranchSchema = createBranchSchema.partial();

// List query schema
export const listBranchQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().max(100).optional(),
  isActive: z.enum(['true', 'false']).optional().transform(v => v === 'true'),
  city: z.string().optional(),
  sortBy: z.enum(['name', 'code', 'city', 'createdAt']).default('name'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

// Response schema
export const branchResponseSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  name: z.string(),
  code: z.string(),
  description: z.string().nullable(),
  address: z.string().nullable(),
  city: z.string().nullable(),
  province: z.string().nullable(),
  postalCode: z.string().nullable(),
  country: z.string().nullable(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  brands: z.array(z.string()),
  businessHours: z.record(z.unknown()),
  timezone: z.string().nullable(),
  managerId: z.string().uuid().nullable(),
  manager: z.object({
    id: z.string(),
    firstName: z.string(),
    lastName: z.string(),
    email: z.string(),
  }).nullable().optional(),
  isActive: z.boolean(),
  isHeadquarters: z.boolean(),
  settings: z.record(z.unknown()),
  staffCount: z.number().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

// Export types
export type CreateBranchInput = z.infer<typeof createBranchSchema>;
export type UpdateBranchInput = z.infer<typeof updateBranchSchema>;
export type ListBranchQuery = z.infer<typeof listBranchQuerySchema>;
export type BranchResponse = z.infer<typeof branchResponseSchema>;

export interface ListBranchResponse {
  items: BranchResponse[];
  pagination: PaginationMeta;
}
```

**Acceptance:** Schemas compile, types export correctly

---

### 4. Create Branch Service
**File:** `backend/src/modules/automotive/branch/branch.service.ts`

```typescript
import type { FastifyRequest } from 'fastify';
import { prisma } from '../../../config/index.js';
import { buildPaginationMeta } from '../../../utils/pagination.js';
import { NotFoundError, ConflictError } from '../../../utils/errors.js';
import type {
  CreateBranchInput,
  UpdateBranchInput,
  ListBranchQuery,
  BranchResponse,
  ListBranchResponse,
} from './branch.schema.js';

function toBranchResponse(branch: any): BranchResponse {
  return {
    id: branch.id,
    tenantId: branch.tenantId,
    name: branch.name,
    code: branch.code,
    description: branch.description,
    address: branch.address,
    city: branch.city,
    province: branch.province,
    postalCode: branch.postalCode,
    country: branch.country,
    latitude: branch.latitude ? Number(branch.latitude) : null,
    longitude: branch.longitude ? Number(branch.longitude) : null,
    phone: branch.phone,
    email: branch.email,
    brands: branch.brands,
    businessHours: branch.businessHours as Record<string, unknown>,
    timezone: branch.timezone,
    managerId: branch.managerId,
    manager: branch.manager ? {
      id: branch.manager.id,
      firstName: branch.manager.firstName,
      lastName: branch.manager.lastName,
      email: branch.manager.email,
    } : null,
    isActive: branch.isActive,
    isHeadquarters: branch.isHeadquarters,
    settings: branch.settings as Record<string, unknown>,
    staffCount: branch._count?.branchStaff,
    createdAt: branch.createdAt.toISOString(),
    updatedAt: branch.updatedAt.toISOString(),
  };
}

export class BranchService {
  async list(request: FastifyRequest, query: ListBranchQuery): Promise<ListBranchResponse> {
    const tenantId = request.tenant!.id;
    const { page, limit, search, isActive, city, sortBy, sortOrder } = query;

    const where: any = {
      tenantId,
      deletedAt: null,
    };

    if (isActive !== undefined) {
      where.isActive = isActive;
    }

    if (city) {
      where.city = { contains: city, mode: 'insensitive' };
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
        { city: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [branches, total] = await Promise.all([
      prisma.branch.findMany({
        where,
        include: {
          manager: { select: { id: true, firstName: true, lastName: true, email: true } },
          _count: { select: { branchStaff: true } },
        },
        take: limit,
        skip: (page - 1) * limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      prisma.branch.count({ where }),
    ]);

    return {
      items: branches.map(toBranchResponse),
      pagination: buildPaginationMeta(page, limit, total),
    };
  }

  async getById(request: FastifyRequest, id: string): Promise<BranchResponse> {
    const tenantId = request.tenant!.id;

    const branch = await prisma.branch.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: {
        manager: { select: { id: true, firstName: true, lastName: true, email: true } },
        _count: { select: { branchStaff: true } },
      },
    });

    if (!branch) {
      throw new NotFoundError('Branch', id);
    }

    return toBranchResponse(branch);
  }

  async create(request: FastifyRequest, data: CreateBranchInput): Promise<BranchResponse> {
    const tenantId = request.tenant!.id;
    const userId = request.userId!;

    // Check for duplicate code
    const existing = await prisma.branch.findFirst({
      where: { tenantId, code: data.code, deletedAt: null },
    });

    if (existing) {
      throw new ConflictError(`Branch with code "${data.code}" already exists`);
    }

    // If setting as headquarters, unset other headquarters
    if (data.isHeadquarters) {
      await prisma.branch.updateMany({
        where: { tenantId, isHeadquarters: true },
        data: { isHeadquarters: false },
      });
    }

    const branch = await prisma.branch.create({
      data: {
        tenantId,
        createdBy: userId,
        ...data,
      },
      include: {
        manager: { select: { id: true, firstName: true, lastName: true, email: true } },
        _count: { select: { branchStaff: true } },
      },
    });

    return toBranchResponse(branch);
  }

  async update(request: FastifyRequest, id: string, data: UpdateBranchInput): Promise<BranchResponse> {
    const tenantId = request.tenant!.id;

    const existing = await prisma.branch.findFirst({
      where: { id, tenantId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundError('Branch', id);
    }

    // Check code uniqueness if changing
    if (data.code && data.code !== existing.code) {
      const duplicate = await prisma.branch.findFirst({
        where: { tenantId, code: data.code, deletedAt: null, id: { not: id } },
      });
      if (duplicate) {
        throw new ConflictError(`Branch with code "${data.code}" already exists`);
      }
    }

    // If setting as headquarters, unset other headquarters
    if (data.isHeadquarters && !existing.isHeadquarters) {
      await prisma.branch.updateMany({
        where: { tenantId, isHeadquarters: true, id: { not: id } },
        data: { isHeadquarters: false },
      });
    }

    const branch = await prisma.branch.update({
      where: { id },
      data,
      include: {
        manager: { select: { id: true, firstName: true, lastName: true, email: true } },
        _count: { select: { branchStaff: true } },
      },
    });

    return toBranchResponse(branch);
  }

  async delete(request: FastifyRequest, id: string): Promise<void> {
    const tenantId = request.tenant!.id;

    const branch = await prisma.branch.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: { _count: { select: { branchStaff: true } } },
    });

    if (!branch) {
      throw new NotFoundError('Branch', id);
    }

    // Soft delete
    await prisma.branch.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
```

**Acceptance:** Service methods work correctly, tenant isolation enforced

---

### 5. Create Branch Controller
**File:** `backend/src/modules/automotive/branch/branch.controller.ts`

```typescript
import type { FastifyRequest, FastifyReply } from 'fastify';
import { BranchService } from './branch.service.js';
import {
  createBranchSchema,
  updateBranchSchema,
  listBranchQuerySchema,
} from './branch.schema.js';
import { success, created, badRequest, paginated } from '../../../utils/response.js';

export class BranchController {
  constructor(private branchService: BranchService) {}

  async list(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = listBranchQuerySchema.safeParse(request.query);
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format());
    }

    const result = await this.branchService.list(request, parseResult.data);
    return paginated(reply, result.items, result.pagination);
  }

  async getById(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string };
    const branch = await this.branchService.getById(request, id);
    return success(reply, { branch });
  }

  async create(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = createBranchSchema.safeParse(request.body);
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format());
    }

    const branch = await this.branchService.create(request, parseResult.data);
    return created(reply, { branch });
  }

  async update(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string };
    const parseResult = updateBranchSchema.safeParse(request.body);
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format());
    }

    const branch = await this.branchService.update(request, id, parseResult.data);
    return success(reply, { branch });
  }

  async delete(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string };
    await this.branchService.delete(request, id);
    return success(reply, { deleted: true });
  }
}
```

**Acceptance:** Controller methods handle requests correctly

---

### 6. Create Branch Routes
**File:** `backend/src/modules/automotive/branch/branch.routes.ts`

```typescript
import type { FastifyInstance } from 'fastify';
import { BranchService } from './branch.service.js';
import { BranchController } from './branch.controller.js';
import { requirePermission } from '../../../middleware/requirePermission.js';

export default async function branchRoutes(app: FastifyInstance) {
  const branchService = new BranchService();
  const branchController = new BranchController(branchService);

  // List branches
  app.get('/', {
    preHandler: [requirePermission('branches', 'read')],
    handler: branchController.list.bind(branchController),
  });

  // Get branch by ID
  app.get('/:id', {
    preHandler: [requirePermission('branches', 'read')],
    handler: branchController.getById.bind(branchController),
  });

  // Create branch
  app.post('/', {
    preHandler: [requirePermission('branches', 'create')],
    handler: branchController.create.bind(branchController),
  });

  // Update branch
  app.patch('/:id', {
    preHandler: [requirePermission('branches', 'update')],
    handler: branchController.update.bind(branchController),
  });

  // Delete branch
  app.delete('/:id', {
    preHandler: [requirePermission('branches', 'delete')],
    handler: branchController.delete.bind(branchController),
  });
}
```

**Acceptance:** Routes registered with correct permissions

---

### 7. Register Branch Routes in Automotive Module
**File:** `backend/src/modules/automotive/automotive.routes.ts` (modify)

```typescript
import branchRoutes from './branch/branch.routes.js';

// Add inside automotiveRoutes function:
await app.register(branchRoutes, { prefix: '/branches' });
```

**Acceptance:** Routes available at `/v1/automotive/branches`

---

### 8. Create Branch Module Index
**File:** `backend/src/modules/automotive/branch/index.ts`

```typescript
export { BranchService } from './branch.service.js';
export { BranchController } from './branch.controller.js';
export * from './branch.schema.js';
export { default as branchRoutes } from './branch.routes.js';
```

**Acceptance:** Module exports available

---

### 9. Add Branch Permissions to System Roles
**File:** Database seed or migration

Add to Owner/Admin/Manager roles:
```json
{
  "branches": ["create", "read", "update", "delete"]
}
```

**Acceptance:** Branch permissions exist in system roles

---

### 10. Write Branch Service Unit Tests
**File:** `backend/src/modules/automotive/branch/__tests__/branch.service.test.ts`

Test cases:
- List returns branches for tenant only
- List filters by isActive, city, search
- List respects pagination
- GetById returns branch
- GetById throws NotFoundError for missing
- Create creates branch with code
- Create throws ConflictError for duplicate code
- Create sets headquarters correctly
- Update updates branch
- Update throws NotFoundError for missing
- Update validates code uniqueness
- Delete soft deletes branch

**Acceptance:** All unit tests pass

---

### 11. Write Branch API Integration Tests
**File:** `backend/src/modules/automotive/branch/__tests__/branch.routes.test.ts`

Test cases:
- POST /branches creates branch (201)
- POST /branches validates required fields (400)
- POST /branches rejects duplicate code (409)
- GET /branches returns list (200)
- GET /branches filters work
- GET /branches/:id returns branch (200)
- GET /branches/:id returns 404 for missing
- PATCH /branches/:id updates branch (200)
- DELETE /branches/:id soft deletes (200)
- All routes require automotive feature enabled
- All routes require authentication

**Acceptance:** All integration tests pass

---

### 12. Verify Database Indexes
Run explain analyze on common queries to verify indexes are used:
- List by tenant
- List by tenant + status
- Find by tenant + code

**Acceptance:** Queries use indexes efficiently

---

## Files Created/Modified

| File | Action | Purpose |
|------|--------|---------|
| `backend/prisma/schema.prisma` | Modify | Add Branch model |
| `backend/prisma/migrations/*` | Create | Database migration |
| `backend/src/modules/automotive/branch/branch.schema.ts` | Create | Validation schemas |
| `backend/src/modules/automotive/branch/branch.service.ts` | Create | Business logic |
| `backend/src/modules/automotive/branch/branch.controller.ts` | Create | HTTP handlers |
| `backend/src/modules/automotive/branch/branch.routes.ts` | Create | Route definitions |
| `backend/src/modules/automotive/branch/index.ts` | Create | Module exports |
| `backend/src/modules/automotive/automotive.routes.ts` | Modify | Register branch routes |
| `backend/src/modules/automotive/branch/__tests__/branch.service.test.ts` | Create | Unit tests |
| `backend/src/modules/automotive/branch/__tests__/branch.routes.test.ts` | Create | Integration tests |

## Verification

```bash
# Run migration
npx prisma migrate dev --name add_branch_entity

# Generate Prisma client
npx prisma generate

# Run tests
npm test -- --grep "branch"

# Manual API testing
curl -X POST http://localhost:3000/v1/automotive/branches \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name": "Johannesburg North", "code": "JHB-N"}'
```

## Definition of Done

- [ ] All 12 tasks completed
- [ ] Database migration successful
- [ ] Unit tests passing
- [ ] Integration tests passing
- [ ] API endpoints respond correctly
- [ ] Tenant isolation verified

---

*Plan: 01-02*
*Phase: 1 - Foundation & Branch Management*
*Depends on: 01-01*
*Estimated tasks: 12*
