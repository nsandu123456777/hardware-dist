# Plan: 04-02 Deal-Vehicle Linking

**Phase:** 4 - Enhanced Deals
**Sequence:** 2 of 6
**Estimated Tasks:** 7
**Risk Level:** Medium (status automation affects vehicle data)

---

## Goal

Implement automatic vehicle status updates when vehicles are linked to deals. When a deal wins, the vehicle is marked SOLD. When a deal is lost, the vehicle returns to IN_STOCK. This mirrors real dealership workflow where "reserving" a car puts it on hold.

---

## Prerequisites

- Plan 04-01 complete (vehicleId FK exists on Deal)
- Vehicle entity exists with status field
- DealService.moveStage method exists

---

## Context

### Vehicle Status Enum (from Phase 2)
```typescript
enum VehicleStatus {
  IN_STOCK = 'IN_STOCK',
  RESERVED = 'RESERVED',
  SOLD = 'SOLD',
  IN_TRANSIT = 'IN_TRANSIT',
  IN_WORKSHOP = 'IN_WORKSHOP'
}
```

### Status Flow for Deals
```
Vehicle.status flow based on deal lifecycle:

1. Vehicle added to deal → RESERVED
2. Deal moves to Won stage → SOLD
3. Deal moves to Lost stage → IN_STOCK (release reservation)
4. Vehicle removed from deal → IN_STOCK (release reservation)
5. Deal deleted → IN_STOCK (release reservation)
```

### Existing Deal Stage Logic (deal.service.ts:784-786)
```typescript
// Update won/lost flags based on stage
isWon: stage.isWon ? true : deal.isWon,
isLost: stage.isLost ? true : deal.isLost,
```

---

## Tasks

### Task 1: Create VehicleStatusService for status transitions

**File:** `backend/src/modules/automotive/vehicles/vehicle-status.service.ts` (NEW)

```typescript
import { prisma } from '../../../config/index.js';
import { BadRequestError, NotFoundError } from '../../../utils/errors.js';
import { logger } from '../../../utils/logger.js';

export type VehicleStatus = 'IN_STOCK' | 'RESERVED' | 'SOLD' | 'IN_TRANSIT' | 'IN_WORKSHOP';

export class VehicleStatusService {
  /**
   * Reserve a vehicle for a deal
   * Only allows reservation if vehicle is IN_STOCK or IN_TRANSIT
   */
  async reserveForDeal(vehicleId: string, dealId: string, tenantId: string): Promise<void> {
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, tenantId, deletedAt: null },
    });

    if (!vehicle) {
      throw new NotFoundError('Vehicle', vehicleId);
    }

    // Can only reserve from IN_STOCK or IN_TRANSIT
    if (!['IN_STOCK', 'IN_TRANSIT'].includes(vehicle.status)) {
      throw new BadRequestError(
        `Vehicle ${vehicle.stockNumber} cannot be reserved. Current status: ${vehicle.status}`
      );
    }

    await prisma.vehicle.update({
      where: { id: vehicleId },
      data: { status: 'RESERVED' },
    });

    logger.info({ vehicleId, dealId, previousStatus: vehicle.status }, 'Vehicle reserved for deal');
  }

  /**
   * Mark vehicle as sold (deal won)
   */
  async markAsSold(vehicleId: string, dealId: string, tenantId: string): Promise<void> {
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, tenantId, deletedAt: null },
    });

    if (!vehicle) {
      throw new NotFoundError('Vehicle', vehicleId);
    }

    await prisma.vehicle.update({
      where: { id: vehicleId },
      data: {
        status: 'SOLD',
        soldAt: new Date(),
      },
    });

    logger.info({ vehicleId, dealId, previousStatus: vehicle.status }, 'Vehicle marked as sold');
  }

  /**
   * Release reservation (deal lost, deleted, or vehicle removed)
   * Only releases if currently RESERVED
   */
  async releaseReservation(vehicleId: string, dealId: string, tenantId: string): Promise<void> {
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, tenantId, deletedAt: null },
    });

    if (!vehicle) {
      // Vehicle may have been deleted, log and continue
      logger.warn({ vehicleId, dealId }, 'Vehicle not found when releasing reservation');
      return;
    }

    // Only release if currently reserved
    if (vehicle.status !== 'RESERVED') {
      logger.debug({ vehicleId, dealId, status: vehicle.status }, 'Vehicle not reserved, skipping release');
      return;
    }

    await prisma.vehicle.update({
      where: { id: vehicleId },
      data: { status: 'IN_STOCK' },
    });

    logger.info({ vehicleId, dealId, previousStatus: vehicle.status }, 'Vehicle reservation released');
  }

  /**
   * Check if a vehicle can be added to a deal
   */
  async validateForDeal(vehicleId: string, tenantId: string, excludeDealId?: string): Promise<void> {
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, tenantId, deletedAt: null },
    });

    if (!vehicle) {
      throw new NotFoundError('Vehicle', vehicleId);
    }

    // Cannot add a SOLD vehicle to a new deal
    if (vehicle.status === 'SOLD') {
      throw new BadRequestError(`Vehicle ${vehicle.stockNumber} is already sold and cannot be added to a deal`);
    }

    // Check if vehicle is already on another active deal
    const existingDeal = await prisma.deal.findFirst({
      where: {
        vehicleId,
        tenantId,
        deletedAt: null,
        isWon: { not: true },
        isLost: { not: true },
        ...(excludeDealId && { id: { not: excludeDealId } }),
      },
      select: { id: true, name: true },
    });

    if (existingDeal) {
      throw new BadRequestError(
        `Vehicle ${vehicle.stockNumber} is already linked to deal "${existingDeal.name}"`
      );
    }
  }
}

export const vehicleStatusService = new VehicleStatusService();
```

**Export from index:**
```typescript
// In backend/src/modules/automotive/vehicles/index.ts
export { vehicleStatusService, VehicleStatusService } from './vehicle-status.service.js';
```

**Verification:**
- [ ] Service compiles
- [ ] All status transitions are logged
- [ ] Validation prevents invalid state transitions

---

### Task 2: Integrate vehicle reservation on deal create/update

**File:** `backend/src/modules/deals/deal.service.ts`

**Import vehicle status service:**
```typescript
import { vehicleStatusService } from '../automotive/vehicles/index.js';
```

**Modify create method** (after vehicle validation, around line 350):
```typescript
// If vehicleId provided, validate and reserve
if (data.vehicleId) {
  await vehicleStatusService.validateForDeal(data.vehicleId, tenantId);
  // Reservation happens after deal is created (in transaction or post-create)
}

// ... in the transaction or after deal creation:
if (data.vehicleId) {
  await vehicleStatusService.reserveForDeal(data.vehicleId, deal.id, tenantId);
}
```

**Modify update method** to handle vehicle changes:
```typescript
// Track if vehicle is changing
const oldVehicleId = deal.vehicleId;
const newVehicleId = data.vehicleId;

// If adding a new vehicle
if (newVehicleId && newVehicleId !== oldVehicleId) {
  await vehicleStatusService.validateForDeal(newVehicleId, tenantId, id);
}

// ... after update completes:
// If vehicle changed, handle status transitions
if (newVehicleId !== oldVehicleId) {
  // Release old vehicle if any
  if (oldVehicleId) {
    await vehicleStatusService.releaseReservation(oldVehicleId, id, tenantId);
  }
  // Reserve new vehicle if any
  if (newVehicleId) {
    await vehicleStatusService.reserveForDeal(newVehicleId, id, tenantId);
  }
}
```

**Verification:**
- [ ] Creating deal with vehicleId reserves the vehicle
- [ ] Updating deal to add vehicle reserves it
- [ ] Updating deal to change vehicle releases old, reserves new
- [ ] Updating deal to remove vehicle (null) releases it

---

### Task 3: Integrate vehicle status update on stage change

**File:** `backend/src/modules/deals/deal.service.ts`

**Modify moveStage method** (around line 786):
```typescript
// ... existing stage movement logic ...

// Update won/lost flags based on stage
const isWon = stage.isWon ? true : deal.isWon;
const isLost = stage.isLost ? true : deal.isLost;

// Handle vehicle status based on win/loss
if (deal.vehicleId) {
  if (stage.isWon && !deal.isWon) {
    // Deal just moved to won stage - mark vehicle sold
    await vehicleStatusService.markAsSold(deal.vehicleId, id, tenantId);
  } else if (stage.isLost && !deal.isLost) {
    // Deal just moved to lost stage - release vehicle
    await vehicleStatusService.releaseReservation(deal.vehicleId, id, tenantId);
  }
}
```

**Verification:**
- [ ] Moving deal to Won stage marks vehicle SOLD
- [ ] Moving deal to Lost stage releases vehicle to IN_STOCK
- [ ] No action if vehicle was already in final state
- [ ] No action if deal has no vehicleId

---

### Task 4: Integrate vehicle status update on deal outcome

**File:** `backend/src/modules/deals/deal.service.ts`

**Modify markOutcome method** (around line 870):
```typescript
// Handle vehicle status based on outcome
if (deal.vehicleId) {
  if (outcome.isWon && !deal.isWon) {
    await vehicleStatusService.markAsSold(deal.vehicleId, id, tenantId);
  } else if (outcome.isLost && !deal.isLost) {
    await vehicleStatusService.releaseReservation(deal.vehicleId, id, tenantId);
  }
}
```

**Verification:**
- [ ] markOutcome with isWon=true marks vehicle SOLD
- [ ] markOutcome with isLost=true releases vehicle
- [ ] No duplicate status changes if already processed via moveStage

---

### Task 5: Release vehicle on deal delete

**File:** `backend/src/modules/deals/deal.service.ts`

**Modify delete method** (around line 925):
```typescript
async delete(request: FastifyRequest, id: string): Promise<void> {
  const tenantId = request.tenant!.id;

  const deal = await prisma.deal.findFirst({
    where: { id, tenantId, deletedAt: null },
  });

  if (!deal) {
    throw new NotFoundError('Deal', id);
  }

  // Release vehicle if one was linked
  if (deal.vehicleId) {
    await vehicleStatusService.releaseReservation(deal.vehicleId, id, tenantId);
  }

  await prisma.deal.update({
    where: { id },
    data: { deletedAt: new Date() },
  });

  // ... rest of existing cleanup ...
}
```

**Verification:**
- [ ] Deleting deal with reserved vehicle releases the vehicle
- [ ] Deleting deal without vehicle works as before
- [ ] Vehicle status is IN_STOCK after deal deletion

---

### Task 6: Add dedicated link/unlink vehicle endpoints

**File:** `backend/src/modules/deals/deal.controller.ts`

**Add new endpoints:**
```typescript
// POST /deals/:id/vehicle - Link vehicle to deal
async linkVehicle(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as { id: string };
  const { vehicleId } = request.body as { vehicleId: string };

  const deal = await this.dealService.linkVehicle(request, id, vehicleId);
  return reply.send(success(deal));
}

// DELETE /deals/:id/vehicle - Unlink vehicle from deal
async unlinkVehicle(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as { id: string };

  const deal = await this.dealService.unlinkVehicle(request, id);
  return reply.send(success(deal));
}
```

**File:** `backend/src/modules/deals/deal.service.ts`

**Add new methods:**
```typescript
/**
 * Link a vehicle to a deal
 */
async linkVehicle(request: FastifyRequest, dealId: string, vehicleId: string): Promise<DealResponse> {
  const tenantId = request.tenant!.id;

  const deal = await prisma.deal.findFirst({
    where: { id: dealId, tenantId, deletedAt: null },
  });

  if (!deal) {
    throw new NotFoundError('Deal', dealId);
  }

  // Cannot link to won/lost deal
  if (deal.isWon || deal.isLost) {
    throw new BadRequestError('Cannot link vehicle to a closed deal');
  }

  // Validate and reserve vehicle
  await vehicleStatusService.validateForDeal(vehicleId, tenantId, dealId);

  // Release old vehicle if any
  if (deal.vehicleId) {
    await vehicleStatusService.releaseReservation(deal.vehicleId, dealId, tenantId);
  }

  // Update deal and reserve new vehicle
  const updated = await prisma.deal.update({
    where: { id: dealId },
    data: { vehicleId },
    include: dealInclude,
  });

  await vehicleStatusService.reserveForDeal(vehicleId, dealId, tenantId);

  return toDealResponse(updated);
}

/**
 * Unlink a vehicle from a deal
 */
async unlinkVehicle(request: FastifyRequest, dealId: string): Promise<DealResponse> {
  const tenantId = request.tenant!.id;

  const deal = await prisma.deal.findFirst({
    where: { id: dealId, tenantId, deletedAt: null },
  });

  if (!deal) {
    throw new NotFoundError('Deal', dealId);
  }

  if (!deal.vehicleId) {
    throw new BadRequestError('Deal has no linked vehicle');
  }

  // Cannot unlink from won deal (vehicle is sold)
  if (deal.isWon) {
    throw new BadRequestError('Cannot unlink vehicle from a won deal - vehicle is sold');
  }

  // Release vehicle
  await vehicleStatusService.releaseReservation(deal.vehicleId, dealId, tenantId);

  // Update deal
  const updated = await prisma.deal.update({
    where: { id: dealId },
    data: { vehicleId: null },
    include: dealInclude,
  });

  return toDealResponse(updated);
}
```

**File:** `backend/src/modules/deals/deal.routes.ts`

**Add routes:**
```typescript
fastify.post('/:id/vehicle', {
  schema: {
    params: idParamSchema,
    body: z.object({ vehicleId: z.string().uuid() }),
  },
}, controller.linkVehicle.bind(controller));

fastify.delete('/:id/vehicle', {
  schema: {
    params: idParamSchema,
  },
}, controller.unlinkVehicle.bind(controller));
```

**Verification:**
- [ ] POST /deals/:id/vehicle links and reserves vehicle
- [ ] DELETE /deals/:id/vehicle unlinks and releases vehicle
- [ ] Error when linking to won/lost deal
- [ ] Error when unlinking from won deal

---

### Task 7: Add frontend mutation hooks

**File:** `frontend/src/hooks/api/useDeals.ts`

**Add hooks:**
```typescript
export function useLinkVehicle() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ dealId, vehicleId }: { dealId: string; vehicleId: string }) => {
      const response = await api.post(`/deals/${dealId}/vehicle`, { vehicleId });
      return response.data.data;
    },
    onSuccess: (data, { dealId }) => {
      queryClient.invalidateQueries({ queryKey: ['deal', dealId] });
      queryClient.invalidateQueries({ queryKey: ['deals'] });
      queryClient.invalidateQueries({ queryKey: ['vehicles'] });
    },
  });
}

export function useUnlinkVehicle() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (dealId: string) => {
      const response = await api.delete(`/deals/${dealId}/vehicle`);
      return response.data.data;
    },
    onSuccess: (data, dealId) => {
      queryClient.invalidateQueries({ queryKey: ['deal', dealId] });
      queryClient.invalidateQueries({ queryKey: ['deals'] });
      queryClient.invalidateQueries({ queryKey: ['vehicles'] });
    },
  });
}
```

**Verification:**
- [ ] useLinkVehicle hook works
- [ ] useUnlinkVehicle hook works
- [ ] Both invalidate relevant queries
- [ ] Vehicle list updates after link/unlink

---

## Files Modified

| File | Change |
|------|--------|
| `backend/src/modules/automotive/vehicles/vehicle-status.service.ts` | NEW - Status management service |
| `backend/src/modules/automotive/vehicles/index.ts` | Export vehicle status service |
| `backend/src/modules/deals/deal.service.ts` | Integrate status automation |
| `backend/src/modules/deals/deal.controller.ts` | Add link/unlink endpoints |
| `backend/src/modules/deals/deal.routes.ts` | Add link/unlink routes |
| `frontend/src/hooks/api/useDeals.ts` | Add link/unlink mutation hooks |

---

## Testing Checklist

**Status Automation:**
- [ ] Creating deal with vehicleId → vehicle status = RESERVED
- [ ] Moving deal to Won stage → vehicle status = SOLD
- [ ] Moving deal to Lost stage → vehicle status = IN_STOCK
- [ ] Deleting deal → vehicle status = IN_STOCK
- [ ] Changing vehicle on deal → old = IN_STOCK, new = RESERVED

**Edge Cases:**
- [ ] Cannot add SOLD vehicle to new deal (error)
- [ ] Cannot add vehicle already on another active deal (error)
- [ ] Can add same vehicle to new deal after old deal lost
- [ ] No crash if vehicle is deleted while on deal

**Non-Automotive:**
- [ ] Deals without vehicleId work exactly as before
- [ ] No errors when deal has no vehicleId
- [ ] Stage changes work for non-vehicle deals

---

## Rollback Plan

If issues occur:
1. Remove vehicleStatusService imports from deal.service.ts
2. Remove link/unlink endpoints and routes
3. Keep schema changes (safe - fields are optional)

---

## Non-Automotive Impact: NONE

All vehicle status automation only triggers when:
```typescript
if (deal.vehicleId) {
  // automotive logic
}
```

Non-automotive deals have `vehicleId = null`, so all new code is bypassed.

---

*Plan created: 2026-01-22*
