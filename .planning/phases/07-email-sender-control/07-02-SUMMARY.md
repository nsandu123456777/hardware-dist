---
phase: 07-email-sender-control
plan: 02
subsystem: api
tags: [email, oauth, permissions, filtering, channels]

# Dependency graph
requires:
  - phase: 07-01
    provides: userId field on EmailConnection for personal vs shared emails
provides:
  - Email connection filtering API (personal + shared per user)
  - Available channels endpoint for compose dialog
  - Send permission validation for personal email connections
  - OAuth metadata passing for isPersonal flag
affects: [07-03, 07-04, 07-05]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - Personal connection filtering (OR clause with userId null or current user)
    - OAuth metadata JSONB field for passing context through callbacks
    - Send permission validation before email operations

key-files:
  created:
    - backend/prisma/migrations/20260118_oauth_state_metadata/migration.sql
    - backend/prisma/migrations/20260118_oauth_state_metadata/down.sql
  modified:
    - backend/src/modules/email/email.routes.ts
    - backend/src/modules/inbox/inbox.routes.ts
    - backend/src/modules/inbox/inbox.controller.ts
    - backend/src/modules/inbox/email-bridge.service.ts
    - backend/prisma/schema.prisma

key-decisions:
  - "D-07-02-01: Personal connections sort first in list (most relevant to user)"
  - "D-07-02-02: Available channels endpoint combines internal, email, and Chatwoot sources"
  - "D-07-02-03: Send validation returns descriptive error messages for debugging"
  - "D-07-02-04: OAuth metadata stores isPersonal for callback to use"

patterns-established:
  - "Connection filtering pattern: OR [{ userId: null }, { userId: currentUser }]"
  - "Validation before send: check personal connection ownership"
  - "OAuth state metadata: JSONB field for passing additional context"

# Metrics
duration: 4min
completed: 2026-01-18
---

# Phase 07 Plan 02: Email Connection Filtering and Available Channels Summary

**Email connection APIs filter by user permissions (personal + shared), validate send authorization, and provide available channels for compose dialog**

## Performance

- **Duration:** 4 min
- **Started:** 2026-01-18T16:17:16Z
- **Completed:** 2026-01-18T16:21:21Z
- **Tasks:** 4
- **Files modified:** 6

## Accomplishments
- Email connections API now returns user's personal + tenant shared connections only
- Available channels endpoint lists internal, email (if connections exist), and active Chatwoot channels
- Send permission validation prevents users from sending from another user's personal email
- OAuth flow passes isPersonal flag through metadata for proper userId assignment

## Task Commits

Each task was committed atomically:

1. **Task 1: Update Email Connection Filtering** - `d33c34c5` (feat)
   - GET /email/connections filters by userId (personal + shared)
   - Added isPersonal field to response
   - Personal connections sorted first

2. **Task 2: Add Available Channels Endpoint** - `d8c16f47` (feat)
   - GET /inbox/available-channels returns all composable channels
   - Email shown only if user has accessible connections
   - Includes channel icons for UI

3. **Task 3: Add Send Permission Validation** - `52faa1ba` (feat)
   - validateSendPermission checks connection ownership
   - Personal connections only usable by owner
   - Fallback connection selection respects permissions

4. **Task 4: Add isPersonal to Connection Creation** - `56ed6b2d` (feat)
   - IMAP creation accepts isPersonal flag
   - OAuth flow stores/retrieves isPersonal via metadata
   - Added metadata JSONB column to oauth_states

## Files Created/Modified

**Created:**
- `backend/prisma/migrations/20260118_oauth_state_metadata/migration.sql` - Add metadata column to oauth_states
- `backend/prisma/migrations/20260118_oauth_state_metadata/down.sql` - Rollback migration

**Modified:**
- `backend/src/modules/email/email.routes.ts` - Connection filtering, IMAP isPersonal, OAuth metadata handling
- `backend/src/modules/inbox/inbox.routes.ts` - Available channels route
- `backend/src/modules/inbox/inbox.controller.ts` - Available channels controller method
- `backend/src/modules/inbox/email-bridge.service.ts` - Send validation, connection filtering
- `backend/prisma/schema.prisma` - Added metadata field to OAuthState model

## Decisions Made

- **Personal connections sort first** - Most relevant to user, followed by shared connections
- **Available channels endpoint design** - Single endpoint combines all channel sources (internal, email, Chatwoot)
- **Descriptive error messages** - Send validation returns specific errors for easier debugging
- **OAuth metadata pattern** - Use JSONB metadata field for passing context through OAuth flow

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None - all tasks completed without issues.

## Next Phase Readiness

- Backend APIs complete and ready for UI integration
- 07-03 (Settings UI) can now call GET /email/connections to show personal/shared indicators
- 07-04 (Composer From dropdown) can call GET /inbox/available-channels for channel selection
- 07-05 (Tests) can validate connection filtering and send permission logic

---
*Phase: 07-email-sender-control*
*Completed: 2026-01-18*
