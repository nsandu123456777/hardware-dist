# Trade-In System Implementation Stages

**Document Version:** 3.0
**Created:** 2026-02-11
**Last Updated:** 2026-02-13
**Purpose:** Step-by-step implementation guide for trade-in system redesign

---

## Overview

This document outlines the implementation plan for transforming the trade-in system from a static detail page into a **stage-aware guided workflow form** with tenant-configurable requirements.

**Key Documents:**
- [TRADE_IN_WORKFLOW_REDESIGN.md](../automotive/phases/03-trade-in-processing/TRADE_IN_WORKFLOW_REDESIGN.md) - Full design document with research

---

## Current Progress

| Stage | Description | Status |
|-------|-------------|--------|
| 1 | UI-Only Kanban View | ✅ Complete |
| 2 | Basic Drag-and-Drop (shared hook) | ✅ Complete |
| 3 | Tenant Settings Infrastructure | ✅ Complete |
| 4 | Overview Tab Redesign (Workflow Form) | ✅ Complete |
| 5 | Contact Source Handling | ✅ Complete |
| 6 | Auto-Progression Logic | ✅ Complete |
| 7 | **Action-Based Overview Tab** | **Pending** ← Current |
| 8 | Backend Kanban Endpoint | Pending |
| 9 | SA Compliance Tracking | Pending |

---

## Stage 7: Action-Based Overview Tab

**Risk Level:** MEDIUM
**Estimated Effort:** 10-14 hours
**Dependencies:** Stage 6 (Auto-Progression Logic)
**Status:** Pending

### Problem Statement

The current trade-ins page has a critical UX bottleneck:

1. **List-based, not action-based** - Users see items grouped by status, but don't know what needs attention
2. **Two workflow tabs feel isolating** - Appraisal vs Post-Sale splits the view without context
3. **No prioritization** - Everything looks equally important
4. **Hidden blockers** - Trade-ins that can't progress aren't surfaced
5. **Terminal column bloat** - COMPLETED/CANCELLED will grow to 1000s of items

Users land on the page and have to mentally figure out:
- "What needs my attention?"
- "What's stuck?"
- "What's overdue?"
- "What can I action right now?"

### Solution: Action-Oriented Overview

Add an **Overview** tab as the default landing page that answers: **"What should I do next?"**

```
┌─────────────────────────────────────────────────────────────────────────┐
│ Trade-Ins                                      [Search] [+ New Trade-In]│
├─────────────────────────────────────────────────────────────────────────┤
│ Overview    Appraisal    Post-Sale                                      │
│ ────────                                                                │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  ┌─────────────────────┐  ┌─────────────────────┐  ┌─────────────────┐ │
│  │ 🔴 Needs Attention  │  │ ⏰ Pending Approval │  │ 📊 This Week    │ │
│  │                     │  │                     │  │                 │ │
│  │ 3 missing photos    │  │ 4 awaiting manager  │  │ 12 new          │ │
│  │ 2 incomplete info   │  │ R450K total value   │  │ 8 completed     │ │
│  │ 1 stale (>7 days)   │  │                     │  │ 2 rejected      │ │
│  │                     │  │ [Review →]          │  │                 │ │
│  │ [View all →]        │  │                     │  │                 │ │
│  └─────────────────────┘  └─────────────────────┘  └─────────────────┘ │
│                                                                         │
│  READY TO PROGRESS                                                      │
│  ───────────────────────────────────────────────────────────────────── │
│  Trade-ins with all requirements met, ready for next step               │
│                                                                         │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │ 2022 Toyota Hilux    │ All complete │ R285,000 │ [Approve →]     │  │
│  │ 2021 VW Polo         │ All complete │ R145,000 │ [Approve →]     │  │
│  │ 2020 Ford Ranger     │ All complete │ R320,000 │ [Approve →]     │  │
│  └──────────────────────────────────────────────────────────────────┘  │
│                                                                         │
│  BLOCKED / NEEDS INFO                                                   │
│  ───────────────────────────────────────────────────────────────────── │
│  Trade-ins that can't progress until issues are resolved                │
│                                                                         │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │ 2019 BMW 320i        │ ⚠️ Missing VIN        │ 5 days │ [Edit →] │  │
│  │ 2021 Mazda CX-5      │ ⚠️ No photos          │ 3 days │ [Edit →] │  │
│  │ 2018 Audi A4         │ ⚠️ Finance unclear    │ 2 days │ [Edit →] │  │
│  └──────────────────────────────────────────────────────────────────┘  │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

### Tab Structure

| Tab | Purpose | Default? |
|-----|---------|----------|
| **Overview** | Action-oriented dashboard - "What needs doing?" | ✅ Yes |
| **Appraisal** | Full kanban/grid/list for intake workflow | No |
| **Post-Sale** | Full kanban for processing workflow (future) | No |

### Overview Sections

| Section | Question it Answers | Data Source |
|---------|---------------------|-------------|
| **Needs Attention** | "What's broken/stuck?" | Trade-ins with missing required fields, stale >7 days |
| **Pending Approval** | "What needs my decision?" | Status = PENDING_APPROVAL |
| **Ready to Progress** | "What can move forward now?" | Auto-progression check returns `canProgress: true` |
| **Blocked / Needs Info** | "What's waiting on something?" | Auto-progression check returns blockers |
| **This Week** (stats card) | "What's the volume?" | Counts by status, created this week |

### Backend Requirements

New endpoint: `GET /automotive/trade-ins/overview`

```typescript
interface TradeInOverviewResponse {
  // Stats cards
  stats: {
    needsAttention: number      // Missing required fields or stale
    pendingApproval: number     // Status = PENDING_APPROVAL
    pendingApprovalValue: number
    thisWeek: {
      new: number
      completed: number
      rejected: number
    }
  }

  // Action lists
  readyToProgress: TradeInWithAction[]    // Can auto-progress, just needs approval
  blocked: TradeInWithBlockers[]          // Has specific blockers preventing progress
  pendingApproval: TradeIn[]              // Awaiting manager decision
  needsAttention: TradeInWithIssues[]     // Stale or missing critical info
}

interface TradeInWithAction {
  tradeIn: TradeIn
  suggestedAction: 'approve' | 'convert_to_inventory'
  canAutoApprove: boolean  // Below threshold
}

interface TradeInWithBlockers {
  tradeIn: TradeIn
  blockers: string[]  // ['Missing VIN', 'No photos', 'Finance status unclear']
  daysSinceCreated: number
}

interface TradeInWithIssues {
  tradeIn: TradeIn
  issues: string[]    // ['Stale - 12 days in PENDING', 'Missing 3 required photos']
}
```

### Frontend Components

| Component | Purpose |
|-----------|---------|
| `TradeInOverview.tsx` | Main overview tab content |
| `OverviewStatsCards.tsx` | Top row metric cards |
| `ReadyToProgressList.tsx` | Action list with approve/convert buttons |
| `BlockedTradeInsList.tsx` | List with blocker badges and edit links |
| `NeedsAttentionList.tsx` | Stale/incomplete items |

### Acceptance Criteria

- [ ] Overview is the default tab when landing on `/trade-ins`
- [ ] Stats cards show real-time counts
- [ ] "Ready to Progress" shows trade-ins that pass auto-progression checks
- [ ] One-click approve button for items below threshold
- [ ] "Blocked" shows specific blockers for each trade-in
- [ ] "Needs Attention" surfaces stale items (>7 days in same status)
- [ ] All lists link to trade-in detail page
- [ ] Branch filter applies to overview data
- [ ] Empty states for each section when nothing to show

### Why This Comes Before Backend Kanban

The kanban optimization (Stage 8) is a **performance** fix. This Overview tab is a **UX** fix that fundamentally changes how users interact with the system.

Building Overview first:
1. Exposes the data queries we actually need
2. May reduce kanban usage (users go to Overview first)
3. Creates a better foundation for the Post-Sale workflow
4. Makes the system feel "smart" rather than just a list

---

## Stage 3: Tenant Settings Infrastructure

**Risk Level:** LOW
**Estimated Effort:** 6-8 hours
**Dependencies:** None
**Status:** ✅ Complete

### Objective

Create a settings page where dealerships can configure trade-in workflow requirements:
- Photo minimums
- Required condition ratings
- Approval thresholds
- SA compliance toggles
- Field locking rules

### Why Settings First?

The workflow form needs to know what's required vs optional. Building the settings infrastructure first means:
1. Form can read configuration to determine required fields
2. Validation logic has a source of truth
3. Different dealerships can customize without code changes

### Settings Data Model

Uses existing `Tenant.settings` JSON field:

```typescript
interface TradeInSettings {
  // Photo Requirements
  minPhotosRequired: number;           // default: 4
  requireDamagePhotos: boolean;        // default: true

  // Appraisal Requirements
  requireAllConditionRatings: boolean; // default: true
  requireVinBeforeAppraisal: boolean;  // default: true
  requiredConditionRatings: string[];  // default: all 4

  // Approval Workflow
  approvalThreshold: number | null;    // auto-approve below (ZAR)
  requireManagerApproval: boolean;     // default: true

  // SA Compliance
  requireRoadworthy: boolean;          // default: true
  roadworthyValidityDays: number;      // default: 60
  enforceNatisDeadline: boolean;       // 21-day warning
  requireFinanceClearance: boolean;    // default: true

  // Field Locking
  lockVehicleAfterAppraisal: boolean;  // default: true
  lockConditionAfterApproval: boolean; // default: true
}
```

### Files to Create

| File | Description |
|------|-------------|
| `frontend/src/pages/settings/AutomotivePage.tsx` | Settings page wrapper |
| `frontend/src/components/settings/TradeInSettings.tsx` | Trade-in config form |
| `frontend/src/types/tenant.ts` | TradeInSettings type |
| `frontend/src/hooks/useTradeInSettings.ts` | Settings access hook |

### Files to Modify

| File | Changes |
|------|---------|
| `frontend/src/pages/SettingsLanding.tsx` | Add Automotive card |
| `frontend/src/App.tsx` | Add route `/settings/automotive` |
| `frontend/src/hooks/api/useTenant.ts` | Type updates |

### UI Design

```
Settings > Automotive
═══════════════════════════════════════════════════════

TRADE-IN WORKFLOW
─────────────────────────────────────────────────────

Photo Requirements
┌─────────────────────────────────────────────────────┐
│ Minimum photos required        [4 ▾]               │
│ Require damage photos          [✓]                  │
│ (When damage is indicated)                          │
└─────────────────────────────────────────────────────┘

Appraisal Requirements
┌─────────────────────────────────────────────────────┐
│ Required condition ratings:                         │
│ [✓] Exterior  [✓] Interior                         │
│ [✓] Mechanical  [✓] Overall                        │
│                                                     │
│ Require VIN before appraisal   [✓]                  │
└─────────────────────────────────────────────────────┘

Approval Workflow
┌─────────────────────────────────────────────────────┐
│ Auto-approve threshold         [R 150,000]          │
│ (Trade-ins below this value are auto-approved)      │
│                                                     │
│ Require manager approval       [✓]                  │
│ (For values above threshold)                        │
└─────────────────────────────────────────────────────┘

SA COMPLIANCE
─────────────────────────────────────────────────────

┌─────────────────────────────────────────────────────┐
│ Require roadworthy certificate [✓]                  │
│ Roadworthy validity (days)     [60]                 │
│                                                     │
│ Enforce NaTIS 21-day deadline  [✓]                  │
│ (Show warning countdown)                            │
│                                                     │
│ Require finance clearance      [✓]                  │
│ (When outstanding finance exists)                   │
└─────────────────────────────────────────────────────┘

FIELD LOCKING
─────────────────────────────────────────────────────

┌─────────────────────────────────────────────────────┐
│ Lock vehicle details after appraisal [✓]            │
│ (Make, Model, Year, VIN, Registration)              │
│                                                     │
│ Lock condition after approval        [✓]            │
│ (Condition ratings become read-only)                │
└─────────────────────────────────────────────────────┘

                                      [Save Changes]
```

### Acceptance Criteria

- [x] New settings page at `/settings/automotive`
- [x] Settings card visible on Settings landing page
- [x] Form loads existing settings from tenant
- [x] Form saves settings via PATCH /tenants/current
- [x] Default values applied when settings are null
- [x] Change detection (only save if changed)
- [x] Toast notifications on save success/error
- [x] Types exported for use in other components

### Files Created

| File | Description |
|------|-------------|
| `frontend/src/types/tenant-settings.ts` | TradeInSettings type + defaults |
| `frontend/src/hooks/useTradeInSettings.ts` | Settings access hook |
| `frontend/src/components/settings/TradeInSettings.tsx` | Trade-in config form |
| `frontend/src/pages/settings/AutomotivePage.tsx` | Settings page wrapper |

---

## Stage 4: Overview Tab Redesign (Workflow Form)

**Risk Level:** MEDIUM
**Estimated Effort:** 12-16 hours
**Dependencies:** Stage 3 (Settings)
**Status:** ✅ Complete

### Objective

Transform the Overview tab into a stage-aware guided workflow form that:
- Shows progress through stages
- Indicates required vs optional fields
- Locks fields based on current stage
- Auto-saves on blur with debounce
- Enables/disables stage completion buttons based on requirements

### Files Created

| File | Description |
|------|-------------|
| `frontend/src/hooks/useAutoSave.ts` | Debounced auto-save hook (300ms) |
| `frontend/src/hooks/useTradeInWorkflow.ts` | Workflow state, stage logic, field locking |
| `frontend/src/components/trade-in-detail/workflow/WorkflowProgress.tsx` | Sticky progress header with save status |
| `frontend/src/components/trade-in-detail/workflow/StageSection.tsx` | Stage wrapper with lock state |
| `frontend/src/components/trade-in-detail/workflow/WorkflowField.tsx` | Field with required/complete indicators |
| `frontend/src/components/trade-in-detail/workflow/IntakeStage.tsx` | Stage 1: Vehicle details & contact |
| `frontend/src/components/trade-in-detail/workflow/AppraisalStage.tsx` | Stage 2: Condition & valuation |
| `frontend/src/components/trade-in-detail/workflow/ApprovalStage.tsx` | Stage 3: Manager approval workflow |
| `frontend/src/components/trade-in-detail/workflow/FinanceStage.tsx` | Stage 4: Finance & clearance |
| `frontend/src/components/trade-in-detail/workflow/CompletionStage.tsx` | Stage 5: Disposition |
| `frontend/src/components/trade-in-detail/workflow/index.ts` | Barrel exports |

### Files Modified

| File | Changes |
|------|---------|
| `frontend/src/components/trade-in-detail/tabs/OverviewTab.tsx` | Complete rewrite as workflow form |

### Unit Tests Created

| File | Tests |
|------|-------|
| `tests/hooks/useAutoSave.test.ts` | 10 tests - debounce, batching, status |
| `tests/hooks/useTradeInWorkflow.test.ts` | 27 tests - stages, locking, progress |
| `tests/components/.../workflow/WorkflowProgress.test.tsx` | 8 tests |
| `tests/components/.../workflow/StageSection.test.tsx` | 9 tests |
| `tests/components/.../workflow/WorkflowField.test.tsx` | 12 tests |
| `tests/components/.../workflow/IntakeStage.test.tsx` | 11 tests |
| `tests/components/.../workflow/AppraisalStage.test.tsx` | 17 tests |
| `tests/components/.../workflow/ApprovalStage.test.tsx` | 16 tests |
| `tests/components/.../workflow/FinanceStage.test.tsx` | 17 tests |
| `tests/components/.../workflow/CompletionStage.test.tsx` | 20 tests |

**Total: 147 unit tests**

### Acceptance Criteria

- [x] Progress indicator shows current stage
- [x] All stages visible with locked future stages greyed
- [x] Required fields marked with indicator
- [x] Completed fields show checkmark
- [x] Locked fields are disabled and greyed
- [x] Auto-save on blur (300ms debounce)
- [x] Save status indicator (Saving.../Saved/Error)
- [x] Settings control which fields are required
- [x] Single scrollable view with sticky progress header

---

## Stage 5: Contact Source Handling

**Risk Level:** LOW
**Estimated Effort:** 4-6 hours
**Dependencies:** Stage 4
**Status:** Pending

### Objective

Support 3 contact sources for trade-ins:
1. From existing Deal (auto-linked)
2. From Contact database (search)
3. Cold/new contact (inline creation)

### Files to Create

| File | Description |
|------|-------------|
| `frontend/src/components/trade-in/ContactSourceSelector.tsx` | Source picker component |

### Files to Modify

| File | Changes |
|------|---------|
| `frontend/src/pages/trade-ins/TradeInCreate.tsx` | Support 3 sources |
| `backend/src/modules/automotive/trade-in/trade-in.schema.ts` | Cold contact input |
| `backend/src/modules/automotive/trade-in/trade-in.service.ts` | Handle contact creation |

### Acceptance Criteria

- [ ] Trade-in from Deal auto-links contact
- [ ] Standalone trade-in can search contacts
- [ ] "Create New Contact" option available
- [ ] Inline contact form for cold leads
- [ ] Contact is required (can't proceed without)

---

## Stage 6: Auto-Progression Logic

**Risk Level:** MEDIUM
**Estimated Effort:** 6-8 hours
**Dependencies:** Stage 4
**Status:** ✅ Complete

### Objective

Automatically advance trade-in status when requirements are met:

| Transition | Trigger |
|------------|---------|
| PENDING → PENDING_APPROVAL | All required appraisal fields filled |
| PENDING → APPROVED | All requirements met AND below approval threshold |
| PENDING_APPROVAL → APPROVED | Manager clicks Approve |
| PENDING_APPROVAL → REJECTED | Manager clicks Reject |
| APPROVED → COMPLETED | Convert to inventory |

### Files Created

| File | Description |
|------|-------------|
| `backend/src/modules/automotive/trade-in/trade-in-auto-progression.ts` | Core auto-progression logic |
| `backend/tests/unit/automotive/trade-in-auto-progression.test.ts` | 38 unit tests |

### Files Modified

| File | Changes |
|------|---------|
| `backend/src/modules/automotive/trade-in/trade-in.service.ts` | Added auto-progression check in update() |
| `backend/src/modules/automotive/trade-in-media/trade-in-media.service.ts` | Triggers auto-progression after photo upload |
| `frontend/src/pages/trade-ins/TradeIns.tsx` | Updated Kanban drag validation - restricted PENDING to only allow CANCELLED |
| `frontend/src/components/trade-ins/TradeInStatusBadge.tsx` | Made read-only (no more dropdown) |
| `frontend/src/hooks/api/useTradeIns.ts` | Added toast notification for auto-progression |
| `frontend/src/pages/trade-ins/TradeInDetail.tsx` | Removed Request Approval button, added Cancel action |

### Auto-Progression Requirements

The system checks the following before auto-progressing from PENDING:

1. **Intake Fields**: make, model, year, mileage, branchId, contact
2. **VIN**: Required if `requireVinBeforeAppraisal` setting is true
3. **Offered Value**: Must be set (can be 0)
4. **Condition Ratings**: All required ratings (configurable per tenant)
5. **Photos**: Minimum photo count (default 6, configurable)
6. **Damage**: If hasDamage is true, requires damageDescription and damage photos

### Approval Threshold Logic

- If `offeredValue < approvalThreshold` → auto-approve to APPROVED
- If `offeredValue >= approvalThreshold` → progress to PENDING_APPROVAL
- If `approvalThreshold` is null → always require manager approval

### Kanban Drag Validation

The following transitions are now restricted:

| Status | Allowed Drag Targets |
|--------|---------------------|
| PENDING | CANCELLED only (auto-progresses when ready) |
| APPRAISED | CANCELLED only (legacy status) |
| PENDING_APPROVAL | APPROVED, REJECTED (manager decisions) |
| APPROVED | COMPLETED, CANCELLED |
| REJECTED | PENDING (retry) |
| COMPLETED | (none) |
| CANCELLED | (none) |

### Acceptance Criteria

- [x] Auto-progression triggers on trade-in update
- [x] Auto-progression triggers on photo upload
- [x] Below-threshold trade-ins auto-approve to APPROVED
- [x] Above-threshold trade-ins progress to PENDING_APPROVAL
- [x] Status badge is read-only (no manual status editing)
- [x] Toast notification shows when auto-progression occurs
- [x] Kanban drag restricted for auto-progress statuses
- [x] Internal notes appended with progression audit trail
- [x] 38 unit tests covering all progression scenarios

---

## Stage 8: Backend Kanban Endpoint

**Risk Level:** LOW
**Estimated Effort:** 6-8 hours
**Dependencies:** Stage 7 (Overview will inform data needs)
**Status:** Pending

### Objective

Create dedicated Kanban endpoint for better performance with large datasets (>100 trade-ins per tenant).

### Problem

Current system:
- Frontend fetches up to 100 trade-ins via `GET /trade-ins?limit=100`
- Client-side JavaScript groups them into status columns
- Schema hard-limits to 100 items max
- Terminal columns (COMPLETED, CANCELLED, REJECTED) will accumulate 1000s of items

### Solution

New endpoint: `GET /automotive/trade-ins/kanban`

```typescript
interface TradeInKanbanResponse {
  columns: TradeInKanbanColumn[]
  summary: {
    totalCount: number
    totalValue: number
  }
}

interface TradeInKanbanColumn {
  id: TradeInStatus
  name: string
  color: string
  tradeIns: TradeIn[]      // Active columns: all | Terminal: last 5
  count: number            // Actual total count
  totalValue: number       // Sum of offeredValue
  isTruncated: boolean     // True if tradeIns.length < count
}
```

### Terminal Column Optimization

| Status | Treatment | Items Returned |
|--------|-----------|----------------|
| PENDING | Active | All |
| APPRAISED | Active | All |
| PENDING_APPROVAL | Active | All |
| APPROVED | Active | All |
| REJECTED | Terminal | Last 5 + count |
| COMPLETED | Terminal | Last 5 + count |
| CANCELLED | Terminal | Last 5 + count |

Terminal columns show a "View all" link that navigates to list view with status filter.

### Files to Create/Modify

| File | Changes |
|------|---------|
| `backend/.../trade-in.schema.ts` | Add `kanbanQuerySchema` |
| `backend/.../trade-in.service.ts` | Add `getKanban()` method |
| `backend/.../trade-in.controller.ts` | Add handler |
| `backend/.../trade-in.routes.ts` | Add route |
| `frontend/src/hooks/api/useTradeIns.ts` | Add `useTradeInKanban()` hook |
| `frontend/src/pages/trade-ins/TradeIns.tsx` | Use new hook for kanban view |

### Acceptance Criteria

- [ ] New `/automotive/trade-ins/kanban` endpoint
- [ ] Server-side grouping by status
- [ ] Terminal columns capped at 5 items with total count
- [ ] `isTruncated` flag for UI to show "View all" link
- [ ] Branch filter support
- [ ] Search filter support
- [ ] Optimistic updates for drag-and-drop

---

## Stage 9: SA Compliance Tracking

**Risk Level:** LOW
**Estimated Effort:** 6-8 hours
**Dependencies:** Stage 7 (Overview can show compliance warnings)
**Status:** Pending

### Objective

Add South African regulatory compliance fields and UI:
- Roadworthy certificate tracking
- NaTIS 21-day countdown
- Finance clearance status

### Database Changes (if needed)

```prisma
model TradeIn {
  // SA Compliance
  roadworthyNumber      String?
  roadworthyIssuedAt    DateTime?
  roadworthyExpiresAt   DateTime?
  finesClearanceObtained Boolean @default(false)
  finesClearanceDate     DateTime?
}
```

### Files to Create

| File | Description |
|------|-------------|
| `frontend/src/components/trade-in-detail/ComplianceChecklist.tsx` | SA compliance UI |

### Acceptance Criteria

- [ ] Compliance fields in database (if new)
- [ ] Compliance section in Finance stage
- [ ] NaTIS countdown warning (21 days)
- [ ] Roadworthy expiry warning (60 days)
- [ ] Checklist items are checkable
- [ ] Settings control which compliance items required
- [ ] Overview tab shows compliance warnings in "Needs Attention"

---

## Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-11 | Claude Code | Initial Kanban implementation guide |
| 1.1 | 2026-02-11 | Claude Code | Stage 1 completed |
| 1.2 | 2026-02-11 | Claude Code | Stage 2 completed (shared DnD hook) |
| 2.0 | 2026-02-11 | Claude Code | **Major revision** - Pivoted to workflow form approach. Stages 3-8 rewritten to prioritize Settings → Workflow Form → Contact Sources → Auto-Progression → Compliance. Backend Kanban moved to optional Stage 8. |
| 2.1 | 2026-02-11 | Claude Code | Stage 3 completed (Automotive Settings page) |
| 2.2 | 2026-02-11 | Claude Code | Stage 4 completed (Overview Tab workflow form with 147 unit tests) |
| 2.3 | 2026-02-12 | Claude Code | Stage 5 completed (Contact source handling) |
| 2.4 | 2026-02-12 | Claude Code | Stage 6 completed (Auto-progression logic with 38 unit tests) |
| 3.0 | 2026-02-13 | Claude Code | **Major revision** - Added Stage 7 (Action-Based Overview Tab) as priority. This addresses critical UX bottleneck where users can't see what needs attention. Backend Kanban moved to Stage 8, SA Compliance to Stage 9. |

---

## Shared Components Created (Stages 1-2)

### Kanban Components (`frontend/src/components/kanban/`)
- `DroppableStage` - Drop zone wrapper
- `KanbanColumnHeader` - Header with color dot, count, total
- `KanbanEmptyState` - Empty column placeholder
- `KanbanSkeleton` - Loading skeleton

### Shared Hooks
- `frontend/src/hooks/useKanbanDnd.ts` - Generic DnD hook (used by Deals + Trade-Ins)

### Utilities
- `frontend/src/utils/date.ts` - `getDaysSince`, `formatDaysAgo`, `formatDaysInStage`

### UI Components
- `frontend/src/components/ui/view-mode-toggle.tsx` - 3-mode toggle (kanban/grid/list)

---

## Workflow Components Created (Stages 3-4)

### Settings Infrastructure (Stage 3)
- `frontend/src/types/tenant-settings.ts` - TradeInSettings type definition + defaults
- `frontend/src/hooks/useTradeInSettings.ts` - Hook to access settings with defaults
- `frontend/src/components/settings/TradeInSettings.tsx` - Settings configuration form
- `frontend/src/pages/settings/AutomotivePage.tsx` - Settings page at `/settings/automotive`

### Workflow Form Components (Stage 4)
- `frontend/src/hooks/useAutoSave.ts` - Debounced auto-save (300ms)
- `frontend/src/hooks/useTradeInWorkflow.ts` - Stage determination, field locking, progress
- `frontend/src/components/trade-in-detail/workflow/` - 8 workflow components:
  - `WorkflowProgress` - Sticky header with progress bar + save status
  - `StageSection` - Stage wrapper with lock/unlock state
  - `WorkflowField` - Field with required/complete indicators
  - `IntakeStage` - Vehicle identification & details
  - `AppraisalStage` - Condition assessment & valuation
  - `ApprovalStage` - Manager approval workflow
  - `FinanceStage` - Outstanding finance & clearance
  - `CompletionStage` - Inventory conversion & disposition

---

## Auto-Progression Components (Stage 6)

### Backend
- `backend/src/modules/automotive/trade-in/trade-in-auto-progression.ts` - Core auto-progression logic:
  - `getTradeInSettings()` - Fetch tenant settings with defaults
  - `checkTradeInAutoProgression()` - Check if requirements met for progression
  - `executeAutoProgression()` - Execute status transition with audit trail

### Modified Files
- `backend/src/modules/automotive/trade-in/trade-in.service.ts` - Auto-progression in update()
- `backend/src/modules/automotive/trade-in-media/trade-in-media.service.ts` - Auto-progression after photo upload
- `frontend/src/pages/trade-ins/TradeIns.tsx` - Restricted Kanban drag validation
- `frontend/src/components/trade-ins/TradeInStatusBadge.tsx` - Read-only badge
- `frontend/src/hooks/api/useTradeIns.ts` - Auto-progression toast notifications
- `frontend/src/pages/trade-ins/TradeInDetail.tsx` - Updated action buttons

### Tests
- `backend/tests/unit/automotive/trade-in-auto-progression.test.ts` - 38 unit tests covering:
  - Settings retrieval and defaults
  - All requirement checks (intake, VIN, conditions, photos, damage)
  - Approval threshold logic (auto-approve vs manager approval)
  - Execution with audit trail
  - Tenant isolation
