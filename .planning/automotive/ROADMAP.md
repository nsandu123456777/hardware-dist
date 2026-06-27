# Roadmap: v3.0 DeepOne Auto MVP

## Overview

Build enterprise automotive CRM for Group1 Auto on top of Zorah CRM. Seven phases transform the platform from generic CRM to full dealership management system with branch-based access, vehicle inventory, trade-in processing, enhanced deals, service tracking, and corporate reporting.

Each phase delivers a complete, testable capability. Earlier phases establish foundation that later phases build upon.

## Production Standards

Every phase must deliver:
- Unit tests for new service methods (70%+ coverage on new code)
- Integration tests for API endpoints
- Database migrations with rollback verification
- Multi-tenant isolation verification
- Proper indexes for queries
- Error handling for all failure modes
- Activity logging for mutations
- **API response consistency** (see API_PATTERNS.md):
  - List endpoints use `paginated()` helper (NOT `success()`)
  - Frontend hooks transform `meta` → `pagination`
  - Response structure matches established CRM patterns

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (1.1, 1.2): Urgent insertions (marked with INSERTED)

- [x] **Phase 1: Foundation & Branch Management** - Feature flags, Branch entity, staff assignment, automotive middleware
- [x] **Phase 2: Vehicle Inventory** - Vehicle entity, media gallery, list/detail pages
- [x] **Phase 2.1: Feature Isolation Fixes** - INSERTED: Frontend feature flag checks, hide UI for non-automotive tenants
- [x] **Phase 2.2: Production Fixes** - INSERTED: Fix auth data flow, type mismatches, validation issues from audit
- [x] **Phase 2.3: API Consistency** - INSERTED: Fix response pattern mismatches, establish standards for future phases
- [x] **Phase 3: Trade-In Processing** - Trade-In entity, appraisal workflow, approval process, inventory conversion
- [x] **Phase 4: Enhanced Deals** - Deal-Vehicle linking, Deal-TradeIn linking, automotive pipeline, contact branch assignment
- [ ] **Phase 5: Service Management** - ServiceJob entity, parts tracking, service UI, vehicle service history
- [ ] **Phase 6: F&I Products** - Product catalog, deal attachment, commission tracking
- [ ] **Phase 7: Dashboards & Provisioning** - Branch dashboard, corporate dashboard, tenant setup wizard

## Phase Details

### Phase 1: Foundation & Branch Management
**Goal**: Establish automotive isolation and branch infrastructure
**Depends on**: Nothing (first phase)
**Requirements**: AUTO-01, AUTO-02, AUTO-03, AUTO-20
**Success Criteria** (what must be TRUE):
  1. Non-automotive tenants receive 404 for /automotive/* routes
  2. Branch CRUD works: create, list, update, delete branches
  3. Staff can be assigned to branches with roles
  4. Users can switch between assigned branches in UI
  5. Automotive tenant has default branch and pipeline created on enable
**Research**: Unlikely (existing patterns in codebase)
**Plans**: Ready (5 plans created)

Plans:
- [x] 01-01: Feature flag middleware and tenant setup (8 tasks) ✓
- [x] 01-02: Branch entity and API (12 tasks) ✓
- [x] 01-03: BranchStaff and staff assignment (10 tasks) ✓
- [x] 01-04: Frontend branch management pages (14 tasks) ✓
- [x] 01-05: Tenant provisioning for automotive (6 tasks) ✓

### Phase 2: Vehicle Inventory
**Goal**: Full vehicle inventory management with media
**Depends on**: Phase 1 (branches must exist for vehicle assignment)
**Requirements**: AUTO-04, AUTO-05, AUTO-06
**Success Criteria** (what must be TRUE):
  1. Vehicle CRUD works with all fields (VIN, make, model, specs, pricing)
  2. Vehicles belong to branches, filtered by branch
  3. Vehicle status transitions work (in_stock → reserved → sold)
  4. Media gallery allows upload, reorder, primary selection
  5. Stock numbers auto-generate uniquely per tenant
  6. Vehicle list supports filtering by branch, status, make/model
**Research**: Unlikely (standard CRUD + file upload patterns)
**Plans**: Ready (6 plans created)

Plans:
- [x] 02-01: Vehicle entity and migrations (5 tasks) ✓
- [x] 02-02: Vehicle API endpoints (6 tasks) ✓
- [x] 02-03: VehicleMediaItem and upload (6 tasks) ✓
- [x] 02-04: Vehicle list page with filters (6 tasks) ✓
- [x] 02-05: Vehicle detail page and form (6 tasks) ✓
- [x] 02-06: Media gallery component (6 tasks) ✓

### Phase 2.1: Feature Isolation Fixes (INSERTED)
**Goal**: Fix critical gap where automotive UI is visible to non-automotive tenants
**Depends on**: Phase 2 (must fix before Phase 3)
**Requirements**: AUTO-03.4, AUTO-03.5 (originally in Phase 1, frontend portion missed)
**Success Criteria** (what must be TRUE):
  1. Non-automotive tenants do NOT see Branches/Vehicles in sidebar
  2. Non-automotive tenants do NOT see BranchSelector/Corporate button in header
  3. Direct navigation to /branches or /vehicles shows 404 for non-automotive tenants
  4. No console 404 errors from automotive API calls for non-automotive tenants
  5. Automotive tenants see all features as before (no regression)
**Research**: None (implementation gap, not unknowns)
**Plans**: Ready (1 plan)

Plans:
- [x] 02.1-01: Frontend feature isolation (6 tasks) ✓

### Phase 2.2: Production Fixes (INSERTED)
**Goal**: Fix critical blockers and type mismatches preventing automotive features from working
**Depends on**: Phase 2.1 (Feature Isolation)
**Requirements**: Fixes CRITICAL-01, CRITICAL-02, MAJOR-01 through MAJOR-11 from audit
**Success Criteria** (what must be TRUE):
  1. featureFlags returned in all auth responses (login, me, register)
  2. Frontend Tenant interface has featureFlags field
  3. All Vehicle/Branch types match backend schemas
  4. VehicleMediaItem interface exists and is used
  5. VIN validation matches backend (17 chars, no I/O/Q)
  6. useAutomotiveEnabled returns true for automotive tenants
**Research**: None (issues identified in AUDIT.md)
**Plans**: Ready (3 plans)

Plans:
- [x] 02.2-01: Critical auth fixes - featureFlags in responses (4 tasks) ✓
- [x] 02.2-02: Type safety fixes - Vehicle, Branch, Media types (6 tasks) ✓
- [x] 02.2-03: Validation and UX fixes - VIN, stock number, messages (5 tasks) ✓

### Phase 2.3: API Consistency (INSERTED)
**Goal**: Fix API response pattern mismatches and establish standards for future phases
**Depends on**: Phase 2.2 (Production Fixes)
**Requirements**: Fix CRITICAL bugs preventing pages from displaying data
**Success Criteria** (what must be TRUE):
  1. Branches page displays branches correctly after creation
  2. Vehicles page displays vehicles without `map is not a function` error
  3. Pagination works on both pages
  4. API_PATTERNS.md guide exists for developers
  5. Template files exist for new endpoints
  6. ROADMAP production standards include API consistency
**Research**: Complete (see phases/02.3-api-consistency/RESEARCH.md)
**Plans**: Ready (2 plans)

Plans:
- [x] 02.3-01: Fix response pattern inconsistencies (4 tasks) ✓
- [x] 02.3-02: Update standards and prevention guidelines (5 tasks) ✓

### Phase 3: Trade-In Processing
**Goal**: Complete trade-in appraisal and conversion workflow
**Depends on**: Phase 2 (trade-ins convert to vehicles)
**Requirements**: AUTO-07, AUTO-08
**API Patterns**: Must follow API_PATTERNS.md for all list endpoints
**Success Criteria** (what must be TRUE):
  1. Trade-in captures vehicle details, condition scores, valuations
  2. Trade-in links to contact (owner) and optionally to deal
  3. Approval workflow triggers for high-value or negative equity
  4. Manager receives notification for pending approvals
  5. Accepted trade-in converts to Vehicle in inventory
  6. Trade-in media captures condition documentation
  7. Trade-in list/detail pages work with proper filtering
**Research**: Unlikely (approval workflow exists in codebase)
**Plans**: Complete (6 plans)

Plans:
- [x] 03-01: TradeIn entity and migrations (6 tasks) ✓
- [x] 03-02: TradeIn API endpoints (6 tasks) ✓
- [x] 03-03: Approval workflow and notifications (7 tasks) ✓
- [x] 03-04: TradeIn → Vehicle conversion (6 tasks) ✓
- [x] 03-05: Trade-in media capture (6 tasks) ✓
- [x] 03-06: Trade-in list and detail pages (8 tasks) ✓

### Phase 4: Enhanced Deals
**Goal**: Connect deals to vehicles, trade-ins, and branches
**Depends on**: Phase 3 (trade-ins must exist for deal linking)
**Requirements**: AUTO-09, AUTO-10, AUTO-11, AUTO-12
**API Patterns**: Must follow API_PATTERNS.md for all list endpoints
**Success Criteria** (what must be TRUE):
  1. Deal can link to a Vehicle (vehicleId FK)
  2. Vehicle status auto-updates on deal stage changes
  3. Deal can link to TradeIn(s) for trade-in credit
  4. Net deal value calculated (sale price - trade-in value)
  5. Automotive pipeline with proper stages exists
  6. Contacts can have primaryBranchId assigned
  7. Deal detail shows linked vehicle and trade-in info
  8. Pipeline Kanban shows vehicle thumbnail on cards
**Research**: Complete (industry standards for deal calculations)
**Plans**: Ready (6 plans created)

Plans:
- [x] 04-01: Deal schema extensions - vehicleId, branchId, Contact.primaryBranchId (6 tasks) ✓
- [x] 04-02: Deal-Vehicle linking - status automation (7 tasks) ✓
- [x] 04-03: Deal-TradeIn integration - value calculations (6 tasks) ✓
- [x] 04-04: Contact branch assignment - selector, filter (5 tasks) ✓
- [x] 04-05: Automotive pipeline enhancement - provisioning fix, default (5 tasks) ✓
- [x] 04-06: Deal UI enhancements - vehicle card, trade-in section (7 tasks) ✓

### Phase 5: Service Management
**Goal**: Track service jobs with parts and costs
**Depends on**: Phase 2 (vehicles must exist for service)
**Requirements**: AUTO-13, AUTO-14, AUTO-15
**API Patterns**: Must follow API_PATTERNS.md for all list endpoints
**Success Criteria** (what must be TRUE):
  1. ServiceJob CRUD works with all fields
  2. Jobs link to vehicle, contact, branch, technician
  3. Job status workflow (scheduled → in_progress → completed)
  4. Parts can be added to jobs with quantity and cost
  5. Costs auto-calculate (labor + parts = total)
  6. Service job list filters by branch, status, technician
  7. Vehicle detail shows service history
  8. Job card print view available
**Research**: Unlikely (standard workflow patterns)
**Plans**: TBD

Plans:
- [ ] 05-01: ServiceJob entity and migrations
- [ ] 05-02: ServiceJob API endpoints
- [ ] 05-03: ServiceJobPart and parts tracking
- [ ] 05-04: Service list and detail pages
- [ ] 05-05: Vehicle service history view
- [ ] 05-06: Job card print view

### Phase 6: F&I Products
**Goal**: F&I product catalog and deal attachment
**Depends on**: Phase 4 (deals must exist for product attachment)
**Requirements**: AUTO-16, AUTO-17
**API Patterns**: Must follow API_PATTERNS.md for all list endpoints
**Success Criteria** (what must be TRUE):
  1. FIProduct catalog CRUD works
  2. Products have categories, pricing, commission rates
  3. Products can be added to deals with sale price
  4. Commission tracked per product per deal
  5. F&I total displays on deal
  6. F&I section on deal detail shows attached products
  7. Product catalog page for management
**Research**: Unlikely (similar to existing Product model)
**Plans**: TBD

Plans:
- [ ] 06-01: FIProduct entity and API
- [ ] 06-02: DealFIProduct junction and attachment
- [ ] 06-03: F&I product catalog page
- [ ] 06-04: Deal F&I section UI

### Phase 7: Dashboards & Provisioning
**Goal**: Branch and corporate dashboards, setup wizard
**Depends on**: Phases 1-6 (need data to display)
**Requirements**: AUTO-18, AUTO-19, AUTO-20 (polish)
**API Patterns**: Must follow API_PATTERNS.md for all list endpoints
**Success Criteria** (what must be TRUE):
  1. Branch dashboard shows inventory, sales, pipeline value
  2. Corporate dashboard shows group-wide metrics
  3. Corporate dashboard has branch comparison
  4. Inventory aging report (30/60/90 days)
  5. Dashboard respects branch/corporate access
  6. Setup wizard guides new automotive tenant setup
**Research**: Likely (dashboard component patterns, chart library)
**Research topics**: Chart library (recharts vs chart.js), dashboard layout patterns
**Plans**: TBD

Plans:
- [ ] 07-01: Dashboard data aggregation services
- [ ] 07-02: Branch dashboard page
- [ ] 07-03: Corporate dashboard page
- [ ] 07-04: Setup wizard flow
- [ ] 07-05: Dashboard charts and visualizations

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5 → 6 → 7

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation & Branch | 5/5 | Complete | 2026-01-21 |
| 2. Vehicle Inventory | 6/6 | Complete | 2026-01-21 |
| 2.1 Feature Isolation | 1/1 | Complete | 2026-01-21 |
| 2.2 Production Fixes | 3/3 | Complete | 2026-01-21 |
| 2.3 API Consistency | 2/2 | Complete | 2026-01-21 |
| 3. Trade-In Processing | 6/6 | Complete | 2026-01-22 |
| 4. Enhanced Deals | 6/6 | Complete | 2026-01-22 |
| 5. Service Management | 0/6 | Not started | - |
| 6. F&I Products | 0/4 | Not started | - |
| 7. Dashboards & Provisioning | 0/5 | Not started | - |

**Total**: 29/50 plans complete (58%)

---

## Key Context References

- **Full Specification**: `.planning/DEEPONE_AUTO_SPECIFICATION.md`
- **Auth Model**: `.planning/ENTERPRISE_AUTH_SPECIFICATION.md`
- **Entity Relationships**: `.planning/ENTITY_RELATIONSHIPS_AND_ISOLATION.md`
- **Reusable Components**: `.planning/REUSABLE_COMPONENTS_ANALYSIS.md`

---

*Roadmap created: 2026-01-21*
*Target: Group1 Auto demo-ready MVP*
