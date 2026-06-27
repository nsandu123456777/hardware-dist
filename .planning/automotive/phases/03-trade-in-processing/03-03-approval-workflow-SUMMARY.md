---
phase: 03-trade-in-processing
plan: 03
subsystem: api
tags: [notifications, approval-workflow, trade-in, prisma, fastify, zod]

# Dependency graph
requires:
  - phase: 03-01
    provides: TradeIn model with status workflow
  - phase: 03-02
    provides: Trade-In CRUD API endpoints
  - phase: 20-19
    provides: Centralized notification dispatcher
provides:
  - TradeInApproval model for high-value trade-in approvals
  - Threshold-based approval routing (configurable per tenant)
  - Manager notification system for approval requests
  - Approval/rejection workflow with status tracking
  - 6 trade-in notification event types
affects: [03-06-trade-in-pages, tenant-settings]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - Threshold-based workflow routing
    - Role-based approval (BranchStaff.branchRole + TenantUser.role)
    - Auto-approval for below-threshold values
    - Manual migration pattern for shadow DB issues

key-files:
  created:
    - backend/src/modules/automotive/trade-in/trade-in-approval.service.ts
    - backend/prisma/migrations/manual_add_trade_in_approval.sql
  modified:
    - backend/prisma/schema.prisma
    - backend/src/modules/automotive/trade-in/trade-in.controller.ts
    - backend/src/modules/automotive/trade-in/trade-in.routes.ts
    - backend/src/modules/automotive/trade-in/trade-in.schema.ts
    - backend/src/modules/notifications/notification-events.ts

key-decisions:
  - "Manual migration with idempotent SQL for shadow DB compatibility (following 20.13 pattern)"
  - "Default approval threshold: R50,000 (configurable via Tenant.settings.automotive.tradeInApprovalThreshold)"
  - "Manager identification: BranchStaff.branchRole='MANAGER' OR TenantUser.role in ['Admin', 'Sales Manager']"
  - "Auto-approve trade-ins below threshold without creating approval record"
  - "Notification preferences: trade_in_approval_requested → tradeInApprovals, others → tradeInUpdates"
  - "ApprovalStatus enum separate from TradeInStatus for different state machines"

patterns-established:
  - "Threshold-based routing: Check value → auto-approve or request approval"
  - "Dual manager check: Branch-level (BranchStaff) + Corporate-level (TenantUser)"
  - "Notification on state changes: requestApproval → managers, approve/reject → requester"
  - "Internal notes append pattern for audit trail of approval decisions"

# Metrics
duration: 6min
completed: 2026-01-22
---

# Phase 03 Plan 03: Approval Workflow and Notifications Summary

**Threshold-based approval workflow for high-value trade-ins with manager notifications, auto-approval below R50,000, and complete notification event coverage**

## Performance

- **Duration:** 6 min
- **Started:** 2026-01-22T09:18:01Z
- **Completed:** 2026-01-22T09:24:12Z
- **Tasks:** 7
- **Files modified:** 7 (2 created, 5 modified)

## Accomplishments
- TradeInApproval model with ApprovalStatus enum (PENDING, APPROVED, REJECTED)
- Configurable approval threshold stored in Tenant.settings (default R50,000)
- Auto-approve mechanism for below-threshold trade-ins
- Manager notification routing via BranchStaff roles and TenantUser corporate roles
- Approval/rejection endpoints with reason tracking
- 6 new notification event types integrated with preference system
- Manual migration applied successfully with Prisma type generation

## Task Commits

All tasks committed in a single atomic commit:

1. **Task 1: Create TradeInApproval Model** - `064354f` (feat)
2. **Task 2: Add Trade-In Notification Events** - `064354f` (feat)
3. **Task 3: Create Approval Service** - `064354f` (feat)
4. **Task 4: Add Approval Schema** - `064354f` (feat)
5. **Task 5: Add Approval Controller Methods** - `064354f` (feat)
6. **Task 6: Add Approval Routes** - `064354f` (feat)
7. **Task 7: Run Migration** - `064354f` (feat)

## Files Created/Modified

**Created:**
- `backend/src/modules/automotive/trade-in/trade-in-approval.service.ts` - Approval workflow service with threshold checking, manager routing, approve/reject methods
- `backend/prisma/migrations/manual_add_trade_in_approval.sql` - Idempotent migration SQL for ApprovalStatus enum and trade_in_approvals table

**Modified:**
- `backend/prisma/schema.prisma` - Added ApprovalStatus enum, TradeInApproval model, 6 NotificationType values, approvals relation to TradeIn
- `backend/src/modules/automotive/trade-in/trade-in.controller.ts` - Added requestApproval, approve, reject handler methods
- `backend/src/modules/automotive/trade-in/trade-in.routes.ts` - Added POST /:id/request-approval, /:id/approve, /:id/reject routes
- `backend/src/modules/automotive/trade-in/trade-in.schema.ts` - Added approveTradeInSchema, rejectTradeInSchema with Zod validation
- `backend/src/modules/notifications/notification-events.ts` - Added 6 trade-in event types with preference field mappings

## Decisions Made

**1. Manual migration approach for shadow DB issues**
- Encountered shadow database error with `prisma migrate dev`
- Created manual migration with idempotent SQL (DO blocks, IF NOT EXISTS)
- Executed via custom script with split statements for Prisma compatibility
- Marked migration in `_prisma_migrations` table
- Follows established pattern from decision 20.13

**2. Dual manager identification strategy**
- Branch-level: `BranchStaff.branchRole = 'MANAGER'` for branch-specific approvals
- Corporate-level: `TenantUser.role.name IN ['Admin', 'Sales Manager']` for any branch
- Combines both sets with Set deduplication
- Enables both local branch managers and central corporate oversight

**3. Auto-approval for below-threshold values**
- If offeredValue < threshold: immediately set status='APPROVED', return without creating approval record
- Reduces database clutter for routine transactions
- Threshold configurable per tenant via `Tenant.settings.automotive.tradeInApprovalThreshold`
- Default: R50,000

**4. Notification preference mapping**
- `trade_in_approval_requested` → `tradeInApprovals` (separate opt-in for approval notifications)
- All other trade-in events → `tradeInUpdates` (general trade-in activity)
- Allows managers to opt out of approval notifications separately from general updates

**5. ApprovalStatus as separate enum**
- Created new `ApprovalStatus` enum instead of reusing `TradeInStatus`
- Represents approval record lifecycle (PENDING → APPROVED/REJECTED)
- TradeIn.status represents trade-in workflow (PENDING → APPRAISED → PENDING_APPROVAL → APPROVED → COMPLETED)
- Two different state machines, cleaner separation

## Deviations from Plan

**1. [Rule 3 - Blocking] Fixed BranchStaff relation query**
- **Found during:** Task 3 (Create Approval Service)
- **Issue:** Original plan used `TenantUser.branchStaff.role` but BranchStaff relates to User, not TenantUser, and field is `branchRole` not `role`
- **Fix:** Rewrote manager queries to check `BranchStaff.branchRole='MANAGER'` directly via User relation, then check `TenantUser.role.name` separately
- **Files modified:** `backend/src/modules/automotive/trade-in/trade-in-approval.service.ts` (getApprovalManagers, isApprovalManager methods)
- **Verification:** TypeScript compilation succeeded, Prisma types validated
- **Committed in:** `064354f` (part of Task 3)

**2. [Rule 3 - Blocking] Manual migration for shadow DB**
- **Found during:** Task 7 (Run Migration)
- **Issue:** `prisma migrate dev` failed with "Migration failed to apply cleanly to shadow database" (missing conversations table)
- **Fix:** Created manual migration SQL file with idempotent statements, executed via custom script with split statements
- **Files modified:** Created `backend/prisma/migrations/manual_add_trade_in_approval.sql`
- **Verification:** Migration executed successfully, Prisma Client generated with ApprovalStatus enum
- **Committed in:** `064354f` (part of Task 7)

---

**Total deviations:** 2 auto-fixed (2 blocking)
**Impact on plan:** Both fixes required to unblock execution. Schema relation fix ensures correct manager identification. Manual migration required due to existing shadow DB state. No scope changes.

## Issues Encountered

**Shadow database state mismatch**
- Existing migration `20251226_add_chatwoot_integration` references tables not in shadow DB
- Resolved by using manual migration pattern (established in Phase 20.13)
- Future migrations may require same approach until baseline migration created

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

**Ready for Phase 03-04 (Inventory Conversion):**
- Approval workflow complete with APPROVED status transition point
- TradeIn.convertedVehicleId field already exists for 1:1 conversion tracking
- Notification system ready for `trade_in_converted` events

**Ready for Phase 03-06 (Trade-In Pages):**
- API endpoints available for frontend approval flows
- Notification events ready for real-time approval updates
- Manager permission checking integrated

**Configuration needed:**
- Tenants should set `settings.automotive.tradeInApprovalThreshold` (defaults to 50000)
- User preferences should include `tradeInApprovals` and `tradeInUpdates` fields

---
*Phase: 03-trade-in-processing*
*Completed: 2026-01-22*
