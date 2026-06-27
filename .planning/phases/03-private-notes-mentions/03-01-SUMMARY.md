---
phase: 03-private-notes-mentions
plan: 01
subsystem: inbox
tags: [prisma, messages, private-notes, security]

# Dependency graph
requires:
  - phase: 02-core-assignment
    provides: inbox message creation and external sync infrastructure
provides:
  - isPrivate field on Message model for private note functionality
  - External sync blocking for private messages (security-critical)
  - Schema validation for isPrivate flag
affects: [03-02-mention-notifications, 03-03-mention-ui, 03-04-tests]

# Tech tracking
tech-stack:
  added: []
  patterns: [security-gate-pattern-for-external-sync]

key-files:
  created:
    - backend/prisma/migrations/20260117_add_message_is_private/migration.sql
    - backend/prisma/migrations/20260117_add_message_is_private/down.sql
  modified:
    - backend/prisma/schema.prisma
    - backend/src/modules/inbox/inbox.schema.ts
    - backend/src/modules/inbox/inbox.service.ts

key-decisions:
  - "Private note security gate: wrap all external provider sync (Chatwoot, email) in !isPrivate check"
  - "Default false for isPrivate field to preserve existing behavior"
  - "Internal channel messages unaffected by isPrivate flag (no external sync anyway)"

patterns-established:
  - "Security-critical gates use SECURITY comment prefix for visibility"
  - "External sync logic consolidated in single conditional block"

# Metrics
duration: 4.4min
completed: 2026-01-17
---

# Phase 3 Plan 01: Private Notes Backend Summary

**Message isPrivate field with external sync blocking - private notes stay internal, never sent to Chatwoot or email**

## Performance

- **Duration:** 4.4 min
- **Started:** 2026-01-17T09:20:08Z
- **Completed:** 2026-01-17T09:24:34Z
- **Tasks:** 5
- **Files modified:** 5

## Accomplishments
- Added isPrivate boolean field to Message model with database migration
- Blocked external sync (Chatwoot and email) for private messages
- Schema validation allows frontend to mark messages as private
- Internal channel messages continue to work normally

## Task Commits

Each task was committed atomically:

1. **Task 1: Add isPrivate field to Prisma schema** - `6beb6499` (feat)
2. **Task 2: Create database migration** - `6e95414b` (feat)
3. **Task 3: Add isPrivate to CreateMessageInput schema** - `4bc703a2` (feat)
4. **Task 4: Update sendMessage to persist isPrivate** - `c853d8ec` (feat)
5. **Task 5: Block external sync for private notes** - `6f986da3` (feat)

## Files Created/Modified

**Created:**
- `backend/prisma/migrations/20260117_add_message_is_private/migration.sql` - Database migration adding is_private column
- `backend/prisma/migrations/20260117_add_message_is_private/down.sql` - Rollback migration for safe reversal

**Modified:**
- `backend/prisma/schema.prisma` - Added isPrivate Boolean field to Message model
- `backend/src/modules/inbox/inbox.schema.ts` - Added isPrivate validation to createMessageSchema
- `backend/src/modules/inbox/inbox.service.ts` - Persist isPrivate field, block external sync for private notes

## Decisions Made

1. **Security gate placement:** Wrapped Chatwoot and email sending logic in `if (!isPrivate)` check rather than adding per-provider checks - consolidates security logic in one place
2. **Internal channel behavior:** Changed `else if` to `if` for internal channel logic to ensure internal messages work regardless of isPrivate flag (no external sync needed anyway)
3. **Default value:** Set default to false to preserve existing behavior - all existing messages are public by default
4. **Manual migration creation:** Created migration SQL files manually instead of using `prisma migrate dev` due to production database being unreachable in dev environment

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Generated Prisma client to update TypeScript types**
- **Found during:** Task 5 (TypeScript verification)
- **Issue:** TypeScript compilation failed - isPrivate field didn't exist in Prisma client types
- **Fix:** Ran `npx prisma generate` to regenerate client with new Message model schema
- **Files modified:** node_modules/@prisma/client (generated files)
- **Verification:** `npx tsc --noEmit` passed without errors
- **Committed in:** 6f986da3 (Task 5 commit)

**2. [Rule 3 - Blocking] Manual migration file creation**
- **Found during:** Task 2 (Creating database migration)
- **Issue:** `npx prisma migrate dev` failed - cannot connect to production database from dev environment
- **Fix:** Created migration SQL files manually following existing migration patterns, including down.sql for rollback capability
- **Files modified:** backend/prisma/migrations/20260117_add_message_is_private/
- **Verification:** SQL syntax follows existing migration patterns, includes rollback file
- **Committed in:** 6e95414b (Task 2 commit)

---

**Total deviations:** 2 auto-fixed (2 blocking)
**Impact on plan:** Both fixes necessary to complete tasks. Manual migration creation is established pattern from Phase 1. No scope creep.

## Issues Encountered

None - all tasks executed smoothly. Migration creation workaround already established in prior phases.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

**Ready for next wave:**
- Backend foundation for private notes complete
- isPrivate field available for frontend UI (Plan 03-03)
- External sync blocking ensures security compliance
- Migration ready for deployment

**No blockers.**

**Note for Plan 03-02 (Mention notifications):** The @mention notification logic should respect isPrivate flag - private notes with mentions should still notify mentioned users internally, but not trigger any external notifications.

---
*Phase: 03-private-notes-mentions*
*Completed: 2026-01-17*
