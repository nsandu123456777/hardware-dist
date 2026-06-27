# Overview Tab Workflow Form - Implementation Summary

> **Status**: ✅ Complete
> **Created**: 2026-02-11
> **Completed**: 2026-02-11
> **Stage**: 4 of Trade-In Workflow Redesign

## Overview

Transformed the trade-in detail Overview tab from a static display into a **stage-aware guided workflow form** with:

- Single scrollable view showing all 5 stages
- Sticky progress header with save status indicator
- Auto-save on blur with 300ms debounce
- Stage-aware field locking based on tenant settings
- Required field indicators with completion checkmarks
- Future stages visible but greyed with unlock requirements

---

## Key Design Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Stage visibility | All stages visible, locked ones greyed | User can see full journey ahead |
| Auto-save trigger | On blur (not onChange) | Reduces API calls, 300ms debounce |
| Save indicator | Saving.../Saved in progress header | Immediate user feedback |
| Field locking | Based on status + tenant settings | Flexible per-dealership rules |
| Photo count | Read from useTradeInMedia hook | Single source of truth |

---

## Files Created

### Hooks (2 files)

| File | Purpose |
|------|---------|
| `frontend/src/hooks/useAutoSave.ts` | Debounced auto-save with status tracking |
| `frontend/src/hooks/useTradeInWorkflow.ts` | Stage determination, field locking, progress calculation |

### Workflow Components (8 files in `frontend/src/components/trade-in-detail/workflow/`)

| Component | Purpose |
|-----------|---------|
| `WorkflowProgress.tsx` | Sticky header with progress bar, stage pills, save status |
| `StageSection.tsx` | Stage wrapper with locked state, unlock requirements |
| `WorkflowField.tsx` | Field with required/complete/locked indicators |
| `IntakeStage.tsx` | Stage 1: Vehicle ID, details, specs, contact display |
| `AppraisalStage.tsx` | Stage 2: Condition, damage, photos, valuation |
| `ApprovalStage.tsx` | Stage 3: Manager approval workflow (4 sub-states) |
| `FinanceStage.tsx` | Stage 4: Outstanding finance, clearance tracking |
| `CompletionStage.tsx` | Stage 5: Inventory conversion, disposition |
| `index.ts` | Barrel exports |

### Files Modified

| File | Changes |
|------|---------|
| `frontend/src/components/trade-in-detail/tabs/OverviewTab.tsx` | Complete rewrite |

---

## Unit Tests Created

### Hook Tests

| File | Tests | Coverage |
|------|-------|----------|
| `tests/hooks/useAutoSave.test.ts` | 10 | Debounce, batching, status, error handling |
| `tests/hooks/useTradeInWorkflow.test.ts` | 27 | Stages, locking, progress, requirements |

### Component Tests

| File | Tests | Coverage |
|------|-------|----------|
| `tests/.../workflow/WorkflowProgress.test.tsx` | 8 | Progress bar, pills, save status |
| `tests/.../workflow/StageSection.test.tsx` | 9 | Locked state, completion, a11y |
| `tests/.../workflow/WorkflowField.test.tsx` | 12 | Required, complete, error, locked |
| `tests/.../workflow/IntakeStage.test.tsx` | 11 | Fields, contact display, locking |
| `tests/.../workflow/AppraisalStage.test.tsx` | 17 | Conditions, photos, damage, valuation |
| `tests/.../workflow/ApprovalStage.test.tsx` | 16 | 4 status states, mutations |
| `tests/.../workflow/FinanceStage.test.tsx` | 17 | Finance toggle, clearance, equity |
| `tests/.../workflow/CompletionStage.test.tsx` | 20 | Conversion, blocking, completed |

**Total: 147 unit tests**

---

## Architecture Highlights

### useAutoSave Hook

```typescript
// Debounced auto-save with batching
const { queueSave, flushSave, status, hasUnsavedChanges } = useAutoSave(tradeInId, {
  delay: 300,
  onSave: () => console.log('Saved'),
  onError: (err) => console.error(err),
})

// Queue changes (they batch automatically)
queueSave('make', 'Toyota')
queueSave('model', 'Corolla')
// Single API call after 300ms with both changes
```

### useTradeInWorkflow Hook

```typescript
const {
  currentStage,        // 'intake' | 'appraisal' | 'approval' | 'finance' | 'completion'
  currentStageNumber,  // 1-5
  progressPercent,     // 0-100
  stages,              // StageInfo[] with isActive, isComplete, isLocked, requirements
  getStage,           // (id) => StageInfo
  isFieldLocked,      // (field) => boolean
  isFieldRequired,    // (field) => boolean
  settings,           // TradeInSettings from tenant
  photoCount,         // From useTradeInMedia
  damagePhotoCount,   // From useTradeInMedia
} = useTradeInWorkflow(tradeIn)
```

### Stage Progression Logic

| Status | Stage | Logic |
|--------|-------|-------|
| PENDING | Intake | Always first |
| APPRAISED | Appraisal | After intake fields filled |
| PENDING_APPROVAL | Approval | After requesting approval |
| APPROVED | Finance or Completion | Finance if hasOutstandingFinance, else Completion |
| COMPLETED | Completion | Final state |

### Field Locking Rules

| When | What's Locked | Setting |
|------|--------------|---------|
| After appraisal | VIN, Make, Model, Year, Registration | `lockVehicleAfterAppraisal` |
| After approval | Condition ratings | `lockConditionAfterApproval` |
| COMPLETED status | All fields | Always |

---

## Acceptance Criteria (All Met)

- [x] Progress indicator shows current stage
- [x] All stages visible with locked future stages greyed
- [x] Required fields marked with asterisk indicator
- [x] Completed fields show green checkmark
- [x] Locked fields are disabled and greyed
- [x] Auto-save on blur (300ms debounce)
- [x] Save status indicator (Saving.../Saved/Error)
- [x] Settings control which fields are required
- [x] Single scrollable view with sticky progress header
- [x] 147 unit tests passing

---

## Dependencies

- Stage 3 (Tenant Settings) must be complete - Settings are read by workflow hook
- Uses existing `useTradeInMedia` for photo counts
- Uses existing `useUpdateTradeIn` for saving

---

## Related Documents

- [TRADE_IN_IMPLEMENTATION_STAGES.md](../../../research/TRADE_IN_IMPLEMENTATION_STAGES.md) - Master implementation guide
- [TRADE_IN_WORKFLOW_REDESIGN.md](./TRADE_IN_WORKFLOW_REDESIGN.md) - Design document
- [03-07-automotive-settings-PLAN.md](./03-07-automotive-settings-PLAN.md) - Stage 3 plan

---

## Next Steps

1. **Stage 5: Contact Source Handling** - Support Deal, Contact DB, and Cold contact sources
2. **Stage 6: Auto-Progression Logic** - Automatic status transitions when requirements met
3. **Stage 7: SA Compliance Tracking** - Roadworthy, NaTIS deadline, finance clearance tracking
