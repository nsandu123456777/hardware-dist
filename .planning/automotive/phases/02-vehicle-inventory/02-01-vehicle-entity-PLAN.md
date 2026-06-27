# Plan 02-01: Vehicle Entity and Migrations

## Objective

Create the Vehicle Prisma model with all required fields, proper indexes, and database migration. This is the foundation for all vehicle inventory functionality.

## Requirements Addressed

- **AUTO-04.1**: Vehicle model exists (VIN, make, model, year, specs, pricing)
- **AUTO-04.3**: Stock number auto-generation (unique per tenant)
- **AUTO-04.4**: VIN validation (17 chars)
- **AUTO-04.5**: Vehicle status enum (in_stock, reserved, sold, in_transit, in_workshop)
- **AUTO-04.6**: Branch assignment (branchId FK)
- **AUTO-04.7**: Pricing fields (costPrice, listPrice, currency)
- **AUTO-04.8**: Specifications (engineSize, fuelType, transmission, drivetrain, colors)
- **AUTO-04.9**: Soft delete (deletedAt field)
- **AUTO-04.10**: Audit fields (createdBy, createdAt, updatedAt)

## Dependencies

- Phase 1 complete (Branch entity exists)

## Must Have (Observable Truths)

1. `npx prisma migrate dev` succeeds without errors
2. Vehicle model exists in schema with all fields per AUTO-04
3. Indexes exist for [tenantId], [tenantId, branchId], [tenantId, status], [tenantId, make, model, year]
4. Unique constraints on [tenantId, stockNumber] and [tenantId, vin]
5. Stock number generation utility exists and returns unique values

---

## Tasks

### Task 1: Create Vehicle Prisma Model

**File:** `backend/prisma/schema.prisma`
**Action:** Add Vehicle model after BranchStaff model

```prisma
// Vehicle status for automotive inventory
enum VehicleStatus {
  IN_STOCK
  RESERVED
  SOLD
  IN_TRANSIT
  IN_WORKSHOP
}

// Vehicle fuel type
enum FuelType {
  PETROL
  DIESEL
  HYBRID
  ELECTRIC
  PLUGIN_HYBRID
  OTHER
}

// Vehicle transmission type
enum TransmissionType {
  MANUAL
  AUTOMATIC
  CVT
  DCT
  OTHER
}

// Vehicle drivetrain type
enum DrivetrainType {
  FWD
  RWD
  AWD
  FOUR_WD
}

// Vehicle - Core inventory entity for automotive tenants
model Vehicle {
  id              String         @id @default(uuid())
  tenantId        String         @map("tenant_id")
  branchId        String         @map("branch_id")

  // Identification
  vin             String?        // Vehicle Identification Number (17 chars)
  stockNumber     String         @map("stock_number") // Auto-generated per tenant
  registrationNo  String?        @map("registration_no")

  // Vehicle details
  make            String         // "Toyota"
  model           String         // "Hilux"
  variant         String?        // "2.8 GD-6 Legend"
  year            Int
  bodyType        String?        @map("body_type") // "Bakkie", "SUV", "Sedan"

  // Specs
  engineSize      String?        @map("engine_size") // "2.8L"
  engineCode      String?        @map("engine_code")
  fuelType        FuelType?      @map("fuel_type")
  transmission    TransmissionType?
  drivetrain      DrivetrainType?
  seats           Int?
  doors           Int?
  mileage         Int            @default(0)
  mileageUnit     String         @default("km") @map("mileage_unit")

  // Colors
  exteriorColor   String?        @map("exterior_color")
  interiorColor   String?        @map("interior_color")

  // Pricing
  costPrice       Decimal?       @db.Decimal(12, 2) @map("cost_price")
  listPrice       Decimal?       @db.Decimal(12, 2) @map("list_price")
  salePrice       Decimal?       @db.Decimal(12, 2) @map("sale_price")
  currency        String         @default("ZAR")

  // Status
  status          VehicleStatus  @default(IN_STOCK)
  condition       String?        // "New", "Used", "Demo"

  // Features and notes
  features        String[]       @default([])
  description     String?
  notes           String?        // Internal notes

  // Dates
  purchaseDate    DateTime?      @map("purchase_date")
  soldDate        DateTime?      @map("sold_date")
  arrivalDate     DateTime?      @map("arrival_date")

  // Source tracking
  source          String?        // "Trade-In", "Auction", "Purchase", "Consignment"
  sourceId        String?        @map("source_id") // Link to trade-in ID if applicable

  // Audit
  createdBy       String         @map("created_by")
  createdAt       DateTime       @default(now()) @map("created_at")
  updatedAt       DateTime       @updatedAt @map("updated_at")
  deletedAt       DateTime?      @map("deleted_at")

  // Relations
  tenant          Tenant         @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  branch          Branch         @relation(fields: [branchId], references: [id])
  createdByUser   User           @relation("VehicleCreator", fields: [createdBy], references: [id])
  mediaItems      VehicleMediaItem[]

  // Indexes
  @@unique([tenantId, stockNumber])
  @@unique([tenantId, vin])
  @@index([tenantId])
  @@index([tenantId, branchId])
  @@index([tenantId, status])
  @@index([tenantId, make, model, year])
  @@index([tenantId, branchId, status])
  @@index([branchId])
  @@index([createdBy])

  @@map("vehicles")
}
```

**Verify:** Model compiles: `npx prisma format` succeeds
**Done:** Vehicle model with all fields, enums, and indexes in schema.prisma

---

### Task 2: Add Vehicle Relations to Existing Models

**File:** `backend/prisma/schema.prisma`
**Action:** Add Vehicle relation to Tenant, Branch, and User models

In Tenant model, add:
```prisma
  vehicles        Vehicle[]
```

In Branch model, add:
```prisma
  vehicles        Vehicle[]
```

In User model, add:
```prisma
  createdVehicles Vehicle[]     @relation("VehicleCreator")
```

**Verify:** `npx prisma format` succeeds
**Done:** Relations added to Tenant, Branch, User models

---

### Task 3: Run Database Migration

**File:** New migration file
**Action:** Generate and apply migration

```bash
cd backend
npx prisma migrate dev --name add_vehicle_entity
```

**Verify:** Migration succeeds, vehicles table exists in database
**Done:** Migration applied, `vehicles` table created with all columns and indexes

---

### Task 4: Create Stock Number Generator Utility

**File:** `backend/src/modules/automotive/utils/stock-number.ts`
**Action:** Create utility for generating unique stock numbers

```typescript
import { prisma } from '../../../config/index.js';

interface StockNumberOptions {
  prefix?: string; // e.g., "V" for vehicle
  year?: boolean; // Include year in format
}

/**
 * Generate a unique stock number for a tenant
 * Format: V-{YYMM}-{SEQUENCE}
 * Example: V-2601-00001
 */
export async function generateStockNumber(
  tenantId: string,
  options: StockNumberOptions = {}
): Promise<string> {
  const { prefix = 'V', year = true } = options;

  const now = new Date();
  const yearMonth = year
    ? `${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}`
    : '';

  const basePrefix = year ? `${prefix}-${yearMonth}` : prefix;

  // Get the highest existing stock number with this prefix for this tenant
  const pattern = `${basePrefix}-%`;

  const result = await prisma.$queryRaw<[{ max_seq: string | null }]>`
    SELECT MAX(SUBSTRING(stock_number FROM ${basePrefix.length + 2})) as max_seq
    FROM vehicles
    WHERE tenant_id = ${tenantId}
      AND stock_number LIKE ${pattern}
      AND deleted_at IS NULL
  `;

  const currentMax = result[0]?.max_seq ? parseInt(result[0].max_seq, 10) : 0;
  const nextSeq = String(currentMax + 1).padStart(5, '0');

  return `${basePrefix}-${nextSeq}`;
}

/**
 * Validate VIN format (17 alphanumeric, excluding I, O, Q)
 */
export function validateVin(vin: string): { valid: boolean; error?: string } {
  if (!vin) {
    return { valid: true }; // VIN is optional
  }

  // Remove any whitespace
  const cleanVin = vin.replace(/\s/g, '').toUpperCase();

  if (cleanVin.length !== 17) {
    return { valid: false, error: 'VIN must be exactly 17 characters' };
  }

  // VIN cannot contain I, O, or Q
  if (/[IOQ]/.test(cleanVin)) {
    return { valid: false, error: 'VIN cannot contain letters I, O, or Q' };
  }

  // VIN must be alphanumeric
  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(cleanVin)) {
    return { valid: false, error: 'VIN must contain only alphanumeric characters' };
  }

  return { valid: true };
}
```

**Verify:** TypeScript compiles without errors
**Done:** Stock number generator and VIN validator utilities created

---

### Task 5: Create Vehicle Types

**File:** `backend/src/modules/automotive/vehicle/vehicle.types.ts`
**Action:** Create TypeScript types for Vehicle

```typescript
import type { VehicleStatus, FuelType, TransmissionType, DrivetrainType } from '@prisma/client';

export interface VehicleResponse {
  id: string;
  tenantId: string;
  branchId: string;

  // Identification
  vin: string | null;
  stockNumber: string;
  registrationNo: string | null;

  // Vehicle details
  make: string;
  model: string;
  variant: string | null;
  year: number;
  bodyType: string | null;

  // Specs
  engineSize: string | null;
  engineCode: string | null;
  fuelType: FuelType | null;
  transmission: TransmissionType | null;
  drivetrain: DrivetrainType | null;
  seats: number | null;
  doors: number | null;
  mileage: number;
  mileageUnit: string;

  // Colors
  exteriorColor: string | null;
  interiorColor: string | null;

  // Pricing
  costPrice: number | null;
  listPrice: number | null;
  salePrice: number | null;
  currency: string;

  // Status
  status: VehicleStatus;
  condition: string | null;

  // Features
  features: string[];
  description: string | null;

  // Dates
  purchaseDate: string | null;
  soldDate: string | null;
  arrivalDate: string | null;

  // Source
  source: string | null;

  // Relations (optional includes)
  branch?: {
    id: string;
    name: string;
    code: string;
  };
  primaryImage?: {
    id: string;
    url: string;
    thumbnailUrl: string | null;
  } | null;

  // Audit
  createdAt: string;
  updatedAt: string;
}

export interface CreateVehicleInput {
  branchId: string;
  vin?: string;
  stockNumber?: string; // Auto-generated if not provided
  registrationNo?: string;
  make: string;
  model: string;
  variant?: string;
  year: number;
  bodyType?: string;
  engineSize?: string;
  engineCode?: string;
  fuelType?: FuelType;
  transmission?: TransmissionType;
  drivetrain?: DrivetrainType;
  seats?: number;
  doors?: number;
  mileage?: number;
  mileageUnit?: string;
  exteriorColor?: string;
  interiorColor?: string;
  costPrice?: number;
  listPrice?: number;
  salePrice?: number;
  currency?: string;
  status?: VehicleStatus;
  condition?: string;
  features?: string[];
  description?: string;
  notes?: string;
  purchaseDate?: string;
  arrivalDate?: string;
  source?: string;
  sourceId?: string;
}

export interface UpdateVehicleInput {
  branchId?: string;
  vin?: string;
  registrationNo?: string;
  make?: string;
  model?: string;
  variant?: string;
  year?: number;
  bodyType?: string;
  engineSize?: string;
  engineCode?: string;
  fuelType?: FuelType;
  transmission?: TransmissionType;
  drivetrain?: DrivetrainType;
  seats?: number;
  doors?: number;
  mileage?: number;
  mileageUnit?: string;
  exteriorColor?: string;
  interiorColor?: string;
  costPrice?: number;
  listPrice?: number;
  salePrice?: number;
  currency?: string;
  status?: VehicleStatus;
  condition?: string;
  features?: string[];
  description?: string;
  notes?: string;
  purchaseDate?: string;
  soldDate?: string;
  arrivalDate?: string;
  source?: string;
  sourceId?: string;
}

export interface ListVehicleQuery {
  page?: number;
  limit?: number;
  search?: string;
  branchId?: string;
  status?: VehicleStatus | VehicleStatus[];
  make?: string;
  model?: string;
  year?: number;
  minYear?: number;
  maxYear?: number;
  minPrice?: number;
  maxPrice?: number;
  condition?: string;
  fuelType?: FuelType;
  transmission?: TransmissionType;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}
```

**Verify:** TypeScript compiles without errors
**Done:** Vehicle types created with full type coverage

---

## Files Created/Modified

| File | Action | Purpose |
|------|--------|---------|
| `backend/prisma/schema.prisma` | Modify | Add Vehicle model and enums |
| `backend/prisma/migrations/*/` | Create | Database migration |
| `backend/src/modules/automotive/utils/stock-number.ts` | Create | Stock number generation |
| `backend/src/modules/automotive/vehicle/vehicle.types.ts` | Create | TypeScript types |

## Verification

```bash
# Run migration
cd backend && npx prisma migrate dev --name add_vehicle_entity

# Verify schema
npx prisma format

# Check types compile
npx tsc --noEmit
```

## Definition of Done

- [ ] Vehicle model exists in schema with all fields
- [ ] Enums (VehicleStatus, FuelType, TransmissionType, DrivetrainType) exist
- [ ] Migration applied successfully
- [ ] Stock number generator returns unique values
- [ ] VIN validator checks format correctly
- [ ] TypeScript types compile without errors

---

*Plan: 02-01*
*Phase: 2 - Vehicle Inventory*
*Depends on: Phase 1 (Branch exists)*
*Estimated tasks: 5*
