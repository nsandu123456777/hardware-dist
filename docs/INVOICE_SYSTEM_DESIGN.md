# Invoice System Design

**Created:** January 12, 2026
**Author:** QC Agent
**Status:** Design Document

---

## Executive Summary

Design for a production-grade invoicing system that extends the existing quotes infrastructure. The system supports quote-to-invoice conversion, standalone invoices, partial payments, payment recording, and integration with the existing platform.

---

## Goals

1. **Quote-to-Invoice Conversion** - One-click conversion of accepted quotes
2. **Standalone Invoices** - Create invoices independent of quotes
3. **Partial Payment Support** - Track deposits, installments, balance due
4. **Payment Recording** - Manual payment entry with multiple methods
5. **Professional PDFs** - Reuse quote template/branding system
6. **Public Invoice Portal** - Customers view and pay invoices online
7. **Activity Integration** - Invoice events appear in timelines
8. **Scheduler Integration** - Paid bookings can generate invoices

---

## Database Schema

### New Models

```prisma
// Invoice - The core invoice model
model Invoice {
  id                   String           @id @default(uuid())
  tenantId             String           @map("tenant_id")
  invoiceNumber        String           @map("invoice_number")

  // Source - where this invoice came from
  quoteId              String?          @unique @map("quote_id")
  bookingId            String?          @unique @map("booking_id")

  // Client
  companyId            String?          @map("company_id")
  contactId            String?          @map("contact_id")
  dealId               String?          @map("deal_id")

  // Status & Dates
  status               InvoiceStatus    @default(draft)
  issueDate            DateTime?        @map("issue_date")
  dueDate              DateTime?        @map("due_date")
  sentAt               DateTime?        @map("sent_at")
  viewedAt             DateTime?        @map("viewed_at")
  paidAt               DateTime?        @map("paid_at") // Fully paid date

  // Amounts
  subtotal             Decimal          @default(0) @db.Decimal(15, 2)
  taxAmount            Decimal          @default(0) @map("tax_amount") @db.Decimal(15, 2)
  discount             Decimal          @default(0) @db.Decimal(15, 2)
  total                Decimal          @default(0) @db.Decimal(15, 2)
  amountPaid           Decimal          @default(0) @map("amount_paid") @db.Decimal(15, 2)
  amountDue            Decimal          @default(0) @map("amount_due") @db.Decimal(15, 2)
  currency             String           @default("ZAR")

  // Content
  terms                String?
  notes                String?
  paymentInstructions  String?          @map("payment_instructions")

  // Template & Branding
  templateId           String?          @map("template_id")

  // PDF Storage
  pdfKey               String?          @map("pdf_key")
  pdfGeneratedAt       DateTime?        @map("pdf_generated_at")

  // Public Access
  publicToken          String?          @unique @map("public_token")
  publicTokenExpiresAt DateTime?        @map("public_token_expires_at")

  // Audit
  ownerId              String           @map("owner_id")
  createdBy            String           @map("created_by")
  createdAt            DateTime         @default(now()) @map("created_at")
  updatedAt            DateTime         @updatedAt @map("updated_at")
  deletedAt            DateTime?        @map("deleted_at")

  // Recurring (optional, for future)
  isRecurring          Boolean          @default(false) @map("is_recurring")
  recurringScheduleId  String?          @map("recurring_schedule_id")

  // Relations
  lineItems            InvoiceLineItem[]
  payments             Payment[]
  activities           Activity[]
  company              Company?         @relation(fields: [companyId], references: [id])
  contact              Contact?         @relation(fields: [contactId], references: [id])
  deal                 Deal?            @relation(fields: [dealId], references: [id])
  quote                Quote?           @relation(fields: [quoteId], references: [id])
  booking              Booking?         @relation(fields: [bookingId], references: [id])
  template             QuoteTemplate?   @relation(fields: [templateId], references: [id])
  tenant               Tenant           @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  @@unique([tenantId, invoiceNumber])
  @@index([tenantId])
  @@index([tenantId, status])
  @@index([tenantId, dueDate])
  @@index([tenantId, companyId])
  @@index([tenantId, contactId])
  @@map("invoices")
}

enum InvoiceStatus {
  draft      // Not yet sent
  sent       // Sent to customer
  viewed     // Customer viewed
  partial    // Partially paid
  paid       // Fully paid
  overdue    // Past due date, not fully paid
  cancelled  // Cancelled/voided
  refunded   // Fully refunded
}

model InvoiceLineItem {
  id              String       @id @default(uuid())
  invoiceId       String       @map("invoice_id")
  productId       String?      @map("product_id")
  description     String
  quantity        Decimal      @default(1) @db.Decimal(15, 2)
  unitPrice       Decimal      @map("unit_price") @db.Decimal(15, 2)
  discount        Decimal      @default(0) @db.Decimal(15, 2)
  taxRate         Decimal      @default(15) @map("tax_rate") @db.Decimal(5, 2)
  total           Decimal      @db.Decimal(15, 2)
  sortOrder       Int          @default(0) @map("sort_order")

  // Dynamic pricing (copied from quote if applicable)
  originalQuantity  Decimal?   @map("original_quantity") @db.Decimal(15, 2)
  primaryUnit       String?    @map("primary_unit")
  variableValues    Json?      @map("variable_values")
  calculationBreakdown Json?   @map("calculation_breakdown")

  product         Product?     @relation(fields: [productId], references: [id], onDelete: SetNull)
  invoice         Invoice      @relation(fields: [invoiceId], references: [id], onDelete: Cascade)

  @@index([invoiceId])
  @@map("invoice_line_items")
}

// Payment - Records of payments against invoices
model Payment {
  id              String        @id @default(uuid())
  tenantId        String        @map("tenant_id")
  invoiceId       String        @map("invoice_id")

  // Payment details
  amount          Decimal       @db.Decimal(15, 2)
  currency        String        @default("ZAR")
  method          PaymentMethod
  reference       String?       // Transaction ID, cheque number, etc.

  // Dates
  paymentDate     DateTime      @map("payment_date")
  receivedAt      DateTime      @default(now()) @map("received_at")

  // Notes
  notes           String?

  // External payment provider (future)
  externalId      String?       @map("external_id") // Stripe/PayFast ID
  externalStatus  String?       @map("external_status")

  // Audit
  recordedBy      String        @map("recorded_by")
  createdAt       DateTime      @default(now()) @map("created_at")

  // Relations
  invoice         Invoice       @relation(fields: [invoiceId], references: [id], onDelete: Cascade)
  tenant          Tenant        @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  @@index([invoiceId])
  @@index([tenantId])
  @@index([tenantId, paymentDate])
  @@map("payments")
}

enum PaymentMethod {
  cash
  bank_transfer  // EFT
  credit_card
  debit_card
  cheque
  paypal
  stripe
  payfast        // South Africa specific
  other
}
```

### Updates to Existing Models

```prisma
// Add to Activity model
model Activity {
  // ... existing fields ...
  invoiceId        String?        @map("invoice_id")
  invoiceEventType InvoiceEventType? @map("invoice_event_type")
  invoice          Invoice?       @relation(fields: [invoiceId], references: [id], onDelete: SetNull)
  @@index([tenantId, invoiceId])
}

enum InvoiceEventType {
  created
  sent
  viewed
  payment_received
  paid_in_full
  overdue
  cancelled
  refunded
}

// Add to Booking model
model Booking {
  // ... existing fields ...
  invoiceId          String?       @unique @map("invoice_id")
  invoice            Invoice?      @relation(fields: [invoiceId], references: [id], onDelete: SetNull)
}

// Add to Quote model
model Quote {
  // ... existing fields ...
  invoiceId          String?       @unique @map("invoice_id")
  invoice            Invoice?      // Reverse relation
}

// Add to Tenant model
model Tenant {
  // ... existing fields ...
  invoices           Invoice[]
  payments           Payment[]
}
```

---

## Invoice Number Format

Similar to quotes, but distinct:

```
INV-YYYYMM-XXXX

Examples:
- INV-202601-0001
- INV-202601-0002
```

Configurable via tenant settings (future enhancement).

---

## Invoice Status Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                    INVOICE STATUS FLOW                               │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  DRAFT ──[send]──> SENT ──[view]──> VIEWED                          │
│    │                 │                 │                             │
│    │                 │                 │                             │
│    └─────────────────┴────────┬────────┘                            │
│                               │                                      │
│                        [payment received]                            │
│                               │                                      │
│                     ┌─────────┴─────────┐                           │
│                     │                   │                            │
│              [partial payment]    [full payment]                     │
│                     │                   │                            │
│                     ▼                   ▼                            │
│                 PARTIAL ──────────> PAID                             │
│                     │                                                │
│              [due date passes]                                       │
│                     │                                                │
│                     ▼                                                │
│                 OVERDUE ──[payment]──> PAID                          │
│                                                                      │
│                                                                      │
│  Any status ──[cancel]──> CANCELLED                                  │
│                                                                      │
│  PAID ──[full refund]──> REFUNDED                                   │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

---

## API Endpoints

### Authenticated Routes

```
# Invoice CRUD
GET    /invoices                    # List invoices
GET    /invoices/:id                # Get invoice details
POST   /invoices                    # Create invoice
PATCH  /invoices/:id                # Update invoice
DELETE /invoices/:id                # Soft delete invoice

# Invoice Actions
POST   /invoices/:id/send           # Send invoice to customer
POST   /invoices/:id/duplicate      # Duplicate invoice
POST   /invoices/:id/cancel         # Cancel invoice

# PDF
GET    /invoices/:id/pdf            # Download PDF
POST   /invoices/:id/generate-pdf   # Force regenerate PDF

# Sharing
POST   /invoices/:id/share          # Generate public link
DELETE /invoices/:id/share          # Revoke public link

# Payments
GET    /invoices/:id/payments       # List payments
POST   /invoices/:id/payments       # Record payment
DELETE /invoices/:id/payments/:pid  # Remove payment (if allowed)

# Quote Conversion
POST   /quotes/:id/convert-to-invoice   # Convert quote to invoice

# Booking Invoice Generation
POST   /bookings/:id/generate-invoice   # Generate invoice for paid booking
```

### Public Routes (No Auth)

```
GET    /i/:token              # View invoice details
GET    /i/:token/pdf          # Download invoice PDF
POST   /i/:token/pay          # (Future) Initiate payment
```

---

## Quote-to-Invoice Conversion

When converting an accepted quote to an invoice:

1. **Validate** quote is in `accepted` status
2. **Create** new invoice with:
   - All quote line items copied
   - Same company, contact, deal references
   - `quoteId` set for traceability
   - Quote's price lock is preserved
3. **Copy** template branding from quote
4. **Generate** new invoice number
5. **Set** status to `draft`
6. **Create** activity event

```typescript
async convertQuoteToInvoice(
  request: FastifyRequest,
  quoteId: string,
  options: {
    dueDate?: Date;
    terms?: string;
    notes?: string;
  }
): Promise<Invoice> {
  const quote = await this.getById(request, quoteId);

  if (quote.status !== 'accepted') {
    throw new BadRequestError('Only accepted quotes can be converted to invoices');
  }

  if (quote.invoiceId) {
    throw new BadRequestError('Quote already has an invoice');
  }

  // ... conversion logic
}
```

---

## Payment Recording

```typescript
interface RecordPaymentInput {
  amount: number;
  method: PaymentMethod;
  paymentDate: Date;
  reference?: string;
  notes?: string;
}

async recordPayment(
  request: FastifyRequest,
  invoiceId: string,
  input: RecordPaymentInput
): Promise<Payment> {
  const invoice = await this.getById(request, invoiceId);

  // Validate payment doesn't exceed amount due
  const newAmountPaid = Number(invoice.amountPaid) + input.amount;
  if (newAmountPaid > Number(invoice.total)) {
    throw new BadRequestError('Payment exceeds amount due');
  }

  // Create payment record
  const payment = await prisma.payment.create({
    data: {
      tenantId: request.tenantId,
      invoiceId,
      amount: input.amount,
      method: input.method,
      paymentDate: input.paymentDate,
      reference: input.reference,
      notes: input.notes,
      recordedBy: request.userId,
    },
  });

  // Update invoice amounts
  const amountDue = Number(invoice.total) - newAmountPaid;
  const isPaidInFull = amountDue <= 0;

  await prisma.invoice.update({
    where: { id: invoiceId },
    data: {
      amountPaid: newAmountPaid,
      amountDue: Math.max(0, amountDue),
      status: isPaidInFull ? 'paid' : 'partial',
      paidAt: isPaidInFull ? new Date() : null,
    },
  });

  // Create activity
  await this.createInvoiceEvent({
    eventType: isPaidInFull ? 'paid_in_full' : 'payment_received',
    // ...
  });

  // Notify owner
  if (isPaidInFull) {
    await notificationsService.notifyInvoicePaid(/* ... */);
  }

  return payment;
}
```

---

## Overdue Processing

Scheduled job (daily):

```typescript
async processOverdueInvoices(): Promise<void> {
  const now = new Date();

  // Find invoices past due date that aren't paid
  const overdueInvoices = await prisma.invoice.findMany({
    where: {
      status: { in: ['sent', 'viewed', 'partial'] },
      dueDate: { lt: now },
      deletedAt: null,
    },
  });

  for (const invoice of overdueInvoices) {
    await prisma.invoice.update({
      where: { id: invoice.id },
      data: { status: 'overdue' },
    });

    // Create activity
    await this.createInvoiceEvent({
      eventType: 'overdue',
      // ...
    });

    // Notify owner
    await notificationsService.notifyInvoiceOverdue(/* ... */);
  }
}
```

---

## Frontend Components

### Pages

```
frontend/src/pages/
├── Invoices.tsx              # Invoice list page
├── InvoiceDetail.tsx         # Invoice detail view
├── InvoiceBuilder.tsx        # Create/edit invoice
└── PublicInvoice.tsx         # Public invoice view (no auth)
```

### Components

```
frontend/src/components/invoices/
├── InvoiceList/
│   ├── InvoiceList.tsx
│   ├── InvoiceListItem.tsx
│   └── InvoiceFilters.tsx
├── InvoiceDetail/
│   ├── InvoiceHeader.tsx
│   ├── InvoicePreview.tsx
│   ├── PaymentHistory.tsx
│   └── RecordPaymentDialog.tsx
├── InvoiceBuilder/
│   ├── InvoiceLineItems.tsx  # Reuse QuoteLineItemsTable
│   ├── InvoiceClientSection.tsx
│   └── InvoiceSettings.tsx
└── shared/
    └── InvoiceStatusBadge.tsx
```

### Hooks

```
frontend/src/hooks/api/
├── useInvoices.ts
│   ├── useInvoices()         # List
│   ├── useInvoice(id)        # Detail
│   ├── useCreateInvoice()    # Mutation
│   ├── useUpdateInvoice()    # Mutation
│   ├── useDeleteInvoice()    # Mutation
│   ├── useSendInvoice()      # Mutation
│   ├── useRecordPayment()    # Mutation
│   ├── useConvertQuoteToInvoice()  # Mutation
│   └── useDownloadInvoicePDF()     # Mutation
```

---

## Reuse from Quotes System

| Component | Reuse Level | Notes |
|-----------|-------------|-------|
| Line items table | High | Same component, different data |
| Client section | High | Same company/contact/deal selectors |
| PDF generation | High | Same service, different template |
| Template system | Full | `QuoteTemplate` serves both |
| Public token system | Full | Same pattern |
| Email sending | High | Same email bridge |
| Activity events | High | New event types |
| Notifications | High | New notification types |

---

## Integration Points

### Quote Module

```typescript
// quote.service.ts
async convertToInvoice(quoteId: string): Promise<Invoice> {
  return invoiceService.createFromQuote(quoteId);
}
```

### Scheduler Module

```typescript
// scheduler.service.ts
async generateInvoiceForBooking(bookingId: string): Promise<Invoice> {
  return invoiceService.createFromBooking(bookingId);
}
```

### Dashboard Module

```typescript
// dashboard.service.ts
async getInvoiceStats(tenantId: string): Promise<InvoiceStats> {
  return {
    totalOutstanding: // sum of amountDue where status in [sent, viewed, partial, overdue]
    overdueCount: // count where status = overdue
    paidThisMonth: // sum of payments this month
    // ...
  };
}
```

---

## PDF Template

Reuse quote PDF structure with invoice-specific modifications:

1. **Header:** "INVOICE" instead of "QUOTE"
2. **Invoice Number:** Instead of quote number
3. **Issue Date:** When invoice was created/sent
4. **Due Date:** Payment due date
5. **Payment Status:** Badge showing paid/partial/overdue
6. **Payment History:** Table of recorded payments
7. **Amount Due:** Prominent display of balance
8. **Payment Instructions:** Bank details, reference, etc.

---

## Security Considerations

1. **Multi-tenancy:** `tenantId` in all queries
2. **Permission:** `invoices` permission set (read, create, update, delete)
3. **Payment validation:** Cannot exceed invoice total
4. **Public tokens:** Same security as quotes (UUID, expiration)
5. **Audit trail:** All payments tracked with `recordedBy`
6. **Price immutability:** Once sent, line items shouldn't change

---

## Future Enhancements (Not in Initial Scope)

1. **Payment Gateway Integration** - Stripe, PayFast
2. **Recurring Invoices** - Auto-generate on schedule
3. **Credit Notes** - For partial refunds
4. **Multi-currency** - Exchange rate handling
5. **Invoice Reminders** - Automatic email reminders
6. **Late Fees** - Automatic late fee calculation
7. **Tax Compliance** - VAT returns, tax reports
8. **Batch Operations** - Send/export multiple invoices

---

## Implementation Phases

### Phase 1: Core Invoice System
- Database schema migration
- Invoice service with CRUD
- Quote-to-invoice conversion
- PDF generation (reuse quote PDF)
- Basic frontend pages

### Phase 2: Payment Recording
- Payment model and service
- Payment recording UI
- Payment history display
- Status updates on payment

### Phase 3: Public Portal & Notifications
- Public invoice viewing
- Email notifications (sent, viewed, paid, overdue)
- Activity timeline events
- Dashboard integration

### Phase 4: Polish
- Scheduler/booking integration
- Invoice templates customization
- Report generation
- Export functionality

---

## Estimated Effort

| Phase | Backend | Frontend | Total |
|-------|---------|----------|-------|
| Phase 1 | 2-3 days | 2-3 days | 4-6 days |
| Phase 2 | 1-2 days | 1-2 days | 2-4 days |
| Phase 3 | 1-2 days | 1-2 days | 2-4 days |
| Phase 4 | 1 day | 1 day | 2 days |
| **Total** | **5-8 days** | **5-8 days** | **10-16 days** |

---

## Success Criteria

- [ ] Invoices can be created from accepted quotes
- [ ] Invoices can be created standalone
- [ ] Invoices can be sent via email
- [ ] Customers can view invoices via public link
- [ ] Payments can be recorded against invoices
- [ ] Invoice status updates correctly on payment
- [ ] Overdue invoices are flagged automatically
- [ ] PDF generation works correctly
- [ ] Activities appear in contact/deal timelines
- [ ] Dashboard shows invoice statistics
- [ ] All existing quote features continue to work
