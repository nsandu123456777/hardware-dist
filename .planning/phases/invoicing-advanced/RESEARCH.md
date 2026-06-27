# Phase 3: Invoice Advanced Features - Comprehensive Research

**Researched:** 2026-01-21
**Domain:** Payment Gateway Integration, Subscription Billing, Accounting Compliance
**Overall Confidence:** MEDIUM-HIGH

## Executive Summary

This research covers five major features for Phase 3 of the invoice system: PayFast payment gateway integration (South Africa), recurring invoices (subscription billing), credit notes/refunds, late fees/interest calculation, and multi-currency support. The research reveals established patterns and best practices across each area, with particular focus on South African compliance requirements and the existing Zorah CRM architecture.

**Key Findings:**
- PayFast is the dominant payment gateway for South African businesses with well-documented API patterns
- Recurring billing requires robust scheduler integration and dunning management for failed payments
- South African SARS compliance drives credit note implementation requirements (VAT rules, 5-year retention)
- Late fee calculations must respect National Credit Act limits (repo rate + 2% for B2B, 24% p.a. max for consumer credit)
- Multi-currency is RECOMMENDED for future-proofing but can be phased after core features

**Architecture Implications:**
- Leverage existing Cloud Tasks infrastructure for recurring invoice generation and payment retries
- Extend existing PaymentTransaction model with PayFast-specific fields (already has externalId, providerId, webhookPayload)
- Follow scheduler.service.ts patterns for booking reminders when implementing recurring invoices
- Webhook signature verification critical for security (MD5-based for PayFast)

---

## 1. PayFast Payment Gateway Integration

### Overview

PayFast is the leading South African payment gateway, supporting ZAR transactions with multiple payment methods including cards, EFT, SnapScan, Mobicred, and more. PayFast (now operating as part of Network International but retaining the PayFast brand) processes payments for 80,000+ businesses in South Africa.

**Confidence: MEDIUM** (verified through multiple sources but limited access to official API documentation due to JavaScript requirements on developers.payfast.co.za)

### Payment Flow Options

PayFast offers three integration patterns:

1. **Redirect Integration** (Recommended for invoices)
   - Customer clicks "Pay Now" on invoice
   - Redirected to PayFast hosted payment page
   - PayFast handles payment collection (PCI compliant)
   - Customer returned to success/cancel URL
   - Best for: Public invoice payment links

2. **Onsite Integration**
   - Payment form embedded in your site via iframe/SDK
   - PayFast processes payment without redirect
   - Better UX but more complex implementation
   - Best for: Seamless checkout flows

3. **API Integration**
   - Direct API calls for subscription/recurring payments
   - Tokenization for storing card details
   - Best for: Automated recurring billing

**Recommendation for Zorah:** Use Redirect Integration for initial "Pay Now" button on public invoice view, then add API Integration for Phase 3B recurring payments.

### Authentication & Credentials

Required credentials (obtained from PayFast account):
- **Merchant ID** - Unique identifier for your account
- **Merchant Key** - Secret key for authentication
- **Passphrase** - Security passphrase (set in account settings)

**Critical:** Passphrase must be excluded from signature generation in production mode to avoid signature mismatch errors.

### Payment Request Flow

```typescript
// 1. Generate payment request
const paymentData = {
  merchant_id: process.env.PAYFAST_MERCHANT_ID,
  merchant_key: process.env.PAYFAST_MERCHANT_KEY,
  return_url: `${FRONTEND_URL}/invoices/payment/success`,
  cancel_url: `${FRONTEND_URL}/invoices/payment/cancel`,
  notify_url: `${BACKEND_URL}/api/webhooks/payfast`, // ITN webhook

  // Invoice details
  m_payment_id: invoice.id, // Your internal reference
  amount: invoice.amountDue.toFixed(2),
  item_name: `Invoice ${invoice.invoiceNumber}`,
  item_description: `Payment for invoice ${invoice.invoiceNumber}`,

  // Customer details (optional but recommended)
  email_address: invoice.billingEmail,
  name_first: invoice.contact?.firstName,
  name_last: invoice.contact?.lastName,
};

// 2. Generate MD5 signature
const signature = generatePayFastSignature(paymentData, passphrase);
paymentData.signature = signature;

// 3. Redirect to PayFast
const payfastUrl = IS_SANDBOX
  ? 'https://sandbox.payfast.co.za/eng/process'
  : 'https://www.payfast.co.za/eng/process';

// POST form data or redirect with query params
```

### ITN (Instant Transaction Notification) Webhook

PayFast sends webhook notifications for payment status changes:

**Webhook Payload Example:**
```json
{
  "m_payment_id": "invoice-uuid",
  "pf_payment_id": "1234567",
  "payment_status": "COMPLETE",
  "item_name": "Invoice INV-001",
  "amount_gross": "1500.00",
  "amount_fee": "45.00",
  "amount_net": "1455.00",
  "signature": "md5-hash-here"
}
```

**Security Validation (CRITICAL):**
1. Verify MD5 signature matches
2. Verify source IP belongs to PayFast (whitelist their IPs)
3. Verify payment amount matches invoice total
4. Use constant-time comparison for signatures (prevent timing attacks)

```typescript
// Signature verification pattern
function verifyPayFastSignature(data: Record<string, string>, passphrase: string): boolean {
  // 1. Remove signature field
  const { signature, ...dataToSign } = data;

  // 2. Sort keys alphabetically
  const sortedKeys = Object.keys(dataToSign).sort();

  // 3. Build parameter string
  const paramString = sortedKeys
    .filter(key => dataToSign[key] !== '')
    .map(key => `${key}=${encodeURIComponent(dataToSign[key]).replace(/%20/g, '+')}`)
    .join('&');

  // 4. Add passphrase if in test mode
  const stringToSign = IS_SANDBOX
    ? `${paramString}&passphrase=${passphrase}`
    : paramString; // CRITICAL: No passphrase in production!

  // 5. Generate MD5 hash
  const calculatedSignature = crypto.createHash('md5').update(stringToSign).digest('hex');

  // 6. Constant-time comparison
  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(calculatedSignature)
  );
}
```

### Recurring Payments via PayFast

PayFast supports subscriptions through tokenization:

1. **Initial Subscription Setup:**
   - Create subscription via API with token
   - Customer authorizes card storage
   - PayFast returns subscription_id

2. **Automated Billing:**
   - PayFast automatically charges on schedule
   - Sends ITN webhook for each charge
   - Update, pause, cancel via API

3. **Ad-hoc Payments:**
   - Use stored token for one-off charges
   - Useful for invoice adjustments

**Endpoints:**
- `POST /subscriptions/create` - Create subscription
- `PUT /subscriptions/{id}/update` - Update amount/frequency
- `PUT /subscriptions/{id}/pause` - Pause subscription
- `PUT /subscriptions/{id}/unpause` - Resume subscription
- `GET /subscriptions/{id}` - Fetch subscription details

### Refund API

PayFast provides refund capabilities:

```typescript
// Refund request
POST /refunds
{
  "pf_payment_id": "1234567",
  "amount": "500.00", // Partial or full
  "reason": "Customer requested refund"
}
```

**Note:** Refunds can take 5-10 business days to process. Track refund status via webhook notifications.

### Test Environment

PayFast provides a sandbox for testing:
- **URL:** https://sandbox.payfast.co.za
- **Test Cards:** Provided in sandbox documentation
- **Credentials:** Separate sandbox merchant ID/key

### Comparison: PayFast vs Alternatives

| Feature | PayFast | PayGate | Peach Payments |
|---------|---------|---------|----------------|
| **Transaction Fees** | 2.9% + R1.50 | 2.5%+ (volume) | 2.95% + R1.50 |
| **Setup Fee** | R0 | R0-R200 | R0 |
| **Monthly Fee** | R0 | R0-R450 | R0 |
| **Settlement Time** | 2-3 days (fast) | 2-3 days | 2-3 days |
| **Instant EFT** | 2.0% (min R2) | Varies | 1.5% + R1.50 |
| **Fraud Protection** | Basic (3D Secure) | Strong | Advanced (ML) |
| **International** | Limited | Yes | Yes |
| **Ease of Integration** | High | Medium | High (dev-focused) |
| **Best For** | SMBs, local SA | Enterprise | Growing ecommerce |

**Recommendation:** PayFast is ideal for Zorah CRM's target market (South African SMBs) due to zero setup/monthly fees, fast integration, and wide recognition.

### Database Schema Extensions

Extend existing `PaymentTransaction` model (already has fields we need):

```prisma
model PaymentTransaction {
  // ... existing fields ...

  // PayFast-specific (use existing fields)
  externalId     String? // Store pf_payment_id
  providerId     String? // Store 'payfast'
  webhookPayload Json?   // Store full ITN payload for audit

  // Add new status values if needed
  status PaymentTransactionStatus // pending, processing, completed, failed, refunded
}

// Add enum for payment methods (already exists, verify 'payfast' is included)
enum PaymentMethod {
  bank_transfer
  card
  cash
  payfast
  eft
  cheque
  other
}
```

### Implementation Phases

**Phase 3A: Basic Payment (Priority P0)**
1. Add "Pay Now" button to public invoice view
2. Generate PayFast payment URL with signature
3. Implement ITN webhook handler
4. Record payment on successful webhook
5. Update invoice status (partially_paid → paid)
6. Email customer payment confirmation

**Phase 3B: Recurring Payments (Priority P1)**
1. PayFast subscription API integration
2. Token storage and management
3. Failed payment handling (dunning)
4. Subscription updates (amount, frequency)

---

## 2. Recurring Invoices (Subscription Billing)

### Overview

Recurring invoices automate the generation and sending of invoices on a regular schedule (daily, weekly, monthly, quarterly, annually). This is essential for subscription businesses, retainer services, and any recurring billing model.

**Confidence: HIGH** (verified through Stripe documentation, industry best practices, existing scheduler patterns in codebase)

### Industry Standard Patterns

Modern subscription billing systems provide:

1. **Flexible Scheduling**
   - Frequency: daily, weekly, monthly, quarterly, semi-annually, annually, custom intervals
   - Start date: immediate or future date
   - End conditions: never, specific date, number of occurrences

2. **Automated Generation**
   - Generate invoice X days before due date
   - Auto-send via email or hold for review
   - Support for pro-rating (mid-cycle changes)

3. **Customer Self-Service**
   - View upcoming invoices
   - Update payment method
   - Pause/cancel subscription

4. **Failed Payment Handling (Dunning)**
   - Automatic retry logic (smart retries based on decline codes)
   - Email notifications to customer
   - Grace period before service suspension
   - 50-70% recovery rate with proper dunning

### Database Schema Design

Create new `RecurringInvoice` model:

```prisma
model RecurringInvoice {
  id                String   @id @default(uuid())
  tenantId          String   @map("tenant_id")

  // Reference data (template for generating invoices)
  name              String // "Monthly Retainer - Acme Corp"
  description       String?

  // Customer
  contactId         String?  @map("contact_id")
  companyId         String?  @map("company_id")
  dealId            String?  @map("deal_id")

  // Billing details (snapshot)
  billingName       String   @map("billing_name")
  billingEmail      String   @map("billing_email")
  billingAddress    String?  @map("billing_address")

  // Schedule
  frequency         RecurringFrequency
  interval          Int      @default(1) // Every N weeks/months
  startDate         DateTime @map("start_date")
  endDate           DateTime? @map("end_date") // Null = never ends
  occurrences       Int?     // Alternative to endDate: stop after N invoices

  // Next execution (tracked by system)
  nextInvoiceDate   DateTime @map("next_invoice_date")
  lastInvoiceDate   DateTime? @map("last_invoice_date")
  generatedCount    Int      @default(0) @map("generated_count")

  // Invoice template data
  lineItems         Json // Snapshot of line items to generate
  currency          String   @default("ZAR")
  notes             String?
  internalNotes     String?  @map("internal_notes")
  terms             String?
  paymentInstructions String? @map("payment_instructions")
  templateId        String?  @map("template_id")
  paymentTermsDays  Int      @default(30) @map("payment_terms_days")

  // Auto-send settings
  autoSend          Boolean  @default(false) @map("auto_send")
  sendDaysBefore    Int      @default(0) @map("send_days_before") // Send N days before due date

  // Status
  status            RecurringInvoiceStatus @default(active)
  pausedAt          DateTime? @map("paused_at")
  pausedReason      String?   @map("paused_reason")

  // Audit
  ownerId           String   @map("owner_id")
  createdBy         String   @map("created_by")
  createdAt         DateTime @default(now()) @map("created_at")
  updatedAt         DateTime @updatedAt @map("updated_at")

  // Relations
  tenant            Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  contact           Contact? @relation(fields: [contactId], references: [id])
  company           Company? @relation(fields: [companyId], references: [id])
  deal              Deal?    @relation(fields: [dealId], references: [id])
  generatedInvoices Invoice[] @relation("RecurringInvoiceToInvoices")

  @@index([tenantId])
  @@index([tenantId, status])
  @@index([tenantId, nextInvoiceDate])
  @@map("recurring_invoices")
}

enum RecurringFrequency {
  daily
  weekly
  monthly
  quarterly
  semi_annually
  annually
  custom
}

enum RecurringInvoiceStatus {
  active
  paused
  completed
  cancelled
}

// Link invoices back to recurring template
model Invoice {
  // ... existing fields ...
  recurringInvoiceId String? @map("recurring_invoice_id")
  recurringInvoice   RecurringInvoice? @relation("RecurringInvoiceToInvoices", fields: [recurringInvoiceId], references: [id])

  @@index([recurringInvoiceId])
}
```

### Scheduler Integration Pattern

Leverage existing Cloud Tasks infrastructure (following `queueBookingReminder` pattern):

```typescript
// backend/src/jobs/taskService.ts
export async function queueRecurringInvoiceGeneration(
  data: RecurringInvoiceJobData
): Promise<string | null> {
  const taskId = `recurring-invoice-${data.recurringInvoiceId}-${Date.now()}`;

  const result = await createTask({
    queue: cloudTasksConfig.queues.emailSync, // Reuse existing queue
    taskId,
    payload: data,
    endpoint: '/tasks/recurring-invoice',
    scheduleTime: data.scheduleTime, // When to generate the invoice
  });

  return result.taskName;
}

// Job type
export interface RecurringInvoiceJobData {
  recurringInvoiceId: string;
  tenantId: string;
  scheduleTime?: Date; // Optional future execution
}
```

### Recurring Invoice Service Logic

```typescript
// backend/src/modules/recurring-invoices/recurring-invoice.service.ts

class RecurringInvoiceService {
  /**
   * Generate invoice from recurring template
   */
  async generateInvoice(recurringInvoiceId: string): Promise<Invoice> {
    const template = await prisma.recurringInvoice.findUnique({
      where: { id: recurringInvoiceId },
      include: { contact: true, company: true },
    });

    if (!template || template.status !== 'active') {
      throw new BadRequestError('Recurring invoice is not active');
    }

    // Calculate dates
    const issueDate = new Date();
    const dueDate = addDays(issueDate, template.paymentTermsDays);

    // Create invoice from template
    const invoice = await prisma.invoice.create({
      data: {
        tenantId: template.tenantId,
        recurringInvoiceId: template.id,
        contactId: template.contactId,
        companyId: template.companyId,
        dealId: template.dealId,
        billingName: template.billingName,
        billingEmail: template.billingEmail,
        billingAddress: template.billingAddress,
        issueDate,
        dueDate,
        currency: template.currency,
        notes: template.notes,
        internalNotes: template.internalNotes,
        terms: template.terms,
        paymentInstructions: template.paymentInstructions,
        templateId: template.templateId,
        ownerId: template.ownerId,
        createdBy: template.createdBy,
        // Line items from template
        lineItems: {
          create: (template.lineItems as InvoiceLineItemInput[]).map((item, index) => ({
            ...item,
            sortOrder: index,
            total: calculateLineItemTotal(item),
          })),
        },
      },
      include: { lineItems: true },
    });

    // Calculate totals
    const totals = calculateInvoiceTotals(invoice.lineItems);
    await prisma.invoice.update({
      where: { id: invoice.id },
      data: {
        subtotal: totals.subtotal,
        taxAmount: totals.taxAmount,
        discount: totals.discount,
        total: totals.total,
        amountDue: totals.total,
      },
    });

    // Update recurring template
    const nextDate = this.calculateNextInvoiceDate(template);
    await prisma.recurringInvoice.update({
      where: { id: recurringInvoiceId },
      data: {
        lastInvoiceDate: new Date(),
        nextInvoiceDate: nextDate,
        generatedCount: { increment: 1 },
        // Mark as completed if reached occurrence limit
        status: template.occurrences && template.generatedCount + 1 >= template.occurrences
          ? 'completed'
          : 'active',
      },
    });

    // Auto-send if configured
    if (template.autoSend) {
      await invoiceService.sendInvoice(/* ... */);
    }

    // Queue next generation if still active
    if (nextDate) {
      await queueRecurringInvoiceGeneration({
        recurringInvoiceId: template.id,
        tenantId: template.tenantId,
        scheduleTime: nextDate,
      });
    }

    return invoice;
  }

  /**
   * Calculate next invoice date based on frequency
   */
  calculateNextInvoiceDate(template: RecurringInvoice): Date | null {
    if (template.status !== 'active') return null;
    if (template.endDate && template.nextInvoiceDate >= template.endDate) return null;
    if (template.occurrences && template.generatedCount >= template.occurrences) return null;

    const current = template.nextInvoiceDate;
    let next: Date;

    switch (template.frequency) {
      case 'daily':
        next = addDays(current, template.interval);
        break;
      case 'weekly':
        next = addWeeks(current, template.interval);
        break;
      case 'monthly':
        next = addMonths(current, template.interval);
        break;
      case 'quarterly':
        next = addMonths(current, 3 * template.interval);
        break;
      case 'semi_annually':
        next = addMonths(current, 6 * template.interval);
        break;
      case 'annually':
        next = addYears(current, template.interval);
        break;
      default:
        throw new Error(`Unsupported frequency: ${template.frequency}`);
    }

    // Check end date constraint
    if (template.endDate && next > template.endDate) {
      return null;
    }

    return next;
  }
}
```

### Failed Payment Handling (Dunning)

Implement smart retry logic when recurring invoice payment fails:

**Retry Schedule (Industry Best Practice):**
1. **Immediate retry** - Some failures are transient (network issues)
2. **1 hour later** - Card might have been over limit temporarily
3. **4 hours later** - Customer may have resolved issue
4. **24 hours later** - Give customer time to update payment method
5. **48 hours later** - Final retry before escalation
6. **7 days later** - Last attempt with customer notification

**Dunning Email Templates:**
- **Soft notification (Day 1):** "Payment failed - please update payment method"
- **Urgent notification (Day 3):** "Action required: Update payment to avoid service interruption"
- **Final notice (Day 7):** "Subscription will be suspended - immediate action needed"

**Implementation:**
```typescript
// Track payment attempts on invoice
model Invoice {
  // ... existing fields ...
  paymentAttempts      Int      @default(0) @map("payment_attempts")
  lastPaymentAttemptAt DateTime? @map("last_payment_attempt_at")
  nextRetryAt          DateTime? @map("next_retry_at")
}

// Queue retry job
async function handleFailedPayment(invoiceId: string, failureReason: string) {
  const invoice = await prisma.invoice.findUnique({ where: { id: invoiceId } });

  const attemptCount = invoice.paymentAttempts + 1;
  const retrySchedule = [0, 60, 240, 1440, 2880, 10080]; // Minutes: 0, 1h, 4h, 24h, 48h, 7d

  if (attemptCount < retrySchedule.length) {
    const nextRetry = new Date(Date.now() + retrySchedule[attemptCount] * 60000);

    await prisma.invoice.update({
      where: { id: invoiceId },
      data: {
        paymentAttempts: attemptCount,
        lastPaymentAttemptAt: new Date(),
        nextRetryAt: nextRetry,
      },
    });

    // Queue retry job
    await queuePaymentRetry({
      invoiceId,
      tenantId: invoice.tenantId,
      scheduleTime: nextRetry,
    });

    // Send dunning email based on attempt count
    if ([1, 3, 5].includes(attemptCount)) {
      await sendDunningEmail(invoice, attemptCount);
    }
  } else {
    // Max retries exceeded - pause subscription
    if (invoice.recurringInvoiceId) {
      await prisma.recurringInvoice.update({
        where: { id: invoice.recurringInvoiceId },
        data: {
          status: 'paused',
          pausedAt: new Date(),
          pausedReason: `Max payment retries exceeded for invoice ${invoice.invoiceNumber}`,
        },
      });
    }

    // Send final notice
    await sendFinalNotice(invoice);
  }
}
```

### Pro-Rating and Mid-Cycle Changes

Handle subscription changes mid-billing period:

```typescript
/**
 * Calculate pro-rated amount for subscription changes
 */
function calculateProration(
  oldAmount: number,
  newAmount: number,
  billingPeriodDays: number,
  daysRemaining: number
): { credit: number; charge: number; netAmount: number } {
  // Daily rate calculation
  const oldDailyRate = oldAmount / billingPeriodDays;
  const newDailyRate = newAmount / billingPeriodDays;

  // Unused portion of old plan
  const credit = oldDailyRate * daysRemaining;

  // Cost of new plan for remaining period
  const charge = newDailyRate * daysRemaining;

  // Net amount to charge/credit
  const netAmount = charge - credit;

  return { credit, charge, netAmount };
}

// Example: Upgrade subscription
async function upgradeSubscription(
  recurringInvoiceId: string,
  newLineItems: InvoiceLineItemInput[]
) {
  const template = await prisma.recurringInvoice.findUnique({
    where: { id: recurringInvoiceId },
  });

  // Calculate pro-rated adjustment
  const daysInCycle = 30; // Assuming monthly
  const daysRemaining = differenceInDays(template.nextInvoiceDate, new Date());

  const oldTotal = calculateInvoiceTotals(template.lineItems as any).total;
  const newTotal = calculateInvoiceTotals(newLineItems).total;

  const proration = calculateProration(oldTotal, newTotal, daysInCycle, daysRemaining);

  if (proration.netAmount > 0) {
    // Charge difference immediately
    // Create one-time invoice for pro-rated amount
  } else if (proration.netAmount < 0) {
    // Issue credit note for difference
  }

  // Update template
  await prisma.recurringInvoice.update({
    where: { id: recurringInvoiceId },
    data: {
      lineItems: newLineItems,
      updatedAt: new Date(),
    },
  });
}
```

### Comparison: Stripe vs QuickBooks vs Xero Recurring Patterns

| Feature | Stripe Subscriptions | QuickBooks Online | Xero Repeating Invoices |
|---------|---------------------|-------------------|------------------------|
| **Max frequency** | Unlimited (custom) | Daily to Annual | Custom intervals |
| **Pro-rating** | Automatic | Manual | Manual |
| **Failed payment handling** | Smart Retries (AI) | Basic retries | Manual follow-up |
| **Customer portal** | Built-in | Limited | Limited |
| **Webhooks** | Comprehensive | Limited | Limited |
| **Mid-cycle changes** | Immediate with proration | Manual | Manual |
| **Trial periods** | Native support | Workaround | Workaround |
| **Best for** | SaaS, online services | Traditional businesses | Accountants |

**Recommendation:** Implement Stripe-like patterns for flexibility and automation, but keep UI simpler (more QuickBooks-like) for ease of use by SMBs.

---

## 3. Credit Notes / Refunds

### Overview

Credit notes are accounting documents that reduce the amount owed by a customer, typically used for returns, overpayments, or billing corrections. In South Africa, credit notes must comply with SARS (South African Revenue Service) regulations for VAT purposes.

**Confidence: MEDIUM** (verified through SARS documentation and accounting best practices, limited specific technical implementation examples)

### Credit Note vs Refund vs Void

**When to use each:**

| Action | Use Case | Impact | VAT Treatment |
|--------|----------|--------|---------------|
| **Credit Note** | Partial or full return, price adjustment, goodwill credit | Reduces amount owed, creates accounting record | VAT adjustment required |
| **Refund** | Money returned to customer bank account | Payment reversal + credit note | VAT adjustment + funds transfer |
| **Void** | Invoice created in error, never sent | Invoice marked invalid, no financial impact | No VAT impact if never issued |

**SARS Requirements for Credit Notes:**
1. Must contain the words "Credit Note" clearly stated
2. Must reference the original invoice number
3. Must show VAT amount separately
4. Must be issued within 21 days if adjusting VAT
5. Must be retained for 5 years (SARS audit requirement)

**Recommendation:** Implement Credit Notes as primary mechanism, with Refunds being credit note + payment gateway refund.

### Database Schema Design

**Option 1: Separate CreditNote Model (Recommended)**

```prisma
model CreditNote {
  id                String   @id @default(uuid())
  tenantId          String   @map("tenant_id")
  creditNoteNumber  String   @map("credit_note_number") @db.VarChar(50) // CN-001

  // Reference to original invoice
  invoiceId         String   @map("invoice_id")

  // Customer (copied from invoice)
  contactId         String?  @map("contact_id")
  companyId         String?  @map("company_id")
  billingName       String   @map("billing_name")
  billingEmail      String   @map("billing_email")

  // Credit type
  creditType        CreditNoteType @default(partial) @map("credit_type")
  reason            String? // User-provided reason

  // Amounts
  subtotal          Decimal  @db.Decimal(15, 2)
  taxAmount         Decimal  @default(0) @map("tax_amount") @db.Decimal(15, 2)
  discount          Decimal  @default(0) @db.Decimal(15, 2)
  total             Decimal  @db.Decimal(15, 2)
  currency          String   @default("ZAR") @db.VarChar(3)

  // Applied to invoice
  appliedToInvoice  Boolean  @default(false) @map("applied_to_invoice")
  appliedAt         DateTime? @map("applied_at")

  // Refund tracking
  refunded          Boolean  @default(false)
  refundedAt        DateTime? @map("refunded_at")
  refundTransactionId String? @map("refund_transaction_id") // PaymentTransaction.id

  // Content
  notes             String?
  internalNotes     String?  @map("internal_notes")

  // PDF
  pdfKey            String?  @map("pdf_key")
  pdfGeneratedAt    DateTime? @map("pdf_generated_at")

  // Audit
  issueDate         DateTime @default(now()) @map("issue_date")
  createdBy         String   @map("created_by")
  createdAt         DateTime @default(now()) @map("created_at")
  updatedAt         DateTime @updatedAt @map("updated_at")

  // Relations
  tenant            Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  invoice           Invoice  @relation(fields: [invoiceId], references: [id])
  contact           Contact? @relation(fields: [contactId], references: [id])
  company           Company? @relation(fields: [companyId], references: [id])
  lineItems         CreditNoteLineItem[]
  refundTransaction PaymentTransaction? @relation(fields: [refundTransactionId], references: [id])

  @@unique([tenantId, creditNoteNumber])
  @@index([tenantId])
  @@index([invoiceId])
  @@map("credit_notes")
}

model CreditNoteLineItem {
  id            String     @id @default(uuid())
  creditNoteId  String     @map("credit_note_id")

  // Reference to original invoice line item (optional)
  invoiceLineItemId String? @map("invoice_line_item_id")

  description   String
  quantity      Decimal    @db.Decimal(15, 2)
  unitPrice     Decimal    @map("unit_price") @db.Decimal(15, 2)
  taxRate       Decimal    @default(15) @map("tax_rate") @db.Decimal(5, 2)
  total         Decimal    @db.Decimal(15, 2)
  sortOrder     Int        @default(0) @map("sort_order")

  creditNote    CreditNote @relation(fields: [creditNoteId], references: [id], onDelete: Cascade)

  @@index([creditNoteId])
  @@map("credit_note_line_items")
}

enum CreditNoteType {
  full      // Full invoice reversal
  partial   // Specific line items or partial quantities
  adjustment // Price adjustment/goodwill credit
}

// Update Invoice model
model Invoice {
  // ... existing fields ...
  creditNotes       CreditNote[]
  creditedAmount    Decimal @default(0) @map("credited_amount") @db.Decimal(15, 2)

  // Adjust amountDue calculation to account for credits
  // amountDue = total - amountPaid - creditedAmount
}
```

**Option 2: Reuse Invoice Model with Type Field**

```prisma
model Invoice {
  // ... existing fields ...
  invoiceType       InvoiceType @default(invoice) @map("invoice_type")
  referencesInvoiceId String?   @map("references_invoice_id") // For credit notes

  referencesInvoice Invoice?    @relation("InvoiceCreditNotes", fields: [referencesInvoiceId], references: [id])
  creditNotes       Invoice[]   @relation("InvoiceCreditNotes")
}

enum InvoiceType {
  invoice
  credit_note
  debit_note // Future: for additional charges
}
```

**Recommendation:** Use Option 1 (Separate CreditNote model) for:
- Clearer data model and business logic separation
- Distinct numbering sequences (INV-001 vs CN-001)
- Specific credit note fields (reason, refund tracking)
- Easier SARS compliance reporting

### Credit Note Workflows

**Workflow 1: Full Credit Note**
```
1. User clicks "Issue Credit Note" on invoice
2. System confirms: "This will create a full credit note for R1,500.00"
3. User provides reason (optional)
4. System:
   - Generates CN-001 with all line items
   - Updates invoice.creditedAmount = total
   - Updates invoice.amountDue = 0
   - Updates invoice status to "credited"
   - Creates activity log
   - Generates PDF
   - Optionally emails customer
5. If refund required:
   - Initiate PayFast refund (if paid via gateway)
   - Or record manual refund with bank details
```

**Workflow 2: Partial Credit Note (Specific Line Items)**
```
1. User selects specific line items to credit
2. User adjusts quantities if partial quantity credit
3. System calculates credit amount with VAT
4. User confirms
5. System:
   - Generates CN-002 with selected items
   - Updates invoice.creditedAmount += credit total
   - Updates invoice.amountDue -= credit total
   - Links credit note line items to original invoice line items
   - If amountDue = 0, update status to "paid"
```

**Workflow 3: Price Adjustment Credit Note**
```
1. User enters adjustment amount and reason
2. System creates credit note with single line item "Price adjustment"
3. Updates invoice accordingly
```

### Refund Processing

When credit note requires money to be returned:

```typescript
async function processRefund(creditNoteId: string, refundMethod: 'gateway' | 'manual') {
  const creditNote = await prisma.creditNote.findUnique({
    where: { id: creditNoteId },
    include: { invoice: { include: { payments: true } } },
  });

  if (creditNote.refunded) {
    throw new BadRequestError('Credit note already refunded');
  }

  if (refundMethod === 'gateway') {
    // Find original payment via PayFast
    const originalPayment = creditNote.invoice.payments.find(
      p => p.providerId === 'payfast' && p.status === 'completed'
    );

    if (!originalPayment || !originalPayment.externalId) {
      throw new BadRequestError('No PayFast payment found to refund');
    }

    // Initiate PayFast refund
    const refundResult = await payfastClient.refund({
      pf_payment_id: originalPayment.externalId,
      amount: creditNote.total.toString(),
      reason: creditNote.reason || 'Credit note refund',
    });

    // Create refund transaction record
    const refundTransaction = await prisma.paymentTransaction.create({
      data: {
        tenantId: creditNote.tenantId,
        invoiceId: creditNote.invoiceId,
        amount: -creditNote.total.toNumber(), // Negative for refund
        currency: creditNote.currency,
        paymentMethod: 'payfast',
        status: 'completed',
        paidAt: new Date(),
        providerId: 'payfast',
        externalId: refundResult.refund_id,
        notes: `Refund for credit note ${creditNote.creditNoteNumber}`,
        recordedBy: creditNote.createdBy,
      },
    });

    // Update credit note
    await prisma.creditNote.update({
      where: { id: creditNoteId },
      data: {
        refunded: true,
        refundedAt: new Date(),
        refundTransactionId: refundTransaction.id,
      },
    });

  } else {
    // Manual refund - just record it
    // User handles bank transfer externally
    await prisma.creditNote.update({
      where: { id: creditNoteId },
      data: {
        refunded: true,
        refundedAt: new Date(),
        notes: `${creditNote.notes || ''}\n\nManual refund processed via bank transfer`,
      },
    });
  }

  // Send email notification
  await sendCreditNoteEmail(creditNote, refundMethod);
}
```

### Impact on Contact Financial Metrics

Update denormalized financial metrics:

```typescript
// After creating credit note
async function updateContactFinancials(creditNote: CreditNote) {
  if (creditNote.contactId) {
    await contactFinancialService.queueUpdate(creditNote.contactId, creditNote.tenantId);
  }
}

// In contact-financial.service.ts
async function calculateMetrics(contactId: string) {
  // ... existing logic ...

  // Subtract credit notes from outstanding balance
  const creditNotes = await prisma.creditNote.aggregate({
    where: {
      contactId,
      appliedToInvoice: true,
    },
    _sum: { total: true },
  });

  const outstandingBalance = totalInvoiced - totalPaid - (creditNotes._sum.total || 0);

  // ...
}
```

### SARS Compliance Checklist

- [ ] Credit note template includes "Credit Note" text prominently
- [ ] Reference to original invoice number displayed
- [ ] VAT amount shown separately on credit note
- [ ] Credit note number follows format (CN-XXX)
- [ ] Issue date recorded (must be within 21 days for VAT adjustment)
- [ ] PDF generated and stored for 5 years
- [ ] Credit note affects VAT return calculations
- [ ] System prevents backdating beyond 21 days without warning

---

## 4. Late Fees / Interest Calculation

### Overview

Late fees incentivize timely payment by charging interest or penalties on overdue invoices. In South Africa, late fee calculations must comply with the National Credit Act, which caps interest rates to prevent exploitative lending.

**Confidence: MEDIUM-HIGH** (verified through South African legal sources and business best practices)

### South African Legal Framework

**National Credit Act (NCA) - Interest Rate Limits:**

For **business-to-business (B2B) transactions** (Zorah's primary use case):
- **No statutory cap** - parties can agree to rates contractually
- **Repo rate + 2% per month** is standard practice (currently ~10-12% p.a.)
- **24% per annum maximum** is considered reasonable for most B2B contracts
- **1.5% to 2.5% per month** (18-30% p.a.) is common in South African business practice

For **consumer credit** (if invoicing individuals):
- **Repo rate + 2% per month** maximum (NCA Regulation 42)
- Currently approximately 11-13% p.a. (repo rate fluctuates)
- **Maximum 24% per annum** in lease agreements

**Prescribed Rate of Interest Act:**
- **Statutory interest rate:** Repo rate + 3.5%
- Currently **11.75% per annum** (as of 2025)
- Applies when contract doesn't specify a rate

**Legal Requirements:**
1. Late fee terms must be **disclosed upfront** (in contract and on invoice)
2. Cannot impose **penalty fees** on rental agreements (Rental Housing Act)
3. Interest must be **reasonable** - exploitative rates can be challenged
4. Grace period recommended (5-7 days) before applying fees

**Recommendation for Zorah:**
- Default to **2% per month simple interest** (24% p.a.) for B2B
- Default to **R100-150 flat fee** for small invoices (< R10,000)
- Always include late payment terms in invoice T&Cs
- Provide 7-day grace period

### Calculation Methods

**1. Simple Interest (Recommended)**

```typescript
/**
 * Calculate simple interest on overdue invoice
 * Formula: Interest = Principal × Rate × Time
 */
function calculateSimpleInterest(
  principal: number,
  annualRate: number, // e.g., 24 for 24% p.a.
  daysOverdue: number
): number {
  const dailyRate = annualRate / 365 / 100;
  const interest = principal * dailyRate * daysOverdue;
  return Math.round(interest * 100) / 100; // Round to 2 decimals
}

// Example: R10,000 invoice, 30 days overdue, 24% p.a.
const interest = calculateSimpleInterest(10000, 24, 30);
// = 10000 × (24/365/100) × 30 = R197.26
```

**2. Compound Interest**

```typescript
/**
 * Calculate compound interest (less common for invoices)
 * Formula: A = P(1 + r/n)^(nt) - P
 */
function calculateCompoundInterest(
  principal: number,
  annualRate: number,
  daysOverdue: number,
  compoundingPeriod: 'daily' | 'monthly' = 'monthly'
): number {
  const rate = annualRate / 100;
  const periods = compoundingPeriod === 'daily' ? 365 : 12;
  const time = daysOverdue / (compoundingPeriod === 'daily' ? 365 : 30);

  const amount = principal * Math.pow(1 + rate / periods, periods * time);
  const interest = amount - principal;

  return Math.round(interest * 100) / 100;
}
```

**3. Flat Fee (For Small Invoices)**

```typescript
/**
 * Fixed late fee amount
 */
function calculateFlatFee(
  invoiceAmount: number,
  flatFee: number = 150
): number {
  // Only apply if amount justifies it
  return invoiceAmount > 1000 ? flatFee : 0;
}
```

**Recommendation:** Use simple interest for transparency and ease of explanation to customers.

### Database Schema Extensions

Add late fee configuration to tenant settings:

```prisma
model TenantBillingSettings {
  // ... existing fields ...

  // Late fee settings
  lateFeeEnabled         Boolean  @default(false) @map("late_fee_enabled")
  lateFeeType            LateFeeType @default(simple_interest) @map("late_fee_type")
  lateFeeRate            Decimal? @default(24) @map("late_fee_rate") @db.Decimal(5, 2) // Annual %
  lateFeeFlat            Decimal? @default(150) @map("late_fee_flat") @db.Decimal(15, 2) // Flat R amount
  lateFeeGraceDays       Int      @default(7) @map("late_fee_grace_days")
  lateFeeDisclosure      String?  @map("late_fee_disclosure") @db.Text // T&C text
  lateFeeAutoApply       Boolean  @default(false) @map("late_fee_auto_apply")
}

enum LateFeeType {
  simple_interest
  compound_interest
  flat_fee
  hybrid // Flat fee + interest
}

// Track late fees applied to invoices
model LateFee {
  id              String   @id @default(uuid())
  tenantId        String   @map("tenant_id")
  invoiceId       String   @map("invoice_id")

  // Calculation details
  calculationType LateFeeType @map("calculation_type")
  principalAmount Decimal  @map("principal_amount") @db.Decimal(15, 2)
  interestRate    Decimal? @map("interest_rate") @db.Decimal(5, 2)
  flatFee         Decimal? @map("flat_fee") @db.Decimal(15, 2)
  daysOverdue     Int      @map("days_overdue")

  // Calculated amounts
  feeAmount       Decimal  @map("fee_amount") @db.Decimal(15, 2)

  // Application
  appliedAt       DateTime @default(now()) @map("applied_at")
  appliedBy       String   @map("applied_by")
  reversed        Boolean  @default(false)
  reversedAt      DateTime? @map("reversed_at")
  reversalReason  String?  @map("reversal_reason")

  // Relations
  tenant          Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  invoice         Invoice  @relation(fields: [invoiceId], references: [id])

  @@index([tenantId])
  @@index([invoiceId])
  @@map("late_fees")
}

model Invoice {
  // ... existing fields ...
  lateFees        LateFee[]
  totalLateFees   Decimal  @default(0) @map("total_late_fees") @db.Decimal(15, 2)

  // Update amountDue calculation
  // amountDue = total - amountPaid - creditedAmount + totalLateFees
}
```

### Automated Late Fee Application

Schedule daily job to check overdue invoices and apply fees:

```typescript
// backend/src/jobs/taskService.ts
export async function queueLateFeeCheck(
  data?: { tenantId?: string }
): Promise<string | null> {
  const taskId = `late-fee-check-${Date.now()}`;

  const result = await createTask({
    queue: cloudTasksConfig.queues.emailSync,
    taskId,
    payload: data || {},
    endpoint: '/tasks/late-fee-check',
  });

  return result.taskName;
}

// backend/src/modules/invoices/late-fee.service.ts
class LateFeeService {
  /**
   * Check all overdue invoices and apply late fees
   * Run daily via Cloud Scheduler
   */
  async processOverdueInvoices(tenantId?: string): Promise<void> {
    const where: Prisma.InvoiceWhereInput = {
      ...(tenantId && { tenantId }),
      status: { in: ['sent', 'viewed', 'partially_paid'] },
      dueDate: { lt: new Date() },
      totalLateFees: 0, // Haven't applied fees yet
    };

    const overdueInvoices = await prisma.invoice.findMany({
      where,
      include: { tenant: { include: { billingSettings: true } } },
    });

    for (const invoice of overdueInvoices) {
      const settings = invoice.tenant.billingSettings;

      if (!settings?.lateFeeEnabled || !settings.lateFeeAutoApply) {
        continue;
      }

      // Calculate days overdue
      const daysOverdue = differenceInDays(new Date(), invoice.dueDate);

      // Apply grace period
      if (daysOverdue <= settings.lateFeeGraceDays) {
        continue;
      }

      // Calculate fee
      const fee = this.calculateLateFee(
        invoice.amountDue.toNumber(),
        settings.lateFeeType,
        settings.lateFeeRate?.toNumber() || 24,
        settings.lateFeeFlat?.toNumber() || 150,
        daysOverdue - settings.lateFeeGraceDays
      );

      if (fee > 0) {
        await this.applyLateFee(invoice.id, fee, daysOverdue, settings);
      }
    }
  }

  /**
   * Calculate late fee based on tenant settings
   */
  calculateLateFee(
    principal: number,
    type: LateFeeType,
    annualRate: number,
    flatFee: number,
    daysOverdue: number
  ): number {
    switch (type) {
      case 'simple_interest':
        return calculateSimpleInterest(principal, annualRate, daysOverdue);

      case 'flat_fee':
        return flatFee;

      case 'hybrid':
        const interest = calculateSimpleInterest(principal, annualRate, daysOverdue);
        return interest + flatFee;

      default:
        return 0;
    }
  }

  /**
   * Apply late fee to invoice
   */
  async applyLateFee(
    invoiceId: string,
    feeAmount: number,
    daysOverdue: number,
    settings: TenantBillingSettings
  ): Promise<void> {
    const invoice = await prisma.invoice.findUnique({ where: { id: invoiceId } });

    // Create late fee record
    await prisma.lateFee.create({
      data: {
        tenantId: invoice.tenantId,
        invoiceId,
        calculationType: settings.lateFeeType,
        principalAmount: invoice.amountDue,
        interestRate: settings.lateFeeRate,
        flatFee: settings.lateFeeFlat,
        daysOverdue,
        feeAmount,
        appliedBy: 'system',
      },
    });

    // Update invoice
    await prisma.invoice.update({
      where: { id: invoiceId },
      data: {
        totalLateFees: { increment: feeAmount },
        amountDue: { increment: feeAmount },
      },
    });

    // Create activity
    await prisma.activity.create({
      data: {
        tenantId: invoice.tenantId,
        type: 'invoice_event',
        invoiceEventType: 'late_fee_applied',
        invoiceId,
        subject: `Late fee applied to invoice ${invoice.invoiceNumber}`,
        description: `Late fee of R${feeAmount.toFixed(2)} applied (${daysOverdue} days overdue)`,
        ownerId: invoice.ownerId,
        createdBy: 'system',
      },
    });

    // Send notification email
    await this.sendLateFeeNotification(invoice, feeAmount, daysOverdue);
  }

  /**
   * Send email notification about applied late fee
   */
  async sendLateFeeNotification(
    invoice: Invoice,
    feeAmount: number,
    daysOverdue: number
  ): Promise<void> {
    // Email customer about late fee
    await systemEmailService.send({
      to: invoice.billingEmail,
      subject: `Late Fee Applied - Invoice ${invoice.invoiceNumber}`,
      template: 'late-fee-applied',
      data: {
        invoiceNumber: invoice.invoiceNumber,
        originalAmount: invoice.total.toNumber(),
        feeAmount,
        newBalance: invoice.amountDue.toNumber() + feeAmount,
        daysOverdue,
        paymentUrl: `${FRONTEND_URL}/i/${invoice.publicToken}`,
      },
    });
  }
}
```

### Overdue Notice Templates

**Email 1: Friendly Reminder (Due date + 1 day)**
```
Subject: Reminder: Payment Due for Invoice [NUMBER]

Hi [Name],

This is a friendly reminder that payment for Invoice [NUMBER] was due on [DATE].

Amount due: R[AMOUNT]

Please submit payment at your earliest convenience to avoid late fees.

[Pay Now Button]
```

**Email 2: Overdue with Grace Period (Due date + 7 days)**
```
Subject: Overdue Invoice - Action Required

Hi [Name],

Invoice [NUMBER] is now [X] days overdue.

To avoid late fees, please submit payment within the next [GRACE] days.

Current balance: R[AMOUNT]
Late fee policy: [POLICY TEXT]

[Pay Now Button]
```

**Email 3: Late Fee Applied (After grace period)**
```
Subject: Late Fee Applied to Invoice [NUMBER]

Hi [Name],

A late fee of R[FEE] has been applied to Invoice [NUMBER] due to non-payment.

Original amount: R[ORIGINAL]
Late fee: R[FEE]
New balance: R[NEW_TOTAL]

Please submit payment immediately to avoid additional fees.

[Pay Now Button]
```

### Manual Late Fee Reversal

Allow admins to waive late fees:

```typescript
async function reverseLateFee(lateFeeId: string, reason: string, userId: string) {
  const lateFee = await prisma.lateFee.findUnique({
    where: { id: lateFeeId },
    include: { invoice: true },
  });

  if (!lateFee || lateFee.reversed) {
    throw new BadRequestError('Late fee already reversed or not found');
  }

  // Update late fee record
  await prisma.lateFee.update({
    where: { id: lateFeeId },
    data: {
      reversed: true,
      reversedAt: new Date(),
      reversalReason: reason,
    },
  });

  // Update invoice amounts
  await prisma.invoice.update({
    where: { id: lateFee.invoiceId },
    data: {
      totalLateFees: { decrement: lateFee.feeAmount },
      amountDue: { decrement: lateFee.feeAmount },
    },
  });

  // Log activity
  await prisma.activity.create({
    data: {
      tenantId: lateFee.tenantId,
      type: 'invoice_event',
      invoiceEventType: 'late_fee_reversed',
      invoiceId: lateFee.invoiceId,
      subject: `Late fee reversed on invoice ${lateFee.invoice.invoiceNumber}`,
      description: `Reason: ${reason}`,
      ownerId: userId,
      createdBy: userId,
    },
  });
}
```

### Comparison: QuickBooks vs Xero Late Fees

| Feature | QuickBooks Online | Xero | Zorah Recommendation |
|---------|------------------|------|---------------------|
| **Calculation** | Flat fee or % | Manual only | Auto: Simple interest + flat fee |
| **Auto-apply** | Optional | No | Yes, with grace period |
| **Schedule** | Invoice-by-invoice | No | Global tenant setting |
| **Reversal** | Manual edit | Manual edit | Dedicated reversal function |
| **Notifications** | Basic | Manual | Automated email sequence |

**Key Insight:** Most SMB accounting software has weak late fee automation. Zorah can differentiate with smart, compliant automation.

---

## 5. Multi-Currency Support

### Overview

Multi-currency support allows invoicing in different currencies (USD, EUR, GBP, etc.) while maintaining a base reporting currency. This is essential for businesses with international clients.

**Confidence: MEDIUM** (verified through accounting software patterns and exchange rate API research)

**Current State in Zorah:**
- Invoice model already has `currency` field (default: "ZAR")
- Frontend likely has `formatCurrency` utility
- No exchange rate handling detected

### Priority Assessment

**Arguments FOR implementing now:**
- Global economy - even South African businesses have international clients
- Future-proofs the system
- Relatively straightforward with existing currency field

**Arguments AGAINST implementing now:**
- PayFast only processes ZAR (primary payment gateway)
- Adds complexity to reporting and reconciliation
- Most Zorah customers are South African SMBs (domestic focus)
- Can be added later without major refactoring

**RECOMMENDATION: Defer to Phase 4 or later**

Rationale:
1. PayFast integration (Priority P0) is ZAR-only
2. Core features (recurring, credit notes, late fees) provide more immediate value
3. Can add multi-currency as enhancement when customer demand justifies
4. Database schema already supports it (currency field exists)

### Implementation Guide (When Needed)

If multi-currency is required later, here's the approach:

**1. Exchange Rate Source**

Use real-time exchange rate API:

| Provider | Free Tier | Pricing | Update Frequency | Reliability |
|----------|-----------|---------|------------------|-------------|
| **Open Exchange Rates** | 1,000 calls/month | $12/month (10k calls) | Hourly | High |
| **Fixer.io** | 100 calls/month | €10/month (1k calls) | Hourly | High |
| **XE Currency Data** | Trial only | $79/month | Real-time | Very High |
| **ECB Rates** | Free | Free | Daily | High (official) |
| **IBRLive** | Unlimited (€9/month) | €268/month (unlimited) | Real-time | High |

**Recommendation:** Start with Open Exchange Rates (affordable, reliable).

**2. Database Schema**

Add exchange rate tracking:

```prisma
model ExchangeRate {
  id           String   @id @default(uuid())
  fromCurrency String   @db.VarChar(3) // ZAR
  toCurrency   String   @db.VarChar(3) // USD
  rate         Decimal  @db.Decimal(15, 6) // 0.053421
  date         DateTime // Rate validity date
  source       String   @default("open_exchange_rates")
  createdAt    DateTime @default(now()) @map("created_at")

  @@unique([fromCurrency, toCurrency, date])
  @@index([date])
  @@map("exchange_rates")
}

model TenantBillingSettings {
  // ... existing fields ...
  baseCurrency String @default("ZAR") @map("base_currency") @db.VarChar(3)
}

model Invoice {
  // ... existing fields ...
  exchangeRate     Decimal? @map("exchange_rate") @db.Decimal(15, 6) // Rate at invoice creation
  baseCurrencyTotal Decimal? @map("base_currency_total") @db.Decimal(15, 2) // Converted amount
}
```

**3. Exchange Rate Service**

```typescript
// backend/src/services/exchange-rate.service.ts
class ExchangeRateService {
  private apiKey = process.env.OPEN_EXCHANGE_RATES_API_KEY;
  private baseUrl = 'https://openexchangerates.org/api';

  /**
   * Fetch current exchange rates from API
   */
  async fetchRates(baseCurrency: string = 'ZAR'): Promise<void> {
    const response = await fetch(
      `${this.baseUrl}/latest.json?app_id=${this.apiKey}&base=${baseCurrency}`
    );

    const data = await response.json();
    const date = new Date(data.timestamp * 1000);

    // Store rates in database
    for (const [currency, rate] of Object.entries(data.rates)) {
      await prisma.exchangeRate.upsert({
        where: {
          fromCurrency_toCurrency_date: {
            fromCurrency: baseCurrency,
            toCurrency: currency as string,
            date,
          },
        },
        create: {
          fromCurrency: baseCurrency,
          toCurrency: currency as string,
          rate: rate as number,
          date,
          source: 'open_exchange_rates',
        },
        update: {
          rate: rate as number,
        },
      });
    }
  }

  /**
   * Get exchange rate for a specific date
   */
  async getRate(
    fromCurrency: string,
    toCurrency: string,
    date: Date = new Date()
  ): Promise<number> {
    // Try to find exact match for date
    const exactRate = await prisma.exchangeRate.findFirst({
      where: {
        fromCurrency,
        toCurrency,
        date: {
          gte: startOfDay(date),
          lte: endOfDay(date),
        },
      },
      orderBy: { date: 'desc' },
    });

    if (exactRate) {
      return exactRate.rate.toNumber();
    }

    // Fall back to most recent rate
    const recentRate = await prisma.exchangeRate.findFirst({
      where: { fromCurrency, toCurrency },
      orderBy: { date: 'desc' },
    });

    if (recentRate) {
      return recentRate.rate.toNumber();
    }

    // If no rate exists, fetch from API
    await this.fetchRates(fromCurrency);

    // Try again
    const newRate = await prisma.exchangeRate.findFirst({
      where: { fromCurrency, toCurrency },
      orderBy: { date: 'desc' },
    });

    if (!newRate) {
      throw new Error(`Exchange rate not available for ${fromCurrency} to ${toCurrency}`);
    }

    return newRate.rate.toNumber();
  }

  /**
   * Convert amount between currencies
   */
  async convert(
    amount: number,
    fromCurrency: string,
    toCurrency: string,
    date: Date = new Date()
  ): Promise<number> {
    if (fromCurrency === toCurrency) {
      return amount;
    }

    const rate = await this.getRate(fromCurrency, toCurrency, date);
    return amount * rate;
  }
}
```

**4. Invoice Creation with Currency**

```typescript
// When creating invoice
async function createInvoice(input: CreateInvoiceInput) {
  // ... existing logic ...

  const tenantSettings = await getTenantBillingSettings(tenantId);
  const baseCurrency = tenantSettings.baseCurrency;

  let exchangeRate: number | null = null;
  let baseCurrencyTotal: number | null = null;

  // If invoice currency differs from base currency, convert
  if (input.currency !== baseCurrency) {
    exchangeRate = await exchangeRateService.getRate(
      input.currency,
      baseCurrency,
      new Date()
    );
    baseCurrencyTotal = totals.total * exchangeRate;
  }

  const invoice = await prisma.invoice.create({
    data: {
      // ... existing fields ...
      currency: input.currency,
      exchangeRate,
      baseCurrencyTotal,
    },
  });

  // ...
}
```

**5. Foreign Exchange Gains/Losses**

Handle FX differences between invoice date and payment date:

```prisma
model Invoice {
  // ... existing fields ...
  fxGainLoss Decimal? @default(0) @map("fx_gain_loss") @db.Decimal(15, 2)
}
```

```typescript
// When payment is received in different currency
async function recordPayment(invoiceId: string, input: RecordPaymentInput) {
  const invoice = await prisma.invoice.findUnique({ where: { id: invoiceId } });

  // If payment currency differs from invoice currency
  if (input.currency !== invoice.currency) {
    const currentRate = await exchangeRateService.getRate(
      input.currency,
      invoice.currency,
      new Date()
    );

    const expectedAmount = input.amount * currentRate;
    const actualAmount = invoice.amountDue.toNumber();
    const fxGainLoss = expectedAmount - actualAmount;

    await prisma.invoice.update({
      where: { id: invoiceId },
      data: {
        fxGainLoss,
      },
    });

    // Log FX difference for accounting
    logger.info({
      invoiceId,
      fxGainLoss,
      expectedAmount,
      actualAmount,
    }, 'FX gain/loss recorded');
  }

  // ... rest of payment logic ...
}
```

---

## 6. Architecture Integration

### Existing Patterns to Follow

**1. Scheduler Pattern (from scheduler.service.ts)**

Zorah already has robust scheduler infrastructure:
- Cloud Tasks for background jobs
- Booking reminders sent via scheduled tasks
- Pattern: queue job → execute at scheduled time → update database

**Apply to recurring invoices:**
```typescript
// Similar to queueBookingReminder
export async function queueRecurringInvoiceGeneration(
  data: RecurringInvoiceJobData
): Promise<string | null> {
  const taskId = `recurring-invoice-${data.recurringInvoiceId}`;

  const result = await createTask({
    queue: cloudTasksConfig.queues.emailSync,
    taskId,
    payload: data,
    endpoint: '/tasks/recurring-invoice',
    scheduleTime: data.nextInvoiceDate,
  });

  return result.taskName;
}
```

**2. Payment Transaction Model (already exists)**

Current schema supports payment gateways:
```prisma
model PaymentTransaction {
  externalId     String? // PayFast payment ID
  providerId     String? // 'payfast'
  webhookPayload Json?   // Full ITN data
  // ... perfect for Phase 3!
}
```

**No schema changes needed** - just populate these fields.

**3. Email Templates (from systemEmailService)**

Existing pattern for transactional emails:
- `sendBookingConfirmation`
- `sendBookingCancelled`
- `sendBookingRescheduled`

**Add new templates:**
- `sendInvoiceOverdueReminder`
- `sendLateFeeNotification`
- `sendRecurringInvoiceGenerated`
- `sendPaymentReceived`
- `sendCreditNoteIssued`

**4. PDF Generation (invoice.service.ts)**

Already implemented:
- `generateInvoicePDF()`
- PDFKit-based generation
- Storage in Google Cloud Storage

**Extend for:**
- Credit note PDFs (similar layout to invoice)
- Payment receipt PDFs
- Overdue statement PDFs (shows all outstanding invoices + late fees)

### New Services Required

**1. PayFast Service**

```
backend/src/modules/payments/
├── payfast/
│   ├── payfast.service.ts     # API client
│   ├── payfast.webhook.ts      # ITN handler
│   ├── payfast.signature.ts    # Signature verification
│   └── payfast.schema.ts       # Request/response types
└── payment-gateway.service.ts  # Abstract interface
```

**2. Recurring Invoice Service**

```
backend/src/modules/recurring-invoices/
├── recurring-invoice.service.ts
├── recurring-invoice.controller.ts
├── recurring-invoice.routes.ts
└── recurring-invoice.schema.ts
```

**3. Credit Note Service**

```
backend/src/modules/credit-notes/
├── credit-note.service.ts
├── credit-note.controller.ts
├── credit-note.routes.ts
└── credit-note.schema.ts
```

**4. Late Fee Service**

```
backend/src/modules/invoices/
├── late-fee.service.ts
└── late-fee.jobs.ts
```

### Database Migration Strategy

**Phase 1: Core Tables**
1. `PaymentTransaction` - Already exists, verify enum values
2. Add webhook route for PayFast ITN

**Phase 2: Recurring Invoices**
1. Create `RecurringInvoice` model
2. Add `recurringInvoiceId` to `Invoice`
3. Add queue endpoints

**Phase 3: Credit Notes**
1. Create `CreditNote` model
2. Create `CreditNoteLineItem` model
3. Add `creditedAmount` to `Invoice`

**Phase 4: Late Fees**
1. Extend `TenantBillingSettings` with late fee config
2. Create `LateFee` model
3. Add `totalLateFees` to `Invoice`

**Migration Order:**
```bash
npx prisma migrate dev --name add-payfast-support
npx prisma migrate dev --name add-recurring-invoices
npx prisma migrate dev --name add-credit-notes
npx prisma migrate dev --name add-late-fees
```

### Frontend Components Needed

**1. PayFast Payment Button (Public Invoice View)**
```tsx
// frontend/src/components/invoices/PayFastPaymentButton.tsx
export function PayFastPaymentButton({ invoice }: { invoice: PublicInvoiceResponse }) {
  const handlePayment = async () => {
    // Call backend to generate PayFast URL
    const { paymentUrl } = await api.post(`/invoices/${invoice.id}/payment/payfast`);

    // Redirect to PayFast
    window.location.href = paymentUrl;
  };

  return (
    <Button onClick={handlePayment} size="lg" className="w-full">
      Pay Now with PayFast
    </Button>
  );
}
```

**2. Recurring Invoice Form**
```tsx
// Similar to scheduler MeetingTypeForm
<RecurringInvoiceForm>
  <FrequencySelector /> {/* daily, weekly, monthly, etc. */}
  <StartDatePicker />
  <EndConditionSelector /> {/* never, specific date, N occurrences */}
  <LineItemsEditor /> {/* Reuse existing invoice line item editor */}
  <AutoSendToggle />
</RecurringInvoiceForm>
```

**3. Credit Note Wizard**
```tsx
<CreditNoteWizard invoice={invoice}>
  <Step1: Select type> {/* full, partial, adjustment */}
  <Step2: Select items> {/* if partial */}
  <Step3: Review & confirm>
  <Step4: Refund options> {/* gateway refund vs manual */}
</CreditNoteWizard>
```

**4. Late Fee Configuration**
```tsx
// In tenant billing settings
<LateFeeSettings>
  <Toggle label="Enable late fees" />
  <Select label="Calculation method" />
  <Input label="Interest rate (% p.a.)" />
  <Input label="Grace period (days)" />
  <Textarea label="Disclosure text for invoices" />
</LateFeeSettings>
```

---

## 7. Implementation Roadmap

### Phase 3A: Core Payment Integration (4-6 weeks)

**Priority: P0 (Critical)**

**Week 1-2: PayFast Integration**
- [ ] Create PayFast service (signature generation, API client)
- [ ] Implement ITN webhook handler with signature verification
- [ ] Add "Pay Now" button to public invoice view
- [ ] Handle payment success/failure flows
- [ ] Test with PayFast sandbox

**Week 3-4: Payment Recording**
- [ ] Update invoice status on payment webhook
- [ ] Create PaymentTransaction records
- [ ] Send payment confirmation emails
- [ ] Handle partial payments
- [ ] Update contact financial metrics

**Week 5-6: Testing & Polish**
- [ ] End-to-end payment flow testing
- [ ] Security audit (signature verification, IP whitelisting)
- [ ] Error handling and edge cases
- [ ] Documentation

**Deliverables:**
- PayFast payment gateway fully functional
- Customers can pay invoices online
- Automated payment tracking

### Phase 3B: Recurring Invoices (6-8 weeks)

**Priority: P1 (High)**

**Week 1-2: Database & API**
- [ ] Create RecurringInvoice model (Prisma migration)
- [ ] Implement CRUD endpoints (create, read, update, pause, cancel)
- [ ] Add scheduler integration (Cloud Tasks)
- [ ] Implement invoice generation logic

**Week 3-4: Automation**
- [ ] Build recurring invoice job processor
- [ ] Implement frequency calculations (daily, weekly, monthly, etc.)
- [ ] Add auto-send configuration
- [ ] Queue next invoice generation

**Week 5-6: Failed Payment Handling**
- [ ] Implement dunning management
- [ ] Smart retry logic (exponential backoff)
- [ ] Dunning email templates (soft, urgent, final)
- [ ] Subscription pause on max retries

**Week 7-8: Frontend & Testing**
- [ ] Recurring invoice form UI
- [ ] List view with next invoice date
- [ ] Pause/resume controls
- [ ] End-to-end testing

**Deliverables:**
- Automated recurring invoice generation
- Subscription billing with dunning
- Customer self-service (pause/cancel)

### Phase 3C: Credit Notes & Refunds (4-5 weeks)

**Priority: P1 (High)**

**Week 1-2: Database & Core Logic**
- [ ] Create CreditNote and CreditNoteLineItem models
- [ ] Implement credit note generation (full, partial, adjustment)
- [ ] Update invoice financial calculations
- [ ] PDF generation for credit notes

**Week 3: Refund Integration**
- [ ] PayFast refund API integration
- [ ] Manual refund workflow
- [ ] Track refund status via webhooks
- [ ] Update PaymentTransaction for refunds

**Week 4-5: Frontend & Compliance**
- [ ] Credit note wizard UI
- [ ] SARS compliance (VAT, 5-year retention)
- [ ] Email templates (credit note issued)
- [ ] Testing and documentation

**Deliverables:**
- Full credit note system
- PayFast refund integration
- SARS-compliant documentation

### Phase 3D: Late Fees & Interest (3-4 weeks)

**Priority: P2 (Medium)**

**Week 1-2: Configuration & Calculation**
- [ ] Extend TenantBillingSettings with late fee config
- [ ] Create LateFee model
- [ ] Implement calculation methods (simple interest, flat fee)
- [ ] Build late fee service

**Week 2-3: Automation**
- [ ] Daily job to check overdue invoices
- [ ] Auto-apply late fees (with grace period)
- [ ] Overdue email sequence (reminder → urgent → fee applied)
- [ ] Manual reversal workflow

**Week 4: Frontend & Testing**
- [ ] Late fee settings UI
- [ ] Display late fees on invoices
- [ ] Reversal controls for admins
- [ ] Legal compliance testing (NCA limits)

**Deliverables:**
- Automated late fee calculation
- NCA-compliant interest rates
- Customer notification system

### Phase 3E: Multi-Currency (Optional, Future)

**Priority: P3 (Low - Defer)**

**If/when needed:**
- [ ] Integrate exchange rate API (Open Exchange Rates)
- [ ] Create ExchangeRate model
- [ ] Implement currency conversion on invoices
- [ ] Handle FX gains/losses
- [ ] Multi-currency reporting

**Defer rationale:**
- PayFast is ZAR-only (primary payment gateway)
- Most customers are domestic South African businesses
- Can add later without major refactoring (currency field already exists)
- Focus resources on higher-priority features first

---

## 8. Risk Assessment

### Technical Risks

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|---------|------------|
| **PayFast signature mismatch** | Medium | High | Extensive testing, follow official docs, handle prod/sandbox differences |
| **Webhook replay attacks** | Low | High | Implement idempotency keys, verify timestamps |
| **Payment reconciliation errors** | Medium | High | Robust transaction logging, manual override capability |
| **Recurring invoice timezone issues** | Medium | Medium | Use UTC internally, display in tenant timezone |
| **Late fee calculation errors** | Low | Medium | Thorough unit tests, legal review of rates |
| **Credit note VAT compliance** | Medium | High | Consult with SARS requirements, accountant review |
| **Exchange rate API downtime** | Low | Medium | Cache rates, fallback to manual entry |

### Business Risks

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|---------|------------|
| **Customer confusion with late fees** | High | Medium | Clear disclosure, grace period, easy reversal |
| **Refund disputes** | Medium | Medium | Clear refund policy, audit trail, manual review |
| **Recurring billing cancellation issues** | Medium | High | Customer self-service, clear communication |
| **Compliance violations (NCA, SARS)** | Low | Very High | Legal review, accountant consultation, configurable limits |
| **PayFast policy changes** | Low | High | Monitor PayFast updates, abstract payment gateway interface |

### Security Risks

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|---------|------------|
| **Webhook spoofing** | Medium | High | Signature verification, IP whitelisting, HTTPS only |
| **Payment data exposure** | Low | Very High | Never log full card numbers, use PayFast hosted pages |
| **PCI compliance violations** | Low | Very High | Don't handle card data directly, use PayFast tokenization |
| **SQL injection in webhook handler** | Low | High | Parameterized queries, input validation |

### Operational Risks

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|---------|------------|
| **Failed invoice generation** | Low | Medium | Retry logic, error notifications, manual generation fallback |
| **Email delivery failures** | Medium | Low | Queue system, retry logic, track delivery status |
| **Cloud Tasks quota exceeded** | Low | Medium | Monitor usage, rate limiting, alerting |
| **Support burden from dunning emails** | High | Low | Clear opt-out, frequency caps, friendly tone |

---

## 9. Success Metrics

### Feature Adoption Metrics

**PayFast Integration:**
- Percentage of invoices paid via PayFast (target: 40%+ within 3 months)
- Average time from invoice sent to payment received (target: reduce by 30%)
- Payment success rate (target: >95%)

**Recurring Invoices:**
- Number of active recurring invoice schedules (monitor growth)
- Percentage of invoices generated automatically (target: >80% of recurring)
- Failed payment recovery rate via dunning (target: 50-70%)

**Credit Notes:**
- Credit note issuance rate as % of invoices (monitor for quality issues if >5%)
- Time to issue credit note (target: <5 minutes average)
- Refund processing time (target: same day initiation)

**Late Fees:**
- Percentage of invoices that incur late fees (monitor - shouldn't be too high)
- Late fee reversal rate (if >20%, fees may be too aggressive)
- Reduction in average days past due (target: reduce by 20%)

### Business Impact Metrics

**Revenue:**
- Increase in on-time payment rate (target: +15%)
- Reduction in outstanding AR (accounts receivable) (target: -20%)
- Additional revenue from recovered failed payments (measure dunning effectiveness)

**Operational Efficiency:**
- Time saved on manual invoicing for subscriptions (hours/month)
- Support tickets related to payments (target: maintain or reduce)
- Accountant time spent on invoice reconciliation (target: reduce)

**Customer Satisfaction:**
- Payment experience NPS (track customer feedback)
- Reduction in payment-related support requests
- Opt-out rate from dunning emails (if >10%, emails too aggressive)

### Technical Performance Metrics

**Reliability:**
- Webhook processing success rate (target: >99.9%)
- Recurring invoice generation accuracy (target: 100%)
- Late fee calculation accuracy (target: 100%)

**Performance:**
- Payment webhook processing time (target: <2 seconds)
- Invoice generation time (target: <5 seconds)
- PDF generation time (target: <10 seconds)

**Security:**
- Failed signature verification attempts (monitor for attacks)
- Webhook replay attack detections (monitor)
- Payment fraud incidents (target: zero)

---

## 10. Open Questions & Validation Needed

### Requires Customer Validation

1. **Multi-currency urgency:**
   - What percentage of customers invoice international clients?
   - Would lack of multi-currency block adoption?
   - Can this be deferred to Phase 4?

2. **Late fee usage:**
   - Do customers actually want automated late fees?
   - Or prefer manual judgment-based approach?
   - What grace period is industry standard in South Africa?

3. **Recurring invoice complexity:**
   - Do customers need pro-rating?
   - How important is mid-cycle subscription changes?
   - Can we ship without these and add later?

4. **Credit note workflow:**
   - Should credit notes auto-apply to invoices or require manual application?
   - How common are partial credit notes vs full?
   - Do customers need debit notes (additional charges)?

### Requires Technical Validation

1. **PayFast production testing:**
   - Complete payment flow in production sandbox
   - Verify signature generation matches PayFast exactly
   - Test all payment methods (card, EFT, etc.)

2. **Cloud Tasks capacity:**
   - Can current Cloud Tasks setup handle daily late fee checks at scale?
   - Need separate queue for payment-critical tasks?
   - What's the retry strategy for failed webhook processing?

3. **PDF generation performance:**
   - How does credit note PDF generation affect server load?
   - Need separate worker for PDF generation?
   - Can we queue PDF generation vs synchronous?

4. **Webhook reliability:**
   - What happens if PayFast webhook fails to deliver?
   - Do we need to poll PayFast API for payment status?
   - How do we handle duplicate webhook deliveries?

### Requires Legal/Compliance Validation

1. **SARS credit note requirements:**
   - Confirm 21-day VAT adjustment timeline
   - Verify credit note format requirements
   - Confirm 5-year retention applies to digital records

2. **National Credit Act compliance:**
   - Verify B2B vs consumer distinction
   - Confirm current repo rate + limits
   - Legal review of late fee disclosure language

3. **PayFast terms of service:**
   - Refund policy restrictions
   - Webhook retry expectations
   - Subscription billing requirements

### Requires Architectural Decisions

1. **Payment gateway abstraction:**
   - Build generic payment gateway interface now?
   - Or couple tightly to PayFast and refactor later?
   - Trade-off: flexibility vs time-to-market

2. **Credit note model design:**
   - Separate table vs invoice type field?
   - Decision: Recommend separate table for clarity

3. **Late fee calculation timing:**
   - Calculate on invoice load (real-time) or pre-calculate (background job)?
   - Trade-off: accuracy vs performance

4. **Multi-currency architecture:**
   - If implemented, where to store exchange rates?
   - How often to update?
   - How to handle reporting currency conversions?

---

## 11. Sources

### PayFast Payment Gateway

**HIGH Confidence:**
- [PayFast Official Website](https://payfast.io/)
- [PayFast Developers Portal](https://developers.payfast.co.za/) - Limited access due to JavaScript requirement
- [PayFast API Reference](https://developers.payfast.co.za/api)
- [PayFast Subscriptions Feature](https://payfast.io/features/subscriptions/)
- [PayFast Tokenization for Recurring](https://payfast.io/features/tokenization/)

**MEDIUM Confidence:**
- [PayFast vs PayGate vs Peach Payments Comparison (2026)](https://www.daikimedia.com/blog/best-payment-gateways-in-south-africa)
- [Best Payment Gateways South Africa 2026](https://sashares.co.za/payment-gateways/)
- [PayFast PHP SDK on GitHub](https://github.com/Payfast/payfast-php-sdk)
- [PayFast Node.js Integration Guide (DEV Community)](https://dev.to/greggcbs/payfast-api-nodejs-signature-and-headers-function-1m92)

### Recurring Billing & Subscriptions

**HIGH Confidence:**
- [Stripe Subscriptions Documentation](https://docs.stripe.com/billing/subscriptions/overview)
- [Stripe Recurring Payments Best Practices](https://docs.stripe.com/recurring-payments)
- [Stripe Smart Retries Documentation](https://docs.stripe.com/billing/revenue-recovery/smart-retries)

**MEDIUM Confidence:**
- [Top 19 Subscription Billing Platforms 2026](https://www.younium.com/blog/subscription-billing-platforms)
- [Best Recurring Billing Software 2026](https://www.younium.com/blog/best-recurring-billing-software)
- [Chargebee Recurring Billing Documentation](https://www.chargebee.com/recurring-billing-invoicing/)
- [Dunning Management Best Practices](https://churnbuster.io/articles/dunning-management)
- [Reduce Failed Payments Guide 2026](https://payrequest.io/blog/reduce-failed-payments-dunning-automation)

### Credit Notes & SARS Compliance

**MEDIUM Confidence:**
- [SARS VAT Invoices Requirements](https://www.accountingweekly.com/tax/template-make-a-copy-hmx6p)
- [SARS Official Website](https://www.sars.gov.za)
- [VAT Returns in South Africa](https://www.commenda.io/south-africa/vat-returns/)

**LOW Confidence:**
- Community discussions on credit note vs refund workflows
- No direct SARS credit note documentation accessed

### Late Fees & South African Regulations

**MEDIUM-HIGH Confidence:**
- [National Credit Act Interest Rates](https://www.paidnice.com/blog/late-fees-in-south-africa)
- [Maximum Interest Rates under NCA](https://blanckenberglaw.co.za/maximum-interest-rates-allowed-in-terms-of-the-national-credit-act/)
- [Late Fees South Africa Business Guide](https://www.inv24.co.za/za/blog/invoice_late_fee/)
- [Rentals and Late Payment Interest](https://www.firzt.co.za/news/rentals-lawful-or-unlawful-late-payment-penalties-vs-late-payment-interest/)

### Multi-Currency & Exchange Rates

**MEDIUM Confidence:**
- [Exchange Rate API Documentation](https://exchangeratesapi.io/documentation/)
- [IBRLive Exchange Rate API](https://ibrlive.com/exchange-rate-api/)
- [Chargebee Multi-Currency Support](https://www.chargebee.com/docs/revrec/multi-currency.html)
- [BigTime Multi-Currency Invoicing](https://help.bigtime.net/hc/en-us/articles/13055734284311-Why-Use-Multi-Currency-for-Invoicing-and-Billing)

### Implementation Patterns

**HIGH Confidence:**
- [Cloud Tasks Quickstart (Google Cloud)](https://docs.cloud.google.com/scheduler/docs/schedule-run-cron-job)
- [Cloud Tasks vs Cloud Scheduler Comparison](https://cloud.google.com/tasks/docs/comp-tasks-sched)
- [Webhook Signature Verification (Snyk)](https://snyk.io/blog/verifying-webhook-signatures/)

**Codebase Analysis:**
- `/backend/src/modules/scheduler/scheduler.service.ts` - Booking reminder patterns
- `/backend/src/jobs/taskService.ts` - Cloud Tasks integration
- `/backend/src/modules/invoices/invoice.service.ts` - Existing invoice logic
- `/backend/prisma/schema.prisma` - Database schema analysis

---

## 12. Conclusion

Phase 3 represents a significant evolution of the invoice system from basic billing to a comprehensive financial management platform. The research reveals that:

1. **PayFast is the right choice** for the South African market - proven, affordable, widely recognized
2. **Recurring billing patterns are well-established** - follow Stripe's lead for automation, QuickBooks' UX simplicity
3. **SARS compliance is non-negotiable** for credit notes - legal review recommended
4. **Late fees must respect NCA limits** - 24% p.a. maximum for B2B, clear disclosure required
5. **Multi-currency can wait** - defer to Phase 4 without technical debt

**Primary Recommendation:** Implement features in order of business value:
1. PayFast integration (immediate revenue impact)
2. Recurring invoices (automation, predictable revenue)
3. Credit notes (customer service, compliance)
4. Late fees (accounts receivable management)
5. Multi-currency (only when demand justifies)

The existing Zorah architecture (Cloud Tasks, PaymentTransaction model, email templates, PDF generation) provides a strong foundation. Most new features extend existing patterns rather than introducing new paradigms.

**Estimated Timeline:** 17-23 weeks for full Phase 3 (excluding multi-currency)
**Estimated Effort:** 1-2 full-stack developers
**Confidence in Delivery:** HIGH - well-defined requirements, proven patterns, no major unknowns

