# Trade-In Workflow Enhancement Plan

> **Status:** Planning
> **Priority:** High
> **Estimated Scope:** Large (multi-phase implementation)

## Executive Summary

This plan outlines the comprehensive enhancement of the trade-in workflow to cover the full lifecycle from customer submission through settlement and inventory conversion. The enhancements are organized into 7 phases, each building on the previous.

---

## CRITICAL: Automotive Module Isolation

### Architecture Overview

The automotive module is **completely isolated** from the main CRM platform through multiple layers:

| Layer | Mechanism | How Trade-In Uses It |
|-------|-----------|---------------------|
| **Feature Flag** | `tenant.featureFlags.automotive.enabled` | Trade-in routes return 404 if disabled |
| **Module Flag** | `featureFlags.automotive.modules.tradeIn` | Specific trade-in features can be toggled |
| **Route Middleware** | `requireAutomotiveFeature('tradeIn')` | All `/automotive/trade-ins/*` routes protected |
| **Tenant Isolation** | `tenantId` in ALL queries | No cross-tenant data leakage |
| **Branch Scoping** | `branchId` + `getBranchFilter(request)` | Users only see their assigned branches |
| **Frontend Guards** | `useAutomotiveModuleEnabled('tradeIn')` | UI hidden for non-automotive tenants |

### Implementation Rules for Trade-In Enhancements

**Backend Rules:**

1. **All code in `/backend/src/modules/automotive/trade-in/`** - never modify core CRM modules
2. **Always include `tenantId`** in Prisma queries - use `request.tenant.id`
3. **Always apply branch filter** - use `getBranchFilter(request)` in where clauses
4. **Check module flag** when adding major features:
   ```typescript
   if (!isAutomotiveModuleEnabled(request.tenant, 'tradeIn')) {
     throw new NotFoundError('Route', 'trade-in');
   }
   ```
5. **Use automotive-specific tables only** - never add columns to shared tables like `User`, `Contact` (use junction tables instead)

**Database Rules:**

1. **All new tables** must have:
   - `tenantId` field with index
   - Foreign key to `TradeIn` or another automotive table
   - Unique constraints including `tenantId` (e.g., `@@unique([tenantId, referenceNo])`)
2. **New enums** should be prefixed or namespaced (e.g., `TradeInSettlementMethod` not `SettlementMethod`)
3. **Junction tables** for linking to shared entities (e.g., `TradeInContact` links `TradeIn` to `Contact`)

**Frontend Rules:**

1. **All components in `/frontend/src/components/trade-ins/`** or `/components/automotive/`
2. **Wrap with module check**:
   ```typescript
   const tradeInEnabled = useAutomotiveModuleEnabled('tradeIn');
   if (!tradeInEnabled) return null;
   ```
3. **Routes under `/trade-ins/*`** - already protected by `AutomotiveRouteGuard`
4. **Never import automotive components** in core CRM pages

### Files That Must NOT Be Modified

These core CRM files should **never** be modified for trade-in features:

```
backend/src/modules/contacts/     # Use TradeInContact junction
backend/src/modules/deals/        # Existing DealTradeIn junction is fine
backend/src/modules/activities/   # Create TradeInActivity instead
backend/src/modules/users/        # No user schema changes
frontend/src/pages/Contacts.tsx   # Don't add trade-in UI here
frontend/src/pages/Dashboard.tsx  # Use separate automotive dashboard
```

### Safe Modification Patterns

**Adding to shared entities (via junction tables):**
```prisma
// GOOD: Junction table
model TradeInContact {
  tradeInId String
  contactId String
  tradeIn   TradeIn @relation(...)
  contact   Contact @relation(...)
}

// BAD: Adding fields to Contact
model Contact {
  tradeIns TradeIn[]  // Don't do this!
}
```

**Checking access in services:**
```typescript
// GOOD: Always check tenant + branch
async getById(request: FastifyRequest, id: string) {
  const tenantId = request.tenant!.id;
  const branchFilter = getBranchFilter(request);

  return prisma.tradeIn.findFirst({
    where: { id, tenantId, deletedAt: null, ...branchFilter }
  });
}

// BAD: Missing tenant/branch checks
async getById(id: string) {
  return prisma.tradeIn.findFirst({ where: { id } });
}
```

---

## Phase 1: Finance Settlement & Payout Tracking

**Goal:** Track outstanding finance on trade-ins and calculate actual settlement amounts.

### Database Schema Changes

```prisma
// Add to TradeIn model
model TradeIn {
  // ... existing fields ...

  // Finance/Settlement
  hasOutstandingFinance   Boolean   @default(false) @map("has_outstanding_finance")
  outstandingFinanceAmount Decimal? @map("outstanding_finance_amount") @db.Decimal(12, 2)
  lienHolderName          String?   @map("lien_holder_name") @db.VarChar(100)
  lienHolderPhone         String?   @map("lien_holder_phone") @db.VarChar(20)
  lienHolderAccountNo     String?   @map("lien_holder_account_no") @db.VarChar(50)
  lienHolderEmail         String?   @map("lien_holder_email") @db.VarChar(255)

  // Settlement
  settlementAmount        Decimal?  @map("settlement_amount") @db.Decimal(12, 2)  // What customer receives
  settlementDate          DateTime? @map("settlement_date")
  settlementMethod        SettlementMethod? @map("settlement_method")
  settlementReference     String?   @map("settlement_reference") @db.VarChar(100)
  settlementNotes         String?   @map("settlement_notes")

  // Clearance tracking
  clearanceStatus         ClearanceStatus @default(NOT_REQUIRED) @map("clearance_status")
  clearanceRequestedAt    DateTime? @map("clearance_requested_at")
  clearanceReceivedAt     DateTime? @map("clearance_received_at")
  clearanceDocumentUrl    String?   @map("clearance_document_url")
}

enum SettlementMethod {
  BANK_TRANSFER
  CHEQUE
  CASH
  OFFSET_AGAINST_PURCHASE  // Applied to new vehicle purchase
}

enum ClearanceStatus {
  NOT_REQUIRED      // No outstanding finance
  PENDING_REQUEST   // Need to request from bank
  REQUESTED         // Requested, awaiting response
  RECEIVED          // Clearance letter received
  CLEARED           // Finance paid off, vehicle clear
}
```

### Migration

```sql
-- Migration: add_trade_in_finance_settlement
ALTER TABLE trade_ins ADD COLUMN has_outstanding_finance BOOLEAN DEFAULT false;
ALTER TABLE trade_ins ADD COLUMN outstanding_finance_amount DECIMAL(12,2);
ALTER TABLE trade_ins ADD COLUMN lien_holder_name VARCHAR(100);
ALTER TABLE trade_ins ADD COLUMN lien_holder_phone VARCHAR(20);
ALTER TABLE trade_ins ADD COLUMN lien_holder_account_no VARCHAR(50);
ALTER TABLE trade_ins ADD COLUMN lien_holder_email VARCHAR(255);
ALTER TABLE trade_ins ADD COLUMN settlement_amount DECIMAL(12,2);
ALTER TABLE trade_ins ADD COLUMN settlement_date TIMESTAMP;
ALTER TABLE trade_ins ADD COLUMN settlement_method VARCHAR(30);
ALTER TABLE trade_ins ADD COLUMN settlement_reference VARCHAR(100);
ALTER TABLE trade_ins ADD COLUMN settlement_notes TEXT;
ALTER TABLE trade_ins ADD COLUMN clearance_status VARCHAR(20) DEFAULT 'NOT_REQUIRED';
ALTER TABLE trade_ins ADD COLUMN clearance_requested_at TIMESTAMP;
ALTER TABLE trade_ins ADD COLUMN clearance_received_at TIMESTAMP;
ALTER TABLE trade_ins ADD COLUMN clearance_document_url TEXT;
```

### Backend Changes

**Schema Updates (`trade-in.schema.ts`):**
- Add finance/settlement fields to create/update schemas
- Add clearance status enum
- Add settlement validation (settlement = accepted - outstanding finance)

**Service Updates (`trade-in.service.ts`):**
- `updateSettlement()` - Update settlement details
- `requestClearance()` - Mark clearance as requested
- `receiveClearance()` - Mark clearance received, upload document
- Auto-calculate settlement amount when accepted value or finance amount changes

**New Endpoint:**
```
PATCH /automotive/trade-ins/:id/settlement
POST  /automotive/trade-ins/:id/clearance/request
POST  /automotive/trade-ins/:id/clearance/receive
```

### Frontend Changes

**New Component: `TradeInFinanceSection.tsx`**
```
Location: frontend/src/components/trade-ins/TradeInFinanceSection.tsx

Features:
- Toggle for "Has Outstanding Finance"
- When enabled, shows:
  - Lien holder details (name, phone, email, account #)
  - Outstanding amount input
  - Auto-calculated settlement preview
- Clearance status badge with actions
- Clearance document upload
```

**TradeInDetail.tsx Updates:**
- Add Finance & Settlement section in right sidebar
- Show settlement summary card when finance involved
- Display clearance status with color coding

**UI/UX Design:**

```
┌─────────────────────────────────────────┐
│ Finance & Settlement                    │
├─────────────────────────────────────────┤
│ ☑ Has Outstanding Finance               │
│                                         │
│ Lien Holder                             │
│ ┌─────────────────────────────────────┐ │
│ │ ABSA Vehicle Finance                │ │
│ │ 011 123 4567 · settlements@absa.co.za│
│ │ Account: VF-123456789               │ │
│ └─────────────────────────────────────┘ │
│                                         │
│ Outstanding Amount     R 85,000         │
│                                         │
│ Clearance Status                        │
│ [🟡 Requested] Request sent 2 days ago  │
│ [Upload Clearance Letter]               │
│                                         │
├─────────────────────────────────────────┤
│ Settlement Calculation                  │
│ ─────────────────────────────────────── │
│ Accepted Value         R 120,000        │
│ Outstanding Finance   -R 85,000         │
│ ─────────────────────────────────────── │
│ Customer Settlement    R 35,000         │
│                                         │
│ Method: [Offset Against Purchase ▼]     │
└─────────────────────────────────────────┘
```

---

## Phase 2: Activity Timeline & Audit Trail

**Goal:** Replace unstructured `internalNotes` with a proper activity timeline that tracks all status changes, edits, and comments.

### Database Schema Changes

```prisma
model TradeInActivity {
  id          String   @id @default(uuid())
  tradeInId   String   @map("trade_in_id")
  tenantId    String   @map("tenant_id")

  // Activity details
  type        TradeInActivityType
  description String
  metadata    Json?    // Additional structured data

  // Actor
  userId      String?  @map("user_id")
  userName    String?  @map("user_name")  // Denormalized for display

  // Timestamps
  createdAt   DateTime @default(now()) @map("created_at")

  // Relations
  tradeIn     TradeIn  @relation(fields: [tradeInId], references: [id], onDelete: Cascade)

  @@index([tradeInId])
  @@index([tenantId, createdAt])
  @@map("trade_in_activities")
}

enum TradeInActivityType {
  CREATED
  UPDATED
  STATUS_CHANGED
  APPRAISED
  APPROVAL_REQUESTED
  APPROVED
  REJECTED
  CONVERTED
  COMMENT
  DOCUMENT_UPLOADED
  CLEARANCE_REQUESTED
  CLEARANCE_RECEIVED
  SETTLEMENT_UPDATED
}
```

### Backend Changes

**New Service: `trade-in-activity.service.ts`**
```typescript
class TradeInActivityService {
  async log(tradeInId: string, tenantId: string, activity: {
    type: TradeInActivityType;
    description: string;
    metadata?: Record<string, any>;
    userId?: string;
    userName?: string;
  }): Promise<void>

  async getTimeline(tradeInId: string, options?: {
    limit?: number;
    offset?: number;
    types?: TradeInActivityType[];
  }): Promise<TradeInActivity[]>
}
```

**Integration Points:**
- `create()` → Log CREATED
- `update()` → Log UPDATED with changed fields in metadata
- `updateStatus()` → Log STATUS_CHANGED with from/to in metadata
- `requestApproval()` → Log APPROVAL_REQUESTED
- `approve()` → Log APPROVED with approver info
- `reject()` → Log REJECTED with reason
- `convert()` → Log CONVERTED with vehicle stock number

**New Endpoints:**
```
GET  /automotive/trade-ins/:id/activities
POST /automotive/trade-ins/:id/activities (for comments)
```

### Frontend Changes

**New Component: `TradeInTimeline.tsx`**
```
Location: frontend/src/components/trade-ins/TradeInTimeline.tsx

Features:
- Vertical timeline with icons per activity type
- Grouped by date
- Expandable metadata details
- Inline comment input at top
- Load more pagination
```

**Activity Type Icons:**
- CREATED → Plus
- UPDATED → Edit
- STATUS_CHANGED → ArrowRight
- APPRAISED → Clipboard
- APPROVED → CheckCircle (green)
- REJECTED → XCircle (red)
- CONVERTED → Package
- COMMENT → MessageSquare
- DOCUMENT_UPLOADED → FileUp
- CLEARANCE_* → FileCheck

**TradeInDetail.tsx Updates:**
- Replace "Internal Notes" section with Timeline
- Add quick comment input at top of timeline

**UI/UX Design:**

```
┌─────────────────────────────────────────┐
│ Activity                          [+ Add Note]
├─────────────────────────────────────────┤
│ Today                                   │
│ ─────                                   │
│ 🟢 Sarah approved the trade-in          │
│    "Good condition, fair price"         │
│    2 hours ago                          │
│                                         │
│ 📋 Appraisal completed by John          │
│    Offered: R82,000 · Market: R85,000   │
│    3 hours ago                          │
│                                         │
│ Yesterday                               │
│ ─────────                               │
│ ➡️ Status changed: PENDING → APPRAISED  │
│    by John Smith                        │
│    10:32 AM                             │
│                                         │
│ 💬 "Customer mentioned scratch on..."   │
│    by Reception                         │
│    9:15 AM                              │
│                                         │
│ ➕ Trade-in created                      │
│    by Reception                         │
│    9:00 AM                              │
│                                         │
│ [Load more...]                          │
└─────────────────────────────────────────┘
```

---

## Phase 3: Structured Inspection Checklist

**Goal:** Replace free-text damage description with a structured inspection checklist that captures specific items with ratings and measurements.

### Database Schema Changes

```prisma
model TradeInInspection {
  id          String   @id @default(uuid())
  tradeInId   String   @unique @map("trade_in_id")
  tenantId    String   @map("tenant_id")

  // Inspector
  inspectedBy String   @map("inspected_by")
  inspectedAt DateTime @default(now()) @map("inspected_at")

  // Tires (tread depth in mm)
  tireFrontLeft       Int?     @map("tire_front_left")
  tireFrontRight      Int?     @map("tire_front_right")
  tireRearLeft        Int?     @map("tire_rear_left")
  tireRearRight       Int?     @map("tire_rear_right")
  spareTireCondition  ConditionRating? @map("spare_tire_condition")

  // Brakes
  brakeFrontCondition ConditionRating? @map("brake_front_condition")
  brakeRearCondition  ConditionRating? @map("brake_rear_condition")
  brakePadFront       Int?     @map("brake_pad_front")  // mm remaining
  brakePadRear        Int?     @map("brake_pad_rear")

  // Mechanical
  batteryCondition    ConditionRating? @map("battery_condition")
  batteryAge          Int?     @map("battery_age")  // months
  engineCondition     ConditionRating? @map("engine_condition")
  transmissionCondition ConditionRating? @map("transmission_condition")
  suspensionCondition ConditionRating? @map("suspension_condition")
  exhaustCondition    ConditionRating? @map("exhaust_condition")

  // Electrical
  airconWorking       Boolean? @map("aircon_working")
  radioWorking        Boolean? @map("radio_working")
  windowsWorking      Boolean? @map("windows_working")
  lightsWorking       Boolean? @map("lights_working")
  wiperCondition      ConditionRating? @map("wiper_condition")

  // Body
  paintCondition      ConditionRating? @map("paint_condition")
  bodyDamage          Json?    @map("body_damage")  // Array of damage items
  glassCondition      ConditionRating? @map("glass_condition")
  windscreenChips     Int?     @map("windscreen_chips")

  // Interior
  seatCondition       ConditionRating? @map("seat_condition")
  dashboardCondition  ConditionRating? @map("dashboard_condition")
  carpetCondition     ConditionRating? @map("carpet_condition")
  steeringWheelCondition ConditionRating? @map("steering_wheel_condition")

  // Accessories & Extras
  hasSpareKey         Boolean  @default(false) @map("has_spare_key")
  numberOfKeys        Int      @default(1) @map("number_of_keys")
  hasServiceBook      Boolean  @default(false) @map("has_service_book")
  hasOwnersManual     Boolean  @default(false) @map("has_owners_manual")
  hasToolkit          Boolean  @default(false) @map("has_toolkit")
  hasJack             Boolean  @default(false) @map("has_jack")
  hasTriangle         Boolean  @default(false) @map("has_triangle")
  hasFirstAidKit      Boolean  @default(false) @map("has_first_aid_kit")
  additionalAccessories String? @map("additional_accessories")

  // Overall
  roadworthy          Boolean  @default(true)
  estimatedRepairCost Decimal? @map("estimated_repair_cost") @db.Decimal(12, 2)
  inspectorNotes      String?  @map("inspector_notes")

  // Timestamps
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")

  // Relations
  tradeIn     TradeIn  @relation(fields: [tradeInId], references: [id], onDelete: Cascade)

  @@index([tenantId])
  @@map("trade_in_inspections")
}

// Add to TradeIn model
model TradeIn {
  // ... existing fields ...
  inspection  TradeInInspection?
}
```

### Body Damage JSON Structure

```typescript
interface BodyDamageItem {
  location: 'front_bumper' | 'rear_bumper' | 'hood' | 'trunk' |
            'front_left_door' | 'front_right_door' | 'rear_left_door' | 'rear_right_door' |
            'front_left_fender' | 'front_right_fender' | 'rear_left_quarter' | 'rear_right_quarter' |
            'roof' | 'other';
  type: 'dent' | 'scratch' | 'rust' | 'crack' | 'missing_part' | 'paint_damage' | 'other';
  severity: 'minor' | 'moderate' | 'severe';
  description?: string;
  repairEstimate?: number;
  photoUrl?: string;  // Reference to uploaded photo
}
```

### Backend Changes

**New Service: `trade-in-inspection.service.ts`**
```typescript
class TradeInInspectionService {
  async createOrUpdate(tradeInId: string, input: InspectionInput): Promise<TradeInInspection>
  async get(tradeInId: string): Promise<TradeInInspection | null>
  async calculateConditionScore(inspection: TradeInInspection): number  // 0-100
  async generateRepairEstimate(inspection: TradeInInspection): Decimal
}
```

**New Endpoints:**
```
GET   /automotive/trade-ins/:id/inspection
POST  /automotive/trade-ins/:id/inspection
PATCH /automotive/trade-ins/:id/inspection
```

### Frontend Changes

**New Component: `TradeInInspectionForm.tsx`**
```
Location: frontend/src/components/trade-ins/TradeInInspectionForm.tsx

Features:
- Tabbed sections (Tires, Brakes, Mechanical, Electrical, Body, Interior, Accessories)
- Visual tire diagram with input fields
- Body damage marker on vehicle outline
- Real-time repair cost estimation
- Condition score calculator
```

**New Component: `TradeInBodyDamageMarker.tsx`**
```
Location: frontend/src/components/trade-ins/TradeInBodyDamageMarker.tsx

Features:
- Interactive vehicle outline (top-down view)
- Click to add damage markers
- Each marker opens damage detail popover
- Severity color coding (yellow/orange/red)
```

**TradeInDetail.tsx Updates:**
- Add "Inspection" tab/section
- Show inspection summary with condition score
- Link to full inspection form

**UI/UX Design:**

```
┌─────────────────────────────────────────────────────────────────┐
│ Inspection                                    Score: 72/100    │
├─────────────────────────────────────────────────────────────────┤
│ [Tires] [Brakes] [Mechanical] [Electrical] [Body] [Interior]   │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Tires (tread depth mm)                                         │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │         [5.2]  ──────  [4.8]                            │   │
│  │           FL            FR                               │   │
│  │                                                          │   │
│  │              ┌──────────┐                                │   │
│  │              │   CAR    │                                │   │
│  │              │  (top)   │                                │   │
│  │              └──────────┘                                │   │
│  │                                                          │   │
│  │         [6.1]  ──────  [5.9]                            │   │
│  │           RL            RR                               │   │
│  │                                                          │   │
│  │  Spare: [Good ▼]                                        │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
│  ⚠️ Front tires below 5mm - replacement recommended (~R4,000)  │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│ [Body Tab Selected]                                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Click on vehicle to mark damage                                │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │            ┌────────────┐                               │   │
│  │            │   FRONT    │                               │   │
│  │            └────────────┘                               │   │
│  │     ┌───┐              ┌───┐                            │   │
│  │     │ 🟡│              │   │                            │   │
│  │     └───┘              └───┘                            │   │
│  │     ┌───┐              ┌───┐                            │   │
│  │     │   │              │ 🔴│                            │   │
│  │     └───┘              └───┘                            │   │
│  │            ┌────────────┐                               │   │
│  │            │    REAR    │                               │   │
│  │            └────────────┘                               │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
│  Damage Items (2)                                               │
│  ├─ 🟡 Front Left Fender: Minor dent (~R800)                   │
│  └─ 🔴 Rear Right Door: Severe scratch, needs respray (~R3,500)│
│                                                                 │
│  Estimated Body Repair: R4,300                                  │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## Phase 4: Vehicle History Integration

**Goal:** Integrate with vehicle history services to verify accident history, ownership, and finance status.

### Database Schema Changes

```prisma
model TradeInHistoryCheck {
  id          String   @id @default(uuid())
  tradeInId   String   @map("trade_in_id")
  tenantId    String   @map("tenant_id")

  // Provider info
  provider    HistoryCheckProvider
  checkDate   DateTime @default(now()) @map("check_date")
  referenceNo String?  @map("reference_no")

  // Results
  status      HistoryCheckStatus @default(PENDING)
  resultData  Json?    @map("result_data")  // Full response from provider

  // Extracted key fields (for quick access)
  hasFinance          Boolean? @map("has_finance")
  financeProvider     String?  @map("finance_provider")
  financeStatus       String?  @map("finance_status")

  hasAccidentHistory  Boolean? @map("has_accident_history")
  accidentCount       Int?     @map("accident_count")

  previousOwners      Int?     @map("previous_owners")
  registrationHistory Json?    @map("registration_history")

  hasStolenRecord     Boolean? @map("has_stolen_record")
  hasCloneRecord      Boolean? @map("has_clone_record")

  mileageAnomaly      Boolean? @map("mileage_anomaly")
  recordedMileages    Json?    @map("recorded_mileages")  // [{date, km, source}]

  // Cost
  checkCost   Decimal? @map("check_cost") @db.Decimal(10, 2)

  // Timestamps
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")

  // Relations
  tradeIn     TradeIn  @relation(fields: [tradeInId], references: [id], onDelete: Cascade)

  @@index([tradeInId])
  @@index([tenantId, checkDate])
  @@map("trade_in_history_checks")
}

enum HistoryCheckProvider {
  TRANSUNION
  LIGHTSTONE
  CARFAX
  MANUAL  // Manually entered results
}

enum HistoryCheckStatus {
  PENDING
  COMPLETED
  FAILED
  EXPIRED
}

// Add to TradeIn
model TradeIn {
  // ... existing fields ...
  historyChecks  TradeInHistoryCheck[]
}
```

### Backend Changes

**New Service: `trade-in-history.service.ts`**
```typescript
class TradeInHistoryService {
  // Request a history check from provider
  async requestCheck(tradeInId: string, provider: HistoryCheckProvider): Promise<TradeInHistoryCheck>

  // Poll for results (for async providers)
  async pollResults(checkId: string): Promise<TradeInHistoryCheck>

  // Manual entry
  async recordManualCheck(tradeInId: string, data: ManualHistoryInput): Promise<TradeInHistoryCheck>

  // Get latest check
  async getLatestCheck(tradeInId: string): Promise<TradeInHistoryCheck | null>
}
```

**Provider Integrations (future):**
```typescript
interface HistoryCheckProvider {
  name: string;
  requestCheck(vin: string): Promise<{ referenceNo: string }>;
  getResults(referenceNo: string): Promise<HistoryCheckResult>;
}

// Implementations:
// - TransUnionProvider
// - LightstoneProvider
// - ManualProvider (for manual entry)
```

**New Endpoints:**
```
POST /automotive/trade-ins/:id/history-check
GET  /automotive/trade-ins/:id/history-check
POST /automotive/trade-ins/:id/history-check/manual
```

### Frontend Changes

**New Component: `TradeInHistorySection.tsx`**
```
Location: frontend/src/components/trade-ins/TradeInHistorySection.tsx

Features:
- Request history check button
- Provider selection (dropdown)
- Results display with risk indicators
- Finance status alert
- Accident history summary
- Mileage verification chart
```

**UI/UX Design:**

```
┌─────────────────────────────────────────────────────────────────┐
│ Vehicle History                                                 │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│ ┌───────────────────────────────────────────────────────────┐  │
│ │ TransUnion Check · 15 Jan 2024 · Ref: TU-789456          │  │
│ └───────────────────────────────────────────────────────────┘  │
│                                                                 │
│ Finance Status                                                  │
│ ┌─────────────────────────────────────────────────────────┐    │
│ │ ⚠️ ACTIVE FINANCE                                        │    │
│ │ Provider: ABSA Vehicle Finance                          │    │
│ │ Status: Active Agreement                                 │    │
│ │ → Auto-populated in Finance section                      │    │
│ └─────────────────────────────────────────────────────────┘    │
│                                                                 │
│ Accident History                                                │
│ ┌─────────────────────────────────────────────────────────┐    │
│ │ ✅ No accidents recorded                                 │    │
│ └─────────────────────────────────────────────────────────┘    │
│                                                                 │
│ Ownership                                                       │
│ ├─ Previous owners: 2                                          │
│ ├─ First registered: March 2019                                │
│ └─ Registration changes: GP → WC (2021)                        │
│                                                                 │
│ Mileage Verification                                            │
│ ┌─────────────────────────────────────────────────────────┐    │
│ │ ✅ Consistent mileage progression                        │    │
│ │                                                          │    │
│ │   78,000 ─────────────────────────● Current              │    │
│ │          ─────────────────● 65,000 (Service Dec 2023)    │    │
│ │          ──────────● 48,000 (Service Jun 2022)           │    │
│ │          ───● 25,000 (Service Jan 2021)                  │    │
│ │                                                          │    │
│ └─────────────────────────────────────────────────────────┘    │
│                                                                 │
│ [Request New Check ▼]                                          │
└─────────────────────────────────────────────────────────────────┘
```

---

## Phase 5: Photo Requirements & Media Management

**Goal:** Enforce required photos during appraisal and organize media by category.

### Database Schema Changes

```prisma
// Add category enforcement config
model TenantAutomotiveConfig {
  // ... existing fields ...

  // Photo requirements
  tradeInRequiredPhotos  Json?  @map("trade_in_required_photos")
  // Example: ["exterior_front", "exterior_rear", "exterior_left", "exterior_right",
  //           "interior_front", "interior_rear", "odometer", "vin_plate"]
}

// Update TradeInMediaItem
model TradeInMediaItem {
  // ... existing fields ...

  category    TradeInMediaCategory? // Already exists, enforce values
  isRequired  Boolean @default(false) @map("is_required")
}

enum TradeInMediaCategory {
  EXTERIOR_FRONT
  EXTERIOR_REAR
  EXTERIOR_LEFT
  EXTERIOR_RIGHT
  EXTERIOR_OTHER
  INTERIOR_FRONT
  INTERIOR_REAR
  INTERIOR_OTHER
  ODOMETER
  VIN_PLATE
  ENGINE
  DAMAGE
  DOCUMENTS
  OTHER
}
```

### Backend Changes

**Service Updates (`trade-in-media.service.ts`):**
```typescript
// Add validation
async validateRequiredPhotos(tradeInId: string): Promise<{
  complete: boolean;
  missing: TradeInMediaCategory[];
  uploaded: TradeInMediaCategory[];
}>

// Enforce before status transitions
// In trade-in.service.ts updateStatus():
if (newStatus === 'APPRAISED') {
  const photoCheck = await mediaService.validateRequiredPhotos(tradeInId);
  if (!photoCheck.complete) {
    throw new BadRequestError(
      `Missing required photos: ${photoCheck.missing.join(', ')}`
    );
  }
}
```

**New Endpoints:**
```
GET /automotive/trade-ins/:id/media/requirements
```

### Frontend Changes

**New Component: `TradeInPhotoChecklist.tsx`**
```
Location: frontend/src/components/trade-ins/TradeInPhotoChecklist.tsx

Features:
- Grid of required photo slots
- Each slot shows: thumbnail if uploaded, placeholder if not
- Drag & drop upload per category
- Camera icon for mobile capture
- Progress indicator (5/8 required photos)
```

**UI/UX Design:**

```
┌─────────────────────────────────────────────────────────────────┐
│ Required Photos                                        5 of 8   │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────┐  ┌─────┐  ┌─────┐  ┌─────┐                            │
│  │ ✅  │  │ ✅  │  │ ✅  │  │ ✅  │                            │
│  │     │  │     │  │     │  │     │                            │
│  └─────┘  └─────┘  └─────┘  └─────┘                            │
│   Front    Rear     Left    Right                              │
│                                                                 │
│  ┌─────┐  ┌─────┐  ┌─────┐  ┌─────┐                            │
│  │ ✅  │  │ ⬜  │  │ ⬜  │  │ ⬜  │                            │
│  │     │  │  +  │  │  +  │  │  +  │                            │
│  └─────┘  └─────┘  └─────┘  └─────┘                            │
│  Interior Interior Odometer  VIN                               │
│   Front    Rear                                                 │
│                                                                 │
│  ⚠️ Upload remaining 3 photos to complete appraisal            │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## Phase 6: Customer Portal & Communications

**Goal:** Allow customers to submit trade-in requests online and receive status notifications.

### Database Schema Changes

```prisma
// Customer submission token
model TradeInSubmission {
  id          String   @id @default(uuid())
  tenantId    String   @map("tenant_id")
  branchId    String   @map("branch_id")

  // Customer info
  customerEmail    String @map("customer_email")
  customerPhone    String @map("customer_phone")
  customerFirstName String @map("customer_first_name")
  customerLastName  String @map("customer_last_name")

  // Vehicle info (basic)
  make        String
  model       String
  year        Int
  mileage     Int?
  registrationNo String? @map("registration_no")

  // Customer notes
  notes       String?

  // Photos (URLs)
  photos      Json?  // Array of uploaded photo URLs

  // Status
  status      SubmissionStatus @default(PENDING)
  tradeInId   String? @map("trade_in_id")  // Created trade-in

  // Magic link for status
  accessToken String @unique @map("access_token")
  tokenExpiry DateTime @map("token_expiry")

  // Timestamps
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")

  // Relations
  tenant      Tenant   @relation(fields: [tenantId], references: [id])
  branch      Branch   @relation(fields: [branchId], references: [id])
  tradeIn     TradeIn? @relation(fields: [tradeInId], references: [id])

  @@index([tenantId, status])
  @@index([accessToken])
  @@map("trade_in_submissions")
}

enum SubmissionStatus {
  PENDING       // Awaiting dealership review
  ACCEPTED      // Converted to trade-in
  REJECTED      // Declined
  EXPIRED       // Token expired, no action
}

// Notification preferences on TradeIn
model TradeIn {
  // ... existing fields ...
  notifyOnStatusChange Boolean @default(true) @map("notify_on_status_change")
}
```

### Backend Changes

**New Service: `trade-in-submission.service.ts`**
```typescript
class TradeInSubmissionService {
  // Customer-facing: Submit trade-in request
  async submit(data: SubmissionInput): Promise<{ accessToken: string }>

  // Customer-facing: Check status via token
  async getStatus(accessToken: string): Promise<SubmissionStatus>

  // Staff-facing: List submissions
  async listPending(tenantId: string): Promise<TradeInSubmission[]>

  // Staff-facing: Accept submission (creates TradeIn)
  async accept(submissionId: string): Promise<TradeIn>

  // Staff-facing: Reject submission
  async reject(submissionId: string, reason: string): Promise<void>
}
```

**Notification Service Updates:**
```typescript
// Add trade-in notification types
type TradeInNotification =
  | { type: 'trade_in_submitted'; customerEmail: string }
  | { type: 'trade_in_status_changed'; tradeInId: string; newStatus: string }
  | { type: 'trade_in_offer_ready'; tradeInId: string; offeredValue: number }
  | { type: 'trade_in_approved'; tradeInId: string }
  | { type: 'trade_in_converted'; tradeInId: string; stockNumber: string }
```

**New Public Endpoints (no auth):**
```
POST /public/trade-in-submit
GET  /public/trade-in-status/:token
```

**New Staff Endpoints:**
```
GET  /automotive/trade-in-submissions
POST /automotive/trade-in-submissions/:id/accept
POST /automotive/trade-in-submissions/:id/reject
```

### Frontend Changes

**New Public Component: `TradeInSubmitForm.tsx`**
```
Location: frontend/src/components/public/TradeInSubmitForm.tsx
Route: /submit-trade-in (public, no auth)

Features:
- Multi-step form wizard
- Vehicle details entry
- Photo upload (mobile camera)
- Contact info
- Branch selection
- Confirmation with magic link
```

**New Public Component: `TradeInStatusPage.tsx`**
```
Location: frontend/src/components/public/TradeInStatusPage.tsx
Route: /trade-in-status/:token (public, no auth)

Features:
- Current status display
- Timeline of status changes
- Offer details (when ready)
- Accept/decline offer buttons
- Contact dealership CTA
```

**New Staff Component: `TradeInSubmissionList.tsx`**
```
Location: frontend/src/pages/TradeInSubmissions.tsx

Features:
- List of pending submissions
- Quick preview
- Accept/Reject actions
- Auto-create contact & trade-in on accept
```

**UI/UX Design - Customer Submission:**

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                 │
│                   Submit Your Trade-In                          │
│                                                                 │
│                   Step 2 of 4: Vehicle Details                  │
│                   ●────●────○────○                              │
│                                                                 │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Make *                                                         │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ Volkswagen                                          ▼   │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
│  Model *                                                        │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ Polo Vivo                                           ▼   │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
│  Year *                          Mileage (km)                   │
│  ┌────────────────────┐         ┌────────────────────┐         │
│  │ 2018           ▼   │         │ 82,000             │         │
│  └────────────────────┘         └────────────────────┘         │
│                                                                 │
│  Registration Number                                            │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ ABC 123 GP                                              │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
│                                         [Back]  [Continue →]   │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**UI/UX Design - Customer Status Page:**

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                 │
│   Your Trade-In Status                                          │
│                                                                 │
│   2018 Volkswagen Polo Vivo                                     │
│   ABC 123 GP · 82,000 km                                        │
│                                                                 │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│   Current Status: OFFER READY                                   │
│                                                                 │
│   ┌─────────────────────────────────────────────────────────┐  │
│   │                                                         │  │
│   │              Our Offer: R 82,000                        │  │
│   │                                                         │  │
│   │   This offer is valid until: 25 January 2024           │  │
│   │                                                         │  │
│   │   ┌─────────────┐        ┌─────────────┐               │  │
│   │   │  Decline    │        │  Accept ✓   │               │  │
│   │   └─────────────┘        └─────────────┘               │  │
│   │                                                         │  │
│   └─────────────────────────────────────────────────────────┘  │
│                                                                 │
│   Timeline                                                      │
│   ─────────                                                     │
│   ✓ Submitted                     Jan 20, 10:32 AM             │
│   ✓ Under Review                  Jan 20, 2:15 PM              │
│   ✓ Appraisal Completed          Jan 21, 9:00 AM              │
│   ● Offer Ready                   Jan 21, 11:30 AM             │
│   ○ Decision Pending                                            │
│                                                                 │
│   Questions? Contact Group1 Auto Midrand                        │
│   📞 011 123 4567 · 📧 sales@group1.co.za                      │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## Phase 7: Reporting & Analytics

**Goal:** Provide dashboards and reports for trade-in performance metrics.

### Reports to Implement

1. **Trade-In Aging Report**
   - Trade-ins by status with days in status
   - Highlight items pending > 7 days
   - Filter by branch, date range

2. **Conversion Funnel**
   - Submissions → Appraised → Approved → Converted
   - Drop-off rates at each stage
   - Average time at each stage

3. **Valuation Accuracy**
   - Offered vs Accepted values
   - Market value vs Actual sale price (when converted vehicle sells)
   - By appraiser, by branch

4. **Finance Settlement Report**
   - Trade-ins with outstanding finance
   - Clearance status by bank
   - Average settlement time

5. **Inspection Quality Metrics**
   - Average condition scores by source (dealer/customer portal)
   - Repair cost accuracy (estimated vs actual)

### Implementation Approach

- Use existing reporting infrastructure
- Create new report definitions
- Add trade-in specific aggregations
- Dashboard widgets for quick metrics

---

## Implementation Order

| Phase | Priority | Dependencies | Estimated Effort |
|-------|----------|--------------|------------------|
| 1. Finance Settlement | High | None | Medium |
| 2. Activity Timeline | High | None | Medium |
| 3. Inspection Checklist | Medium | None | Large |
| 4. History Integration | Medium | None | Large |
| 5. Photo Requirements | Medium | None | Small |
| 6. Customer Portal | Lower | Phases 1-5 | Large |
| 7. Reporting | Lower | Phases 1-3 | Medium |

**Recommended approach:** Implement Phases 1 & 2 together (both are high priority and independent), then proceed with Phase 3, etc.

---

## Files to Create/Modify Summary

### Backend

**New Files:**
- `backend/src/modules/automotive/trade-in/trade-in-activity.service.ts`
- `backend/src/modules/automotive/trade-in/trade-in-inspection.service.ts`
- `backend/src/modules/automotive/trade-in/trade-in-history.service.ts`
- `backend/src/modules/automotive/trade-in-submission/` (new module)

**Modified Files:**
- `backend/prisma/schema.prisma` (add new models and fields)
- `backend/src/modules/automotive/trade-in/trade-in.service.ts`
- `backend/src/modules/automotive/trade-in/trade-in.schema.ts`
- `backend/src/modules/automotive/trade-in/trade-in.routes.ts`
- `backend/src/modules/automotive/trade-in/trade-in.controller.ts`

### Frontend

**New Files:**
- `frontend/src/components/trade-ins/TradeInFinanceSection.tsx`
- `frontend/src/components/trade-ins/TradeInTimeline.tsx`
- `frontend/src/components/trade-ins/TradeInInspectionForm.tsx`
- `frontend/src/components/trade-ins/TradeInBodyDamageMarker.tsx`
- `frontend/src/components/trade-ins/TradeInHistorySection.tsx`
- `frontend/src/components/trade-ins/TradeInPhotoChecklist.tsx`
- `frontend/src/components/public/TradeInSubmitForm.tsx`
- `frontend/src/components/public/TradeInStatusPage.tsx`
- `frontend/src/pages/TradeInSubmissions.tsx`
- `frontend/src/hooks/api/useTradeInActivities.ts`
- `frontend/src/hooks/api/useTradeInInspection.ts`
- `frontend/src/hooks/api/useTradeInHistory.ts`
- `frontend/src/types/trade-in-inspection.ts`
- `frontend/src/types/trade-in-activity.ts`

**Modified Files:**
- `frontend/src/pages/TradeInDetail.tsx`
- `frontend/src/types/trade-in.ts`
- `frontend/src/hooks/api/useTradeIns.ts`

### Migrations

- `add_trade_in_finance_settlement`
- `add_trade_in_activities`
- `add_trade_in_inspections`
- `add_trade_in_history_checks`
- `add_trade_in_media_categories`
- `add_trade_in_submissions`

---

## Next Steps

1. Review and approve this plan
2. Create detailed task breakdown for Phase 1
3. Begin implementation with schema changes
4. Implement backend services
5. Build frontend components
6. Test and iterate

---

*Plan created: 23 January 2024*
*Last updated: 23 January 2024*
