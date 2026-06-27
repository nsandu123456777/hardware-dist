---
phase: 07-email-sender-control
plan: 04
subsystem: ui
tags: [react, email, inbox, composer, tanstack-query]

# Dependency graph
requires:
  - phase: 07-02
    provides: "API endpoints for email connections and available channels"
provides:
  - "From dropdown selector in email composer with connection priority logic"
  - "Dynamic channel selection in compose dialog (fetched from API)"
  - "Email connection state management through send flow"
affects: [07-05-tests, future-email-features]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Connection selection priority: reply > personal > default > first"
    - "Conditional UI rendering based on connection count (hide when single)"
    - "Dynamic channel loading from API instead of hardcoded"

key-files:
  created: []
  modified:
    - frontend/src/hooks/api/useInbox.ts
    - frontend/src/pages/Inbox.tsx
    - frontend/src/components/inbox/ConversationDetail/MessageComposer.tsx
    - frontend/src/components/inbox/ConversationDetail/ConversationDetail.tsx
    - backend/src/modules/inbox/inbox.schema.ts
    - backend/src/modules/inbox/inbox.service.ts

key-decisions:
  - "From selector in tab row (right-aligned) for compact layout"
  - "Default priority: reply > personal > default > first"
  - "Me badge for personal, Default badge for tenant default"
  - "Connection ID stored on conversation when changed (persists choice)"
  - "From selector hidden when only one connection (no choice needed)"

patterns-established:
  - "useAvailableChannels hook for dynamic channel fetching"
  - "Email connection props passed through conversation detail to composer"
  - "Spread operator for conditional conversation updates in Prisma"

# Metrics
duration: 4min
completed: 2026-01-18
---

# Phase 07 Plan 04: Frontend - Composer From Dropdown and Dynamic Channels Summary

**From selector with smart defaults in email composer, dynamic channel loading in compose dialog**

## Performance

- **Duration:** 4 minutes
- **Started:** 2026-01-18T16:24:31Z
- **Completed:** 2026-01-18T16:29:17Z
- **Tasks:** 5
- **Files modified:** 6

## Accomplishments
- Email composer now shows From dropdown when multiple email connections exist
- Reply defaults to same connection that received the email
- New conversations default to personal > default > first available connection
- Compose dialog loads available channels dynamically from API (not hardcoded)
- Selected email connection persists on conversation for subsequent replies

## Task Commits

Each task was committed atomically:

1. **Task 1: Add useAvailableChannels hook and update types** - `1a99ba0e` (feat)
2. **Task 2: Update compose dialog to use dynamic channels** - `c60c47b7` (feat)
3. **Task 3: Add From selector to MessageComposer** - `64fd50d2` (feat)
4. **Task 4: Wire email connections through ConversationDetail** - `45645f4c` (feat)
5. **Task 5: Add emailConnectionId support to backend** - `2c5cd67d` (feat)

## Files Created/Modified
- `frontend/src/hooks/api/useInbox.ts` - Added useAvailableChannels hook, InboxEmailConnection.isPersonal field, CreateMessageData.emailConnectionId field
- `frontend/src/pages/Inbox.tsx` - Replaced hardcoded channel options with dynamic API-loaded channels using ChannelIcon component
- `frontend/src/components/inbox/ConversationDetail/MessageComposer.tsx` - Added From selector with connection priority logic, passes emailConnectionId to onSend
- `frontend/src/components/inbox/ConversationDetail/ConversationDetail.tsx` - Fetches email connections, passes to composer with conversation's current connection
- `backend/src/modules/inbox/inbox.schema.ts` - Added emailConnectionId to createMessageSchema
- `backend/src/modules/inbox/inbox.service.ts` - Updates conversation.emailConnectionId when specified during send (email channel only)

## Decisions Made

**D-07-04-01:** From selector in tab row (right-aligned) for compact layout
- Keeps sender selection visible but not obtrusive
- Consistent with reply/private note tabs

**D-07-04-02:** Default priority: reply > personal > default > first
- Most intuitive UX: reply from same connection user received from
- Falls back to personal (user's own email) when starting new conversation
- Then tenant default, then first available

**D-07-04-03:** "Me" badge for personal, "Default" badge for tenant default
- Clear visual distinction between personal and shared connections
- Helps users understand which connections are theirs vs team-wide

**D-07-04-04:** Connection ID stored on conversation when changed (persists choice)
- Once user selects a different sender, that choice is remembered
- Subsequent replies use the selected connection automatically

**D-07-04-05:** From selector hidden when only one connection (no choice needed)
- Reduces UI clutter when there's nothing to choose
- Only shows when user actually has sender options

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None

## Next Phase Readiness

- From selector complete and functional
- Dynamic channel loading working
- Email connection persistence implemented
- Ready for 07-05 (comprehensive tests for entire email sender control flow)

---
*Phase: 07-email-sender-control*
*Completed: 2026-01-18*
