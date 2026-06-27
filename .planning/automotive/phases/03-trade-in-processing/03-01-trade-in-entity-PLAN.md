# PLAN: 03-01 Trade-In Entity and Migrations

**Phase:** 3 - Trade-In Processing
**Plan:** 1 of 6
**Requirements:** AUTO-07.1, AUTO-07.2, AUTO-07.3, AUTO-07.4, AUTO-07.5, AUTO-07.6, AUTO-07.8

## Overview

Create the TradeIn Prisma model with all fields for vehicle details, condition assessment, valuation, status workflow, and relationships to Contact/Deal/Branch. Follow existing Vehicle entity patterns.

## Reusable Patterns (from REUSABLE_PATTERNS_RESEARCH.md)

- **Vehicle model**: Copy field structure for vehicle details (VIN, make, model, year, specs)
- **DealContact junction**: Use for TradeInContact with roles (owner, co-owner)
- **VehicleMediaItem**: Copy for TradeInMediaItem
- **Status enum pattern**: Follow VehicleStatus pattern for TradeInStatus
- **Soft delete**: Follow deletedAt pattern from all entities
- **Audit fields**: createdBy, createdAt, updatedAt pattern

## Success Criteria

1. TradeIn Prisma model exists with all required fields
2. TradeInContact junction table exists with role support
3. TradeInMediaItem model exists for condition photos
4. TradeInStatus enum with proper workflow states
5. Migration creates all tables with proper indexes
6. TradeIn.source field ready for Vehicle.sourceId linking

## Tasks

### Task 1: Create TradeIn Prisma Model

**File:** `backend/prisma/schema.prisma`

**Action:** Add TradeIn model with fields:

```prisma
enum TradeInStatus {
  PENDING       // Initial submission
  APPRAISED     // Valuation completed
  PENDING_APPROVAL  // Awaiting manager approval (high value)
  APPROVED      // Manager approved
  REJECTED      // Manager rejected
  COMPLETED     // Accepted into inventory
  CANCELLED     // Customer cancelled
}

enum ConditionRating {
  EXCELLENT
  GOOD
  FAIR
  POOR
}

model TradeIn {
  id                   String   @id @default(uuid())
  tenantId             String   @map("tenant_id")
  branchId             String   @map("branch_id")

  // Vehicle details (copy from Vehicle model structure)
  vin                  String?  @db.VarChar(17)
  make                 String   @db.VarChar(50)
  model                String   @db.VarChar(50)
  variant              String?  @db.VarChar(100)
  year                 Int
  bodyType             String?  @map("body_type") @db.VarChar(50)
  engineSize           String?  @map("engine_size") @db.VarChar(20)
  fuelType             FuelType? @map("fuel_type")
  transmission         TransmissionType?
  drivetrain           DrivetrainType?
  mileage              Int      @default(0)
  mileageUnit          String   @default("km") @map("mileage_unit") @db.VarChar(5)
  exteriorColor        String?  @map("exterior_color") @db.VarChar(50)
  interiorColor        String?  @map("interior_color") @db.VarChar(50)
  registrationNo       String?  @map("registration_no") @db.VarChar(20)

  // Condition assessment
  exteriorCondition    ConditionRating? @map("exterior_condition")
  interiorCondition    ConditionRating? @map("interior_condition")
  mechanicalCondition  ConditionRating? @map("mechanical_condition")
  overallCondition     ConditionRating? @map("overall_condition")
  hasServiceHistory    Boolean  @default(false) @map("has_service_history")
  hasDamage            Boolean  @default(false) @map("has_damage")
  damageDescription    String?  @map("damage_description")

  // Valuation
  marketValue          Decimal? @map("market_value") @db.Decimal(12, 2)
  offeredValue         Decimal? @map("offered_value") @db.Decimal(12, 2)
  acceptedValue        Decimal? @map("accepted_value") @db.Decimal(12, 2)
  currency             String   @default("ZAR") @db.VarChar(3)

  // Status workflow
  status               TradeInStatus @default(PENDING)
  appraisedAt          DateTime? @map("appraised_at")
  appraisedBy          String?   @map("appraised_by")

  // Notes
  customerNotes        String?  @map("customer_notes")
  appraisalNotes       String?  @map("appraisal_notes")
  internalNotes        String?  @map("internal_notes")

  // Conversion tracking (for TradeIn → Vehicle)
  convertedVehicleId   String?  @map("converted_vehicle_id")
  convertedAt          DateTime? @map("converted_at")
  convertedBy          String?  @map("converted_by")

  // Audit
  createdBy            String   @map("created_by")
  createdAt            DateTime @default(now()) @map("created_at")
  updatedAt            DateTime @updatedAt @map("updated_at")
  deletedAt            DateTime? @map("deleted_at")

  // Relations
  tenant               Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  branch               Branch   @relation(fields: [branchId], references: [id], onDelete: Restrict)
  convertedVehicle     Vehicle? @relation("TradeInConversion", fields: [convertedVehicleId], references: [id])
  tradeInContacts      TradeInContact[]
  tradeInMedia         TradeInMediaItem[]
  dealTradeIns         DealTradeIn[]

  @@unique([tenantId, vin])
  @@index([tenantId])
  @@index([tenantId, branchId])
  @@index([tenantId, status])
  @@index([tenantId, make, model, year])
  @@index([convertedVehicleId])
  @@map("trade_ins")
}
```

**Verification:** Schema compiles without errors

### Task 2: Create TradeInContact Junction Table

**File:** `backend/prisma/schema.prisma`

**Action:** Add TradeInContact model (follow DealContact pattern):

```prisma
model TradeInContact {
  id          String   @id @default(uuid())
  tradeInId   String   @map("trade_in_id")
  contactId   String   @map("contact_id")
  role        String?  // "Owner", "Co-owner", "Representative"
  isPrimary   Boolean  @default(false) @map("is_primary")
  createdAt   DateTime @default(now()) @map("created_at")

  tradeIn     TradeIn  @relation(fields: [tradeInId], references: [id], onDelete: Cascade)
  contact     Contact  @relation(fields: [contactId], references: [id], onDelete: Cascade)

  @@unique([tradeInId, contactId])
  @@index([tradeInId])
  @@index([contactId])
  @@map("trade_in_contacts")
}
```

**Verification:** Junction table supports multiple contacts per trade-in

### Task 3: Create TradeInMediaItem Model

**File:** `backend/prisma/schema.prisma`

**Action:** Add TradeInMediaItem (copy VehicleMediaItem pattern):

```prisma
enum TradeInMediaType {
  PHOTO
  VIDEO
  DOCUMENT
}

model TradeInMediaItem {
  id           String   @id @default(uuid())
  tradeInId    String   @map("trade_in_id")
  tenantId     String   @map("tenant_id")
  type         TradeInMediaType @default(PHOTO)
  filename     String   @db.VarChar(255)
  url          String   // Storage key
  thumbnailUrl String?  @map("thumbnail_url")
  mimeType     String   @map("mime_type") @db.VarChar(100)
  size         Int
  sortOrder    Int      @default(0) @map("sort_order")
  isPrimary    Boolean  @default(false) @map("is_primary")
  caption      String?  @db.VarChar(500)
  altText      String?  @map("alt_text") @db.VarChar(200)
  category     String?  @db.VarChar(50) // "exterior", "interior", "damage", "documents"
  width        Int?
  height       Int?
  uploadedBy   String   @map("uploaded_by")
  createdAt    DateTime @default(now()) @map("created_at")
  deletedAt    DateTime? @map("deleted_at")

  tradeIn      TradeIn  @relation(fields: [tradeInId], references: [id], onDelete: Cascade)
  tenant       Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  @@index([tradeInId])
  @@index([tenantId])
  @@map("trade_in_media_items")
}
```

**Verification:** Media model includes category field for damage photos

### Task 4: Add DealTradeIn Junction (for multiple trade-ins per deal)

**File:** `backend/prisma/schema.prisma`

**Action:** Add DealTradeIn junction for AUTO-10.5:

```prisma
model DealTradeIn {
  id          String   @id @default(uuid())
  dealId      String   @map("deal_id")
  tradeInId   String   @map("trade_in_id")
  isPrimary   Boolean  @default(false) @map("is_primary")
  createdAt   DateTime @default(now()) @map("created_at")

  deal        Deal     @relation(fields: [dealId], references: [id], onDelete: Cascade)
  tradeIn     TradeIn  @relation(fields: [tradeInId], references: [id], onDelete: Cascade)

  @@unique([dealId, tradeInId])
  @@index([dealId])
  @@index([tradeInId])
  @@map("deal_trade_ins")
}
```

**Verification:** Junction allows multiple trade-ins per deal

### Task 5: Update Vehicle Model for Source Tracking

**File:** `backend/prisma/schema.prisma`

**Action:** Ensure Vehicle has source tracking for trade-in conversions:

```prisma
// In Vehicle model, add:
sourceTradeIn    TradeIn? @relation("TradeInConversion")
```

Note: Vehicle.source and Vehicle.sourceId fields already exist from previous implementation.

**Verification:** Vehicle can link back to source TradeIn

### Task 6: Run Migration

**Commands:**
```bash
npx prisma migrate dev --name add_trade_in_entity
npx prisma generate
```

**Verification:**
- Migration applies successfully
- Prisma client regenerated
- All new types available in TypeScript

## Dependencies

- None (first plan in Phase 3)
- Builds on Phase 2 Vehicle model for field consistency

## Estimated Tasks: 6
