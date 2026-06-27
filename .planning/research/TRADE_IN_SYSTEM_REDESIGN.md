# Trade-In System Redesign - Comprehensive Documentation

**Document Version:** 1.1
**Created:** 2026-02-11
**Last Updated:** 2026-02-11
**Author:** Claude Code
**Status:** Stage 1 Complete, Stage 2+ Pending

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Current Implementation Analysis](#2-current-implementation-analysis)
3. [DMS Industry Research](#3-dms-industry-research)
4. [South African Compliance Requirements](#4-south-african-compliance-requirements)
5. [Reusable Components Analysis](#5-reusable-components-analysis)
6. [Proposed Architecture](#6-proposed-architecture)
7. [Staged Implementation Plan](#7-staged-implementation-plan)
8. [Data Model Changes](#8-data-model-changes)
9. [API Specifications](#9-api-specifications)
10. [UI/UX Specifications](#10-uiux-specifications)
11. [Open Questions & Decisions](#11-open-questions--decisions)

---

## 1. Executive Summary

### 1.1 Project Goal

Redesign the Zorah CRM trade-in management system to:

1. **Default to Kanban view** instead of card grid
2. **Establish clearer relationship with deals** (vehicle sales pipeline)
3. **Add post-sale workflow** for processing traded vehicles before inventory conversion
4. **Ensure South African regulatory compliance** (NaTIS, CPA, FICA, etc.)

### 1.2 Key Findings

**Critical Insight: Two Types of Trade-Ins**

Trade-ins come from two fundamentally different sources:

| Type | Description | Entry Point |
|------|-------------|-------------|
| **Standalone ("We Buy Cars")** | Customer simply wants to sell their vehicle to the dealership | Web form, walk-in, phone inquiry |
| **Deal-Attached** | Trade-in as part of a vehicle purchase deal | Created during deal negotiation |

This distinction affects:
- How the trade-in enters the system
- Whether it's linked to a deal
- The workflow stages it goes through
- Reporting and analytics

**Gap Identified:** The current trade-in workflow is **deal-centric** (appraisal → approval → completion), but industry DMS systems model trade-ins as having **two distinct lifecycles:**

1. **Deal-attached phase** - During negotiation and sale (currently implemented)
2. **Post-sale asset phase** - After deal closes (largely missing)

**Industry Standard:** Trade-ins continue through title processing, reconditioning decisions (retail vs wholesale), and either inventory conversion or wholesale disposition.

**SA Compliance:** Multiple regulatory requirements apply including 21-day NaTIS transfer deadline, 60-day roadworthy validity, CPA warranty obligations, and FICA/AML for cash transactions.

**Client-Specific Considerations (Parked):**
- Valuation algorithms (client preference)
- Web form integration specifics
- Email/notification workflows
- These will be defined per-client during implementation

### 1.3 Recommended Approach

Implement changes in 8 progressive stages, starting with UI-only changes (low risk) and gradually adding backend complexity:

| Stage | Description | Risk | Status |
|-------|-------------|------|--------|
| 1 | Kanban view toggle (UI only) | Low | ✅ Done |
| 2 | Drag-and-drop (local state) | Low | Partial (basic DnD in Stage 1) |
| 3 | Backend kanban endpoint | Low | Pending |
| 4 | Connect frontend to backend | Medium | Pending |
| 5 | Extended workflow (post-sale) | Medium | Pending |
| 6 | SA compliance tracking | Low | Pending |
| 7 | Reconditioning cost tracking | Low | Pending |
| 8 | Multiple kanban boards | Low | Pending |

---

## 2. Current Implementation Analysis

### 2.1 Data Model (Prisma Schema)

**Location:** `backend/prisma/schema.prisma` (lines 3917-4150)

**Current TradeIn Model Fields:**

```prisma
model TradeIn {
  id                    String   @id @default(cuid())
  tenantId              String
  branchId              String?

  // Vehicle Details
  vin                   String
  make                  String
  model                 String
  variant               String?
  year                  Int
  bodyType              BodyType?
  engineSize            String?
  fuelType              FuelType?
  transmission          TransmissionType?
  drivetrain            DrivetrainType?
  mileage               Int
  mileageUnit           MileageUnit @default(KM)
  exteriorColor         String?
  interiorColor         String?
  registrationNumber    String?

  // Condition Assessment
  exteriorCondition     ConditionRating?
  interiorCondition     ConditionRating?
  mechanicalCondition   ConditionRating?
  overallCondition      ConditionRating?
  hasServiceHistory     Boolean @default(false)
  hasDamage             Boolean @default(false)
  damageDescription     String?

  // Valuation
  marketValue           Decimal?
  offeredValue          Decimal?
  acceptedValue         Decimal?
  currency              String @default("ZAR")

  // Status & Workflow
  status                TradeInStatus @default(PENDING)
  appraisedAt           DateTime?
  appraisedBy           String?

  // Notes
  customerNotes         String?
  appraisalNotes        String?
  internalNotes         String?

  // Finance/Settlement
  hasOutstandingFinance Boolean @default(false)
  lienHolderName        String?
  lienHolderPhone       String?
  lienHolderAccountNumber String?
  lienHolderEmail       String?
  settlementAmount      Decimal?
  settlementDate        DateTime?
  settlementMethod      SettlementMethod?
  settlementReference   String?
  settlementNotes       String?
  clearanceStatus       ClearanceStatus @default(NOT_REQUIRED)
  clearanceRequestedAt  DateTime?
  clearanceReceivedAt   DateTime?
  clearanceDocumentUrl  String?

  // Inventory Conversion
  convertedVehicleId    String? @unique
  convertedAt           DateTime?
  convertedBy           String?

  // Audit
  createdBy             String
  createdAt             DateTime @default(now())
  updatedAt             DateTime @updatedAt
  deletedAt             DateTime?

  // Relations
  tenant                Tenant @relation(...)
  branch                Branch? @relation(...)
  contacts              TradeInContact[]
  media                 TradeInMediaItem[]
  activities            TradeInActivity[]
  dealTradeIns          DealTradeIn[]
  convertedVehicle      Vehicle? @relation(...)

  // Indexes
  @@unique([tenantId, vin])
  @@index([tenantId])
  @@index([tenantId, branchId])
  @@index([tenantId, status])
  @@index([tenantId, make, model, year])
  @@index([convertedVehicleId])
}
```

### 2.2 Current Status Enum

```prisma
enum TradeInStatus {
  PENDING
  APPRAISED
  PENDING_APPROVAL
  APPROVED
  REJECTED
  COMPLETED
  CANCELLED
}
```

**Current Flow:**
```
PENDING → APPRAISED → PENDING_APPROVAL → APPROVED → COMPLETED
                                      ↘ REJECTED
        ↘ CANCELLED
```

### 2.3 Deal Integration

**Junction Table:**
```prisma
model DealTradeIn {
  id        String   @id @default(cuid())
  dealId    String
  tradeInId String
  isPrimary Boolean  @default(false)
  createdAt DateTime @default(now())

  deal      Deal     @relation(...)
  tradeIn   TradeIn  @relation(...)

  @@unique([dealId, tradeInId])
}
```

- Many-to-many: A deal can have multiple trade-ins, a trade-in can be linked to multiple deals
- Primary flag indicates default trade-in for deal
- Trade-in values deducted from deal value

### 2.4 Current API Endpoints

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/automotive/trade-ins` | List with pagination, filters |
| GET | `/automotive/trade-ins/:id` | Get single trade-in |
| GET | `/automotive/trade-ins/available` | List available for deal linking |
| POST | `/automotive/trade-ins` | Create new |
| PATCH | `/automotive/trade-ins/:id` | Update details |
| DELETE | `/automotive/trade-ins/:id` | Soft delete |
| PATCH | `/automotive/trade-ins/:id/status` | Change status |
| POST | `/automotive/trade-ins/:id/request-approval` | Request approval |
| POST | `/automotive/trade-ins/:id/approve` | Manager approval |
| POST | `/automotive/trade-ins/:id/reject` | Rejection |
| POST | `/automotive/trade-ins/:id/convert` | Convert to inventory |
| PATCH | `/automotive/trade-ins/:id/finance` | Update finance info |
| PATCH | `/automotive/trade-ins/:id/settlement` | Update settlement |
| POST | `/automotive/trade-ins/:id/clearance/request` | Request clearance |
| POST | `/automotive/trade-ins/:id/clearance/receive` | Receive clearance |
| POST | `/automotive/trade-ins/:id/clearance/complete` | Complete clearance |

### 2.5 Current Frontend Pages

| Page | Path | Purpose |
|------|------|---------|
| Trade-Ins List | `/trade-ins` | Browse all with filtering |
| Trade-In Detail | `/trade-ins/:id` | Full management |
| Create Trade-In | `/trade-ins/new` | New entry form |

**Current List Features:**
- View toggle: Grid (cards) or List (table) - **NO KANBAN**
- Search by make, model, VIN, registration
- Branch filter
- Status filter
- Pagination

### 2.6 Current React Query Hooks

**Location:** `frontend/src/hooks/api/useTradeIns.ts`

```typescript
// Query Hooks
useTradeIns(params)           // List with pagination
useTradeIn(id)                // Single detail
useAvailableTradeIns(filters) // Available for deals
useTradeInMedia(tradeInId)    // Media items
useTradeInActivities(id)      // Activity history

// Mutation Hooks
useCreateTradeIn()
useUpdateTradeIn()
useUpdateTradeInStatus()
useDeleteTradeIn()
useRequestApproval()
useApproveTradeIn()
useRejectTradeIn()
useConvertTradeIn()
useUpdateFinanceInfo()
useUpdateSettlementInfo()
useRequestClearance()
useReceiveClearance()
useCompleteClearance()
useAddTradeInComment()
```

---

## 3. DMS Industry Research

### 3.1 Key Pattern: Two-Phase Lifecycle

Trade-ins exist in two primary states:

1. **Deal-attached** - During negotiation and sale (part of deal structure)
2. **Post-sale asset** - After deal closes (becomes asset to recondition/sell/wholesale)

**Critical Insight:** Current implementation only covers phase 1. Phase 2 (post-sale) is largely missing.

### 3.2 Industry-Standard Workflow Stages

#### Initial Appraisal Phase
| Stage | Description | Key Actions |
|-------|-------------|-------------|
| **Pending Appraisal** | Customer expresses interest | Basic info capture (VIN, year/make/model, mileage) |
| **Appraisal Scheduled** | Appointment set for inspection | Calendar integration, reminders |
| **In Appraisal** | Vehicle being evaluated | Condition assessment, valuation lookup |
| **Appraisal Complete** | Value determined | ACV established, photos captured |

#### Deal Negotiation Phase
| Stage | Description | Key Actions |
|-------|-------------|-------------|
| **Attached to Deal** | Trade included in proposal | Trade allowance set (often > ACV) |
| **Deal Pending** | F&I approval in progress | Trade value locked |
| **Deal Approved** | F&I complete | Trade-in becomes committed |

#### Post-Sale Processing Phase (MISSING)
| Stage | Description | Key Actions |
|-------|-------------|-------------|
| **Title Processing** | Awaiting title from customer/lienholder | Track payoff, title receipt |
| **Reconditioning Queue** | Scheduled for service | Create work order |
| **In Reconditioning** | Being repaired/detailed | Track costs (parts, labor, detail) |
| **Ready for Disposition** | Recon complete | Decide: retail vs wholesale |
| **To Inventory** | Added to inventory | Convert record, price for retail |
| **To Wholesale** | Sent to auction | Auction listing, transport |
| **Closed** | Disposition complete | Final P&L calculation |

### 3.3 Trade-In to Deal Financial Relationship

**Key Fields:**
| Field | Description |
|-------|-------------|
| **ACV (Actual Cash Value)** | True market value (internal) |
| **Trade Allowance** | Customer-facing value (negotiation tool, often higher) |
| **Payoff Amount** | Amount owed to customer's lender |
| **Trade Equity** | ACV - Payoff (positive or negative) |
| **Impact on Deal** | Equity reduces/increases amount financed |

**Positive Equity Example:**
- ACV: R150,000, Payoff: R100,000 → Equity: R50,000 (reduces loan)

**Negative Equity Example:**
- ACV: R80,000, Payoff: R120,000 → Negative equity: -R40,000 (rolled into new loan)

### 3.4 Reconditioning Decision Matrix

| Factor | Retail Path | Wholesale Path |
|--------|-------------|----------------|
| **Age/Mileage** | < 7 years, < 80k km | > 10 years, > 100k km |
| **Condition** | Good to excellent | Fair to poor |
| **Market Demand** | High demand model | Slow-moving segment |
| **Recon Cost** | < 10% of ACV | > 15% of ACV |
| **Profit Potential** | R30,000+ gross expected | < R15,000 gross |

### 3.5 Trade-In to Inventory Conversion

**Data Transfer:**
| Trade-In Field | → | Inventory Field |
|----------------|---|-----------------|
| VIN | → | Stock VIN |
| Year/Make/Model | → | Vehicle description |
| Mileage | → | Odometer reading |
| Colors, trim | → | Vehicle details |
| Appraisal photos | → | Initial photos |
| ACV | → | Acquisition cost |
| ACV + Recon | → | Total cost basis |

**New Fields at Conversion:**
- Stock Number (generated)
- Retail Price
- Book Value (market reference)
- Days in Inventory
- Internet Price
- Vehicle History Report

### 3.6 Kanban Board Configurations (Industry Standard)

#### Reconditioning Pipeline Board
```
┌─────────────┬──────────────┬──────────────┬─────────────┬──────────────┐
│  Needs      │  Scheduled   │  In Service  │  In Detail  │   Ready      │
│  Inspection │  for Recon   │              │             │  for Sale    │
├─────────────┼──────────────┼──────────────┼─────────────┼──────────────┤
│ 2022 Polo   │ 2021 Corolla │ 2020 Hilux   │ 2019 Accord │ 2021 Fortuner│
│ 32k km      │ 28k km       │ 45k km       │ 55k km      │ 18k km       │
│ Day 1       │ Day 3        │ Day 5        │ Day 7       │ Day 8        │
└─────────────┴──────────────┴──────────────┴─────────────┴──────────────┘
```

#### Title Processing Board
```
┌──────────────┬──────────────┬──────────────┬──────────────┐
│  Pending     │  Payoff      │  Title       │   Title      │
│  Title       │  Sent        │  Received    │   Complete   │
├──────────────┼──────────────┼──────────────┼──────────────┤
│ 2022 Polo    │ 2021 Corolla │ 2020 Hilux   │ 2019 Accord  │
│ Wait cust    │ Sent 2/5     │ Recd 2/8     │ Ready        │
│ 14 days      │ 7 days left  │ Processing   │              │
└──────────────┴──────────────┴──────────────┴──────────────┘
```

#### Wholesale Disposition Board
```
┌──────────────┬──────────────┬──────────────┬──────────────┐
│  To          │  Listed      │  At          │   Sold       │
│  Wholesale   │  at Auction  │  Auction     │              │
├──────────────┼──────────────┼──────────────┼──────────────┤
│ 2015 Fiesta  │ 2014 Yaris   │ 2012 Polo    │ 2013 Corolla │
│ Approved     │ WeBuyCars    │ Sale 2/12    │ R85,000      │
│              │ Sale 2/15    │              │ P&L: -R5k    │
└──────────────┴──────────────┴──────────────┴──────────────┘
```

### 3.7 Industry Metrics & KPIs

| Metric | Target | Why It Matters |
|--------|--------|----------------|
| Avg days to retail-ready | < 7 days | Speed to market |
| Trade-in turn rate | < 45 days | Inventory velocity |
| Recon cost % of retail | < 10% | Profitability |
| Title receipt rate | > 95% in 30 days | Compliance |
| Wholesale % | 30-40% | Right-sizing inventory |
| Avg gross profit (retail) | R30k-50k | Profitability |
| Avg loss (wholesale) | < R7,500 | Appraisal accuracy |

### 3.8 DMS Platform Features (Reference)

#### Common Features Across Leading DMS:
- **Valuation Integration** - Real-time KBB/Black Book/NADA lookup
- **Appraisal Documentation** - Photo capture, condition checklists, VIN decoder
- **Deal Integration** - Trade equity calculation, deal desking
- **Reconditioning Management** - Work orders, cost tracking, vendor management
- **Inventory Conversion** - One-click conversion, pricing tools
- **Wholesale Management** - Auction integration, transport scheduling

#### Platform-Specific (For Reference):
- **CDK Drive** - vAuto integration, digital customer self-appraisal, recon workflow boards
- **Reynolds & Reynolds** - Velocity valuation, tablet-based appraisal, trade-in scorecards
- **Dealertrack DMS** - Native KBB integration, mobile appraisal apps, disposition analytics

---

## 4. South African Compliance Requirements

### 4.1 Regulatory Framework Overview

South African trade-in transactions are governed by:

| Regulation | Authority | Key Requirement |
|------------|-----------|-----------------|
| National Road Traffic Act 93 of 1996 | RTMC/NaTIS | 21-day transfer deadline |
| Consumer Protection Act 68 of 2008 | NCC | 6-month warranty, disclosure obligations |
| Second-Hand Goods Act 6 of 2009 | SAPS | Dealer registration, record keeping |
| Financial Intelligence Centre Act 38 of 2001 | FIC | KYC for cash transactions > R25,000 |
| VAT Act 89 of 1991 | SARS | VAT treatment on trade-ins |

### 4.2 NaTIS Transfer Requirements

**Required Documentation:**
| Document | Purpose | Source |
|----------|---------|--------|
| Registration certificate (original) | Proof of ownership | Current owner |
| Roadworthy certificate (valid) | Safety standards | Testing station |
| Clearance certificate | No outstanding fines | Municipal traffic dept |
| Application for registration (RLV) | Transfer form | Licensing dept |
| Proof of ID (buyer & seller) | Identity verification | Parties |
| Proof of residence | Address verification | Buyer |

**Transfer Timeline:**
1. Day 1: Accept trade-in, obtain documentation
2. Days 2-5: Obtain roadworthy (if needed)
3. Days 3-7: Obtain fines clearance
4. Days 7-21: Submit transfer application
5. Days 21-45: NaTIS processes, issues new registration

**⚠️ Critical:** Transfer must be completed within **21 days** of change of ownership (Regulation 17)

**Common Blockers:**
- Outstanding municipal traffic fines
- Invalid/expired roadworthy certificate
- Outstanding vehicle finance
- Stolen vehicle report on system
- Missing/damaged registration certificate

### 4.3 Roadworthy Certificates

**Requirements:**
- **Mandatory** for all ownership transfers (Regulation 127)
- Must be obtained **before** transfer registration
- Valid **60 days** from issue date

**Inspection Covers:**
- Braking system
- Steering system
- Wheels and tyres
- Lights and reflectors
- Windscreen wipers
- Rear-view mirrors
- Speedometer
- Exhaust emissions
- Bodywork structural integrity

**Practice for Trade-Ins:**
1. Trade-in acceptance: Dealer inspects but doesn't require roadworthy
2. Before resale: Dealer obtains roadworthy
3. Cost: Dealer absorbs as part of valuation

### 4.4 Consumer Protection Act (CPA)

**Key Provisions:**
| Section | Requirement | Impact |
|---------|-------------|--------|
| Section 22 | Right to fair value | Trade-in valuation must be fair |
| Section 23 | Product labeling | Disclose known defects on resale |
| Section 48 | Plain language | Trade-in agreement in clear terms |
| Section 55 | Implied warranty | 6-month warranty when resold |
| Section 61 | Disclosure | Disclose defects when reselling |

**When Reselling Trade-Ins:**
- **Voetstoots limited** - "Sold as is" doesn't override CPA warranties for consumers
- **Latent defects** - Dealer liable even if unknown at sale
- **6-month warranty** - Implied unless explicitly excluded with disclosure
- **Exception:** Dealer-to-dealer sales can be voetstoots

### 4.5 Second-Hand Goods Act

**Dealer Registration:**
- Must register with **SAPS** within 7 days of commencing business
- Certificate displayed at premises

**Record-Keeping:**
| Record | Retention | Details Required |
|--------|-----------|------------------|
| Acquisition records | 3 years | Seller details, ID, VIN, price, date |
| Sales records | 3 years | Buyer details, vehicle details, price, date |
| Stock register | Current | All vehicles on hand with acquisition date |

### 4.6 FICA/AML Requirements

**When FICA Applies:**
| Transaction Type | Requirement |
|------------------|-------------|
| Cash > R24,999.99 | Full FICA verification |
| Non-cash (bank transfer) | Risk-based approach |
| Suspicious (any amount) | Report to FIC |

**KYC Documentation (Individuals):**
- Full name, ID number, date of birth
- Residential address (verified proof)
- SA ID or passport copy
- Source of funds (large cash)

**KYC Documentation (Businesses):**
- Company registration documents
- Proof of business address
- Beneficial owners (>25%)
- Tax clearance certificate

### 4.7 Outstanding Finance Verification

**TransUnion Vehicle Check:**
- Outstanding finance (bank encumbrance)
- Stolen vehicle status (SAPS database)
- Write-off status (insurance)
- Accident history

**If Financed:**
1. Finance company provides clearance certificate
2. Dealer settles outstanding on behalf of seller
3. Trade-in value adjusted for settlement
4. Transfer blocked without clearance

**Legal Risk:**
- Finance company can repossess from dealer/buyer
- Dealer liable for loss if sold onward
- Potential fraud if done knowingly

### 4.8 VAT Treatment

**Trade-In VAT Calculation Example:**

Dealer sells vehicle for R500,000, accepts trade-in at R200,000:

| Line Item | Amount |
|-----------|--------|
| Sale price | R500,000 |
| Trade-in value | R200,000 |
| Cash to customer | R300,000 |
| Output VAT (on R500k) | R65,217 |
| Input VAT (on R200k) | R26,087 (if from VAT vendor) |
| **Net VAT payable** | R39,130 |

**Important:** Most consumer trade-ins do **NOT** generate input VAT credits (individual sellers are not VAT vendors)

### 4.9 Compliance Checklist

#### At Trade-In Acceptance
- [ ] Verify seller identity (ID copy)
- [ ] Obtain proof of residence (FICA if cash > R25k)
- [ ] Check NaTIS registration (original)
- [ ] Verify seller is registered owner
- [ ] TransUnion vehicle check (finance, stolen, write-off)
- [ ] Finance clearance certificate (if financed)
- [ ] Inspect vehicle (photos, damage report)
- [ ] Written trade-in valuation offer
- [ ] Signed trade-in agreement
- [ ] Second-Hand Goods register entry

#### Before Resale
- [ ] Valid roadworthy certificate (60-day validity)
- [ ] Fines clearance certificate
- [ ] Vehicle prepared (repairs, cleaning)
- [ ] Defects disclosed (CPA compliance)
- [ ] Tax invoice with VAT breakdown
- [ ] Buyer FICA documentation (if required)
- [ ] CPA-compliant sale agreement
- [ ] Transfer application submitted

#### Within 21 Days of Sale
- [ ] Transfer docs to licensing department
- [ ] Transfer fees paid
- [ ] NaTIS transfer completed
- [ ] New registration to buyer
- [ ] Second-Hand Goods register updated (sale)

---

## 5. Reusable Components Analysis

### 5.1 Deals Kanban Implementation

**Location:** `frontend/src/pages/Deals.tsx`

The deals page implements a full Kanban board with:
- @dnd-kit for drag-and-drop
- Optimistic updates
- View toggle (Grid/List/Kanban)
- Search and filtering
- Branch filter

### 5.2 Drag-and-Drop Library

**Library:** @dnd-kit v6.3.1

**Dependencies (already installed):**
```json
"@dnd-kit/core": "^6.3.1",
"@dnd-kit/sortable": "^10.0.0",
"@dnd-kit/utilities": "^3.2.2"
```

### 5.3 Reusable Patterns

#### DroppableStage Component (Deals.tsx:649-657)
```typescript
function DroppableStage({ stageId, children }: { stageId: string; children: React.ReactNode }) {
  const { setNodeRef } = useDroppable({ id: stageId })
  return (
    <div ref={setNodeRef} className="flex-1 space-y-2 p-2 overflow-y-auto rounded-lg bg-muted/30">
      {children}
    </div>
  )
}
```

#### DnD Context Setup (Deals.tsx)
```typescript
const sensors = useSensors(
  useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
  useSensor(KeyboardSensor)
)

<DndContext
  sensors={sensors}
  collisionDetection={closestCenter}
  onDragStart={handleDragStart}
  onDragOver={handleDragOver}
  onDragEnd={handleDragEnd}
>
  {/* Columns and cards */}
  <DragOverlay>{/* Dragging preview */}</DragOverlay>
</DndContext>
```

#### SortableContext for Columns
```typescript
<SortableContext
  id={stage.id}
  items={stage.deals.map((d) => d.id)}
  strategy={verticalListSortingStrategy}
>
  {stage.deals.map((deal) => (
    <SortableCard key={deal.id} item={deal} />
  ))}
</SortableContext>
```

### 5.4 AutomotiveDealCard Structure

**Location:** `frontend/src/components/deals/AutomotiveDealCard.tsx`

**Features to adapt:**
- Lead temperature indicator (hot/warm/cold)
- Vehicle info display (year, make, model, stock number)
- Net value calculation
- Milestone progress chips
- Trade-in count with tooltip
- Last activity timestamp
- Owner dropdown menu

**Export pattern:**
```typescript
export { AutomotiveDealCardContent }    // Raw content
export { SortableAutomotiveDealCard }   // With sortable wrapper
```

### 5.5 Optimistic Update Pattern

**Location:** `frontend/src/hooks/api/useDeals.ts`

```typescript
// Query Keys
export const dealKeys = {
  all: ['deals'] as const,
  kanban: (params) => [...dealKeys.all, 'kanban', params] as const,
}

// Optimistic Move
useMutation({
  mutationFn: async ({ dealId, stageId, order }) => {
    await api.patch(`/deals/${dealId}/stage`, { stageId, order })
  },
  onMutate: async ({ dealId, stageId, order }) => {
    await queryClient.cancelQueries({ queryKey: dealKeys.kanban(...) })
    const previousData = queryClient.getQueryData(dealKeys.kanban(...))

    // Update cache optimistically
    queryClient.setQueryData(dealKeys.kanban(...), (old) => {
      // Move card between columns
      return updatedData
    })

    return { previousData }
  },
  onError: (err, variables, context) => {
    // Rollback on error
    queryClient.setQueryData(dealKeys.kanban(...), context.previousData)
  },
  onSettled: () => {
    queryClient.invalidateQueries({ queryKey: dealKeys.kanban(...) })
  }
})
```

### 5.6 Other Reusable Components

| Component | Location | Purpose |
|-----------|----------|---------|
| `ViewToggle` | `components/ui/view-toggle` | Grid/List/Kanban switch |
| `SearchInput` | `components/ui/search-input` | Debounced search |
| `useBranchFilter` | `hooks/useBranchFilter` | Branch filtering |
| `useSearch` | `hooks/useSearch` | Debounced search state |
| `formatCurrency` | `lib/utils` | Currency formatting |
| `Badge` | `components/ui/badge` | Status badges |

### 5.7 Key Files Summary

| File | Purpose | Reuse For |
|------|---------|-----------|
| `pages/Deals.tsx` | Main kanban with DnD | Board structure, DnD handlers |
| `components/deals/AutomotiveDealCard.tsx` | Rich automotive card | Card template |
| `hooks/api/useDeals.ts` | Kanban queries + optimistic updates | Hook patterns |
| `types/api.ts` | KanbanColumn, KanbanResponse types | Type definitions |

---

## 6. Proposed Architecture

### 6.1 Extended Status Enum

```typescript
enum TradeInStatus {
  // === APPRAISAL PHASE (existing) ===
  PENDING = 'PENDING',
  APPRAISED = 'APPRAISED',
  PENDING_APPROVAL = 'PENDING_APPROVAL',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',       // Terminal
  CANCELLED = 'CANCELLED',     // Terminal

  // === POST-SALE: TITLE PROCESSING (new) ===
  TITLE_PENDING = 'TITLE_PENDING',
  TITLE_RECEIVED = 'TITLE_RECEIVED',

  // === POST-SALE: RECONDITIONING (new) ===
  NEEDS_INSPECTION = 'NEEDS_INSPECTION',
  IN_RECON = 'IN_RECON',
  RECON_COMPLETE = 'RECON_COMPLETE',

  // === POST-SALE: DISPOSITION (new) ===
  READY_FOR_INVENTORY = 'READY_FOR_INVENTORY',
  IN_INVENTORY = 'IN_INVENTORY',     // Converted to Vehicle
  TO_WHOLESALE = 'TO_WHOLESALE',
  WHOLESALE_SOLD = 'WHOLESALE_SOLD',

  // === FINAL ===
  COMPLETED = 'COMPLETED',     // Existing (repurposed as final)
}
```

### 6.2 Trade-In Type Enum

Trade-ins originate from two fundamentally different sources:

```typescript
enum TradeInType {
  STANDALONE = 'STANDALONE',     // "We Buy Cars" - customer just selling
  DEAL_ATTACHED = 'DEAL_ATTACHED', // Part of a vehicle purchase deal
}
```

| Type | Entry Point | Deal Link | Typical Flow |
|------|-------------|-----------|--------------|
| **Standalone** | Web form, walk-in, phone | Optional (may convert to deal later) | Appraisal → Purchase → Recon → Inventory |
| **Deal-Attached** | Created during deal | Required | Deal negotiation → Deal close → Recon → Inventory |

### 6.3 Disposition Path Enum

```typescript
enum DispositionPath {
  UNDECIDED = 'UNDECIDED',   // Default after deal closes
  RETAIL = 'RETAIL',         // Going to inventory
  WHOLESALE = 'WHOLESALE',   // Going to auction/wholesaler
}
```

### 6.4 Pipeline/Board Configurations

```typescript
const tradeInBoards = {
  appraisal: {
    id: 'appraisal',
    name: 'Appraisal Pipeline',
    description: 'Initial appraisal through approval',
    statuses: ['PENDING', 'APPRAISED', 'PENDING_APPROVAL', 'APPROVED'],
    terminalStatuses: ['REJECTED', 'CANCELLED'],
  },
  title: {
    id: 'title',
    name: 'Title Processing',
    description: 'Track title receipt and transfer',
    statuses: ['TITLE_PENDING', 'TITLE_RECEIVED'],
    filter: { linkedToDeal: true },  // Only show deal-attached trade-ins
  },
  reconditioning: {
    id: 'reconditioning',
    name: 'Reconditioning Pipeline',
    description: 'Inspection through ready for sale',
    statuses: ['NEEDS_INSPECTION', 'IN_RECON', 'RECON_COMPLETE', 'READY_FOR_INVENTORY'],
    filter: { dispositionPath: 'RETAIL' },
  },
  wholesale: {
    id: 'wholesale',
    name: 'Wholesale Pipeline',
    description: 'Wholesale disposition tracking',
    statuses: ['TO_WHOLESALE', 'WHOLESALE_SOLD'],
    filter: { dispositionPath: 'WHOLESALE' },
  },
}
```

### 6.5 Workflow Triggers

| Event | Automatic Action |
|-------|------------------|
| Deal closes (WON) | Move trade-in to TITLE_PENDING |
| Title received | Prompt for disposition decision |
| Disposition = RETAIL | Move to NEEDS_INSPECTION |
| Disposition = WHOLESALE | Move to TO_WHOLESALE |
| Recon complete | Enable "Convert to Inventory" |
| Convert to inventory | Move to IN_INVENTORY, create Vehicle |
| Wholesale sold | Move to WHOLESALE_SOLD |

### 6.6 Card Display by Pipeline

#### Appraisal Pipeline Card
- Vehicle image thumbnail
- Year/Make/Model/Variant
- VIN (last 6)
- Mileage
- Condition rating (color-coded)
- Offered value
- Days in stage
- Contact name

#### Title Processing Card
- Vehicle summary
- Title status indicator
- Days remaining (21-day countdown)
- Payoff status (if financed)
- Warning if overdue

#### Reconditioning Card
- Vehicle summary
- Total recon cost
- Current work order status
- Days in recon
- Profit projection

#### Wholesale Card
- Vehicle summary
- ACV
- Auction house (if listed)
- Sale date
- Expected vs actual price

---

## 7. Staged Implementation Plan

### Stage 1: UI-Only Kanban View (Low Risk)

**Scope:** Add Kanban view toggle, create static layout using existing data

**Changes:**
1. Add "Kanban" to ViewToggle options
2. Create `TradeInKanbanCard` component
3. Render trade-ins grouped by status (no drag-and-drop)
4. Default to Kanban view
5. Persist preference to localStorage

**Files:**
```
frontend/src/components/trade-ins/TradeInKanbanCard.tsx (NEW)
frontend/src/pages/trade-ins/TradeIns.tsx (MODIFY)
```

**Estimated Effort:** 4-6 hours

---

### Stage 2: Basic Drag-and-Drop (Low Risk)

**Scope:** Add DnD with local state (no API persistence)

**Changes:**
1. Add DndContext from @dnd-kit
2. Create `SortableTradeInCard` wrapper
3. Implement drag handlers (local state only)
4. Add DragOverlay for preview

**Files:**
```
frontend/src/components/trade-ins/TradeInKanbanCard.tsx (MODIFY)
frontend/src/pages/trade-ins/TradeIns.tsx (MODIFY)
```

**Estimated Effort:** 4-6 hours

---

### Stage 3: Backend Kanban Endpoint (Low Risk)

**Scope:** Create dedicated kanban endpoint

**Changes:**
1. Add `GET /automotive/trade-ins/kanban` endpoint
2. Add `PATCH /automotive/trade-ins/:id/move` endpoint
3. Return grouped data with counts and totals

**Files:**
```
backend/src/modules/automotive/trade-in/trade-in.routes.ts (MODIFY)
backend/src/modules/automotive/trade-in/trade-in.controller.ts (MODIFY)
backend/src/modules/automotive/trade-in/trade-in.service.ts (MODIFY)
backend/src/modules/automotive/trade-in/trade-in.schema.ts (MODIFY)
```

**Estimated Effort:** 4-6 hours

---

### Stage 4: Connect Frontend to Backend (Medium Risk)

**Scope:** Wire up DnD to API with optimistic updates

**Changes:**
1. Create `useTradeInKanban` hook
2. Create `useMoveTradeInStatus` mutation
3. Implement optimistic updates (adapt from deals)
4. Add toast notifications
5. Add error handling with rollback

**Files:**
```
frontend/src/hooks/api/useTradeIns.ts (MODIFY)
frontend/src/types/api.ts (MODIFY)
frontend/src/pages/trade-ins/TradeIns.tsx (MODIFY)
```

**Estimated Effort:** 6-8 hours

---

### Stage 5: Extended Workflow (Medium Risk)

**Scope:** Add new statuses and disposition tracking

**Changes:**
1. Extend TradeInStatus enum in Prisma
2. Add dispositionPath field
3. Add dispositionDecidedAt, dispositionDecidedBy
4. Create database migration
5. Update frontend types
6. Add disposition selector UI
7. Implement workflow triggers

**Files:**
```
backend/prisma/schema.prisma (MODIFY)
backend/prisma/migrations/... (NEW)
backend/src/modules/automotive/trade-in/*.ts (MODIFY)
frontend/src/types/*.ts (MODIFY)
frontend/src/pages/trade-ins/*.tsx (MODIFY)
```

**Estimated Effort:** 8-12 hours

---

### Stage 6: SA Compliance Tracking (Low Risk)

**Scope:** Add South African regulatory fields and UI

**Changes:**
1. Add compliance fields (titleStatus, roadworthy, etc.)
2. Add NaTIS 21-day countdown logic
3. Add compliance panel to card
4. Add compliance tab to detail page
5. Add document upload for certificates

**Files:**
```
backend/prisma/schema.prisma (MODIFY)
backend/prisma/migrations/... (NEW)
frontend/src/components/trade-ins/CompliancePanel.tsx (NEW)
frontend/src/pages/trade-ins/TradeInDetail.tsx (MODIFY)
```

**Estimated Effort:** 6-8 hours

---

### Stage 7: Reconditioning Cost Tracking (Low Risk)

**Scope:** Track recon costs and calculate profitability

**Changes:**
1. Create ReconCost model
2. Add recon cost CRUD endpoints
3. Add recon tab to trade-in detail
4. Add total recon cost to card
5. Add profit projection

**Files:**
```
backend/prisma/schema.prisma (MODIFY)
backend/prisma/migrations/... (NEW)
backend/src/modules/automotive/trade-in/recon-cost.*.ts (NEW)
frontend/src/components/trade-ins/ReconCostTab.tsx (NEW)
frontend/src/hooks/api/useReconCosts.ts (NEW)
```

**Estimated Effort:** 6-8 hours

---

### Stage 8: Multiple Kanban Boards (Low Risk)

**Scope:** Create specialized views for different workflows

**Changes:**
1. Add board selector dropdown
2. Implement board configurations
3. Filter trade-ins by board criteria
4. Persist last-used board
5. Add board-specific card displays

**Files:**
```
frontend/src/components/trade-ins/BoardSelector.tsx (NEW)
frontend/src/pages/trade-ins/TradeIns.tsx (MODIFY)
frontend/src/constants/tradeInBoards.ts (NEW)
```

**Estimated Effort:** 4-6 hours

---

## 8. Data Model Changes

### 8.1 Extended TradeIn Model

```prisma
model TradeIn {
  // ... existing fields ...

  // === NEW: Trade-In Type (Source) ===
  tradeInType           TradeInType @default(DEAL_ATTACHED)
  leadSource            LeadSource?       // WEB_FORM, WALK_IN, PHONE, REFERRAL
  leadReceivedAt        DateTime?         // When web form/inquiry received

  // === NEW: Disposition Tracking ===
  dispositionPath       DispositionPath @default(UNDECIDED)
  dispositionDecidedAt  DateTime?
  dispositionDecidedBy  String?

  // === NEW: Title Processing (SA Compliance) ===
  titleStatus           TitleStatus @default(PENDING)
  titleReceivedAt       DateTime?
  natisDaysRemaining    Int?        // Calculated: 21 - days since sale

  // === NEW: Roadworthy (SA Compliance) ===
  roadworthyNumber      String?
  roadworthyIssuedAt    DateTime?
  roadworthyExpiresAt   DateTime?   // +60 days from issue

  // === NEW: Fines Clearance ===
  finesClearanceObtained Boolean @default(false)
  finesClearanceDate     DateTime?

  // === NEW: Reconditioning ===
  reconStatus           ReconStatus?
  reconStartedAt        DateTime?
  reconCompletedAt      DateTime?
  totalReconCost        Decimal @default(0)

  // === NEW: Wholesale ===
  wholesaleMethod       WholesaleMethod?
  auctionHouse          String?
  wholesaleListedAt     DateTime?
  wholesalePrice        Decimal?
  wholesaleSoldAt       DateTime?
  wholesaleBuyer        String?

  // === NEW: Final P&L ===
  finalProfit           Decimal?    // (sold price - ACV - recon - holding)

  // === NEW: Relations ===
  reconCosts            ReconCost[]
}

// === NEW ENUMS ===
enum TradeInType {
  STANDALONE      // "We Buy Cars" - customer just selling their vehicle
  DEAL_ATTACHED   // Part of a vehicle purchase deal
}

enum LeadSource {
  WEB_FORM        // Online "sell your car" form
  WALK_IN         // Customer walked into dealership
  PHONE           // Phone inquiry
  REFERRAL        // Referred by existing customer
  DEAL            // Created as part of deal negotiation
  OTHER
}

enum DispositionPath {
  UNDECIDED
  RETAIL
  WHOLESALE
}

enum TitleStatus {
  PENDING
  PAYOFF_SENT
  RECEIVED
  COMPLETE
}

enum ReconStatus {
  NEEDS_INSPECTION
  SCHEDULED
  IN_PROGRESS
  COMPLETE
}

enum WholesaleMethod {
  AUCTION
  DIRECT
  WHOLESALER
}

// === NEW MODEL ===
model ReconCost {
  id          String        @id @default(cuid())
  tradeInId   String
  category    ReconCategory
  description String
  amount      Decimal
  vendorName  String?
  invoiceRef  String?
  createdAt   DateTime      @default(now())
  createdBy   String

  tradeIn     TradeIn       @relation(...)

  @@index([tradeInId])
}

enum ReconCategory {
  MECHANICAL
  BODY
  PAINT
  DETAILING
  TIRES
  PARTS
  SUBLET
  OTHER
}
```

### 8.2 Extended TradeInStatus Enum

```prisma
enum TradeInStatus {
  // Appraisal Phase
  PENDING
  APPRAISED
  PENDING_APPROVAL
  APPROVED
  REJECTED
  CANCELLED

  // Post-Sale: Title
  TITLE_PENDING
  TITLE_RECEIVED

  // Post-Sale: Recon
  NEEDS_INSPECTION
  IN_RECON
  RECON_COMPLETE

  // Post-Sale: Disposition
  READY_FOR_INVENTORY
  IN_INVENTORY
  TO_WHOLESALE
  WHOLESALE_SOLD

  // Final
  COMPLETED
}
```

---

## 9. API Specifications

### 9.1 New Endpoints

#### GET /automotive/trade-ins/kanban

**Request:**
```typescript
interface TradeInKanbanParams {
  boardId?: string      // 'appraisal' | 'title' | 'reconditioning' | 'wholesale'
  branchId?: string
  search?: string
}
```

**Response:**
```typescript
interface TradeInKanbanResponse {
  board: {
    id: string
    name: string
  }
  columns: TradeInKanbanColumn[]
  summary: {
    totalCount: number
    totalValue: number
  }
}

interface TradeInKanbanColumn {
  id: string                    // Status value
  name: string                  // Display name
  order: number
  color: string
  tradeIns: TradeInKanbanItem[]
  count: number
  totalValue: number
}

interface TradeInKanbanItem {
  id: string
  vin: string
  make: string
  model: string
  variant: string | null
  year: number
  mileage: number
  mileageUnit: string
  status: TradeInStatus
  offeredValue: number | null
  acceptedValue: number | null
  overallCondition: string | null
  primaryImageUrl: string | null
  daysInStage: number
  contact: {
    id: string
    name: string
  } | null
  // Compliance indicators
  titleStatus: string | null
  natisDaysRemaining: number | null
  roadworthyExpired: boolean
  // Recon indicators
  totalReconCost: number
  // Deal link
  dealId: string | null
  dealName: string | null
}
```

#### PATCH /automotive/trade-ins/:id/move

**Request:**
```typescript
interface MoveTradeInRequest {
  status: TradeInStatus
  order?: number          // Position in column
}
```

**Response:**
```typescript
interface MoveTradeInResponse {
  id: string
  status: TradeInStatus
  previousStatus: TradeInStatus
  updatedAt: string
}
```

### 9.2 Modified Endpoints

#### PATCH /automotive/trade-ins/:id

Add new fields to update schema:
- `dispositionPath`
- `titleStatus`
- `roadworthyNumber`, `roadworthyIssuedAt`
- `finesClearanceObtained`

---

## 10. UI/UX Specifications

### 10.1 Trade-Ins Page Layout

```
┌─────────────────────────────────────────────────────────────────────┐
│ Trade-Ins                                           [+ New Trade-In]│
├─────────────────────────────────────────────────────────────────────┤
│ [Board: Appraisal ▼] [Branch: All ▼] [🔍 Search...]    [Grid|Kanban]│
├─────────────────────────────────────────────────────────────────────┤
│ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐   │
│ │ Pending  │ │ Appraised│ │ Pending  │ │ Approved │ │ Rejected │   │
│ │ (12)     │ │ (8)      │ │ Approval │ │ (5)      │ │ (2)      │   │
│ │ R1.2M    │ │ R980K    │ │ (4)      │ │ R620K    │ │ R180K    │   │
│ ├──────────┤ ├──────────┤ │ R450K    │ ├──────────┤ ├──────────┤   │
│ │ ┌──────┐ │ │ ┌──────┐ │ ├──────────┤ │ ┌──────┐ │ │ ┌──────┐ │   │
│ │ │Card 1│ │ │ │Card 1│ │ │ ┌──────┐ │ │ │Card 1│ │ │ │Card 1│ │   │
│ │ └──────┘ │ │ └──────┘ │ │ │Card 1│ │ │ └──────┘ │ │ └──────┘ │   │
│ │ ┌──────┐ │ │ ┌──────┐ │ │ └──────┘ │ │ ┌──────┐ │ │          │   │
│ │ │Card 2│ │ │ │Card 2│ │ │          │ │ │Card 2│ │ │          │   │
│ │ └──────┘ │ │ └──────┘ │ │          │ │ └──────┘ │ │          │   │
│ │   ...    │ │   ...    │ │          │ │   ...    │ │          │   │
│ └──────────┘ └──────────┘ └──────────┘ └──────────┘ └──────────┘   │
└─────────────────────────────────────────────────────────────────────┘
```

### 10.2 TradeInKanbanCard Design

```
┌─────────────────────────────────────┐
│ ┌─────┐  2022 Toyota Hilux 2.8     │
│ │ IMG │  GD6 Double Cab            │
│ └─────┘  VIN: ...ABC123            │
├─────────────────────────────────────┤
│ 45,000 km    ⬤ Good                │
├─────────────────────────────────────┤
│ R 285,000           5 days         │
│ └─ Offered          └─ In stage    │
├─────────────────────────────────────┤
│ 👤 John Smith                  ⋮   │
└─────────────────────────────────────┘
```

**Visual Indicators:**
- Condition badge (color-coded: green/yellow/orange/red)
- Days in stage (red if > 7 days)
- Title warning (if NaTIS countdown < 7 days)
- Finance indicator (if has outstanding finance)

### 10.3 Board Selector

```
┌──────────────────────────┐
│ Board: Appraisal ▼       │
├──────────────────────────┤
│ ● Appraisal Pipeline     │ ← Default
│ ○ Title Processing       │
│ ○ Reconditioning         │
│ ○ Wholesale              │
└──────────────────────────┘
```

### 10.4 Compliance Panel (Card Hover/Detail)

```
┌─────────────────────────────────────┐
│ Compliance Status                   │
├─────────────────────────────────────┤
│ Title:      ● Pending               │
│ NaTIS:      ⚠️ 8 days remaining     │
│ Roadworthy: ● Valid (expires 15 Mar)│
│ Fines:      ● Cleared               │
│ Finance:    ● Settled               │
└─────────────────────────────────────┘
```

---

## 11. Open Questions & Decisions

### 11.1 Questions for Product Owner

1. **Default Board:** Which board should be default? Appraisal Pipeline?

2. **Terminal States:** Should REJECTED and CANCELLED be visible on the Kanban or filtered out?

3. **Deal Trigger:** When a deal is marked WON, should the trade-in automatically move to TITLE_PENDING?

4. **Multiple Deals:** If a trade-in is linked to multiple deals, which deal's status triggers the post-sale workflow?

5. **Disposition Decision:** Who can decide retail vs wholesale? Any approval required?

6. **Recon Cost Approval:** Do recon costs need approval before being added?

7. **Wholesale Integration:** Any specific auction houses or wholesale buyers to integrate with?

8. **Notifications:** What notifications should be sent for:
   - NaTIS deadline approaching (7 days, 3 days, overdue)
   - Roadworthy expiring
   - Trade-in stuck in stage > X days

### 11.2 Client-Specific Decisions (To Be Defined Per Client)

These items are **parked** until client requirements are gathered:

1. **Valuation Algorithm:** How should vehicle values be calculated?
   - TransUnion integration?
   - Client's proprietary algorithm?
   - Manual entry only?

2. **"We Buy Cars" Web Form Integration:**
   - Form fields and validation rules
   - Lead routing logic (which branch?)
   - SLA for callback (e.g., 10 minutes)
   - Email/SMS notification templates

3. **Customer Communication:**
   - Automated emails at each stage?
   - SMS notifications?
   - Customer portal for status tracking?

4. **Lead Source Tracking:**
   - What channels to track? (web, walk-in, phone, referral)
   - Attribution reporting requirements?

**Note:** Group1 Cars uses a "We Buy Cars" page with 10-minute callback promise and "industry standard algorithms" - but specifics will vary by client.

### 11.3 Technical Decisions Made

1. **Drag-and-Drop Library:** Using @dnd-kit (already installed for deals)

2. **Optimistic Updates:** Following same pattern as deals kanban

3. **View Persistence:** Using localStorage for view preference (same as deals)

4. **Board Configurations:** Stored in frontend constants (not database)

5. **Status Transitions:** Enforced in backend service layer

### 11.4 Future Considerations

1. **Valuation API Integration:** Consider integrating with TransUnion or similar for vehicle valuation

2. **Auction Integration:** If wholesale volume is high, consider direct auction house API integration

3. **Mobile Support:** Kanban drag-and-drop may need touch-specific handling

4. **Reporting:** Add trade-in P&L reports, turn time analytics, compliance reports

5. **Automation:** Consider automated status transitions based on triggers (e.g., title document upload → TITLE_RECEIVED)

---

## Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-11 | Claude Code | Initial comprehensive documentation |
| 1.1 | 2026-02-11 | Claude Code | Stage 1 complete, updated status table, added implementation notes |

---

## Implementation Progress

### Stage 1 Completed (2026-02-11)

**New Files Created:**
```
frontend/src/components/kanban/
├── DroppableStage.tsx      # Reusable droppable zone with SortableContext
├── KanbanColumnHeader.tsx  # Column header (color dot, name, count, value)
├── KanbanEmptyState.tsx    # Empty column placeholder
├── KanbanSkeleton.tsx      # Loading skeleton for kanban boards
└── index.ts                # Barrel export

frontend/src/components/ui/
└── view-mode-toggle.tsx    # 3-mode toggle (kanban/grid/list)

frontend/src/components/trade-ins/
└── TradeInKanbanCard.tsx   # Trade-in card with sortable wrapper
```

**Files Modified:**
```
frontend/src/pages/trade-ins/TradeIns.tsx
├── Added DndContext with @dnd-kit
├── Added Kanban view as default
├── Added status-based grouping
├── Added drag-and-drop status updates
└── Changed ViewToggle to ViewModeToggle
```

**Key Discovery - API Limit:**
- Backend schema limits trade-in list to 100 items max
- File: `backend/src/modules/automotive/trade-in/trade-in.schema.ts:92`
- Workaround: Using `limit=100` for Kanban (previously tried 500, got 400 error)
- Future: Stage 3 should create dedicated `/kanban` endpoint with higher limit

---

## Appendix A: File References

### Frontend Files
```
frontend/src/pages/trade-ins/TradeIns.tsx
frontend/src/pages/trade-ins/TradeInDetail.tsx
frontend/src/components/trade-ins/TradeInCard.tsx
frontend/src/components/trade-ins/TradeInForm.tsx
frontend/src/components/trade-ins/TradeInAppraisalForm.tsx
frontend/src/components/trade-ins/TradeInStatusBadge.tsx
frontend/src/hooks/api/useTradeIns.ts
frontend/src/hooks/api/useTradeInMedia.ts
frontend/src/hooks/api/useTradeInAnalytics.ts
frontend/src/types/trade-in.ts
```

### Backend Files
```
backend/src/modules/automotive/trade-in/trade-in.routes.ts
backend/src/modules/automotive/trade-in/trade-in.controller.ts
backend/src/modules/automotive/trade-in/trade-in.service.ts
backend/src/modules/automotive/trade-in/trade-in.schema.ts
backend/prisma/schema.prisma (TradeIn model at lines 3917-4150)
```

### Deals Reference Files (for Kanban patterns)
```
frontend/src/pages/Deals.tsx
frontend/src/components/deals/AutomotiveDealCard.tsx
frontend/src/hooks/api/useDeals.ts
```
