# Trade-In System Redesign - Continuation Prompt

**For:** New Claude Code Session
**Last Updated:** 2026-02-13
**Branch:** `automotive-separation`

---

## Context

We are redesigning the trade-in management system for Zorah CRM. The goal is to add a Kanban view, improve the relationship with the deals pipeline, and prepare for post-sale workflow tracking.

**Key Documentation Files:**
- `.planning/research/TRADE_IN_SYSTEM_REDESIGN.md` - Master documentation
- `.planning/research/TRADE_IN_IMPLEMENTATION_STAGES.md` - 8-stage implementation guide
- `.planning/research/SA_AUTOMOTIVE_COMPLIANCE.md` - South African regulations
- `.planning/research/DMS_TRADE_IN_RESEARCH.md` - Industry research

---

## Current Status

| Stage | Description | Status |
|-------|-------------|--------|
| 1 | UI-Only Kanban View | ✅ Complete |
| 2 | Basic Drag-and-Drop (shared hook) | ✅ Complete |
| 3 | Tenant Settings Infrastructure | ✅ Complete |
| 4 | Overview Tab Redesign (Workflow Form) | ✅ Complete |
| 5 | Contact Source Handling | ✅ Complete |
| 6 | Auto-Progression Logic | ✅ Complete |
| 7 | SA Compliance Tracking | Pending |
| 8 | Backend Kanban Endpoint (Optional) | Pending |

### Stage 6: Auto-Progression (Just Completed)

Implemented automatic status transitions based on requirements:

**Status Transitions:**
| Transition | Trigger |
|------------|---------|
| PENDING → APPROVED | All requirements met + below R150,000 threshold |
| PENDING → PENDING_APPROVAL | All requirements met + above threshold |
| PENDING_APPROVAL → APPROVED | Manager clicks Approve |
| PENDING_APPROVAL → REJECTED | Manager clicks Reject |

**Requirements Checked Before Auto-Progression:**
1. Intake fields: make, model, year, mileage, branch, contact
2. VIN (if `requireVinBeforeAppraisal` setting is enabled)
3. Offered value (must be set)
4. Condition ratings (all required ratings per tenant settings)
5. Photos (minimum count, default 6)
6. Damage documentation (if hasDamage is true)

**Files Created:**
- `backend/src/modules/automotive/trade-in/trade-in-auto-progression.ts` - Core logic
- `backend/tests/unit/automotive/trade-in-auto-progression.test.ts` - 38 unit tests

**Files Modified:**
- `trade-in.service.ts` - Auto-progression in update()
- `trade-in-media.service.ts` - Auto-progression after photo upload
- `TradeIns.tsx` - Restricted Kanban drag (PENDING → CANCELLED only)
- `TradeInStatusBadge.tsx` - Made read-only (no dropdown)
- `useTradeIns.ts` - Toast notification on auto-progression
- `TradeInDetail.tsx` - Updated action buttons

---

## What's Next

### Option A: Stage 7 (SA Compliance Tracking)
Add South African regulatory compliance tracking:
- Roadworthy certificate tracking (60-day validity)
- NaTIS 21-day transfer deadline countdown
- Finance clearance status
- FICA documentation for cash transactions >R25k

### Option B: Stage 8 (Backend Kanban Endpoint)
Create dedicated `/automotive/trade-ins/kanban` endpoint for better performance:
- Pre-grouped by status columns
- Higher item limits
- Server-side totals

### Option C: Other Work
User may want to work on something else entirely.

---

## Quick Reference

**Trade-in Status Flow (with auto-progression):**
```
PENDING ─────────────────────────────────────────→ CANCELLED
    │
    │ [Auto: when all requirements met]
    │
    ├──→ APPROVED (if below threshold)
    │
    └──→ PENDING_APPROVAL (if above threshold)
              │
              ├──→ APPROVED (manager action)
              │        │
              │        └──→ COMPLETED
              │
              └──→ REJECTED
                       │
                       └──→ PENDING (retry)
```

**Kanban Drag Validation (restricted for auto-progress):**
```typescript
const VALID_TRANSITIONS = {
  PENDING: ['CANCELLED'],           // Auto-progresses when ready
  APPRAISED: ['CANCELLED'],         // Legacy status
  PENDING_APPROVAL: ['APPROVED', 'REJECTED'], // Manager decisions
  APPROVED: ['COMPLETED', 'CANCELLED'],
  REJECTED: ['PENDING'],            // Retry
  COMPLETED: [],                    // Terminal
  CANCELLED: [],                    // Terminal
}
```

**Status colors:**
```typescript
{ id: 'PENDING', color: '#94a3b8' }           // Slate
{ id: 'APPRAISED', color: '#3b82f6' }         // Blue
{ id: 'PENDING_APPROVAL', color: '#f59e0b' }  // Amber
{ id: 'APPROVED', color: '#22c55e' }          // Green
{ id: 'REJECTED', color: '#ef4444' }          // Red
{ id: 'COMPLETED', color: '#10b981' }         // Emerald
{ id: 'CANCELLED', color: '#6b7280' }         // Gray
```

**Key hooks:**
- `useTradeIns(params)` - List trade-ins with pagination
- `useUpdateTradeInStatus()` - Update status (used by Kanban DnD)
- `useUpdateTradeIn()` - Update trade-in (triggers auto-progression)
- `useKanbanDnd()` - Shared DnD logic for any Kanban board
- `useTradeIn(id)` - Get single trade-in
- `useTradeInSettings()` - Get tenant trade-in settings

**Auto-progression hooks in useTradeIns.ts:**
```typescript
// Response from useUpdateTradeIn includes:
interface TradeInUpdateResponse extends TradeIn {
  autoProgressed?: boolean;
  previousStatus?: string | null;
  progressionReason?: string | null;
}

// Toast notification shown automatically when autoProgressed is true
```

---

## Starting the Session

```
I'm continuing work on the trade-in system redesign.

Stages 1-6 are complete. Please read:
- .planning/research/TRADE_IN_IMPLEMENTATION_STAGES.md

[Then specify what you want to work on next - Stage 7 (SA Compliance), Stage 8 (Backend Kanban), or other]
```

---

## Important Notes

1. **Auto-progression is active:** Status badge is read-only. Status changes happen automatically when requirements are met.
2. **Two types of trade-ins:** Standalone ("We Buy Cars") vs Deal-Attached - this affects workflow
3. **Backend limit:** API caps at 100 items - Kanban may need dedicated endpoint for scale
4. **Shared DnD hook:** `useKanbanDnd` is now used by both Deals.tsx and TradeIns.tsx
5. **SA Compliance:** NaTIS 21-day transfer deadline, roadworthy 60-day validity, FICA for cash >R25k
6. **Tenant settings:** Trade-in requirements are configurable at `/settings/automotive`
