---
phase: 04-enhanced-deals
plan: 03
subsystem: api
tags: [trade-in, deals, junction-table, calculations, prisma]

# Dependency graph
requires:
  - phase: 04-enhanced-deals
    provides: vehicleId and branchId on Deal schema
  - phase: 03-trade-in-processing
    provides: TradeIn entity and DealTradeIn junction table
provides:
  - Trade-in linking API for deals (link/unlink endpoints)
  - Trade-in value calculations (tradeInTotal, netDealValue)
  - Available trade-ins endpoint (filters by status, excludes linked)
  - Frontend hooks for trade-in management
affects: [04-06-deal-ui-enhancements, deal-detail-pages]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - Junction table management with primary flag transactions
    - Trade-in value calculation (acceptedValue fallback to offeredValue)
    - Available entity filtering (exclude already-linked items)

key-files:
  created: []
  modified:
    - backend/src/modules/deals/deal.schema.ts
    - backend/src/modules/deals/deal.service.ts
    - backend/src/modules/deals/deal.controller.ts
    - backend/src/modules/deals/deal.routes.ts
    - backend/src/modules/automotive/trade-in/trade-in.service.ts
    - backend/src/modules/automotive/trade-in/trade-in.controller.ts
    - backend/src/modules/automotive/trade-in/trade-in.routes.ts
    - frontend/src/types/api.ts
    - frontend/src/hooks/api/useDeals.ts
    - frontend/src/hooks/api/useTradeIns.ts

key-decisions:
  - "Use acceptedValue with fallback to offeredValue for trade-in credit calculation"
  - "Prevent linking trade-in to multiple deals with validation check"
  - "Auto-set first trade-in as primary, auto-promote next when primary removed"
  - "Filter available trade-ins to ACCEPTED/COMPLETED status only"
  - "Transaction-based primary flag management to ensure exactly one primary"

patterns-established:
  - "Upsert pattern for junction table links (allows re-linking with different isPrimary)"
  - "Net value calculation: dealValue - tradeInTotal"
  - "Available entity filtering: NOT exists in junction where dealId != current"

# Metrics
duration: 7min 35s
completed: 2026-01-22
---

# Phase 04 Plan 03: Deal-TradeIn Integration Summary

**Trade-in linking API with value calculations, primary flag management, and available trade-ins filtering**

## Performance

- **Duration:** 7 min 35 sec
- **Started:** 2026-01-22T12:38:29Z
- **Completed:** 2026-01-22T12:46:04Z
- **Tasks:** 6
- **Files modified:** 10

## Accomplishments
- Trade-ins included in deal responses with nested tradeIn details
- Value calculations (tradeInTotal, netDealValue) on every deal response
- Link/unlink endpoints with transaction-based primary management
- Available trade-ins endpoint filters by status and excludes already-linked
- Frontend hooks for linking, unlinking, and querying available trade-ins

## Task Commits

Each task was committed atomically:

1. **Task 1: Add DealTradeIn to Deal response** - `7a45e3ef` (feat)
2. **Task 2: Update Deal service to include trade-ins** - `ebdda743` (feat)
3. **Task 3: Add trade-in link/unlink endpoints** - `529e07c4` (feat)
4. **Task 4: Update frontend Deal types** - `7a5ab2cc` (feat)
5. **Task 5: Add frontend mutation hooks** - `7fb9310f` (feat)
6. **Task 6: Add endpoint to list available trade-ins** - `1152c0c9` (feat)

## Files Created/Modified

### Backend
- `backend/src/modules/deals/deal.schema.ts` - Added DealTradeInResponse type with nested tradeIn details
- `backend/src/modules/deals/deal.service.ts` - Include dealTradeIns in responses, calculate tradeInTotal and netDealValue
- `backend/src/modules/deals/deal.controller.ts` - linkTradeIn and unlinkTradeIn controller methods
- `backend/src/modules/deals/deal.routes.ts` - POST /:id/trade-in and DELETE /:id/trade-in/:tradeInId routes
- `backend/src/modules/automotive/trade-in/trade-in.service.ts` - listAvailableForDeal method filters by status and exclusion
- `backend/src/modules/automotive/trade-in/trade-in.controller.ts` - listAvailableForDeal controller method
- `backend/src/modules/automotive/trade-in/trade-in.routes.ts` - GET /available route before /:id route

### Frontend
- `frontend/src/types/api.ts` - DealTradeIn interface and trade-in fields on Deal
- `frontend/src/hooks/api/useDeals.ts` - useLinkTradeIn and useUnlinkTradeIn mutation hooks
- `frontend/src/hooks/api/useTradeIns.ts` - useAvailableTradeIns query hook with filters

## Decisions Made

**Trade-in value calculation:**
- Use `acceptedValue ?? offeredValue ?? 0` for trade-in credit
- Rationale: Accepted value is final agreed price, fallback to offered if not yet accepted

**Primary flag management:**
- Transaction-based upsert to prevent race conditions
- Auto-set first trade-in as primary when count === 1
- Auto-promote next (by createdAt) when primary is removed
- Rationale: Ensures exactly one primary trade-in at all times

**Available trade-ins filtering:**
- Only show ACCEPTED or COMPLETED status
- Exclude trade-ins already linked to other deals
- Allow excludeDealId to support editing same deal
- Rationale: Only accepted trade-ins should be linkable to deals

**Duplicate link prevention:**
- Check for existing link to different deal before creating
- Return descriptive error with deal name
- Rationale: Trade-in can only be part of one active deal

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

**File system race condition during editing:**
- Issue: deal.service.ts was being modified by linter/formatter during edits
- Solution: Used temp file approach with sed insertion for linkTradeIn/unlinkTradeIn methods
- Impact: Minor delay, no code changes needed

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

**Ready for UI implementation:**
- Deal responses include complete trade-in data
- Link/unlink mutations available for frontend
- Available trade-ins can be queried with filters
- Primary flag automatically managed

**Needed for 04-06 (Deal UI Enhancements):**
- Trade-in section on deal detail page can use tradeIns array
- Add/remove trade-in dialogs can use available endpoint
- Net deal value can be displayed using netDealValue field

**No blockers or concerns.**

---
*Phase: 04-enhanced-deals*
*Completed: 2026-01-22*
