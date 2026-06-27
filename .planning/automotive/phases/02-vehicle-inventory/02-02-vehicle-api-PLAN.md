# Plan 02-02: Vehicle API Endpoints

> ⚠️ **DEPRECATED PATTERNS IN THIS PLAN**
>
> This plan was written before API patterns were standardized. Some code examples
> are INCORRECT and have been fixed in production.
>
> **BEFORE implementing:** Read `.planning/automotive/API_PATTERNS.md` first.
>
> **Known issues in this plan:**
> - Controller example uses `success(reply, result)` instead of `paginated(reply, result.items, result.pagination)`
> - The correct pattern is documented in API_PATTERNS.md
>
> See Phase 02.3 for corrected patterns.

## Objective

Create the complete Vehicle CRUD API following existing patterns from Branch module. Includes service, controller, routes, and schema validation.

## Requirements Addressed

- **AUTO-04.2**: Vehicle CRUD API (POST/GET/PATCH/DELETE `/automotive/vehicles`)
- **AUTO-04.5**: Vehicle status transitions
- **AUTO-04.9**: Soft delete support

## Dependencies

- **02-01**: Vehicle entity must exist in database

## Must Have (Observable Truths)

1. `GET /v1/automotive/vehicles` returns paginated list with filters
2. `GET /v1/automotive/vehicles/:id` returns single vehicle
3. `POST /v1/automotive/vehicles` creates vehicle with auto-generated stock number
4. `PATCH /v1/automotive/vehicles/:id` updates vehicle
5. `DELETE /v1/automotive/vehicles/:id` soft-deletes vehicle
6. `PATCH /v1/automotive/vehicles/:id/status` changes status
7. All endpoints require authentication + automotive feature
8. All endpoints scope by tenantId

---

## Tasks

### Task 1: Create Vehicle Schema (Zod Validation)

**File:** `backend/src/modules/automotive/vehicle/vehicle.schema.ts`
**Action:** Create Zod schemas for request validation

```typescript
import { z } from 'zod';
import { VehicleStatus, FuelType, TransmissionType, DrivetrainType } from '@prisma/client';

// Reusable enums as Zod enums
const vehicleStatusEnum = z.nativeEnum(VehicleStatus);
const fuelTypeEnum = z.nativeEnum(FuelType);
const transmissionTypeEnum = z.nativeEnum(TransmissionType);
const drivetrainTypeEnum = z.nativeEnum(DrivetrainType);

export const createVehicleSchema = z.object({
  branchId: z.string().uuid(),
  vin: z.string().length(17).optional().nullable(),
  stockNumber: z.string().max(20).optional(), // Auto-generated if not provided
  registrationNo: z.string().max(20).optional().nullable(),
  make: z.string().min(1).max(50),
  model: z.string().min(1).max(50),
  variant: z.string().max(100).optional().nullable(),
  year: z.number().int().min(1900).max(new Date().getFullYear() + 2),
  bodyType: z.string().max(50).optional().nullable(),
  engineSize: z.string().max(20).optional().nullable(),
  engineCode: z.string().max(20).optional().nullable(),
  fuelType: fuelTypeEnum.optional().nullable(),
  transmission: transmissionTypeEnum.optional().nullable(),
  drivetrain: drivetrainTypeEnum.optional().nullable(),
  seats: z.number().int().min(1).max(50).optional().nullable(),
  doors: z.number().int().min(1).max(10).optional().nullable(),
  mileage: z.number().int().min(0).default(0),
  mileageUnit: z.enum(['km', 'mi']).default('km'),
  exteriorColor: z.string().max(50).optional().nullable(),
  interiorColor: z.string().max(50).optional().nullable(),
  costPrice: z.number().min(0).optional().nullable(),
  listPrice: z.number().min(0).optional().nullable(),
  salePrice: z.number().min(0).optional().nullable(),
  currency: z.string().length(3).default('ZAR'),
  status: vehicleStatusEnum.default('IN_STOCK'),
  condition: z.enum(['New', 'Used', 'Demo']).optional().nullable(),
  features: z.array(z.string()).default([]),
  description: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  purchaseDate: z.string().datetime().optional().nullable(),
  arrivalDate: z.string().datetime().optional().nullable(),
  source: z.string().max(50).optional().nullable(),
  sourceId: z.string().uuid().optional().nullable(),
});

export const updateVehicleSchema = createVehicleSchema.partial().omit({ stockNumber: true });

export const updateVehicleStatusSchema = z.object({
  status: vehicleStatusEnum,
  notes: z.string().optional(),
});

export const listVehicleQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  branchId: z.string().uuid().optional(),
  status: z.union([vehicleStatusEnum, z.array(vehicleStatusEnum)]).optional(),
  make: z.string().optional(),
  model: z.string().optional(),
  year: z.coerce.number().int().optional(),
  minYear: z.coerce.number().int().optional(),
  maxYear: z.coerce.number().int().optional(),
  minPrice: z.coerce.number().optional(),
  maxPrice: z.coerce.number().optional(),
  condition: z.string().optional(),
  fuelType: fuelTypeEnum.optional(),
  transmission: transmissionTypeEnum.optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'make', 'model', 'year', 'listPrice', 'stockNumber']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type CreateVehicleInput = z.infer<typeof createVehicleSchema>;
export type UpdateVehicleInput = z.infer<typeof updateVehicleSchema>;
export type UpdateVehicleStatusInput = z.infer<typeof updateVehicleStatusSchema>;
export type ListVehicleQuery = z.infer<typeof listVehicleQuerySchema>;
```

**Verify:** TypeScript compiles, Zod schemas validate correctly
**Done:** Schema file with all validation schemas exported

---

### Task 2: Create Vehicle Service

**File:** `backend/src/modules/automotive/vehicle/vehicle.service.ts`
**Action:** Create service following Branch service patterns

```typescript
import type { FastifyRequest } from 'fastify';
import { prisma } from '../../../config/index.js';
import { buildPaginationMeta } from '../../../utils/pagination.js';
import { NotFoundError, ConflictError, BadRequestError } from '../../../utils/errors.js';
import { generateStockNumber, validateVin } from '../utils/stock-number.js';
import type {
  CreateVehicleInput,
  UpdateVehicleInput,
  UpdateVehicleStatusInput,
  ListVehicleQuery,
} from './vehicle.schema.js';
import type { VehicleResponse } from './vehicle.types.js';
import type { Prisma } from '@prisma/client';

function toVehicleResponse(vehicle: any): VehicleResponse {
  return {
    id: vehicle.id,
    tenantId: vehicle.tenantId,
    branchId: vehicle.branchId,
    vin: vehicle.vin,
    stockNumber: vehicle.stockNumber,
    registrationNo: vehicle.registrationNo,
    make: vehicle.make,
    model: vehicle.model,
    variant: vehicle.variant,
    year: vehicle.year,
    bodyType: vehicle.bodyType,
    engineSize: vehicle.engineSize,
    engineCode: vehicle.engineCode,
    fuelType: vehicle.fuelType,
    transmission: vehicle.transmission,
    drivetrain: vehicle.drivetrain,
    seats: vehicle.seats,
    doors: vehicle.doors,
    mileage: vehicle.mileage,
    mileageUnit: vehicle.mileageUnit,
    exteriorColor: vehicle.exteriorColor,
    interiorColor: vehicle.interiorColor,
    costPrice: vehicle.costPrice ? Number(vehicle.costPrice) : null,
    listPrice: vehicle.listPrice ? Number(vehicle.listPrice) : null,
    salePrice: vehicle.salePrice ? Number(vehicle.salePrice) : null,
    currency: vehicle.currency,
    status: vehicle.status,
    condition: vehicle.condition,
    features: vehicle.features,
    description: vehicle.description,
    purchaseDate: vehicle.purchaseDate?.toISOString() ?? null,
    soldDate: vehicle.soldDate?.toISOString() ?? null,
    arrivalDate: vehicle.arrivalDate?.toISOString() ?? null,
    source: vehicle.source,
    branch: vehicle.branch ? {
      id: vehicle.branch.id,
      name: vehicle.branch.name,
      code: vehicle.branch.code,
    } : undefined,
    primaryImage: vehicle.mediaItems?.find((m: any) => m.isPrimary) ?? null,
    createdAt: vehicle.createdAt.toISOString(),
    updatedAt: vehicle.updatedAt.toISOString(),
  };
}

export class VehicleService {
  async list(request: FastifyRequest, query: ListVehicleQuery) {
    const tenantId = (request as any).tenant!.id;
    const {
      page,
      limit,
      search,
      branchId,
      status,
      make,
      model,
      year,
      minYear,
      maxYear,
      minPrice,
      maxPrice,
      condition,
      fuelType,
      transmission,
      sortBy,
      sortOrder,
    } = query;

    const where: Prisma.VehicleWhereInput = {
      tenantId,
      deletedAt: null,
    };

    if (branchId) where.branchId = branchId;

    if (status) {
      where.status = Array.isArray(status) ? { in: status } : status;
    }

    if (make) where.make = { equals: make, mode: 'insensitive' };
    if (model) where.model = { contains: model, mode: 'insensitive' };
    if (year) where.year = year;
    if (minYear || maxYear) {
      where.year = {
        ...(minYear ? { gte: minYear } : {}),
        ...(maxYear ? { lte: maxYear } : {}),
      };
    }

    if (minPrice || maxPrice) {
      where.listPrice = {
        ...(minPrice ? { gte: minPrice } : {}),
        ...(maxPrice ? { lte: maxPrice } : {}),
      };
    }

    if (condition) where.condition = condition;
    if (fuelType) where.fuelType = fuelType;
    if (transmission) where.transmission = transmission;

    if (search) {
      where.OR = [
        { stockNumber: { contains: search, mode: 'insensitive' } },
        { vin: { contains: search, mode: 'insensitive' } },
        { make: { contains: search, mode: 'insensitive' } },
        { model: { contains: search, mode: 'insensitive' } },
        { registrationNo: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [vehicles, total] = await Promise.all([
      prisma.vehicle.findMany({
        where,
        include: {
          branch: { select: { id: true, name: true, code: true } },
          mediaItems: {
            where: { isPrimary: true },
            select: { id: true, url: true, thumbnailUrl: true },
            take: 1,
          },
        },
        take: limit,
        skip: (page - 1) * limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      prisma.vehicle.count({ where }),
    ]);

    return {
      items: vehicles.map(toVehicleResponse),
      pagination: buildPaginationMeta(total, { page, limit }),
    };
  }

  async getById(request: FastifyRequest, id: string): Promise<VehicleResponse> {
    const tenantId = (request as any).tenant!.id;

    const vehicle = await prisma.vehicle.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: {
        branch: { select: { id: true, name: true, code: true } },
        mediaItems: {
          where: { deletedAt: null },
          orderBy: { sortOrder: 'asc' },
        },
      },
    });

    if (!vehicle) {
      throw new NotFoundError('Vehicle', id);
    }

    return toVehicleResponse(vehicle);
  }

  async create(request: FastifyRequest, data: CreateVehicleInput): Promise<VehicleResponse> {
    const tenantId = (request as any).tenant!.id;
    const userId = (request as any).userId!;

    // Validate VIN if provided
    if (data.vin) {
      const vinResult = validateVin(data.vin);
      if (!vinResult.valid) {
        throw new BadRequestError(vinResult.error!);
      }

      // Check VIN uniqueness
      const existingVin = await prisma.vehicle.findFirst({
        where: { tenantId, vin: data.vin.toUpperCase(), deletedAt: null },
      });
      if (existingVin) {
        throw new ConflictError(`Vehicle with VIN "${data.vin}" already exists`);
      }
    }

    // Verify branch belongs to tenant
    const branch = await prisma.branch.findFirst({
      where: { id: data.branchId, tenantId, deletedAt: null },
    });
    if (!branch) {
      throw new NotFoundError('Branch', data.branchId);
    }

    // Generate stock number if not provided
    const stockNumber = data.stockNumber || await generateStockNumber(tenantId);

    // Check stock number uniqueness
    const existingStock = await prisma.vehicle.findFirst({
      where: { tenantId, stockNumber, deletedAt: null },
    });
    if (existingStock) {
      throw new ConflictError(`Vehicle with stock number "${stockNumber}" already exists`);
    }

    const vehicle = await prisma.vehicle.create({
      data: {
        ...data,
        tenantId,
        stockNumber,
        vin: data.vin?.toUpperCase() ?? null,
        purchaseDate: data.purchaseDate ? new Date(data.purchaseDate) : null,
        arrivalDate: data.arrivalDate ? new Date(data.arrivalDate) : null,
        createdBy: userId,
      },
      include: {
        branch: { select: { id: true, name: true, code: true } },
      },
    });

    return toVehicleResponse(vehicle);
  }

  async update(request: FastifyRequest, id: string, data: UpdateVehicleInput): Promise<VehicleResponse> {
    const tenantId = (request as any).tenant!.id;

    const existing = await prisma.vehicle.findFirst({
      where: { id, tenantId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundError('Vehicle', id);
    }

    // Validate VIN if changing
    if (data.vin && data.vin !== existing.vin) {
      const vinResult = validateVin(data.vin);
      if (!vinResult.valid) {
        throw new BadRequestError(vinResult.error!);
      }

      const existingVin = await prisma.vehicle.findFirst({
        where: { tenantId, vin: data.vin.toUpperCase(), deletedAt: null, id: { not: id } },
      });
      if (existingVin) {
        throw new ConflictError(`Vehicle with VIN "${data.vin}" already exists`);
      }
    }

    // Verify branch if changing
    if (data.branchId && data.branchId !== existing.branchId) {
      const branch = await prisma.branch.findFirst({
        where: { id: data.branchId, tenantId, deletedAt: null },
      });
      if (!branch) {
        throw new NotFoundError('Branch', data.branchId);
      }
    }

    const vehicle = await prisma.vehicle.update({
      where: { id },
      data: {
        ...data,
        vin: data.vin?.toUpperCase() ?? undefined,
        purchaseDate: data.purchaseDate ? new Date(data.purchaseDate) : undefined,
        arrivalDate: data.arrivalDate ? new Date(data.arrivalDate) : undefined,
      },
      include: {
        branch: { select: { id: true, name: true, code: true } },
      },
    });

    return toVehicleResponse(vehicle);
  }

  async updateStatus(
    request: FastifyRequest,
    id: string,
    data: UpdateVehicleStatusInput
  ): Promise<VehicleResponse> {
    const tenantId = (request as any).tenant!.id;

    const existing = await prisma.vehicle.findFirst({
      where: { id, tenantId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundError('Vehicle', id);
    }

    // Update soldDate if status is SOLD
    const updateData: any = { status: data.status };
    if (data.status === 'SOLD' && !existing.soldDate) {
      updateData.soldDate = new Date();
    }

    // Add note if provided
    if (data.notes) {
      updateData.notes = existing.notes
        ? `${existing.notes}\n\n[Status: ${data.status}] ${data.notes}`
        : `[Status: ${data.status}] ${data.notes}`;
    }

    const vehicle = await prisma.vehicle.update({
      where: { id },
      data: updateData,
      include: {
        branch: { select: { id: true, name: true, code: true } },
      },
    });

    return toVehicleResponse(vehicle);
  }

  async delete(request: FastifyRequest, id: string): Promise<void> {
    const tenantId = (request as any).tenant!.id;

    const vehicle = await prisma.vehicle.findFirst({
      where: { id, tenantId, deletedAt: null },
    });

    if (!vehicle) {
      throw new NotFoundError('Vehicle', id);
    }

    // Soft delete
    await prisma.vehicle.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  // Get distinct makes for filters
  async getMakes(request: FastifyRequest): Promise<string[]> {
    const tenantId = (request as any).tenant!.id;

    const makes = await prisma.vehicle.findMany({
      where: { tenantId, deletedAt: null },
      select: { make: true },
      distinct: ['make'],
      orderBy: { make: 'asc' },
    });

    return makes.map((v) => v.make);
  }

  // Get distinct models for a make
  async getModels(request: FastifyRequest, make: string): Promise<string[]> {
    const tenantId = (request as any).tenant!.id;

    const models = await prisma.vehicle.findMany({
      where: { tenantId, make, deletedAt: null },
      select: { model: true },
      distinct: ['model'],
      orderBy: { model: 'asc' },
    });

    return models.map((v) => v.model);
  }
}
```

**Verify:** TypeScript compiles, all methods implemented
**Done:** Vehicle service with full CRUD + filters + makes/models endpoints

---

### Task 3: Create Vehicle Controller

**File:** `backend/src/modules/automotive/vehicle/vehicle.controller.ts`
**Action:** Create controller following Branch controller patterns

```typescript
import type { FastifyRequest, FastifyReply } from 'fastify';
import { VehicleService } from './vehicle.service.js';
import { success, created, badRequest, noContent } from '../../../utils/response.js';
import {
  createVehicleSchema,
  updateVehicleSchema,
  updateVehicleStatusSchema,
  listVehicleQuerySchema,
} from './vehicle.schema.js';

export class VehicleController {
  constructor(private vehicleService: VehicleService) {}

  async list(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = listVehicleQuerySchema.safeParse(request.query);
    if (!parseResult.success) {
      return badRequest(reply, 'Invalid query parameters', parseResult.error.format());
    }

    const result = await this.vehicleService.list(request, parseResult.data);
    return success(reply, result);
  }

  async getById(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const vehicle = await this.vehicleService.getById(request, request.params.id);
    return success(reply, { vehicle });
  }

  async create(request: FastifyRequest, reply: FastifyReply) {
    const parseResult = createVehicleSchema.safeParse(request.body);
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format());
    }

    const vehicle = await this.vehicleService.create(request, parseResult.data);
    return created(reply, { vehicle });
  }

  async update(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = updateVehicleSchema.safeParse(request.body);
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format());
    }

    const vehicle = await this.vehicleService.update(request, request.params.id, parseResult.data);
    return success(reply, { vehicle });
  }

  async updateStatus(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const parseResult = updateVehicleStatusSchema.safeParse(request.body);
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format());
    }

    const vehicle = await this.vehicleService.updateStatus(request, request.params.id, parseResult.data);
    return success(reply, { vehicle });
  }

  async delete(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    await this.vehicleService.delete(request, request.params.id);
    return noContent(reply);
  }

  async getMakes(request: FastifyRequest, reply: FastifyReply) {
    const makes = await this.vehicleService.getMakes(request);
    return success(reply, { makes });
  }

  async getModels(request: FastifyRequest<{ Params: { make: string } }>, reply: FastifyReply) {
    const models = await this.vehicleService.getModels(request, request.params.make);
    return success(reply, { models });
  }
}
```

**Verify:** TypeScript compiles, all handlers implemented
**Done:** Vehicle controller with all endpoint handlers

---

### Task 4: Create Vehicle Routes

**File:** `backend/src/modules/automotive/vehicle/vehicle.routes.ts`
**Action:** Create routes following existing patterns

```typescript
import type { FastifyInstance } from 'fastify';
import { VehicleService } from './vehicle.service.js';
import { VehicleController } from './vehicle.controller.js';

export default async function vehicleRoutes(app: FastifyInstance) {
  const vehicleService = new VehicleService();
  const vehicleController = new VehicleController(vehicleService);

  // List vehicles
  app.get('/', {
    handler: vehicleController.list.bind(vehicleController),
  });

  // Get distinct makes (for filters)
  app.get('/makes', {
    handler: vehicleController.getMakes.bind(vehicleController),
  });

  // Get models for a make (for filters)
  app.get('/makes/:make/models', {
    handler: vehicleController.getModels.bind(vehicleController),
  });

  // Get single vehicle
  app.get('/:id', {
    handler: vehicleController.getById.bind(vehicleController),
  });

  // Create vehicle
  app.post('/', {
    handler: vehicleController.create.bind(vehicleController),
  });

  // Update vehicle
  app.patch('/:id', {
    handler: vehicleController.update.bind(vehicleController),
  });

  // Update vehicle status
  app.patch('/:id/status', {
    handler: vehicleController.updateStatus.bind(vehicleController),
  });

  // Delete vehicle
  app.delete('/:id', {
    handler: vehicleController.delete.bind(vehicleController),
  });
}
```

**Verify:** Routes compile, follow REST patterns
**Done:** Vehicle routes registered at `/v1/automotive/vehicles`

---

### Task 5: Create Vehicle Module Index and Register Routes

**File:** `backend/src/modules/automotive/vehicle/index.ts`
**Action:** Create module index

```typescript
export { VehicleService } from './vehicle.service.js';
export { VehicleController } from './vehicle.controller.js';
export { default as vehicleRoutes } from './vehicle.routes.js';
export * from './vehicle.schema.js';
export * from './vehicle.types.js';
```

**File:** `backend/src/modules/automotive/automotive.routes.ts`
**Action:** Register vehicle routes

Add import:
```typescript
import vehicleRoutes from './vehicle/vehicle.routes.js';
```

Add route registration inside the automotive feature-gated section:
```typescript
await app.register(vehicleRoutes, { prefix: '/vehicles' });
```

**Verify:** Routes accessible at `/v1/automotive/vehicles`
**Done:** Vehicle module exported and routes registered

---

### Task 6: Write Vehicle Service Unit Tests

**File:** `backend/src/modules/automotive/vehicle/__tests__/vehicle.service.test.ts`
**Action:** Create unit tests for vehicle service

Test cases:
- list returns paginated vehicles
- list filters by branchId
- list filters by status (single and array)
- list filters by make/model/year
- list filters by price range
- list searches across multiple fields
- getById returns vehicle with branch
- getById throws NotFoundError for missing vehicle
- create generates stock number when not provided
- create validates VIN format
- create throws ConflictError for duplicate VIN
- create throws ConflictError for duplicate stock number
- create validates branch belongs to tenant
- update validates VIN if changing
- update validates branch if changing
- updateStatus sets soldDate when status is SOLD
- delete soft-deletes vehicle
- getMakes returns distinct makes
- getModels returns models for make

**Verify:** All unit tests pass
**Done:** Unit test file with comprehensive coverage

---

## Files Created/Modified

| File | Action | Purpose |
|------|--------|---------|
| `backend/src/modules/automotive/vehicle/vehicle.schema.ts` | Create | Zod validation schemas |
| `backend/src/modules/automotive/vehicle/vehicle.service.ts` | Create | Business logic |
| `backend/src/modules/automotive/vehicle/vehicle.controller.ts` | Create | HTTP handlers |
| `backend/src/modules/automotive/vehicle/vehicle.routes.ts` | Create | Route definitions |
| `backend/src/modules/automotive/vehicle/index.ts` | Create | Module exports |
| `backend/src/modules/automotive/automotive.routes.ts` | Modify | Register vehicle routes |
| `backend/src/modules/automotive/vehicle/__tests__/vehicle.service.test.ts` | Create | Unit tests |

## API Endpoints Summary

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/v1/automotive/vehicles` | List vehicles with filters |
| GET | `/v1/automotive/vehicles/makes` | Get distinct makes |
| GET | `/v1/automotive/vehicles/makes/:make/models` | Get models for make |
| GET | `/v1/automotive/vehicles/:id` | Get single vehicle |
| POST | `/v1/automotive/vehicles` | Create vehicle |
| PATCH | `/v1/automotive/vehicles/:id` | Update vehicle |
| PATCH | `/v1/automotive/vehicles/:id/status` | Update status only |
| DELETE | `/v1/automotive/vehicles/:id` | Soft delete vehicle |

## Verification

```bash
# Run tests
npm test -- --grep "vehicle"

# Check types
npx tsc --noEmit

# Manual API test
curl http://localhost:3000/v1/automotive/vehicles \
  -H "Authorization: Bearer $TOKEN"
```

## Definition of Done

- [ ] All 6 tasks completed
- [ ] Vehicle CRUD endpoints work
- [ ] Stock number auto-generates
- [ ] VIN validation works
- [ ] Filters work (branch, status, make, model, price)
- [ ] Unit tests pass

---

*Plan: 02-02*
*Phase: 2 - Vehicle Inventory*
*Depends on: 02-01*
*Estimated tasks: 6*
