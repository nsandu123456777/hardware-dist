---
phase: 16-contact-group-table-alignment
plan: 01
subsystem: ui
tags: [react, typescript, column-visibility, table, contacts, financial-metrics]

# Dependency graph
requires:
  - phase: 15-contact-financial-metrics
    provides: Financial metric fields on Contact model (totalRevenue, outstandingBalance, etc.)
provides:
  - ContactGroupDetail table with full column set matching Contacts.tsx
  - Independent column visibility per contact group
  - Backend API returns all contact fields for group members
  - Standardized formatCurrency imports across all contact views
affects: [contact-ui, group-management, financial-reporting]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Per-entity column visibility using unique tableKey (contact_group_${id})"
    - "Responsive column breakpoints (md:, lg:, xl:)"
    - "Conditional column rendering with isColumnVisible()"

key-files:
  created: []
  modified:
    - frontend/src/pages/ContactGroupDetail.tsx
    - frontend/src/types/api.ts
    - backend/src/modules/contact-groups/contact-group.service.ts
    - frontend/src/pages/ContactDetail.tsx

key-decisions:
  - "Each contact group has independent column visibility via unique tableKey: contact_group_${id}"
  - "Backend API must return all contact fields to support frontend column display"
  - "Standardize on @/lib/currency formatCurrency (null-safe, ZAR formatting)"

patterns-established:
  - "Email consent badge: three states (Yes=green, DNE=red, No=gray)"
  - "Outstanding balance in orange when > 0 for visual priority"
  - "Tags with overflow handling (+N more badge)"
  - "Financial columns right-aligned with formatCurrency()"

# Metrics
duration: 9min
completed: 2026-01-19
---

# Phase 16 Plan 01: ContactGroupDetail Table Alignment Summary

**ContactGroupDetail table now shows all 15 columns from Contacts.tsx with per-group column visibility and financial metrics**

## Performance

- **Duration:** 9m 45s
- **Started:** 2026-01-19T20:29:26Z
- **Completed:** 2026-01-19T20:39:11Z
- **Tasks:** 4
- **Files modified:** 4

## Accomplishments
- ContactGroupDetail table aligned with Contacts.tsx column set (15 columns total)
- Independent column visibility per group using unique tableKey (contact_group_${id})
- Backend API updated to return all contact fields including financial metrics
- Standardized formatCurrency import across all contact views

## Task Commits

Each task was committed atomically:

1. **Task 1: Add column configuration and visibility hook to ContactGroupDetail** - `2bfa8e18` (feat)
2. **Task 2: Add ColumnVisibilityMenu to header and replace static table headers** - `ef818a0c` (feat)
3. **Task 3: Replace static table cells with full column set matching Contacts.tsx** - `450afd07` (feat)
4. **Task 4: Fix ContactDetail.tsx formatCurrency import** - `25c33c63` (fix)

## Files Created/Modified

### Frontend
- `frontend/src/pages/ContactGroupDetail.tsx` - Added 15-column table with column visibility, financial metrics, email consent badges, lifecycle stages, tags, and responsive breakpoints
- `frontend/src/types/api.ts` - Extended ContactGroupMember interface to include all contact fields (phone, financial metrics, lifecycle, tags, owner)
- `frontend/src/pages/ContactDetail.tsx` - Fixed formatCurrency import to use @/lib/currency

### Backend
- `backend/src/modules/contact-groups/contact-group.service.ts` - Updated both smart and static group queries to select all contact fields needed for display

## Decisions Made

1. **Per-group column visibility**: Each contact group has independent column visibility using unique tableKey `contact_group_${id}` to allow different column preferences per group
2. **Backend API expansion**: Applied Rule 2 (Auto-add missing critical functionality) to extend backend API to return all contact fields - frontend cannot display columns if backend doesn't provide the data
3. **Standardized formatCurrency**: All contact views now use @/lib/currency formatCurrency (null-safe, returns '—' for null/undefined, consistent ZAR formatting)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing Critical Functionality] Extended backend API to return all contact fields**
- **Found during:** Task 3 (Replace table cells implementation)
- **Issue:** ContactGroupMember type only included 6 contact fields (id, firstName, lastName, email, jobTitle, company). TypeScript errors showed missing properties: phone, totalRevenue, outstandingBalance, emailConsent, doNotEmail, lifecycleStage, leadScore, tags, owner, quoteValuePending, dealPipelineValue, activeSequencesCount
- **Fix:**
  - Updated smart group query in contact-group.service.ts to select all 14 additional fields
  - Updated static group query to select same fields in junction table join
  - Updated smart group member transformation to include all fields
  - Extended ContactGroupMember TypeScript interface to match
  - Changed lifecycleStage type from 'string | null' to 'LifecycleStage' for type safety
- **Files modified:**
  - backend/src/modules/contact-groups/contact-group.service.ts (lines 231-270, 291-313)
  - frontend/src/types/api.ts (ContactGroupMember interface)
- **Verification:** TypeScript compiles without errors, all column data available for display
- **Committed in:** `450afd07` (Task 3 commit)

---

**Total deviations:** 1 auto-fixed (Rule 2 - Missing Critical)
**Impact on plan:** Backend API extension was critical - frontend cannot display contact fields that backend doesn't provide. This is not scope creep but necessary infrastructure for the planned feature. No new user-facing features added, only data plumbing to support existing feature.

## Issues Encountered

None - all tasks completed as planned after auto-fixing backend API.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- ContactGroupDetail table feature-complete with all columns
- Column visibility persists independently per group in localStorage
- Financial metrics display correctly with ZAR formatting
- Email consent badges show correct state (Yes/DNE/No)
- Ready for user testing and feedback
- No blockers for future contact/group work

**Potential future enhancements** (out of scope for this phase):
- Sorting by financial columns on group detail page
- Filtering within group detail page
- Bulk operations on visible columns
- Export with only visible columns

---
*Phase: 16-contact-group-table-alignment*
*Completed: 2026-01-19*
