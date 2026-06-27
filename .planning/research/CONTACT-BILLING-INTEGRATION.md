# Contact Billing/Financial Integration Research

**Researched:** 2026-01-19
**Domain:** Contact Financial Metrics & Billing Data
**Confidence:** HIGH

## Executive Summary

This research analyzes the comprehensive integration of billing and financial columns into the Contact table for Zorah CRM. The Contact model currently lacks financial visibility, requiring joins to multiple related entities (Invoices, Quotes, Deals, Bookings, Sequences) to understand a contact's financial relationship.

**Primary Recommendation:** Implement a **hybrid approach** with computed virtual fields for accuracy-critical metrics (totalRevenue, outstandingBalance) and denormalized cache fields for performance-critical dashboard queries, updated via service-level hooks on transaction events.

**Key Insight:** This is not just adding database columns—it's creating a comprehensive contact financial profile that powers quoting, invoicing, credit decisions, engagement scoring, and sales intelligence.

---

## 1. Data Source Mapping

### 1.1 Invoices (`backend/src/modules/invoices/`)

**Schema Location:** `Invoice` model (lines 2213-2293 in schema.prisma)

**Financial Fields:**
- `status`: InvoiceStatus enum - `draft`, `pending`, `sent`, `viewed`, `paid`, `partially_paid`, `overdue`, `cancelled`, `written_off`
- `total`: Decimal(15,2) - Full invoice amount
- `subtotal`: Decimal(15,2) - Pre-tax amount
- `taxAmount`: Decimal(15,2) - Tax component
- `discount`: Decimal(15,2) - Discount amount
- `amountPaid`: Decimal(15,2) - Payments received
- `amountDue`: Decimal(15,2) - Remaining balance
- `currency`: String (default "ZAR")
- `paidAt`: DateTime - When fully paid
- `dueDate`: DateTime - Payment deadline
- `issueDate`: DateTime - Invoice creation date

**Connection to Contact:**
```prisma
contactId String? @map("contact_id")
contact   Contact? @relation(fields: [contactId], references: [id])
```

**Relevant Statuses for Financial Calculations:**

| Status | Include in Total Revenue? | Include in Outstanding? | Notes |
|--------|---------------------------|-------------------------|-------|
| `draft` | NO | NO | Not finalized |
| `pending` | NO | NO | Not sent to customer |
| `sent` | NO | YES | Awaiting payment |
| `viewed` | NO | YES | Customer viewed, awaiting payment |
| `paid` | YES | NO | Fully paid |
| `partially_paid` | YES (amountPaid) | YES (amountDue) | Partial payment received |
| `overdue` | NO | YES | Past due date, not paid |
| `cancelled` | NO | NO | Voided |
| `written_off` | NO | NO | Bad debt |

**Calculation Logic:**

**Total Revenue (Paid Invoices):**
```sql
SELECT SUM(total)
FROM invoices
WHERE contactId = ?
  AND tenantId = ?
  AND status = 'paid'
```

**Outstanding Balance (Unpaid/Partial):**
```sql
SELECT SUM(amountDue)
FROM invoices
WHERE contactId = ?
  AND tenantId = ?
  AND status IN ('sent', 'viewed', 'partially_paid', 'overdue')
```

**Service Integration:**
- Service: `InvoiceService` at `backend/src/modules/invoices/invoice.service.ts`
- Key methods:
  - `create()` - Creates invoice, updates contact.lastActivityAt via Activity creation
  - `recordPayment()` - Updates invoice status to `paid` or `partially_paid`
  - `cancel()` - Sets status to `cancelled`

**Update Triggers:**
When to recalculate Contact financial fields:
1. Invoice status changes to `paid` → Update totalRevenue
2. Invoice status changes to `sent`/`viewed`/`overdue` → Update outstandingBalance
3. Payment recorded → Update both totalRevenue and outstandingBalance
4. Invoice cancelled/written_off → Recalculate both

**Confidence:** HIGH - Schema verified, service methods confirmed

---

### 1.2 Quotes (`backend/src/modules/quotes/`)

**Schema Location:** `Quote` model (lines 671-731 in schema.prisma)

**Financial Fields:**
- `status`: QuoteStatus enum - `draft`, `sent`, `viewed`, `accepted`, `rejected`, `expired`
- `total`: Decimal(15,2) - Quote total value
- `subtotal`: Decimal(15,2)
- `taxAmount`: Decimal(15,2)
- `discount`: Decimal(15,2)
- `currency`: String (default "ZAR")
- `validUntil`: DateTime - Expiry date
- `sentAt`: DateTime - When sent to customer
- `viewedAt`: DateTime - When customer viewed
- `respondedAt`: DateTime - When customer responded

**Connection to Contact:**
```prisma
contactId String? @map("contact_id")
contact   Contact? @relation(fields: [contactId], references: [id])
```

**Conversion to Invoice:**
```prisma
invoiceId String? @unique @map("invoice_id")
invoice   Invoice? @relation("QuoteToInvoice", fields: [invoiceId], references: [id])
```

**Relevant Statuses for Financial Calculations:**

| Status | Include in Pipeline Value? | Notes |
|--------|----------------------------|-------|
| `draft` | NO | Not sent |
| `sent` | YES | Active quote |
| `viewed` | YES | Customer engaged |
| `accepted` | YES* | *Unless already converted to invoice |
| `rejected` | NO | Lost opportunity |
| `expired` | NO | Past validUntil date |

**Calculation Logic:**

**Quote Value (Pending/Active):**
```sql
SELECT SUM(total)
FROM quotes
WHERE contactId = ?
  AND tenantId = ?
  AND status IN ('sent', 'viewed', 'accepted')
  AND invoiceId IS NULL -- Not yet converted
  AND (validUntil IS NULL OR validUntil > NOW())
  AND deletedAt IS NULL
```

**Service Integration:**
- Service: `QuoteService` at `backend/src/modules/quotes/quote.service.ts` (file was too large to fully read)
- Expected methods (standard pattern):
  - `create()` - Creates quote
  - `send()` - Updates status to `sent`
  - `accept()` / `reject()` - Updates status
  - `convertToInvoice()` - Links quote to invoice

**Update Triggers:**
When to recalculate Contact quote value:
1. Quote status changes to `sent`/`viewed` → Update quoteValue
2. Quote accepted → Update quoteValue (unless converted)
3. Quote converted to invoice → Remove from quoteValue
4. Quote rejected/expired → Recalculate quoteValue

**Confidence:** MEDIUM - Schema verified, service methods inferred from standard patterns

---

### 1.3 Deals (`backend/src/modules/deals/`)

**Schema Location:** `Deal` model (lines 393-448 in schema.prisma)

**Financial Fields:**
- `value`: Decimal(15,2) - Deal value
- `currency`: String (default "ZAR")
- `probability`: Int - Win probability percentage
- `isWon`: Boolean - Deal closed won
- `isLost`: Boolean - Deal closed lost
- `expectedCloseDate`: DateTime
- `actualCloseDate`: DateTime

**Connection to Contact:**
```prisma
contactId String? @map("contact_id")
contact   Contact? @relation(fields: [contactId], references: [id])
```

**Multi-Contact Support:**
```prisma
dealContacts DealContact[] // Many-to-many with role support
```

**Pipeline/Stage Context:**
```prisma
pipelineId String
stageId    String
stage      PipelineStage @relation(fields: [stageId], references: [id])
```

**Relevant Fields for Financial Calculations:**

Deal pipeline value should include deals that are:
- NOT in `isLost = true` stage
- NOT in `isWon = true` stage (already won deals are historical)
- Active (deletedAt IS NULL)

**Calculation Logic:**

**Deal Pipeline Value (Unweighted):**
```sql
SELECT SUM(value)
FROM deals
WHERE contactId = ?
  AND tenantId = ?
  AND isLost IS NOT TRUE
  AND isWon IS NOT TRUE
  AND deletedAt IS NULL
```

**Deal Pipeline Value (Weighted by Probability):**
```sql
SELECT SUM(value * COALESCE(probability, stage.probability) / 100.0)
FROM deals
LEFT JOIN pipeline_stages stage ON deals.stageId = stage.id
WHERE contactId = ?
  AND tenantId = ?
  AND isLost IS NOT TRUE
  AND isWon IS NOT TRUE
  AND deletedAt IS NULL
```

**Multi-Contact Consideration:**
If using multi-contact deals (DealContact relation), need to:
1. Join through `deal_contacts` table
2. Consider weighting by contact role (isPrimary flag)
3. Decide: Include deals where contact is secondary, or primary only?

**Service Integration:**
- Service: `DealService` at `backend/src/modules/deals/deal.service.ts`
- Key methods:
  - `create()` - Creates deal with contacts/assignees
  - `update()` - Updates deal, may change value/stage/contacts
  - `moveStage()` - Changes stage, may affect probability
  - `markOutcome()` - Sets isWon/isLost flags

**Update Triggers:**
When to recalculate Contact deal value:
1. Deal created with contact → Update pipelineValue
2. Deal value changed → Recalculate pipelineValue
3. Deal stage moved (probability change) → Recalculate weighted value
4. Deal marked won/lost → Remove from pipelineValue
5. Deal deleted → Recalculate pipelineValue
6. Contact added/removed from deal → Recalculate for both contacts

**Confidence:** HIGH - Full service code reviewed, schema verified

---

### 1.4 Bookings (`backend/src/modules/bookings/`)

**Schema Location:** `Booking` model (lines 913-943 in schema.prisma)

**Financial Fields:**
- `status`: BookingStatus enum - `pending`, `confirmed`, `cancelled`, `completed`, `no_show`
- Payment tracking: Via `PaymentTransaction` relation

**Connection to Contact:**
```prisma
contactId String? @map("contact_id")
contact   Contact? @relation(fields: [contactId], references: [id])
```

**Payment Integration:**
Bookings are paid via `PaymentTransaction`:
```prisma
model PaymentTransaction {
  bookingId String? @map("booking_id")
  amount    Decimal @db.Decimal(15,2)
  status    PaymentTransactionStatus // pending, completed, failed, refunded
  paidAt    DateTime
  ...
}
```

**Calculation Logic:**

**Paid Bookings Total:**
```sql
SELECT SUM(pt.amount)
FROM payment_transactions pt
JOIN bookings b ON pt.bookingId = b.id
WHERE b.contactId = ?
  AND b.tenantId = ?
  AND pt.status = 'completed'
```

**Alternative (if booking amount stored on Booking):**
Currently, booking amount is NOT directly stored on Booking model. Amount comes from:
1. MeetingType.productId → Product pricing
2. PaymentTransaction.amount

**Current State:** Bookings don't store amount directly. Need to aggregate from PaymentTransaction.

**Update Triggers:**
When to recalculate Contact booking revenue:
1. Payment recorded for booking → Update paidBookingsTotal
2. Payment refunded → Recalculate paidBookingsTotal
3. Booking cancelled with payment → Handle refund logic

**Confidence:** MEDIUM - Schema verified, payment flow inferred (booking service not fully examined)

---

### 1.5 Sequences (`backend/src/modules/sequences/`)

**Schema Location:** `SequenceEnrollment` model (lines 1301-1319 in schema.prisma)

**Engagement Fields:**
- `status`: String (default "active") - Enrollment status
- `enrolledAt`: DateTime - When enrolled
- `nextStepAt`: DateTime - Next scheduled action
- `pauseReason`: String
- `pausedAt`: DateTime

**Connection to Contact:**
```prisma
contactId String @map("contact_id")
contact   Contact @relation(fields: [contactId], references: [id], onDelete: Cascade)
```

**Calculation Logic:**

**Active Sequences Count:**
```sql
SELECT COUNT(*)
FROM sequence_enrollments
WHERE contactId = ?
  AND status = 'active'
```

**Update Triggers:**
When to recalculate Contact sequence count:
1. Contact enrolled in sequence → Increment activeSequencesCount
2. Sequence status changes to 'paused'/'completed' → Decrement activeSequencesCount
3. Sequence enrollment deleted → Recalculate activeSequencesCount

**Confidence:** HIGH - Schema verified, simple count aggregation

---

### 1.6 Activities (`backend/src/modules/activities/`)

**Schema Location:** Lines 500+ in schema.prisma (from earlier read)

**Engagement Fields:**
- `type`: ActivityType enum - `task`, `note`, `call`, `meeting`, `email`, `quote_event`, `invoice_event`, `deal_event`, `booking_event`
- `createdAt`: DateTime - Activity timestamp

**Connection to Contact:**
```prisma
contactId String? @map("contact_id")
contact   Contact? @relation(fields: [contactId], references: [id])
```

**Current Contact Field:**
```prisma
model Contact {
  lastActivityAt DateTime? @map("last_activity_at")
  ...
}
```

**Calculation Logic:**

**Last Activity Date:**
```sql
SELECT MAX(createdAt)
FROM activities
WHERE contactId = ?
  AND tenantId = ?
  AND deletedAt IS NULL
```

**Current Implementation:**
Contact.lastActivityAt already exists! It's updated when activities are created.

**Service Integration:**
From `contact.service.ts` line 316-320:
```typescript
const recentActivities = await prisma.activity.findMany({
  where: { contactId: id, tenantId: request.tenant!.id },
  orderBy: { createdAt: 'desc' },
  take: 10,
});
```

**Update Status:** ALREADY IMPLEMENTED
Contact.lastActivityAt is already in schema and likely updated by Activity service.

**Confidence:** HIGH - Field exists in schema, service code confirmed

---

### 1.7 Email Consent Fields

**Schema Location:** Contact model (lines 164-235 in schema.prisma)

**Existing Fields:**
```prisma
model Contact {
  doNotCall           Boolean   @default(false) @map("do_not_call")
  doNotEmail          Boolean   @default(false) @map("do_not_email")
  emailConsent        Boolean   @default(false) @map("email_consent")
  emailConsentDate    DateTime? @map("email_consent_date")
  emailConsentIp      String?   @map("email_consent_ip")
  emailConsentSource  String?   @map("email_consent_source")
  unsubscribedAt      DateTime? @map("unsubscribed_at")
  unsubscribeReason   String?   @map("unsubscribe_reason")
  bounceCount         Int       @default(0) @map("bounce_count")
  lastBouncedAt       DateTime? @map("last_bounced_at")
  ...
}
```

**Update Status:** ALREADY IMPLEMENTED
All email consent tracking fields already exist in Contact schema.

**Frontend Type:**
From `frontend/src/types/api.ts` (lines 98-134), Contact interface includes:
- Basic fields (firstName, lastName, email, etc.)
- BUT email consent fields are NOT in the TypeScript interface!

**Gap Identified:**
- Backend schema HAS email consent fields
- Frontend TypeScript interface DOES NOT include them
- Need to add to `Contact` interface in `types/api.ts`

**Confidence:** HIGH - Schema verified, frontend type gap identified

---

## 2. Schema Analysis

### 2.1 Current Contact Schema

**Full Contact Model (verified from schema.prisma lines 164-235):**

```prisma
model Contact {
  // Core Identity
  id               String @id @default(uuid())
  tenantId         String @map("tenant_id")
  firstName        String @map("first_name")
  lastName         String @map("last_name")

  // Contact Information
  email            String?
  phone            String?
  mobile           String?
  emailNormalized  String? @map("email_normalized")
  phoneNormalized  String? @map("phone_normalized")
  mobileNormalized String? @map("mobile_normalized")

  // Professional
  jobTitle         String? @map("job_title")
  department       String?

  // Address
  addressLine1     String? @map("address_line_1")
  addressLine2     String? @map("address_line_2")
  city             String?
  state            String?
  postalCode       String? @map("postal_code")
  country          String?

  // Social
  linkedinUrl      String? @map("linkedin_url")
  twitterHandle    String? @map("twitter_handle")

  // Sales/CRM
  lifecycleStage   LifecycleStage @default(lead) @map("lifecycle_stage")
  leadScore        Int @default(0) @map("lead_score")
  source           String?

  // Ownership
  ownerId          String @map("owner_id")
  companyId        String? @map("company_id")

  // Metadata
  customFields     Json @default("{}") @map("custom_fields")
  tags             String[] @default([])

  // Engagement Tracking (ALREADY EXISTS)
  lastActivityAt   DateTime? @map("last_activity_at")

  // Audit
  createdBy        String @map("created_by")
  createdAt        DateTime @default(now()) @map("created_at")
  updatedAt        DateTime @updatedAt @map("updated_at")
  deletedAt        DateTime? @map("deleted_at")

  // Email Consent (ALREADY EXISTS)
  bounceCount         Int @default(0) @map("bounce_count")
  doNotCall           Boolean @default(false) @map("do_not_call")
  doNotEmail          Boolean @default(false) @map("do_not_email")
  emailConsent        Boolean @default(false) @map("email_consent")
  emailConsentDate    DateTime? @map("email_consent_date")
  emailConsentIp      String? @map("email_consent_ip")
  emailConsentSource  String? @map("email_consent_source")
  lastBouncedAt       DateTime? @map("last_bounced_at")
  unsubscribeReason   String? @map("unsubscribe_reason")
  unsubscribedAt      DateTime? @map("unsubscribed_at")

  // Relations
  activities          Activity[]
  consentLogs         ConsentLog[]
  company             Company?
  createdByUser       User @relation("ContactCreator")
  owner               User @relation("ContactOwner")
  tenant              Tenant
  conversations       Conversation[]
  deals               Deal[]
  dealContacts        DealContact[]
  quotes              Quote[]
  invoices            Invoice[]
  sequenceEmails      SequenceEmail[]
  sequenceEnrollments SequenceEnrollment[]
  bookings            Booking[]
  groupMemberships    ContactGroupMember[]
}
```

**MISSING Fields (Proposed):**

Based on research objectives, these fields should be added:

```prisma
// Financial Metrics (NEW)
totalRevenue         Decimal? @default(0) @map("total_revenue") @db.Decimal(15, 2)
outstandingBalance   Decimal? @default(0) @map("outstanding_balance") @db.Decimal(15, 2)
quoteValuePending    Decimal? @default(0) @map("quote_value_pending") @db.Decimal(15, 2)
paidBookingsTotal    Decimal? @default(0) @map("paid_bookings_total") @db.Decimal(15, 2)
dealPipelineValue    Decimal? @default(0) @map("deal_pipeline_value") @db.Decimal(15, 2)

// Engagement Metrics (NEW)
activeSequencesCount Int @default(0) @map("active_sequences_count")

// Cache Timestamps (for staleness detection)
financialMetricsUpdatedAt DateTime? @map("financial_metrics_updated_at")
```

**Rationale for Decimal vs Integer:**
- Use `Decimal(15, 2)` to match Invoice/Quote/Deal value types
- Supports amounts up to 9,999,999,999,999.99 (15 digits, 2 decimal)
- Consistent with existing financial fields in system

**Rationale for Nullable:**
- `totalRevenue` and others nullable (`Decimal?`) allows NULL vs 0 distinction
- NULL = "never calculated" vs 0 = "calculated, no revenue"
- Enables incremental rollout without requiring backfill

---

### 2.2 Frontend TypeScript Interface

**Current Contact Interface (from `frontend/src/types/api.ts` lines 98-134):**

```typescript
export interface Contact {
  id: string
  firstName: string
  lastName: string
  email?: string | null
  phone?: string | null
  mobile?: string | null
  jobTitle?: string | null
  department?: string | null
  addressLine1?: string | null
  addressLine2?: string | null
  city?: string | null
  state?: string | null
  postalCode?: string | null
  country?: string | null
  linkedinUrl?: string | null
  twitterHandle?: string | null
  lifecycleStage: LifecycleStage
  leadScore: number
  source?: string | null
  company?: {
    id: string
    name: string
  } | null
  owner: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  tags: string[]
  customFields: Record<string, unknown>
  lastActivityAt?: string | null
  createdAt: string
  updatedAt: string
  groups?: ContactGroupRef[] // Optional when includeGroups=true
}
```

**MISSING Fields in Frontend:**

1. **Email Consent Fields** (exist in backend, missing in frontend):
```typescript
doNotCall?: boolean
doNotEmail?: boolean
emailConsent?: boolean
emailConsentDate?: string | null
unsubscribedAt?: string | null
unsubscribeReason?: string | null
bounceCount?: number
lastBouncedAt?: string | null
```

2. **Financial Metrics** (new, need to add):
```typescript
totalRevenue?: number
outstandingBalance?: number
quoteValuePending?: number
paidBookingsTotal?: number
dealPipelineValue?: number
```

3. **Engagement Metrics** (new, need to add):
```typescript
activeSequencesCount?: number
```

**Backend Response Mapping (from `contact.service.ts` toContactResponse function):**

Currently maps:
- Core fields (name, email, etc.)
- Relationships (company, owner)
- groups (if includeGroups option)

Does NOT map:
- Email consent fields
- Financial metrics (don't exist yet)

**Action Required:**
1. Add financial metric fields to Prisma schema
2. Update `toContactResponse()` in `contact.service.ts` to include financial fields
3. Update `Contact` interface in `frontend/src/types/api.ts` to include all fields
4. Update `ContactResponse` interface in `backend/src/modules/contacts/contact.schema.ts`

---

## 3. Integration Matrix

### 3.1 Data Flow Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                        CONTACT                              │
│                                                             │
│  Financial Metrics (Denormalized Cache):                   │
│    - totalRevenue          [from Invoices]                 │
│    - outstandingBalance    [from Invoices]                 │
│    - quoteValuePending     [from Quotes]                   │
│    - paidBookingsTotal     [from Payments→Bookings]        │
│    - dealPipelineValue     [from Deals]                    │
│    - activeSequencesCount  [from Sequence Enrollments]     │
│    - lastActivityAt        [from Activities] ✓ EXISTS      │
│                                                             │
│  Consent Fields (Direct):  ✓ EXIST IN SCHEMA               │
│    - emailConsent, doNotEmail, etc.                        │
└─────────────────────────────────────────────────────────────┘
                              ▲
                              │
                    ┌─────────┴─────────┐
                    │  UPDATE TRIGGERS  │
                    └─────────┬─────────┘
                              │
        ┌─────────────────────┼─────────────────────┐
        │                     │                     │
        ▼                     ▼                     ▼
┌──────────────┐    ┌──────────────┐      ┌──────────────┐
│   INVOICES   │    │    QUOTES    │      │    DEALS     │
│              │    │              │      │              │
│ Events:      │    │ Events:      │      │ Events:      │
│ - paid       │    │ - sent       │      │ - created    │
│ - sent       │    │ - accepted   │      │ - updated    │
│ - cancelled  │    │ - converted  │      │ - won/lost   │
│              │    │ - expired    │      │              │
│ → Updates:   │    │ → Updates:   │      │ → Updates:   │
│   revenue,   │    │   quoteValue │      │   pipeline   │
│   balance    │    │              │      │   value      │
└──────────────┘    └──────────────┘      └──────────────┘
        │                     │                     │
        │                     │                     │
        ▼                     ▼                     ▼
┌──────────────┐    ┌──────────────┐      ┌──────────────┐
│   PAYMENTS   │    │   BOOKINGS   │      │  SEQUENCES   │
│              │    │              │      │              │
│ Events:      │    │ Events:      │      │ Events:      │
│ - recorded   │    │ - payment    │      │ - enrolled   │
│ - refunded   │    │              │      │ - paused     │
│              │    │              │      │ - completed  │
│ → Updates:   │    │ → Updates:   │      │ → Updates:   │
│   revenue,   │    │   bookings   │      │   sequence   │
│   balance    │    │   total      │      │   count      │
└──────────────┘    └──────────────┘      └──────────────┘
```

### 3.2 Service Method Integration Points

**Invoice Service** (`invoice.service.ts`):

| Method | Current Behavior | New Behavior |
|--------|------------------|--------------|
| `create()` | Creates invoice, creates activity | + Trigger financial recalc if status != draft |
| `recordPayment()` | Updates invoice amounts, creates payment | + Trigger Contact.totalRevenue + outstandingBalance update |
| `cancel()` | Sets status='cancelled' | + Trigger Contact.outstandingBalance recalc |
| `finalize()` | Locks invoice | (no change) |
| `send()` | Updates sentAt, status='sent' | + Trigger Contact.outstandingBalance += total |

**Quote Service** (`quote.service.ts` - inferred):

| Method | Current Behavior | New Behavior |
|--------|------------------|--------------|
| `create()` | Creates quote | (no change unless status='sent') |
| `send()` | Updates status='sent' | + Trigger Contact.quoteValuePending += total |
| `accept()` | Updates status='accepted' | (quote still pending until converted) |
| `reject()` | Updates status='rejected' | + Trigger Contact.quoteValuePending -= total |
| `convertToInvoice()` | Creates invoice, links quote | + Trigger Contact.quoteValuePending -= total |
| `expire()` | Updates status='expired' | + Trigger Contact.quoteValuePending -= total |

**Deal Service** (`deal.service.ts`):

| Method | Current Behavior | New Behavior |
|--------|------------------|--------------|
| `create()` | Creates deal | + Trigger Contact.dealPipelineValue += value |
| `update()` | Updates deal fields | + If value changed: recalc dealPipelineValue |
| `moveStage()` | Changes stage | + If probability changed: recalc weighted value |
| `markOutcome()` | Sets isWon/isLost | + Trigger Contact.dealPipelineValue -= value |
| `delete()` | Soft deletes deal | + Trigger Contact.dealPipelineValue -= value |

**Payment Service** (via `invoice.service.ts`):

| Method | Current Behavior | New Behavior |
|--------|------------------|--------------|
| `recordPayment()` | Creates PaymentTransaction | + Update Contact.totalRevenue, outstandingBalance |
| `deletePayment()` | Deletes payment, updates invoice | + Recalc Contact.totalRevenue, outstandingBalance |

**Sequence Service** (inferred):

| Method | Current Behavior | New Behavior |
|--------|------------------|--------------|
| `enrollContact()` | Creates SequenceEnrollment | + Increment Contact.activeSequencesCount |
| `pauseEnrollment()` | Updates status='paused' | + Decrement Contact.activeSequencesCount |
| `completeEnrollment()` | Updates status='completed' | + Decrement Contact.activeSequencesCount |

### 3.3 Performance Considerations

**Current Query Pattern (List Contacts):**
```typescript
// From contact.service.ts list() method
const contacts = await prisma.contact.findMany({
  where,
  include: {
    company: { select: { id: true, name: true } },
    owner: { select: { id: true, firstName: true, lastName: true } },
    // Optionally:
    groupMemberships: { ... }
  },
  orderBy: { [sortBy]: sortOrder },
  skip,
  take,
})
```

**With Financial Fields (Computed Approach):**
```typescript
// Would require multiple aggregations PER CONTACT
const contacts = await prisma.contact.findMany({ ... })

for (const contact of contacts) {
  contact.totalRevenue = await prisma.invoice.aggregate({
    where: { contactId: contact.id, status: 'paid' },
    _sum: { total: true }
  })
  // ... repeat for each metric
}
// N+1 queries problem! ❌
```

**With Financial Fields (Denormalized Approach):**
```typescript
// Single query, fields already on Contact
const contacts = await prisma.contact.findMany({
  where,
  include: {
    company: { select: { id: true, name: true } },
    owner: { select: { id: true, firstName: true, lastName: true } },
  },
  // Financial fields automatically included
  orderBy: { [sortBy]: sortOrder },
  skip,
  take,
})
// No extra queries! ✅
```

**Performance Impact Analysis:**

| Approach | List Query | Detail Query | Write Query | Accuracy | Complexity |
|----------|-----------|--------------|-------------|----------|------------|
| **Computed (N+1)** | SLOW (6 aggregations × N contacts) | SLOW (6 aggregations) | Fast | 100% | Low |
| **Computed (Single Join)** | MODERATE (6 subqueries) | MODERATE | Fast | 100% | Medium |
| **Denormalized** | FAST (direct read) | FAST | SLOW (update triggers) | 99%* | High |
| **Hybrid** | FAST (denormalized) | FAST (real-time compute) | MODERATE | 100% detail, 99% list | Medium-High |

*99% accuracy for denormalized = eventual consistency with update hooks

**Recommended: Hybrid Approach**

Use denormalized fields for:
- List queries (dashboard, contact table)
- Sorting/filtering by financial metrics
- Quick lookups

Use computed (real-time) for:
- Contact detail page (single contact, can afford aggregation cost)
- Financial reports requiring exact accuracy
- Admin/analytics queries

---

## 4. Recommended Approach: Hybrid Strategy

### 4.1 Architecture Decision

**Strategy:** Denormalized cache fields + Real-time computation fallback

**Rationale:**
1. **Performance:** List queries with 20-100 contacts cannot afford 6 aggregations per row
2. **Accuracy:** Detail pages can recompute on-demand for 100% accuracy
3. **Consistency:** Update hooks keep cache "fresh enough" for dashboard use
4. **Incremental:** Can deploy with NULL fields, backfill gradually
5. **Debuggable:** Can compare cached vs computed to detect drift

### 4.2 Schema Changes

**Prisma Schema Addition:**

```prisma
model Contact {
  // ... existing fields ...

  // ============================================
  // Financial Metrics (Denormalized Cache)
  // ============================================

  // Revenue from paid invoices
  totalRevenue Decimal? @default(0) @map("total_revenue") @db.Decimal(15, 2)

  // Amount owed on unpaid/partial invoices
  outstandingBalance Decimal? @default(0) @map("outstanding_balance") @db.Decimal(15, 2)

  // Total value of active quotes (sent/viewed/accepted, not converted)
  quoteValuePending Decimal? @default(0) @map("quote_value_pending") @db.Decimal(15, 2)

  // Total of completed payments against bookings
  paidBookingsTotal Decimal? @default(0) @map("paid_bookings_total") @db.Decimal(15, 2)

  // Sum of active deal values (not won/lost)
  dealPipelineValue Decimal? @default(0) @map("deal_pipeline_value") @db.Decimal(15, 2)

  // Count of active sequence enrollments
  activeSequencesCount Int @default(0) @map("active_sequences_count")

  // Last time financial metrics were recalculated
  financialMetricsUpdatedAt DateTime? @map("financial_metrics_updated_at")

  // @@index([tenantId, totalRevenue]) -- If sorting by revenue
  // @@index([tenantId, outstandingBalance]) -- If filtering by balance
}
```

**Migration:**
```sql
-- Migration: Add financial metrics to contacts
ALTER TABLE contacts
ADD COLUMN total_revenue DECIMAL(15,2) DEFAULT 0,
ADD COLUMN outstanding_balance DECIMAL(15,2) DEFAULT 0,
ADD COLUMN quote_value_pending DECIMAL(15,2) DEFAULT 0,
ADD COLUMN paid_bookings_total DECIMAL(15,2) DEFAULT 0,
ADD COLUMN deal_pipeline_value DECIMAL(15,2) DEFAULT 0,
ADD COLUMN active_sequences_count INTEGER DEFAULT 0,
ADD COLUMN financial_metrics_updated_at TIMESTAMP;

-- Optional: Indexes for sorting/filtering
CREATE INDEX idx_contacts_total_revenue ON contacts(tenant_id, total_revenue);
CREATE INDEX idx_contacts_outstanding_balance ON contacts(tenant_id, outstanding_balance);
```

### 4.3 Backend Service Layer

**Create Shared Financial Service:**

```typescript
// backend/src/modules/contacts/contact-financial.service.ts

import { prisma } from '../../config/index.js';
import { logger } from '../../utils/logger.js';

class ContactFinancialService {
  /**
   * Compute financial metrics from source data (100% accurate)
   */
  async computeFinancials(contactId: string, tenantId: string) {
    const [
      revenueResult,
      balanceResult,
      quoteResult,
      bookingResult,
      dealResult,
      sequenceResult,
    ] = await Promise.all([
      // Total revenue from paid invoices
      prisma.invoice.aggregate({
        where: {
          contactId,
          tenantId,
          status: 'paid',
        },
        _sum: { total: true },
      }),

      // Outstanding balance from unpaid invoices
      prisma.invoice.aggregate({
        where: {
          contactId,
          tenantId,
          status: { in: ['sent', 'viewed', 'partially_paid', 'overdue'] },
        },
        _sum: { amountDue: true },
      }),

      // Quote value pending
      prisma.quote.aggregate({
        where: {
          contactId,
          tenantId,
          status: { in: ['sent', 'viewed', 'accepted'] },
          invoiceId: null, // Not yet converted
          deletedAt: null,
          OR: [
            { validUntil: null },
            { validUntil: { gt: new Date() } },
          ],
        },
        _sum: { total: true },
      }),

      // Paid bookings total
      prisma.paymentTransaction.aggregate({
        where: {
          tenantId,
          status: 'completed',
          booking: {
            contactId,
          },
        },
        _sum: { amount: true },
      }),

      // Deal pipeline value
      prisma.deal.aggregate({
        where: {
          contactId,
          tenantId,
          isLost: { not: true },
          isWon: { not: true },
          deletedAt: null,
        },
        _sum: { value: true },
      }),

      // Active sequences count
      prisma.sequenceEnrollment.count({
        where: {
          contactId,
          status: 'active',
        },
      }),
    ]);

    return {
      totalRevenue: revenueResult._sum.total || 0,
      outstandingBalance: balanceResult._sum.amountDue || 0,
      quoteValuePending: quoteResult._sum.total || 0,
      paidBookingsTotal: bookingResult._sum.amount || 0,
      dealPipelineValue: dealResult._sum.value || 0,
      activeSequencesCount: sequenceResult,
    };
  }

  /**
   * Update cached financial metrics for a contact
   */
  async updateCachedMetrics(contactId: string, tenantId: string) {
    try {
      const metrics = await this.computeFinancials(contactId, tenantId);

      await prisma.contact.update({
        where: { id: contactId },
        data: {
          totalRevenue: metrics.totalRevenue,
          outstandingBalance: metrics.outstandingBalance,
          quoteValuePending: metrics.quoteValuePending,
          paidBookingsTotal: metrics.paidBookingsTotal,
          dealPipelineValue: metrics.dealPipelineValue,
          activeSequencesCount: metrics.activeSequencesCount,
          financialMetricsUpdatedAt: new Date(),
        },
      });

      logger.info({ contactId, metrics }, 'Updated contact financial metrics');
    } catch (error) {
      logger.error({ contactId, error }, 'Failed to update contact financial metrics');
      throw error;
    }
  }

  /**
   * Bulk update for multiple contacts (e.g., backfill)
   */
  async bulkUpdateCachedMetrics(contactIds: string[], tenantId: string) {
    for (const contactId of contactIds) {
      await this.updateCachedMetrics(contactId, tenantId);
    }
  }

  /**
   * Queue update (for async processing after transaction events)
   */
  queueUpdate(contactId: string, tenantId: string) {
    // Fire and forget - don't block transaction
    this.updateCachedMetrics(contactId, tenantId).catch((error) => {
      logger.error({ contactId, error }, 'Queued financial update failed');
    });
  }
}

export const contactFinancialService = new ContactFinancialService();
```

### 4.4 Service Integration Hooks

**Invoice Service Integration:**

```typescript
// backend/src/modules/invoices/invoice.service.ts

import { contactFinancialService } from '../contacts/contact-financial.service.js';

class InvoiceService {
  async recordPayment(
    request: FastifyRequest,
    invoiceId: string,
    input: RecordPaymentInput
  ): Promise<PaymentTransactionResponse> {
    // ... existing payment recording logic ...

    // NEW: Queue contact financial update
    if (invoice.contactId) {
      contactFinancialService.queueUpdate(invoice.contactId, tenantId);
    }

    return payment;
  }

  async cancel(request: FastifyRequest, id: string): Promise<InvoiceResponse> {
    // ... existing cancel logic ...

    // NEW: Queue contact financial update
    if (invoice.contactId) {
      contactFinancialService.queueUpdate(invoice.contactId, tenantId);
    }

    return toInvoiceResponse(invoice);
  }
}
```

**Deal Service Integration:**

```typescript
// backend/src/modules/deals/deal.service.ts

import { contactFinancialService } from '../contacts/contact-financial.service.js';

class DealService {
  async create(request: FastifyRequest, data: CreateDealInput): Promise<DealResponse> {
    // ... existing create logic ...

    // NEW: Queue contact financial update
    if (deal.contactId) {
      contactFinancialService.queueUpdate(deal.contactId, tenantId);
    }

    // Also update for multi-contact deals
    if (deal.dealContacts && deal.dealContacts.length > 0) {
      for (const dc of deal.dealContacts) {
        contactFinancialService.queueUpdate(dc.contactId, tenantId);
      }
    }

    return toDealResponse(deal);
  }

  async update(request: FastifyRequest, id: string, data: UpdateDealInput): Promise<DealResponse> {
    // ... existing update logic ...

    // NEW: Queue update for old AND new contacts if changed
    const oldContactId = deal.contactId;
    const newContactId = data.contactId;

    if (oldContactId) {
      contactFinancialService.queueUpdate(oldContactId, tenantId);
    }
    if (newContactId && newContactId !== oldContactId) {
      contactFinancialService.queueUpdate(newContactId, tenantId);
    }

    return toDealResponse(updated);
  }
}
```

### 4.5 Frontend Integration

**Update Contact Type:**

```typescript
// frontend/src/types/api.ts

export interface Contact {
  // ... existing fields ...

  // Financial Metrics
  totalRevenue?: number
  outstandingBalance?: number
  quoteValuePending?: number
  paidBookingsTotal?: number
  dealPipelineValue?: number

  // Engagement Metrics
  activeSequencesCount?: number

  // Email Consent (add missing fields)
  doNotCall?: boolean
  doNotEmail?: boolean
  emailConsent?: boolean
  emailConsentDate?: string | null
  unsubscribedAt?: string | null
  unsubscribeReason?: string | null
  bounceCount?: number
  lastBouncedAt?: string | null

  // Metadata
  financialMetricsUpdatedAt?: string | null
}
```

**Update Backend Response Mapper:**

```typescript
// backend/src/modules/contacts/contact.service.ts

function toContactResponse(contact: any): ContactResponse {
  return {
    // ... existing fields ...

    // Financial metrics
    totalRevenue: contact.totalRevenue?.toNumber() ?? null,
    outstandingBalance: contact.outstandingBalance?.toNumber() ?? null,
    quoteValuePending: contact.quoteValuePending?.toNumber() ?? null,
    paidBookingsTotal: contact.paidBookingsTotal?.toNumber() ?? null,
    dealPipelineValue: contact.dealPipelineValue?.toNumber() ?? null,
    activeSequencesCount: contact.activeSequencesCount,

    // Email consent fields
    doNotCall: contact.doNotCall,
    doNotEmail: contact.doNotEmail,
    emailConsent: contact.emailConsent,
    emailConsentDate: contact.emailConsentDate,
    unsubscribedAt: contact.unsubscribedAt,
    bounceCount: contact.bounceCount,

    // Metadata
    financialMetricsUpdatedAt: contact.financialMetricsUpdatedAt,
  };
}
```

**Display in Contact Table:**

```typescript
// frontend/src/pages/Contacts.tsx

// Add columns to CONTACTS_COLUMNS config
const CONTACTS_COLUMNS: ColumnConfig[] = [
  // ... existing columns ...
  { id: 'totalRevenue', label: 'Revenue', defaultVisible: true },
  { id: 'outstandingBalance', label: 'Outstanding', defaultVisible: true },
  { id: 'quoteValue', label: 'Quote Value', defaultVisible: false },
  { id: 'dealValue', label: 'Deal Value', defaultVisible: false },
];

// In table rendering:
<TableCell>
  {isColumnVisible('totalRevenue') && (
    <div className="text-right font-medium">
      {formatCurrency(contact.totalRevenue ?? 0)}
    </div>
  )}
</TableCell>

<TableCell>
  {isColumnVisible('outstandingBalance') && (
    <div className={cn(
      "text-right font-medium",
      contact.outstandingBalance && contact.outstandingBalance > 0
        ? "text-orange-600"
        : "text-muted-foreground"
    )}>
      {formatCurrency(contact.outstandingBalance ?? 0)}
    </div>
  )}
</TableCell>
```

---

## 5. Implementation Plan

### 5.1 Phase 1: Schema & Core Service (Week 1)

**Tasks:**
1. ✅ Research complete (this document)
2. Create Prisma migration for new Contact fields
3. Implement `ContactFinancialService` with compute methods
4. Unit tests for financial calculations
5. Backfill script (optional, can run in background)

**Deliverables:**
- Migration file: `backend/prisma/migrations/XXX_add_contact_financial_metrics.sql`
- Service: `backend/src/modules/contacts/contact-financial.service.ts`
- Tests: `backend/src/modules/contacts/contact-financial.service.test.ts`

**Acceptance Criteria:**
- All fields added to Contact schema
- `computeFinancials()` method returns accurate metrics
- `updateCachedMetrics()` updates Contact record
- Tests cover all calculation scenarios

### 5.2 Phase 2: Service Hooks (Week 2)

**Tasks:**
1. Add `queueUpdate()` calls to InvoiceService
2. Add `queueUpdate()` calls to DealService
3. Add `queueUpdate()` calls to QuoteService (when implemented)
4. Add `queueUpdate()` calls to SequenceService
5. Integration tests for update triggers

**Deliverables:**
- Updated: `invoice.service.ts`, `deal.service.ts`, etc.
- Tests: Verify financial metrics update when transactions occur

**Acceptance Criteria:**
- Creating paid invoice triggers revenue update
- Recording payment triggers revenue + balance update
- Creating deal triggers pipeline value update
- Moving deal to won/lost triggers pipeline recalc

### 5.3 Phase 3: Frontend Display (Week 3)

**Tasks:**
1. Update `Contact` TypeScript interface
2. Update backend `ContactResponse` schema
3. Update `toContactResponse()` mapper
4. Add financial columns to Contacts table
5. Create currency formatting utilities
6. Add financial metrics to Contact detail page

**Deliverables:**
- Updated: `types/api.ts`, `contact.schema.ts`, `contact.service.ts`
- Updated: `pages/Contacts.tsx`, `pages/ContactDetail.tsx`
- New: `lib/currency.ts` (formatting utilities)

**Acceptance Criteria:**
- Financial columns visible in contact table
- Columns sortable and filterable
- Currency values formatted correctly (R 1,234.56)
- Outstanding balance shows warning color when > 0

### 5.4 Phase 4: Advanced Features (Week 4)

**Tasks:**
1. Add sorting by financial metrics
2. Add filtering by revenue ranges
3. Create contact financial dashboard widget
4. Implement credit limit warnings
5. Add financial timeline to contact detail

**Deliverables:**
- Filter controls for revenue/balance ranges
- Dashboard widget: "Top Customers by Revenue"
- Contact detail: Financial summary card
- Credit limit check in quote/invoice creation

**Acceptance Criteria:**
- Can sort contacts by totalRevenue descending
- Can filter contacts with outstandingBalance > X
- Dashboard shows top 10 revenue-generating contacts
- Warning shown when creating quote for contact with high outstanding balance

### 5.5 Phase 5: Backfill & Optimization (Ongoing)

**Tasks:**
1. Create backfill job for existing contacts
2. Monitor query performance (list queries)
3. Add indexes if needed
4. Implement cache invalidation strategy
5. Add drift detection (compare cached vs computed)

**Deliverables:**
- Script: `scripts/backfill-contact-financials.ts`
- Monitoring: Log cache hit rates, computation times
- Documentation: When/how metrics are updated

**Acceptance Criteria:**
- All existing contacts have financial metrics computed
- List queries execute in < 500ms for 100 contacts
- Drift between cached and computed < 1% of contacts
- Stale metrics (> 7 days old) flagged for recomputation

---

## 6. Risk Assessment

### 6.1 Performance Risks

**Risk:** Denormalized fields become stale
- **Likelihood:** MEDIUM - Update hooks can fail or be skipped
- **Impact:** MEDIUM - Displays incorrect data, affects business decisions
- **Mitigation:**
  1. Add `financialMetricsUpdatedAt` timestamp to detect staleness
  2. Implement daily cron job to recompute metrics for "stale" contacts
  3. Add admin UI to manually trigger recomputation
  4. Log all financial metric updates for audit trail

**Risk:** N+1 query problem in contact list
- **Likelihood:** LOW with denormalized approach
- **Impact:** HIGH - Slow page loads, poor UX
- **Mitigation:**
  1. Use denormalized fields for list queries (already in plan)
  2. Monitor query performance with Prisma tracing
  3. Add indexes on financial fields if sorting/filtering needed

**Risk:** High write volume slows down transactions
- **Likelihood:** LOW - Contacts don't change that frequently
- **Impact:** MEDIUM - Invoice/deal creation slower
- **Mitigation:**
  1. Use async/fire-and-forget for cache updates (`queueUpdate()`)
  2. Don't block transaction on cache update failures
  3. Implement retry logic for failed updates

### 6.2 Data Consistency Risks

**Risk:** Multi-contact deals counted multiple times
- **Likelihood:** MEDIUM if not handled correctly
- **Impact:** HIGH - Inflated pipeline values
- **Mitigation:**
  1. Decide: Include deals where contact is primary only, OR
  2. Weight deal value by contact role (isPrimary gets 100%, others get 0%)
  3. Document the decision clearly in code comments

**Risk:** Deleted/cancelled records still counted
- **Likelihood:** MEDIUM without proper WHERE clauses
- **Impact:** MEDIUM - Inflated metrics
- **Mitigation:**
  1. Always include `deletedAt IS NULL` in aggregations
  2. Always exclude `cancelled`/`written_off` invoices from revenue
  3. Add integration tests for soft-deleted records

**Risk:** Currency mismatch (multi-currency invoices)
- **Likelihood:** LOW - System defaults to ZAR
- **Impact:** HIGH if multi-currency support added later
- **Mitigation:**
  1. For now: Assume all amounts in ZAR (safe for current system)
  2. Future: Add currency conversion service before aggregating
  3. Document currency assumption in code

### 6.3 Complexity Risks

**Risk:** Too many update hooks slow down system
- **Likelihood:** MEDIUM at scale
- **Impact:** MEDIUM - Slower transaction processing
- **Mitigation:**
  1. Use queue/job system for updates (e.g., BullMQ, Redis queue)
  2. Batch updates (update multiple contacts at once)
  3. Implement rate limiting on financial updates

**Risk:** Difficult to debug when metrics are wrong
- **Likelihood:** MEDIUM - Complex aggregation logic
- **Impact:** HIGH - Loss of trust in system
- **Mitigation:**
  1. Add admin endpoint: `GET /contacts/:id/financials/debug`
  2. Return both cached AND computed values side-by-side
  3. Log all financial metric changes with before/after values
  4. Create admin tool to compare cached vs computed for all contacts

**Risk:** Feature bloat - too many financial metrics
- **Likelihood:** HIGH - Easy to keep adding more
- **Impact:** MEDIUM - Complexity, maintenance burden
- **Mitigation:**
  1. Start with core 6 metrics (revenue, balance, quote, booking, deal, sequences)
  2. Require business justification for new metrics
  3. Review quarterly: Remove unused metrics

### 6.4 Migration Risks

**Risk:** Backfill takes too long for large databases
- **Likelihood:** MEDIUM for tenants with 10,000+ contacts
- **Impact:** LOW - Can run in background
- **Mitigation:**
  1. Make fields nullable (`Decimal?`) so NULL = "not yet computed"
  2. Compute on-demand first time contact is viewed
  3. Run batch backfill during low-traffic hours
  4. Prioritize high-value contacts (e.g., customers before leads)

**Risk:** Breaking change to frontend API
- **Likelihood:** LOW with optional fields
- **Impact:** MEDIUM - Frontend errors
- **Mitigation:**
  1. Make all new fields optional in TypeScript (`field?:`)
  2. Provide default values (0 or null) in mapper
  3. Deploy backend first, frontend second
  4. Add feature flag to enable/disable new fields

---

## 7. Open Questions & Recommendations

### 7.1 Open Questions

**Q1: Should deal pipeline value be weighted by probability?**
- **Option A:** Simple sum of all active deal values
- **Option B:** Sum of (value × probability) for weighted forecast
- **Recommendation:** Store BOTH as separate fields (`dealPipelineValue` = unweighted, `dealPipelineValueWeighted` = weighted)
- **Rationale:** Different use cases need different metrics (sales forecast vs pipeline coverage)

**Q2: How to handle multi-contact deals?**
- **Option A:** Count full deal value for primary contact only
- **Option B:** Split deal value evenly among all contacts
- **Option C:** Count full value for all contacts (inflated totals)
- **Recommendation:** Option A (primary contact only) for simplicity
- **Rationale:** Prevents double-counting, aligns with "account owner" concept

**Q3: Should financial metrics include deleted/soft-deleted records?**
- **Answer:** NO - Always filter by `deletedAt IS NULL`
- **Rationale:** Deleted records are historical, shouldn't affect current financials

**Q4: How frequently should cached metrics be recomputed?**
- **Option A:** Real-time on every transaction (expensive)
- **Option B:** Async within 1 minute of transaction (good enough)
- **Option C:** Daily batch job for all contacts (stale)
- **Recommendation:** Option B (async within 1 min) + Option C (daily for drift correction)
- **Rationale:** Balances accuracy with performance

**Q5: Should we add "lifetime value" or "average order value" metrics?**
- **Answer:** NOT in Phase 1 - Add later if needed
- **Rationale:** Start with fundamental metrics, add calculated/derived metrics in Phase 2

### 7.2 Recommendations for Success

**1. Start Small, Iterate:**
- Phase 1: Just add the 6 core metrics
- Phase 2: Add sorting/filtering
- Phase 3: Add advanced analytics
- Don't try to implement everything at once

**2. Monitoring & Observability:**
- Log every financial metric update
- Track cache hit/miss rates
- Monitor query performance daily
- Set up alerts for drift > 5%

**3. Admin Tools:**
- Build admin page: "Contact Financial Health"
- Show cached vs computed side-by-side
- Allow manual recomputation
- Display last updated timestamp

**4. Documentation:**
- Document calculation logic in code comments
- Create runbook for "metrics are wrong" scenarios
- Add tooltips in UI explaining each metric

**5. Testing:**
- Unit tests for all calculation logic
- Integration tests for update triggers
- E2E tests for frontend display
- Load tests for list queries with 1000+ contacts

**6. Gradual Rollout:**
- Deploy to staging first
- Test with real data for 1 week
- Enable for internal users only
- Roll out to all users after validation

---

## 8. Sources

### Primary (HIGH Confidence)

**Prisma Schema:**
- `/Users/joecronje/zorah_crm/backend/prisma/schema.prisma` - Complete schema verified
- Contact model (lines 164-235) - All fields confirmed
- Invoice model (lines 2213-2293) - Financial fields verified
- Quote model (lines 671-731) - Status enum and fields confirmed
- Deal model (lines 393-448) - Value and pipeline fields verified
- Booking model (lines 913-943) - Payment relation confirmed
- SequenceEnrollment model (lines 1301-1319) - Status field confirmed

**Service Code:**
- `backend/src/modules/contacts/contact.service.ts` - Full service reviewed
- `backend/src/modules/invoices/invoice.service.ts` - Complete invoice flow analyzed
- `backend/src/modules/deals/deal.service.ts` - Full deal service reviewed
- Service methods and integration points confirmed

**Frontend Types:**
- `frontend/src/types/api.ts` - Contact interface verified (lines 98-134)
- Gap identified: Missing email consent fields in TypeScript

**Frontend Components:**
- `frontend/src/hooks/api/useContacts.ts` - React Query hooks verified
- `frontend/src/pages/Contacts.tsx` - Current table implementation reviewed (400 lines)

### Secondary (MEDIUM Confidence)

**Quote Service:**
- `backend/src/modules/quotes/quote.service.ts` - File too large to read fully
- Methods inferred from standard service patterns
- Conversion flow assumed based on schema relations

**Booking Service:**
- `backend/src/modules/bookings/` - Not fully examined
- Payment integration inferred from PaymentTransaction schema
- Booking amount calculation assumed (not directly stored)

### Research Gaps

**Areas requiring validation during implementation:**
1. Quote service conversion flow (quote → invoice link creation)
2. Booking payment amount calculation (MeetingType.productId → amount)
3. Sequence enrollment status lifecycle (active/paused/completed triggers)
4. Multi-contact deal value attribution rules (need product decision)

**Recommended pre-implementation research:**
1. Review `quote.service.ts` fully for conversion logic
2. Examine booking payment flow in detail
3. Confirm sequence enrollment update triggers
4. Decide multi-contact deal attribution strategy

---

## Metadata

**Research Date:** 2026-01-19
**Valid Until:** 2026-02-19 (30 days - stable domain)
**Researcher:** Claude Code (Opus 4.5)
**Review Status:** Ready for Planning

**Confidence Breakdown:**
- Schema analysis: HIGH (full schema verified)
- Service integration: HIGH (core services reviewed)
- Performance impact: MEDIUM (calculated from patterns, not load tested)
- Implementation approach: HIGH (hybrid strategy well-established pattern)
- Migration strategy: MEDIUM (depends on data volume, not measured)

**Next Steps:**
1. Review this research with team
2. Make decisions on open questions (Q1-Q5)
3. Create detailed task breakdown
4. Begin Phase 1 implementation
