# PLAN: 03-04 Trade-In to Vehicle Conversion

**Phase:** 3 - Trade-In Processing
**Plan:** 4 of 6
**Requirements:** AUTO-08.5

## Overview

Implement conversion of accepted trade-ins to Vehicle inventory records. Includes data mapping, media copying, source tracking, and bidirectional linking.

## Reusable Patterns (from REUSABLE_PATTERNS_RESEARCH.md)

- **Vehicle creation**: Use existing vehicle.service.ts create pattern
- **Stock number generation**: Use existing generateStockNumber utility
- **Media copying**: Copy storage keys, no file duplication needed
- **Transaction pattern**: Use Prisma $transaction for atomicity

**IMPORTANT: No existing entity conversion patterns** - This is NEW functionality.

## Success Criteria

1. POST /automotive/trade-ins/:id/convert endpoint exists
2. Creates Vehicle from TradeIn data with proper field mapping
3. Copies all TradeInMediaItem records to VehicleMediaItem
4. Sets Vehicle.source = 'Trade-In' and Vehicle.sourceId = tradeInId
5. Sets TradeIn.convertedVehicleId = vehicleId
6. Only APPROVED trade-ins can be converted
7. Cannot convert already-converted trade-ins (ConflictError)
8. Trade-in status changes to COMPLETED after conversion

## Tasks

### Task 1: Create Conversion Service Method

**File:** `backend/src/modules/automotive/trade-in/trade-in.service.ts`

**Action:** Add convertToVehicle method:

```typescript
import { generateStockNumber } from '../vehicle/stock-number.js';

// Add to TradeInService class:

/**
 * Convert an approved trade-in to a Vehicle in inventory
 */
async convertToVehicle(request: FastifyRequest, tradeInId: string): Promise<{
  tradeIn: any;
  vehicle: any;
}> {
  const tenantId = (request as any).tenant!.id;
  const userId = (request as any).userId;

  const tradeIn = await prisma.tradeIn.findFirst({
    where: { id: tradeInId, tenantId, deletedAt: null },
    include: {
      branch: true,
      tradeInMedia: { where: { deletedAt: null } },
    },
  });

  if (!tradeIn) {
    throw new NotFoundError('TradeIn', tradeInId);
  }

  if (tradeIn.status !== 'APPROVED') {
    throw new BadRequestError(
      `Trade-in must be APPROVED before conversion. Current status: ${tradeIn.status}`
    );
  }

  if (tradeIn.convertedVehicleId) {
    throw new ConflictError(
      `Trade-in already converted to vehicle ${tradeIn.convertedVehicleId}`
    );
  }

  // Generate stock number
  const stockNumber = await generateStockNumber(tenantId);

  // Use transaction for atomicity
  const result = await prisma.$transaction(async (tx) => {
    // Create Vehicle from trade-in data
    const vehicle = await tx.vehicle.create({
      data: {
        tenantId,
        branchId: tradeIn.branchId,
        vin: tradeIn.vin,
        stockNumber,
        registrationNo: tradeIn.registrationNo,
        make: tradeIn.make,
        model: tradeIn.model,
        variant: tradeIn.variant,
        year: tradeIn.year,
        bodyType: tradeIn.bodyType,
        engineSize: tradeIn.engineSize,
        fuelType: tradeIn.fuelType,
        transmission: tradeIn.transmission,
        drivetrain: tradeIn.drivetrain,
        mileage: tradeIn.mileage,
        mileageUnit: tradeIn.mileageUnit,
        exteriorColor: tradeIn.exteriorColor,
        interiorColor: tradeIn.interiorColor,

        // Pricing: accepted value becomes cost price
        costPrice: tradeIn.acceptedValue || tradeIn.offeredValue,
        currency: tradeIn.currency,

        // Status and condition
        status: 'IN_STOCK',
        condition: 'Used', // Trade-ins are always used

        // Description from notes
        description: tradeIn.customerNotes
          ? `Trade-in from customer. ${tradeIn.customerNotes}`
          : 'Trade-in from customer.',
        notes: tradeIn.appraisalNotes,

        // Source tracking
        source: 'Trade-In',
        sourceId: tradeInId,
        purchaseDate: new Date(),

        // Audit
        createdBy: userId,
      },
    });

    // Copy media items
    if (tradeIn.tradeInMedia && tradeIn.tradeInMedia.length > 0) {
      await tx.vehicleMediaItem.createMany({
        data: tradeIn.tradeInMedia.map((item: any, index: number) => ({
          vehicleId: vehicle.id,
          tenantId,
          type: item.type === 'PHOTO' ? 'PHOTO' : item.type === 'VIDEO' ? 'VIDEO' : 'DOCUMENT',
          filename: item.filename,
          url: item.url, // Same storage key
          thumbnailUrl: item.thumbnailUrl,
          mimeType: item.mimeType,
          size: item.size,
          sortOrder: index,
          isPrimary: item.isPrimary,
          caption: item.caption,
          altText: item.altText,
          width: item.width,
          height: item.height,
          uploadedBy: userId,
        })),
      });
    }

    // Update trade-in with conversion info
    const updatedTradeIn = await tx.tradeIn.update({
      where: { id: tradeInId },
      data: {
        convertedVehicleId: vehicle.id,
        convertedAt: new Date(),
        convertedBy: userId,
        status: 'COMPLETED',
        internalNotes: tradeIn.internalNotes
          ? `${tradeIn.internalNotes}\n[${new Date().toISOString()}] Converted to vehicle ${stockNumber}`
          : `[${new Date().toISOString()}] Converted to vehicle ${stockNumber}`,
      },
      include: tradeInInclude,
    });

    return { tradeIn: updatedTradeIn, vehicle };
  });

  // Send notification
  const primaryContact = tradeIn.tradeInContacts?.find((c: any) => c.isPrimary);
  if (primaryContact) {
    await notificationDispatcher.dispatch({
      type: 'trade_in_converted',
      tenantId,
      userId: primaryContact.contactId,
      title: 'Trade-In Added to Inventory',
      message: `Your ${tradeIn.make} ${tradeIn.model} has been added to our inventory as stock #${stockNumber}`,
      link: `/automotive/vehicles/${result.vehicle.id}`,
      metadata: {
        tradeInId,
        vehicleId: result.vehicle.id,
        stockNumber,
      },
    }).catch(err => console.error('Failed to notify customer:', err));
  }

  return {
    tradeIn: toTradeInResponse(result.tradeIn),
    vehicle: result.vehicle, // Will be transformed by caller
  };
}
```

**Verification:** Conversion creates vehicle with all mapped fields

### Task 2: Add Conversion Controller Method

**File:** `backend/src/modules/automotive/trade-in/trade-in.controller.ts`

**Action:** Add convert handler:

```typescript
async convert(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as { id: string };

  const { tradeIn, vehicle } = await service.convertToVehicle(request, id);

  return reply.code(201).send(success({
    message: 'Trade-in converted to vehicle successfully',
    tradeIn,
    vehicle,
  }));
}
```

**Verification:** Controller returns both trade-in and vehicle

### Task 3: Add Conversion Route

**File:** `backend/src/modules/automotive/trade-in/trade-in.routes.ts`

**Action:** Add conversion route:

```typescript
// Conversion endpoint
app.post('/:id/convert', { handler: controller.convert.bind(controller) });
```

**Verification:** Endpoint accessible

### Task 4: Update Vehicle Include for Source

**File:** `backend/src/modules/automotive/vehicle/vehicle.service.ts`

**Action:** Include sourceTradeIn in vehicle queries (for display):

```typescript
const vehicleInclude = {
  branch: { select: { id: true, name: true, code: true } },
  sourceTradeIn: {
    select: {
      id: true,
      make: true,
      model: true,
      year: true,
      acceptedValue: true,
    },
  },
};
```

**Verification:** Vehicle detail shows source trade-in info

### Task 5: Update Vehicle Response Type

**File:** `frontend/src/types/vehicle.ts`

**Action:** Add source fields to Vehicle type:

```typescript
export interface Vehicle {
  // ... existing fields ...
  source: string | null;
  sourceId: string | null;
  sourceTradeIn?: {
    id: string;
    make: string;
    model: string;
    year: number;
    acceptedValue: number | null;
  } | null;
}
```

**Verification:** Frontend can display source information

### Task 6: Verify Bidirectional Linking

**Test:**
1. Create trade-in
2. Appraise → Approve → Convert
3. Verify Vehicle.sourceId = tradeIn.id
4. Verify TradeIn.convertedVehicleId = vehicle.id
5. Verify Vehicle detail shows source trade-in
6. Verify TradeIn detail shows converted vehicle

**Verification:** Both directions of the link work correctly

## Dependencies

- Plan 03-01 (TradeIn entity with conversion fields)
- Plan 03-02 (TradeIn API)
- Plan 03-03 (Approval workflow - trade-in must be APPROVED)
- Vehicle service (for stock number generation)

## Estimated Tasks: 6
