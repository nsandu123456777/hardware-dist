# Entity Relationships and Automotive Integration Architecture

> **CODE SAMPLES WARNING**: This document contains conceptual code samples that may NOT match
> the actual codebase patterns. DO NOT copy code from this document.
> For implementation patterns, ALWAYS reference: `.planning/CODEBASE_PATTERNS.md`

**Document Created:** 2026-01-21
**Purpose:** Comprehensive mapping of all entity relationships in Zorah CRM and specification for clean automotive integration with complete tenant isolation.

---

## Table of Contents

1. [Current Entity Relationship Map](#1-current-entity-relationship-map)
2. [Automotive Integration Design](#2-automotive-integration-design)
3. [Production Quality Checklist](#3-production-quality-checklist)
4. [Isolation Architecture](#4-isolation-architecture)
5. [Tenant Setup Flow](#5-tenant-setup-flow)
6. [Relationship Diagrams](#6-relationship-diagrams)

---

## 1. Current Entity Relationship Map

### 1.1 Core Entity Relationships

#### Contact
**Primary Entity** - The central customer/lead entity

**Belongs To:**
- `Tenant` (via `tenantId` - CASCADE delete)
- `User` as owner (via `ownerId`)
- `User` as creator (via `createdBy`)
- `Company` (via `companyId` - optional)

**Has Many:**
- `Activity` (activities related to this contact)
- `Deal` (deals associated with contact)
- `DealContact` (many-to-many junction for multi-contact deals)
- `Quote` (quotes for this contact)
- `Invoice` (invoices for this contact)
- `Booking` (appointments/bookings)
- `Conversation` (inbox conversations)
- `ConsentLog` (GDPR consent tracking)
- `SequenceEnrollment` (email sequence enrollments)
- `SequenceEmail` (sequence emails sent)
- `ContactGroupMember` (many-to-many junction for groups)

**Special Fields:**
- `customFields` (JSON) - Flexible field storage
- `tags` (String[]) - Array of tag strings
- Denormalized financial metrics: `totalRevenue`, `outstandingBalance`, `quoteValuePending`, `paidBookingsTotal`, `dealPipelineValue`, `activeSequencesCount`, `financialMetricsUpdatedAt`
- Normalized identifiers: `emailNormalized`, `phoneNormalized`, `mobileNormalized`
- Compliance fields: `doNotCall`, `doNotEmail`, `emailConsent`, `emailConsentDate`, `unsubscribedAt`, `bounceCount`

**Indexes:**
```prisma
@@index([tenantId])
@@index([tenantId, ownerId])
@@index([tenantId, companyId])
@@index([tenantId, lifecycleStage])
@@index([tenantId, createdAt])
@@index([tenantId, emailConsent])
@@index([tenantId, doNotEmail])
@@index([tenantId, emailNormalized])
@@index([tenantId, phoneNormalized])
@@index([tenantId, mobileNormalized])
@@index([tenantId, totalRevenue])
@@index([tenantId, outstandingBalance])
@@index([createdBy])
```

---

#### Company
**Organization Entity** - Represents businesses/organizations

**Belongs To:**
- `Tenant` (via `tenantId` - CASCADE delete)
- `User` as owner (via `ownerId`)
- `User` as creator (via `createdBy`)

**Has Many:**
- `Contact` (employees/contacts at this company)
- `Deal` (deals with this company)
- `Quote` (quotes for this company)
- `Invoice` (invoices for this company)
- `Booking` (appointments/bookings)
- `Activity` (activities related to company)

**Special Fields:**
- `customFields` (JSON)
- `tags` (String[])
- `domain` (unique per tenant)

**Indexes:**
```prisma
@@index([tenantId])
@@index([tenantId, ownerId])
@@index([tenantId, industry])
@@index([tenantId, createdAt])
@@index([createdBy])
```

---

#### Deal
**Sales Pipeline Entity** - Represents opportunities

**Belongs To:**
- `Tenant` (via `tenantId` - CASCADE delete)
- `Pipeline` (via `pipelineId`)
- `PipelineStage` (via `stageId`)
- `User` as owner (via `ownerId`)
- `User` as creator (via `createdBy`)
- `Contact` (via `contactId` - optional)
- `Company` (via `companyId` - optional)
- `Product` (via `productId` - optional)

**Has Many:**
- `Quote` (quotes generated from deal)
- `Invoice` (invoices for deal)
- `Booking` (appointments related to deal)
- `Activity` (activities for deal)
- `DealStageHistory` (stage movement history)
- `DealContact` (many-to-many for multi-contact deals)
- `DealAssignee` (many-to-many for multi-user assignment)

**Special Fields:**
- `customFields` (JSON) - Entity-level custom fields
- `pipelineFields` (JSON) - Pipeline-specific fields (Attio "List Attributes" pattern)
- `tags` (String[])
- `value` (Decimal 15,2) - Deal value
- `probability` (Int) - Win probability percentage
- Product configuration: `productQuantity`, `productVariableValues`, `productCalculation`

**Indexes:**
```prisma
@@index([tenantId])
@@index([tenantId, pipelineId])
@@index([tenantId, stageId])
@@index([tenantId, ownerId])
@@index([tenantId, isWon])
@@index([tenantId, expectedCloseDate])
@@index([tenantId, createdAt])
@@index([contactId])
@@index([companyId])
@@index([createdBy])
@@index([productId])
```

---

#### Pipeline & PipelineStage
**Workflow Configuration** - Customizable sales pipelines

**Pipeline Belongs To:**
- `Tenant` (via `tenantId` - CASCADE delete)

**Pipeline Has Many:**
- `PipelineStage` (stages in this pipeline)
- `Deal` (deals in this pipeline)
- `PipelineFieldDefinition` (pipeline-specific custom fields)

**PipelineStage Belongs To:**
- `Pipeline` (via `pipelineId` - CASCADE delete)

**PipelineStage Has Many:**
- `Deal` (deals currently in this stage)

**Key Pattern:**
- One pipeline can be `isDefault`
- Stages have `order`, `probability`, `color`, `isWon`, `isLost` flags
- `PipelineFieldDefinition` stores pipeline-scoped custom fields (Attio pattern)

---

#### Product
**Product Catalog Entity** - Simple and dynamic-priced products

**Belongs To:**
- `Tenant` (via `tenantId` - CASCADE delete)

**Has Many:**
- `ProductVariable` (configuration variables for dynamic pricing)
- `QuoteLineItem` (products in quotes)
- `InvoiceLineItem` (products in invoices)
- `Deal` (deals with product attached)
- `MeetingType` (appointment types with product pricing)

**Special Fields:**
- Base pricing: `basePrice`, `cost`, `taxRate`, `currency`
- Unit configuration: `primaryUnit`, `perUnit`, `minimumQuantity`, `maximumQuantity`, `quantityStep`
- Quantity tiers: `quantityTiers` (JSON), `quantityTierMode`
- `billingType`: `one_time` | `recurring`
- `category`: `services` | `software` | `hardware` | `subscription` | `other`

**Indexes:**
```prisma
@@index([tenantId])
@@index([tenantId, category])
@@index([tenantId, isActive])
```

---

#### Quote
**Quote Generation Entity** - Customer proposals

**Belongs To:**
- `Tenant` (via `tenantId` - CASCADE delete)
- `Deal` (via `dealId` - optional)
- `Contact` (via `contactId` - optional)
- `Company` (via `companyId` - optional)
- `QuoteTemplate` (via `templateId` - optional)
- `Conversation` (via `conversationId` - optional, unique)
- `Invoice` (via `invoiceId` - optional, unique, bidirectional link)

**Has Many:**
- `QuoteLineItem` (line items in quote)
- `QuoteRecipient` (email recipients with tokens)
- `QuoteComment` (comments/discussions)
- `Activity` (quote events: sent, viewed, accepted, rejected)
- `Booking` (if quote is for paid appointment - reverse relation)

**Special Fields:**
- Status workflow: `draft` → `sent` → `viewed` → `accepted`/`rejected`/`expired`
- Price locking: `priceLocked`, `priceLockedAt`, `priceLockedBy`, `lastPriceChange`
- Public access: `publicToken`, `publicTokenExpiresAt`
- PDF: `pdfKey`, `pdfGeneratedAt`, `pdfVersion`
- Response tracking: `rejectionReason`, `rejectionCategory`, `respondedByEmail`, `respondedByName`

**Indexes:**
```prisma
@@index([tenantId])
@@index([tenantId, status])
@@index([tenantId, dealId])
@@index([conversationId])
@@index([companyId])
@@index([contactId])
@@index([templateId])
```

---

#### Invoice
**Invoice/Billing Entity** - Payment requests

**Belongs To:**
- `Tenant` (via `tenantId` - CASCADE delete)
- `Deal` (via `dealId` - optional)
- `Contact` (via `contactId` - optional)
- `Company` (via `companyId` - optional)
- `Quote` (via `quoteId` - unique, source quote)
- `Booking` (via `bookingId` - unique, source booking)
- `Promotion` (via `promotionId` - optional)
- `QuoteTemplate` (via `templateId` - optional, reusing templates)
- `Conversation` (via `conversationId` - optional, unique)

**Has Many:**
- `InvoiceLineItem` (line items)
- `InvoiceRecipient` (email recipients with tokens)
- `PaymentTransaction` (payment records)
- `Activity` (invoice events: created, sent, paid, overdue)

**Special Fields:**
- Status: `draft` | `pending` | `sent` | `viewed` | `paid` | `partially_paid` | `overdue` | `cancelled` | `written_off`
- Immutable after finalization: `finalizedAt`, `finalizedBy`
- Billing snapshot: `billingName`, `billingEmail`, `billingAddress`
- Amounts: `subtotal`, `taxAmount`, `discount`, `total`, `amountPaid`, `amountDue`
- Overdue tracking: `lastReminderSentAt`, `reminderCount`
- Public access: `publicToken`, `publicTokenExpiresAt`

**Indexes:**
```prisma
@@index([tenantId])
@@index([tenantId, status])
@@index([tenantId, dueDate])
@@index([tenantId, contactId])
@@index([tenantId, companyId])
@@index([dealId])
@@index([promotionId])
@@index([templateId])
```

---

#### Activity
**Activity Log Entity** - Universal timeline/activity tracking (polymorphic-ish)

**Belongs To:**
- `Tenant` (via `tenantId` - CASCADE delete)
- `User` as owner (via `ownerId`)
- `User` as creator (via `createdBy`)
- `User` as assignee (via `assignedToId` - optional)
- **Polymorphic Associations (all optional):**
  - `Contact` (via `contactId`)
  - `Company` (via `companyId`)
  - `Deal` (via `dealId`)
  - `Quote` (via `quoteId`)
  - `Invoice` (via `invoiceId`)
  - `Conversation` (via `conversationId`)

**Special Fields:**
- `type`: `task` | `note` | `call` | `meeting` | `email` | `quote_event` | `invoice_event` | `deal_event` | `booking_event`
- Event-specific fields:
  - Call: `callDirection`, `callDuration`, `callOutcome`, `phoneNumber`
  - Meeting: `meetingStartTime`, `meetingEndTime`, `meetingLocation`, `meetingLink`, `meetingStatus`
  - Quote: `quoteEventType` (`sent`, `viewed`, `accepted`, `rejected`, `comment`)
  - Invoice: `invoiceEventType` (`created`, `sent`, `viewed`, `paid`, `partially_paid`, `overdue`, `cancelled`, `reminder_sent`, `payment_recorded`)
  - Deal: `dealEventType` (`created`, `stage_changed`, `won`, `lost`)
  - Booking: `bookingEventType` (`scheduled`, `completed`, `cancelled`, `no_show`)
- Task fields: `dueDate`, `completedAt`, `priority`

**Pattern:** Polymorphic-like behavior without formal polymorphic type. Multiple optional foreign keys allow linking to various entities.

**Indexes:**
```prisma
@@index([tenantId])
@@index([tenantId, type])
@@index([tenantId, contactId])
@@index([tenantId, companyId])
@@index([tenantId, dealId])
@@index([tenantId, ownerId])
@@index([tenantId, assignedToId])
@@index([tenantId, dueDate])
@@index([tenantId, quoteId])
@@index([tenantId, invoiceId])
@@index([tenantId, conversationId])
```

---

### 1.2 Supporting Entity Relationships

#### User & TenantUser
**Multi-Tenancy User Model**

**User (Global):**
- Exists across all tenants
- Has many `TenantUser` (memberships in tenants)
- Has many `RefreshToken` (auth tokens)

**TenantUser (Junction):**
- Belongs to `Tenant` (via `tenantId` - CASCADE delete)
- Belongs to `User` (via `userId` - CASCADE delete)
- Belongs to `Role` (via `roleId`)
- `isOwner` flag for tenant owner
- `settings` (JSON) - User-specific tenant settings

**Unique Constraint:** `[tenantId, userId]` - User can only be in a tenant once

**Pattern:** Many-to-many with attributes (role, isOwner, settings)

---

#### Role
**Permission System**

**Belongs To:**
- `Tenant` (via `tenantId` - optional for system roles, CASCADE delete)

**Has Many:**
- `TenantUser` (users with this role)

**Special Fields:**
- `permissions` (JSON) - Permission structure
- `isSystem` - Boolean for system-defined roles

---

#### CrmCustomFieldDefinition
**Entity-Level Custom Fields** (Contact, Deal, Company)

**Belongs To:**
- `Tenant` (via `tenantId` - CASCADE delete)
- `User` as creator (via `createdBy`)

**Special Fields:**
- `entityType`: `contact` | `deal` | `company`
- `fieldType`: `text` | `long_text` | `number` | `currency` | `date` | `datetime` | `single_select` | `multi_select` | `checkbox` | `url` | `email` | `phone`
- `fieldKey` - Unique within tenant and entity type
- Validation: `isRequired`, `minValue`, `maxValue`, `maxLength`
- `options` (JSON) - For select types

**Indexes:**
```prisma
@@unique([tenantId, entityType, fieldKey])
@@index([tenantId, entityType])
```

---

#### PipelineFieldDefinition
**Pipeline-Scoped Custom Fields** ("List Attributes" pattern from Attio)

**Belongs To:**
- `Pipeline` (via `pipelineId` - CASCADE delete)
- `User` as creator (via `createdBy`)

**Pattern:** Fields specific to a pipeline workflow, not global entity fields. Stored in `Deal.pipelineFields` JSON.

**Indexes:**
```prisma
@@unique([pipelineId, fieldKey])
@@index([pipelineId])
```

---

#### ContactGroup & ContactGroupMember
**Static and Smart Contact Groups**

**ContactGroup Belongs To:**
- `Tenant` (via `tenantId` - CASCADE delete)

**ContactGroup Has Many:**
- `ContactGroupMember` (for static groups)
- `GroupAutomation` (automations triggered by group membership)
- `InboxFolder` (smart folders can inherit from contact groups)

**ContactGroupMember (Junction):**
- Belongs to `ContactGroup` (via `groupId` - CASCADE delete)
- Belongs to `Contact` (via `contactId` - CASCADE delete)
- `addedAt`, `addedBy`

**Types:**
- `static` - Manually managed membership
- `smart` - Dynamic membership via `filterCriteria` (JSON)

**Pattern:** Smart groups use filter criteria to dynamically include contacts. Static groups use junction table.

---

#### Conversation & Message
**Multi-Channel Inbox**

**Conversation Belongs To:**
- `Tenant` (via `tenantId` - CASCADE delete)
- `Contact` (via `contactId` - optional)
- `User` as assignee (via `assignedTo` - optional)
- `EmailConnection` (via `emailConnectionId` - optional)
- `ChatwootConnection` (via `chatwootConnectionId` - optional)

**Conversation Has Many:**
- `Message` (messages in conversation)
- `Activity` (activities linked to conversation)
- `ConversationFolder` (many-to-many for folders)
- `ConversationTag` (many-to-many for tags)

**Conversation Has One (Reverse):**
- `Quote` (quote linked to conversation)
- `Invoice` (invoice linked to conversation)

**Message Belongs To:**
- `Conversation` (via `conversationId` - CASCADE delete)
- `User` as sender (via `sentBy` - optional)

**Channels:** `email` | `sms` | `whatsapp` | `chat` | `facebook` | `instagram` | `telegram` | `line` | `api`

**Pattern:** Unified inbox for all communication channels. External provider tracking via `externalProvider`, `externalConversationId`, `externalInboxId`.

---

#### Booking & MeetingType
**Scheduler System** (with Paid Appointments)

**MeetingType Belongs To:**
- `Tenant` (via `tenantId`)
- `Product` (via `productId` - optional, for paid appointments)

**MeetingType Has Many:**
- `Booking` (scheduled appointments)

**Booking Belongs To:**
- `Tenant` (via `tenantId`)
- `MeetingType` (via `meetingTypeId` - CASCADE delete)
- `Contact` (via `contactId` - optional)
- `Company` (via `companyId` - optional)
- `Deal` (via `dealId` - optional)
- `Quote` (via `quoteId` - optional, unique)
- `Invoice` (via `invoiceId` - optional, unique)

**Special Fields:**
- `bookingMode`: `meeting` (free) | `appointment` (paid)
- `paymentStatus`: `not_required` | `pending` | `deposit_paid` | `paid_in_full` | `refunded` | `failed`
- Pricing: `calculatedPrice`, `depositAmount`, `paidAmount`, `currency`
- Attendees: `numberOfAttendees`, `attendeeDetails` (JSON)
- Product variables: `actualDuration`, `productVariableValues` (snapshot)

**Pattern:** Appointments can optionally link to products for pricing. Quotes/Invoices can be generated for paid appointments.

---

#### Sequence, SequenceStep, SequenceEnrollment, SequenceEmail
**Email Sequence System**

**Sequence Belongs To:**
- `Tenant` (via `tenantId` - CASCADE delete)

**Sequence Has Many:**
- `SequenceStep` (steps in sequence)
- `SequenceEnrollment` (contacts enrolled)
- `SequenceEmail` (all emails sent via sequence)

**SequenceEnrollment (Junction):**
- Belongs to `Sequence` (via `sequenceId` - CASCADE delete)
- Belongs to `Contact` (via `contactId` - CASCADE delete)
- Tracks: `status`, `currentStep`, `nextStepAt`
- `@@unique([sequenceId, contactId])` - Contact enrolled once per sequence

**SequenceEmail:**
- Belongs to `Tenant`, `Sequence`, `SequenceStep`, `SequenceEnrollment`, `Contact`
- Tracks: `sentAt`, `deliveredAt`, `openedAt`, `clickedAt`, `repliedAt`, `bouncedAt`
- `status`: `pending` | `scheduled` | `sending` | `sent` | `delivered` | `opened` | `clicked` | `replied` | `bounced` | `failed` | `cancelled`

**Pattern:** Step-based email automation with enrollment tracking and detailed analytics.

---

#### Promotion & PromotionUsage
**Discount Code System**

**Promotion Belongs To:**
- `Tenant` (via `tenantId` - CASCADE delete)

**Promotion Has Many:**
- `PromotionUsage` (tracking when used)
- `Invoice` (invoices with promotion applied)

**PromotionUsage:**
- Belongs to `Promotion` (via `promotionId` - CASCADE delete)
- Optional links: `contactId`, `quoteId`, `invoiceId`, `bookingId`
- `discountAmount` - Amount discounted

**Types:**
- `percentage` - Percentage discount
- `fixed_amount` - Fixed amount discount

**Pattern:** Promotion codes with usage limits and tracking. Applied at invoice level.

---

#### CustomTable, CustomField, CustomRecord, CustomView
**No-Code Data Builder**

**CustomTable Belongs To:**
- `Tenant` (via `tenantId` - CASCADE delete)

**CustomTable Has Many:**
- `CustomField` (column definitions)
- `CustomRecord` (data rows)
- `CustomView` (saved views)

**CustomRecord Belongs To:**
- `CustomTable` (via `tableId` - CASCADE delete)
- `Tenant` (via `tenantId` - CASCADE delete)

**Special Fields:**
- `CustomField.type`: `text` | `long_text` | `number` | `currency` | `percent` | `date` | `datetime` | `checkbox` | `select` | `multi_select` | `url` | `email` | `phone` | `user` | `contact` | `company` | `deal` | `file` | `formula`
- `CustomRecord.data` (JSON) - Flexible data storage

**Pattern:** Airtable-like custom database builder within CRM.

---

### 1.3 Relationship Patterns Used

#### One-to-Many
**Standard parent-child relationships**

Examples:
- `Tenant` → `Contact`
- `Contact` → `Activity`
- `Deal` → `Quote`
- `Pipeline` → `PipelineStage`
- `Product` → `ProductVariable`

**Pattern:** Foreign key on child table, `@relation` on both models, `onDelete: Cascade` typical.

---

#### Many-to-Many with Junction Tables
**Relationships with attributes**

Examples:
- `Deal` ↔ `Contact` via `DealContact` (with `role`, `isPrimary`)
- `Deal` ↔ `User` via `DealAssignee` (with `role`, `isPrimary`)
- `ContactGroup` ↔ `Contact` via `ContactGroupMember` (with `addedAt`, `addedBy`)
- `InboxFolder` ↔ `Conversation` via `ConversationFolder`
- `InboxTag` ↔ `Conversation` via `ConversationTag`
- `Sequence` ↔ `Contact` via `SequenceEnrollment` (with status, progress tracking)

**Pattern:** Junction table with its own `id`, foreign keys to both entities, additional metadata fields, unique constraint on `[entity1Id, entity2Id]`.

---

#### Polymorphic-Like (Multiple Optional FKs)
**Entity can belong to one of several types**

Example: `Activity`
- Can relate to `Contact`, `Company`, `Deal`, `Quote`, `Invoice`, `Conversation`
- All foreign keys are optional
- No discriminator field (type is inferred from which FK is set)

**Pattern:** Multiple nullable foreign keys. Not true polymorphic (no single `parentId` + `parentType`), but achieves similar flexibility.

---

#### Self-Referential
**Hierarchical structures**

Example: `Tenant` → `Tenant` (parent/child for reseller structure)
- `parentTenantId` references `Tenant.id`
- `@@relation("TenantHierarchy")`

**Pattern:** Optional foreign key to same table.

---

#### Bidirectional One-to-One
**Two entities with unique FK to each other**

Example: `Quote` ↔ `Invoice`
- `Quote.invoiceId` (unique, optional)
- `Invoice.quoteId` (unique, optional)
- `@relation("QuoteToInvoice")` for explicit naming

**Pattern:** Useful for conversion workflows (quote → invoice) while maintaining audit trail in both directions.

---

## 2. Automotive Integration Design

### 2.1 Design Principles

**CLEAN EXTENSION** - Automotive module must:
1. ✅ Use existing relationship patterns (no new patterns)
2. ✅ NOT add fields to core entities (Contact, Company, Deal, etc.)
3. ✅ Be completely invisible to non-automotive tenants (via feature flags)
4. ✅ Follow all existing code quality patterns (validation, transactions, activity logging)
5. ✅ Share supporting entities where sensible (User, Activity, CustomField, Tag, File)

---

### 2.2 Automotive Entity Relationships

#### Branch
**Dealership Location Entity**

**Belongs To:**
- `Tenant` (via `tenantId` - CASCADE delete)

**Has Many:**
- `Vehicle` (inventory at this branch)
- `TenantUser` (staff assigned to branch via junction `BranchStaff`)
- `Deal` (deals associated with branch)
- `ServiceJob` (jobs performed at branch)
- `Contact` (contacts can have primary branch)

**Fields:**
```prisma
model Branch {
  id             String    @id @default(uuid())
  tenantId       String    @map("tenant_id")
  name           String    @db.VarChar(200)
  code           String?   @db.VarChar(50) // Branch code (e.g., "JHB-01")
  branchType     BranchType @default(dealership) @map("branch_type")

  // Contact Information
  phone          String?   @db.VarChar(50)
  email          String?   @db.VarChar(255)
  website        String?   @db.VarChar(255)

  // Address
  addressLine1   String?   @map("address_line_1") @db.VarChar(500)
  addressLine2   String?   @map("address_line_2") @db.VarChar(500)
  city           String?   @db.VarChar(100)
  state          String?   @db.VarChar(100)
  postalCode     String?   @map("postal_code") @db.VarChar(20)
  country        String    @default("ZA") @db.VarChar(2)

  // Geolocation (for proximity searches)
  latitude       Decimal?  @db.Decimal(10, 7)
  longitude      Decimal?  @db.Decimal(10, 7)

  // Operating Hours (JSON: { monday: { open: "08:00", close: "17:00", closed: false }, ... })
  operatingHours Json?     @map("operating_hours") @db.JsonB

  // Manager
  managerId      String?   @map("manager_id")

  // Status
  isActive       Boolean   @default(true) @map("is_active")

  // Audit
  createdBy      String    @map("created_by")
  createdAt      DateTime  @default(now()) @map("created_at")
  updatedAt      DateTime  @updatedAt @map("updated_at")
  deletedAt      DateTime? @map("deleted_at")

  // Relations
  tenant       Tenant            @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  manager      User?             @relation("BranchManager", fields: [managerId], references: [id], onDelete: SetNull)
  vehicles     Vehicle[]
  staff        BranchStaff[]
  deals        Deal[]
  serviceJobs  ServiceJob[]
  contacts     Contact[]

  @@unique([tenantId, code])
  @@index([tenantId])
  @@index([tenantId, isActive])
  @@index([managerId])
  @@map("branches")
}

enum BranchType {
  dealership
  service_center
  body_shop
  parts_warehouse
}

// Junction table for branch staff
model BranchStaff {
  id        String   @id @default(uuid())
  branchId  String   @map("branch_id")
  userId    String   @map("user_id")
  role      String?  @db.VarChar(100) // "Sales Consultant", "Service Manager", etc.
  isPrimary Boolean  @default(false) @map("is_primary") // Primary branch for user
  joinedAt  DateTime @default(now()) @map("joined_at")

  branch Branch @relation(fields: [branchId], references: [id], onDelete: Cascade)
  user   User   @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([branchId, userId])
  @@index([branchId])
  @@index([userId])
  @@map("branch_staff")
}
```

**Integration Points:**
- `Contact.branchId` (optional) - Primary branch for customer
- `Deal.branchId` (optional) - Branch where deal is being worked
- Uses existing `Activity` for branch events
- Uses existing `CustomField` system for branch-specific attributes

---

#### Vehicle
**Vehicle Inventory Entity**

**Belongs To:**
- `Tenant` (via `tenantId` - CASCADE delete)
- `Branch` (via `branchId` - current location)
- `TradeIn` (via `tradeInId` - optional, if vehicle was acquired via trade)

**Has Many:**
- `Deal` (deals involving this vehicle)
- `Activity` (test drives, inquiries, vehicle events)
- `VehicleMediaItem` (photos, videos, 360 tours)
- `ServiceJob` (service history)
- `VehicleTransfer` (branch transfer history)

**Optional Relationships:**
- `Contact` (via `ownerId` - if vehicle has known owner/previous owner)

**Fields:**
```prisma
model Vehicle {
  id                String        @id @default(uuid())
  tenantId          String        @map("tenant_id")
  branchId          String        @map("branch_id")

  // Classification
  stockNumber       String        @map("stock_number") @db.VarChar(50)
  vin               String?       @db.VarChar(17) // Vehicle Identification Number
  registrationNumber String?      @map("registration_number") @db.VarChar(50)

  // Basic Info
  make              String        @db.VarChar(100)
  model             String        @db.VarChar(100)
  year              Int
  trim              String?       @db.VarChar(100)
  bodyType          VehicleBodyType? @map("body_type")

  // Specifications
  engineSize        Decimal?      @map("engine_size") @db.Decimal(4, 1) // Liters (e.g., 2.0)
  fuelType          FuelType?     @map("fuel_type")
  transmission      TransmissionType?
  drivetrain        DrivetrainType?
  exteriorColor     String?       @map("exterior_color") @db.VarChar(50)
  interiorColor     String?       @map("interior_color") @db.VarChar(50)
  doors             Int?
  seats             Int?

  // Mileage
  odometer          Int           @default(0) // Kilometers
  odometerUnit      OdometerUnit  @default(km) @map("odometer_unit")

  // Condition
  condition         VehicleCondition @default(used)

  // Pricing
  costPrice         Decimal?      @map("cost_price") @db.Decimal(15, 2) // What dealership paid
  listPrice         Decimal       @map("list_price") @db.Decimal(15, 2) // Selling price
  currency          String        @default("ZAR") @db.VarChar(3)

  // Features (JSON array of strings)
  features          Json?         @db.JsonB // ["ABS", "Airbags", "Bluetooth", ...]

  // Status
  status            VehicleStatus @default(in_stock)

  // Trade-In Source (if applicable)
  tradeInId         String?       @unique @map("trade_in_id")

  // Previous Owner (if known)
  previousOwnerId   String?       @map("previous_owner_id")

  // Description & Notes
  description       String?       @db.Text
  internalNotes     String?       @map("internal_notes") @db.Text

  // Dates
  acquiredAt        DateTime?     @map("acquired_at")
  soldAt            DateTime?     @map("sold_at")

  // Audit
  createdBy         String        @map("created_by")
  createdAt         DateTime      @default(now()) @map("created_at")
  updatedAt         DateTime      @updatedAt @map("updated_at")
  deletedAt         DateTime?     @map("deleted_at")

  // Relations
  tenant            Tenant                @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  branch            Branch                @relation(fields: [branchId], references: [id])
  sourceTradeIn     TradeIn?              @relation(fields: [tradeInId], references: [id], onDelete: SetNull)
  previousOwner     Contact?              @relation("VehiclePreviousOwner", fields: [previousOwnerId], references: [id], onDelete: SetNull)
  deals             Deal[]
  activities        Activity[]
  mediaItems        VehicleMediaItem[]
  serviceJobs       ServiceJob[]
  transfers         VehicleTransfer[]

  @@unique([tenantId, stockNumber])
  @@unique([tenantId, vin])
  @@index([tenantId])
  @@index([tenantId, branchId])
  @@index([tenantId, status])
  @@index([tenantId, make, model, year])
  @@index([branchId])
  @@index([tradeInId])
  @@index([previousOwnerId])
  @@map("vehicles")
}

enum VehicleBodyType {
  sedan
  suv
  truck
  coupe
  convertible
  wagon
  van
  hatchback
  crossover
  other
}

enum FuelType {
  petrol
  diesel
  electric
  hybrid
  plugin_hybrid
  hydrogen
}

enum TransmissionType {
  manual
  automatic
  semi_automatic
  cvt
  dct
}

enum DrivetrainType {
  fwd  // Front-wheel drive
  rwd  // Rear-wheel drive
  awd  // All-wheel drive
  4wd  // Four-wheel drive
}

enum OdometerUnit {
  km
  miles
}

enum VehicleCondition {
  new
  used
  certified_pre_owned
  demo
}

enum VehicleStatus {
  in_stock
  reserved
  sold
  on_order
  in_transit
  in_workshop
  written_off
}
```

**Integration Points:**
- Uses existing `Activity` for vehicle events (test drive, inquiry, viewing)
- Uses existing `CustomField` system for vehicle-specific attributes
- `Deal.vehicleId` (optional) - Link deal to vehicle
- `VehicleMediaItem` - Photos/videos (could use existing file attachment system or dedicated table)

---

#### VehicleMediaItem
**Vehicle Media Entity** (Photos, Videos, 360 Tours)

```prisma
model VehicleMediaItem {
  id         String         @id @default(uuid())
  vehicleId  String         @map("vehicle_id")
  type       VehicleMediaType
  url        String         @db.VarChar(1000) // GCS URL
  thumbnail  String?        @db.VarChar(1000)
  caption    String?        @db.VarChar(500)
  sortOrder  Int            @default(0) @map("sort_order")
  isPrimary  Boolean        @default(false) @map("is_primary") // Primary photo for listings
  createdAt  DateTime       @default(now()) @map("created_at")

  vehicle Vehicle @relation(fields: [vehicleId], references: [id], onDelete: Cascade)

  @@index([vehicleId])
  @@index([vehicleId, sortOrder])
  @@map("vehicle_media_items")
}

enum VehicleMediaType {
  photo
  video
  tour_360
  document
}
```

---

#### VehicleTransfer
**Branch Transfer History**

```prisma
model VehicleTransfer {
  id          String   @id @default(uuid())
  vehicleId   String   @map("vehicle_id")
  fromBranchId String  @map("from_branch_id")
  toBranchId  String   @map("to_branch_id")
  reason      String?  @db.VarChar(500)
  transferredBy String @map("transferred_by")
  transferredAt DateTime @default(now()) @map("transferred_at")

  vehicle     Vehicle @relation(fields: [vehicleId], references: [id], onDelete: Cascade)
  fromBranch  Branch  @relation("TransferFrom", fields: [fromBranchId], references: [id])
  toBranch    Branch  @relation("TransferTo", fields: [toBranchId], references: [id])
  transferrer User    @relation(fields: [transferredBy], references: [id])

  @@index([vehicleId])
  @@index([fromBranchId])
  @@index([toBranchId])
  @@map("vehicle_transfers")
}
```

---

#### TradeIn
**Trade-In Appraisal Entity**

**Belongs To:**
- `Tenant` (via `tenantId` - CASCADE delete)
- `Contact` (via `contactId` - trade-in owner)
- `Deal` (via `dealId` - optional, deal where trade-in is part of)

**Has One (Reverse):**
- `Vehicle` (if trade-in is accepted and added to inventory)

**Has Many:**
- `Activity` (appraisal notes, inspections)
- `TradeInMediaItem` (photos of condition, damage)
- `TradeInApproval` (approval workflow steps)

**Fields:**
```prisma
model TradeIn {
  id              String         @id @default(uuid())
  tenantId        String         @map("tenant_id")
  contactId       String         @map("contact_id")
  dealId          String?        @map("deal_id")

  // Vehicle Details
  make            String         @db.VarChar(100)
  model           String         @db.VarChar(100)
  year            Int
  vin             String?        @db.VarChar(17)
  registrationNumber String?     @map("registration_number") @db.VarChar(50)
  odometer        Int
  odometerUnit    OdometerUnit   @default(km) @map("odometer_unit")

  // Condition Assessment
  exteriorCondition Int          @map("exterior_condition") // 1-10 scale
  interiorCondition Int          @map("interior_condition") // 1-10 scale
  mechanicalCondition Int        @map("mechanical_condition") // 1-10 scale
  conditionNotes    String?      @map("condition_notes") @db.Text

  // Valuation
  marketValue     Decimal?       @map("market_value") @db.Decimal(15, 2)
  offeredValue    Decimal        @map("offered_value") @db.Decimal(15, 2)
  acceptedValue   Decimal?       @map("accepted_value") @db.Decimal(15, 2)
  currency        String         @default("ZAR") @db.VarChar(3)

  // Status
  status          TradeInStatus  @default(pending)

  // Approval Workflow
  requiresApproval Boolean       @default(false) @map("requires_approval")
  approvedAt      DateTime?      @map("approved_at")
  approvedBy      String?        @map("approved_by")
  rejectedAt      DateTime?      @map("rejected_at")
  rejectedBy      String?        @map("rejected_by")
  rejectionReason String?        @map("rejection_reason") @db.Text

  // Conversion to Inventory
  convertedToVehicleId String?   @unique @map("converted_to_vehicle_id")

  // Audit
  appraisedBy     String         @map("appraised_by")
  appraisedAt     DateTime       @default(now()) @map("appraised_at")
  createdAt       DateTime       @default(now()) @map("created_at")
  updatedAt       DateTime       @updatedAt @map("updated_at")
  deletedAt       DateTime?      @map("deleted_at")

  // Relations
  tenant          Tenant                @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  contact         Contact               @relation(fields: [contactId], references: [id])
  deal            Deal?                 @relation(fields: [dealId], references: [id], onDelete: SetNull)
  appraiser       User                  @relation("TradeInAppraiser", fields: [appraisedBy], references: [id])
  approver        User?                 @relation("TradeInApprover", fields: [approvedBy], references: [id])
  rejecter        User?                 @relation("TradeInRejecter", fields: [rejectedBy], references: [id])
  convertedVehicle Vehicle?             @relation("TradeInConverted")
  activities      Activity[]
  mediaItems      TradeInMediaItem[]
  approvals       TradeInApproval[]

  @@index([tenantId])
  @@index([tenantId, contactId])
  @@index([tenantId, dealId])
  @@index([tenantId, status])
  @@index([contactId])
  @@index([dealId])
  @@index([appraisedBy])
  @@map("trade_ins")
}

enum TradeInStatus {
  pending
  appraised
  approved
  rejected
  accepted
  completed
}

model TradeInMediaItem {
  id        String   @id @default(uuid())
  tradeInId String   @map("trade_in_id")
  type      VehicleMediaType
  url       String   @db.VarChar(1000)
  thumbnail String?  @db.VarChar(1000)
  caption   String?  @db.VarChar(500)
  category  String?  @db.VarChar(100) // "damage", "interior", "exterior", "documents"
  sortOrder Int      @default(0) @map("sort_order")
  createdAt DateTime @default(now()) @map("created_at")

  tradeIn TradeIn @relation(fields: [tradeInId], references: [id], onDelete: Cascade)

  @@index([tradeInId])
  @@map("trade_in_media_items")
}

model TradeInApproval {
  id          String   @id @default(uuid())
  tradeInId   String   @map("trade_in_id")
  approverId  String   @map("approver_id")
  status      ApprovalStatus
  comments    String?  @db.Text
  decidedAt   DateTime @default(now()) @map("decided_at")

  tradeIn  TradeIn @relation(fields: [tradeInId], references: [id], onDelete: Cascade)
  approver User    @relation(fields: [approverId], references: [id])

  @@index([tradeInId])
  @@map("trade_in_approvals")
}

enum ApprovalStatus {
  approved
  rejected
  pending
}
```

**Integration Points:**
- Uses existing `Activity` for appraisal notes, inspection logs
- Uses existing `Deal` relationship for trade-ins as part of sales
- `TradeIn` → `Vehicle` conversion workflow

---

#### ServiceJob
**Service/Maintenance Job Entity**

**Belongs To:**
- `Tenant` (via `tenantId` - CASCADE delete)
- `Branch` (via `branchId`)
- `Vehicle` (via `vehicleId`)
- `Contact` (via `contactId` - customer)
- `User` as technician (via `technicianId`)

**Has Many:**
- `ServiceJobPart` (parts used in service)
- `Activity` (service notes, updates)
- `Invoice` (invoices for service)

**Fields:**
```prisma
model ServiceJob {
  id             String          @id @default(uuid())
  tenantId       String          @map("tenant_id")
  branchId       String          @map("branch_id")
  vehicleId      String          @map("vehicle_id")
  contactId      String          @map("contact_id")

  // Job Details
  jobNumber      String          @map("job_number") @db.VarChar(50)
  jobType        ServiceJobType  @map("job_type")
  description    String          @db.Text

  // Assignment
  technicianId   String?         @map("technician_id")

  // Scheduling
  scheduledStart DateTime?       @map("scheduled_start")
  scheduledEnd   DateTime?       @map("scheduled_end")
  actualStart    DateTime?       @map("actual_start")
  actualEnd      DateTime?       @map("actual_end")

  // Mileage at service
  mileage        Int?

  // Status
  status         ServiceJobStatus @default(scheduled)

  // Pricing
  laborCost      Decimal         @default(0) @map("labor_cost") @db.Decimal(15, 2)
  partsCost      Decimal         @default(0) @map("parts_cost") @db.Decimal(15, 2)
  totalCost      Decimal         @default(0) @map("total_cost") @db.Decimal(15, 2)
  currency       String          @default("ZAR") @db.VarChar(3)

  // Notes
  technicianNotes String?        @map("technician_notes") @db.Text
  customerNotes   String?        @map("customer_notes") @db.Text

  // Audit
  createdBy      String          @map("created_by")
  createdAt      DateTime        @default(now()) @map("created_at")
  updatedAt      DateTime        @updatedAt @map("updated_at")
  deletedAt      DateTime?       @map("deleted_at")

  // Relations
  tenant       Tenant            @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  branch       Branch            @relation(fields: [branchId], references: [id])
  vehicle      Vehicle           @relation(fields: [vehicleId], references: [id])
  contact      Contact           @relation(fields: [contactId], references: [id])
  technician   User?             @relation("ServiceTechnician", fields: [technicianId], references: [id], onDelete: SetNull)
  parts        ServiceJobPart[]
  activities   Activity[]
  invoices     Invoice[]

  @@unique([tenantId, jobNumber])
  @@index([tenantId])
  @@index([tenantId, branchId])
  @@index([tenantId, vehicleId])
  @@index([tenantId, contactId])
  @@index([tenantId, status])
  @@index([branchId])
  @@index([vehicleId])
  @@index([contactId])
  @@index([technicianId])
  @@map("service_jobs")
}

enum ServiceJobType {
  routine_maintenance
  repair
  inspection
  diagnostic
  warranty_work
  recall
  customization
  detailing
}

enum ServiceJobStatus {
  scheduled
  in_progress
  awaiting_parts
  awaiting_approval
  completed
  cancelled
}

model ServiceJobPart {
  id          String  @id @default(uuid())
  serviceJobId String @map("service_job_id")
  partNumber  String  @map("part_number") @db.VarChar(100)
  description String  @db.VarChar(500)
  quantity    Int
  unitCost    Decimal @map("unit_cost") @db.Decimal(15, 2)
  totalCost   Decimal @map("total_cost") @db.Decimal(15, 2)

  serviceJob ServiceJob @relation(fields: [serviceJobId], references: [id], onDelete: Cascade)

  @@index([serviceJobId])
  @@map("service_job_parts")
}
```

**Integration Points:**
- Uses existing `Activity` for service updates, technician notes
- Uses existing `Invoice` for billing
- Links to `Contact` for customer, `Vehicle` for service history

---

#### FIProduct & DealFIProduct
**Finance & Insurance Products** (Extended warranties, gap insurance, paint protection, etc.)

```prisma
model FIProduct {
  id          String   @id @default(uuid())
  tenantId    String   @map("tenant_id")
  name        String   @db.VarChar(200)
  description String?  @db.Text
  category    FIProductCategory
  provider    String?  @db.VarChar(200) // Insurance company, warranty provider

  // Pricing
  basePrice   Decimal  @map("base_price") @db.Decimal(15, 2)
  commission  Decimal  @default(0) @db.Decimal(5, 2) // Commission percentage
  currency    String   @default("ZAR") @db.VarChar(3)

  // Status
  isActive    Boolean  @default(true) @map("is_active")

  // Audit
  createdBy   String   @map("created_by")
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")
  deletedAt   DateTime? @map("deleted_at")

  // Relations
  tenant      Tenant          @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  dealProducts DealFIProduct[]

  @@index([tenantId])
  @@index([tenantId, category])
  @@index([tenantId, isActive])
  @@map("fi_products")
}

enum FIProductCategory {
  extended_warranty
  gap_insurance
  tire_and_wheel_protection
  paint_protection
  interior_protection
  roadside_assistance
  credit_life_insurance
  vehicle_service_plan
}

// Junction table: Deal ↔ FIProduct
model DealFIProduct {
  id          String  @id @default(uuid())
  dealId      String  @map("deal_id")
  fiProductId String  @map("fi_product_id")

  // Pricing at time of sale (may differ from FIProduct.basePrice)
  price       Decimal @db.Decimal(15, 2)
  commission  Decimal @db.Decimal(15, 2)

  addedAt     DateTime @default(now()) @map("added_at")
  addedBy     String   @map("added_by")

  deal      Deal      @relation(fields: [dealId], references: [id], onDelete: Cascade)
  fiProduct FIProduct @relation(fields: [fiProductId], references: [id])
  adder     User      @relation(fields: [addedBy], references: [id])

  @@unique([dealId, fiProductId])
  @@index([dealId])
  @@index([fiProductId])
  @@map("deal_fi_products")
}
```

**Integration Points:**
- Similar pattern to `Product` → `QuoteLineItem`
- Uses junction table with pricing snapshot
- Can be added to deals like add-ons

---

### 2.3 Core Entity Extensions (Minimal, via Relationships)

**PRINCIPLE:** Do NOT add fields to core entities. Use relationships and foreign keys.

#### Contact Extensions
```prisma
// Add to Contact model (in automotive-enabled tenants only via relationships)
model Contact {
  // ... existing fields ...

  // Automotive relationships (only in automotive-enabled tenants)
  primaryBranchId String?       @map("primary_branch_id")
  primaryBranch   Branch?       @relation(fields: [primaryBranchId], references: [id], onDelete: SetNull)
  tradeIns        TradeIn[]
  serviceJobs     ServiceJob[]
  ownedVehicles   Vehicle[]     @relation("VehiclePreviousOwner")

  @@index([primaryBranchId])
}
```

**Why acceptable:**
- These are optional foreign keys, not new data fields
- If `Branch` doesn't exist (non-automotive), these relations are unused
- No migration impact for non-automotive tenants (foreign keys are optional)

---

#### Deal Extensions
```prisma
// Add to Deal model
model Deal {
  // ... existing fields ...

  // Automotive relationships
  vehicleId       String?          @map("vehicle_id")
  branchId        String?          @map("branch_id")

  vehicle         Vehicle?         @relation(fields: [vehicleId], references: [id], onDelete: SetNull)
  branch          Branch?          @relation(fields: [branchId], references: [id], onDelete: SetNull)
  tradeIn         TradeIn?         // Reverse relation if deal has trade-in
  fiProducts      DealFIProduct[]  // F&I products added to deal

  @@index([vehicleId])
  @@index([branchId])
}
```

---

#### Activity Extensions
```prisma
// Add to Activity model (for automotive event types)
enum ActivityType {
  // ... existing types ...
  test_drive
  vehicle_inquiry
  vehicle_viewing
  service_appointment
  trade_in_appraisal
}

model Activity {
  // ... existing fields ...

  // Automotive relationships (optional foreign keys)
  vehicleId      String?   @map("vehicle_id")
  tradeInId      String?   @map("trade_in_id")
  serviceJobId   String?   @map("service_job_id")

  vehicle        Vehicle?    @relation(fields: [vehicleId], references: [id], onDelete: SetNull)
  tradeIn        TradeIn?    @relation(fields: [tradeInId], references: [id], onDelete: SetNull)
  serviceJob     ServiceJob? @relation(fields: [serviceJobId], references: [id], onDelete: SetNull)

  @@index([tenantId, vehicleId])
  @@index([tenantId, tradeInId])
  @@index([tenantId, serviceJobId])
}
```

**Pattern:** Activity continues to be polymorphic-like, adding automotive entities as optional relationships.

---

#### Invoice Extensions
```prisma
model Invoice {
  // ... existing fields ...

  // Automotive relationships
  serviceJobId String?     @map("service_job_id")
  serviceJob   ServiceJob? @relation(fields: [serviceJobId], references: [id], onDelete: SetNull)

  @@index([serviceJobId])
}
```

**Use Case:** Invoices for service jobs.

---

### 2.4 Shared Entities (No Changes Needed)

These existing entities are reused as-is for automotive:

✅ **User** - Sales consultants, service technicians, branch managers
✅ **TenantUser** - Branch staff memberships
✅ **Role** - Automotive-specific roles (Sales Manager, Service Advisor)
✅ **Activity** - Test drives, inquiries, service notes (with new types)
✅ **CustomField** - Vehicle custom fields, branch custom fields
✅ **Quote** - Vehicle sales quotes
✅ **Invoice** - Sales invoices, service invoices
✅ **Product** - Could represent vehicle accessories, add-ons
✅ **Booking** - Test drive appointments (using existing scheduler)
✅ **Conversation** - Customer communications (inbox)
✅ **Notification** - Alerts for test drives, service reminders
✅ **EmailConnection** - Branch-level email integrations

---

## 3. Production Quality Checklist

### 3.1 Database Patterns

#### Indexing Strategy
**Current Pattern (from schema analysis):**

**Compound Tenant Indexes:**
```prisma
@@index([tenantId])
@@index([tenantId, ownerId])
@@index([tenantId, status])
@@index([tenantId, createdAt])
```

**Purpose:**
- `tenantId` always first in compound indexes (multi-tenant isolation)
- Common query patterns: by owner, by status, by date
- Enables efficient filtering within tenant

**Automotive Must Follow:**
```prisma
// Branch
@@index([tenantId])
@@index([tenantId, isActive])
@@index([tenantId, managerId])

// Vehicle
@@index([tenantId])
@@index([tenantId, branchId])
@@index([tenantId, status])
@@index([tenantId, make, model, year])
@@index([branchId])  // For branch inventory queries
@@index([stockNumber])  // Unique lookups

// ServiceJob
@@index([tenantId])
@@index([tenantId, branchId])
@@index([tenantId, vehicleId])
@@index([tenantId, status])
@@index([vehicleId])  // For vehicle service history
```

---

#### Soft Deletes
**Current Pattern:**
```prisma
deletedAt DateTime? @map("deleted_at")

// In queries:
where: { deletedAt: null }
```

**Automotive Must Have:**
- All automotive entities MUST have `deletedAt`
- Never hard delete (preserves audit trail, prevents FK violations)
- Unique constraints must include `deletedAt` if applicable:
  ```prisma
  @@unique([tenantId, stockNumber, deletedAt])
  ```

---

#### Audit Fields
**Current Pattern:**
```prisma
createdBy String   @map("created_by")
createdAt DateTime @default(now()) @map("created_at")
updatedAt DateTime @updatedAt @map("updated_at")
```

**Automotive Must Have:**
- ALL entities need full audit trail
- `createdBy` should reference `User.id`
- Additional audit fields where relevant:
  - `approvedBy`, `approvedAt` (TradeIn)
  - `transferredBy`, `transferredAt` (VehicleTransfer)

---

#### UUID vs Auto-Increment
**Current Pattern:**
- All entities use `@id @default(uuid())`
- User-facing numbers (invoiceNumber, quoteNumber) are separate fields with sequencing

**Automotive Must Use:**
```prisma
id          String @id @default(uuid())
stockNumber String @unique // User-facing number
```

---

#### Decimal Precision for Currency
**Current Pattern:**
```prisma
@db.Decimal(15, 2)  // For currency (max 13 digits before decimal)
@db.Decimal(5, 2)   // For percentages (e.g., 15.00%)
```

**Automotive Must Use:**
- `listPrice`, `costPrice`, `offeredValue` → `@db.Decimal(15, 2)`
- Vehicle specs (engineSize) → `@db.Decimal(4, 1)` (e.g., 2.0L)
- Geolocation → `@db.Decimal(10, 7)` (latitude/longitude)

---

### 3.2 Service Layer Patterns

#### Error Handling
**Current Pattern (from contact.service.ts, deal.service.ts):**

```typescript
import { NotFoundError, ConflictError, ForbiddenError } from '../../utils/errors.js';

// In service methods:
const deal = await prisma.deal.findUnique({ where: { id } });
if (!deal) {
  throw new NotFoundError('Deal not found');
}

if (deal.tenantId !== request.tenant!.id) {
  throw new ForbiddenError('Access denied');
}
```

**Automotive Must Use:**
- Standardized error classes: `NotFoundError`, `ConflictError`, `BadRequestError`, `ForbiddenError`
- Descriptive error messages
- No generic `throw new Error()`

---

#### Transaction Management
**Current Pattern:**

```typescript
// Use Prisma transactions for multi-step operations
await prisma.$transaction(async (tx) => {
  // 1. Update deal
  const deal = await tx.deal.update({ ... });

  // 2. Create activity
  await tx.activity.create({ ... });

  // 3. Update contact metrics
  await tx.contact.update({ ... });
});
```

**Automotive Must Use Transactions For:**
- Converting TradeIn → Vehicle (create vehicle, link trade-in, update status)
- Transferring vehicle between branches (update vehicle.branchId, create VehicleTransfer record)
- Completing service job (update status, create invoice, log activity)

---

#### Validation Before Database Operations
**Current Pattern:**

```typescript
// Validate input
if (!input.name || input.name.trim().length === 0) {
  throw new BadRequestError('Name is required');
}

// Validate ownership/access
const deal = await prisma.deal.findUnique({
  where: { id },
  include: { tenant: true }
});

if (!deal) {
  throw new NotFoundError('Deal not found');
}

if (deal.tenantId !== request.tenant!.id) {
  throw new ForbiddenError('Access denied');
}

// Then perform operation
const updated = await prisma.deal.update({ ... });
```

**Automotive Must Validate:**
- Branch exists and belongs to tenant
- Vehicle exists and belongs to tenant/branch
- User has permission for branch operations
- VIN format (if provided)
- Stock number uniqueness within tenant

---

#### Activity Logging After Mutations
**Current Pattern (from deal.service.ts):**

```typescript
// After creating/updating deal
await prisma.activity.create({
  data: {
    type: 'deal_event',
    dealEventType: 'created',
    subject: `Deal created: ${deal.name}`,
    tenantId: request.tenant!.id,
    dealId: deal.id,
    contactId: deal.contactId,
    companyId: deal.companyId,
    ownerId: deal.ownerId,
    createdBy: request.userId!,
  },
});
```

**Automotive Must Log:**
- Vehicle created → `Activity` (type: `vehicle_event`)
- Vehicle status changed → `Activity`
- Trade-in appraised → `Activity` (type: `trade_in_appraisal`)
- Service job created/completed → `Activity` (type: `service_appointment`)
- Vehicle transferred between branches → `Activity`

**Activity Types to Add:**
```typescript
enum ActivityType {
  // ... existing ...
  test_drive
  vehicle_inquiry
  vehicle_viewing
  service_appointment
  trade_in_appraisal
  vehicle_event
  branch_event
}
```

---

### 3.3 API Patterns

#### Response Formats
**Current Pattern:**

```typescript
// Single entity response
interface ContactResponse {
  id: string;
  firstName: string;
  // ... all fields ...
  company?: { id: string; name: string } | null;
  owner?: { id: string; firstName: string; lastName: string } | null;
}

// List response
interface ListContactsResponse {
  data: ContactResponse[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}
```

**Automotive Must Use:**
```typescript
interface VehicleResponse {
  id: string;
  stockNumber: string;
  make: string;
  model: string;
  year: number;
  // ... all fields ...
  branch: { id: string; name: string };
  status: VehicleStatus;
  listPrice: number;  // Convert Decimal to number
  createdAt: Date;
  updatedAt: Date;
}

interface ListVehiclesResponse {
  data: VehicleResponse[];
  pagination: PaginationMeta;
}
```

---

#### Error Response Formats
**Current Pattern (from error handler middleware):**

```typescript
{
  error: {
    message: "Deal not found",
    code: "NOT_FOUND",
    statusCode: 404
  }
}
```

**Automotive Must Return Same Format.**

---

#### Pagination Structure
**Current Pattern (from pagination.utils.ts):**

```typescript
export function buildPaginationMeta(
  page: number,
  pageSize: number,
  total: number
) {
  return {
    page,
    pageSize,
    total,
    totalPages: Math.ceil(total / pageSize),
  };
}
```

**Automotive Must Use:**
- Same pagination utilities
- Default `pageSize`: 50 (configurable)
- Support for `page`, `pageSize`, `sortBy`, `sortOrder` query params

---

#### Authentication/Authorization Middleware Chain
**Current Pattern (from routes):**

```typescript
// routes/deal.routes.ts
fastify.get(
  '/deals',
  {
    preHandler: [
      tenantContext,     // Resolve tenant
      authenticate,      // Verify JWT, load user
      requireTenant,     // Ensure tenant exists
      requirePermission('deals', 'read')  // Check permission
    ],
  },
  async (request, reply) => { ... }
);
```

**Automotive Must Use:**
```typescript
// routes/automotive/vehicle.routes.ts
fastify.get(
  '/automotive/vehicles',
  {
    preHandler: [
      tenantContext,
      authenticate,
      requireTenant,
      requireAutomotiveFeature,  // NEW: Check if automotive enabled
      requirePermission('vehicles', 'read')
    ],
  },
  async (request, reply) => { ... }
);
```

**New Middleware Needed:**
```typescript
// middleware/requireAutomotiveFeature.ts
export async function requireAutomotiveFeature(
  request: FastifyRequest,
  _reply: FastifyReply
): Promise<void> {
  const featureFlags = request.tenant?.featureFlags as Record<string, any> || {};

  if (!featureFlags.automotive?.enabled) {
    throw new NotFoundError('Automotive feature not enabled');  // 404, not 403
  }
}
```

---

### 3.4 Frontend Patterns

#### State Management
**Current Pattern:**
- React Query (@tanstack/react-query) for server state
- `useQuery` for fetching
- `useMutation` for mutations
- Optimistic updates where appropriate

**Example:**
```typescript
// hooks/useDeals.ts
export function useDeals(query: ListDealsQuery) {
  return useQuery({
    queryKey: ['deals', query],
    queryFn: () => dealsApi.list(query),
  });
}

export function useCreateDeal() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: dealsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deals'] });
    },
  });
}
```

**Automotive Must Use:**
```typescript
// hooks/useVehicles.ts
export function useVehicles(query: ListVehiclesQuery) {
  return useQuery({
    queryKey: ['vehicles', query],
    queryFn: () => vehiclesApi.list(query),
  });
}

export function useCreateVehicle() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: vehiclesApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vehicles'] });
      queryClient.invalidateQueries({ queryKey: ['branches'] });  // If needed
    },
  });
}
```

---

#### Form Handling
**Current Pattern:**
- React Hook Form for form state
- Zod for validation
- Controlled components

**Example:**
```typescript
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createDealSchema } from '@/schemas/deal';

const form = useForm({
  resolver: zodResolver(createDealSchema),
  defaultValues: { ... },
});
```

**Automotive Must Use Same Pattern:**
```typescript
import { createVehicleSchema } from '@/schemas/vehicle';

const form = useForm({
  resolver: zodResolver(createVehicleSchema),
  defaultValues: {
    make: '',
    model: '',
    year: new Date().getFullYear(),
    // ...
  },
});
```

---

#### Error Boundaries
**Current Pattern:**
- `PageErrorBoundary` component wrapping routes
- Graceful error display with retry

**Automotive Must Use:**
- Same error boundary pattern
- Automotive-specific error messages where appropriate

---

#### Loading States
**Current Pattern:**
- `PageLoader` component for full-page loading
- Skeleton loaders for list items
- `isLoading`, `isFetching` states from React Query

**Automotive Must Use:**
- Same loading components
- Automotive-specific skeletons (vehicle cards, etc.)

---

## 4. Isolation Architecture

### 4.1 Feature Flag Structure

**Location:** `Tenant.featureFlags` (JSON field)

```typescript
interface TenantFeatureFlags {
  automotive?: {
    enabled: boolean;
    modules: {
      vehicles: boolean;
      tradeIns: boolean;
      serviceJobs: boolean;
      parts: boolean;
      branches: boolean;
      marketIntelligence: boolean;  // Future: Market data, pricing insights
      fiProducts: boolean;           // F&I products
    };
    config?: {
      // Optional automotive-specific config
      defaultCurrency: string;  // Default to tenant currency
      requireVinValidation: boolean;
      autoGenerateStockNumbers: boolean;
      stockNumberPrefix: string;
    };
  };
  // Other feature flags...
}
```

**Example Values:**

```json
{
  "automotive": {
    "enabled": true,
    "modules": {
      "vehicles": true,
      "tradeIns": true,
      "serviceJobs": true,
      "parts": true,
      "branches": true,
      "marketIntelligence": false,
      "fiProducts": true
    },
    "config": {
      "defaultCurrency": "ZAR",
      "requireVinValidation": true,
      "autoGenerateStockNumbers": true,
      "stockNumberPrefix": "VEH"
    }
  }
}
```

---

### 4.2 Route Protection

#### Backend Route Protection

**Pattern:** All automotive routes return 404 (not 403) if feature not enabled.

```typescript
// middleware/requireAutomotiveFeature.ts
import type { FastifyRequest, FastifyReply } from 'fastify';
import { NotFoundError } from '../utils/errors.js';

export async function requireAutomotiveFeature(
  request: FastifyRequest,
  _reply: FastifyReply
): Promise<void> {
  const featureFlags = request.tenant?.featureFlags as Record<string, any> || {};

  if (!featureFlags.automotive?.enabled) {
    // Return 404, not 403, to hide feature existence
    throw new NotFoundError('Resource not found');
  }
}

// Optional: Module-specific checks
export function requireAutomotiveModule(module: string) {
  return async (request: FastifyRequest, _reply: FastifyReply): Promise<void> => {
    const featureFlags = request.tenant?.featureFlags as Record<string, any> || {};

    if (!featureFlags.automotive?.enabled) {
      throw new NotFoundError('Resource not found');
    }

    if (!featureFlags.automotive?.modules?.[module]) {
      throw new NotFoundError('Resource not found');
    }
  };
}
```

**Route Registration:**
```typescript
// routes/automotive/vehicle.routes.ts
import { requireAutomotiveFeature, requireAutomotiveModule } from '../../middleware/requireAutomotiveFeature.js';

export async function vehicleRoutes(fastify: FastifyInstance) {
  // All automotive routes protected
  fastify.get(
    '/automotive/vehicles',
    {
      preHandler: [
        tenantContext,
        authenticate,
        requireTenant,
        requireAutomotiveFeature,  // Global automotive check
        requirePermission('vehicles', 'read')
      ],
    },
    async (request, reply) => { ... }
  );

  // Module-specific route
  fastify.get(
    '/automotive/trade-ins',
    {
      preHandler: [
        tenantContext,
        authenticate,
        requireTenant,
        requireAutomotiveModule('tradeIns'),  // Module-specific check
        requirePermission('trade-ins', 'read')
      ],
    },
    async (request, reply) => { ... }
  );
}
```

---

#### Frontend Route Protection

**Pattern 1: Route-level protection (404 for non-automotive tenants)**

```typescript
// App.tsx
import { useAutomotiveEnabled } from '@/hooks/useAutomotiveEnabled';

function AutomotiveRoutes() {
  const { isEnabled, isLoading } = useAutomotiveEnabled();

  if (isLoading) return <PageLoader />;
  if (!isEnabled) return <Navigate to="/404" replace />;

  return (
    <Routes>
      <Route path="/automotive/vehicles" element={<VehicleList />} />
      <Route path="/automotive/vehicles/:id" element={<VehicleDetail />} />
      <Route path="/automotive/branches" element={<BranchList />} />
      {/* ... */}
    </Routes>
  );
}

// In main routes:
<Route path="/automotive/*" element={<AutomotiveRoutes />} />
```

**Hook Implementation:**
```typescript
// hooks/useAutomotiveEnabled.ts
import { useTenant } from './useTenant';

export function useAutomotiveEnabled() {
  const { tenant, isLoading } = useTenant();

  const featureFlags = tenant?.featureFlags as Record<string, any> || {};
  const isEnabled = featureFlags.automotive?.enabled === true;

  return { isEnabled, isLoading };
}

// Module-specific hook
export function useAutomotiveModule(module: string) {
  const { tenant, isLoading } = useTenant();

  const featureFlags = tenant?.featureFlags as Record<string, any> || {};
  const isEnabled =
    featureFlags.automotive?.enabled === true &&
    featureFlags.automotive?.modules?.[module] === true;

  return { isEnabled, isLoading };
}
```

---

**Pattern 2: Conditional Navigation Rendering**

```typescript
// components/layout/Sidebar.tsx
import { useAutomotiveEnabled } from '@/hooks/useAutomotiveEnabled';

export function Sidebar() {
  const { isEnabled: automotiveEnabled } = useAutomotiveEnabled();

  return (
    <nav>
      {/* Core navigation items */}
      <NavItem to="/dashboard" icon={Home}>Dashboard</NavItem>
      <NavItem to="/contacts" icon={Users}>Contacts</NavItem>
      <NavItem to="/deals" icon={Briefcase}>Deals</NavItem>

      {/* Automotive navigation (only shown if enabled) */}
      {automotiveEnabled && (
        <NavSection label="Automotive">
          <NavItem to="/automotive/vehicles" icon={Car}>Vehicles</NavItem>
          <NavItem to="/automotive/branches" icon={Building}>Branches</NavItem>
          <NavItem to="/automotive/service" icon={Wrench}>Service</NavItem>
          <NavItem to="/automotive/trade-ins" icon={RefreshCw}>Trade-Ins</NavItem>
        </NavSection>
      )}

      {/* ... rest of navigation */}
    </nav>
  );
}
```

---

### 4.3 Database Query Isolation

**Principle:** Automotive queries NEVER return data for non-automotive tenants.

**Implementation:** All automotive queries MUST filter by `tenantId`:

```typescript
// service/vehicle.service.ts
export class VehicleService {
  async list(request: FastifyRequest, query: ListVehiclesQuery) {
    const tenantId = request.tenant!.id;

    const vehicles = await prisma.vehicle.findMany({
      where: {
        tenantId,  // ALWAYS filter by tenant
        deletedAt: null,
        ...(query.branchId && { branchId: query.branchId }),
        ...(query.status && { status: query.status }),
      },
      include: {
        branch: true,
      },
    });

    return vehicles;
  }
}
```

**Database-Level Safety:**
- Foreign key constraints ensure data integrity
- Indexes on `tenantId` ensure query performance
- Soft deletes (`deletedAt`) prevent data loss

**Non-Automotive Tenant Queries:**
- If tenant doesn't have automotive enabled, automotive tables simply have no rows for that `tenantId`
- No performance impact on core platform queries (separate tables)
- No schema migration required when enabling/disabling automotive

---

### 4.4 New Account Creation

#### Scenario 1: New Tenant with Automotive

**Flow:**
1. User signs up, selects "Automotive CRM" plan
2. Tenant provisioning service creates tenant with:
   ```typescript
   const tenant = await prisma.tenant.create({
     data: {
       name: input.name,
       slug: input.slug,
       featureFlags: {
         automotive: {
           enabled: true,
           modules: {
             vehicles: true,
             tradeIns: true,
             serviceJobs: true,
             parts: true,
             branches: true,
             marketIntelligence: false,
             fiProducts: true,
           },
           config: {
             defaultCurrency: 'ZAR',
             requireVinValidation: true,
             autoGenerateStockNumbers: true,
             stockNumberPrefix: 'VEH',
           },
         },
       },
     },
   });
   ```
3. Seed automotive data:
   - Create default branch (Main Branch)
   - Create automotive-specific roles (Sales Manager, Sales Consultant, Service Advisor, Technician, Parts Manager)
   - Create automotive pipelines (Sales Pipeline: Lead → Test Drive → Negotiation → Finalization → Delivery)
   - Create F&I product categories

**Implementation:**
```typescript
// modules/tenants/tenant.provisioning.service.ts
export class TenantProvisioningService {
  async provisionTenant(input: CreateTenantInput) {
    return await prisma.$transaction(async (tx) => {
      // 1. Create tenant
      const tenant = await tx.tenant.create({ ... });

      // 2. Create owner user
      const user = await tx.user.create({ ... });

      // 3. Create tenant-user relationship
      const ownerRole = await tx.role.create({
        data: { tenantId: tenant.id, name: 'Owner', isSystem: true }
      });
      await tx.tenantUser.create({ ... });

      // 4. If automotive enabled, provision automotive data
      if (input.enableAutomotive) {
        await this.provisionAutomotiveData(tx, tenant.id, user.id);
      }

      return tenant;
    });
  }

  private async provisionAutomotiveData(
    tx: Prisma.TransactionClient,
    tenantId: string,
    ownerId: string
  ) {
    // Create default branch
    const branch = await tx.branch.create({
      data: {
        tenantId,
        name: 'Main Branch',
        code: 'MAIN',
        branchType: 'dealership',
        managerId: ownerId,
        createdBy: ownerId,
      },
    });

    // Create automotive roles
    const roles = [
      { name: 'Sales Manager', permissions: { ... } },
      { name: 'Sales Consultant', permissions: { ... } },
      { name: 'Service Advisor', permissions: { ... } },
      { name: 'Technician', permissions: { ... } },
      { name: 'Parts Manager', permissions: { ... } },
    ];

    for (const role of roles) {
      await tx.role.create({
        data: {
          tenantId,
          name: role.name,
          permissions: role.permissions,
          isSystem: false,
        },
      });
    }

    // Create automotive sales pipeline
    const pipeline = await tx.pipeline.create({
      data: {
        tenantId,
        name: 'Vehicle Sales Pipeline',
        isDefault: true,
        createdBy: ownerId,
      },
    });

    const stages = [
      { name: 'Lead', order: 1, probability: 10, color: '#6b7280' },
      { name: 'Test Drive Scheduled', order: 2, probability: 25, color: '#3b82f6' },
      { name: 'Negotiation', order: 3, probability: 50, color: '#f59e0b' },
      { name: 'Trade-In Appraisal', order: 4, probability: 60, color: '#8b5cf6' },
      { name: 'Financing', order: 5, probability: 75, color: '#10b981' },
      { name: 'Finalization', order: 6, probability: 90, color: '#14b8a6' },
      { name: 'Delivery', order: 7, probability: 100, color: '#22c55e', isWon: true },
    ];

    for (const stage of stages) {
      await tx.pipelineStage.create({
        data: {
          pipelineId: pipeline.id,
          ...stage,
        },
      });
    }

    // Create pipeline-specific fields
    const pipelineFields = [
      {
        fieldKey: 'trade_in_value',
        name: 'Trade-In Value',
        fieldType: 'currency',
        order: 1,
      },
      {
        fieldKey: 'finance_approved',
        name: 'Finance Approved',
        fieldType: 'checkbox',
        order: 2,
      },
      {
        fieldKey: 'delivery_date',
        name: 'Expected Delivery Date',
        fieldType: 'date',
        order: 3,
      },
    ];

    for (const field of pipelineFields) {
      await tx.pipelineFieldDefinition.create({
        data: {
          pipelineId: pipeline.id,
          createdBy: ownerId,
          ...field,
        },
      });
    }

    // Create F&I product templates
    const fiProducts = [
      {
        name: 'Extended Warranty - 3 Year',
        category: 'extended_warranty',
        basePrice: 15000,
        commission: 20,
      },
      {
        name: 'Gap Insurance',
        category: 'gap_insurance',
        basePrice: 5000,
        commission: 25,
      },
      {
        name: 'Paint Protection',
        category: 'paint_protection',
        basePrice: 3000,
        commission: 30,
      },
    ];

    for (const product of fiProducts) {
      await tx.fIProduct.create({
        data: {
          tenantId,
          createdBy: ownerId,
          ...product,
        },
      });
    }
  }
}
```

---

#### Scenario 2: Existing Tenant Enables Automotive

**Flow:**
1. Tenant owner goes to Settings → Features
2. Enables "Automotive Module"
3. System provisions automotive data (same as above, but for existing tenant)
4. Navigation updates to show automotive sections

**Implementation:**
```typescript
// modules/tenants/tenant.service.ts
export class TenantService {
  async enableAutomotive(request: FastifyRequest) {
    const tenantId = request.tenant!.id;
    const userId = request.userId!;

    // Check if already enabled
    const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } });
    const featureFlags = tenant.featureFlags as Record<string, any> || {};

    if (featureFlags.automotive?.enabled) {
      throw new ConflictError('Automotive module already enabled');
    }

    // Enable and provision
    return await prisma.$transaction(async (tx) => {
      // 1. Update feature flags
      await tx.tenant.update({
        where: { id: tenantId },
        data: {
          featureFlags: {
            ...featureFlags,
            automotive: {
              enabled: true,
              modules: {
                vehicles: true,
                tradeIns: true,
                serviceJobs: true,
                parts: true,
                branches: true,
                marketIntelligence: false,
                fiProducts: true,
              },
              config: {
                defaultCurrency: tenant.currency || 'ZAR',
                requireVinValidation: true,
                autoGenerateStockNumbers: true,
                stockNumberPrefix: 'VEH',
              },
            },
          },
        },
      });

      // 2. Provision automotive data
      await tenantProvisioningService.provisionAutomotiveData(tx, tenantId, userId);

      // 3. Log activity
      await tx.activity.create({
        data: {
          type: 'note',
          subject: 'Automotive module enabled',
          description: 'Automotive CRM module has been enabled for this account',
          tenantId,
          ownerId: userId,
          createdBy: userId,
        },
      });

      return await tx.tenant.findUnique({ where: { id: tenantId } });
    });
  }
}
```

---

## 5. Tenant Setup Flow

### 5.1 New Automotive Tenant Setup

**Step 1: Account Creation**
```
User signs up → Selects "Automotive CRM" plan → Creates account
```

**Step 2: Initial Configuration**
```
Welcome wizard:
1. Company Information
   - Company name
   - Primary contact
   - Industry (Auto Dealership, Service Center, etc.)

2. Main Branch Setup
   - Branch name
   - Address
   - Contact information
   - Operating hours

3. Team Setup
   - Invite sales team
   - Invite service team
   - Assign roles

4. Pipeline Configuration (optional, can use defaults)
   - Review default sales pipeline
   - Customize stages if needed
```

**Step 3: Data Import (Optional)**
```
Import wizard:
1. Import Vehicles (CSV)
   - Map columns: Stock Number, VIN, Make, Model, Year, Price, etc.
   - Assign to branch

2. Import Customers (CSV)
   - Map columns: Name, Email, Phone, etc.
   - Optionally assign to branch

3. Import Service History (CSV)
   - Map columns: Customer, Vehicle, Service Date, Description, etc.
```

**Step 4: Go Live**
```
- Review dashboard
- Create first test drive appointment
- Send first quote
```

---

### 5.2 Existing Tenant Enables Automotive

**Step 1: Enable Feature**
```
Settings → Features → Enable "Automotive Module"
```

**Step 2: Initial Configuration**
```
Automotive Setup wizard (same as above):
1. Main Branch Setup
2. Team Roles (automotive-specific roles created)
3. Pipeline Configuration
```

**Step 3: Migration (if applicable)**
```
If tenant has existing:
- Contacts → Optionally assign to branches
- Deals → Optionally convert to automotive deals (add vehicles)
- Products → Optionally convert to vehicle accessories/add-ons
```

**Step 4: Training**
```
- In-app tour of automotive features
- Help documentation links
- Video tutorials
```

---

## 6. Relationship Diagrams

### 6.1 Current Platform Entity Relationships (Core)

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        CORE PLATFORM ENTITIES                            │
└─────────────────────────────────────────────────────────────────────────┘

                            ┌──────────┐
                            │  Tenant  │
                            └────┬─────┘
                                 │ (cascade delete)
                 ┌───────────────┼───────────────┐
                 │               │               │
           ┌─────▼─────┐   ┌─────▼─────┐  ┌────▼────┐
           │  Contact  │   │  Company  │  │  Deal   │
           └─────┬─────┘   └─────┬─────┘  └────┬────┘
                 │               │              │
                 ├───────────────┼──────────────┘
                 │               │
           ┌─────▼─────┐   ┌─────▼─────┐
           │   Quote   │   │  Invoice  │
           └─────┬─────┘   └─────┬─────┘
                 │               │
                 └───────┬───────┘
                         │
                   ┌─────▼──────┐
                   │  Activity  │ (polymorphic-like)
                   └────────────┘

RELATIONSHIPS:
• Contact → Company (many-to-one)
• Contact → Deal (one-to-many)
• Company → Deal (one-to-many)
• Deal → Quote (one-to-many)
• Deal → Invoice (one-to-many)
• Quote → Invoice (one-to-one, bidirectional)
• Activity → Contact/Company/Deal/Quote/Invoice (polymorphic)

MANY-TO-MANY:
• Deal ↔ Contact (via DealContact - multi-contact deals)
• Deal ↔ User (via DealAssignee - multi-assignee deals)
• Contact ↔ ContactGroup (via ContactGroupMember)
```

---

### 6.2 Automotive Entity Relationships

```
┌─────────────────────────────────────────────────────────────────────────┐
│                       AUTOMOTIVE ENTITIES                                │
└─────────────────────────────────────────────────────────────────────────┘

                            ┌──────────┐
                            │  Tenant  │
                            └────┬─────┘
                                 │ (automotive feature enabled)
                 ┌───────────────┼───────────────┐
                 │               │               │
           ┌─────▼─────┐   ┌─────▼─────┐  ┌────▼────┐
           │  Branch   │   │  Vehicle  │  │ TradeIn │
           └─────┬─────┘   └─────┬─────┘  └────┬────┘
                 │               │              │
                 ├───────────────┘              │
                 │                              │
           ┌─────▼────────┐                     │
           │ ServiceJob   │                     │
           └─────┬────────┘                     │
                 │                              │
                 └──────────────┬───────────────┘
                                │
                          ┌─────▼─────┐
                          │  Invoice  │ (existing entity)
                          └───────────┘

CORE INTEGRATIONS:
• Branch → Vehicle (one-to-many)
• Branch → ServiceJob (one-to-many)
• Vehicle → Deal (one-to-many)
• Vehicle → Activity (one-to-many, test drives, inquiries)
• TradeIn → Contact (many-to-one)
• TradeIn → Deal (many-to-one)
• TradeIn → Vehicle (one-to-one, when accepted)
• ServiceJob → Vehicle (many-to-one)
• ServiceJob → Contact (many-to-one)
• ServiceJob → Invoice (one-to-many)

REUSED ENTITIES (no changes):
• User (technicians, sales consultants, managers)
• Activity (test drives, service notes, vehicle events)
• Quote (vehicle sales quotes)
• Invoice (sales invoices, service invoices)
• Booking (test drive appointments)
• Contact (customers, with optional primaryBranchId)
• Deal (vehicle sales deals, with optional vehicleId, branchId)
```

---

### 6.3 Integration Points (Automotive ↔ Core)

```
┌─────────────────────────────────────────────────────────────────────────┐
│              INTEGRATION POINTS: AUTOMOTIVE ↔ CORE                       │
└─────────────────────────────────────────────────────────────────────────┘

CONTACT
│
├─→ primaryBranchId (optional FK to Branch)
├─→ tradeIns[] (TradeIn ownership)
├─→ serviceJobs[] (Service history)
└─→ ownedVehicles[] (Previous vehicle ownership)

DEAL
│
├─→ vehicleId (optional FK to Vehicle)
├─→ branchId (optional FK to Branch)
├─→ tradeIn (reverse relation from TradeIn)
└─→ fiProducts[] (via DealFIProduct junction)

ACTIVITY
│
├─→ vehicleId (optional FK to Vehicle)
├─→ tradeInId (optional FK to TradeIn)
├─→ serviceJobId (optional FK to ServiceJob)
└─→ NEW TYPES: test_drive, vehicle_inquiry, vehicle_viewing,
               service_appointment, trade_in_appraisal

INVOICE
│
└─→ serviceJobId (optional FK to ServiceJob)

USER
│
├─→ branches[] (via BranchStaff junction)
└─→ USED AS: technician, service advisor, sales consultant

QUOTE
│
└─→ USED FOR: vehicle sales quotes (no schema changes)

BOOKING
│
└─→ USED FOR: test drive appointments (no schema changes)

PRODUCT
│
└─→ COULD BE USED FOR: vehicle accessories, add-ons (optional)
```

---

### 6.4 Data Flow: Vehicle Sale with Trade-In

```
┌─────────────────────────────────────────────────────────────────────────┐
│                  DATA FLOW: VEHICLE SALE WITH TRADE-IN                   │
└─────────────────────────────────────────────────────────────────────────┘

STEP 1: CUSTOMER INQUIRY
┌─────────┐
│ Contact │ interested in Vehicle
└────┬────┘
     │
     ├─→ Activity (type: vehicle_inquiry, vehicleId, contactId)
     │
     └─→ Deal (contactId, vehicleId, branchId, stageId: "Lead")

STEP 2: TEST DRIVE
┌─────────┐
│ Booking │ (test drive appointment)
└────┬────┘
     │
     └─→ Activity (type: test_drive, vehicleId, contactId, dealId)

STEP 3: TRADE-IN APPRAISAL
┌─────────┐
│ TradeIn │ (customer's current vehicle)
└────┬────┘
     │
     ├─→ Contact (contactId: owner)
     ├─→ Deal (dealId: part of this sale)
     ├─→ TradeInMediaItem[] (condition photos)
     └─→ Activity (type: trade_in_appraisal, tradeInId, contactId)

STEP 4: NEGOTIATION
┌──────┐
│ Deal │ → stage: "Negotiation"
└──┬───┘
   │
   ├─→ DealFIProduct[] (F&I products added)
   └─→ Activity (type: deal_event, dealEventType: stage_changed)

STEP 5: QUOTE
┌───────┐
│ Quote │
└───┬───┘
    │
    ├─→ QuoteLineItem (vehicle: listPrice)
    ├─→ QuoteLineItem (trade-in credit: -acceptedValue)
    ├─→ QuoteLineItem[] (F&I products)
    └─→ Activity (type: quote_event, quoteEventType: sent)

STEP 6: QUOTE ACCEPTED
┌───────┐
│ Quote │ → status: "accepted"
└───┬───┘
    │
    ├─→ Deal → stage: "Finalization"
    └─→ Activity (type: quote_event, quoteEventType: accepted)

STEP 7: INVOICE GENERATION
┌─────────┐
│ Invoice │ (from quote)
└────┬────┘
     │
     ├─→ Invoice.quoteId (link to quote)
     ├─→ InvoiceLineItem[] (copied from quote)
     └─→ Activity (type: invoice_event, invoiceEventType: created)

STEP 8: PAYMENT
┌────────────────────┐
│ PaymentTransaction │
└────────┬───────────┘
         │
         ├─→ Invoice → status: "paid"
         └─→ Activity (type: invoice_event, invoiceEventType: paid)

STEP 9: VEHICLE SOLD
┌─────────┐
│ Vehicle │ → status: "sold", soldAt: now
└────┬────┘
     │
     ├─→ Deal → stage: "Delivery", isWon: true
     └─→ Activity (type: deal_event, dealEventType: won)

STEP 10: TRADE-IN ACCEPTED
┌─────────┐
│ TradeIn │ → status: "completed"
└────┬────┘
     │
     └─→ Vehicle (new inventory vehicle, sourceTradeIn: tradeInId)

FINAL STATE:
• Deal: Won, delivered
• Quote: Accepted, converted to invoice
• Invoice: Paid
• Vehicle (sold): status "sold"
• TradeIn: status "completed"
• Vehicle (trade-in): status "in_stock" (new inventory)
• Contact: totalRevenue updated
```

---

## Summary

### Automotive Integration Principles

✅ **CLEAN EXTENSION**
- No new relationship patterns (uses existing one-to-many, many-to-many with junctions, polymorphic-like)
- Minimal core entity changes (only optional foreign keys)
- Completely invisible to non-automotive tenants

✅ **PRODUCTION QUALITY**
- Follows all existing database patterns (indexes, soft deletes, audit fields, UUIDs, decimal precision)
- Follows all existing service patterns (error handling, transactions, validation, activity logging)
- Follows all existing API patterns (response formats, pagination, auth middleware)
- Follows all existing frontend patterns (React Query, form handling, error boundaries, loading states)

✅ **COMPLETE ISOLATION**
- Feature flags control visibility and access
- 404 responses (not 403) for non-automotive tenants
- No automotive data for non-automotive tenants (filtered by tenantId)
- Navigation hidden when feature disabled
- No performance impact on core platform

✅ **SEAMLESS PROVISIONING**
- New automotive tenants get pre-seeded data (default branch, roles, pipelines, F&I products)
- Existing tenants can enable automotive via Settings → Features
- Migration path for existing data (contacts → branches, deals → automotive deals)

---

### Key Files to Create

**Backend:**
- `backend/prisma/schema.prisma` - Add automotive models
- `backend/src/modules/automotive/branch/branch.service.ts`
- `backend/src/modules/automotive/branch/branch.routes.ts`
- `backend/src/modules/automotive/vehicle/vehicle.service.ts`
- `backend/src/modules/automotive/vehicle/vehicle.routes.ts`
- `backend/src/modules/automotive/trade-in/trade-in.service.ts`
- `backend/src/modules/automotive/trade-in/trade-in.routes.ts`
- `backend/src/modules/automotive/service-job/service-job.service.ts`
- `backend/src/modules/automotive/service-job/service-job.routes.ts`
- `backend/src/middleware/requireAutomotiveFeature.ts`
- `backend/src/modules/tenants/tenant.provisioning.service.ts` (enhance)

**Frontend:**
- `frontend/src/pages/automotive/VehicleList.tsx`
- `frontend/src/pages/automotive/VehicleDetail.tsx`
- `frontend/src/pages/automotive/BranchList.tsx`
- `frontend/src/pages/automotive/ServiceJobList.tsx`
- `frontend/src/pages/automotive/TradeInList.tsx`
- `frontend/src/hooks/useAutomotiveEnabled.ts`
- `frontend/src/hooks/useVehicles.ts`
- `frontend/src/api/vehicles.ts`

---

**Document Complete.**
