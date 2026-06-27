# Implementation Plan: Pipeline-Specific Fields & Booking Entity Linking

**Version:** 2.0
**Created:** 2026-01-14
**Updated:** 2026-01-14
**Status:** IMPLEMENTED
**Author:** Engineering Team

---

## Executive Summary

This implementation plan introduces two major enhancements to the Zorah CRM:

1. **Pipeline-Specific Custom Fields** - Allow each pipeline to define its own custom fields, enabling different workflows (Sales, Partnerships, Recruiting) to track different data without field pollution.

2. **Booking Entity Linking** - Connect bookings to Contacts, Companies, and Deals for complete relationship visibility and improved CRM data hygiene.

### Business Value

| Feature | Problem Solved | User Benefit |
|---------|---------------|--------------|
| Pipeline Fields | Different sales processes need different data | Marketing pipeline tracks "Campaign Source", Sales tracks "Competitor" |
| Booking → Contact | Bookings are isolated from CRM | See all meetings on a Contact's timeline |
| Booking → Company | No B2B booking analytics | Track "Company XYZ booked 5 consultations this month" |
| Booking → Deal | Can't link meetings to opportunities | Associate discovery calls with active deals |

---

## Discovery Summary

### Existing Patterns Identified

#### Custom Fields Architecture
- **Model:** `CrmCustomFieldDefinition` with `entityType` (contact/deal/company)
- **Storage:** JSON `customFields` column on each entity
- **Validation:** `customFieldService.validateValues()` checks against definitions
- **Frontend:** `CustomFieldsSection` + `CustomFieldInput` components
- **API Pattern:** Service class singleton with CRUD + reorder + validate

#### Pipeline Architecture
- **Model:** `Pipeline` → `PipelineStage[]` (one-to-many with cascade delete)
- **Service:** Class-based with dependency injection in routes
- **Frontend:** `Pipelines.tsx` page + `PipelineBuilderDialog` component
- **Deals:** Reference `pipelineId` + `stageId`, store global `customFields`

#### Booking Architecture
- **Model:** Has `contactId`, `companyId`, `dealId` columns (optional FKs)
- **API Gap:** `createBookingSchema` doesn't accept these entity links
- **Public Booking:** Creates contact by email match or auto-creation
- **Service:** Functional pattern (not class-based)

#### Migration Conventions
- **Naming:** `YYYYMMDD_description` or `YYYYMMDDHHMMSS_description`
- **Structure:** Phased (CREATE TYPE → ALTER TABLE → CREATE INDEX)
- **Patterns:** CASCADE delete, JSONB for flexible data, DECIMAL(15,2) for money

---

## Part 1: Pipeline-Specific Custom Fields

### 1.1 Product Requirements

#### What Users Can Do
1. **Define fields per pipeline** - Each pipeline has its own set of custom fields
2. **Fields appear on deals** - When viewing/editing a deal, see fields for that deal's pipeline
3. **Fields stay with deals** - If a deal moves to a different pipeline, its pipeline fields are preserved (orphaned but accessible)
4. **Reorder and manage fields** - Same UX as existing custom fields, scoped to pipeline
5. **Validate required fields** - Pipeline fields can be required when creating/updating deals

#### What Users Cannot Do (Scope Boundaries)
- Fields do NOT affect bulk deal imports (future enhancement)
- Fields do NOT appear in list views or filters (future enhancement)
- Fields do NOT support conditional logic between fields (future enhancement)

### 1.2 Data Model Changes

#### New Prisma Model

```prisma
// Pipeline-specific custom field definitions
// These are "List Attributes" in Attio terminology
model PipelineFieldDefinition {
  id          String              @id @default(uuid())
  pipelineId  String              @map("pipeline_id")
  fieldKey    String              @map("field_key")
  name        String
  description String?
  fieldType   CrmCustomFieldType  @map("field_type")
  options     Json?               // For select types
  isRequired  Boolean             @default(false) @map("is_required")
  minValue    Float?              @map("min_value")
  maxValue    Float?              @map("max_value")
  maxLength   Int?                @map("max_length")
  isActive    Boolean             @default(true) @map("is_active")
  order       Int                 @default(0)
  createdBy   String?             @map("created_by")
  createdAt   DateTime            @default(now()) @map("created_at")
  updatedAt   DateTime            @updatedAt @map("updated_at")

  pipeline    Pipeline            @relation(fields: [pipelineId], references: [id], onDelete: Cascade)
  creator     User?               @relation("PipelineFieldCreator", fields: [createdBy], references: [id])

  @@unique([pipelineId, fieldKey])
  @@index([pipelineId])
  @@map("pipeline_field_definitions")
}

// Add relation to Pipeline model
model Pipeline {
  // ... existing fields
  fieldDefinitions  PipelineFieldDefinition[]
}

// Add relation to User model
model User {
  // ... existing fields
  createdPipelineFields  PipelineFieldDefinition[] @relation("PipelineFieldCreator")
}
```

#### Deal Model Extension

```prisma
model Deal {
  // ... existing fields
  customFields      Json    @default("{}") @map("custom_fields")      // Global (existing)
  pipelineFields    Json    @default("{}") @map("pipeline_fields")    // NEW: Pipeline-specific
}
```

### 1.3 Migration Strategy

**Migration File:** `YYYYMMDDHHMMSS_add_pipeline_field_definitions`

```sql
-- Pipeline-Specific Custom Fields Migration
-- Enables different pipelines to track different data on deals

-- ============================================================================
-- PHASE 1: Create pipeline_field_definitions table
-- ============================================================================

CREATE TABLE "pipeline_field_definitions" (
    "id" TEXT NOT NULL,
    "pipeline_id" TEXT NOT NULL,
    "field_key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "field_type" "CrmCustomFieldType" NOT NULL,
    "options" JSONB,
    "is_required" BOOLEAN NOT NULL DEFAULT false,
    "min_value" DOUBLE PRECISION,
    "max_value" DOUBLE PRECISION,
    "max_length" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 0,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pipeline_field_definitions_pkey" PRIMARY KEY ("id")
);

-- Unique constraint: one field key per pipeline
ALTER TABLE "pipeline_field_definitions"
    ADD CONSTRAINT "pipeline_field_definitions_pipeline_id_field_key_key"
    UNIQUE ("pipeline_id", "field_key");

-- Foreign keys
ALTER TABLE "pipeline_field_definitions"
    ADD CONSTRAINT "pipeline_field_definitions_pipeline_id_fkey"
    FOREIGN KEY ("pipeline_id") REFERENCES "pipelines"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "pipeline_field_definitions"
    ADD CONSTRAINT "pipeline_field_definitions_created_by_fkey"
    FOREIGN KEY ("created_by") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

-- Index for efficient queries
CREATE INDEX "pipeline_field_definitions_pipeline_id_idx"
    ON "pipeline_field_definitions"("pipeline_id");


-- ============================================================================
-- PHASE 2: Add pipeline_fields column to deals
-- ============================================================================

ALTER TABLE "deals" ADD COLUMN "pipeline_fields" JSONB NOT NULL DEFAULT '{}';
```

### 1.4 Backend Implementation

#### File Structure
```
backend/src/modules/pipeline-fields/
├── pipeline-field.controller.ts
├── pipeline-field.routes.ts
├── pipeline-field.schema.ts
├── pipeline-field.service.ts
└── index.ts
```

#### Schema Definition (`pipeline-field.schema.ts`)

Key schemas following existing `custom-field.schema.ts` patterns:

```typescript
// Re-use existing field types from custom-field.schema.ts
import { crmCustomFieldTypes } from '../custom-fields/custom-field.schema.js';

// Field key validation (same as custom fields)
const fieldKeySchema = z
  .string()
  .min(1, 'Field key is required')
  .max(50, 'Field key must be at most 50 characters')
  .regex(
    /^[a-z][a-z0-9_]*$/,
    'Field key must start with a letter and contain only lowercase letters, numbers, and underscores'
  );

// Create pipeline field definition
export const createPipelineFieldSchema = z
  .object({
    fieldKey: fieldKeySchema,
    name: z.string().min(1).max(100),
    description: z.string().max(500).optional().nullable(),
    fieldType: z.enum(crmCustomFieldTypes),
    options: z.array(z.string().min(1).max(100)).optional().nullable(),
    isRequired: z.boolean().optional().default(false),
    minValue: z.number().optional().nullable(),
    maxValue: z.number().optional().nullable(),
    maxLength: z.number().int().positive().optional().nullable(),
    order: z.number().int().min(0).optional(),
  })
  .refine(/* same refinements as custom fields */);

// Update, list, reorder schemas following same pattern
```

#### Service Class (`pipeline-field.service.ts`)

Following `CustomFieldService` pattern:

```typescript
class PipelineFieldService {
  /**
   * List all field definitions for a pipeline
   */
  async list(
    request: FastifyRequest,
    pipelineId: string,
    includeInactive = false
  ): Promise<PipelineFieldResponse[]>

  /**
   * Get single field definition
   */
  async getById(
    request: FastifyRequest,
    pipelineId: string,
    fieldId: string
  ): Promise<PipelineFieldResponse>

  /**
   * Create field definition for pipeline
   */
  async create(
    request: FastifyRequest,
    pipelineId: string,
    input: CreatePipelineFieldInput
  ): Promise<PipelineFieldResponse>

  /**
   * Update field definition
   */
  async update(
    request: FastifyRequest,
    pipelineId: string,
    fieldId: string,
    input: UpdatePipelineFieldInput
  ): Promise<PipelineFieldResponse>

  /**
   * Delete field definition
   * Note: Does not remove values from deal.pipelineFields
   */
  async delete(
    request: FastifyRequest,
    pipelineId: string,
    fieldId: string
  ): Promise<void>

  /**
   * Reorder fields within pipeline
   */
  async reorder(
    request: FastifyRequest,
    pipelineId: string,
    fieldIds: string[]
  ): Promise<PipelineFieldResponse[]>

  /**
   * Validate pipeline field values against definitions
   * Called when creating/updating deals
   */
  async validateValues(
    request: FastifyRequest,
    pipelineId: string,
    values: Record<string, unknown>
  ): Promise<PipelineFieldValidationResult>
}

export const pipelineFieldService = new PipelineFieldService();
```

#### Routes (`pipeline-field.routes.ts`)

Nested under pipelines (following stage route pattern):

```typescript
export default async function pipelineFieldRoutes(app: FastifyInstance) {
  // List fields for pipeline
  app.get('/:pipelineId/fields', {
    preHandler: [authenticate, requireTenant, requirePermission('pipelines', 'read')],
    handler: controller.list,
  });

  // Get single field
  app.get('/:pipelineId/fields/:fieldId', {
    preHandler: [authenticate, requireTenant, requirePermission('pipelines', 'read')],
    handler: controller.getById,
  });

  // Create field
  app.post('/:pipelineId/fields', {
    preHandler: [authenticate, requireTenant, requirePermission('pipelines', 'update')],
    handler: controller.create,
  });

  // Update field
  app.patch('/:pipelineId/fields/:fieldId', {
    preHandler: [authenticate, requireTenant, requirePermission('pipelines', 'update')],
    handler: controller.update,
  });

  // Delete field
  app.delete('/:pipelineId/fields/:fieldId', {
    preHandler: [authenticate, requireTenant, requirePermission('pipelines', 'update')],
    handler: controller.delete,
  });

  // Reorder fields
  app.put('/:pipelineId/fields/reorder', {
    preHandler: [authenticate, requireTenant, requirePermission('pipelines', 'update')],
    handler: controller.reorder,
  });
}
```

#### Deal Service Integration

Modify `deal.service.ts` to validate pipeline fields:

```typescript
// In create() and update() methods:

// Validate pipeline-specific custom fields if provided
if (input.pipelineFields) {
  const validationResult = await pipelineFieldService.validateValues(
    request,
    input.pipelineId,
    input.pipelineFields
  );

  if (!validationResult.valid) {
    throw new BadRequestError('Pipeline field validation failed', {
      errors: validationResult.errors
    });
  }
}

// Save to deal.pipelineFields
```

### 1.5 Frontend Implementation

#### New Hooks (`usePipelineFields.ts`)

Following `useCustomFields.ts` pattern exactly:

```typescript
// Query keys
export const pipelineFieldKeys = {
  all: ['pipeline-fields'] as const,
  lists: () => [...pipelineFieldKeys.all, 'list'] as const,
  list: (pipelineId: string, includeInactive?: boolean) =>
    [...pipelineFieldKeys.lists(), pipelineId, { includeInactive }] as const,
  details: () => [...pipelineFieldKeys.all, 'detail'] as const,
  detail: (pipelineId: string, fieldId: string) =>
    [...pipelineFieldKeys.details(), pipelineId, fieldId] as const,
}

export function usePipelineFields(pipelineId: string, includeInactive = false)
export function usePipelineField(pipelineId: string, fieldId: string)
export function useCreatePipelineField()
export function useUpdatePipelineField()
export function useDeletePipelineField()
export function useReorderPipelineFields()
```

#### New Components

**`PipelineFieldsSection.tsx`** - Render fields for a deal's pipeline

```typescript
interface PipelineFieldsSectionProps {
  pipelineId: string;
  values: Record<string, unknown>;
  onChange: (values: Record<string, unknown>) => void;
  errors?: Record<string, string>;
  disabled?: boolean;
}

export function PipelineFieldsSection({
  pipelineId,
  values,
  onChange,
  errors = {},
  disabled = false,
}: PipelineFieldsSectionProps) {
  const { data: fields, isLoading, error } = usePipelineFields(pipelineId, false);

  // Reuse CustomFieldInput for individual field rendering
  // Same pattern as CustomFieldsSection
}
```

**`PipelineFieldsManager.tsx`** - Admin UI for managing pipeline fields

To be added to `PipelineBuilderDialog` or as a separate tab/section in pipeline edit.

#### Integration Points

1. **CreateDealDialog** - Add `PipelineFieldsSection` after global custom fields
2. **DealDetailPage** - Display pipeline fields in appropriate section
3. **PipelineBuilderDialog** - Add "Custom Fields" tab for field management

### 1.6 Testing Checklist

- [ ] Create pipeline field definition
- [ ] Update pipeline field definition
- [ ] Delete pipeline field definition (no deals affected)
- [ ] Reorder pipeline fields
- [ ] Create deal with pipeline field values
- [ ] Update deal pipeline field values
- [ ] Required field validation on deal create
- [ ] Required field validation on deal update
- [ ] Pipeline deletion cascades field definitions
- [ ] Field type validation (text, number, select, etc.)
- [ ] Frontend form renders correctly
- [ ] Frontend validation messages display

---

## Part 2: Booking Entity Linking

### 2.1 Product Requirements

#### What Users Can Do
1. **Link booking to contact** - When creating internal booking, select existing contact
2. **Link booking to company** - Select company for B2B tracking
3. **Link booking to deal** - Associate booking with an active opportunity
4. **Auto-link on public booking** - Match guest email to existing contact
5. **View bookings on entity timelines** - See related bookings on Contact/Company/Deal views

#### What Users Cannot Do (Scope Boundaries)
- Auto-create deals from bookings (future enhancement)
- Mandatory linking (all links remain optional)
- Bulk link existing bookings (future enhancement)

### 2.2 Data Model Changes

The schema already has the FK columns. We need to:

1. Add `companyId` to `Booking` model (if not present)
2. Add reverse relations from Contact, Company, Deal to Booking

#### Schema Verification and Updates

```prisma
model Booking {
  // ... existing fields
  contactId          String?       @map("contact_id")
  companyId          String?       @map("company_id")  // VERIFY EXISTS
  dealId             String?       @map("deal_id")     // VERIFY EXISTS

  // Relations
  contact            Contact?      @relation(fields: [contactId], references: [id])
  company            Company?      @relation(fields: [companyId], references: [id])  // ADD IF MISSING
  deal               Deal?         @relation(fields: [dealId], references: [id])     // ADD IF MISSING
}

// Add reverse relations
model Contact {
  // ... existing fields
  bookings           Booking[]
}

model Company {
  // ... existing fields
  bookings           Booking[]
}

model Deal {
  // ... existing fields
  bookings           Booking[]
}
```

### 2.3 Migration Strategy

**Migration File:** `YYYYMMDDHHMMSS_add_booking_entity_relations`

```sql
-- Booking Entity Linking Migration
-- Adds company relation and ensures proper FK constraints for entity linking

-- ============================================================================
-- PHASE 1: Add company_id column if not exists
-- ============================================================================

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'bookings' AND column_name = 'company_id'
    ) THEN
        ALTER TABLE "bookings" ADD COLUMN "company_id" TEXT;
    END IF;
END $$;

-- ============================================================================
-- PHASE 2: Add foreign key constraints (if not exist)
-- ============================================================================

-- Contact FK (verify/add)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'bookings_contact_id_fkey'
    ) THEN
        ALTER TABLE "bookings"
            ADD CONSTRAINT "bookings_contact_id_fkey"
            FOREIGN KEY ("contact_id") REFERENCES "contacts"("id")
            ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

-- Company FK (add)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'bookings_company_id_fkey'
    ) THEN
        ALTER TABLE "bookings"
            ADD CONSTRAINT "bookings_company_id_fkey"
            FOREIGN KEY ("company_id") REFERENCES "companies"("id")
            ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

-- Deal FK (verify/add)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'bookings_deal_id_fkey'
    ) THEN
        ALTER TABLE "bookings"
            ADD CONSTRAINT "bookings_deal_id_fkey"
            FOREIGN KEY ("deal_id") REFERENCES "deals"("id")
            ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

-- ============================================================================
-- PHASE 3: Add indexes for efficient queries
-- ============================================================================

CREATE INDEX IF NOT EXISTS "bookings_contact_id_idx" ON "bookings"("contact_id");
CREATE INDEX IF NOT EXISTS "bookings_company_id_idx" ON "bookings"("company_id");
CREATE INDEX IF NOT EXISTS "bookings_deal_id_idx" ON "bookings"("deal_id");
```

### 2.4 Backend Implementation

#### Schema Updates (`scheduler.schema.ts`)

```typescript
// Update createBookingSchema
export const createBookingSchema = z.object({
  meetingTypeId: z.string().uuid('Invalid meeting type ID'),
  startTime: z.string().datetime(),
  guestName: z.string().min(1, 'Name is required').max(100),
  guestEmail: z.string().email('Invalid email'),
  guestPhone: z.string().max(20).optional().nullable(),
  guestNotes: z.string().max(1000).optional().nullable(),
  timezone: z.string().default('Africa/Johannesburg'),

  // NEW: Entity linking (optional)
  contactId: z.string().uuid().optional().nullable(),
  companyId: z.string().uuid().optional().nullable(),
  dealId: z.string().uuid().optional().nullable(),

  // Paid appointment fields (existing)
  numberOfAttendees: z.number().int().min(1).max(100).optional().default(1),
  attendeeDetails: z.array(attendeeDetailSchema).max(100).optional().nullable(),
  actualDuration: z.number().int().min(5).max(480).optional().nullable(),
  productVariableValues: z.record(z.any()).optional().nullable(),
});

// Update updateBookingSchema
export const updateBookingSchema = z.object({
  // ... existing fields

  // NEW: Allow updating entity links
  contactId: z.string().uuid().optional().nullable(),
  companyId: z.string().uuid().optional().nullable(),
  dealId: z.string().uuid().optional().nullable(),
});
```

#### Service Updates (`scheduler.service.ts`)

```typescript
export async function createBooking(
  tenantId: string,
  hostUserId: string,
  input: CreateBookingInput
) {
  // ... existing validation

  // NEW: Validate entity ownership
  if (input.contactId) {
    const contact = await prisma.contact.findFirst({
      where: { id: input.contactId, tenantId, deletedAt: null },
    });
    if (!contact) {
      throw new BadRequestError('Contact not found or does not belong to this tenant');
    }
  }

  if (input.companyId) {
    const company = await prisma.company.findFirst({
      where: { id: input.companyId, tenantId, deletedAt: null },
    });
    if (!company) {
      throw new BadRequestError('Company not found or does not belong to this tenant');
    }
  }

  if (input.dealId) {
    const deal = await prisma.deal.findFirst({
      where: { id: input.dealId, tenantId, deletedAt: null },
    });
    if (!deal) {
      throw new BadRequestError('Deal not found or does not belong to this tenant');
    }
  }

  // Create booking with entity links
  const booking = await prisma.booking.create({
    data: {
      // ... existing fields
      contactId: input.contactId ?? null,
      companyId: input.companyId ?? null,
      dealId: input.dealId ?? null,
    },
  });

  // ... rest of function
}
```

#### Public Booking Auto-Linking

```typescript
export async function createPublicBooking(
  tenantSlug: string,
  meetingSlug: string,
  input: PublicBookingInput
) {
  const { tenant, meetingType } = await getPublicMeetingTypeInternal(tenantSlug, meetingSlug);

  // AUTO-LINK: Find or create contact by email
  let contactId: string | null = null;

  const existingContact = await prisma.contact.findFirst({
    where: {
      tenantId: tenant.id,
      email: input.guestEmail.toLowerCase(),
      deletedAt: null,
    },
    select: { id: true, companyId: true },
  });

  if (existingContact) {
    contactId = existingContact.id;

    // If contact has a company, link booking to company too
    const companyId = existingContact.companyId;

    return createBooking(tenant.id, meetingType.userId, {
      ...input,
      meetingTypeId: meetingType.id,
      contactId,
      companyId,
    });
  }

  // For paid appointments, auto-create contact
  if (meetingType.bookingMode === 'appointment') {
    const newContact = await prisma.contact.create({
      data: {
        tenantId: tenant.id,
        firstName: input.guestName.split(' ')[0] || input.guestName,
        lastName: input.guestName.split(' ').slice(1).join(' ') || '',
        email: input.guestEmail.toLowerCase(),
        phone: input.guestPhone || null,
        ownerId: meetingType.userId,
        createdBy: meetingType.userId,
        source: 'booking',
      },
    });
    contactId = newContact.id;
  }

  return createBooking(tenant.id, meetingType.userId, {
    ...input,
    meetingTypeId: meetingType.id,
    contactId,
  });
}
```

#### Entity Timeline Queries

Add to contact, company, and deal services:

```typescript
// In contact.service.ts
async getBookings(request: FastifyRequest, contactId: string) {
  const tenantId = request.tenant!.id;

  return prisma.booking.findMany({
    where: {
      tenantId,
      contactId,
      status: { not: 'cancelled' },
    },
    orderBy: { startTime: 'desc' },
    include: {
      meetingType: {
        select: { name: true, duration: true, bookingMode: true },
      },
    },
  });
}
```

### 2.5 Frontend Implementation

#### Schema Updates (`types/api.ts`)

```typescript
export interface Booking {
  // ... existing fields
  contactId?: string | null;
  companyId?: string | null;
  dealId?: string | null;
  contact?: Contact | null;
  company?: Company | null;
  deal?: Deal | null;
}

export interface CreateBookingInput {
  // ... existing fields
  contactId?: string | null;
  companyId?: string | null;
  dealId?: string | null;
}
```

#### Booking Form Updates

Add entity selection to booking creation form:

```typescript
// In booking creation dialog/form
<div className="space-y-4">
  {/* Existing fields */}

  {/* Entity Linking Section */}
  <div className="border-t pt-4 mt-4">
    <h4 className="text-sm font-medium mb-3">Link to CRM</h4>

    <div className="space-y-3">
      <ContactCombobox
        value={contactId}
        onChange={setContactId}
        label="Contact"
        placeholder="Search contacts..."
      />

      <CompanyCombobox
        value={companyId}
        onChange={setCompanyId}
        label="Company"
        placeholder="Search companies..."
      />

      <DealCombobox
        value={dealId}
        onChange={setDealId}
        label="Deal"
        placeholder="Search deals..."
      />
    </div>
  </div>
</div>
```

#### Timeline Integration

Add bookings to entity timelines:

```typescript
// In ContactDetail.tsx timeline section
const { data: bookings } = useContactBookings(contactId);

// Render in timeline
{bookings?.map(booking => (
  <TimelineItem
    key={booking.id}
    icon={<Calendar className="h-4 w-4" />}
    title={booking.meetingType.name}
    description={`${format(booking.startTime, 'PPp')} - ${booking.guestName}`}
    date={booking.createdAt}
    type="booking"
  />
))}
```

### 2.6 Testing Checklist

- [ ] Create booking with contact link
- [ ] Create booking with company link
- [ ] Create booking with deal link
- [ ] Create booking with all three links
- [ ] Update booking entity links
- [ ] Clear entity links (set to null)
- [ ] Public booking auto-links to existing contact
- [ ] Public booking auto-creates contact for paid appointments
- [ ] Entity validation (wrong tenant rejected)
- [ ] Bookings appear on contact timeline
- [ ] Bookings appear on company timeline
- [ ] Bookings appear on deal timeline
- [ ] Entity deletion sets booking FK to null (not cascade delete)

---

## Part 3: Documentation Updates

### 3.1 Sequences Module Documentation Note

Add the following to sequences documentation:

> **Future Enhancement: Deal Context for Sequences**
>
> Currently, sequence enrollments are contact-scoped only. A future enhancement will add `dealId` to `SequenceEnrollment`, allowing:
> - Associate nurture sequences with specific opportunities
> - Track which email sequences influenced deal progression
> - Attribute sequence engagement to deal outcomes
>
> This is tracked for implementation post-MVP.

### 3.2 API Documentation Updates

Document new endpoints:

```yaml
# Pipeline Fields
GET    /pipelines/:pipelineId/fields
GET    /pipelines/:pipelineId/fields/:fieldId
POST   /pipelines/:pipelineId/fields
PATCH  /pipelines/:pipelineId/fields/:fieldId
DELETE /pipelines/:pipelineId/fields/:fieldId
PUT    /pipelines/:pipelineId/fields/reorder

# Booking Entity Links (on existing endpoints)
POST   /scheduler/bookings      # Now accepts contactId, companyId, dealId
PATCH  /scheduler/bookings/:id  # Now accepts contactId, companyId, dealId

# Entity Timeline Additions
GET    /contacts/:id/bookings
GET    /companies/:id/bookings
GET    /deals/:id/bookings
```

---

## Implementation Order

### Phase 1: Database Layer (Day 1)
1. Create migration for `pipeline_field_definitions` table
2. Add `pipeline_fields` column to deals
3. Create migration for booking entity linking
4. Run migrations and verify schema

### Phase 2: Backend - Pipeline Fields (Day 2-3)
1. Create `pipeline-fields` module structure
2. Implement schema, service, controller, routes
3. Integrate validation into deal service
4. Add to app.ts route registration
5. Test API endpoints

### Phase 3: Backend - Booking Linking (Day 3-4)
1. Update scheduler schemas
2. Add entity validation to booking service
3. Implement public booking auto-linking
4. Add timeline query methods
5. Test API endpoints

### Phase 4: Frontend - Pipeline Fields (Day 4-5)
1. Create `usePipelineFields` hook
2. Create `PipelineFieldsSection` component
3. Integrate into deal create/edit forms
4. Add field management to pipeline settings
5. Test UI flows

### Phase 5: Frontend - Booking Linking (Day 5-6)
1. Update booking types
2. Add entity selectors to booking form
3. Integrate bookings into entity timelines
4. Test UI flows

### Phase 6: Testing & Polish (Day 6-7)
1. End-to-end testing
2. Edge case handling
3. Performance verification
4. Documentation finalization

---

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Migration fails on production | Low | High | Test on staging first, use idempotent SQL |
| Pipeline field validation breaks deal creation | Medium | High | Graceful degradation - skip validation if fields not configured |
| Booking auto-linking creates duplicates | Low | Medium | Use unique constraint on (tenantId, email) for contacts |
| Performance impact on entity timelines | Low | Medium | Add proper indexes, paginate results |

---

## Success Metrics

1. **Pipeline Fields Adoption** - % of pipelines with custom fields defined
2. **Booking Link Rate** - % of bookings linked to at least one entity
3. **Auto-Link Success** - % of public bookings matched to existing contacts
4. **Timeline Engagement** - Views of bookings in entity timelines

---

## Appendix: Code Snippets Reference

### A. Full Type Definitions

See `frontend/src/types/api.ts` and `backend/src/modules/*/schema.ts` for complete type definitions.

### B. Existing Pattern References

- Custom Fields: `backend/src/modules/custom-fields/`
- Pipelines: `backend/src/modules/pipelines/`
- Scheduler: `backend/src/modules/scheduler/`

### C. Migration History Reference

Recent migrations in `backend/prisma/migrations/` demonstrate established patterns for:
- Enum creation
- Column addition
- Foreign key constraints
- Index creation

---

## Implementation Summary (Completed 2026-01-14)

### Files Created/Modified

#### Database
- `backend/prisma/schema.prisma` - Added PipelineFieldDefinition model, booking entity relations
- `backend/prisma/migrations/20260114_add_pipeline_fields_and_booking_relations/migration.sql` - SQL migration (run via Supabase SQL Editor)

#### Backend - Pipeline Fields Module
- `backend/src/modules/pipeline-fields/pipeline-field.schema.ts` - Zod schemas
- `backend/src/modules/pipeline-fields/pipeline-field.service.ts` - Service class (CRUD + validation)
- `backend/src/modules/pipeline-fields/pipeline-field.controller.ts` - Controller
- `backend/src/modules/pipeline-fields/pipeline-field.routes.ts` - Routes under /pipelines/:pipelineId/fields
- `backend/src/modules/pipeline-fields/index.ts` - Module exports
- `backend/src/app.ts` - Route registration

#### Backend - Scheduler Updates
- `backend/src/modules/scheduler/scheduler.schema.ts` - Added contactId, companyId, dealId to createBookingSchema and updateBookingSchema
- `backend/src/modules/scheduler/scheduler.service.ts` - Added entity validation and auto-linking

#### Frontend - Pipeline Fields
- `frontend/src/hooks/api/usePipelineFields.ts` - TanStack Query hooks
- `frontend/src/hooks/api/index.ts` - Export hooks
- `frontend/src/components/pipeline-fields/PipelineFieldInput.tsx` - Individual field input component
- `frontend/src/components/pipeline-fields/PipelineFieldsSection.tsx` - Section component for forms
- `frontend/src/components/pipeline-fields/PipelineFieldDisplay.tsx` - Read-only display component
- `frontend/src/components/pipeline-fields/PipelineFieldsDisplay.tsx` - Section for displaying fields
- `frontend/src/components/pipeline-fields/index.ts` - Component exports
- `frontend/src/components/deals/CreateDealDialog.tsx` - Integrated PipelineFieldsSection
- `frontend/src/components/deals/EditDealDialog.tsx` - Integrated PipelineFieldsSection
- `frontend/src/pages/DealDetail.tsx` - Added PipelineFieldsDisplay in sidebar

#### Frontend - Booking Linking
- `frontend/src/hooks/api/useScheduler.ts` - Updated Booking interface and CreateBookingData
- `frontend/src/components/scheduler/types.ts` - Updated CalendarBooking interface
- `frontend/src/components/scheduler/BookingDetailPanel.tsx` - Added company/deal link display
- `frontend/src/types/api.ts` - Added pipelineFields to Deal interface

### API Endpoints Added
- `GET /pipelines/:pipelineId/fields` - List pipeline fields
- `GET /pipelines/:pipelineId/fields/:fieldId` - Get single field
- `POST /pipelines/:pipelineId/fields` - Create field
- `PATCH /pipelines/:pipelineId/fields/:fieldId` - Update field
- `DELETE /pipelines/:pipelineId/fields/:fieldId` - Delete field
- `PUT /pipelines/:pipelineId/fields/reorder` - Reorder fields

### Booking API Updates
- `POST /scheduler/bookings` - Now accepts optional contactId, companyId, dealId
- `PATCH /scheduler/bookings/:id` - Now accepts optional contactId, companyId, dealId
- Auto-linking: Public bookings match by email and auto-link to existing contact's company
