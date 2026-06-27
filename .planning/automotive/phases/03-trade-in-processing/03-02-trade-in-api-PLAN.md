# PLAN: 03-02 Trade-In API Endpoints

**Phase:** 3 - Trade-In Processing
**Plan:** 2 of 6
**Requirements:** AUTO-07.2, AUTO-07.3, AUTO-07.4, AUTO-07.7

## Overview

Create TradeIn CRUD API following established vehicle and branch patterns. Includes list with pagination, detail, create, update, delete, and status transitions.

## Reusable Patterns (from REUSABLE_PATTERNS_RESEARCH.md)

- **Vehicle service**: Copy CRUD patterns from `vehicle.service.ts`
- **API_PATTERNS.md**: Follow paginated() for list, success() for single items
- **ensureOnePrimary**: Copy from deal.service.ts for TradeInContact handling
- **Zod validation**: Follow vehicle.schema.ts patterns with emptyToNull preprocessor
- **Response transformation**: Use toTradeInResponse() pattern

## Success Criteria

1. POST /automotive/trade-ins - Create trade-in with contacts
2. GET /automotive/trade-ins - List with pagination, filters
3. GET /automotive/trade-ins/:id - Get single trade-in with relations
4. PATCH /automotive/trade-ins/:id - Update trade-in
5. DELETE /automotive/trade-ins/:id - Soft delete
6. PATCH /automotive/trade-ins/:id/status - Status transition
7. All endpoints follow API_PATTERNS.md (paginated for list, success for single)

## Tasks

### Task 1: Create Trade-In Schema Validation

**File:** `backend/src/modules/automotive/trade-in/trade-in.schema.ts`

**Action:** Create Zod schemas following vehicle.schema.ts patterns:

```typescript
import { z } from 'zod';
import { TradeInStatus, ConditionRating, FuelType, TransmissionType, DrivetrainType } from '@prisma/client';

// Helper to convert empty strings to null (from vehicle.schema.ts)
const emptyToNull = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((val) => (val === '' ? null : val), schema);

const optionalString = (maxLen?: number) => {
  const base = maxLen ? z.string().max(maxLen) : z.string();
  return emptyToNull(base.optional().nullable());
};

// Enums
const tradeInStatusEnum = z.nativeEnum(TradeInStatus);
const conditionRatingEnum = z.nativeEnum(ConditionRating);
const fuelTypeEnum = z.nativeEnum(FuelType);
const transmissionTypeEnum = z.nativeEnum(TransmissionType);
const drivetrainTypeEnum = z.nativeEnum(DrivetrainType);

// Contact input for trade-ins
const tradeInContactSchema = z.object({
  contactId: z.string().uuid(),
  role: z.string().max(50).optional(),
  isPrimary: z.boolean().default(false),
});

export const createTradeInSchema = z.object({
  branchId: z.string().uuid(),

  // Vehicle details
  vin: emptyToNull(z.string().length(17).optional().nullable()),
  make: z.string().min(1).max(50),
  model: z.string().min(1).max(50),
  variant: optionalString(100),
  year: z.number().int().min(1900).max(new Date().getFullYear() + 2),
  bodyType: optionalString(50),
  engineSize: optionalString(20),
  fuelType: emptyToNull(fuelTypeEnum.optional().nullable()),
  transmission: emptyToNull(transmissionTypeEnum.optional().nullable()),
  drivetrain: emptyToNull(drivetrainTypeEnum.optional().nullable()),
  mileage: z.number().int().min(0).default(0),
  mileageUnit: z.enum(['km', 'mi']).default('km'),
  exteriorColor: optionalString(50),
  interiorColor: optionalString(50),
  registrationNo: optionalString(20),

  // Condition (optional on create, required for appraisal)
  exteriorCondition: emptyToNull(conditionRatingEnum.optional().nullable()),
  interiorCondition: emptyToNull(conditionRatingEnum.optional().nullable()),
  mechanicalCondition: emptyToNull(conditionRatingEnum.optional().nullable()),
  overallCondition: emptyToNull(conditionRatingEnum.optional().nullable()),
  hasServiceHistory: z.boolean().default(false),
  hasDamage: z.boolean().default(false),
  damageDescription: optionalString(),

  // Valuation (optional on create)
  marketValue: z.number().min(0).optional().nullable(),
  offeredValue: z.number().min(0).optional().nullable(),
  currency: z.string().length(3).default('ZAR'),

  // Notes
  customerNotes: optionalString(),

  // Contacts (single contactId for backward compat, or full contacts array)
  contactId: z.string().uuid().optional(),
  contacts: z.array(tradeInContactSchema).optional(),
});

export const updateTradeInSchema = createTradeInSchema.partial().extend({
  appraisalNotes: optionalString(),
  internalNotes: optionalString(),
  acceptedValue: z.number().min(0).optional().nullable(),
});

export const updateTradeInStatusSchema = z.object({
  status: tradeInStatusEnum,
  notes: z.string().optional(),
});

export const listTradeInQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  branchId: z.string().uuid().optional(),
  status: z.union([tradeInStatusEnum, z.array(tradeInStatusEnum)]).optional(),
  make: z.string().optional(),
  model: z.string().optional(),
  contactId: z.string().uuid().optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'make', 'model', 'year', 'offeredValue']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type CreateTradeInInput = z.infer<typeof createTradeInSchema>;
export type UpdateTradeInInput = z.infer<typeof updateTradeInSchema>;
export type UpdateTradeInStatusInput = z.infer<typeof updateTradeInStatusSchema>;
export type ListTradeInQuery = z.infer<typeof listTradeInQuerySchema>;
```

**Verification:** Zod schemas compile, types exported correctly

### Task 2: Create Trade-In Service

**File:** `backend/src/modules/automotive/trade-in/trade-in.service.ts`

**Action:** Create service following vehicle.service.ts patterns:

```typescript
import type { FastifyRequest } from 'fastify';
import { prisma } from '../../../config/index.js';
import { NotFoundError, BadRequestError, ConflictError } from '../../../utils/errors.js';
import type {
  CreateTradeInInput,
  UpdateTradeInInput,
  UpdateTradeInStatusInput,
  ListTradeInQuery,
} from './trade-in.schema.js';

// Include relations for responses
const tradeInInclude = {
  branch: { select: { id: true, name: true, code: true } },
  tradeInContacts: {
    include: {
      contact: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
    },
    orderBy: [{ isPrimary: 'desc' as const }, { createdAt: 'asc' as const }],
  },
  convertedVehicle: { select: { id: true, stockNumber: true } },
};

// Response transformation (follow API_PATTERNS.md)
function toTradeInResponse(tradeIn: any) {
  return {
    id: tradeIn.id,
    branchId: tradeIn.branchId,
    branch: tradeIn.branch,
    vin: tradeIn.vin,
    make: tradeIn.make,
    model: tradeIn.model,
    // ... all fields
    contacts: tradeIn.tradeInContacts?.map((tc: any) => ({
      id: tc.id,
      contactId: tc.contactId,
      contact: tc.contact,
      role: tc.role,
      isPrimary: tc.isPrimary,
    })),
    convertedVehicle: tradeIn.convertedVehicle,
    createdAt: tradeIn.createdAt.toISOString(),
    updatedAt: tradeIn.updatedAt.toISOString(),
  };
}

// Ensure one primary contact (from deal.service.ts)
function ensureOnePrimary<T extends { isPrimary?: boolean }>(items: T[]): T[] {
  if (items.length === 0) return items;
  const hasPrimary = items.some(i => i.isPrimary);
  if (!hasPrimary) {
    items[0] = { ...items[0], isPrimary: true };
  }
  return items;
}

export class TradeInService {
  async create(request: FastifyRequest, input: CreateTradeInInput) {
    const tenantId = (request as any).tenant!.id;
    const userId = (request as any).userId;

    // Verify branch
    const branch = await prisma.branch.findFirst({
      where: { id: input.branchId, tenantId, deletedAt: null },
    });
    if (!branch) {
      throw new NotFoundError('Branch', input.branchId);
    }

    // Build contacts array
    let contactsToCreate: { contactId: string; role?: string; isPrimary: boolean }[] = [];
    if (input.contacts && input.contacts.length > 0) {
      // Verify all contacts exist
      const contactIds = input.contacts.map(c => c.contactId);
      const validContacts = await prisma.contact.findMany({
        where: { id: { in: contactIds }, tenantId, deletedAt: null },
      });
      if (validContacts.length !== contactIds.length) {
        throw new BadRequestError('One or more invalid contact IDs');
      }
      contactsToCreate = ensureOnePrimary(input.contacts);
    } else if (input.contactId) {
      // Single contact (backward compatible)
      const contact = await prisma.contact.findFirst({
        where: { id: input.contactId, tenantId, deletedAt: null },
      });
      if (!contact) {
        throw new NotFoundError('Contact', input.contactId);
      }
      contactsToCreate = [{ contactId: input.contactId, isPrimary: true }];
    }

    const tradeIn = await prisma.tradeIn.create({
      data: {
        tenantId,
        branchId: input.branchId,
        vin: input.vin,
        make: input.make,
        model: input.model,
        variant: input.variant,
        year: input.year,
        // ... all other fields
        status: 'PENDING',
        createdBy: userId,
        tradeInContacts: {
          create: contactsToCreate.map(c => ({
            contactId: c.contactId,
            role: c.role,
            isPrimary: c.isPrimary,
          })),
        },
      },
      include: tradeInInclude,
    });

    return toTradeInResponse(tradeIn);
  }

  async list(request: FastifyRequest, query: ListTradeInQuery) {
    const tenantId = (request as any).tenant!.id;

    // Build where clause
    const where: any = { tenantId, deletedAt: null };

    if (query.branchId) where.branchId = query.branchId;
    if (query.status) {
      where.status = Array.isArray(query.status) ? { in: query.status } : query.status;
    }
    if (query.make) where.make = { contains: query.make, mode: 'insensitive' };
    if (query.model) where.model = { contains: query.model, mode: 'insensitive' };
    if (query.contactId) {
      where.tradeInContacts = { some: { contactId: query.contactId } };
    }
    if (query.search) {
      where.OR = [
        { make: { contains: query.search, mode: 'insensitive' } },
        { model: { contains: query.search, mode: 'insensitive' } },
        { vin: { contains: query.search, mode: 'insensitive' } },
        { registrationNo: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [total, items] = await Promise.all([
      prisma.tradeIn.count({ where }),
      prisma.tradeIn.findMany({
        where,
        include: tradeInInclude,
        orderBy: { [query.sortBy]: query.sortOrder },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);

    return {
      items: items.map(toTradeInResponse),
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.ceil(total / query.limit),
    };
  }

  async getById(request: FastifyRequest, id: string) {
    const tenantId = (request as any).tenant!.id;

    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: tradeInInclude,
    });

    if (!tradeIn) {
      throw new NotFoundError('TradeIn', id);
    }

    return toTradeInResponse(tradeIn);
  }

  async update(request: FastifyRequest, id: string, input: UpdateTradeInInput) {
    const tenantId = (request as any).tenant!.id;

    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id, tenantId, deletedAt: null },
    });

    if (!tradeIn) {
      throw new NotFoundError('TradeIn', id);
    }

    const updated = await prisma.tradeIn.update({
      where: { id },
      data: {
        ...input,
        // Don't update status via regular update
        status: undefined,
      },
      include: tradeInInclude,
    });

    return toTradeInResponse(updated);
  }

  async updateStatus(request: FastifyRequest, id: string, input: UpdateTradeInStatusInput) {
    const tenantId = (request as any).tenant!.id;
    const userId = (request as any).userId;

    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id, tenantId, deletedAt: null },
    });

    if (!tradeIn) {
      throw new NotFoundError('TradeIn', id);
    }

    // Validate status transition
    const validTransitions: Record<string, string[]> = {
      PENDING: ['APPRAISED', 'CANCELLED'],
      APPRAISED: ['PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'CANCELLED'],
      PENDING_APPROVAL: ['APPROVED', 'REJECTED'],
      APPROVED: ['COMPLETED', 'CANCELLED'],
      REJECTED: ['PENDING'], // Can resubmit
      COMPLETED: [], // Terminal
      CANCELLED: [], // Terminal
    };

    if (!validTransitions[tradeIn.status]?.includes(input.status)) {
      throw new BadRequestError(
        `Cannot transition from ${tradeIn.status} to ${input.status}`
      );
    }

    // Update with status-specific fields
    const updateData: any = { status: input.status };

    if (input.status === 'APPRAISED') {
      updateData.appraisedAt = new Date();
      updateData.appraisedBy = userId;
    }

    if (input.notes) {
      updateData.internalNotes = tradeIn.internalNotes
        ? `${tradeIn.internalNotes}\n[${new Date().toISOString()}] ${input.notes}`
        : `[${new Date().toISOString()}] ${input.notes}`;
    }

    const updated = await prisma.tradeIn.update({
      where: { id },
      data: updateData,
      include: tradeInInclude,
    });

    return toTradeInResponse(updated);
  }

  async delete(request: FastifyRequest, id: string) {
    const tenantId = (request as any).tenant!.id;

    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id, tenantId, deletedAt: null },
    });

    if (!tradeIn) {
      throw new NotFoundError('TradeIn', id);
    }

    await prisma.tradeIn.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
```

**Verification:** Service methods compile, follow established patterns

### Task 3: Create Trade-In Controller

**File:** `backend/src/modules/automotive/trade-in/trade-in.controller.ts`

**Action:** Create controller following vehicle.controller.ts pattern:

```typescript
import type { FastifyReply, FastifyRequest } from 'fastify';
import { TradeInService } from './trade-in.service.js';
import {
  createTradeInSchema,
  updateTradeInSchema,
  updateTradeInStatusSchema,
  listTradeInQuerySchema,
} from './trade-in.schema.js';
import { success, paginated } from '../../../utils/response.js';
import { BadRequestError } from '../../../utils/errors.js';

const service = new TradeInService();

export class TradeInController {
  async create(request: FastifyRequest, reply: FastifyReply) {
    const result = createTradeInSchema.safeParse(request.body);
    if (!result.success) {
      throw new BadRequestError(result.error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', '));
    }

    const tradeIn = await service.create(request, result.data);
    return reply.code(201).send(success({ tradeIn }));
  }

  async list(request: FastifyRequest, reply: FastifyReply) {
    const result = listTradeInQuerySchema.safeParse(request.query);
    if (!result.success) {
      throw new BadRequestError(result.error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', '));
    }

    const { items, total, page, limit, totalPages } = await service.list(request, result.data);
    // Use paginated() for list endpoints (API_PATTERNS.md)
    return reply.send(paginated(items, { total, page, limit, totalPages }));
  }

  async getById(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string };
    const tradeIn = await service.getById(request, id);
    // Use success() for single items (API_PATTERNS.md)
    return reply.send(success({ tradeIn }));
  }

  async update(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string };
    const result = updateTradeInSchema.safeParse(request.body);
    if (!result.success) {
      throw new BadRequestError(result.error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', '));
    }

    const tradeIn = await service.update(request, id, result.data);
    return reply.send(success({ tradeIn }));
  }

  async updateStatus(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string };
    const result = updateTradeInStatusSchema.safeParse(request.body);
    if (!result.success) {
      throw new BadRequestError(result.error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', '));
    }

    const tradeIn = await service.updateStatus(request, id, result.data);
    return reply.send(success({ tradeIn }));
  }

  async delete(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string };
    await service.delete(request, id);
    return reply.code(204).send();
  }
}
```

**Verification:** Controller uses paginated() for list, success() for single items

### Task 4: Create Trade-In Routes

**File:** `backend/src/modules/automotive/trade-in/trade-in.routes.ts`

**Action:** Create routes following vehicle.routes.ts pattern:

```typescript
import type { FastifyInstance } from 'fastify';
import { TradeInController } from './trade-in.controller.js';

export async function tradeInRoutes(app: FastifyInstance) {
  const controller = new TradeInController();

  // CRUD routes
  app.post('/', { handler: controller.create.bind(controller) });
  app.get('/', { handler: controller.list.bind(controller) });
  app.get('/:id', { handler: controller.getById.bind(controller) });
  app.patch('/:id', { handler: controller.update.bind(controller) });
  app.delete('/:id', { handler: controller.delete.bind(controller) });

  // Status transition
  app.patch('/:id/status', { handler: controller.updateStatus.bind(controller) });
}
```

**Verification:** All routes match API design

### Task 5: Register Routes in Automotive Module

**File:** `backend/src/modules/automotive/index.ts`

**Action:** Add trade-in routes to automotive module:

```typescript
import { tradeInRoutes } from './trade-in/trade-in.routes.js';

// In registerAutomotiveRoutes function:
app.register(tradeInRoutes, { prefix: '/trade-ins' });
```

**Verification:** Routes accessible at /automotive/trade-ins

### Task 6: Create Index Export

**File:** `backend/src/modules/automotive/trade-in/index.ts`

**Action:** Create module index:

```typescript
export { tradeInRoutes } from './trade-in.routes.js';
export { TradeInService } from './trade-in.service.js';
export { TradeInController } from './trade-in.controller.js';
export * from './trade-in.schema.js';
```

**Verification:** Clean module exports

## Dependencies

- Plan 03-01 (TradeIn entity must exist)
- API_PATTERNS.md (response patterns)

## Estimated Tasks: 6
