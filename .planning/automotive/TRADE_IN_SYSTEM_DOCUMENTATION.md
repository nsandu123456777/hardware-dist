# Trade-In System Documentation

> **Last Updated:** 23 January 2026
> **Status:** Phase 1 & 2 Complete | Phase 3-7 Planned

## Overview

The Trade-In module manages the complete lifecycle of customer vehicle trade-ins, from initial submission through appraisal, approval, and conversion to inventory. It is part of the isolated Automotive module and respects tenant/branch access controls.

---

## Current Features (Phases 1 & 2)

### Phase 1: Finance & Settlement Tracking

Track outstanding finance on trade-in vehicles and calculate settlement amounts.

#### Database Fields

| Field | Type | Description |
|-------|------|-------------|
| `hasOutstandingFinance` | Boolean | Whether vehicle has finance |
| `outstandingFinanceAmount` | Decimal | Amount owed to lien holder |
| `lienHolderName` | String | Finance company name |
| `lienHolderPhone` | String | Finance company phone |
| `lienHolderEmail` | String | Finance company email |
| `lienHolderAccountNo` | String | Account/agreement number |
| `settlementAmount` | Decimal | Net amount customer receives |
| `settlementDate` | DateTime | When settlement is due |
| `settlementMethod` | Enum | BANK_TRANSFER, CHEQUE, CASH, OFFSET_AGAINST_PURCHASE |
| `settlementReference` | String | Settlement reference number |
| `settlementNotes` | String | Additional settlement notes |
| `clearanceStatus` | Enum | NOT_REQUIRED, PENDING_REQUEST, REQUESTED, RECEIVED |
| `clearanceRequestedAt` | DateTime | When clearance was requested |
| `clearanceReceivedAt` | DateTime | When clearance was received |
| `clearanceDocumentUrl` | String | URL to clearance letter |

#### Clearance Workflow

```
NOT_REQUIRED ──────────────────────────────────────────────> (no finance)
      │
      v (has finance)
PENDING_REQUEST ──> REQUESTED ──> RECEIVED ──> CLEARED
                    (awaiting    (letter      (finance
                     response)    received)    settled)
```

#### API Endpoints

```
PATCH /automotive/trade-ins/:id
  - Update finance/settlement fields

PATCH /automotive/trade-ins/:id/finance
  - Update finance information specifically

POST /automotive/trade-ins/:id/clearance/request
  - Mark clearance as requested

POST /automotive/trade-ins/:id/clearance/receive
  - Mark clearance as received
```

#### Frontend Component

**Location:** `frontend/src/components/trade-in/TradeInFinanceSection.tsx`

Features:
- Toggle for "Has Outstanding Finance"
- Lien holder details form (name, phone, email, account)
- Outstanding amount input
- Clearance status display with action buttons
- Settlement calculation display
- Edit/Save modes for both Finance and Settlement sections

---

### Phase 2: Activity Timeline & Audit Trail

Track all changes, status transitions, and comments in a structured timeline.

#### Database Model: TradeInActivity

| Field | Type | Description |
|-------|------|-------------|
| `id` | UUID | Primary key |
| `tradeInId` | UUID | FK to TradeIn |
| `tenantId` | UUID | FK to Tenant |
| `type` | Enum | Activity type (see below) |
| `description` | String | Human-readable description |
| `metadata` | JSON | Additional structured data |
| `userId` | UUID | User who performed action |
| `userName` | String | Denormalized user name |
| `createdAt` | DateTime | When activity occurred |

#### Activity Types

| Type | Icon | Color | When Logged |
|------|------|-------|-------------|
| `CREATED` | Plus | Blue | Trade-in created |
| `UPDATED` | FileText | Gray | Fields updated |
| `STATUS_CHANGED` | ArrowRight | Purple | Status transition |
| `APPRAISED` | CheckCircle | Teal | Appraisal completed |
| `APPROVAL_REQUESTED` | Send | Orange | Sent for approval |
| `APPROVED` | CheckCircle | Green | Manager approved |
| `REJECTED` | XCircle | Red | Manager rejected |
| `CONVERTED` | ArrowRight | Green | Converted to vehicle |
| `COMMENT` | MessageSquare | Blue | User comment added |
| `DOCUMENT_UPLOADED` | FileText | Indigo | Document uploaded |
| `CLEARANCE_REQUESTED` | Send | Amber | Clearance requested |
| `CLEARANCE_RECEIVED` | Download | Emerald | Clearance received |
| `SETTLEMENT_UPDATED` | Banknote | Cyan | Settlement info changed |
| `FINANCE_UPDATED` | AlertCircle | Orange | Finance info changed |

#### API Endpoints

```
GET /automotive/trade-ins/:id/activities
  Query params:
  - limit: number (default: 10)
  - offset: number (default: 0)

POST /automotive/trade-ins/:id/comment
  Body: { comment: string }
```

#### Frontend Component

**Location:** `frontend/src/components/trade-in/TradeInTimeline.tsx`

Features:
- Vertical timeline with color-coded icons
- Relative time display ("5m ago", "2d ago")
- User attribution on each activity
- "Add Note" button for manual comments
- "Show All" expansion for full history
- Real-time updates after adding comments

---

## Trade-In Workflow

### Status Flow

```
PENDING ──> APPRAISED ──> APPROVED ──> CONVERTED
                │              │
                v              v
            REJECTED       CANCELLED
```

### Typical Process

1. **Create Trade-In** (Status: PENDING)
   - Enter vehicle details (make, model, year, mileage)
   - Add customer contact information
   - Upload initial photos
   - Activity logged: CREATED

2. **Record Finance** (if applicable)
   - Toggle "Has Outstanding Finance"
   - Enter lien holder details
   - Enter outstanding amount
   - Activity logged: FINANCE_UPDATED

3. **Request Clearance** (if financed)
   - Click "Request Clearance"
   - Status changes to REQUESTED
   - Activity logged: CLEARANCE_REQUESTED

4. **Complete Appraisal** (Status: APPRAISED)
   - Enter market value, offered value
   - Add appraisal notes
   - Activity logged: APPRAISED, STATUS_CHANGED

5. **Request Approval**
   - Submit for manager approval
   - Activity logged: APPROVAL_REQUESTED

6. **Receive Clearance** (if financed)
   - Click "Mark Received"
   - Enter clearance details
   - Activity logged: CLEARANCE_RECEIVED

7. **Manager Approval** (Status: APPROVED)
   - Manager reviews and approves/rejects
   - Activity logged: APPROVED or REJECTED

8. **Record Settlement**
   - Enter settlement amount, date, method
   - Activity logged: SETTLEMENT_UPDATED

9. **Convert to Inventory** (Status: CONVERTED)
   - Convert trade-in to vehicle stock
   - Activity logged: CONVERTED

---

## Code Architecture

### Backend Structure

```
backend/src/modules/automotive/trade-in/
├── trade-in.controller.ts    # Route handlers
├── trade-in.routes.ts        # Route definitions
├── trade-in.schema.ts        # Zod validation schemas
├── trade-in.service.ts       # Business logic
└── trade-in.types.ts         # TypeScript types
```

### Frontend Structure

```
frontend/src/
├── components/trade-in/
│   ├── index.ts                    # Exports
│   ├── TradeInFinanceSection.tsx   # Finance & settlement UI
│   └── TradeInTimeline.tsx         # Activity timeline UI
├── hooks/api/
│   └── useTradeIns.ts              # API hooks (includes activities)
├── pages/
│   ├── TradeIns.tsx                # List page
│   └── TradeInDetail.tsx           # Detail page
└── types/
    └── trade-in.ts                 # TypeScript types
```

### Key Patterns

**State Management in Forms:**
```typescript
// Consolidated form state (not individual useState calls)
const [financeForm, setFinanceForm] = useState({
  hasFinance: tradeIn.hasOutstandingFinance,
  amount: tradeIn.outstandingFinanceAmount?.toString() ?? '',
  lienHolder: tradeIn.lienHolderName ?? '',
  // ...
})
```

**Activity Logging:**
```typescript
// Service automatically logs activities
await tradeInService.updateFinance(id, data, request)
// Internally calls: activityService.log(id, 'FINANCE_UPDATED', ...)
```

**Branch Isolation:**
```typescript
// All queries include tenant and branch filters
const branchFilter = getBranchFilter(request)
return prisma.tradeIn.findMany({
  where: { tenantId, ...branchFilter, deletedAt: null }
})
```

---

## Testing Guide

### Phase 1: Finance & Settlement

1. **View Outstanding Finance**
   - Open any trade-in with finance data
   - Verify Finance Section displays correctly

2. **Edit Finance Info**
   - Click "Edit" on Finance section
   - Modify lien holder details
   - Save and verify persistence

3. **Clearance Workflow**
   - For REQUESTED status: verify "Awaiting Clearance" display
   - For RECEIVED status: verify dates and document link

4. **Settlement Calculation**
   - Verify: Trade Value - Outstanding = Settlement
   - Edit settlement method and notes

### Phase 2: Activity Timeline

1. **View Timeline**
   - Open trade-in detail page
   - Verify Activity Timeline shows entries

2. **Add Comment**
   - Click "Add Note"
   - Enter text and submit
   - Verify comment appears at top

3. **Expand Timeline**
   - Click "Show All" if available
   - Verify full history loads

---

## API Reference

### Trade-In Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/automotive/trade-ins` | List trade-ins |
| GET | `/automotive/trade-ins/:id` | Get trade-in details |
| POST | `/automotive/trade-ins` | Create trade-in |
| PATCH | `/automotive/trade-ins/:id` | Update trade-in |
| DELETE | `/automotive/trade-ins/:id` | Soft delete |
| PATCH | `/automotive/trade-ins/:id/status` | Update status |
| PATCH | `/automotive/trade-ins/:id/finance` | Update finance |
| POST | `/automotive/trade-ins/:id/clearance/request` | Request clearance |
| POST | `/automotive/trade-ins/:id/clearance/receive` | Receive clearance |
| GET | `/automotive/trade-ins/:id/activities` | Get activities |
| POST | `/automotive/trade-ins/:id/comment` | Add comment |

### Response Types

```typescript
interface TradeIn {
  id: string
  tenantId: string
  branchId: string

  // Vehicle
  vin?: string
  make: string
  model: string
  year: number
  mileage: number

  // Values
  marketValue?: number
  offeredValue?: number
  acceptedValue?: number

  // Status
  status: 'PENDING' | 'APPRAISED' | 'APPROVED' | 'REJECTED' | 'CONVERTED' | 'CANCELLED'

  // Finance (Phase 1)
  hasOutstandingFinance: boolean
  outstandingFinanceAmount?: number
  lienHolderName?: string
  clearanceStatus: 'NOT_REQUIRED' | 'PENDING_REQUEST' | 'REQUESTED' | 'RECEIVED'
  settlementAmount?: number

  // Relations
  activities?: TradeInActivity[]

  // Timestamps
  createdAt: string
  updatedAt: string
}

interface TradeInActivity {
  id: string
  type: TradeInActivityType
  description: string
  userName?: string
  createdAt: string
}
```

---

## Future Phases

### Phase 3: Structured Inspection Checklist
- Detailed inspection form (tires, brakes, mechanical, electrical, body, interior)
- Visual body damage marker
- Condition scoring
- Repair cost estimation

### Phase 4: Vehicle History Integration
- TransUnion/Lightstone integration
- Finance verification
- Accident history
- Mileage validation

### Phase 5: Photo Requirements
- Required photo categories
- Validation before appraisal
- Photo checklist UI

### Phase 6: Customer Portal
- Public trade-in submission form
- Magic link status tracking
- Email notifications

### Phase 7: Reporting & Analytics
- Trade-in aging report
- Conversion funnel
- Valuation accuracy metrics

---

## Troubleshooting

### Common Issues

**Activities not showing:**
- Check that activities were created with correct `tenantId`
- Verify the `useTradeInActivities` hook is enabled

**Finance section not updating:**
- Check browser console for API errors
- Verify user has permission to edit trade-ins

**Clearance buttons not appearing:**
- Check `clearanceStatus` value matches expected state
- Verify `hasOutstandingFinance` is true

### Debug Queries

```sql
-- Check trade-in finance data
SELECT id, has_outstanding_finance, outstanding_finance_amount,
       lien_holder_name, clearance_status
FROM trade_ins WHERE id = 'xxx';

-- Check activities for a trade-in
SELECT type, description, user_name, created_at
FROM trade_in_activities
WHERE trade_in_id = 'xxx'
ORDER BY created_at DESC;
```

---

*Documentation generated: 23 January 2026*
