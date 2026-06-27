# Requirements: v3.0 DeepOne Auto MVP

**Version:** 1.0
**Created:** 2026-01-21
**Status:** Active

## Overview

Enterprise automotive CRM for Group1 Auto dealership group. Extends Zorah CRM with vehicle inventory, trade-in processing, branch management, and automotive-specific workflows.

**Core Value:** Unified dealership management - head office visibility, branch autonomy, shared customer database.

---

## P0: Foundation (Must Have for Demo)

### AUTO-01: Branch Entity & Management

**Purpose:** Represent dealership locations within the tenant

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| AUTO-01.1 | Branch model exists | Prisma model with id, tenantId, name, code, location fields |
| AUTO-01.2 | Branch CRUD API | POST/GET/PATCH/DELETE `/automotive/branches` endpoints |
| AUTO-01.3 | Branch list page | Frontend page listing all branches with status |
| AUTO-01.4 | Branch detail page | View/edit branch information |
| AUTO-01.5 | Branch code uniqueness | Unique constraint on [tenantId, code] |
| AUTO-01.6 | Soft delete support | Branch has deletedAt, queries exclude deleted |

**Technical Notes:**
- New Prisma model: Branch
- New module: `backend/src/modules/automotive/branch/`
- New route prefix: `/automotive/branches`

---

### AUTO-02: Branch Staff Assignment

**Purpose:** Assign users to branches with primary/secondary membership

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| AUTO-02.1 | BranchStaff junction table | Many-to-many: Branch ↔ TenantUser with role, isPrimary |
| AUTO-02.2 | Assign user to branch | API to add user to branch with role |
| AUTO-02.3 | Remove user from branch | API to remove user from branch |
| AUTO-02.4 | Primary branch per user | Each user has one primary branch |
| AUTO-02.5 | Multi-branch support | User can belong to multiple branches |
| AUTO-02.6 | Staff list on branch detail | Show all staff assigned to branch |
| AUTO-02.7 | Branch selector in UI | Users with multiple branches can switch context |

**Technical Notes:**
- Junction table: BranchStaff
- Update TenantUser queries to include branch data
- Frontend context for active branch

---

### AUTO-03: Feature Flag Isolation

**Purpose:** Hide automotive features from non-automotive tenants

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| AUTO-03.1 | Tenant feature flags | Tenant.featureFlags JSON includes automotive config |
| AUTO-03.2 | Middleware check | requireAutomotiveFeature middleware for all /automotive routes |
| AUTO-03.3 | 404 for non-automotive | Non-automotive tenants get 404 (not 403) |
| AUTO-03.4 | Frontend route guard | /automotive/* routes redirect to 404 if not enabled |
| AUTO-03.5 | Nav hidden when disabled | Automotive nav items not rendered for non-automotive |
| AUTO-03.6 | Module-level flags | Individual modules can be enabled/disabled |

**Technical Notes:**
- Middleware: `requireAutomotiveFeature.ts`
- Frontend hook: `useAutomotiveEnabled()`
- Feature flag structure documented in ENTITY_RELATIONSHIPS.md

---

### AUTO-04: Vehicle Entity

**Purpose:** Core vehicle inventory management

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| AUTO-04.1 | Vehicle model exists | Prisma model with VIN, make, model, year, specs, pricing |
| AUTO-04.2 | Vehicle CRUD API | POST/GET/PATCH/DELETE `/automotive/vehicles` endpoints |
| AUTO-04.3 | Stock number auto-generation | Unique stock number per tenant |
| AUTO-04.4 | VIN validation | VIN format validated (17 chars, checksum optional) |
| AUTO-04.5 | Vehicle status enum | in_stock, reserved, sold, in_transit, in_workshop |
| AUTO-04.6 | Branch assignment | Vehicle belongs to one branch (branchId FK) |
| AUTO-04.7 | Pricing fields | costPrice, listPrice, currency |
| AUTO-04.8 | Specifications | engineSize, fuelType, transmission, drivetrain, colors |
| AUTO-04.9 | Soft delete | deletedAt field, excluded from normal queries |
| AUTO-04.10 | Audit fields | createdBy, createdAt, updatedAt |

**Technical Notes:**
- Indexes: [tenantId], [tenantId, branchId], [tenantId, status], [tenantId, make, model, year]
- Unique: [tenantId, stockNumber], [tenantId, vin]

---

### AUTO-05: Vehicle List & Detail Pages

**Purpose:** Frontend for vehicle inventory management

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| AUTO-05.1 | Vehicle list page | Table view with sorting, filtering, pagination |
| AUTO-05.2 | Filter by branch | Branch dropdown filter |
| AUTO-05.3 | Filter by status | Status multi-select filter |
| AUTO-05.4 | Filter by make/model | Searchable dropdowns |
| AUTO-05.5 | Vehicle detail page | Full vehicle info with edit capability |
| AUTO-05.6 | Create vehicle form | Form with all fields, validation |
| AUTO-05.7 | Inline status change | Quick status update from list |
| AUTO-05.8 | Vehicle card view | Optional card grid view |

---

### AUTO-06: Vehicle Media Gallery

**Purpose:** Photos, videos, and 360 tours for vehicles

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| AUTO-06.1 | VehicleMediaItem model | id, vehicleId, type, url, thumbnail, sortOrder, isPrimary |
| AUTO-06.2 | Upload media API | POST `/automotive/vehicles/:id/media` |
| AUTO-06.3 | Delete media API | DELETE `/automotive/vehicles/:id/media/:mediaId` |
| AUTO-06.4 | Reorder media API | PATCH to update sortOrder |
| AUTO-06.5 | Primary photo selection | Mark one photo as primary (used in listings) |
| AUTO-06.6 | Media gallery component | Lightbox with thumbnails, reordering |
| AUTO-06.7 | Drag-drop upload | Upload multiple files via drag-drop |
| AUTO-06.8 | Image optimization | Resize/compress on upload, generate thumbnails |

**Technical Notes:**
- Use existing GCS upload infrastructure
- Media types: photo, video, tour_360, document

---

### AUTO-07: Trade-In Entity

**Purpose:** Capture and process trade-in vehicles

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| AUTO-07.1 | TradeIn model exists | Vehicle details, condition scores, valuations |
| AUTO-07.2 | TradeIn CRUD API | POST/GET/PATCH endpoints |
| AUTO-07.3 | Link to Contact | TradeIn.contactId (owner) |
| AUTO-07.4 | Link to Deal (optional) | TradeIn.dealId (part of sale) |
| AUTO-07.5 | Condition assessment | exterior, interior, mechanical scores (1-10) |
| AUTO-07.6 | Valuation fields | marketValue, offeredValue, acceptedValue |
| AUTO-07.7 | Status workflow | pending → appraised → approved/rejected → accepted → completed |
| AUTO-07.8 | Soft delete | deletedAt field |

---

### AUTO-08: Trade-In Workflow

**Purpose:** Appraisal, approval, and conversion process

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| AUTO-08.1 | Appraisal form | Capture condition, photos, valuation |
| AUTO-08.2 | Approval workflow | High-value or negative equity requires manager approval |
| AUTO-08.3 | Approval threshold config | Configurable threshold per tenant |
| AUTO-08.4 | Notification on pending approval | Manager notified when approval needed |
| AUTO-08.5 | Convert to inventory | Accept trade-in → create Vehicle with source link |
| AUTO-08.6 | Trade-in media | Photos of condition, damage documentation |
| AUTO-08.7 | Trade-in list page | List with filters, status badges |
| AUTO-08.8 | Trade-in detail page | Full appraisal view with approval actions |

---

## P1: Enhanced Deals (Required for Sales Flow)

### AUTO-09: Deal-Vehicle Linking

**Purpose:** Connect deals to vehicles being sold

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| AUTO-09.1 | Deal.vehicleId FK | Optional foreign key to Vehicle |
| AUTO-09.2 | Deal.branchId FK | Optional foreign key to Branch |
| AUTO-09.3 | Vehicle picker on deal | Select vehicle when creating/editing deal |
| AUTO-09.4 | Vehicle auto-reserve | When vehicle added to deal, status → reserved |
| AUTO-09.5 | Vehicle release on lost deal | If deal lost, vehicle status → in_stock |
| AUTO-09.6 | Vehicle sold on won deal | If deal won, vehicle status → sold |
| AUTO-09.7 | Deal shows vehicle info | Deal detail displays linked vehicle card |

---

### AUTO-10: Deal-TradeIn Linking

**Purpose:** Connect deals to trade-in vehicles

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| AUTO-10.1 | TradeIn.dealId FK | Foreign key to Deal (optional) |
| AUTO-10.2 | Trade-in picker on deal | Add trade-in to deal |
| AUTO-10.3 | Trade-in value display | Show offered/accepted value on deal |
| AUTO-10.4 | Net deal value calculation | Sale price - trade-in value |
| AUTO-10.5 | Multiple trade-ins | Support multiple trade-ins per deal (rare but possible) |

---

### AUTO-11: Automotive Pipeline

**Purpose:** Sales pipeline stages for automotive deals

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| AUTO-11.1 | Default automotive pipeline | Pre-configured stages for vehicle sales |
| AUTO-11.2 | Stages defined | Lead → Test Drive → Negotiation → Trade-In → Financing → Finalization → Delivery |
| AUTO-11.3 | Stage probabilities | Appropriate win probabilities per stage |
| AUTO-11.4 | Pipeline custom fields | Trade-in value, finance approved, delivery date |
| AUTO-11.5 | Kanban with vehicle preview | Vehicle thumbnail in deal card |

---

### AUTO-12: Contact Branch Assignment

**Purpose:** Associate contacts with primary branch

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| AUTO-12.1 | Contact.primaryBranchId | Optional FK to Branch |
| AUTO-12.2 | Branch selector on contact form | Dropdown to select primary branch |
| AUTO-12.3 | Filter contacts by branch | Branch filter on contact list |
| AUTO-12.4 | Cross-branch visibility | All contacts visible to corporate, branch contacts to branch |
| AUTO-12.5 | Branch badge on contact | Visual indicator of primary branch |

---

## P2: Service & Parts (Required for Full Workflow)

### AUTO-13: Service Job Entity

**Purpose:** Track service and repair jobs

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| AUTO-13.1 | ServiceJob model | id, tenantId, branchId, vehicleId, contactId, jobNumber |
| AUTO-13.2 | Job types | routine_maintenance, repair, inspection, warranty_work, recall |
| AUTO-13.3 | Status workflow | scheduled → in_progress → awaiting_parts → awaiting_approval → completed |
| AUTO-13.4 | Technician assignment | technicianId FK to User |
| AUTO-13.5 | Scheduling fields | scheduledStart, scheduledEnd, actualStart, actualEnd |
| AUTO-13.6 | Cost tracking | laborCost, partsCost, totalCost |
| AUTO-13.7 | Service CRUD API | Full API for job management |

---

### AUTO-14: Service Parts Tracking

**Purpose:** Track parts used in service jobs

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| AUTO-14.1 | ServiceJobPart model | Junction table with quantity, costs |
| AUTO-14.2 | Add parts to job | API to add parts with quantity and price |
| AUTO-14.3 | Parts list on job detail | Show all parts with costs |
| AUTO-14.4 | Cost auto-calculation | partsCost = sum of all parts |
| AUTO-14.5 | totalCost calculation | laborCost + partsCost |

---

### AUTO-15: Service UI

**Purpose:** Frontend for service management

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| AUTO-15.1 | Service job list | Filter by branch, status, technician, vehicle |
| AUTO-15.2 | Service job detail | Full job info with parts, costs, timeline |
| AUTO-15.3 | Create service job | Form with vehicle lookup, customer, job type |
| AUTO-15.4 | Job card print view | Printable job card format |
| AUTO-15.5 | Vehicle service history | List of all service jobs for a vehicle |

---

## P3: F&I Products (Required for Revenue Tracking)

### AUTO-16: F&I Product Catalog

**Purpose:** Manage finance and insurance products

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| AUTO-16.1 | FIProduct model | id, tenantId, name, category, basePrice, commission |
| AUTO-16.2 | Categories | extended_warranty, gap_insurance, paint_protection, credit_life, etc. |
| AUTO-16.3 | FIProduct CRUD API | Full product management |
| AUTO-16.4 | Product list page | Manage F&I product catalog |
| AUTO-16.5 | Active/inactive toggle | Deactivate products without deleting |

---

### AUTO-17: F&I on Deals

**Purpose:** Attach F&I products to deals

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| AUTO-17.1 | DealFIProduct junction | dealId, fiProductId, price, commission |
| AUTO-17.2 | Add product to deal | Select from catalog, set sale price |
| AUTO-17.3 | Commission tracking | Track commission per product |
| AUTO-17.4 | F&I total on deal | Sum of all F&I products |
| AUTO-17.5 | F&I section on deal detail | List attached products with costs |

---

## P4: Reporting & Corporate (Required for Demo)

### AUTO-18: Branch Dashboard

**Purpose:** Branch-level metrics and KPIs

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| AUTO-18.1 | Branch inventory count | Vehicles in stock by status |
| AUTO-18.2 | Branch sales this month | Deals won, revenue |
| AUTO-18.3 | Branch pipeline value | Total value of open deals |
| AUTO-18.4 | Recent activity | Latest vehicles, deals, trade-ins |
| AUTO-18.5 | Branch selector (for multi-branch users) | Switch branch context |

---

### AUTO-19: Corporate Dashboard

**Purpose:** Group-level metrics across all branches

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| AUTO-19.1 | Total inventory | All vehicles across all branches |
| AUTO-19.2 | Group sales | Total sales, by branch breakdown |
| AUTO-19.3 | Branch comparison | Side-by-side branch performance |
| AUTO-19.4 | Top performers | Top salespeople, branches |
| AUTO-19.5 | Inventory aging | Vehicles on lot >30, >60, >90 days |
| AUTO-19.6 | Requires corporate role | Only visible to CORPORATE scope users |

---

### AUTO-20: Tenant Provisioning

**Purpose:** Set up new automotive tenant

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| AUTO-20.1 | Enable automotive flag | Set featureFlags.automotive.enabled |
| AUTO-20.2 | Create default branch | "Main Branch" created on enable |
| AUTO-20.3 | Create automotive pipeline | Default sales pipeline with stages |
| AUTO-20.4 | Create automotive roles | Sales Manager, Sales Consultant, Service Advisor |
| AUTO-20.5 | Create F&I templates | Default F&I product templates |
| AUTO-20.6 | Setup wizard | Guided setup for new automotive tenant |

---

## Out of Scope (v3.0 MVP)

| Item | Reason |
|------|--------|
| Market Intelligence Agent | Post-MVP AI feature |
| DMS Integration | Requires external system access |
| Finance House Integration | Complex, varies by lender |
| Reconditioning Workflow | Nice-to-have, not critical path |
| Parts Inventory (full) | Tracking usage sufficient for MVP |
| Mobile App | Web-first, responsive design |
| Multi-tenant Parent/Child | Using Branch model instead |

---

## Technical Constraints

1. **Feature Flag Isolation**: All automotive code behind feature flags
2. **Tenant Scoping**: Every query includes tenantId filter
3. **Soft Deletes**: All entities use deletedAt pattern
4. **Audit Trail**: createdBy, createdAt, updatedAt on all entities
5. **Existing Patterns**: Follow established service/route/schema patterns
6. **Index Strategy**: Compound indexes starting with tenantId
7. **Transaction Safety**: Multi-step operations in Prisma transactions

---

## Dependencies

```
AUTO-01 (Branch) → AUTO-02 (Staff) - branches must exist first
AUTO-01 (Branch) → AUTO-04 (Vehicle) - vehicles belong to branches
AUTO-03 (Feature Flags) → All automotive routes - isolation first
AUTO-04 (Vehicle) → AUTO-06 (Media) - vehicles must exist
AUTO-04 (Vehicle) → AUTO-09 (Deal-Vehicle) - vehicles must exist
AUTO-07 (TradeIn) → AUTO-08 (Workflow) - entity before workflow
AUTO-09 (Deal-Vehicle) → AUTO-10 (Deal-TradeIn) - build up deal features
AUTO-13 (ServiceJob) → AUTO-14 (Parts) - jobs before parts
AUTO-16 (FIProduct) → AUTO-17 (Deal F&I) - catalog before attachment
AUTO-01-17 → AUTO-18 (Dashboards) - data before reporting
```

---

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| AUTO-01 | Phase 1 | Pending |
| AUTO-02 | Phase 1 | Pending |
| AUTO-03 | Phase 1 | Pending |
| AUTO-04 | Phase 2 | Pending |
| AUTO-05 | Phase 2 | Pending |
| AUTO-06 | Phase 2 | Pending |
| AUTO-07 | Phase 3 | Pending |
| AUTO-08 | Phase 3 | Pending |
| AUTO-09 | Phase 4 | Pending |
| AUTO-10 | Phase 4 | Pending |
| AUTO-11 | Phase 4 | Pending |
| AUTO-12 | Phase 4 | Pending |
| AUTO-13 | Phase 5 | Pending |
| AUTO-14 | Phase 5 | Pending |
| AUTO-15 | Phase 5 | Pending |
| AUTO-16 | Phase 6 | Pending |
| AUTO-17 | Phase 6 | Pending |
| AUTO-18 | Phase 7 | Pending |
| AUTO-19 | Phase 7 | Pending |
| AUTO-20 | Phase 1 | Pending |

**Coverage:**
- v1 requirements: 20 total
- Mapped to phases: 20
- Unmapped: 0

---

*Requirements version 1.0 - 2026-01-21*
