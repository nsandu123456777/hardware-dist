# DeepOne Automotive CRM - Enterprise Specification
**Group1 Auto Implementation**

> **CODE SAMPLES WARNING**: This document contains conceptual code samples that may NOT match
> the actual codebase patterns. DO NOT copy code from this document.
> For implementation patterns, ALWAYS reference: `.planning/CODEBASE_PATTERNS.md`

**Created:** 2026-01-21
**Based on:** Zorah CRM codebase (commit `044df254`)
**Research Source:** `.planning/ENTERPRISE_AUTOMOTIVE_RESEARCH.md`

---

## Executive Summary

This document specifies the enterprise automotive customization for Group1 Auto, a multi-brand dealership group with 12+ branches across South Africa. The implementation leverages Zorah CRM's multi-tenant foundation while adding automotive-specific entities and workflows.

**Key Architectural Decision:** Implement as a **single tenant with Branch entity** (not parent/child tenants) to enable:
- Shared contact database with cross-branch visibility
- Cross-branch vehicle search and transfer
- Corporate "Master" access layer with full visibility
- Internal branch communication via existing Team Channels

**Scope:** Vehicle inventory, trade-in workflow, service management, enhanced deal pipeline, F&I products, and branch-based access control.

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [Entity Specifications](#2-entity-specifications)
3. [Existing Entity Modifications](#3-existing-entity-modifications)
4. [Permission Model](#4-permission-model)
5. [Module Breakdown](#5-module-breakdown)
6. [Data Flow Diagrams](#6-data-flow-diagrams)
7. [Integration Points](#7-integration-points)
8. [UI Pages Required](#8-ui-pages-required)
9. [Migration & Setup](#9-migration-setup)
10. [Market Intelligence Agent](#10-market-intelligence-agent)
11. [Reconditioning Workflow](#11-reconditioning-workflow)
12. [F&I Product Tracking](#12-fi-product-tracking)
13. [Data Migration Strategy](#13-data-migration-strategy)

---

## 1. Architecture Overview

### 1.1 Conceptual Model

```
┌─────────────────────────────────────────────────────────────────┐
│                       Group1 Auto (Tenant)                      │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────┐                                              │
│  │   Master     │  ← Corporate layer (full visibility)         │
│  │ Access Level │                                              │
│  └──────────────┘                                              │
│         │                                                       │
│         ├─────────────┬─────────────┬─────────────┐            │
│         ▼             ▼             ▼             ▼            │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐       │
│  │ Branch:  │  │ Branch:  │  │ Branch:  │  │ Branch:  │       │
│  │ Alberton │  │ Midrand  │  │TheGlen   │  │ Edenvale │  ...  │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘       │
│       │             │             │             │              │
│       ├─Users       ├─Users       ├─Users       ├─Users        │
│       ├─Vehicles    ├─Vehicles    ├─Vehicles    ├─Vehicles     │
│       ├─Deals       ├─Deals       ├─Deals       ├─Deals        │
│       └─Services    └─Services    └─Services    └─Services     │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │         Shared Resources (Tenant-Wide)                   │  │
│  ├──────────────────────────────────────────────────────────┤  │
│  │  • Contacts (with primaryBranchId)                       │  │
│  │  • Activities/Communication History                      │  │
│  │  • Team Channels (cross-branch messaging)               │  │
│  │  • Products (F&I products, parts)                       │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

### 1.2 Entity Relationship Diagram

```
┌──────────────┐       ┌──────────────┐       ┌──────────────┐
│   Contact    │──────▶│    Branch    │◀──────│     User     │
│              │ primary│              │ branch│  (TenantUser)│
│ primaryBranch│ Branch │ name, code   │  Id   │   roleId     │
│ customFields │   Id   │ location     │       │              │
└──────────────┘       │ brands[]     │       └──────────────┘
      │                └──────────────┘              │
      │                       ▲                      │
      │                       │                      │
      │                       │                      ▼
      ▼                       │               ┌──────────────┐
┌──────────────┐              │               │     Deal     │
│   Vehicle    │──────────────┘               │              │
│              │ branchId                     │ pipelineId   │
│ VIN, make    │                              │ stageId      │
│ model, year  │◀─────────────────────────────│ vehicleId    │
│ status       │                              │ tradeInId    │
│ branchId     │                              └──────────────┘
└──────────────┘                                     │
      │                                              │
      │                                              ▼
      │                                       ┌──────────────┐
      │                                       │   TradeIn    │
      │                                       │              │
      │                                       │ stage        │
      │                                       │ valuations   │
      └───────────────────────────────────────│ convertedTo  │
                  (after acquisition)         │   VehicleId  │
                                              └──────────────┘
                                                     │
                                                     │
      ┌──────────────┐                              │
      │   Service    │◀─────────────────────────────┘
      │  Job Card    │
      │              │
      │ vehicleId    │
      │ contactId    │
      │ branchId     │
      │ technicianId │
      │ parts[]      │
      └──────────────┘
             │
             ▼
      ┌──────────────┐
      │   Part       │
      │              │
      │ SKU, desc    │
      │ branchId     │
      │ quantity     │
      │ binLocation  │
      └──────────────┘
```

### 1.3 Access Control Model

**Three-Tier Access Structure:**

1. **Master/Corporate Level**
   - NOT a branch (special `branchId = null`)
   - Role: `Corporate` or flag `isCorporate = true`
   - Permissions: View ALL branches, aggregate reporting
   - Users: Executives, finance team, group managers

2. **Branch Level**
   - Each physical dealership is a Branch
   - Users assigned to ONE branch (`TenantUser.branchId`)
   - Permissions: View own branch data, limited cross-branch (vehicle search)
   - Users: Branch managers, sales reps, service advisors

3. **Record Level**
   - Existing owner-based permissions (own/team/all)
   - Enhanced with branch filtering
   - Example: Sales rep sees only their deals, branch manager sees all branch deals

---

## 2. Entity Specifications

### 2.1 Branch Entity

**Purpose:** Represent dealership locations within the Group1 Auto tenant

**Location:** `backend/prisma/schema.prisma` (NEW)

```prisma
model Branch {
  id              String    @id @default(uuid())
  tenantId        String    @map("tenant_id")
  name            String    // "Alberton", "Midrand", etc.
  code            String    // "ALB", "MID" - for internal reference
  slug            String    // URL-friendly identifier

  // Location
  province        String?   // "Gauteng", "Western Cape", etc.
  city            String?
  addressLine1    String?   @map("address_line_1")
  addressLine2    String?   @map("address_line_2")
  postalCode      String?   @map("postal_code")
  phone           String?
  email           String?

  // Brands offered at this branch
  brands          String[]  @default([]) // ["OMODA", "Nissan", "Renault"]

  // Service configuration
  hasServiceCenter Boolean  @default(true) @map("has_service_center")
  hasPartsDepot    Boolean  @default(false) @map("has_parts_depot")

  // Status
  isActive        Boolean   @default(true) @map("is_active")
  openedAt        DateTime? @map("opened_at")

  // Audit
  createdAt       DateTime  @default(now()) @map("created_at")
  updatedAt       DateTime  @updatedAt @map("updated_at")
  deletedAt       DateTime? @map("deleted_at")

  // Settings (JSON blob for flexibility)
  settings        Json      @default("{}") // { targetMonthlySales, serviceCapacity, etc. }

  // Relations
  tenant          Tenant    @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  users           TenantUser[]
  vehicles        Vehicle[]
  deals           Deal[]
  services        ServiceJob[]
  parts           Part[]
  contacts        Contact[] @relation("PrimaryBranch")

  @@unique([tenantId, code])
  @@unique([tenantId, slug])
  @@index([tenantId])
  @@index([tenantId, isActive])
  @@map("branches")
}
```

**Indexes:**
- `(tenantId)` - All branch queries are tenant-scoped
- `(tenantId, isActive)` - Filter active branches
- `(tenantId, code)` - Lookup by branch code
- `(tenantId, slug)` - Public URLs (future)

---

### 2.2 Vehicle Entity

**Purpose:** Track individual vehicles in inventory (NOT using Product entity)

**Location:** `backend/prisma/schema.prisma` (NEW)

```prisma
model Vehicle {
  id              String        @id @default(uuid())
  tenantId        String        @map("tenant_id")
  branchId        String        @map("branch_id")

  // Identification
  vin             String        @unique // Vehicle Identification Number
  stockNumber     String?       @map("stock_number")
  registrationNo  String?       @map("registration_no")

  // Vehicle Details
  make            String        // "OMODA", "Nissan", etc.
  model           String
  variant         String?       // "C5 Premium", "X-Trail Tekna"
  year            Int
  color           String?
  mileage         Int?          // in km
  engineNumber    String?       @map("engine_number")
  transmission    String?       // "Automatic", "Manual"
  fuelType        String?       @map("fuel_type") // "Petrol", "Diesel", "Electric"

  // Classification
  condition       VehicleCondition  @default(used) // new, used, demo
  category        VehicleCategory   @default(car)   // car, suv, bakkie, commercial

  // Status
  status          VehicleStatus     @default(in_stock)
  daysInStock     Int               @default(0) @map("days_in_stock") // Auto-computed

  // Pricing
  costPrice       Decimal       @default(0) @map("cost_price") @db.Decimal(15, 2)
  listPrice       Decimal       @default(0) @map("list_price") @db.Decimal(15, 2)
  askingPrice     Decimal       @default(0) @map("asking_price") @db.Decimal(15, 2)
  currency        String        @default("ZAR")

  // Media
  primaryImageUrl String?       @map("primary_image_url")
  images          Json?         @default("[]") // [{ url, key, order, caption }]
  videos          Json?         @default("[]") // [{ url, key, duration }]

  // Features
  features        String[]      @default([]) // ["Leather Seats", "Sunroof", ...]

  // History & Documents
  serviceHistory  Json?         @map("service_history") // From DMS or manual entry
  hasWarranty     Boolean       @default(false) @map("has_warranty")
  warrantyExpiry  DateTime?     @map("warranty_expiry")

  // Trade-in info (if acquired via trade)
  acquiredVia     String?       @map("acquired_via") // "trade_in", "auction", "transfer"
  tradeInId       String?       @map("trade_in_id")  // Link to TradeIn if applicable

  // Custom fields for flexibility
  customFields    Json          @default("{}") @map("custom_fields")

  // Audit
  createdBy       String        @map("created_by")
  createdAt       DateTime      @default(now()) @map("created_at")
  updatedAt       DateTime      @updatedAt @map("updated_at")
  deletedAt       DateTime?     @map("deleted_at")
  soldAt          DateTime?     @map("sold_at")

  // Relations
  tenant          Tenant        @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  branch          Branch        @relation(fields: [branchId], references: [id])
  deals           Deal[]
  serviceJobs     ServiceJob[]
  tradeIn         TradeIn?      @relation("TradeInConverted", fields: [tradeInId], references: [id])

  @@index([tenantId])
  @@index([tenantId, branchId])
  @@index([tenantId, status])
  @@index([tenantId, make, model])
  @@index([tenantId, year])
  @@index([tenantId, condition])
  @@index([vin])
  @@index([stockNumber])
  @@map("vehicles")
}

enum VehicleCondition {
  new
  used
  demo
  certified_pre_owned
}

enum VehicleCategory {
  car
  suv
  bakkie      // South African term for pickup truck
  commercial
  motorcycle
}

enum VehicleStatus {
  in_stock
  sold
  reserved
  in_transit
  trade_in_pending
  reconditioning
  on_hold
  transferred
}
```

**Indexes:**
- `(tenantId, branchId)` - Primary branch-scoped queries
- `(tenantId, status)` - Inventory availability filtering
- `(tenantId, make, model)` - Search by vehicle type
- `(vin)` - Unique vehicle lookup
- `(stockNumber)` - Quick dealer reference

---

### 2.3 TradeIn Entity

**Purpose:** Manage trade-in appraisal and acquisition workflow

**Location:** `backend/prisma/schema.prisma` (NEW)

```prisma
model TradeIn {
  id              String         @id @default(uuid())
  tenantId        String         @map("tenant_id")
  branchId        String         @map("branch_id")
  dealId          String?        @map("deal_id") // Link to associated deal
  contactId       String         @map("contact_id")

  // Vehicle Details (entered during appraisal)
  vin             String?
  registrationNo  String?        @map("registration_no")
  make            String
  model           String
  variant         String?
  year            Int
  mileage         Int
  color           String?

  // Appraisal Stage
  stage           TradeInStage   @default(appraisal_requested)

  // Condition Assessment (populated during appraisal)
  condition       Json?          // { exterior, interior, mechanical, tyres, notes }
  photos          Json?          @default("[]") // [{ url, key, category }]

  // Valuations (multiple sources)
  valuations      Json?          // [{ source: "AutoTrader", value: 150000, date }]
  bookValue       Decimal?       @map("book_value") @db.Decimal(15, 2)
  estimatedValue  Decimal?       @map("estimated_value") @db.Decimal(15, 2)

  // Offer
  offerAmount     Decimal?       @map("offer_amount") @db.Decimal(15, 2)
  offerValidUntil DateTime?      @map("offer_valid_until")
  offerMadeAt     DateTime?      @map("offer_made_at")
  offerMadeBy     String?        @map("offer_made_by") // userId

  // Negotiation
  counterOffers   Json?          @default("[]") @map("counter_offers") // [{ amount, by, at }]

  // Finance Settlement (if vehicle is financed)
  hasFinance      Boolean        @default(false) @map("has_finance")
  financeHouse    String?        @map("finance_house")
  settlementAmount Decimal?      @map("settlement_amount") @db.Decimal(15, 2)
  settlementLetter String?       @map("settlement_letter") // GCS key
  settlementDate  DateTime?      @map("settlement_date")

  // Equity Calculation
  equity          Decimal?       @db.Decimal(15, 2) // offerAmount - settlementAmount
  equityType      EquityType?    @map("equity_type")

  // Negative Equity Handling (when settlementAmount > offerAmount)
  negativeEquityHandling    NegativeEquityHandling?  @map("negative_equity_handling")
  negativeEquityAmount      Decimal?                 @map("negative_equity_amount") @db.Decimal(15, 2) // Absolute shortfall
  negativeEquityApprovedBy  String?                  @map("negative_equity_approved_by")
  negativeEquityApprovedAt  DateTime?                @map("negative_equity_approved_at")
  negativeEquityNotes       String?                  @map("negative_equity_notes")

  // Approval (for offers above guidelines)
  requiresApproval Boolean       @default(false) @map("requires_approval")
  approvedBy      String?        @map("approved_by") // userId
  approvedAt      DateTime?      @map("approved_at")
  approvalNotes   String?        @map("approval_notes")

  // Acquisition
  acquiredAt      DateTime?      @map("acquired_at")
  convertedToVehicleId String?   @unique @map("converted_to_vehicle_id")

  // Rejection
  rejectedAt      DateTime?      @map("rejected_at")
  rejectionReason String?        @map("rejection_reason")

  // Custom fields
  customFields    Json           @default("{}") @map("custom_fields")

  // Audit
  createdBy       String         @map("created_by")
  createdAt       DateTime       @default(now()) @map("created_at")
  updatedAt       DateTime       @updatedAt @map("updated_at")
  deletedAt       DateTime?      @map("deleted_at")

  // Relations
  tenant          Tenant         @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  branch          Branch         @relation(fields: [branchId], references: [id])
  deal            Deal?          @relation(fields: [dealId], references: [id])
  contact         Contact        @relation(fields: [contactId], references: [id])
  convertedVehicle Vehicle?      @relation("TradeInConverted")

  @@index([tenantId])
  @@index([tenantId, branchId])
  @@index([tenantId, stage])
  @@index([tenantId, contactId])
  @@index([dealId])
  @@map("trade_ins")
}

enum TradeInStage {
  appraisal_requested
  appraised
  offer_made
  negotiating
  offer_accepted
  offer_rejected
  settlement_confirmed
  acquired
  converted_to_inventory
}

enum EquityType {
  positive  // Customer gets credit
  negative  // Customer owes money
  neutral   // Break-even
}

enum NegativeEquityHandling {
  rolled_into_finance    // Default - shortfall added to new vehicle finance
  customer_pays_cash     // Customer brings cash for the shortfall
  dealership_absorbs     // Rare - dealership eats the loss
  deal_cancelled         // Customer walks away
}
```

**Indexes:**
- `(tenantId, branchId)` - Branch-scoped trade-ins
- `(tenantId, stage)` - Workflow filtering
- `(tenantId, contactId)` - Customer trade-in history
- `(dealId)` - Link to associated sale

---

### 2.4 ServiceJob Entity

**Purpose:** Workshop job cards for vehicle servicing and repairs

**Location:** `backend/prisma/schema.prisma` (NEW)

```prisma
model ServiceJob {
  id              String         @id @default(uuid())
  tenantId        String         @map("tenant_id")
  branchId        String         @map("branch_id")

  // Job Identification
  jobNumber       String         @map("job_number")
  jobType         ServiceJobType @map("job_type")

  // Customer & Vehicle
  contactId       String         @map("contact_id")
  vehicleId       String?        @map("vehicle_id") // Null if walk-in with no vehicle record

  // Walk-in vehicle details (if vehicleId is null)
  walkInVehicle   Json?          @map("walk_in_vehicle") // { vin, make, model, year, mileage }

  // Scheduling
  scheduledAt     DateTime?      @map("scheduled_at")
  bayId           String?        @map("bay_id") // Future: ServiceBay entity
  technicianId    String?        @map("technician_id")
  estimatedHours  Decimal?       @map("estimated_hours") @db.Decimal(5, 2)

  // Status
  status          ServiceJobStatus @default(pending)

  // Work Description
  customerConcern String?        @map("customer_concern") @db.Text
  diagnosis       String?        @db.Text
  workPerformed   String?        @map("work_performed") @db.Text

  // Parts & Labor
  parts           Json           @default("[]") // [{ partId, quantity, price }]
  labor           Json           @default("[]") // [{ description, hours, rate }]

  // Pricing
  partsTotal      Decimal        @default(0) @map("parts_total") @db.Decimal(15, 2)
  laborTotal      Decimal        @default(0) @map("labor_total") @db.Decimal(15, 2)
  subtotal        Decimal        @default(0) @db.Decimal(15, 2)
  taxAmount       Decimal        @default(0) @map("tax_amount") @db.Decimal(15, 2)
  total           Decimal        @default(0) @db.Decimal(15, 2)
  currency        String         @default("ZAR")

  // Completion
  completedAt     DateTime?      @map("completed_at")
  completedBy     String?        @map("completed_by")
  qualityCheckBy  String?        @map("quality_check_by")
  qualityCheckAt  DateTime?      @map("quality_check_at")

  // Customer Approval
  requiresApproval Boolean       @default(false) @map("requires_approval")
  approvedByCustomer Boolean     @default(false) @map("approved_by_customer")
  approvedAt      DateTime?      @map("approved_at")

  // Warranty
  isWarrantyWork  Boolean        @default(false) @map("is_warranty_work")
  warrantyClaim   String?        @map("warranty_claim") // OEM claim number

  // Custom fields
  customFields    Json           @default("{}") @map("custom_fields")

  // Audit
  createdBy       String         @map("created_by")
  createdAt       DateTime       @default(now()) @map("created_at")
  updatedAt       DateTime       @updatedAt @map("updated_at")
  deletedAt       DateTime?      @map("deleted_at")

  // Relations
  tenant          Tenant         @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  branch          Branch         @relation(fields: [branchId], references: [id])
  contact         Contact        @relation(fields: [contactId], references: [id])
  vehicle         Vehicle?       @relation(fields: [vehicleId], references: [id])

  @@unique([tenantId, jobNumber])
  @@index([tenantId])
  @@index([tenantId, branchId])
  @@index([tenantId, status])
  @@index([tenantId, contactId])
  @@index([tenantId, vehicleId])
  @@index([scheduledAt])
  @@map("service_jobs")
}

enum ServiceJobType {
  maintenance       // Regular service
  repair            // Breakdown repair
  warranty          // Warranty work
  inspection        // Pre-purchase, roadworthy
  diagnostic        // Diagnosis only
  recall            // OEM recall
}

enum ServiceJobStatus {
  pending           // Scheduled, not started
  in_progress       // Technician working
  awaiting_parts    // Waiting for parts
  awaiting_approval // Waiting for customer approval
  quality_check     // Work complete, QC pending
  ready_for_delivery
  completed
  cancelled
}
```

**Indexes:**
- `(tenantId, branchId)` - Branch service workload
- `(tenantId, status)` - Active jobs filtering
- `(tenantId, contactId)` - Customer service history
- `(tenantId, vehicleId)` - Vehicle service history
- `(scheduledAt)` - Workshop scheduling

---

### 2.5 Part Entity

**Purpose:** Parts inventory management (shared system with vehicles)

**Location:** `backend/prisma/schema.prisma` (NEW)

```prisma
model Part {
  id              String    @id @default(uuid())
  tenantId        String    @map("tenant_id")
  branchId        String    @map("branch_id")

  // Identification
  sku             String
  partNumber      String?   @map("part_number") // OEM part number
  description     String
  category        String?   // "Engine", "Brakes", "Electrical", etc.

  // Compatibility
  makes           String[]  @default([]) // ["Nissan", "Renault"]
  models          String[]  @default([]) // ["X-Trail", "Qashqai"]

  // Inventory
  quantity        Int       @default(0)
  minQuantity     Int       @default(0) @map("min_quantity") // Reorder threshold
  binLocation     String?   @map("bin_location") // "A-12-3" (aisle-shelf-bin)

  // Pricing
  costPrice       Decimal   @default(0) @map("cost_price") @db.Decimal(15, 2)
  sellingPrice    Decimal   @default(0) @map("selling_price") @db.Decimal(15, 2)
  currency        String    @default("ZAR")

  // Supplier
  supplierId      String?   @map("supplier_id")
  supplierPartNo  String?   @map("supplier_part_no")
  leadTimeDays    Int?      @map("lead_time_days")

  // Status
  isActive        Boolean   @default(true) @map("is_active")
  isObsolete      Boolean   @default(false) @map("is_obsolete")

  // Custom fields
  customFields    Json      @default("{}") @map("custom_fields")

  // Audit
  createdBy       String    @map("created_by")
  createdAt       DateTime  @default(now()) @map("created_at")
  updatedAt       DateTime  @updatedAt @map("updated_at")
  deletedAt       DateTime? @map("deleted_at")

  // Relations
  tenant          Tenant    @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  branch          Branch    @relation(fields: [branchId], references: [id])

  @@unique([tenantId, branchId, sku])
  @@index([tenantId])
  @@index([tenantId, branchId])
  @@index([tenantId, isActive])
  @@index([partNumber])
  @@map("parts")
}
```

**Indexes:**
- `(tenantId, branchId)` - Branch parts inventory
- `(tenantId, isActive)` - Active parts listing
- `(partNumber)` - OEM part number lookup

---

## 3. Existing Entity Modifications

### 3.1 TenantUser Modifications

**Add branch assignment to users**

```prisma
model TenantUser {
  // ... existing fields ...

  // NEW FIELDS:
  branchId        String?   @map("branch_id") // NULL = Master/Corporate access
  isCorporate     Boolean   @default(false) @map("is_corporate") // Master access flag

  // NEW RELATION:
  branch          Branch?   @relation(fields: [branchId], references: [id])

  // EXISTING...
  @@index([branchId]) // NEW INDEX
}
```

**Migration Considerations:**
- Existing users default to `branchId = null` (corporate access)
- During Group1 Auto setup, assign users to specific branches
- `isCorporate` flag grants full cross-branch visibility

---

### 3.2 Contact Modifications

**Add primary branch ownership**

```prisma
model Contact {
  // ... existing fields ...

  // NEW FIELDS:
  primaryBranchId String?   @map("primary_branch_id") // Which branch "owns" this contact

  // AUTOMOTIVE-SPECIFIC CUSTOM FIELDS (via customFields JSON):
  // - preferredBrand
  // - vehicleInterest (make/model)
  // - lastServiceDate
  // - lifetimeServiceValue

  // NEW RELATION:
  primaryBranch   Branch?   @relation("PrimaryBranch", fields: [primaryBranchId], references: [id])
  tradeIns        TradeIn[] // NEW RELATION
  serviceJobs     ServiceJob[] // NEW RELATION

  // EXISTING...
  @@index([primaryBranchId]) // NEW INDEX
}
```

**Behavior:**
- Contacts are **tenant-wide** (shared across all branches)
- `primaryBranchId` indicates which branch "owns" the contact
- Contact history (activities, deals, service) visible to ALL branches
- When contact buys from Branch A then Branch B, `primaryBranchId` updates to Branch B

---

### 3.3 Deal Modifications

**Add automotive-specific fields**

```prisma
model Deal {
  // ... existing fields ...

  // NEW FIELDS:
  branchId        String?   @map("branch_id") // Which branch owns this deal
  vehicleId       String?   @map("vehicle_id") // Vehicle being sold
  tradeInId       String?   @map("trade_in_id") // Associated trade-in

  // F&I Products (stored in JSON for flexibility)
  // Use existing pipelineFields:
  // - warranty_selected, warranty_product_id
  // - service_plan_selected, service_plan_product_id
  // - tracking_device_selected
  // - paint_protection_selected
  // - finance_house, finance_status, finance_approval_terms

  // NEW RELATIONS:
  branch          Branch?   @relation(fields: [branchId], references: [id])
  vehicle         Vehicle?  @relation(fields: [vehicleId], references: [id])
  tradeIn         TradeIn?  @relation(fields: [tradeInId], references: [id])

  // EXISTING...
  @@index([branchId]) // NEW INDEX
  @@index([vehicleId]) // NEW INDEX
  @@index([tradeInId]) // NEW INDEX
}
```

**Pipeline-Specific Fields (PipelineFieldDefinition):**

For "Automotive Sales" pipeline, define these fields:
- `finance_house` (select) - "WesBank", "Absa", "Standard Bank", "MFC", "Cash"
- `finance_status` (select) - "not_submitted", "submitted", "approved", "declined", "conditional"
- `approval_amount` (currency)
- `interest_rate` (number)
- `term_months` (number)
- `deposit_amount` (currency)
- `monthly_payment` (currency)
- `warranty_selected` (boolean)
- `warranty_product_id` (text)
- `service_plan_selected` (boolean)
- `tracking_device` (boolean)
- `paint_protection` (boolean)
- `documents_collected` (multi_select) - "ID", "Proof of Residence", "Bank Statements", "Payslip"
- `client_verified` (boolean)

---

### 3.4 Pipeline Modifications

**Create automotive-specific pipelines**

Group1 Auto will have these pipelines:

1. **New Vehicle Sales**
   - Stages: Lead → Qualified → Test Drive → Negotiation → F&I Submission → Finance Approved → Documentation → Delivery Prep → Delivered

2. **Used Vehicle Sales**
   - Stages: Lead → Qualified → Test Drive → Trade-In Appraisal → Negotiation → F&I Submission → Finance Approved → Documentation → Delivery Prep → Delivered

3. **Trade-In Process** (if managed as pipeline)
   - Stages: Requested → Appraised → Offer Made → Negotiating → Accepted → Settlement → Acquired

4. **Service Pipeline** (optional)
   - Stages: Booked → Checked In → In Progress → Awaiting Parts → QC → Ready for Collection

**No schema changes required** - use existing `Pipeline` and `PipelineStage` models.

---

### 3.5 Product Modifications

**F&I products use existing Product entity**

No schema changes needed. Create products:
- Category: `subscription` or new category `fi_product`
- Product examples:
  - "5-Year Warranty Plan"
  - "3-Year Service Plan"
  - "Paint & Interior Protection"
  - "Tracking & Security Device"

Use existing `ProductVariable` for configurability:
- Warranty: Duration variable (3yr/5yr), mileage cap
- Service Plan: Service intervals, included services

---

## 4. Permission Model

### 4.1 Role Definitions

**System Roles (apply to Group1 Auto tenant):**

| Role Name | Access Level | Branch Scope | Permissions |
|-----------|--------------|--------------|-------------|
| **Corporate Executive** | ALL | All branches | Full read/write across all branches, reporting, configuration |
| **Corporate Finance** | ALL | All branches | Read-only across branches, financial data, invoice management |
| **Branch Manager** | ALL | Single branch | Full permissions within assigned branch |
| **Sales Manager** | ALL | Single branch | Manage sales team, deals, inventory (own branch) |
| **Service Manager** | ALL | Single branch | Manage service team, jobs, parts (own branch) |
| **Sales Representative** | OWN | Single branch | Own deals, assigned leads, vehicle inventory (read) |
| **Service Advisor** | TEAM | Single branch | Own jobs, team's service history, parts inventory |
| **Parts Clerk** | ALL | Single branch | Parts inventory, service job parts (own branch) |
| **Receptionist** | OWN | Single branch | Scheduling, contact management (limited) |

### 4.2 Permission Matrix

**Resources:**
- `branches` - Branch management
- `vehicles` - Vehicle inventory
- `trade_ins` - Trade-in appraisals
- `service_jobs` - Service/workshop
- `parts` - Parts inventory
- `deals` - Sales deals (existing)
- `contacts` - Customer database (existing)

**Actions:**
- `read`, `create`, `update`, `delete`, `approve`

**Example Permission JSON:**

```json
// Corporate Executive
{
  "*": ["*"]
}

// Branch Manager
{
  "branches": ["read"],
  "vehicles": ["*"],
  "trade_ins": ["*"],
  "service_jobs": ["*"],
  "parts": ["*"],
  "deals": ["*"],
  "contacts": ["*"],
  "reports": ["read"]
}

// Sales Representative
{
  "vehicles": ["read"],
  "trade_ins": ["create", "read"],
  "deals": ["create", "read", "update"],
  "contacts": ["create", "read", "update"]
}
```

### 4.3 Data Access Filtering

**Extend `backend/src/utils/dataAccess.ts`:**

```typescript
export function buildAccessFilter(
  request: FastifyRequest,
  ownerField: string = 'ownerId'
): Record<string, unknown> {
  const accessLevel = getDataAccessLevel(request);
  const tenantId = request.tenant!.id;
  const branchId = request.tenantUser?.branchId; // NEW
  const isCorporate = request.tenantUser?.isCorporate; // NEW

  const baseFilter: Record<string, unknown> = { tenantId };

  // Corporate users see ALL branches
  if (isCorporate || accessLevel === 'all') {
    return baseFilter;
  }

  // Branch-scoped users
  if (branchId) {
    baseFilter.branchId = branchId;
  }

  switch (accessLevel) {
    case 'team':
      return baseFilter; // See all in branch

    case 'own':
      return {
        ...baseFilter,
        [ownerField]: request.user!.userId,
      };

    default:
      return {
        ...baseFilter,
        [ownerField]: request.user!.userId,
      };
  }
}

// NEW: Cross-branch access check
export function canAccessBranch(
  request: FastifyRequest,
  targetBranchId: string
): boolean {
  if (request.tenantUser?.isCorporate) return true;
  return request.tenantUser?.branchId === targetBranchId;
}
```

### 4.4 Special Case: Contact Access

Contacts are **tenant-wide** but have `primaryBranchId` for ownership.

**Access Rules:**
1. **Read:** All branches can read all contacts (shared database)
2. **Update:**
   - Primary branch can update contact details
   - Other branches can update via "referral" (changes `primaryBranchId`)
3. **History:** All branches see full activity/communication history

**Implementation:**

```typescript
// Contact list endpoint
// Allow cross-branch contact viewing
const contacts = await prisma.contact.findMany({
  where: {
    tenantId: request.tenant!.id,
    // NO branchId filter - tenant-wide
  },
  include: {
    primaryBranch: true, // Show which branch "owns" contact
  },
});

// Contact update - check primary branch
if (!canAccessBranch(request, contact.primaryBranchId)) {
  // Non-primary branch: Create referral or log activity
  // Don't allow direct update
  throw new ForbiddenError('Cannot modify contact from another branch');
}
```

---

## 5. Module Breakdown

### 5.1 Module: branches

**Location:** `backend/src/modules/branches/`

**Purpose:** Branch management and configuration

**Files:**
- `branch.routes.ts` - RESTful endpoints
- `branch.controller.ts` - Request handling
- `branch.service.ts` - Business logic
- `branch.schema.ts` - Zod validation

**Endpoints:**

```typescript
GET    /api/branches                    // List all branches
GET    /api/branches/:id                // Get branch details
POST   /api/branches                    // Create branch (corporate only)
PATCH  /api/branches/:id                // Update branch
DELETE /api/branches/:id                // Soft delete branch
GET    /api/branches/:id/stats          // Branch statistics (deals, inventory)
GET    /api/branches/current            // Current user's branch
```

**Permissions:**
- List: All users (need to see branch names)
- Create/Update/Delete: Corporate only
- Stats: Branch manager and above

---

### 5.2 Module: vehicles

**Location:** `backend/src/modules/vehicles/`

**Purpose:** Vehicle inventory management

**Files:**
- `vehicle.routes.ts`
- `vehicle.controller.ts`
- `vehicle.service.ts`
- `vehicle.schema.ts`

**Endpoints:**

```typescript
GET    /api/vehicles                    // List vehicles (filterable)
GET    /api/vehicles/search             // Cross-branch vehicle search
GET    /api/vehicles/:id                // Get vehicle details
POST   /api/vehicles                    // Add vehicle to inventory
PATCH  /api/vehicles/:id                // Update vehicle
DELETE /api/vehicles/:id                // Remove vehicle
POST   /api/vehicles/:id/transfer       // Transfer to another branch
POST   /api/vehicles/:id/media          // Upload photos/videos
PATCH  /api/vehicles/:id/status         // Update status (sold, reserved, etc.)
GET    /api/vehicles/:id/history        // Service history + deal history
```

**Query Parameters (GET /api/vehicles):**
- `branchId` - Filter by branch
- `make`, `model`, `year` - Vehicle type filters
- `minPrice`, `maxPrice` - Price range
- `condition` - new/used/demo
- `status` - in_stock/sold/reserved
- `search` - Full-text search (VIN, stockNumber, make, model)

**Business Logic:**

```typescript
// vehicle.service.ts
export class VehicleService {
  async createVehicle(data: CreateVehicleInput, tenantId: string, branchId: string) {
    // Validate VIN uniqueness
    // Set initial status = in_stock
    // Calculate daysInStock = 0
    // Return created vehicle
  }

  async searchCrossBranch(query: SearchQuery, tenantId: string) {
    // Search across all branches (corporate feature)
    // Include branch info in results
    // Filter by make, model, price, etc.
  }

  async transferVehicle(vehicleId: string, toBranchId: string, userId: string) {
    // Check permissions
    // Update vehicle.branchId
    // Log activity (vehicle_transferred event)
    // Notify target branch
  }

  async updateDaysInStock() {
    // Cron job: Update all in_stock vehicles
    // daysInStock = daysSince(createdAt)
  }
}
```

---

### 5.3 Module: trade-ins

**Location:** `backend/src/modules/trade-ins/`

**Purpose:** Trade-in appraisal workflow

**Files:**
- `trade-in.routes.ts`
- `trade-in.controller.ts`
- `trade-in.service.ts`
- `trade-in.schema.ts`

**Endpoints:**

```typescript
GET    /api/trade-ins                   // List trade-ins
GET    /api/trade-ins/:id               // Get trade-in details
POST   /api/trade-ins                   // Create trade-in request
PATCH  /api/trade-ins/:id               // Update trade-in
POST   /api/trade-ins/:id/appraise      // Submit appraisal
POST   /api/trade-ins/:id/offer         // Make offer
POST   /api/trade-ins/:id/counter       // Customer counter-offer
POST   /api/trade-ins/:id/approve       // Approve offer (manager)
POST   /api/trade-ins/:id/accept        // Accept offer (customer)
POST   /api/trade-ins/:id/reject        // Reject offer
POST   /api/trade-ins/:id/acquire       // Mark as acquired
POST   /api/trade-ins/:id/convert       // Convert to vehicle inventory
GET    /api/trade-ins/:id/valuations    // Get market valuations (AutoTrader API)
```

**Business Logic:**

```typescript
export class TradeInService {
  async createTradeIn(data: CreateTradeInInput, dealId?: string) {
    // Stage = appraisal_requested
    // Link to deal if provided
    // Notify service team to schedule appraisal
  }

  async submitAppraisal(id: string, appraisalData: AppraisalInput) {
    // Populate condition assessment
    // Upload photos
    // Fetch valuations from AutoTrader/other sources
    // Calculate estimated value
    // Stage = appraised
  }

  async makeOffer(id: string, offerAmount: number, userId: string) {
    // Check approval thresholds
    // If offer > bookValue * 1.1, requiresApproval = true
    // Stage = offer_made
    // Send notification to contact
  }

  async approveOffer(id: string, managerId: string, notes: string) {
    // Manager approval for above-guideline offers
    // approvedBy = managerId
    // Notify sales rep
  }

  async acceptOffer(id: string) {
    // Customer accepts offer
    // Stage = offer_accepted
    // If hasFinance, stage = settlement_confirmed (wait for letter)
    // Else, ready to acquire
  }

  async convertToVehicle(id: string, userId: string) {
    // Create Vehicle record from TradeIn data
    // Set acquiredVia = "trade_in"
    // Link tradeInId
    // Stage = converted_to_inventory
    // Update Deal if linked (apply trade-in credit)
  }

  async calculateEquity(tradeIn: TradeIn) {
    // equity = offerAmount - settlementAmount
    // equityType = positive | negative | neutral
    // Return equity breakdown
  }
}
```

---

### 5.4 Module: service-jobs

**Location:** `backend/src/modules/service-jobs/`

**Purpose:** Workshop job card management

**Files:**
- `service-job.routes.ts`
- `service-job.controller.ts`
- `service-job.service.ts`
- `service-job.schema.ts`

**Endpoints:**

```typescript
GET    /api/service-jobs                // List jobs (filterable)
GET    /api/service-jobs/:id            // Get job details
POST   /api/service-jobs                // Create job card
PATCH  /api/service-jobs/:id            // Update job
DELETE /api/service-jobs/:id            // Cancel job
POST   /api/service-jobs/:id/assign     // Assign technician
POST   /api/service-jobs/:id/parts      // Add parts to job
POST   /api/service-jobs/:id/labor      // Add labor line
POST   /api/service-jobs/:id/complete   // Mark complete
POST   /api/service-jobs/:id/qc         // Quality check
GET    /api/service-jobs/schedule       // Workshop schedule view
```

**Query Parameters:**
- `branchId` - Filter by branch
- `status` - pending/in_progress/completed
- `technicianId` - Assigned technician
- `contactId` - Customer jobs
- `vehicleId` - Vehicle service history
- `scheduledDate` - Date filter

**Business Logic:**

```typescript
export class ServiceJobService {
  async createJob(data: CreateJobInput, branchId: string) {
    // Generate jobNumber (e.g., "SVC-ALB-20260121-001")
    // Link to contact, vehicle (or walk-in data)
    // Status = pending
    // If scheduled, reserve bay/technician
  }

  async addParts(jobId: string, parts: PartLineInput[]) {
    // Validate parts exist in inventory
    // Check quantity available
    // Add to job.parts JSON
    // Update partsTotal
    // Reduce part.quantity (allocate)
  }

  async completeJob(jobId: string, userId: string) {
    // Status = quality_check
    // completedBy = userId
    // Update vehicle service history
    // Generate invoice (future)
  }

  async getWorkshopSchedule(branchId: string, date: Date) {
    // Return jobs scheduled for date
    // Group by bay, technician
    // Show availability
  }

  async recordServiceHistory(vehicleId: string, jobId: string) {
    // Update Vehicle.serviceHistory JSON
    // { jobId, date, mileage, workDone, nextServiceDue }
  }
}
```

---

### 5.5 Module: parts

**Location:** `backend/src/modules/parts/`

**Purpose:** Parts inventory management

**Files:**
- `part.routes.ts`
- `part.controller.ts`
- `part.service.ts`
- `part.schema.ts`

**Endpoints:**

```typescript
GET    /api/parts                       // List parts
GET    /api/parts/:id                   // Get part details
POST   /api/parts                       // Add part
PATCH  /api/parts/:id                   // Update part
DELETE /api/parts/:id                   // Remove part
POST   /api/parts/:id/adjust-qty        // Adjust quantity (stock take)
GET    /api/parts/low-stock             // Parts below minQuantity
GET    /api/parts/search                // Search by SKU, description, compatibility
```

**Business Logic:**

```typescript
export class PartService {
  async createPart(data: CreatePartInput, branchId: string) {
    // Validate SKU uniqueness per branch
    // Set initial quantity
    // Return part
  }

  async adjustQuantity(partId: string, adjustment: number, reason: string) {
    // Update quantity
    // Log adjustment (create Activity or AuditLog)
    // Check if now below minQuantity (alert)
  }

  async getLowStock(branchId: string) {
    // Find parts where quantity <= minQuantity
    // Sort by urgency (quantity / minQuantity ratio)
  }

  async searchParts(query: string, filters: PartFilters) {
    // Full-text search on SKU, description, partNumber
    // Filter by make, model compatibility
  }
}
```

---

### 5.6 Module: automotive-reports (NEW)

**Location:** `backend/src/modules/automotive-reports/`

**Purpose:** Branch and corporate reporting

**Files:**
- `automotive-report.routes.ts`
- `automotive-report.controller.ts`
- `automotive-report.service.ts`

**Endpoints:**

```typescript
GET    /api/reports/inventory-summary   // Inventory by branch, make, status
GET    /api/reports/sales-performance   // Sales metrics by branch, rep
GET    /api/reports/service-revenue     // Service revenue by branch, type
GET    /api/reports/trade-in-pipeline   // Trade-in funnel analysis
GET    /api/reports/aging-inventory     // Vehicles by days in stock
GET    /api/reports/cross-branch        // Corporate-level comparisons
```

**Permissions:** Corporate and branch managers only

**Business Logic:**

```typescript
export class AutomotiveReportService {
  async getInventorySummary(filters: ReportFilters) {
    // Aggregate vehicles by branch, make, status
    // Calculate total value, avg days in stock
  }

  async getSalesPerformance(branchId: string, period: DateRange) {
    // Deals won by branch
    // Revenue by rep, brand
    // F&I penetration rates
  }

  async getAgingInventory(branchId: string) {
    // Group vehicles by daysInStock ranges
    // 0-30, 31-60, 61-90, 90+
    // Highlight stale inventory
  }
}
```

---

## 6. Data Flow Diagrams

### 6.1 Vehicle Sale Workflow

```
┌─────────────┐
│   Customer  │
│   Inquiry   │
└──────┬──────┘
       │
       ▼
┌─────────────────────────────────────────────┐
│ 1. Lead Capture                             │
│    - Contact created (or existing)          │
│    - Deal created (pipeline: New/Used Sale) │
│    - primaryBranchId = inquiry branch       │
└──────┬──────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────┐
│ 2. Qualification                            │
│    - Sales rep qualifies lead               │
│    - Identify vehicle interest              │
│    - Check trade-in possibility             │
│    - Move deal to "Qualified" stage         │
└──────┬──────────────────────────────────────┘
       │
       ├──────────────── Trade-In? ────────────┐
       │                                       │
       │ NO                                    │ YES
       │                                       ▼
       │                            ┌─────────────────┐
       │                            │ 3a. Trade-In    │
       │                            │  - Create trade │
       │                            │  - Appraisal    │
       │                            │  - Offer/Accept │
       │                            └────────┬────────┘
       │                                     │
       ◄─────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────┐
│ 3. Vehicle Selection                        │
│    - Link Vehicle to Deal (vehicleId)       │
│    - Vehicle.status = reserved              │
│    - Test drive scheduled                   │
└──────┬──────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────┐
│ 4. Negotiation                              │
│    - Price negotiation                      │
│    - Trade-in equity applied (if any)       │
│    - F&I product discussion                 │
└──────┬──────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────┐
│ 5. F&I Submission                           │
│    - Collect customer documents             │
│    - Submit finance application (manual)    │
│    - Add F&I products to deal               │
│    - pipelineFields: finance_house, etc.    │
└──────┬──────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────┐
│ 6. Finance Approval                         │
│    - Update finance_status = "approved"     │
│    - Record approval terms                  │
│    - Move to "Finance Approved" stage       │
└──────┬──────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────┐
│ 7. Documentation                            │
│    - Sales agreement                        │
│    - Finance contracts                      │
│    - F&I product contracts                  │
│    - Trade-in paperwork (if applicable)     │
└──────┬──────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────┐
│ 8. Delivery Prep                            │
│    - Vehicle inspection                     │
│    - Cleaning, accessories                  │
│    - Handover appointment scheduled         │
└──────┬──────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────┐
│ 9. Delivered                                │
│    - Deal.isWon = true                      │
│    - Vehicle.status = sold                  │
│    - Vehicle.soldAt = now                   │
│    - Create Activity: deal_event (won)      │
│    - Update Contact financial metrics       │
│    - If trade-in, convert to inventory      │
└─────────────────────────────────────────────┘
```

### 6.2 Trade-In Workflow

```
┌─────────────┐
│  Customer   │
│  Has Trade  │
└──────┬──────┘
       │
       ▼
┌─────────────────────────────────────────────┐
│ 1. Appraisal Requested                      │
│    - Create TradeIn record                  │
│    - stage = appraisal_requested            │
│    - Link to Deal (optional)                │
│    - Basic vehicle details entered          │
└──────┬──────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────┐
│ 2. Physical Appraisal                       │
│    - Service team inspects vehicle          │
│    - Condition assessment (JSON)            │
│    - Photos uploaded                        │
│    - Fetch market valuations (AutoTrader)   │
│    - stage = appraised                      │
└──────┬──────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────┐
│ 3. Offer Made                               │
│    - Sales manager makes offer              │
│    - offerAmount set                        │
│    - offerValidUntil = +7 days              │
│    - If offer > bookValue * 1.1:            │
│      requiresApproval = true                │
│    - stage = offer_made                     │
└──────┬──────────────────────────────────────┘
       │
       ├─────── Requires Approval? ────────────┐
       │                                       │
       │ NO                                    │ YES
       │                                       ▼
       │                            ┌─────────────────┐
       │                            │ 3a. Approval    │
       │                            │  - Manager/Group│
       │                            │    approves     │
       │                            │  - approvedBy   │
       │                            └────────┬────────┘
       │                                     │
       ◄─────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────┐
│ 4. Negotiation                              │
│    - Customer may counter-offer             │
│    - Back-and-forth (logged in JSON)        │
│    - stage = negotiating                    │
└──────┬──────────────────────────────────────┘
       │
       ├────── Outcome ────────────┬───────────┐
       │                           │           │
       │ ACCEPTED                  │ REJECTED  │
       ▼                           ▼           ▼
┌──────────────┐         ┌──────────────┐ ┌──────────────┐
│ 5. Accepted  │         │ 5. Rejected  │ │ Deal Lost    │
│ stage =      │         │ stage =      │ │              │
│ offer_       │         │ offer_       │ └──────────────┘
│ accepted     │         │ rejected     │
└──────┬───────┘         └──────────────┘
       │
       ├─────── Financed? ─────────────────────┐
       │                                       │
       │ NO (Cash purchase)                    │ YES
       │                                       ▼
       │                            ┌─────────────────┐
       │                            │ 6. Settlement   │
       │                            │  - Request      │
       │                            │    settlement   │
       │                            │    letter       │
       │                            │  - Upload doc   │
       │                            │  - stage =      │
       │                            │    settlement_  │
       │                            │    confirmed    │
       │                            └────────┬────────┘
       │                                     │
       ◄─────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────┐
│ 7. Acquired                                 │
│    - Deal closes (or separate transaction)  │
│    - acquiredAt = now                       │
│    - Calculate equity:                      │
│      equity = offerAmount - settlementAmount│
│    - stage = acquired                       │
└──────┬──────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────┐
│ 8. Convert to Inventory                     │
│    - Create Vehicle from TradeIn data       │
│    - Vehicle.acquiredVia = "trade_in"       │
│    - Vehicle.tradeInId = this.id            │
│    - Vehicle.condition = "used"             │
│    - Vehicle.status = "reconditioning"      │
│    - stage = converted_to_inventory         │
│    - convertedToVehicleId = vehicle.id      │
└─────────────────────────────────────────────┘
```

### 6.3 Service Booking Workflow

```
┌─────────────┐
│  Customer   │
│   Needs     │
│  Service    │
└──────┬──────┘
       │
       ▼
┌─────────────────────────────────────────────┐
│ 1. Booking                                  │
│    - Contact phones/walks in                │
│    - Create ServiceJob                      │
│    - Link to Contact, Vehicle               │
│    - jobType = maintenance/repair           │
│    - scheduledAt = chosen slot              │
│    - status = pending                       │
└──────┬──────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────┐
│ 2. Check-In                                 │
│    - Customer arrives                       │
│    - Service advisor updates:               │
│      customerConcern (notes)                │
│    - Assign technician, bay                 │
│    - status = in_progress                   │
└──────┬──────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────┐
│ 3. Diagnosis & Work                         │
│    - Technician inspects vehicle            │
│    - Populate diagnosis                     │
│    - Add required parts (check inventory)   │
│    - Add labor lines                        │
│    - Calculate totals                       │
└──────┬──────────────────────────────────────┘
       │
       ├─────── Additional Work? ──────────────┐
       │                                       │
       │ NO                                    │ YES
       │                                       ▼
       │                            ┌─────────────────┐
       │                            │ 4a. Approval    │
       │                            │  - requiresApproval│
       │                            │  - Contact       │
       │                            │    customer      │
       │                            │  - status =      │
       │                            │    awaiting_     │
       │                            │    approval      │
       │                            │  - await response│
       │                            └────────┬────────┘
       │                                     │
       ◄─────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────┐
│ 5. Work Performed                           │
│    - Technician completes work              │
│    - workPerformed notes                    │
│    - Parts allocated (reduce inventory)     │
│    - status = quality_check                 │
└──────┬──────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────┐
│ 6. Quality Check                            │
│    - Service manager/advisor inspects       │
│    - qualityCheckBy = userId                │
│    - qualityCheckAt = now                   │
│    - status = ready_for_delivery            │
└──────┬──────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────┐
│ 7. Completed                                │
│    - Customer collects vehicle              │
│    - Payment processed (invoice/cash)       │
│    - status = completed                     │
│    - completedAt = now                      │
│    - Update Vehicle.serviceHistory          │
│    - Schedule next service reminder         │
└─────────────────────────────────────────────┘
```

---

## 7. Integration Points

### 7.1 DMS Integration (Future)

**Direction:** Bi-directional sync

**Purpose:** Sync with dealership management system (e.g., Kerridge, CDK, Reynolds)

**Scope:**
- Vehicle inventory (NEW vehicles from OEM)
- Customer data (merge/dedupe with CRM contacts)
- Deals (sync sold vehicles, finance status)
- Service history (import from DMS service module)

**Implementation Pattern:**

```typescript
// backend/src/modules/dms-integration/
├── dms-integration.routes.ts
├── dms-integration.controller.ts
├── dms-integration.service.ts
├── providers/
│   ├── kerridge.provider.ts
│   ├── cdk.provider.ts
│   └── reynolds.provider.ts
└── webhook.service.ts
```

**Sync Strategy:**
- **Inbound:** Webhook from DMS → Create/update Vehicle, Deal, Contact
- **Outbound:** CRM deal won → Push to DMS via API
- **Conflict Resolution:** DMS is source of truth for inventory, CRM for customer relationships

**Endpoints:**

```typescript
POST   /webhooks/dms/:provider         // Receive DMS events
POST   /api/dms/sync-inventory         // Manual inventory sync
POST   /api/dms/push-deal/:dealId      // Push deal to DMS
GET    /api/dms/status                 // Integration health check
```

---

### 7.2 AutoTrader API (Market Pricing)

**Direction:** Read-only

**Purpose:** Fetch market pricing data for trade-in valuations

**Scope:**
- Similar vehicle search (make, model, year, mileage)
- Average market price
- Price trends

**Implementation:**

```typescript
// backend/src/modules/trade-ins/trade-in-valuation.service.ts

export class TradeInValuationService {
  async fetchMarketValuations(vehicle: VehicleDetails): Promise<Valuation[]> {
    // Call AutoTrader API (or similar)
    // Search for similar vehicles: make, model, year, mileage ±10k km
    // Calculate average price
    // Return valuation data
  }

  async recordValuation(tradeInId: string, valuation: Valuation) {
    // Store in TradeIn.valuations JSON
    // [{ source: "AutoTrader", value: 150000, date: "2026-01-21" }]
  }
}
```

**API Provider:** TBD (AutoTrader, Cars.co.za, WeBuyCars API)

---

### 7.3 PayFast Integration (Existing)

**Already Implemented:** Payment processing for tenant billing

**Extension:** Use for customer deposits/payments (future)

**Scope:**
- Service job deposits
- Deal deposits
- F&I product payments

**No changes needed** - existing PayFast module can be used.

---

### 7.4 Chatwoot Integration (Existing)

**Already Implemented:** Multi-channel customer messaging

**Extension:** Service appointment reminders, delivery notifications

**Use Cases:**
- SMS/WhatsApp service reminders
- Vehicle ready for collection notifications
- Deal milestone updates

**Implementation:**

```typescript
// Use existing chatwoot module
await chatwootService.sendMessage({
  contactId,
  channel: 'whatsapp',
  message: `Hi ${contact.firstName}, your ${vehicle.make} ${vehicle.model} is ready for collection!`,
});
```

---

## 8. UI Pages Required

### 8.1 Frontend Module Structure

**Location:** `frontend/src/pages/automotive/`

```
frontend/src/pages/automotive/
├── BranchList.tsx              // List all branches (corporate)
├── BranchDetail.tsx            // Branch stats, users, config
├── VehicleList.tsx             // Inventory grid/list view
├── VehicleDetail.tsx           // Vehicle details, history, media
├── VehicleSearch.tsx           // Cross-branch vehicle search
├── TradeInList.tsx             // Trade-in pipeline view
├── TradeInDetail.tsx           // Appraisal details, workflow
├── TradeInAppraisal.tsx        // Appraisal form (condition, photos)
├── ServiceList.tsx             // Service jobs list
├── ServiceDetail.tsx           // Job card details
├── ServiceSchedule.tsx         // Workshop calendar view
├── PartsList.tsx               // Parts inventory
├── PartsDetail.tsx             // Part details, usage history
├── AutomotiveReports.tsx       // Reporting dashboard
└── components/
    ├── VehicleCard.tsx         // Vehicle card component
    ├── TradeInStageFlow.tsx    // Visual stage indicator
    ├── ServiceJobCard.tsx      // Job summary card
    ├── BranchSelector.tsx      // Dropdown for branch filtering
    └── InventoryFilters.tsx    // Filter sidebar (make, model, price)
```

### 8.2 Enhanced Existing Pages

**Modify:**

1. **ContactDetail.tsx**
   - Add "Primary Branch" display
   - Show trade-in history
   - Show service history
   - Link to vehicles owned

2. **DealDetail.tsx**
   - Add vehicle selector/link
   - Add trade-in link (if applicable)
   - Add F&I products section
   - Show finance status (pipelineFields)

3. **DealKanban.tsx** (existing deal pipeline)
   - Filter by branch (if corporate user)
   - Show vehicleId in deal card
   - Show trade-in indicator

4. **Settings/Users.tsx**
   - Add branch assignment dropdown
   - Add "Corporate Access" toggle

### 8.3 Route Configuration

**Add to `frontend/src/App.tsx`:**

```typescript
// Automotive routes
<Route path="/automotive/branches" element={<BranchList />} />
<Route path="/automotive/branches/:id" element={<BranchDetail />} />
<Route path="/automotive/vehicles" element={<VehicleList />} />
<Route path="/automotive/vehicles/:id" element={<VehicleDetail />} />
<Route path="/automotive/vehicles/search" element={<VehicleSearch />} />
<Route path="/automotive/trade-ins" element={<TradeInList />} />
<Route path="/automotive/trade-ins/:id" element={<TradeInDetail />} />
<Route path="/automotive/service" element={<ServiceList />} />
<Route path="/automotive/service/:id" element={<ServiceDetail />} />
<Route path="/automotive/service/schedule" element={<ServiceSchedule />} />
<Route path="/automotive/parts" element={<PartsList />} />
<Route path="/automotive/parts/:id" element={<PartsDetail />} />
<Route path="/automotive/reports" element={<AutomotiveReports />} />
```

### 8.4 Navigation Updates

**Add to sidebar (`frontend/src/components/layout/Sidebar.tsx`):**

```typescript
// Conditional rendering based on tenant.featureFlags.automotive
{featureFlags.automotive && (
  <SidebarGroup label="Automotive">
    <SidebarItem icon={Car} label="Vehicles" to="/automotive/vehicles" />
    <SidebarItem icon={Receipt} label="Trade-Ins" to="/automotive/trade-ins" />
    <SidebarItem icon={Wrench} label="Service" to="/automotive/service" />
    <SidebarItem icon={Package} label="Parts" to="/automotive/parts" />
    {isCorporate && (
      <SidebarItem icon={Building} label="Branches" to="/automotive/branches" />
    )}
  </SidebarGroup>
)}
```

### 8.5 Key UI Components

**VehicleCard.tsx:**

```tsx
interface VehicleCardProps {
  vehicle: Vehicle;
  showBranch?: boolean;
}

export function VehicleCard({ vehicle, showBranch }: VehicleCardProps) {
  return (
    <Card>
      <CardImage src={vehicle.primaryImageUrl} />
      <CardContent>
        <h3>{vehicle.year} {vehicle.make} {vehicle.model}</h3>
        <p className="variant">{vehicle.variant}</p>
        <div className="stats">
          <span>{vehicle.mileage.toLocaleString()} km</span>
          <span>{vehicle.condition}</span>
        </div>
        <div className="pricing">
          <Badge>{formatCurrency(vehicle.askingPrice)}</Badge>
          <Badge variant={getStatusColor(vehicle.status)}>
            {vehicle.status}
          </Badge>
        </div>
        {showBranch && (
          <div className="branch">
            <MapPin size={14} />
            {vehicle.branch.name}
          </div>
        )}
        <div className="actions">
          <Button>View Details</Button>
          <Button variant="outline">Reserve</Button>
        </div>
      </CardContent>
    </Card>
  );
}
```

**TradeInStageFlow.tsx:**

```tsx
interface TradeInStageFlowProps {
  currentStage: TradeInStage;
  stages: TradeInStage[];
}

export function TradeInStageFlow({ currentStage, stages }: TradeInStageFlowProps) {
  return (
    <div className="stage-flow">
      {stages.map((stage, index) => {
        const isActive = stage === currentStage;
        const isComplete = stages.indexOf(currentStage) > index;

        return (
          <div key={stage} className={cn('stage', { isActive, isComplete })}>
            <div className="stage-indicator">
              {isComplete ? <Check /> : <span>{index + 1}</span>}
            </div>
            <span className="stage-label">{formatStageLabel(stage)}</span>
            {index < stages.length - 1 && <div className="stage-connector" />}
          </div>
        );
      })}
    </div>
  );
}
```

---

## 9. Migration & Setup

### 9.1 Database Migrations

**Migration Order:**

1. **Create Branch entity**
   ```bash
   npx prisma migrate dev --name add_branches
   ```

2. **Add branch references to TenantUser, Contact, Deal**
   ```bash
   npx prisma migrate dev --name add_branch_references
   ```

3. **Create Vehicle entity**
   ```bash
   npx prisma migrate dev --name add_vehicles
   ```

4. **Create TradeIn entity**
   ```bash
   npx prisma migrate dev --name add_trade_ins
   ```

5. **Create ServiceJob entity**
   ```bash
   npx prisma migrate dev --name add_service_jobs
   ```

6. **Create Part entity**
   ```bash
   npx prisma migrate dev --name add_parts
   ```

### 9.2 Seed Data for Group1 Auto

**Location:** `backend/prisma/seeds/group1-auto.ts`

```typescript
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function seedGroup1Auto() {
  // 1. Create Group1 Auto tenant
  const tenant = await prisma.tenant.upsert({
    where: { slug: 'group1-auto' },
    update: {},
    create: {
      name: 'Group1 Auto',
      slug: 'group1-auto',
      type: 'client',
      featureFlags: {
        automotive: true,
        modules: {
          vehicles: true,
          trade_ins: true,
          service_jobs: true,
          parts: true,
          branches: true,
        },
      },
      settings: {
        defaultCurrency: 'ZAR',
        timezone: 'Africa/Johannesburg',
      },
    },
  });

  // 2. Create Branches
  const branches = [
    { name: 'Alberton', code: 'ALB', province: 'Gauteng', brands: ['OMODA', 'JAECOO', 'Foton'] },
    { name: 'Midrand', code: 'MID', province: 'Gauteng', brands: ['Nissan', 'Renault'] },
    { name: 'The Glen', code: 'GLN', province: 'Gauteng', brands: ['Mitsubishi', 'Mahindra'] },
    { name: 'Edenvale', code: 'EDN', province: 'Gauteng', brands: ['Chery', 'JAC'] },
    { name: 'Rivonia', code: 'RIV', province: 'Gauteng', brands: ['BAIC', 'Changan'] },
    { name: 'Kuils River', code: 'KUI', province: 'Western Cape', brands: ['Geely', 'OMODA'] },
    { name: 'Stellenbosch', code: 'STB', province: 'Western Cape', brands: ['Nissan'] },
    { name: 'George', code: 'GEO', province: 'Western Cape', brands: ['Renault', 'Mitsubishi'] },
    { name: 'Knysna', code: 'KNY', province: 'Western Cape', brands: ['Chery'] },
    { name: 'Mossel Bay', code: 'MOS', province: 'Western Cape', brands: ['JAC'] },
    { name: 'Uitenhage', code: 'UIT', province: 'Eastern Cape', brands: ['OMODA', 'Nissan'] },
    { name: 'Lephalale', code: 'LEP', province: 'Limpopo', brands: ['Foton', 'Mahindra'] },
  ];

  for (const branch of branches) {
    await prisma.branch.create({
      data: {
        tenantId: tenant.id,
        name: branch.name,
        code: branch.code,
        slug: branch.name.toLowerCase().replace(/\s+/g, '-'),
        province: branch.province,
        brands: branch.brands,
        isActive: true,
      },
    });
  }

  // 3. Create Roles
  const corporateRole = await prisma.role.create({
    data: {
      tenantId: tenant.id,
      name: 'Corporate Executive',
      permissions: { '*': ['*'] },
    },
  });

  const branchManagerRole = await prisma.role.create({
    data: {
      tenantId: tenant.id,
      name: 'Branch Manager',
      permissions: {
        branches: ['read'],
        vehicles: ['*'],
        trade_ins: ['*'],
        service_jobs: ['*'],
        parts: ['*'],
        deals: ['*'],
        contacts: ['*'],
      },
    },
  });

  const salesRepRole = await prisma.role.create({
    data: {
      tenantId: tenant.id,
      name: 'Sales Representative',
      permissions: {
        vehicles: ['read'],
        trade_ins: ['create', 'read'],
        deals: ['create', 'read', 'update'],
        contacts: ['create', 'read', 'update'],
      },
    },
  });

  // 4. Create Pipelines
  const newSalesPipeline = await prisma.pipeline.create({
    data: {
      tenantId: tenant.id,
      name: 'New Vehicle Sales',
      isDefault: true,
      stages: {
        create: [
          { name: 'Lead', order: 1, probability: 10, color: '#6b7280' },
          { name: 'Qualified', order: 2, probability: 20, color: '#3b82f6' },
          { name: 'Test Drive', order: 3, probability: 40, color: '#8b5cf6' },
          { name: 'Negotiation', order: 4, probability: 60, color: '#f59e0b' },
          { name: 'F&I Submission', order: 5, probability: 75, color: '#ec4899' },
          { name: 'Finance Approved', order: 6, probability: 85, color: '#10b981' },
          { name: 'Documentation', order: 7, probability: 95, color: '#14b8a6' },
          { name: 'Delivery Prep', order: 8, probability: 98, color: '#06b6d4' },
          { name: 'Delivered', order: 9, probability: 100, color: '#22c55e', isWon: true },
        ],
      },
    },
  });

  // Add pipeline-specific fields
  await prisma.pipelineFieldDefinition.createMany({
    data: [
      {
        pipelineId: newSalesPipeline.id,
        fieldKey: 'finance_house',
        name: 'Finance House',
        fieldType: 'select',
        options: {
          values: ['WesBank', 'Absa', 'Standard Bank', 'MFC', 'Cash'],
        },
      },
      {
        pipelineId: newSalesPipeline.id,
        fieldKey: 'finance_status',
        name: 'Finance Status',
        fieldType: 'select',
        options: {
          values: ['not_submitted', 'submitted', 'approved', 'declined', 'conditional'],
        },
      },
      // ... more fields
    ],
  });

  console.log('Group1 Auto tenant seeded successfully!');
}
```

**Run seed:**

```bash
npm run prisma:seed -- --seed group1-auto
```

### 9.3 Initial Setup Checklist

**For Group1 Auto deployment:**

1. [ ] Run database migrations (all new entities)
2. [ ] Seed Group1 Auto tenant with 12 branches
3. [ ] Create roles (Corporate, Branch Manager, Sales Rep, etc.)
4. [ ] Create pipelines (New Sales, Used Sales, Service)
5. [ ] Create pipeline fields (finance_house, finance_status, etc.)
6. [ ] Import existing users and assign to branches
7. [ ] Configure feature flags (`featureFlags.automotive = true`)
8. [ ] Import existing contacts (set `primaryBranchId`)
9. [ ] Import vehicle inventory (if migrating from DMS)
10. [ ] Set up Team Channels for cross-branch communication
11. [ ] Configure AutoTrader API credentials (for trade-in valuations)
12. [ ] Configure DMS integration (if applicable)
13. [ ] Train users on new automotive features

### 9.4 Data Migration Strategy

**If migrating from existing DMS:**

```typescript
// backend/scripts/migrate-dms-data.ts

import { PrismaClient } from '@prisma/client';
import { importDMSVehicles } from './importers/vehicles';
import { importDMSContacts } from './importers/contacts';
import { importDMSDeals } from './importers/deals';

const prisma = new PrismaClient();

async function migrateDMSData() {
  console.log('Starting DMS data migration...');

  // 1. Import contacts
  console.log('Importing contacts...');
  await importDMSContacts(prisma, 'path/to/contacts.csv');

  // 2. Import vehicles
  console.log('Importing vehicles...');
  await importDMSVehicles(prisma, 'path/to/vehicles.csv');

  // 3. Import historical deals
  console.log('Importing deals...');
  await importDMSDeals(prisma, 'path/to/deals.csv');

  // 4. Import service history
  console.log('Importing service history...');
  // ... attach to vehicles

  console.log('Migration complete!');
}

migrateDMSData().catch(console.error);
```

---

## Appendix A: Example Data

### A.1 Sample Branch

```json
{
  "id": "uuid",
  "tenantId": "group1-auto-tenant-id",
  "name": "Alberton",
  "code": "ALB",
  "slug": "alberton",
  "province": "Gauteng",
  "city": "Alberton",
  "addressLine1": "123 Main Road",
  "postalCode": "1449",
  "phone": "+27 11 123 4567",
  "email": "alberton@group1auto.co.za",
  "brands": ["OMODA", "JAECOO", "Foton"],
  "hasServiceCenter": true,
  "hasPartsDepot": false,
  "isActive": true,
  "openedAt": "2020-01-15T00:00:00Z",
  "settings": {
    "targetMonthlySales": 25,
    "serviceCapacity": 15,
    "operatingHours": {
      "monday": "08:00-17:00",
      "saturday": "08:00-13:00"
    }
  }
}
```

### A.2 Sample Vehicle

```json
{
  "id": "uuid",
  "tenantId": "group1-auto-tenant-id",
  "branchId": "alberton-branch-id",
  "vin": "LZYTBAMH5M1234567",
  "stockNumber": "ALB-2026-001",
  "make": "OMODA",
  "model": "C5",
  "variant": "Premium",
  "year": 2026,
  "color": "Crystal White",
  "mileage": 15,
  "transmission": "Automatic",
  "fuelType": "Petrol",
  "condition": "new",
  "category": "suv",
  "status": "in_stock",
  "daysInStock": 12,
  "costPrice": 380000.00,
  "listPrice": 449995.00,
  "askingPrice": 449995.00,
  "currency": "ZAR",
  "primaryImageUrl": "https://storage.googleapis.com/.../omoda-c5-white.jpg",
  "images": [
    { "url": "...", "order": 1, "caption": "Front view" },
    { "url": "...", "order": 2, "caption": "Interior" }
  ],
  "features": [
    "Leather Seats",
    "Panoramic Sunroof",
    "360 Camera",
    "Adaptive Cruise Control"
  ],
  "hasWarranty": true,
  "warrantyExpiry": "2031-01-15T00:00:00Z",
  "customFields": {
    "oemInvoiceNumber": "INV-2026-001",
    "deliveryDate": "2026-01-10"
  }
}
```

### A.3 Sample TradeIn

```json
{
  "id": "uuid",
  "tenantId": "group1-auto-tenant-id",
  "branchId": "alberton-branch-id",
  "dealId": "associated-deal-id",
  "contactId": "customer-id",
  "vin": "AHTCT1CD0K5000123",
  "registrationNo": "ABC-123-GP",
  "make": "Nissan",
  "model": "X-Trail",
  "variant": "Visia",
  "year": 2020,
  "mileage": 78000,
  "color": "Silver",
  "stage": "offer_made",
  "condition": {
    "exterior": "Good - minor scratches on rear bumper",
    "interior": "Excellent - well maintained",
    "mechanical": "Good - recent service",
    "tyres": "Fair - 40% tread remaining",
    "notes": "Service history available"
  },
  "photos": [
    { "url": "...", "key": "...", "category": "exterior_front" },
    { "url": "...", "key": "...", "category": "exterior_rear" }
  ],
  "valuations": [
    { "source": "AutoTrader", "value": 185000, "date": "2026-01-20" },
    { "source": "TransUnion", "value": 180000, "date": "2026-01-20" }
  ],
  "bookValue": 182500.00,
  "estimatedValue": 185000.00,
  "offerAmount": 175000.00,
  "offerValidUntil": "2026-01-27T00:00:00Z",
  "offerMadeAt": "2026-01-20T10:30:00Z",
  "offerMadeBy": "sales-rep-user-id",
  "hasFinance": true,
  "financeHouse": "WesBank",
  "settlementAmount": 165000.00,
  "equity": 10000.00,
  "equityType": "positive",
  "requiresApproval": false
}
```

### A.4 Sample ServiceJob

```json
{
  "id": "uuid",
  "tenantId": "group1-auto-tenant-id",
  "branchId": "alberton-branch-id",
  "jobNumber": "SVC-ALB-20260121-003",
  "jobType": "maintenance",
  "contactId": "customer-id",
  "vehicleId": "customer-vehicle-id",
  "scheduledAt": "2026-01-22T09:00:00Z",
  "technicianId": "technician-user-id",
  "estimatedHours": 2.5,
  "status": "in_progress",
  "customerConcern": "15,000km service due",
  "diagnosis": "Routine service - oil change, filter replacement",
  "workPerformed": "Oil and filter changed, brakes inspected, tyre rotation",
  "parts": [
    { "partId": "oil-filter-id", "quantity": 1, "price": 150.00 },
    { "partId": "engine-oil-id", "quantity": 5, "price": 750.00 }
  ],
  "labor": [
    { "description": "Oil change", "hours": 0.5, "rate": 650.00 },
    { "description": "Inspection", "hours": 1.0, "rate": 650.00 }
  ],
  "partsTotal": 900.00,
  "laborTotal": 975.00,
  "subtotal": 1875.00,
  "taxAmount": 281.25,
  "total": 2156.25,
  "currency": "ZAR"
}
```

---

## Appendix B: API Examples

### B.1 Create Vehicle

**POST /api/vehicles**

```json
// Request
{
  "vin": "LZYTBAMH5M1234567",
  "stockNumber": "ALB-2026-001",
  "make": "OMODA",
  "model": "C5",
  "variant": "Premium",
  "year": 2026,
  "color": "Crystal White",
  "mileage": 15,
  "transmission": "Automatic",
  "fuelType": "Petrol",
  "condition": "new",
  "category": "suv",
  "costPrice": 380000.00,
  "listPrice": 449995.00,
  "askingPrice": 449995.00,
  "features": ["Leather Seats", "Panoramic Sunroof"]
}

// Response (201 Created)
{
  "id": "uuid",
  "branchId": "current-user-branch-id",
  "status": "in_stock",
  "daysInStock": 0,
  "createdAt": "2026-01-21T10:00:00Z",
  // ... all input fields
}
```

### B.2 Create Deal with Vehicle and Trade-In

**POST /api/deals**

```json
{
  "name": "2026 OMODA C5 - John Smith",
  "pipelineId": "new-sales-pipeline-id",
  "stageId": "qualified-stage-id",
  "contactId": "customer-id",
  "vehicleId": "vehicle-id",
  "tradeInId": "trade-in-id",
  "value": 449995.00,
  "pipelineFields": {
    "finance_house": "WesBank",
    "finance_status": "not_submitted",
    "warranty_selected": true,
    "service_plan_selected": true
  }
}
```

### B.3 Update TradeIn Stage

**POST /api/trade-ins/:id/offer**

```json
{
  "offerAmount": 175000.00,
  "validUntilDays": 7
}

// Response
{
  "id": "trade-in-id",
  "stage": "offer_made",
  "offerAmount": 175000.00,
  "offerValidUntil": "2026-01-28T00:00:00Z",
  "offerMadeAt": "2026-01-21T10:00:00Z",
  "requiresApproval": false
}
```

---

## 10. Market Intelligence Agent

**Priority:** Build last (Phase 4)

**Purpose:** Competitive intelligence system that monitors competitor pricing, tracks market changes, and provides pricing recommendations for each vehicle in inventory.

### 10.1 Core Capabilities

The Market Intelligence Agent provides three main functions:

1. **Current Market Snapshot** - What similar vehicles are listed for right now
2. **Price Change Monitoring** - Track when competitors adjust prices
3. **New Listing Alerts** - Notify when competitors list vehicles matching your inventory gaps

### 10.2 Data Model

```prisma
model VehicleMarketData {
  id              String    @id @default(uuid())
  tenantId        String    @map("tenant_id")
  vehicleId       String    @map("vehicle_id")

  // Snapshot metadata
  fetchedAt       DateTime  @map("fetched_at")
  expiresAt       DateTime  @map("expires_at")  // fetchedAt + 24 hours

  // Competitor listings
  comparables     Json      // Array of CompetitorListing (see below)

  // Aggregated metrics
  avgMarketPrice  Decimal   @map("avg_market_price") @db.Decimal(15, 2)
  minPrice        Decimal   @map("min_price") @db.Decimal(15, 2)
  maxPrice        Decimal   @map("max_price") @db.Decimal(15, 2)
  medianPrice     Decimal   @map("median_price") @db.Decimal(15, 2)
  listingCount    Int       @map("listing_count")

  // Your position
  pricePosition   String    @map("price_position")  // "below_market", "at_market", "above_market"
  priceVariance   Float     @map("price_variance")  // % above/below market avg
  mileagePosition String    @map("mileage_position") // "lowest", "average", "highest"

  // Recommendation
  recommendation  String?   // "Competitively priced", "Consider price reduction", etc.

  // Relations
  tenant          Tenant    @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  vehicle         Vehicle   @relation(fields: [vehicleId], references: [id], onDelete: Cascade)

  @@unique([vehicleId])
  @@index([tenantId])
  @@index([expiresAt])
  @@map("vehicle_market_data")
}

model MarketPriceHistory {
  id              String    @id @default(uuid())
  tenantId        String    @map("tenant_id")

  // What we're tracking
  source          String    // "autotrader", "cars_co_za", "facebook"
  externalId      String    @map("external_id")  // Listing ID on source
  dealerName      String    @map("dealer_name")

  // Vehicle details
  make            String
  model           String
  variant         String?
  year            Int
  mileage         Int

  // Price tracking
  price           Decimal   @db.Decimal(15, 2)
  previousPrice   Decimal?  @map("previous_price") @db.Decimal(15, 2)
  priceChange     Decimal?  @map("price_change") @db.Decimal(15, 2)
  priceChangeDate DateTime? @map("price_change_date")

  // Listing status
  firstSeenAt     DateTime  @map("first_seen_at")
  lastSeenAt      DateTime  @map("last_seen_at")
  isActive        Boolean   @default(true) @map("is_active")
  soldAt          DateTime? @map("sold_at")  // When listing disappeared
  daysListed      Int       @map("days_listed")

  // Location
  location        String?   // "Johannesburg", "Cape Town"

  // Relations
  tenant          Tenant    @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  @@unique([tenantId, source, externalId])
  @@index([tenantId, make, model, year])
  @@index([tenantId, isActive])
  @@map("market_price_history")
}

model MarketAlert {
  id              String          @id @default(uuid())
  tenantId        String          @map("tenant_id")

  alertType       MarketAlertType @map("alert_type")

  // What triggered it
  vehicleId       String?         @map("vehicle_id")  // Your vehicle (for price position alerts)
  historyId       String?         @map("history_id")  // Market listing (for competitor alerts)

  // Alert details
  title           String
  description     String
  severity        AlertSeverity   @default(info)

  // Data
  data            Json?           // { competitor, oldPrice, newPrice, etc. }

  // Status
  isRead          Boolean         @default(false) @map("is_read")
  isDismissed     Boolean         @default(false) @map("is_dismissed")

  // Audit
  createdAt       DateTime        @default(now()) @map("created_at")
  readAt          DateTime?       @map("read_at")

  // Relations
  tenant          Tenant          @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  vehicle         Vehicle?        @relation(fields: [vehicleId], references: [id])

  @@index([tenantId, isRead])
  @@index([tenantId, alertType])
  @@map("market_alerts")
}

enum MarketAlertType {
  price_drop           // Competitor dropped price on similar vehicle
  price_increase       // Competitor raised price (opportunity)
  new_listing          // Competitor listed vehicle matching your gap
  listing_sold         // Competitor's listing disappeared (market velocity)
  your_price_high      // Your vehicle is significantly above market
  stale_listing        // Your vehicle has been listed too long vs market avg
}

enum AlertSeverity {
  info
  warning
  critical
}
```

### 10.3 Competitor Listing Structure

```typescript
interface CompetitorListing {
  source: 'autotrader' | 'cars_co_za' | 'facebook' | 'website';
  externalId: string;
  url: string;

  // Dealer
  dealerName: string;
  dealerLocation: string;
  isCompetitor: boolean;  // In our competitor list

  // Vehicle
  make: string;
  model: string;
  variant: string;
  year: number;
  mileage: number;
  color: string;

  // Pricing
  price: number;

  // Listing age
  daysListed: number;
  firstSeenAt: string;

  // Comparison to our vehicle
  priceDiff: number;      // Their price - our price (negative = they're cheaper)
  mileageDiff: number;    // Their mileage - our mileage (positive = they have more km)
}
```

### 10.4 Tenant Configuration

```typescript
// Stored in Tenant.settings.marketIntelligence
interface MarketIntelligenceConfig {
  enabled: boolean;

  // Competitors to track specifically
  competitors: {
    name: string;          // "Halfway Toyota", "Barloworld"
    aliases: string[];     // Alternative names they might use
    priority: 'high' | 'medium' | 'low';
  }[];

  // Geographic scope
  regions: string[];       // ["Gauteng", "Western Cape"]
  maxDistanceKm: number;   // Only show listings within X km

  // Data sources
  sources: {
    autotrader: boolean;
    cars_co_za: boolean;
    facebook: boolean;
    webscrape: string[];   // Custom competitor website URLs
  };

  // Refresh settings
  refreshIntervalHours: number;  // Default: 24

  // Alert thresholds
  alerts: {
    priceDropThreshold: number;      // Alert if competitor drops by >X%
    yourPriceHighThreshold: number;  // Alert if your price is >X% above market
    staleDaysThreshold: number;      // Alert if your listing is older than X days
  };

  // Search parameters
  searchParams: {
    yearVariance: number;     // ±1 year (default)
    mileageVariance: number;  // ±20,000 km (default)
    includeVariants: boolean; // Match exact variant or any variant
  };
}
```

### 10.5 Agent Implementation

**Location:** `backend/src/modules/market-intelligence/`

```
market-intelligence/
├── market-intelligence.routes.ts
├── market-intelligence.controller.ts
├── market-intelligence.service.ts
├── market-intelligence.schema.ts
├── scrapers/
│   ├── autotrader.scraper.ts
│   ├── cars-co-za.scraper.ts
│   ├── facebook.scraper.ts
│   └── base.scraper.ts
├── jobs/
│   ├── refresh-market-data.job.ts     // Daily refresh for all vehicles
│   ├── track-price-changes.job.ts     // Detect price movements
│   └── detect-sold-listings.job.ts    // Track when listings disappear
└── alerts/
    └── market-alert.service.ts
```

### 10.6 Endpoints

```typescript
GET    /api/market-intelligence/vehicle/:vehicleId      // Get market data for vehicle
POST   /api/market-intelligence/vehicle/:vehicleId/refresh  // Force refresh
GET    /api/market-intelligence/alerts                  // List alerts
PATCH  /api/market-intelligence/alerts/:id/read         // Mark as read
PATCH  /api/market-intelligence/alerts/:id/dismiss      // Dismiss alert
GET    /api/market-intelligence/competitors             // List tracked competitors
GET    /api/market-intelligence/market-trends           // Aggregate market trends
GET    /api/market-intelligence/price-history/:make/:model  // Price trends for model
```

### 10.7 UI Components

**Vehicle Detail Page - Market Intelligence Panel:**

```
┌─────────────────────────────────────────────────────────────┐
│ Market Intelligence                              [Refresh]  │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Your Price: R449,995          Market Average: R462,500    │
│  ──────────────────────────────────────────────────────────│
│  ✓ 2.7% BELOW MARKET           Lowest Mileage (15 km)     │
│                                                             │
│  Recommendation: Competitively priced. Consider holding    │
│  current price - you have the freshest stock.              │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│ Competitor Listings (12 found)                             │
├────────────────────────────────────────────────────────────┤
│                                                             │
│  Halfway Toyota Sandton           R445,000   18,500 km    │
│  2026 OMODA C5 Premium            -R4,995    ↑ 18,485 km  │
│  Listed: 23 days                  [View →]                 │
│  ─────────────────────────────────────────────────────────│
│  Barloworld Midrand               R459,900   12,000 km    │
│  2026 OMODA C5 Premium            +R9,905    ↓ 3,000 km   │
│  Listed: 8 days                   [View →]                 │
│  ─────────────────────────────────────────────────────────│
│  Cars R Us Pretoria               R475,000   25,000 km    │
│  2025 OMODA C5 Premium            +R25,005   ↑ 24,985 km  │
│  Listed: 45 days  ⚠ Stale        [View →]                 │
│                                                             │
│  [Show 9 more...]                                          │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│ Price Trends (Last 90 Days)                                │
│                                                             │
│  R480k ─┐                                                  │
│  R460k ─┼──────────────────────────────────────            │
│  R440k ─┼─────────────────────▼───────────────             │
│  R420k ─┴──────────────────────────────────────            │
│         Jan        Feb        Mar                          │
│                                                             │
│  ↓ Market avg down 3.2% over 90 days                       │
└─────────────────────────────────────────────────────────────┘
```

**Alerts Dashboard:**

```
┌─────────────────────────────────────────────────────────────┐
│ Market Alerts                              [Mark All Read]  │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ⚠ PRICE DROP - 2 hours ago                               │
│  Halfway Toyota dropped 2024 Hilux from R485k to R459k    │
│  Your similar Hilux: R479,000 - now 4.4% above market     │
│  [View Vehicle] [Dismiss]                                  │
│  ─────────────────────────────────────────────────────────│
│  ℹ NEW LISTING - 5 hours ago                              │
│  Barloworld listed 2026 Nissan X-Trail (you have 3        │
│  customers searching for this model)                       │
│  [View Listing] [Dismiss]                                  │
│  ─────────────────────────────────────────────────────────│
│  ✓ LISTING SOLD - Yesterday                               │
│  Imperial Auto's Polo GTI (R389k) no longer listed        │
│  Market velocity: ~14 days for this model                  │
│  [Dismiss]                                                 │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 10.8 Background Jobs

**Daily Refresh (runs at 2am):**
1. Get all `in_stock` vehicles
2. For each vehicle, scrape comparables from configured sources
3. Update `VehicleMarketData`
4. Check for price position alerts

**Price Tracking (runs every 6 hours):**
1. Re-scrape tracked competitor listings
2. Detect price changes → create `MarketAlert`
3. Update `MarketPriceHistory`

**Sold Detection (runs every 12 hours):**
1. Check if previously seen listings are still active
2. If disappeared → mark as sold, calculate days-to-sell
3. Create alert for market velocity insights

---

## 11. Reconditioning Workflow

**Purpose:** Track trade-in vehicles through reconditioning to retail-ready status, with cost tracking and margin protection.

### 11.1 ReconJob Entity

```prisma
model ReconJob {
  id                  String        @id @default(uuid())
  tenantId            String        @map("tenant_id")
  branchId            String        @map("branch_id")
  vehicleId           String        @unique @map("vehicle_id")

  // Origin
  tradeInId           String?       @map("trade_in_id")
  acquiredVia         String        @map("acquired_via")  // "trade_in", "auction", "purchase"

  // Cost tracking
  estimatedCost       Decimal       @map("estimated_cost") @db.Decimal(15, 2)  // From appraisal
  actualCost          Decimal       @default(0) @map("actual_cost") @db.Decimal(15, 2)
  variance            Decimal       @default(0) @db.Decimal(15, 2)  // actual - estimated
  variancePercent     Float         @default(0) @map("variance_percent")

  // Stage tracking
  stage               ReconStage    @default(received)

  // Work order
  workItems           Json          @default("[]") @map("work_items")
  // [{ id, description, category, estimatedCost, actualCost, status, assignedTo, completedBy, completedAt }]

  // Stage timestamps
  receivedAt          DateTime      @map("received_at")
  inspectedAt         DateTime?     @map("inspected_at")
  inspectedBy         String?       @map("inspected_by")
  approvedAt          DateTime?     @map("approved_at")
  approvedBy          String?       @map("approved_by")
  mechanicalCompleteAt DateTime?    @map("mechanical_complete_at")
  bodyCompleteAt      DateTime?     @map("body_complete_at")
  detailedAt          DateTime?     @map("detailed_at")
  qualityApprovedAt   DateTime?     @map("quality_approved_at")
  qualityApprovedBy   String?       @map("quality_approved_by")
  listedAt            DateTime?     @map("listed_at")
  retailReadyAt       DateTime?     @map("retail_ready_at")

  // Timing
  daysInRecon         Int           @default(0) @map("days_in_recon")

  // Outcome (if not going to retail)
  outcome             ReconOutcome?
  wholesaleAmount     Decimal?      @map("wholesale_amount") @db.Decimal(15, 2)
  wholesaleReason     String?       @map("wholesale_reason")

  // Condition notes
  intakeNotes         String?       @map("intake_notes")  // Discrepancies from appraisal
  qualityNotes        String?       @map("quality_notes")

  // Photos
  beforePhotos        Json?         @default("[]") @map("before_photos")
  afterPhotos         Json?         @default("[]") @map("after_photos")

  // Audit
  createdBy           String        @map("created_by")
  createdAt           DateTime      @default(now()) @map("created_at")
  updatedAt           DateTime      @updatedAt @map("updated_at")

  // Relations
  tenant              Tenant        @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  branch              Branch        @relation(fields: [branchId], references: [id])
  vehicle             Vehicle       @relation(fields: [vehicleId], references: [id])
  tradeIn             TradeIn?      @relation(fields: [tradeInId], references: [id])

  @@index([tenantId])
  @@index([tenantId, branchId])
  @@index([tenantId, stage])
  @@index([vehicleId])
  @@map("recon_jobs")
}

enum ReconStage {
  received              // Vehicle physically received
  inspected             // Detailed inspection complete
  approved              // Work order approved by used car manager
  sent_to_wholesale     // Decision: not worth reconditioning
  mechanical_complete   // Mechanical work done
  body_complete         // Body/paint work done
  detailed              // Interior/exterior detail complete
  quality_approved      // Final QC passed
  listed                // Photos taken, online listings created
  retail_ready          // On sales floor, ready to sell
}

enum ReconOutcome {
  retail                // Sold through dealership
  wholesale             // Sold to another dealer
  auction               // Sent to auction
}
```

### 11.2 Work Item Structure

```typescript
interface ReconWorkItem {
  id: string;
  description: string;
  category: 'mechanical' | 'body' | 'electrical' | 'interior' | 'detail' | 'other';
  estimatedCost: number;
  actualCost: number;
  status: 'pending' | 'in_progress' | 'complete' | 'cancelled';
  assignedTo?: string;  // userId or vendor name
  isExternal: boolean;  // Sent to external vendor (panel beater, etc.)
  externalVendor?: string;
  completedBy?: string;
  completedAt?: string;
  notes?: string;
}
```

### 11.3 Module Structure

**Location:** `backend/src/modules/recon-jobs/`

```typescript
// Endpoints
GET    /api/recon-jobs                      // List recon jobs
GET    /api/recon-jobs/:id                  // Get job details
POST   /api/recon-jobs                      // Create job (from trade-in conversion)
PATCH  /api/recon-jobs/:id                  // Update job
POST   /api/recon-jobs/:id/advance-stage    // Move to next stage
POST   /api/recon-jobs/:id/work-item        // Add work item
PATCH  /api/recon-jobs/:id/work-item/:itemId // Update work item
POST   /api/recon-jobs/:id/approve          // Approve work order
POST   /api/recon-jobs/:id/wholesale        // Send to wholesale (exit path)
POST   /api/recon-jobs/:id/complete         // Mark retail ready
GET    /api/recon-jobs/metrics              // Recon performance metrics
```

### 11.4 Business Rules

**Variance Alerts:**
- If `variancePercent > 15%`, flag for manager review
- Notification to used car manager when work order exceeds estimate

**Wholesale Decision Point:**
- At `inspected` stage, if actual work needed far exceeds estimate
- Manager can decide to wholesale instead of reconditioning
- Track `wholesaleReason` for analysis

**Days-in-Recon Target:**
- Target: ≤7 days from received to retail_ready
- Alert at 5 days
- Escalate at 10 days

### 11.5 Metrics Dashboard

```
┌─────────────────────────────────────────────────────────────┐
│ Reconditioning Performance                    [This Month]  │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Vehicles in Recon: 8          Avg Days in Recon: 5.2     │
│                                                             │
│  Stage Distribution:                                        │
│  ▓▓▓░░░░░░░ Received (2)                                   │
│  ▓▓▓▓░░░░░░ Inspected (3)                                  │
│  ▓░░░░░░░░░ Mechanical (1)                                 │
│  ▓▓░░░░░░░░ Quality (2)                                    │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│ Cost Tracking                                               │
│                                                             │
│  Avg Estimated:  R18,500       Avg Actual:  R21,200       │
│  Avg Variance:   +R2,700 (+14.6%)                          │
│                                                             │
│  ⚠ 3 jobs exceeded estimate by >15%                       │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│ Throughput                                                  │
│                                                             │
│  Completed this month: 12      Wholesale: 2 (14%)          │
│  Avg recon cost: R19,800       Total invested: R237,600   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## 12. F&I Product Tracking

**Purpose:** Track Finance & Insurance products sold with each deal, enabling proper commission tracking and penetration reporting.

### 12.1 FIProduct Entity (Master Product List)

```prisma
model FIProduct {
  id              String          @id @default(uuid())
  tenantId        String          @map("tenant_id")

  // Product details
  name            String          // "5-Year Mechanical Warranty"
  shortName       String          @map("short_name")  // "5yr Warranty"
  type            FIProductType
  provider        String?         // "MotorHappy", "SA Warranties"

  // Pricing
  costStructure   Json            @map("cost_structure")
  // { type: "fixed", amount: 5000 } or { type: "percentage", rate: 0.02, ofField: "vehiclePrice" }

  suggestedPrice  Decimal?        @map("suggested_price") @db.Decimal(15, 2)
  minPrice        Decimal?        @map("min_price") @db.Decimal(15, 2)
  maxPrice        Decimal?        @map("max_price") @db.Decimal(15, 2)

  // Commission
  commissionStructure Json        @map("commission_structure")
  // { type: "fixed", amount: 1500 } or { type: "percentage", rate: 0.15, ofField: "sellPrice" }

  // Terms
  termsAvailable  Int[]           @map("terms_available")  // [12, 24, 36, 60]
  defaultTerm     Int?            @map("default_term")

  // Coverage (for display)
  coverageDetails String?         @map("coverage_details")
  exclusions      String?

  // Status
  isActive        Boolean         @default(true) @map("is_active")

  // Audit
  createdAt       DateTime        @default(now()) @map("created_at")
  updatedAt       DateTime        @updatedAt @map("updated_at")

  // Relations
  tenant          Tenant          @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  dealProducts    DealFIProduct[]

  @@unique([tenantId, name])
  @@index([tenantId])
  @@index([tenantId, type, isActive])
  @@map("fi_products")
}

enum FIProductType {
  warranty              // Mechanical breakdown warranty
  service_plan          // Pre-paid service plan
  maintenance_plan      // Service + wear items
  credit_life           // Credit life insurance
  gap_cover             // Gap insurance
  paint_protection      // Paint & interior protection
  tracking_device       // Vehicle tracking
  tyre_and_rim          // Tyre & rim insurance
  scratch_and_dent      // Cosmetic damage cover
  roadside_assist       // Roadside assistance
}
```

### 12.2 DealFIProduct Entity (Products Sold on Deals)

```prisma
model DealFIProduct {
  id                String            @id @default(uuid())
  dealId            String            @map("deal_id")
  productId         String            @map("product_id")

  // Pricing on this deal
  costPrice         Decimal           @map("cost_price") @db.Decimal(15, 2)
  sellPrice         Decimal           @map("sell_price") @db.Decimal(15, 2)
  margin            Decimal           @db.Decimal(15, 2)  // sellPrice - costPrice

  // Terms
  termMonths        Int               @map("term_months")

  // Status
  status            FIProductStatus   @default(quoted)
  declinedReason    String?           @map("declined_reason")

  // Post-sale
  policyNumber      String?           @map("policy_number")
  effectiveDate     DateTime?         @map("effective_date")
  expiryDate        DateTime?         @map("expiry_date")

  // Commission splits
  commissions       Json              @default("[]")
  // [{ userId, role, amount, percentage, status }]
  totalCommission   Decimal           @map("total_commission") @db.Decimal(15, 2)

  // Notes
  notes             String?

  // Audit
  quotedAt          DateTime?         @map("quoted_at")
  quotedBy          String?           @map("quoted_by")
  acceptedAt        DateTime?         @map("accepted_at")
  declinedAt        DateTime?         @map("declined_at")
  createdAt         DateTime          @default(now()) @map("created_at")
  updatedAt         DateTime          @updatedAt @map("updated_at")

  // Relations
  deal              Deal              @relation(fields: [dealId], references: [id], onDelete: Cascade)
  product           FIProduct         @relation(fields: [productId], references: [id])

  @@index([dealId])
  @@index([productId])
  @@map("deal_fi_products")
}

enum FIProductStatus {
  quoted            // Presented to customer
  accepted          // Customer accepted
  declined          // Customer said no
  pending_issue     // Accepted, awaiting policy issuance
  active            // Policy issued and active
  claimed           // Claim submitted
  cancelled         // Policy cancelled
  expired           // Term ended
}
```

### 12.3 Commission Split Structure

```typescript
interface CommissionSplit {
  userId: string;
  role: 'fi_manager' | 'sales_rep' | 'branch';
  amount: number;           // Calculated amount
  percentage: number;       // Split percentage (e.g., 60 for 60%)
  status: 'pending' | 'approved' | 'paid';
  paidAt?: string;
  paymentRef?: string;
}

// Example commission split configuration (stored in Tenant.settings)
interface CommissionSplitConfig {
  default: {
    fi_manager: 60,    // 60% to F&I manager
    sales_rep: 30,     // 30% to sales rep
    branch: 10         // 10% to branch P&L
  },
  byProductType: {
    credit_life: {
      fi_manager: 100  // 100% to F&I for credit life
    }
  }
}
```

### 12.4 Module Structure

**Location:** `backend/src/modules/fi-products/`

```typescript
// Endpoints
GET    /api/fi-products                      // List available F&I products
GET    /api/fi-products/:id                  // Get product details
POST   /api/fi-products                      // Create product (admin)
PATCH  /api/fi-products/:id                  // Update product
DELETE /api/fi-products/:id                  // Deactivate product

// Deal F&I products
GET    /api/deals/:dealId/fi-products        // Get F&I products on deal
POST   /api/deals/:dealId/fi-products        // Add F&I product to deal
PATCH  /api/deals/:dealId/fi-products/:id    // Update (accept/decline)
DELETE /api/deals/:dealId/fi-products/:id    // Remove from deal

// Reporting
GET    /api/fi-products/penetration          // Penetration rates by type
GET    /api/fi-products/revenue              // F&I revenue analysis
GET    /api/fi-products/commissions          // Commission report
```

### 12.5 Reporting Queries

**Penetration Rate:**
```sql
SELECT
  type,
  COUNT(DISTINCT dfp.deal_id) as deals_with_product,
  (SELECT COUNT(*) FROM deals WHERE is_won = true) as total_deals,
  ROUND(COUNT(DISTINCT dfp.deal_id)::numeric /
    (SELECT COUNT(*) FROM deals WHERE is_won = true) * 100, 1) as penetration_pct
FROM deal_fi_products dfp
JOIN fi_products fp ON dfp.product_id = fp.id
WHERE dfp.status = 'active'
GROUP BY type
ORDER BY penetration_pct DESC;
```

**F&I Income Per Unit:**
```sql
SELECT
  DATE_TRUNC('month', d.won_at) as month,
  SUM(dfp.margin) as total_fi_income,
  COUNT(DISTINCT d.id) as units_sold,
  ROUND(SUM(dfp.margin) / COUNT(DISTINCT d.id), 2) as income_per_unit
FROM deals d
JOIN deal_fi_products dfp ON d.id = dfp.deal_id
WHERE d.is_won = true AND dfp.status = 'active'
GROUP BY DATE_TRUNC('month', d.won_at)
ORDER BY month DESC;
```

### 12.6 F&I Menu UI

```
┌─────────────────────────────────────────────────────────────┐
│ F&I Products for Deal: 2026 OMODA C5 - John Smith          │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Vehicle Price: R449,995         Finance Amount: R420,000  │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│ Available Products                                          │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ☑ 5-Year Mechanical Warranty                              │
│    Provider: MotorHappy          Term: 60 months           │
│    Price: R12,500                Commission: R3,750        │
│    Status: ✓ Accepted                                       │
│                                                             │
│  ☑ 3-Year Service Plan                                     │
│    Provider: Group1 Service      Term: 36 months           │
│    Price: R8,500                 Commission: R2,125        │
│    Status: ✓ Accepted                                       │
│                                                             │
│  ☐ Credit Life Insurance                                   │
│    Provider: Guardrisk           Term: 72 months           │
│    Price: R15,200                Commission: R4,560        │
│    Status: ✗ Declined - "Too expensive"                    │
│                                                             │
│  ☐ Paint Protection                                        │
│    Provider: ExoGuard            Term: 60 months           │
│    Price: R4,500                 Commission: R1,800        │
│    Status: Not presented                                    │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│ Summary                                                     │
│                                                             │
│  Products Accepted: 2            Total F&I Revenue: R21,000│
│  Total Commission: R5,875        F&I Per Unit: R8,625     │
│                                                             │
│  Commission Split:                                          │
│  • Sarah (F&I Manager): R3,525 (60%)                       │
│  • Mike (Sales Rep): R1,762.50 (30%)                       │
│  • Branch: R587.50 (10%)                                   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## 13. Data Migration Strategy

**Context:** Group1 Auto has existing data in a DMS that needs to be migrated. This is not a blocker to start development but will be needed for go-live.

### 13.1 Migration Phases

**Phase 1: Structure & Master Data**
- Branches (manual creation using seed data)
- Users (create accounts, assign to branches)
- F&I Products (master product list)
- Pipelines & Stages

**Phase 2: Customer Data**
- Contacts from DMS
- Companies (if applicable)
- Contact history merge strategy

**Phase 3: Inventory**
- Current vehicle inventory
- Historical sold vehicles (optional, for reporting)

**Phase 4: Historical Deals**
- Won deals (for reporting baseline)
- F&I products attached to deals

**Phase 5: Service History**
- Service records attached to vehicles/contacts
- Parts inventory (if managing in-system)

### 13.2 Migration Tools

**Location:** `backend/scripts/migration/`

```
migration/
├── import-contacts.ts
├── import-vehicles.ts
├── import-deals.ts
├── import-service-history.ts
├── importers/
│   ├── csv-importer.ts
│   ├── dms-api-importer.ts       // If DMS has API
│   └── field-mapping.ts
├── validators/
│   ├── contact-validator.ts
│   ├── vehicle-validator.ts
│   └── vin-validator.ts
├── dedup/
│   └── contact-dedup.ts          // Match/merge duplicate contacts
└── reports/
    ├── migration-report.ts
    └── validation-errors.ts
```

### 13.3 Contact Deduplication Strategy

**Matching Rules (in priority order):**
1. Exact email match
2. Exact phone match (normalized)
3. ID number match (South African ID)
4. Fuzzy name + phone last 4 digits

**Merge Strategy:**
- Keep most complete record
- Merge communication history
- Assign to branch with most recent activity

### 13.4 Migration Checklist

```
Pre-Migration:
[ ] Export data from DMS (CSV or API)
[ ] Validate export completeness
[ ] Map DMS fields to Zorah CRM fields
[ ] Define dedup rules for contacts
[ ] Set up staging environment

Migration:
[ ] Import branches (seed data)
[ ] Import users, assign branches
[ ] Import contacts with dedup
[ ] Import vehicles (current inventory)
[ ] Import historical deals (optional)
[ ] Import service history
[ ] Validate record counts

Post-Migration:
[ ] Verify contact counts per branch
[ ] Verify vehicle counts per branch
[ ] Test key workflows (create deal, trade-in)
[ ] User acceptance testing
[ ] Sign-off from Group1 Auto
```

### 13.5 DMS Integration (Future)

**Known DMS Systems in SA Market:**
- Kerridge Autoline
- CDK Global
- Reynolds & Reynolds
- Pinnacle (local)
- Custom/proprietary systems

**Integration Approach:**
1. Identify which DMS Group1 Auto uses
2. Assess API availability
3. Define sync direction (initially likely one-way import)
4. Build provider-specific adapter
5. Implement webhook handlers for real-time sync

**Note:** Full bi-directional DMS integration is a Phase 2+ feature. Initial migration will be one-time import with manual reconciliation.

---

## Document Changelog

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-01-21 | GSD Research Agent | Initial specification based on Group1 Auto requirements |
| 1.1 | 2026-01-21 | GSD Research Agent | Added: Market Intelligence Agent, Reconditioning Workflow, F&I Product Tracking with commission splits, Negative Equity Handling, Data Migration Strategy |

---

**END OF SPECIFICATION**
