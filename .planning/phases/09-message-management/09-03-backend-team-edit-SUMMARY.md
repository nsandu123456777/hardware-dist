---
phase: 09-message-management
plan: 03
subsystem: api
tags: [team-channels, websocket, message-edit, fastify]

# Dependency graph
requires:
  - phase: 09-01
    provides: editedAt field on team_channel_messages table
  - phase: 08
    provides: Team channel messaging infrastructure
provides:
  - Message edit API with 15-minute time window
  - canEdit flag on message responses for UI state
  - editedAt timestamp for edit indicator
  - channel_message_edited WebSocket event
affects: [09-06-frontend-team-edit]

# Tech tracking
tech-stack:
  added: []
  patterns: [time-based edit window, permission-based editing, WebSocket edit sync]

key-files:
  created: []
  modified:
    - backend/src/modules/team-channels/team-channel.service.ts
    - backend/src/modules/team-channels/team-channel.controller.ts
    - backend/src/modules/team-channels/team-channel.routes.ts

key-decisions:
  - "15-minute edit window enforced at service layer (not database constraint)"
  - "Only sender can edit, owner/admin cannot edit others' messages"
  - "canEdit flag calculated per-request with current time for accurate UI state"
  - "editedAt timestamp separate from updatedAt (only set on explicit edits)"
  - "Cannot edit deleted messages (validation check)"

patterns-established:
  - "Time-based permission pattern: calculate eligibility based on current time vs creation time"
  - "Transform message with optional currentUserId parameter for permission calculation"
  - "WebSocket event emission after state change for real-time sync"

# Metrics
duration: 3min
completed: 2026-01-18
---

# Phase 09 Plan 03: Backend Team Channel Edit API Summary

**Team channel message edit API with 15-minute time window, sender-only permissions, and real-time WebSocket sync**

## Performance

- **Duration:** 3 min
- **Started:** 2026-01-18T20:21:31Z
- **Completed:** 2026-01-18T20:24:10Z
- **Tasks:** 6 (combined into 3 commits)
- **Files modified:** 3

## Accomplishments
- Message edit endpoint with time-based validation (15-minute window)
- canEdit flag on message responses for UI to show/hide edit button
- editedAt timestamp for "edited" indicator display
- WebSocket event for real-time edit sync across clients
- Sender-only permission (owner/admin cannot edit others' messages)

## Task Commits

Each logical unit was committed atomically:

1. **Tasks 1-3: Service layer edit functionality** - `b009a79d` (feat)
   - editMessage method with time validation
   - canEditMessage helper for permission checks
   - transformMessage updated with editedAt and canEdit fields

2. **Task 4: Controller endpoint** - `815f7f48` (feat)
   - PUT endpoint with validation
   - Error handling for permission/time/deleted states

3. **Task 5: Route registration** - `2540283b` (feat)
   - PUT /:channelId/messages/:messageId route

## Files Created/Modified
- `backend/src/modules/team-channels/team-channel.service.ts` - editMessage method, canEditMessage helper, transformMessage update
- `backend/src/modules/team-channels/team-channel.controller.ts` - editMessage endpoint handler
- `backend/src/modules/team-channels/team-channel.routes.ts` - PUT route for edit

## Decisions Made

**1. 15-minute edit window enforced at service layer**
- Rationale: Flexible, can be changed without migration. Database constraint would be rigid.

**2. Only sender can edit (not owner/admin)**
- Rationale: Editing changes message content/intent. Only author should modify their words. Owner/admin can delete but not edit.

**3. canEdit flag calculated per-request**
- Rationale: Time-based permission changes over time. Calculate with current time for accurate UI state.

**4. editedAt separate from updatedAt**
- Rationale: updatedAt changes on any update. editedAt only set on explicit user edits for indicator accuracy.

**5. Cannot edit deleted messages**
- Rationale: Soft-deleted messages are tombstones. Editing would resurrect them unexpectedly.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Backend edit API complete
- Ready for frontend implementation (Plan 09-06)
- WebSocket event defined for real-time updates
- All permission and time validations in place

---
*Phase: 09-message-management*
*Completed: 2026-01-18*
