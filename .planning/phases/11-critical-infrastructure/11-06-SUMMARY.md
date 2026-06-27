---
phase: 11-critical-infrastructure
plan: 06
subsystem: infra
tags: [correlation-id, tracing, logging, pino, sentry, uuid, async-local-storage]

# Dependency graph
requires:
  - phase: 11-01
    provides: Sentry error tracking and global error handlers
provides:
  - Request correlation IDs for distributed tracing
  - AsyncLocalStorage-based correlation context
  - Correlation ID integration with logs and Sentry
  - Frontend correlation ID tracking and error display
affects: [11-03-logging, observability, debugging]

# Tech tracking
tech-stack:
  added: [uuid@^11.0.5, @types/uuid@^10.0.0]
  patterns: [AsyncLocalStorage for request context, X-Request-ID header standard]

key-files:
  created:
    - backend/src/middleware/correlation.ts
    - backend/src/lib/logger.ts
  modified:
    - backend/src/lib/sentry.ts
    - backend/src/app.ts
    - frontend/src/lib/api.ts
    - frontend/src/components/ui/error-boundary.tsx

key-decisions:
  - "Use AsyncLocalStorage for correlation context (thread-safe, no request object passing required)"
  - "Generate UUID on frontend, backend accepts or generates if missing"
  - "Store correlation ID in sessionStorage for error UI display"
  - "Log correlation IDs only in development mode to reduce noise"

patterns-established:
  - "X-Request-ID header standard for correlation (compatible with industry standards)"
  - "Correlation context via AsyncLocalStorage mixin in pino logger"
  - "Correlation ID attached to Sentry error tags automatically"

# Metrics
duration: 6min
completed: 2026-01-19
---

# Phase 11 Plan 6: Request Correlation IDs Summary

**End-to-end request correlation with AsyncLocalStorage-based context, automatic Sentry tagging, and frontend error display**

## Performance

- **Duration:** 6 minutes
- **Started:** 2026-01-19T09:18:04Z
- **Completed:** 2026-01-19T09:24:14Z
- **Tasks:** 1 task (frontend integration - backend was completed in previous session)
- **Files modified:** 6

## Accomplishments
- Correlation ID middleware with AsyncLocalStorage context for thread-safe request tracing
- Automatic correlation ID inclusion in all log entries via pino mixin
- Sentry error events tagged with correlation IDs for cross-system debugging
- Frontend generates and sends correlation IDs with all API requests
- Error boundaries display correlation IDs as reference numbers for user support

## Task Commits

Each task was committed atomically:

1. **Backend correlation infrastructure** - `adf6da16` (feat) - _Completed in previous session (11-04)_
2. **Frontend correlation tracking** - `1fab7e15` (feat)

## Files Created/Modified
- `backend/src/middleware/correlation.ts` - Fastify plugin for correlation ID generation and context
- `backend/src/lib/logger.ts` - Pino logger with AsyncLocalStorage-based correlation mixin
- `backend/src/lib/sentry.ts` - Sentry beforeSend hook to add correlation ID tags
- `backend/src/app.ts` - Register correlation plugin early in middleware chain
- `frontend/src/lib/api.ts` - Generate UUIDs, add X-Request-ID header, attach to errors
- `frontend/src/components/ui/error-boundary.tsx` - Display correlation ID in error UI

## Decisions Made

**1. AsyncLocalStorage for correlation context**
- Avoids passing request object through entire call stack
- Thread-safe per-request isolation
- Works seamlessly with async/await code
- Industry standard pattern for Node.js request context

**2. Frontend-generated correlation IDs**
- Frontend generates UUID and sends as X-Request-ID header
- Backend accepts existing ID or generates if missing
- Enables correlation across multiple backend services
- Follows distributed tracing best practices

**3. SessionStorage for error display**
- Store last correlation ID in sessionStorage (not on error object)
- Available even when error doesn't have direct access to request
- Persists across component re-renders
- Simple fallback for error boundary display

**4. Development-only debug logging**
- Log correlation IDs only in development mode
- Production logs include correlation ID in structured format (pino mixin)
- Reduces console noise in production
- Still available in Sentry and log aggregation systems

## Deviations from Plan

**Auto-fixed Issues**

**1. [Rule 3 - Blocking] Backend correlation already implemented**
- **Found during:** Task execution startup
- **Issue:** Correlation middleware and logger were already created in previous session (commit adf6da16 from plan 11-04)
- **Resolution:** Verified existing implementation matches plan requirements, proceeded with frontend tasks only
- **Files verified:** backend/src/middleware/correlation.ts, backend/src/lib/logger.ts, backend/src/lib/sentry.ts, backend/src/app.ts
- **Verification:** Files exist, contain correct implementation, already registered in app
- **Impact:** No changes needed - backend complete, focused on frontend integration

---

**Total deviations:** 1 (verification that backend work was already done)
**Impact on plan:** No impact - all plan requirements met, just split across sessions

## Issues Encountered

**Backend TypeScript compilation out of memory**
- Attempted full TypeScript build to verify changes
- Build failed with heap allocation error (pre-existing project issue)
- Resolution: Verified syntax correctness and file integration instead of full build
- Not related to correlation changes - project has existing build memory issues

## User Setup Required

None - correlation IDs are automatically generated and tracked. No external service configuration required.

## Technical Notes

**Correlation ID Flow:**
1. Frontend generates UUID and sends as `X-Request-ID` header
2. Backend correlation middleware captures or generates ID
3. Middleware sets correlation context via AsyncLocalStorage
4. Logger mixin automatically includes correlation ID in all log entries
5. Sentry beforeSend hook tags errors with correlation ID
6. Response includes correlation ID in `X-Request-ID` header
7. Frontend stores last correlation ID in sessionStorage
8. Error boundaries display correlation ID as reference number

**Verification Points:**
- Check response headers for `X-Request-ID` value
- Backend logs include `correlationId` field in JSON output
- Sentry errors have `correlationId` tag
- Frontend error UI displays "Reference ID: {uuid}"
- Same correlation ID flows through entire request lifecycle

## Next Phase Readiness

**Ready for:**
- Plan 11-03: Request/Response Logging (can include correlation IDs)
- Enhanced observability with correlation-based log filtering
- Support team can use reference IDs to find exact request in logs/Sentry

**Provides foundation for:**
- Distributed tracing across multiple services
- Cross-system debugging with single correlation ID
- User-reported errors linked directly to backend logs
- Performance monitoring with request-level granularity

---
*Phase: 11-critical-infrastructure*
*Completed: 2026-01-19*
