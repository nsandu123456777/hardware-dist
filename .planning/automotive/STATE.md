# Project State: DeepOne Auto

## Project Reference

See: .planning/automotive/PROJECT.md (updated 2026-01-21)

**Core value:** Single unified platform for entire dealership group - head office visibility, branch autonomy, shared customers
**Current focus:** Phase 3 PLANNED — Ready for Execution

## Current Position

Phase: 4 of 7 (Enhanced Deals)
Plan: 6 of 6 - PHASE COMPLETE
Status: Phase 4 COMPLETED
Last activity: 2026-01-22 — Completed 04-06-deal-ui-enhancements-PLAN.md

Progress: ██████░░░░ 58% (29/50 plans complete)

**Phase 4 COMPLETED (Enhanced Deals):**
- [x] `04-05-automotive-pipeline-enhancement-PLAN.md` (5 tasks) ✓ — Fixed provisioning bug, default pipeline, Won/Lost stages
- [x] `04-01-deal-schema-extensions-PLAN.md` (6 tasks) ✓ — vehicleId, branchId on Deal; primaryBranchId on Contact
- [x] `04-02-deal-vehicle-linking-PLAN.md` (7 tasks) ✓ — Vehicle status automation: RESERVED/SOLD/IN_STOCK
- [x] `04-04-contact-branch-assignment-PLAN.md` (5 tasks) ✓ — Branch selector/filter on contacts
- [x] `04-03-deal-tradein-integration-PLAN.md` (6 tasks) ✓ — Trade-in linking, value calculations, available endpoint
- [x] `04-06-deal-ui-enhancements-PLAN.md` (6 tasks) ✓ — Vehicle card, trade-in section on deal pages

**Phase 3 COMPLETED (Trade-In Processing):**
- [x] `03-01-trade-in-entity-PLAN.md` (6 tasks) ✓ — TradeIn, TradeInContact, TradeInMediaItem models
- [x] `03-02-trade-in-api-PLAN.md` (6 tasks) ✓ — CRUD API with status transitions
- [x] `03-03-approval-workflow-PLAN.md` (7 tasks) ✓ — Approval model, notifications, manager workflow
- [x] `03-04-inventory-conversion-PLAN.md` (6 tasks) ✓ — TradeIn → Vehicle conversion with media copy
- [x] `03-05-trade-in-media-PLAN.md` (6 tasks) ✓ — Signed URL upload flow for condition photos
- [x] `03-06-trade-in-pages-PLAN.md` (8 tasks) ✓ — List, detail pages with appraisal form

**Phase 2.3 COMPLETED (API Consistency Fixes):**
- [x] `02.3-01-fix-response-patterns-PLAN.md` (4 tasks) ✓ — Vehicle controller + hook transformations
- [x] `02.3-02-update-standards-PLAN.md` (5 tasks) ✓ — API_PATTERNS.md, templates, ROADMAP updates

**Phase 2.2 COMPLETED (Critical Fixes from Audit):**
- [x] `02.2-01-critical-auth-fixes-PLAN.md` (4 tasks) ✓ — featureFlags in auth responses (BLOCKER RESOLVED)
- [x] `02.2-02-type-safety-fixes-PLAN.md` (6 tasks) ✓ — Vehicle, Branch, Media type fixes with audit fields
- [x] `02.2-03-validation-ux-fixes-PLAN.md` (5 tasks) ✓ — VIN validation, stock number UX, feature flag error handling

**Phase 2.1 COMPLETED (Critical Fix):**
- [x] `02.1-01-frontend-feature-isolation-PLAN.md` (6 tasks) ✓ — Feature flag-based UI isolation for non-automotive tenants

**Phase 2 COMPLETED:**
- [x] `02-01-vehicle-entity-PLAN.md` (5 tasks) ✓ — Vehicle model, migrations, stock number generator
- [x] `02-02-vehicle-api-PLAN.md` (6 tasks) ✓ — Vehicle CRUD API with filters, status transitions
- [x] `02-03-vehicle-media-PLAN.md` (6 tasks) ✓ — VehicleMediaItem entity, upload API with thumbnails
- [x] `02-04-vehicle-list-page-PLAN.md` (6 tasks) ✓ — Frontend list with filters, card view
- [x] `02-05-vehicle-detail-page-PLAN.md` (6 tasks) ✓ — Detail page, forms, dialogs
- [x] `02-06-media-gallery-component-PLAN.md` (6 tasks) ✓ — Drag-drop gallery, lightbox

**Phase 1 COMPLETED:**
- [x] `01-01-feature-flags-PLAN.md` (8 tasks) ✓
- [x] `01-02-branch-entity-PLAN.md` (12 tasks) ✓
- [x] `01-03-branch-staff-PLAN.md` (10 tasks) ✓
- [x] `01-04-frontend-branch-pages-PLAN.md` (14 tasks) ✓
- [x] `01-05-tenant-provisioning-PLAN.md` (6 tasks) ✓

**Phase 1 Deliverables:**
- Automotive feature flag middleware (404 isolation)
- Branch entity with full CRUD API
- BranchStaff assignment system
- Frontend branch management UI
- Tenant provisioning with default branch + pipeline

## Performance Metrics

**Velocity:**
- Total plans completed: 29
- Average duration: 5.4 minutes
- Total execution time: ~2.6 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| Phase 4 | 6 | 36m | 6.0m |
| Phase 3 | 6 | 39m | 6.5m |
| Phase 2.3 | 2 | 5m | 2.5m |
| Phase 2.2 | 3 | 10m 50s | 3.6m |
| Phase 2.1 | 1 | 5m | 5.0m |
| Phase 2 | 6 | 41m | 6.8m |

**Recent Trend:**
- Last 5 plans: 7m, 6m, 6m, 7.5m, 6m (average: 6.5m)
- Trend: Phase 4 maintained consistent 6.0m average across all 6 plans

## Accumulated Context

### Decisions

Decisions logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- Single tenant + Branch entity (not parent/child tenants)
- Feature flags for complete isolation (404 response)
- Optional FKs on core entities for integration
- Branch-scoped roles (CORPORATE vs BRANCH)
- **[02-01]** TEXT for all ID columns (not UUID type) - matches existing schema
- **[02-01]** Stock number format: V-YYMM-SEQUENCE - human-readable, sortable
- **[02-01]** VIN optional (nullable) - supports units without VINs
- **[02-02]** Zod validation at controller layer with detailed error messages
- **[02-02]** Stock number auto-generated if not provided in create request
- **[02-02]** Dedicated status transition endpoint (PATCH /:id/status)
- **[02-02]** Status updates append notes with timestamp to existing notes
- **[02-03]** Use Supabase Storage (existing) instead of GCS for media uploads
- **[02-03]** Auto-set first uploaded image as primary
- **[02-03]** Generate 300x300 thumbnails for all images using sharp
- **[02-03]** Soft-delete media items with deletedAt timestamp
- **[02-04]** Dual view pattern (table/grid toggle) for vehicle list browsing
- **[02-04]** URL-based filter state with searchParams for shareable links
- **[02-04]** Cascading filters: model dropdown only appears when make selected
- **[02-04]** Inline status editing in table view with editable badge dropdown
- **[02-04]** Extended formatCurrency to accept currency parameter for multi-currency support
- **[02-06]** Use react-dropzone for drag-drop file uploads with validation
- **[02-06]** Use @dnd-kit for sortable grids (better accessibility than react-beautiful-dnd)
- **[02-06]** Lightbox with keyboard navigation (arrows, Escape, zoom toggle)
- **[02-06]** Tab-based layout on detail page separates gallery from details
- **[02.1-01]** useAutomotiveEnabled hook as single source of truth for feature flag checks
- **[02.1-01]** Route guards redirect to /404 (not home) for disabled features
- **[02.1-01]** Conditional query pattern: Pass enabled option to React Query hooks
- **[02.1-01]** Form component follows shadcn/ui patterns with Radix UI primitives
- **[02.2-01]** Use unknown type for backend featureFlags (TypeScript-safe, flexible)
- **[02.2-01]** Default featureFlags to {} if undefined (safe fallback)
- **[02.2-01]** Frontend featureFlags is optional Record<string, unknown> (backward compatible)
- **[02.2-02]** Frontend types mirror backend Prisma models exactly (all fields, audit fields)
- **[02.2-02]** Optional fields use | null (not just ?:) to match backend serialization
- **[02.2-02]** Relation fields marked optional (?) since they may not be included in responses
- **[02.2-02]** BranchRole as union type for type safety (backend uses string)
- **[02.2-03]** VIN validation uses transform + multiple refine steps for clear error messages
- **[02.2-03]** Stock number field shows (optional) label with auto-generation helper text
- **[02.2-03]** Validation messages standardized: "Field is required", "Field must be X characters or less"
- **[02.2-03]** Feature flag hooks return false on error (safe default) with error logging
- **[02.2-03]** Dev mode console.debug for feature flag debugging (removed in production)
- **[02.3-01]** List endpoints MUST use paginated() helper, NOT success()
- **[02.3-01]** Frontend hooks MUST transform backend `meta` → frontend `pagination`
- **[02.3-01]** Response pattern must match useContacts canonical reference
- **[02.3-02]** API_PATTERNS.md is the definitive guide for all list endpoints
- **[02.3-02]** Templates at .planning/automotive/templates/ for new endpoints
- **[HOTFIX]** Zod boolean transforms must preserve undefined (not convert to false)
- **[HOTFIX]** Single-item hooks must use response.data.data.X (double nesting from success() wrapper)
- **[HOTFIX]** API_PATTERNS.md Section 5 documents single-item endpoint access pattern
- **[03-04]** Prisma $transaction ensures atomicity for multi-step entity conversions
- **[03-04]** Media copying by reference (same storage URL) instead of file duplication
- **[03-04]** Accepted value becomes vehicle cost price (fallback to offered value)
- **[03-04]** Trade-ins convert to 'Used' condition and 'IN_STOCK' status by default
- **[03-04]** ConflictError prevents duplicate conversions (check existing convertedVehicleId)
- **[03-04]** Bidirectional entity linking via sourceId FK + sourceTradeIn relation
- **[04-01]** Nullable FKs for all automotive extensions (zero impact on non-automotive tenants)
- **[04-01]** Validation pattern: Check entity existence and tenant ownership before accepting FKs
- **[04-01]** Include pattern: Add relations to dealInclude for automatic loading
- **[04-05]** PipelineStage does NOT have tenantId field - inherits from Pipeline relation
- **[04-05]** Automotive pipeline set as default (isDefault: true) on provisioning
- **[04-05]** Unset existing defaults before creating new default entity (updateMany pattern)
- **[04-05]** Won stage (100% probability, green) triggers vehicle SOLD status
- **[04-05]** Lost stage (0% probability, red) releases vehicle back to inventory
- **[04-05]** 8-stage pipeline: Lead → Test Drive → Negotiation → Trade-In Appraisal → Financing → Finalization → Won - Delivery / Lost
- **[04-05]** Stage colors use spectrum (indigo to pink) with green for won, red for lost
- **[04-02]** VehicleStatusService centralizes all status transitions with validation and logging
- **[04-02]** Only RESERVED vehicles can be released (other statuses skip gracefully)
- **[04-02]** Won deals cannot have vehicles unlinked (vehicle is sold)
- **[04-02]** Status changes only on state transitions (checks previous state to prevent duplicates)
- **[04-03]** Trade-in value calculation uses acceptedValue with fallback to offeredValue
- **[04-03]** Transaction-based primary flag management ensures exactly one primary trade-in
- **[04-03]** Prevent linking trade-in to multiple deals with validation check
- **[04-03]** Auto-set first trade-in as primary, auto-promote next when primary removed
- **[04-03]** Available trade-ins filtered to ACCEPTED/COMPLETED status only
- **[04-03]** Upsert pattern for junction table links allows re-linking with different isPrimary
- **[04-06]** Picker components follow dialog-based selection pattern with search
- **[04-06]** Vehicle picker filters to IN_STOCK, IN_TRANSIT, RESERVED statuses only
- **[04-06]** Link/unlink disabled for closed deals (isWon/isLost)
- **[04-06]** Trade-in value summary shows vehicle price, trade-in credit, net deal value
- **[04-06]** Kanban cards show minimal automotive preview (vehicle info + trade-in count)

### Pending Todos

None yet.

### Blockers/Concerns

**RESOLVED - Critical Blocker (from AUDIT.md):**
- ~~Backend `toTenantResponse()` does NOT return featureFlags in auth responses~~
- ~~Frontend never receives automotive feature flags~~
- ~~All automotive features appear disabled even when enabled in database~~
- **FIXED:** Plan 02.2-01 (Critical Auth Fixes) - featureFlags now in auth responses

**RESOLVED - API Response Pattern Mismatch:**
- ~~Branches page shows "No branches found" after successful creation~~
- ~~Vehicles page crashes with "vehicles.map is not a function"~~
- **FIXED:** Plan 02.3-01 - Controller and hooks now follow established CRM patterns

**RESOLVED - isActive Boolean Transform Bug (2026-01-21):**
- Zod `.transform(v => v === 'true')` converted undefined to false
- All branch list queries defaulted to `isActive: false`, filtering out active branches
- **FIXED:** branch.schema.ts and branch-staff.schema.ts - preserve undefined in transform

**RESOLVED - Single-Item Endpoint Response Access (2026-01-21):**
- Frontend hooks used `response.data.X` instead of `response.data.data.X`
- Backend `success()` wrapper creates double-nesting that hooks must account for
- **FIXED:** useBranches.ts, useVehicles.ts, useVehicleMedia.ts - all single-item hooks corrected

**RESOLVED - Planning Documentation Contains Wrong Patterns (2026-01-21):**
- Deep audit found planning docs taught incorrect patterns that caused production bugs
- See `.planning/automotive/PATTERNS_AUDIT.md` for comprehensive findings
- **FIXED:** Added deprecation warnings to affected PLAN.md files, enhanced API_PATTERNS.md

**No active blockers.** Phase 4 (Enhanced Deals) in progress.

## Session Continuity

Last session: 2026-01-22T12:54:54Z
Stopped at: Completed 04-06-deal-ui-enhancements-PLAN.md
Resume action: Phase 4 COMPLETE - Ready for Phase 5 planning

**Phase 4 Complete:** All 6 plans executed successfully
**Delivered:**
- Deal schema extensions (vehicleId, branchId, primaryBranchId)
- Vehicle status automation (RESERVED/SOLD/IN_STOCK)
- Trade-in linking with value calculations
- Contact branch assignment
- Automotive pipeline with Won/Lost automation
- Deal UI enhancements (vehicle cards, trade-in sections, Kanban preview)

**Next Phase:**
- Phase 5: Reporting & Analytics (not yet planned)

---

## Key Specifications

Quick reference to planning documents:

| Document | Purpose |
|----------|---------|
| `DEEPONE_AUTO_SPECIFICATION.md` | Full entity specs, workflows, architecture |
| `ENTERPRISE_AUTH_SPECIFICATION.md` | Hierarchical auth, branch permissions |
| `ENTITY_RELATIONSHIPS_AND_ISOLATION.md` | Integration design, production patterns |
| `REUSABLE_COMPONENTS_ANALYSIS.md` | What to reuse from existing codebase |
| `API_PATTERNS.md` | **UPDATED** - List + single-item endpoint response patterns |
| `PATTERNS_AUDIT.md` | **NEW** - Documentation audit findings, future prevention guide |
