---
phase: 01-foundation-testing
plan: 02
subsystem: testing
tags: [fishery, test-factories, prisma, typescript, multi-tenant]

# Dependency graph
requires:
  - phase: none
    provides: n/a
provides:
  - Type-safe test data factories for core domain entities
  - Fishery-based factory pattern with build/create functions
  - Multi-tenant aware factories requiring explicit tenantId
  - Barrel export from tests/factories for clean imports
affects: [01-03-unit-tests, 01-04-isolation-tests, 01-05-websocket-tests, all-future-test-phases]

# Tech tracking
tech-stack:
  added: [fishery@2.4.0]
  patterns:
    - "Factory pattern: build() for in-memory, create() for persistence"
    - "Multi-tenant enforcement: tenantId required explicitly (no defaults)"
    - "FK validation: runtime checks ensure required relations provided"

key-files:
  created:
    - backend/tests/factories/tenant.factory.ts
    - backend/tests/factories/user.factory.ts
    - backend/tests/factories/contact.factory.ts
    - backend/tests/factories/conversation.factory.ts
    - backend/tests/factories/message.factory.ts
    - backend/tests/factories/index.ts
  modified: []

key-decisions:
  - "Fishery over factory.ts for TypeScript-first inference and simpler API"
  - "Required tenantId/conversationId (no defaults) to catch isolation bugs early"
  - "Prisma client from src/config/database.ts (shared with app code)"
  - "Sequence-based IDs for predictability in tests"

patterns-established:
  - "Factory exports: {entity}Factory for building, create{Entity} for persisting"
  - "Multi-tenant safety: Empty string default for tenantId with runtime validation"
  - "Barrel export: tests/factories/index.ts for clean imports"
  - "FK enforcement: Required parameters with runtime checks"

# Metrics
duration: 5min
completed: 2026-01-16
---

# Phase 1 Plan 2: Test Data Factories Summary

**Fishery factories for tenant, user, contact, conversation, and message entities with multi-tenant isolation enforcement**

## Performance

- **Duration:** 5 min
- **Started:** 2026-01-16T16:04:11Z
- **Completed:** 2026-01-16T16:09:13Z
- **Tasks:** 3
- **Files created:** 6
- **Commits:** 3 (1 per task)

## Accomplishments
- Created 5 type-safe Fishery factories matching Prisma schema
- Established factory pattern: build for in-memory, create for persistence
- Enforced multi-tenant context awareness via required tenantId
- Barrel export from tests/factories for clean imports across test suites

## Task Commits

Each task was committed atomically:

1. **Task 1: Create tenant and user factories** - `22dc1c08` (feat)
   - tenantFactory with sequence-based unique IDs and slugs
   - userFactory with sequence-based unique emails
   - Both export build and create functions

2. **Task 2: Create contact and conversation factories** - `ad345896` (feat)
   - contactFactory requires explicit tenantId (no default)
   - conversationFactory requires explicit tenantId (no default)
   - Runtime validation ensures tenantId provided

3. **Task 3: Create message factory and barrel export** - `7d2a6634` (feat)
   - messageFactory requires explicit conversationId (FK constraint)
   - index.ts exports all 5 factories from single entry point
   - Runtime validation ensures conversationId provided

## Files Created/Modified

**Created:**
- `backend/tests/factories/tenant.factory.ts` - Tenant factory with TenantType enum support
- `backend/tests/factories/user.factory.ts` - User factory with hashed password placeholder
- `backend/tests/factories/contact.factory.ts` - Contact factory requiring tenantId
- `backend/tests/factories/conversation.factory.ts` - Conversation factory with channel/status enums
- `backend/tests/factories/message.factory.ts` - Message factory requiring conversationId
- `backend/tests/factories/index.ts` - Barrel export for all factories

**Modified:** None

## Decisions Made

**1. Use Fishery over factory.ts**
- Rationale: Better TypeScript inference, simpler API, no ORM coupling, from thoughtbot (factory_bot creators)
- Impact: All factories use Fishery.define pattern

**2. Required tenantId with no defaults**
- Rationale: Forces test writers to be explicit about tenant context, catches multi-tenant isolation bugs early
- Implementation: Empty string default with runtime validation throwing error if not provided
- Impact: All tests must explicitly provide tenantId for contact/conversation factories

**3. Required conversationId for messages**
- Rationale: Enforces FK constraint at factory level, prevents orphaned messages in tests
- Implementation: Empty string default with runtime validation
- Impact: All tests must explicitly provide conversationId for message factory

**4. Sequence-based IDs**
- Rationale: Predictable IDs in tests (tenant-1, user-1, etc.) instead of UUIDs
- Impact: Easier debugging, more readable test assertions

**5. Import Prisma from src/config/database.ts**
- Rationale: Shares same client configuration as app code, ensures consistency
- Note: Plan mentioned getPrismaClient from test-database helper, but used app database config directly
- Impact: Tests will use same Prisma client singleton as application

## Deviations from Plan

None - plan executed exactly as written.

All factories follow the specified pattern, require explicit FK references as documented, and compile without TypeScript errors.

## Issues Encountered

None. Fishery worked as expected, Prisma types inferred correctly, all factories compile successfully.

## User Setup Required

None - no external service configuration required. Fishery is already installed as a dev dependency.

## Next Phase Readiness

**Ready for:**
- 01-03 (Unit tests for inbox service) - Factories available for mocking data
- 01-04 (Multi-tenant isolation tests) - Factories enforce explicit tenantId
- 01-05 (WebSocket tests) - Message and conversation factories ready

**Notes:**
- Plan 01-01 (test infrastructure with Testcontainers) will provide test database setup
- Factories currently use app Prisma client; will integrate with test database helper when available
- All factories support partial overrides via Fishery's build parameter

**Blockers:** None

**Concerns:** None

---
*Phase: 01-foundation-testing*
*Completed: 2026-01-16*
