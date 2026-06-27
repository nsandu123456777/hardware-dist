# Plan 01-03: BranchStaff and Staff Assignment

## Objective

Create the BranchStaff junction table and API for assigning users to branches with roles and primary/secondary membership.

## Requirements Addressed

- **AUTO-02.1**: BranchStaff junction table - Many-to-many: Branch ↔ TenantUser with role, isPrimary
- **AUTO-02.2**: Assign user to branch - API to add user to branch with role
- **AUTO-02.3**: Remove user from branch - API to remove user from branch
- **AUTO-02.4**: Primary branch per user - Each user has one primary branch
- **AUTO-02.5**: Multi-branch support - User can belong to multiple branches
- **AUTO-02.6**: Staff list on branch detail - Show all staff assigned to branch

## Dependencies

- **01-02**: Branch entity must exist

## Tasks

### 1. Create BranchStaff Prisma Model
**File:** `backend/prisma/schema.prisma`

Add model:
```prisma
model BranchStaff {
  id              String       @id @default(uuid())
  branchId        String       @map("branch_id")
  userId          String       @map("user_id")

  // Assignment details
  isPrimary       Boolean      @default(false) @map("is_primary")
  branchRole      String?      @map("branch_role")    // Optional branch-specific role override
  startDate       DateTime     @default(now()) @map("start_date")
  endDate         DateTime?    @map("end_date")

  // Audit
  assignedBy      String       @map("assigned_by")
  createdAt       DateTime     @default(now()) @map("created_at")
  updatedAt       DateTime     @updatedAt @map("updated_at")

  // Relations
  branch          Branch       @relation(fields: [branchId], references: [id], onDelete: Cascade)
  user            User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  assignedByUser  User         @relation("BranchStaffAssigner", fields: [assignedBy], references: [id])

  // Constraints
  @@unique([branchId, userId])
  @@index([branchId])
  @@index([userId])
  @@index([userId, isPrimary])
  @@index([assignedBy])

  @@map("branch_staff")
}
```

**Update User model:**
```prisma
// Add to User model
branchStaff       BranchStaff[]
assignedBranchStaff BranchStaff[] @relation("BranchStaffAssigner")
```

**Acceptance:** Migration succeeds, model generates

---

### 2. Run Database Migration
```bash
npx prisma migrate dev --name add_branch_staff
npx prisma generate
```

**Acceptance:** Migration created, Prisma client regenerated

---

### 3. Create BranchStaff Zod Schemas
**File:** `backend/src/modules/automotive/branch-staff/branch-staff.schema.ts`

```typescript
import { z } from 'zod';
import type { PaginationMeta } from '../../../utils/pagination.js';

// Assign user to branch
export const assignBranchStaffSchema = z.object({
  userId: z.string().uuid('Invalid user ID'),
  isPrimary: z.boolean().default(false),
  branchRole: z.string().max(100).optional().nullable(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional().nullable(),
});

// Bulk assign users
export const bulkAssignBranchStaffSchema = z.object({
  userIds: z.array(z.string().uuid()).min(1, 'At least one user required'),
  isPrimary: z.boolean().default(false),
  branchRole: z.string().max(100).optional().nullable(),
});

// Update assignment
export const updateBranchStaffSchema = z.object({
  isPrimary: z.boolean().optional(),
  branchRole: z.string().max(100).optional().nullable(),
  endDate: z.string().datetime().optional().nullable(),
});

// List query
export const listBranchStaffQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  isPrimary: z.enum(['true', 'false']).optional().transform(v => v === 'true'),
  search: z.string().max(100).optional(),
  sortBy: z.enum(['userName', 'branchRole', 'startDate', 'createdAt']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

// Response schema
export const branchStaffResponseSchema = z.object({
  id: z.string().uuid(),
  branchId: z.string().uuid(),
  userId: z.string().uuid(),
  isPrimary: z.boolean(),
  branchRole: z.string().nullable(),
  startDate: z.string(),
  endDate: z.string().nullable(),
  assignedBy: z.string().uuid(),
  createdAt: z.string(),
  updatedAt: z.string(),
  // Included user details
  user: z.object({
    id: z.string(),
    firstName: z.string(),
    lastName: z.string(),
    email: z.string(),
    avatar: z.string().nullable(),
  }),
  // Included branch details
  branch: z.object({
    id: z.string(),
    name: z.string(),
    code: z.string(),
  }).optional(),
  // Included assigner details
  assignedByUser: z.object({
    id: z.string(),
    firstName: z.string(),
    lastName: z.string(),
  }).optional(),
});

// User's branches response (for listing user's assignments)
export const userBranchesResponseSchema = z.object({
  id: z.string().uuid(),
  branchId: z.string().uuid(),
  isPrimary: z.boolean(),
  branchRole: z.string().nullable(),
  branch: z.object({
    id: z.string(),
    name: z.string(),
    code: z.string(),
    city: z.string().nullable(),
    isActive: z.boolean(),
  }),
});

// Export types
export type AssignBranchStaffInput = z.infer<typeof assignBranchStaffSchema>;
export type BulkAssignBranchStaffInput = z.infer<typeof bulkAssignBranchStaffSchema>;
export type UpdateBranchStaffInput = z.infer<typeof updateBranchStaffSchema>;
export type ListBranchStaffQuery = z.infer<typeof listBranchStaffQuerySchema>;
export type BranchStaffResponse = z.infer<typeof branchStaffResponseSchema>;
export type UserBranchesResponse = z.infer<typeof userBranchesResponseSchema>;

export interface ListBranchStaffResponse {
  items: BranchStaffResponse[];
  pagination: PaginationMeta;
}
```

**Acceptance:** Schemas compile, types export correctly

---

### 4. Create BranchStaff Service
**File:** `backend/src/modules/automotive/branch-staff/branch-staff.service.ts`

```typescript
import type { FastifyRequest } from 'fastify';
import { prisma } from '../../../config/index.js';
import { buildPaginationMeta } from '../../../utils/pagination.js';
import { NotFoundError, ConflictError, BadRequestError } from '../../../utils/errors.js';
import type {
  AssignBranchStaffInput,
  BulkAssignBranchStaffInput,
  UpdateBranchStaffInput,
  ListBranchStaffQuery,
  BranchStaffResponse,
  ListBranchStaffResponse,
  UserBranchesResponse,
} from './branch-staff.schema.js';

function toBranchStaffResponse(staff: any): BranchStaffResponse {
  return {
    id: staff.id,
    branchId: staff.branchId,
    userId: staff.userId,
    isPrimary: staff.isPrimary,
    branchRole: staff.branchRole,
    startDate: staff.startDate.toISOString(),
    endDate: staff.endDate?.toISOString() ?? null,
    assignedBy: staff.assignedBy,
    createdAt: staff.createdAt.toISOString(),
    updatedAt: staff.updatedAt.toISOString(),
    user: {
      id: staff.user.id,
      firstName: staff.user.firstName,
      lastName: staff.user.lastName,
      email: staff.user.email,
      avatar: staff.user.avatar,
    },
    branch: staff.branch ? {
      id: staff.branch.id,
      name: staff.branch.name,
      code: staff.branch.code,
    } : undefined,
    assignedByUser: staff.assignedByUser ? {
      id: staff.assignedByUser.id,
      firstName: staff.assignedByUser.firstName,
      lastName: staff.assignedByUser.lastName,
    } : undefined,
  };
}

export class BranchStaffService {
  /**
   * List staff for a specific branch
   */
  async listByBranch(
    request: FastifyRequest,
    branchId: string,
    query: ListBranchStaffQuery
  ): Promise<ListBranchStaffResponse> {
    const tenantId = request.tenant!.id;
    const { page, limit, isPrimary, search, sortBy, sortOrder } = query;

    // Verify branch exists and belongs to tenant
    const branch = await prisma.branch.findFirst({
      where: { id: branchId, tenantId, deletedAt: null },
    });
    if (!branch) {
      throw new NotFoundError('Branch', branchId);
    }

    const where: any = { branchId };

    if (isPrimary !== undefined) {
      where.isPrimary = isPrimary;
    }

    if (search) {
      where.user = {
        OR: [
          { firstName: { contains: search, mode: 'insensitive' } },
          { lastName: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
        ],
      };
    }

    const orderBy: any = sortBy === 'userName'
      ? { user: { firstName: sortOrder } }
      : { [sortBy]: sortOrder };

    const [staff, total] = await Promise.all([
      prisma.branchStaff.findMany({
        where,
        include: {
          user: { select: { id: true, firstName: true, lastName: true, email: true, avatar: true } },
          assignedByUser: { select: { id: true, firstName: true, lastName: true } },
        },
        take: limit,
        skip: (page - 1) * limit,
        orderBy,
      }),
      prisma.branchStaff.count({ where }),
    ]);

    return {
      items: staff.map(toBranchStaffResponse),
      pagination: buildPaginationMeta(page, limit, total),
    };
  }

  /**
   * List all branches for a specific user
   */
  async listByUser(request: FastifyRequest, userId: string): Promise<UserBranchesResponse[]> {
    const tenantId = request.tenant!.id;

    // Verify user belongs to tenant
    const tenantUser = await prisma.tenantUser.findFirst({
      where: { userId, tenantId },
    });
    if (!tenantUser) {
      throw new NotFoundError('User', userId);
    }

    const assignments = await prisma.branchStaff.findMany({
      where: {
        userId,
        branch: { tenantId, deletedAt: null },
      },
      include: {
        branch: {
          select: { id: true, name: true, code: true, city: true, isActive: true },
        },
      },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
    });

    return assignments.map(a => ({
      id: a.id,
      branchId: a.branchId,
      isPrimary: a.isPrimary,
      branchRole: a.branchRole,
      branch: a.branch,
    }));
  }

  /**
   * Assign a user to a branch
   */
  async assign(
    request: FastifyRequest,
    branchId: string,
    data: AssignBranchStaffInput
  ): Promise<BranchStaffResponse> {
    const tenantId = request.tenant!.id;
    const assignedBy = request.userId!;

    // Verify branch exists
    const branch = await prisma.branch.findFirst({
      where: { id: branchId, tenantId, deletedAt: null },
    });
    if (!branch) {
      throw new NotFoundError('Branch', branchId);
    }

    // Verify user belongs to tenant
    const tenantUser = await prisma.tenantUser.findFirst({
      where: { userId: data.userId, tenantId },
    });
    if (!tenantUser) {
      throw new NotFoundError('User', data.userId);
    }

    // Check if already assigned
    const existing = await prisma.branchStaff.findFirst({
      where: { branchId, userId: data.userId },
    });
    if (existing) {
      throw new ConflictError('User is already assigned to this branch');
    }

    // If setting as primary, remove primary from other branches
    if (data.isPrimary) {
      await prisma.branchStaff.updateMany({
        where: {
          userId: data.userId,
          isPrimary: true,
          branch: { tenantId },
        },
        data: { isPrimary: false },
      });
    }

    const staff = await prisma.branchStaff.create({
      data: {
        branchId,
        userId: data.userId,
        isPrimary: data.isPrimary,
        branchRole: data.branchRole,
        startDate: data.startDate ? new Date(data.startDate) : new Date(),
        endDate: data.endDate ? new Date(data.endDate) : null,
        assignedBy,
      },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, email: true, avatar: true } },
        branch: { select: { id: true, name: true, code: true } },
        assignedByUser: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    return toBranchStaffResponse(staff);
  }

  /**
   * Bulk assign users to a branch
   */
  async bulkAssign(
    request: FastifyRequest,
    branchId: string,
    data: BulkAssignBranchStaffInput
  ): Promise<BranchStaffResponse[]> {
    const tenantId = request.tenant!.id;
    const assignedBy = request.userId!;

    // Verify branch exists
    const branch = await prisma.branch.findFirst({
      where: { id: branchId, tenantId, deletedAt: null },
    });
    if (!branch) {
      throw new NotFoundError('Branch', branchId);
    }

    // Verify all users belong to tenant
    const tenantUsers = await prisma.tenantUser.findMany({
      where: { userId: { in: data.userIds }, tenantId },
    });
    const validUserIds = new Set(tenantUsers.map(tu => tu.userId));

    const invalidUsers = data.userIds.filter(id => !validUserIds.has(id));
    if (invalidUsers.length > 0) {
      throw new BadRequestError(`Users not found in tenant: ${invalidUsers.join(', ')}`);
    }

    // Filter out already assigned users
    const existingAssignments = await prisma.branchStaff.findMany({
      where: { branchId, userId: { in: data.userIds } },
    });
    const alreadyAssigned = new Set(existingAssignments.map(a => a.userId));
    const newUserIds = data.userIds.filter(id => !alreadyAssigned.has(id));

    if (newUserIds.length === 0) {
      return [];
    }

    // Create assignments
    await prisma.branchStaff.createMany({
      data: newUserIds.map(userId => ({
        branchId,
        userId,
        isPrimary: data.isPrimary,
        branchRole: data.branchRole,
        assignedBy,
      })),
    });

    // Fetch created assignments
    const created = await prisma.branchStaff.findMany({
      where: { branchId, userId: { in: newUserIds } },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, email: true, avatar: true } },
        branch: { select: { id: true, name: true, code: true } },
        assignedByUser: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    return created.map(toBranchStaffResponse);
  }

  /**
   * Update a staff assignment
   */
  async update(
    request: FastifyRequest,
    branchId: string,
    userId: string,
    data: UpdateBranchStaffInput
  ): Promise<BranchStaffResponse> {
    const tenantId = request.tenant!.id;

    // Verify branch belongs to tenant
    const branch = await prisma.branch.findFirst({
      where: { id: branchId, tenantId, deletedAt: null },
    });
    if (!branch) {
      throw new NotFoundError('Branch', branchId);
    }

    const existing = await prisma.branchStaff.findFirst({
      where: { branchId, userId },
    });
    if (!existing) {
      throw new NotFoundError('BranchStaff', `${branchId}/${userId}`);
    }

    // If setting as primary, remove primary from other branches
    if (data.isPrimary && !existing.isPrimary) {
      await prisma.branchStaff.updateMany({
        where: {
          userId,
          isPrimary: true,
          branch: { tenantId },
          id: { not: existing.id },
        },
        data: { isPrimary: false },
      });
    }

    const staff = await prisma.branchStaff.update({
      where: { id: existing.id },
      data: {
        isPrimary: data.isPrimary,
        branchRole: data.branchRole,
        endDate: data.endDate ? new Date(data.endDate) : undefined,
      },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, email: true, avatar: true } },
        branch: { select: { id: true, name: true, code: true } },
        assignedByUser: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    return toBranchStaffResponse(staff);
  }

  /**
   * Set user's primary branch
   */
  async setPrimaryBranch(
    request: FastifyRequest,
    userId: string,
    branchId: string
  ): Promise<void> {
    const tenantId = request.tenant!.id;

    // Verify assignment exists
    const assignment = await prisma.branchStaff.findFirst({
      where: {
        userId,
        branchId,
        branch: { tenantId, deletedAt: null },
      },
    });
    if (!assignment) {
      throw new NotFoundError('BranchStaff', `${branchId}/${userId}`);
    }

    // Remove primary from all other branches
    await prisma.branchStaff.updateMany({
      where: {
        userId,
        branch: { tenantId },
      },
      data: { isPrimary: false },
    });

    // Set this as primary
    await prisma.branchStaff.update({
      where: { id: assignment.id },
      data: { isPrimary: true },
    });
  }

  /**
   * Remove a user from a branch
   */
  async remove(
    request: FastifyRequest,
    branchId: string,
    userId: string
  ): Promise<void> {
    const tenantId = request.tenant!.id;

    // Verify branch belongs to tenant
    const branch = await prisma.branch.findFirst({
      where: { id: branchId, tenantId, deletedAt: null },
    });
    if (!branch) {
      throw new NotFoundError('Branch', branchId);
    }

    const assignment = await prisma.branchStaff.findFirst({
      where: { branchId, userId },
    });
    if (!assignment) {
      throw new NotFoundError('BranchStaff', `${branchId}/${userId}`);
    }

    await prisma.branchStaff.delete({
      where: { id: assignment.id },
    });
  }
}
```

**Acceptance:** Service methods work correctly

---

### 5. Create BranchStaff Controller
**File:** `backend/src/modules/automotive/branch-staff/branch-staff.controller.ts`

```typescript
import type { FastifyRequest, FastifyReply } from 'fastify';
import { BranchStaffService } from './branch-staff.service.js';
import {
  assignBranchStaffSchema,
  bulkAssignBranchStaffSchema,
  updateBranchStaffSchema,
  listBranchStaffQuerySchema,
} from './branch-staff.schema.js';
import { success, created, badRequest, paginated } from '../../../utils/response.js';

export class BranchStaffController {
  constructor(private branchStaffService: BranchStaffService) {}

  async listByBranch(request: FastifyRequest, reply: FastifyReply) {
    const { branchId } = request.params as { branchId: string };
    const parseResult = listBranchStaffQuerySchema.safeParse(request.query);
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format());
    }

    const result = await this.branchStaffService.listByBranch(request, branchId, parseResult.data);
    return paginated(reply, result.items, result.pagination);
  }

  async listByUser(request: FastifyRequest, reply: FastifyReply) {
    const { userId } = request.params as { userId: string };
    const branches = await this.branchStaffService.listByUser(request, userId);
    return success(reply, { branches });
  }

  async assign(request: FastifyRequest, reply: FastifyReply) {
    const { branchId } = request.params as { branchId: string };
    const parseResult = assignBranchStaffSchema.safeParse(request.body);
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format());
    }

    const staff = await this.branchStaffService.assign(request, branchId, parseResult.data);
    return created(reply, { staff });
  }

  async bulkAssign(request: FastifyRequest, reply: FastifyReply) {
    const { branchId } = request.params as { branchId: string };
    const parseResult = bulkAssignBranchStaffSchema.safeParse(request.body);
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format());
    }

    const staff = await this.branchStaffService.bulkAssign(request, branchId, parseResult.data);
    return created(reply, { staff, count: staff.length });
  }

  async update(request: FastifyRequest, reply: FastifyReply) {
    const { branchId, userId } = request.params as { branchId: string; userId: string };
    const parseResult = updateBranchStaffSchema.safeParse(request.body);
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format());
    }

    const staff = await this.branchStaffService.update(request, branchId, userId, parseResult.data);
    return success(reply, { staff });
  }

  async setPrimary(request: FastifyRequest, reply: FastifyReply) {
    const { userId, branchId } = request.params as { userId: string; branchId: string };
    await this.branchStaffService.setPrimaryBranch(request, userId, branchId);
    return success(reply, { primaryBranchId: branchId });
  }

  async remove(request: FastifyRequest, reply: FastifyReply) {
    const { branchId, userId } = request.params as { branchId: string; userId: string };
    await this.branchStaffService.remove(request, branchId, userId);
    return success(reply, { removed: true });
  }
}
```

**Acceptance:** Controller handles requests correctly

---

### 6. Create BranchStaff Routes
**File:** `backend/src/modules/automotive/branch-staff/branch-staff.routes.ts`

```typescript
import type { FastifyInstance } from 'fastify';
import { BranchStaffService } from './branch-staff.service.js';
import { BranchStaffController } from './branch-staff.controller.js';
import { requirePermission } from '../../../middleware/requirePermission.js';

export default async function branchStaffRoutes(app: FastifyInstance) {
  const branchStaffService = new BranchStaffService();
  const branchStaffController = new BranchStaffController(branchStaffService);

  // List staff by branch - mounted at /branches/:branchId/staff
  app.get('/', {
    preHandler: [requirePermission('branchStaff', 'read')],
    handler: branchStaffController.listByBranch.bind(branchStaffController),
  });

  // Assign user to branch
  app.post('/', {
    preHandler: [requirePermission('branchStaff', 'create')],
    handler: branchStaffController.assign.bind(branchStaffController),
  });

  // Bulk assign users to branch
  app.post('/bulk', {
    preHandler: [requirePermission('branchStaff', 'create')],
    handler: branchStaffController.bulkAssign.bind(branchStaffController),
  });

  // Update staff assignment
  app.patch('/:userId', {
    preHandler: [requirePermission('branchStaff', 'update')],
    handler: branchStaffController.update.bind(branchStaffController),
  });

  // Remove user from branch
  app.delete('/:userId', {
    preHandler: [requirePermission('branchStaff', 'delete')],
    handler: branchStaffController.remove.bind(branchStaffController),
  });
}

export async function userBranchRoutes(app: FastifyInstance) {
  const branchStaffService = new BranchStaffService();
  const branchStaffController = new BranchStaffController(branchStaffService);

  // List branches for a user - mounted at /users/:userId/branches
  app.get('/', {
    preHandler: [requirePermission('branchStaff', 'read')],
    handler: branchStaffController.listByUser.bind(branchStaffController),
  });

  // Set user's primary branch
  app.post('/:branchId/primary', {
    preHandler: [requirePermission('branchStaff', 'update')],
    handler: branchStaffController.setPrimary.bind(branchStaffController),
  });
}
```

**Acceptance:** Routes registered correctly

---

### 7. Register BranchStaff Routes
**File:** `backend/src/modules/automotive/branch/branch.routes.ts` (modify)

Add nested staff routes:
```typescript
import branchStaffRoutes from '../branch-staff/branch-staff.routes.js';

// Inside branchRoutes function, after other routes:
await app.register(branchStaffRoutes, { prefix: '/:branchId/staff' });
```

**File:** `backend/src/modules/automotive/automotive.routes.ts` (modify)

Add user branches routes:
```typescript
import { userBranchRoutes } from './branch-staff/branch-staff.routes.js';

// Add inside automotiveRoutes:
await app.register(userBranchRoutes, { prefix: '/users/:userId/branches' });
```

**Acceptance:** Routes available at:
- `/v1/automotive/branches/:branchId/staff`
- `/v1/automotive/users/:userId/branches`

---

### 8. Create BranchStaff Module Index
**File:** `backend/src/modules/automotive/branch-staff/index.ts`

```typescript
export { BranchStaffService } from './branch-staff.service.js';
export { BranchStaffController } from './branch-staff.controller.js';
export * from './branch-staff.schema.js';
export { default as branchStaffRoutes, userBranchRoutes } from './branch-staff.routes.js';
```

**Acceptance:** Module exports available

---

### 9. Add BranchStaff Permissions to System Roles
Add to Owner/Admin/Manager roles:
```json
{
  "branchStaff": ["create", "read", "update", "delete"]
}
```

**Acceptance:** Permissions exist in system roles

---

### 10. Write BranchStaff Unit Tests
**File:** `backend/src/modules/automotive/branch-staff/__tests__/branch-staff.service.test.ts`

Test cases:
- listByBranch returns staff for branch only
- listByBranch respects pagination and filters
- listByUser returns user's branch assignments
- assign creates new assignment
- assign throws for non-existent branch
- assign throws for non-existent user
- assign throws for duplicate assignment
- assign handles primary flag correctly
- bulkAssign creates multiple assignments
- bulkAssign skips already assigned users
- update modifies assignment
- setPrimaryBranch updates primary flag
- remove deletes assignment

**Acceptance:** All unit tests pass

---

## Files Created/Modified

| File | Action | Purpose |
|------|--------|---------|
| `backend/prisma/schema.prisma` | Modify | Add BranchStaff model |
| `backend/prisma/migrations/*` | Create | Database migration |
| `backend/src/modules/automotive/branch-staff/branch-staff.schema.ts` | Create | Validation schemas |
| `backend/src/modules/automotive/branch-staff/branch-staff.service.ts` | Create | Business logic |
| `backend/src/modules/automotive/branch-staff/branch-staff.controller.ts` | Create | HTTP handlers |
| `backend/src/modules/automotive/branch-staff/branch-staff.routes.ts` | Create | Route definitions |
| `backend/src/modules/automotive/branch-staff/index.ts` | Create | Module exports |
| `backend/src/modules/automotive/branch/branch.routes.ts` | Modify | Register staff routes |
| `backend/src/modules/automotive/automotive.routes.ts` | Modify | Register user branch routes |
| `backend/src/modules/automotive/branch-staff/__tests__/branch-staff.service.test.ts` | Create | Unit tests |

## API Endpoints Summary

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/v1/automotive/branches/:branchId/staff` | List branch staff |
| POST | `/v1/automotive/branches/:branchId/staff` | Assign user to branch |
| POST | `/v1/automotive/branches/:branchId/staff/bulk` | Bulk assign users |
| PATCH | `/v1/automotive/branches/:branchId/staff/:userId` | Update assignment |
| DELETE | `/v1/automotive/branches/:branchId/staff/:userId` | Remove from branch |
| GET | `/v1/automotive/users/:userId/branches` | List user's branches |
| POST | `/v1/automotive/users/:userId/branches/:branchId/primary` | Set primary branch |

## Verification

```bash
# Run migration
npx prisma migrate dev --name add_branch_staff

# Run tests
npm test -- --grep "branchStaff"

# Manual testing
# 1. Assign user to branch
curl -X POST http://localhost:3000/v1/automotive/branches/$BRANCH_ID/staff \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"userId": "...", "isPrimary": true}'

# 2. List branch staff
curl http://localhost:3000/v1/automotive/branches/$BRANCH_ID/staff \
  -H "Authorization: Bearer $TOKEN"

# 3. List user's branches
curl http://localhost:3000/v1/automotive/users/$USER_ID/branches \
  -H "Authorization: Bearer $TOKEN"
```

## Definition of Done

- [ ] All 10 tasks completed
- [ ] Database migration successful
- [ ] Unit tests passing
- [ ] Primary branch enforcement works
- [ ] Bulk assignment works
- [ ] Tenant isolation verified

---

*Plan: 01-03*
*Phase: 1 - Foundation & Branch Management*
*Depends on: 01-02*
*Estimated tasks: 10*
