# Reusable Components Analysis for Group1 Auto Implementation

**Analysis Date:** 2026-01-21
**Purpose:** Identify reusable patterns, components, and abstraction opportunities for automotive modules
**Goal:** Build automotive features that strengthen the core platform, not diverge from it

## Executive Summary

The Zorah CRM codebase demonstrates strong architectural patterns that can be extended for automotive implementation. Key findings:

- **Backend:** Well-structured service/controller/schema pattern with comprehensive validation, pagination, and permission handling
- **Frontend:** Rich component library (shadcn/ui) with established patterns for lists, cards, forms, and workflows
- **Extensibility:** Custom fields system, pipeline framework, and activity tracking provide excellent foundation
- **Gaps:** No branch-scoping yet, workflow approvals need abstraction, media galleries need generalization

**Strategy:** Extend existing patterns with automotive-specific implementations while building new generic abstractions that benefit both platforms.

---

## 1. Current Reusable Backend Patterns

### 1.1 Service Layer Patterns

#### Standard Service Structure
**Location:** All modules in `backend/src/modules/*/`

**Pattern:**
```typescript
// Service structure from contact.service.ts
class ContactService {
  async list(request, query) {
    // Parse pagination
    const pagination = parsePagination(request);
    const { skip, take } = getPrismaOffsets(pagination);

    // Build access filter (tenant + role-based)
    const accessFilter = buildAccessFilter(request);

    // Build where clause with filters
    const where = { ...accessFilter, deletedAt: null };

    // Execute query with relations
    const [items, total] = await Promise.all([
      prisma.model.findMany({ where, include, skip, take }),
      prisma.model.count({ where })
    ]);

    // Return with pagination meta
    return { items, pagination: buildPaginationMeta(total, pagination) };
  }

  async getById(request, id) { /* tenant check, access check */ }
  async create(request, data) { /* validation, tenant injection */ }
  async update(request, id, data) { /* exists check, access check */ }
  async delete(request, id) { /* soft delete */ }
}
```

**Reusable for Automotive:**
- ✅ Vehicle inventory listing with filtering
- ✅ Service job management
- ✅ Parts inventory
- ✅ Trade-in appraisals
- ✅ Reconditioning workflow

**Key Utilities:**
- `parsePagination()` - Standard pagination from query params
- `getPrismaOffsets()` - Convert page/limit to skip/take
- `buildPaginationMeta()` - Response metadata
- `buildAccessFilter()` - Tenant + role filtering (extend for branch scoping!)

#### Multi-Entity Relations Pattern
**Source:** `deal.service.ts` (multi-contact, multi-assignee)

**Pattern:**
```typescript
// Multiple contacts on a deal
dealContacts: {
  create: contacts.map(c => ({
    contactId: c.contactId,
    role: c.role,
    isPrimary: c.isPrimary
  }))
}

// Helper to ensure exactly one primary
function ensureOnePrimary<T extends { isPrimary?: boolean }>(items: T[]): T[]
```

**Reusable for Automotive:**
- ✅ Multiple decision-makers on vehicle sale (buyer, co-buyer, guarantor)
- ✅ Multiple techs assigned to service job (lead tech, apprentice)
- ✅ Multiple sellers/buyers in trade-in
- ✅ Multiple approvers in workflow

### 1.2 Validation & Schema Patterns

#### Zod Schema Structure
**Source:** `contact.schema.ts`, `deal.schema.ts`

**Pattern:**
```typescript
// Create schema - all required fields
export const createEntitySchema = z.object({
  name: z.string().min(1).max(100),
  // ... required fields with validation
});

// Update schema - all optional
export const updateEntitySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  // ... optional fields
});

// List query schema
export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  // ... filter fields
  sortBy: z.string().default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

// Response types (TypeScript interfaces)
export interface EntityResponse {
  // ... mapped from Prisma model
}
```

**Reusable for Automotive:**
- ✅ Vehicle schema (VIN validation, year ranges, etc.)
- ✅ Service job schema (specific statuses, labor validation)
- ✅ Parts schema (SKU formats, quantity validation)
- ✅ Appraisal schema (condition enums, mileage validation)

**Add to Platform:**
- `vinSchema` - Zod validator for VINs
- `currencyRangeSchema` - Min/max price validation
- `mileageSchema` - Validate positive numbers with reasonable max

### 1.3 Permission & Access Control

#### Permission Checking
**Source:** `middleware/requirePermission.ts`, `utils/permissions.ts`

**Pattern:**
```typescript
// Middleware for route protection
requirePermission('contacts', 'create')

// Service-level checks
function canAccessContact(request, contact) {
  const accessLevel = getDataAccessLevel(request); // 'own' | 'team' | 'all'
  if (accessLevel === 'all') return true;
  return contact.ownerId === request.user.userId;
}
```

**Current Levels:**
- `all` - Admin/Owner sees everything in tenant
- `team` - Manager sees team data (not yet implemented)
- `own` - User sees only their records

**Extend for Automotive:**
- ✅ Add **branch-level scoping** to access filter
- ✅ New level: `branch` - See records for assigned branches
- ✅ Workflow permissions: "Can approve trade-ins over $10k"

**New Abstraction Needed:**
```typescript
// Enhanced access filter
function buildAccessFilter(request, options?: {
  ownerField?: string;
  branchField?: string;
  allowCrossBranch?: boolean;
}) {
  const baseFilter = { tenantId: request.tenant.id };
  const accessLevel = getDataAccessLevel(request);

  // Branch scoping (NEW for automotive)
  if (options?.branchField && request.tenantUser.assignedBranches) {
    baseFilter[options.branchField] = {
      in: request.tenantUser.assignedBranches
    };
  }

  // Existing role-based access
  if (accessLevel === 'own' && options?.ownerField) {
    baseFilter[options.ownerField] = request.user.userId;
  }

  return baseFilter;
}
```

### 1.4 Activity Logging

#### Activity Service Pattern
**Source:** `activities/activity.service.ts`

**Pattern:**
```typescript
interface ActivityResponse {
  id: string;
  type: ActivityType; // 'note' | 'call' | 'meeting' | 'task' | 'email' | 'quote_event'
  subject: string;
  description: string | null;
  dueDate: string | null;
  priority: Priority | null;
  contactId: string | null;
  companyId: string | null;
  dealId: string | null;
  ownerId: string;
  assignedToId: string | null;
  // Type-specific fields (call, meeting, task, etc.)
}
```

**Reusable for Automotive:**
- ✅ Service job notes
- ✅ Test drive logs
- ✅ Appraisal inspection notes
- ✅ Customer interactions
- ✅ Recon checklist completion events

**Add to Activity Types:**
```typescript
// Extend existing ActivityType enum
type ActivityType =
  | 'note' | 'call' | 'meeting' | 'task' | 'email'
  // Add automotive types
  | 'test_drive'
  | 'appraisal_inspection'
  | 'service_note'
  | 'parts_order'
  | 'recon_update';
```

### 1.5 File Upload Pattern

#### Storage Service
**Source:** `services/storage.service.ts`, Google Cloud Storage integration

**Pattern:**
```typescript
// Upload file to GCS
async uploadFile(buffer: Buffer, filename: string, mimeType: string, options?: {
  folder?: string;
  public?: boolean;
}) {
  const blob = bucket.file(`${options.folder}/${filename}`);
  await blob.save(buffer, { contentType: mimeType });
  return signedUrl; // Expires based on STORAGE_URL_EXPIRY
}

// Generate signed URL for private access
async getSignedUrl(filePath: string, expiresIn: number)
```

**Reusable for Automotive:**
- ✅ Vehicle photos (multiple per vehicle)
- ✅ Appraisal photos (damage documentation)
- ✅ Service job photos (before/after)
- ✅ Document uploads (title, registration)
- ✅ Parts photos

**Gap:** No generic "media gallery" abstraction
**Recommendation:** Build `MediaGalleryService` that automotive and core can use

---

## 2. Current Reusable Frontend Components

### 2.1 UI Component Library

#### shadcn/ui Components Available
**Location:** `frontend/src/components/ui/`

**Available Components:**
- ✅ `Button`, `Input`, `Textarea`, `Checkbox`, `Select`
- ✅ `Dialog`, `AlertDialog`, `Sheet` (modals/drawers)
- ✅ `Card`, `Badge`, `Avatar`
- ✅ `Table`, `Dropdown Menu`, `Popover`
- ✅ `Tabs`, `Progress`, `Skeleton`
- ✅ `Command` (cmd+k palette)
- ✅ `Tooltip`, `Separator`, `Scroll Area`

**Styling:** TailwindCSS + CVA (class-variance-authority)

**Reusable for Automotive:**
- ✅ All components are generic and automotive-ready
- ✅ Build automotive-specific composites (VehicleCard, ServiceJobCard)

### 2.2 List & Table Patterns

#### Advanced Filtering System
**Source:** `components/filters/FilterBuilder.tsx`

**Pattern:**
- Uses `react-querybuilder` for complex filter UI
- Field registry for entity-specific filters
- Saved filters support via smart filters module

**Existing Filter Configs:**
- `contact-fields.ts` - Contact filtering
- `deal-fields.ts` - Deal filtering
- `quote-fields.ts`, `invoice-fields.ts`
- `company-fields.ts`, `booking-fields.ts`

**Reusable for Automotive:**
- ✅ Vehicle inventory filtering (make, model, year, price, status)
- ✅ Service job filtering (status, branch, technician, priority)
- ✅ Parts filtering (SKU, category, supplier, in-stock)
- ✅ Trade-in filtering (status, appraisal range, age)

**Create New:**
- `vehicle-fields.ts` - Make, Model, Year, VIN, Status, Price range
- `service-job-fields.ts` - Status, Branch, Assigned tech, Priority
- `parts-fields.ts` - SKU, Category, Supplier, Quantity
- `trade-in-fields.ts` - Status, Appraisal value, Condition

#### Empty State Pattern
**Source:** `components/ui/empty-state.tsx`

```typescript
<EmptyState
  icon={Car}
  title="No vehicles found"
  description="Add your first vehicle to get started"
  action={<Button>Add Vehicle</Button>}
/>
```

**Reusable for All Modules:** ✅

### 2.3 Card Components

#### Deal Card Pattern
**Source:** `components/deals/DealCard.tsx`

**Features:**
- Drag handle for kanban
- Entity name + association
- Value + probability badge
- Date + days-in-stage
- Tags + owner avatar
- Status badges (won/lost)
- Action dropdown menu

**Extend for Automotive:**

**VehicleCard:**
```typescript
<VehicleCard
  vehicle={vehicle}
  layout="grid" | "list"
  actions={['view', 'edit', 'mark-sold', 'delete']}
  badges={['status', 'age', 'branch']}
/>
// Shows: Thumbnail, Year Make Model, Stock#, Price, Branch, Days in inventory
```

**ServiceJobCard:**
```typescript
<ServiceJobCard
  job={job}
  showTechnician={true}
  showProgress={true}
/>
// Shows: Job#, Customer name, Vehicle, Status, Assigned tech, Progress bar
```

**TradeInCard:**
```typescript
<TradeInCard
  tradeIn={tradeIn}
  showAppraisalValue={true}
  showWorkflowStage={true}
/>
// Shows: Vehicle details, Appraisal value, Current stage, Approver
```

### 2.4 Form Patterns

#### Custom Fields System
**Source:** `components/custom-fields/CustomFieldInput.tsx`

**Supported Field Types:**
- text, long_text, number, currency
- date, datetime
- single_select, multi_select
- checkbox, url, email, phone

**Pattern:**
```typescript
<CustomFieldInput
  definition={fieldDef}
  value={values[fieldDef.fieldKey]}
  onChange={(val) => setValue(fieldDef.fieldKey, val)}
  error={errors[fieldDef.fieldKey]}
  disabled={loading}
/>
```

**Reusable for Automotive:**
- ✅ Vehicle custom fields (Dealer cost, Reconditioning budget, Custom packages)
- ✅ Service job custom fields (Customer wait time, Loaner vehicle, Extended warranty)
- ✅ Trade-in custom fields (Trade allowance, Payoff amount, Lien holder)

**Backend Support:** `backend/src/modules/custom-fields/` already implemented

#### Form Validation with react-hook-form + Zod
**Pattern (inferred from codebase):**
```typescript
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

const form = useForm({
  resolver: zodResolver(createVehicleSchema),
  defaultValues: initialData
});
```

**Reusable for All Automotive Forms:** ✅

### 2.5 Workflow Visualization

#### Pipeline/Stage Pattern
**Source:** `components/deals/KanbanBoard.tsx`

**Features:**
- Drag-and-drop cards between stages
- Stage headers with count + total value
- Color-coded stages
- Move actions in card dropdown
- Add new item per stage

**Extend for Automotive:**

**Trade-In Workflow Board:**
```typescript
<WorkflowBoard
  stages={tradeInStages} // Submitted → Appraised → Approved → Completed
  items={tradeIns}
  onMove={handleMoveStage}
  onAddItem={handleCreateTradeIn}
  renderCard={(tradeIn) => <TradeInCard tradeIn={tradeIn} />}
/>
```

**Recon Workflow Board:**
```typescript
<WorkflowBoard
  stages={reconStages} // Intake → Inspection → In Progress → QC → Ready
  items={reconTasks}
  groupBy="branchId" // Show multiple boards (one per branch)
/>
```

**Gap:** KanbanBoard is tightly coupled to deals
**Recommendation:** Extract `<GenericWorkflowBoard>` that accepts entity type

### 2.6 Timeline Component

#### Entity Timeline
**Source:** `components/timeline/EntityTimeline.tsx`

**Features:**
- Unified activity feed (activities, stage changes, quote events)
- Type-specific icons and colors
- Expandable detail view
- Navigation links to related entities
- Load more pagination

**Item Types:**
- `activity` - Notes, calls, meetings, tasks
- `stage_change` - Pipeline movement
- `quote_event` - Sent, viewed, accepted, rejected

**Reusable for Automotive:**
- ✅ Vehicle history timeline
- ✅ Service job activity feed
- ✅ Trade-in workflow history
- ✅ Customer interaction history

**Add New Item Types:**
```typescript
type TimelineItemType =
  | 'activity' | 'stage_change' | 'quote_event'
  // Add automotive types
  | 'test_drive'
  | 'appraisal_update'
  | 'service_milestone'
  | 'parts_received'
  | 'inspection_completed';
```

---

## 3. Identified Abstraction Opportunities

### 3.1 Generic Workflow/Stage System

**Current State:**
- Pipeline + PipelineStage models exist
- Deals use pipelines for stage flow
- Stage history tracking implemented
- Frontend has KanbanBoard component

**Gap:**
- Pipeline is hardcoded to deals only
- No approval workflow abstraction
- No generic stage validation rules

**Recommended Abstraction:**

#### Backend: Generic Workflow Engine

```prisma
// Generic workflow that can be used by any entity
model Workflow {
  id          String @id @default(uuid())
  tenantId    String
  entityType  String // 'deal' | 'tradeIn' | 'recon' | 'serviceJob'
  name        String
  description String?
  isActive    Boolean @default(true)
  stages      WorkflowStage[]
  // ... audit fields
}

model WorkflowStage {
  id            String @id @default(uuid())
  workflowId    String
  name          String
  order         Int
  color         String
  requiresApproval Boolean @default(false)
  approverRoles Json? // ['manager', 'gm']
  autoTransitions Json? // Rules for automatic stage progression
  validations   Json? // Required fields, conditions to enter
  // ... audit fields
}

model WorkflowHistory {
  id         String @id @default(uuid())
  entityType String
  entityId   String
  fromStageId String?
  toStageId   String
  movedBy     String
  movedAt     DateTime @default(now())
  duration    Int? // Seconds in previous stage
  approvedBy  String? // For approval-required stages
  notes       String?

  @@index([entityType, entityId])
}
```

**Usage:**
```typescript
// Vehicle inventory stages
const inventoryWorkflow = await workflowService.create({
  entityType: 'vehicle',
  name: 'Inventory Lifecycle',
  stages: [
    { name: 'In Transit', order: 0, color: '#9333ea' },
    { name: 'Recon', order: 1, color: '#f59e0b' },
    { name: 'Available', order: 2, color: '#10b981' },
    { name: 'Sold', order: 3, color: '#3b82f6', isTerminal: true }
  ]
});

// Trade-in workflow with approvals
const tradeInWorkflow = await workflowService.create({
  entityType: 'tradeIn',
  name: 'Trade-In Process',
  stages: [
    { name: 'Submitted', order: 0, color: '#6366f1' },
    { name: 'Appraised', order: 1, color: '#8b5cf6' },
    {
      name: 'Manager Approval',
      order: 2,
      color: '#f59e0b',
      requiresApproval: true,
      approverRoles: ['manager', 'gm']
    },
    { name: 'Approved', order: 3, color: '#10b981' }
  ]
});
```

**Benefits:**
- ✅ Reusable by vehicles, trade-ins, service jobs, recon tasks
- ✅ Approval workflows become configuration, not code
- ✅ Stage history tracking is generic
- ✅ Frontend can use same KanbanBoard for all

### 3.2 Media Gallery System

**Current State:**
- Storage service exists (`services/storage.service.ts`)
- File upload works for avatars and attachments
- No generic "entity has many photos" pattern

**Gap:**
- Every module implements its own photo handling
- No standard UI for photo galleries
- No ordering, captioning, or metadata

**Recommended Abstraction:**

#### Backend: MediaGallery Service

```prisma
model MediaItem {
  id          String @id @default(uuid())
  tenantId    String
  entityType  String // 'vehicle' | 'serviceJob' | 'appraisal' | 'contact'
  entityId    String
  type        MediaType // 'photo' | 'video' | 'document'
  fileUrl     String
  thumbnailUrl String?
  fileName    String
  fileSize    Int
  mimeType    String
  caption     String?
  order       Int @default(0)
  isPrimary   Boolean @default(false) // Primary photo
  metadata    Json? // { width, height, location, etc. }
  uploadedBy  String
  uploadedAt  DateTime @default(now())
  deletedAt   DateTime?

  @@index([entityType, entityId])
  @@index([tenantId, entityType])
  @@map("media_items")
}
```

**Service:**
```typescript
class MediaGalleryService {
  async uploadMedia(request, entityType, entityId, file) {
    // Upload to GCS
    const fileUrl = await storageService.uploadFile(file);

    // Create media item
    return prisma.mediaItem.create({
      data: {
        tenantId: request.tenant.id,
        entityType,
        entityId,
        fileUrl,
        fileName: file.name,
        uploadedBy: request.user.userId
      }
    });
  }

  async listMedia(entityType, entityId) {
    return prisma.mediaItem.findMany({
      where: { entityType, entityId, deletedAt: null },
      orderBy: [{ isPrimary: 'desc' }, { order: 'asc' }]
    });
  }

  async setPrimaryPhoto(id) { /* Update isPrimary */ }
  async reorderPhotos(ids: string[]) { /* Update order */ }
  async deleteMedia(id) { /* Soft delete */ }
}
```

#### Frontend: MediaGallery Component

```typescript
<MediaGallery
  entityType="vehicle"
  entityId={vehicleId}
  allowUpload={canEdit}
  allowReorder={canEdit}
  maxFiles={20}
  layout="grid" | "carousel"
  onPrimaryChange={handleSetPrimary}
/>
```

**Benefits:**
- ✅ Vehicles can have unlimited photos
- ✅ Service jobs can attach before/after photos
- ✅ Appraisals can document damage
- ✅ Contact avatars could use same system
- ✅ Consistent UX across platform

### 3.3 Branch Scoping Infrastructure

**Current State:**
- Tenant-level isolation exists
- No concept of branches/locations within tenant
- Access control is tenant-wide (own/team/all)

**Gap:**
- Automotive dealers have multiple branches
- Need to scope data by branch (vehicles, jobs, users)
- Need branch-level reporting and permissions

**Recommended Abstraction:**

#### Backend: Branch Model & Scoping

```prisma
model Branch {
  id          String @id @default(uuid())
  tenantId    String
  name        String // "Downtown Ford", "Airport Honda"
  code        String // "DT", "AP"
  address     String?
  phone       String?
  email       String?
  managerId   String? // Branch manager user ID
  isActive    Boolean @default(true)
  settings    Json @default("{}")
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  tenant      Tenant @relation(fields: [tenantId], references: [id])
  vehicles    Vehicle[]
  serviceJobs ServiceJob[]
  userBranches UserBranch[]

  @@unique([tenantId, code])
  @@index([tenantId])
  @@map("branches")
}

model UserBranch {
  userId    String
  branchId  String
  isDefault Boolean @default(false)

  user   User @relation(fields: [userId], references: [id])
  branch Branch @relation(fields: [branchId], references: [id])

  @@id([userId, branchId])
  @@map("user_branches")
}
```

**Enhanced Access Filter:**
```typescript
// Extend existing buildAccessFilter
function buildAccessFilter(request, options?) {
  const baseFilter = { tenantId: request.tenant.id };

  // NEW: Branch scoping
  const userBranches = request.tenantUser.assignedBranches;
  if (options?.branchField && userBranches?.length) {
    // User can only see records from their assigned branches
    baseFilter[options.branchField] = { in: userBranches };
  }

  // Existing owner-level scoping
  if (accessLevel === 'own' && options?.ownerField) {
    baseFilter[options.ownerField] = request.user.userId;
  }

  return baseFilter;
}

// Usage in vehicle service
async listVehicles(request, query) {
  const accessFilter = buildAccessFilter(request, {
    branchField: 'branchId' // NEW: scope by branch
  });
  // ...
}
```

**Benefits:**
- ✅ Multi-location dealers supported
- ✅ Users see only their branch data (unless admin)
- ✅ Branch-level dashboards and reports
- ✅ Generic enough for future use (e.g., regional offices for main platform)

### 3.4 Approval Workflow Service

**Current State:**
- No generic approval system
- Deal won/lost notifications exist
- No multi-step approval tracking

**Gap:**
- Trade-ins need manager approval over certain values
- Service jobs need parts approval
- Large discounts need GM approval
- No approval history or delegation

**Recommended Abstraction:**

```prisma
model ApprovalRequest {
  id          String @id @default(uuid())
  tenantId    String
  entityType  String // 'tradeIn' | 'discount' | 'serviceJob'
  entityId    String
  requestedBy String
  requestedAt DateTime @default(now())
  reason      String? // Why approval needed
  status      ApprovalStatus // 'pending' | 'approved' | 'rejected' | 'cancelled'
  approvedBy  String?
  approvedAt  DateTime?
  rejectedBy  String?
  rejectedAt  DateTime?
  rejectionReason String?
  notes       String?
  metadata    Json? // { tradeInValue: 15000, approvalThreshold: 10000 }

  @@index([tenantId, status])
  @@index([entityType, entityId])
  @@map("approval_requests")
}
```

**Service:**
```typescript
class ApprovalService {
  async requestApproval(request, {
    entityType,
    entityId,
    approverRoles,
    reason,
    metadata
  }) {
    // Create approval request
    const approval = await prisma.approvalRequest.create({
      data: {
        tenantId: request.tenant.id,
        entityType,
        entityId,
        requestedBy: request.user.userId,
        reason,
        metadata
      }
    });

    // Notify eligible approvers
    await this.notifyApprovers(approval, approverRoles);

    return approval;
  }

  async approve(request, approvalId, notes?) {
    // Check user has permission to approve
    // Update approval status
    // Trigger entity-specific callback (e.g., move trade-in to next stage)
    // Notify requester
  }

  async reject(request, approvalId, reason) {
    // Similar to approve but handles rejection
  }
}
```

**Usage:**
```typescript
// Trade-in over threshold needs approval
if (tradeIn.appraisalValue > 10000) {
  await approvalService.requestApproval(request, {
    entityType: 'tradeIn',
    entityId: tradeIn.id,
    approverRoles: ['manager', 'gm'],
    reason: `Trade-in appraisal: ${formatCurrency(tradeIn.appraisalValue)}`,
    metadata: { appraisalValue: tradeIn.appraisalValue, threshold: 10000 }
  });

  // Hold trade-in in "Pending Approval" stage
} else {
  // Auto-approve, move to next stage
}
```

**Benefits:**
- ✅ Generic for trade-ins, discounts, service jobs, etc.
- ✅ Approval history auditable
- ✅ Notification system integrated
- ✅ Can add delegation, escalation later

---

## 4. Module-by-Module Reuse Plan

### 4.1 Vehicle Inventory Module

**What to Reuse As-Is:**
- Backend:
  - Service structure pattern (`list`, `getById`, `create`, `update`, `delete`)
  - Pagination utilities (`parsePagination`, `buildPaginationMeta`)
  - Access filter (`buildAccessFilter` - extend for branch)
  - Validation with Zod schemas
  - Custom fields system
  - Activity logging
- Frontend:
  - Table components
  - Card pattern (base from DealCard)
  - Filter builder (create `vehicle-fields.ts`)
  - Empty state
  - Form components (Input, Select, etc.)
  - Skeleton loaders

**What to Extend:**
- Backend:
  - Add branch scoping to access filter
  - Add VIN validation helper
  - Add media gallery integration
  - Add workflow integration (inventory stages)
- Frontend:
  - Build `VehicleCard` component
  - Build `VehicleList` with automotive-specific filters
  - Build `VehicleForm` with VIN decoder integration

**What to Build New:**
- Backend:
  - VIN decoder service (external API integration)
  - Vehicle valuation service (KBB/NADA API)
  - Vehicle analytics (days in inventory, turn rate)
- Frontend:
  - VIN lookup component (auto-fill make/model/year)
  - Vehicle photo gallery (using new MediaGallery)
  - Vehicle specification display
  - Vehicle dashboard (inventory summary by status/branch)

### 4.2 Service Jobs Module

**What to Reuse As-Is:**
- Backend:
  - Full service pattern
  - Multi-assignee pattern (from deals - assign multiple techs)
  - Activity logging (service notes, customer calls)
  - Timeline (job history)
- Frontend:
  - KanbanBoard (extend for service workflow)
  - Timeline component (job activity feed)
  - Form components
  - Filter builder

**What to Extend:**
- Backend:
  - Add branch scoping
  - Add workflow with approval (for expensive repairs)
  - Add parts integration (link parts to jobs)
- Frontend:
  - Build `ServiceJobCard`
  - Build `ServiceJobBoard` (workflow visualization)
  - Build `PartsSelector` component

**What to Build New:**
- Backend:
  - Labor time estimation service
  - Parts availability check
  - Service pricing calculator
- Frontend:
  - Service estimate builder
  - Labor/parts breakdown component
  - Tech assignment scheduler

### 4.3 Trade-In Module

**What to Reuse As-Is:**
- Backend:
  - Service pattern
  - Workflow (stages + history)
  - Activity logging (appraisal notes)
  - Multi-contact pattern (buyer, seller, co-owner)
- Frontend:
  - KanbanBoard (trade-in workflow)
  - Card pattern
  - Timeline
  - Filter builder

**What to Extend:**
- Backend:
  - Add approval workflow integration
  - Add media gallery (damage photos)
  - Add valuation tracking (initial vs final appraisal)
- Frontend:
  - Build `TradeInCard`
  - Build appraisal form with photo upload
  - Build approval request UI

**What to Build New:**
- Backend:
  - Appraisal calculation service
  - Trade-in valuation API integration (KBB, etc.)
  - Payoff tracking
- Frontend:
  - Appraisal inspection checklist
  - Damage photo annotation tool
  - Trade-in comparison view (customer offer vs valuation)

### 4.4 Parts Inventory Module

**What to Reuse As-Is:**
- Backend:
  - Full service pattern (similar to Products module)
  - Custom fields
  - Filtering
- Frontend:
  - Table/list components
  - Filter builder
  - Form components
  - Empty state

**What to Extend:**
- Backend:
  - Add branch-level inventory tracking
  - Add supplier management
  - Add low-stock alerts
- Frontend:
  - Build `PartsSelector` (search, add to service job)
  - Build parts inventory dashboard

**What to Build New:**
- Backend:
  - Parts ordering service
  - Inventory reordering rules
  - Parts usage analytics
- Frontend:
  - Parts catalog browser
  - Parts order form
  - Stock alerts dashboard

### 4.5 Reconditioning Module

**What to Reuse As-Is:**
- Backend:
  - Service pattern
  - Workflow (recon stages)
  - Activity logging
  - Multi-assignee (team assigned to recon)
- Frontend:
  - KanbanBoard (recon workflow)
  - Timeline (recon history)
  - Checklist pattern (from tasks)

**What to Extend:**
- Backend:
  - Add parts integration (parts used in recon)
  - Add cost tracking
  - Add photo comparison (before/after)
- Frontend:
  - Build `ReconTaskCard`
  - Build recon checklist with photo upload

**What to Build New:**
- Backend:
  - Recon budget vs actual tracking
  - Recon time estimation
- Frontend:
  - Recon dashboard (vehicles in recon by stage)
  - Cost breakdown view

---

## 5. New Generic Components to Build

These components benefit BOTH the core platform AND automotive:

### 5.1 GenericWorkflowBoard Component

**Purpose:** Reusable workflow visualization for any entity type

**Interface:**
```typescript
<GenericWorkflowBoard<TEntity>
  workflow={workflow} // { id, name, stages[] }
  items={entities} // Any entity with stageId
  groupBy?: keyof TEntity // Optional grouping (e.g., branchId)
  renderCard={(item) => <CustomCard item={item} />}
  onMove={(itemId, toStageId) => moveItem(itemId, toStageId)}
  onAddItem={(stageId) => createItem(stageId)}
  permissions={{
    canMove: true,
    canCreate: true,
    canDelete: true
  }}
/>
```

**Benefits:**
- ✅ Deals, Trade-ins, Recon, Service Jobs all use same component
- ✅ Core platform can add workflow to other entities
- ✅ Consistent UX across all workflows

### 5.2 MediaGallery Component

**Purpose:** Generic photo/document gallery for any entity

**Interface:**
```typescript
<MediaGallery
  entityType="vehicle"
  entityId={vehicleId}
  allowUpload={permissions.canUpload}
  allowReorder={permissions.canReorder}
  allowDelete={permissions.canDelete}
  maxFiles={20}
  acceptedTypes={['image/jpeg', 'image/png']}
  layout="grid" | "carousel" | "list"
  primaryPhoto={primaryPhotoId}
  onPrimaryChange={handleSetPrimary}
  onUpload={handleUpload}
  onDelete={handleDelete}
  onReorder={handleReorder}
/>
```

**Benefits:**
- ✅ Vehicles, Service Jobs, Appraisals, Contacts all use same component
- ✅ Core platform can add galleries to companies, products, etc.
- ✅ Consistent upload/management UX

### 5.3 ApprovalWidget Component

**Purpose:** Generic approval request/status UI

**Interface:**
```typescript
<ApprovalWidget
  entityType="tradeIn"
  entityId={tradeInId}
  currentUserId={userId}
  approval={approvalRequest} // Or null if not needed
  onRequestApproval={handleRequestApproval}
  onApprove={handleApprove}
  onReject={handleReject}
/>

// Displays:
// - "Request Approval" button (if no approval exists)
// - "Pending Approval" status + approvers (if pending)
// - "Approve / Reject" buttons (if user can approve)
// - "Approved by X on Y" status (if approved)
// - "Rejected by X: reason" (if rejected)
```

**Benefits:**
- ✅ Trade-ins, Service Jobs, Discounts all use same widget
- ✅ Core platform can add approvals to quotes, deals, etc.
- ✅ Consistent approval UX

### 5.4 EntityHistoryTimeline Component

**Purpose:** Already exists as `EntityTimeline`, but enhance with more types

**Enhancements:**
```typescript
// Add support for custom item types
<EntityHistoryTimeline
  entityType="vehicle"
  entityId={vehicleId}
  itemTypes={[
    'activity',
    'stage_change',
    'test_drive',
    'service_job',
    'price_change',
    'media_uploaded'
  ]}
  customRenderers={{
    test_drive: (item) => <TestDriveItem item={item} />,
    price_change: (item) => <PriceChangeItem item={item} />
  }}
/>
```

**Benefits:**
- ✅ Richer history for all entities
- ✅ Extensible for any new timeline item type

### 5.5 FilterBuilder Enhancement

**Purpose:** Already exists, enhance with common automotive filters

**Add to Filter Registry:**
```typescript
// Common filter field types
const commonFilters = {
  priceRange: {
    type: 'range',
    label: 'Price',
    inputType: 'currency'
  },
  dateRange: {
    type: 'range',
    label: 'Date Range',
    inputType: 'date'
  },
  status: {
    type: 'select',
    label: 'Status',
    options: [] // Passed dynamically
  },
  branch: {
    type: 'multiselect',
    label: 'Branch',
    options: [] // From branches list
  }
};

// Vehicle-specific
export const vehicleFields = [
  { name: 'vin', label: 'VIN', type: 'text' },
  { name: 'make', label: 'Make', type: 'select' },
  { name: 'model', label: 'Model', type: 'select' },
  { name: 'year', label: 'Year', type: 'range' },
  { name: 'price', ...commonFilters.priceRange },
  { name: 'status', ...commonFilters.status },
  { name: 'branchId', ...commonFilters.branch },
  { name: 'daysInInventory', label: 'Days in Inventory', type: 'range' }
];
```

**Benefits:**
- ✅ Powerful filtering for automotive
- ✅ Reusable filter types for other modules

---

## 6. Implementation Priority

### Phase 1: Foundation (Build Before Automotive)

**Priority:** HIGH
**Timeline:** 1-2 weeks
**Owner:** Core team

1. **Branch Infrastructure**
   - Add Branch model to Prisma
   - Add UserBranch join table
   - Enhance `buildAccessFilter` for branch scoping
   - Add branch selection to user profile

2. **Workflow Abstraction**
   - Add Workflow/WorkflowStage models
   - Build WorkflowService
   - Migrate Deal pipeline to use generic workflow
   - Build GenericWorkflowBoard component

3. **Media Gallery System**
   - Add MediaItem model
   - Build MediaGalleryService
   - Build MediaGallery component
   - Migrate contact avatars to use MediaItem (optional)

**Deliverables:**
- Branch scoping works in existing modules (contacts, deals)
- Generic workflow can be used by deals
- Media gallery component tested with test entity

### Phase 2: Approval System (Before Trade-Ins)

**Priority:** MEDIUM
**Timeline:** 1 week
**Owner:** Core team

1. **Approval Infrastructure**
   - Add ApprovalRequest model
   - Build ApprovalService
   - Build ApprovalWidget component
   - Add approval notifications

**Deliverables:**
- Approval system tested with test entity
- Workflow can integrate with approvals

### Phase 3: Automotive Components (Parallel to Modules)

**Priority:** HIGH
**Timeline:** Ongoing
**Owner:** Automotive team

1. **Automotive-Specific Components**
   - VehicleCard
   - ServiceJobCard
   - TradeInCard
   - PartsSelector
   - VIN lookup component

2. **Automotive Filter Configs**
   - vehicle-fields.ts
   - service-job-fields.ts
   - trade-in-fields.ts
   - parts-fields.ts

**Deliverables:**
- Component library for automotive modules
- Filter configurations for all automotive entities

### Phase 4: Enhancement Opportunities (Future)

**Priority:** LOW
**Timeline:** Post-MVP

1. **Delegation & Escalation**
   - Approval delegation
   - Auto-escalation after timeout
   - Approval chains (multiple levels)

2. **Advanced Workflows**
   - Conditional transitions (if X then Y)
   - Parallel approvals (need 2 of 3 managers)
   - Time-based transitions (auto-close after 30 days)

3. **Media Enhancements**
   - Video support
   - 360° photo viewers
   - Photo annotations (mark damage on photos)

---

## 7. Success Criteria

### Code Reuse Metrics

**Target:** 70% code reuse for automotive modules

**Measurement:**
- Service layer: 80% reuse (standard patterns + branch scoping)
- UI components: 60% reuse (shadcn + custom automotive)
- Business logic: 50% new (automotive-specific)

### Sustainability Metrics

**Target:** Automotive strengthens core platform

**Indicators:**
- ✅ 3+ new generic components built
- ✅ Branch scoping available for core modules
- ✅ Workflow abstraction replaces deal-specific pipeline
- ✅ Media gallery used by 2+ entity types
- ✅ Approval system available for core features

### Quality Metrics

**Target:** Consistent patterns across platform

**Indicators:**
- ✅ All automotive modules follow service/controller/schema pattern
- ✅ All list views use same pagination utilities
- ✅ All workflows use GenericWorkflowBoard
- ✅ All entities with photos use MediaGallery
- ✅ All approvals use ApprovalService

---

## 8. Risks & Mitigations

### Risk: Abstraction Paralysis

**Description:** Over-abstracting slows down automotive delivery

**Mitigation:**
- Build abstractions only when 2+ use cases exist
- Start with automotive-specific, refactor to generic later
- Prioritize delivery over perfect abstraction

### Risk: Breaking Core Platform

**Description:** Branch/workflow changes break existing features

**Mitigation:**
- Feature flags for new abstractions
- Backward compatibility (branch scoping optional)
- Comprehensive testing before migration
- Gradual rollout (deals to generic workflow in phases)

### Risk: Technical Debt in Abstractions

**Description:** Generic components become bloated with special cases

**Mitigation:**
- Clear interfaces with extension points
- Composition over configuration where possible
- Regular refactoring sprints
- Documentation of patterns and anti-patterns

---

## Conclusion

The Zorah CRM codebase provides an excellent foundation for automotive implementation. By:

1. **Extending proven patterns** (service layer, validation, permissions)
2. **Building strategic abstractions** (workflow, media gallery, approvals)
3. **Creating reusable components** (cards, boards, filters, galleries)

We can deliver automotive features that:
- ✅ Accelerate development (70% code reuse)
- ✅ Maintain consistency (same UX patterns)
- ✅ Strengthen the platform (new generic capabilities)
- ✅ Enable future growth (branch scoping, workflows for all)

**Next Steps:**
1. Review and approve architecture
2. Build Phase 1 foundation (branches, workflow, media gallery)
3. Begin automotive module implementation using new abstractions
4. Continuously refactor and improve generic components

---

*Analysis completed: 2026-01-21*
*Analyst: Claude Opus 4.5*
*Codebase version: Main branch, commit 044df254*
