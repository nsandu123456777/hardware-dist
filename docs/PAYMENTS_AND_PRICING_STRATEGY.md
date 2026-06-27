# Payments and Pricing Strategy

> **Document Version:** 1.0
> **Created:** 2026-01-15
> **Last Updated:** 2026-01-15
> **Status:** Planning → Implementation

This document covers the complete payments and pricing strategy for Zorah CRM, including PayFast integration, dynamic pricing enhancements, and the quote-to-invoice-to-payment flow.

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [PayFast Integration](#payfast-integration)
3. [Dynamic Pricing Enhancements](#dynamic-pricing-enhancements)
4. [Quote → Invoice → Payment Flow](#quote--invoice--payment-flow)
5. [Implementation Phases](#implementation-phases)
6. [Database Schema Changes](#database-schema-changes)
7. [API Endpoints](#api-endpoints)
8. [Security Considerations](#security-considerations)

---

## Executive Summary

### Goals

1. **Enable payments** - Allow tenants to accept payments via PayFast (SA priority)
2. **Enhance pricing flexibility** - Support B2C pricing patterns (volume tiers, promotions)
3. **Complete sales cycle** - Quote → Invoice → Payment → Accounting integration

### Key Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Payment Provider | PayFast (launch) | Zero monthly fees, full SA payment methods |
| Architecture | Abstraction layer | Future Stripe/Peach support |
| Invoice Model | Separate from Quote | Immutable after creation, different lifecycle |
| Pricing Enhancements | Quantity tiers + Promotions | Highest B2C impact |

---

## PayFast Integration

### Overview

PayFast is a South African payment gateway supporting:
- Credit/Debit Cards (Visa, Mastercard, Amex, Diners)
- Instant EFT (all major SA banks)
- Snapscan, Zapper, Mobicred
- Recurring payments via tokenization

### How PayFast Works

```
┌─────────────────────────────────────────────────────────────────┐
│                    PAYFAST PAYMENT FLOW                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  1. Customer clicks "Pay Now" on quote/invoice                  │
│              ↓                                                   │
│  2. Zorah generates PayFast payment request:                    │
│     - merchant_id, merchant_key                                 │
│     - amount (from calculatedPrice/quote.total)                 │
│     - item_name ("Invoice INV-2026-0001")                       │
│     - custom_str1-5 (invoiceId, tenantId, contactId, etc.)     │
│     - notify_url (ITN webhook)                                  │
│     - return_url, cancel_url                                    │
│              ↓                                                   │
│  3. Customer redirected to PayFast (or onsite modal)           │
│              ↓                                                   │
│  4. Customer completes payment                                  │
│              ↓                                                   │
│  5. PayFast sends ITN (Instant Transaction Notification)       │
│     POST /api/webhooks/payfast                                  │
│              ↓                                                   │
│  6. Webhook handler:                                            │
│     a. Validates signature using tenant's passphrase            │
│     b. Verifies payment amount matches invoice                  │
│     c. Creates PaymentTransaction record                        │
│     d. Updates Invoice.status = 'paid'                          │
│     e. Updates related Booking/Deal if applicable               │
│     f. Sends confirmation email                                 │
│     g. Creates activity in timeline                             │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Multi-Tenant Payment Configuration

Each tenant connects their own PayFast account:

```
Settings → Integrations → Payments

┌─────────────────────────────────────────────────────────────────┐
│  Payment Gateway                                                 │
│                                                                  │
│  Provider: [PayFast ▼]                                          │
│                                                                  │
│  Merchant ID: [10012345        ]                                │
│  Merchant Key: [abcd1234efgh5678]                               │
│  Passphrase: [••••••••••••••••••]                               │
│                                                                  │
│  Mode: ○ Sandbox (Testing)  ● Live (Production)                 │
│                                                                  │
│  [Test Connection]  [Save]                                      │
└─────────────────────────────────────────────────────────────────┘
```

### PayFast Webhook Security

The ITN webhook must:
1. Validate request comes from PayFast IP ranges
2. Verify signature using tenant's passphrase
3. Confirm payment amount matches expected amount
4. Check payment_status is COMPLETE
5. Prevent replay attacks (check pf_payment_id uniqueness)

```typescript
// Signature validation
const validateSignature = (data: PayFastITN, passphrase: string): boolean => {
  const orderedParams = [
    'm_payment_id', 'pf_payment_id', 'payment_status', 'item_name',
    'item_description', 'amount_gross', 'amount_fee', 'amount_net',
    'custom_str1', 'custom_str2', 'custom_str3', 'custom_str4', 'custom_str5',
    'custom_int1', 'custom_int2', 'custom_int3', 'custom_int4', 'custom_int5',
    'name_first', 'name_last', 'email_address', 'merchant_id'
  ];

  let paramString = orderedParams
    .filter(key => data[key] !== undefined && data[key] !== '')
    .map(key => `${key}=${encodeURIComponent(data[key])}`)
    .join('&');

  if (passphrase) {
    paramString += `&passphrase=${encodeURIComponent(passphrase)}`;
  }

  const calculatedSignature = crypto.createHash('md5')
    .update(paramString)
    .digest('hex');

  return calculatedSignature === data.signature;
};
```

### PayFast IP Whitelist

```typescript
const PAYFAST_IPS = [
  '197.97.145.144/28',   // 197.97.145.144 - 197.97.145.159
  '41.74.179.192/27',    // 41.74.179.192 - 41.74.179.223
  '102.216.36.0/24',     // 102.216.36.0 - 102.216.36.255
];
```

### Tokenization for Recurring Payments

For subscriptions and future charges:

```
1. First payment includes: subscription_type=1 (tokenization request)
2. PayFast returns token in ITN
3. Store token in CustomerPaymentToken
4. Future charges via: POST /eng/recurring/process
   Body: { token, amount, item_name, m_payment_id }
```

---

## Dynamic Pricing Enhancements

### Current Formula

```
(Base × Quantity × Modifiers) + Per-Unit Costs + Add-Ons - Discounts + Percentages
```

**Current Impact Types:**
| Type | Behavior | Example |
|------|----------|---------|
| `modifier` | Multiplies base price | 1.5× for premium tier |
| `per_unit_cost` | Added per quantity unit | R50/guard/hour |
| `addon` | Fixed one-time addition | R500 equipment fee |
| `discount` | Percentage off subtotal | 10% early bird |
| `percentage` | Percentage added to target | 25% overtime surcharge |

### Gap Analysis: B2B vs B2C

| Pattern | Current Support | With Enhancements |
|---------|----------------|-------------------|
| Hourly services | ✅ Excellent | ✅ |
| Tiered pricing (select) | ✅ Excellent | ✅ |
| Usage-based | ✅ Excellent | ✅ |
| Project quotations | ✅ Excellent | ✅ |
| Volume discounts (manual) | ⚠️ Clunky | ✅ Automatic |
| Quantity tier pricing | ❌ Not supported | ✅ Supported |
| Promotional codes | ❌ Not supported | ✅ Supported |
| Group discounts (>=) | ⚠️ Limited conditions | ✅ Full operators |
| Member pricing | ⚠️ Manual selection | ⚠️ (future: auto) |
| Time-based pricing | ❌ Not supported | ❌ (future phase) |

### Enhancement 1: Quantity Tier Pricing

**Problem:** Price per unit should decrease at higher quantities.

**Solution:** Add `quantityTiers` to Product model.

```typescript
// Example: Bulk t-shirt pricing
quantityTiers: [
  { minQty: 1, maxQty: 9, unitPrice: 150 },
  { minQty: 10, maxQty: 49, unitPrice: 130 },
  { minQty: 50, maxQty: 99, unitPrice: 110 },
  { minQty: 100, maxQty: null, unitPrice: 95 }  // null = unlimited
]

// Calculation for qty=75:
// Tier found: 50-99 at R110/unit
// Total: 75 × R110 = R8,250
```

**Display Mode Options:**
- `per_unit` - Each unit at tier price (above example)
- `graduated` - Each tier priced separately (first 9 at R150, next 40 at R130, etc.)

### Enhancement 2: Promotion/Coupon System

**Problem:** No time-limited discounts or promotional codes.

**Solution:** Separate Promotion model with code validation.

```typescript
// Example promotions
{
  code: 'SUMMER20',
  type: 'percentage',
  value: 20,
  minPurchase: 500,
  maxDiscount: 1000,  // Cap at R1000 off
  startsAt: '2026-01-01',
  endsAt: '2026-01-31',
  usageLimit: 100,
  productIds: []  // Empty = all products
}

{
  code: 'FLAT100',
  type: 'fixed_amount',
  value: 100,
  minPurchase: 300,
  startsAt: '2026-01-01',
  endsAt: null,  // No expiry
  usageLimit: null  // Unlimited
}
```

### Enhancement 3: Enhanced Condition Operators

**Problem:** Conditions only support `equals`, not comparisons.

**Solution:** Expand condition operators.

```typescript
// Current (limited)
conditions: {
  showIf: { variableName: 'tier', equals: 'premium' }
}

// Enhanced
conditions: {
  showIf: {
    variableName: 'quantity',
    operator: 'gte',  // >=
    value: 10
  }
}

// Supported operators:
// equals, not_equals, gt, gte, lt, lte, in, not_in
```

### Enhancement 4: User Context (Future Phase)

**Problem:** Pricing doesn't consider user attributes (membership, region).

**Solution:** Pass user context to calculator.

```typescript
// Future implementation
calculate(product, quantity, variables, {
  userContext: {
    isMember: true,
    memberTier: 'gold',
    region: 'gauteng',
    lifetimeSpend: 50000
  }
})
```

---

## Quote → Invoice → Payment Flow

### Document Lifecycle

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        DOCUMENT LIFECYCLE                                │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  QUOTE                           INVOICE                                 │
│  ┌─────────────┐                ┌─────────────┐                         │
│  │   Draft     │                │   Draft     │                         │
│  │   Sent      │  ──convert──►  │   Sent      │                         │
│  │   Viewed    │                │   Viewed    │                         │
│  │   Accepted  │                │   Paid ✓    │                         │
│  │   Rejected  │                │   Overdue   │                         │
│  │   Expired   │                │   Cancelled │                         │
│  └─────────────┘                └─────────────┘                         │
│                                        │                                 │
│                                        ▼                                 │
│                              ┌─────────────────┐                        │
│                              │    PAYMENT      │                        │
│                              │   TRANSACTION   │                        │
│                              │  (PayFast ITN)  │                        │
│                              └─────────────────┘                        │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### Quote vs Invoice

| Aspect | Quote | Invoice |
|--------|-------|---------|
| **Purpose** | Proposal, negotiation | Payment request |
| **Can be rejected** | ✅ Yes | ❌ No (only cancelled) |
| **Can be edited** | ✅ Until accepted | ❌ Never (immutable) |
| **Has due date** | ❌ validUntil is optional | ✅ Required |
| **Triggers payment** | ❌ Accept doesn't mean pay | ✅ Yes |
| **Has payment link** | Optional (deposit) | ✅ Always |

### Payment Entry Points

1. **Pay on Quote Page (Pre-acceptance)**
   - Customer views quote → "Accept & Pay" → PayFast → Quote accepted + Invoice created + Payment recorded

2. **Pay on Invoice (Post-acceptance)**
   - Quote accepted → Invoice created → Customer pays via invoice page

3. **Pay on Booking (Scheduler)**
   - Paid appointment → Payment required before confirmation → PayFast

### Deposit Handling

```
MeetingType Configuration:
├── paymentRequired: true
├── depositType: "percentage"  // or "fixed"
├── depositAmount: 50  // 50% deposit

Booking Created:
├── calculatedPrice: R2,000
├── depositAmount: R1,000 (50%)
├── paymentStatus: "pending"

Payment Options:
┌─────────────────────────────────────────────┐
│  Pay Now                                     │
│  ○ Pay deposit (R1,000) - secure your spot  │
│  ○ Pay in full (R2,000) - 5% discount       │
└─────────────────────────────────────────────┘
```

---

## Implementation Phases

### Phase 1: Pricing Enhancements ✅ COMPLETE

**Status:** Completed 2026-01-15

**Implemented:**
- [x] Quantity tier pricing in Product model
- [x] Promotion/coupon system (full CRUD + validation)
- [x] Enhanced condition operators (gt, gte, lt, lte, in, not_in)
- [x] Update rate calculator service
- [x] Frontend UI (QuantityTierEditor, Promotions page, PromotionDialog)
- [x] Product scope selector in promotions

**Files Changed:** See `docs/PRICING_ENHANCEMENTS_IMPLEMENTATION.md` for complete list.

---

### Phase 2A: Invoice System ← CURRENT PHASE

**Status:** Design Complete, Implementation Pending

**Scope:**
- [ ] TenantBillingSettings model (VAT, banking, invoice numbering config)
- [ ] Rename QuoteTemplate → DocumentTemplate (shared templates)
- [ ] Invoice, InvoiceLineItem, InvoiceRecipient models
- [ ] PaymentTransaction model (manual recording now, PayFast later)
- [ ] Bidirectional Quote ↔ Invoice link
- [ ] Invoice module (schema, service, controller, routes)
- [ ] Quote → Invoice conversion
- [ ] Booking → Invoice generation
- [ ] Invoice PDF generation
- [ ] Public invoice page with token access
- [ ] Invoice email sending
- [ ] Overdue detection cron job
- [ ] Tenant billing settings UI

**Key Design Decisions (2026-01-15):**

See [Phase 2A Detailed Design](#phase-2a-detailed-design) section below for complete specifications.

**Files to Change:**
```
backend/
├── prisma/schema.prisma           # Add TenantBillingSettings, Invoice, InvoiceLineItem,
│                                  # InvoiceRecipient, PaymentTransaction, rename QuoteTemplate
├── src/modules/invoices/          # NEW module
│   ├── invoice.schema.ts
│   ├── invoice.service.ts
│   ├── invoice.controller.ts
│   └── invoice.routes.ts
├── src/modules/tenant-billing/    # NEW module
│   ├── tenant-billing.schema.ts
│   ├── tenant-billing.service.ts
│   ├── tenant-billing.controller.ts
│   └── tenant-billing.routes.ts
├── src/services/pdf.service.ts    # Extend for invoice PDF
├── src/modules/quotes/            # Add invoiceId relation
├── src/jobs/                      # Overdue detection cron

frontend/
├── src/pages/Invoices/            # NEW
│   ├── Invoices.tsx
│   ├── InvoiceDetail.tsx
│   └── InvoiceBuilder.tsx
├── src/pages/public/PublicInvoicePage.tsx
├── src/pages/Settings/BillingSettings.tsx  # NEW
├── src/types/api.ts               # Invoice types
├── src/hooks/api/useInvoices.ts   # NEW
```

---

### Phase 2B: PayFast Integration

**Scope:**
- [ ] Payment provider configuration (per-tenant)
- [ ] PayFast provider service
- [ ] Payment link generation
- [ ] ITN webhook handler
- [ ] Payment transaction tracking
- [ ] Booking payment flow
- [ ] Quote/Invoice payment flow

**Files to Change:**
```
backend/
├── prisma/schema.prisma           # PaymentProvider, PaymentTransaction
├── src/modules/payments/          # NEW module
│   ├── payment.schema.ts
│   ├── payment.service.ts
│   ├── payment.controller.ts
│   ├── payment.routes.ts
│   └── providers/
│       └── payfast.provider.ts
├── src/modules/webhooks/
│   └── payfast.webhook.ts

frontend/
├── src/pages/Settings/PaymentSettings.tsx
├── src/pages/public/PublicQuotePage.tsx  # Add payment
├── src/pages/public/PublicInvoicePage.tsx  # Add payment
├── src/pages/public/PublicBookingPage.tsx  # Add payment
```

**Estimated Effort:** 4-5 days

### Phase 4: Advanced Features (Future)

**Scope:**
- [ ] User context in pricing (membership, region)
- [ ] Time-based pricing rules
- [ ] Stripe integration (international)
- [ ] Recurring subscription management
- [ ] Payment receipts and accounting export
- [ ] Refund handling

**Estimated Effort:** 2-3 weeks

---

## Database Schema Changes

### Phase 1: Pricing Enhancements

```prisma
// Add to Product model
model Product {
  // ... existing fields

  // Quantity tier pricing (optional)
  // Overrides basePrice when quantity falls within a tier
  quantityTiers     Json?     @map("quantity_tiers")
  // Format: [{ minQty, maxQty, unitPrice, label? }]

  // Tier display mode
  quantityTierMode  String?   @map("quantity_tier_mode")  // 'per_unit' | 'graduated'
}

// New: Promotion model
model Promotion {
  id              String          @id @default(uuid())
  tenantId        String          @map("tenant_id")
  code            String          // Uppercase, unique per tenant
  name            String          // Display name
  description     String?

  // Discount configuration
  type            PromotionType
  value           Decimal         @db.Decimal(15, 2)  // Amount or percentage

  // Constraints
  minPurchase     Decimal?        @map("min_purchase") @db.Decimal(15, 2)
  maxDiscount     Decimal?        @map("max_discount") @db.Decimal(15, 2)

  // Validity
  startsAt        DateTime        @map("starts_at")
  endsAt          DateTime?       @map("ends_at")

  // Usage limits
  usageLimit      Int?            @map("usage_limit")
  usageCount      Int             @default(0) @map("usage_count")
  perCustomerLimit Int?           @map("per_customer_limit")

  // Scope
  productIds      String[]        @map("product_ids")  // Empty = all products

  // Status
  isActive        Boolean         @default(true) @map("is_active")

  // Audit
  createdBy       String          @map("created_by")
  createdAt       DateTime        @default(now()) @map("created_at")
  updatedAt       DateTime        @updatedAt @map("updated_at")

  // Relations
  tenant          Tenant          @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  usages          PromotionUsage[]

  @@unique([tenantId, code])
  @@index([tenantId])
  @@index([tenantId, isActive])
  @@index([code])
  @@map("promotions")
}

model PromotionUsage {
  id              String      @id @default(uuid())
  promotionId     String      @map("promotion_id")
  tenantId        String      @map("tenant_id")
  contactId       String?     @map("contact_id")
  quoteId         String?     @map("quote_id")
  invoiceId       String?     @map("invoice_id")
  bookingId       String?     @map("booking_id")
  discountAmount  Decimal     @map("discount_amount") @db.Decimal(15, 2)
  usedAt          DateTime    @default(now()) @map("used_at")

  promotion       Promotion   @relation(fields: [promotionId], references: [id], onDelete: Cascade)

  @@index([promotionId])
  @@index([tenantId, contactId])
  @@map("promotion_usages")
}

enum PromotionType {
  percentage      // X% off
  fixed_amount    // RX off
  // Future: buy_x_get_y, free_shipping
}
```

### Phase 2: Invoice System

```prisma
model Invoice {
  id                   String           @id @default(uuid())
  tenantId             String           @map("tenant_id")
  invoiceNumber        String           @map("invoice_number")

  // Source reference
  quoteId              String?          @unique @map("quote_id")
  bookingId            String?          @unique @map("booking_id")
  dealId               String?          @map("deal_id")

  // Customer
  companyId            String?          @map("company_id")
  contactId            String?          @map("contact_id")

  // Status
  status               InvoiceStatus    @default(draft)

  // Dates
  issueDate            DateTime         @default(now()) @map("issue_date")
  dueDate              DateTime         @map("due_date")
  paidAt               DateTime?        @map("paid_at")

  // Amounts (immutable after creation)
  subtotal             Decimal          @db.Decimal(15, 2)
  taxAmount            Decimal          @map("tax_amount") @db.Decimal(15, 2)
  discount             Decimal          @default(0) @db.Decimal(15, 2)
  total                Decimal          @db.Decimal(15, 2)
  amountPaid           Decimal          @default(0) @map("amount_paid") @db.Decimal(15, 2)
  amountDue            Decimal          @map("amount_due") @db.Decimal(15, 2)
  currency             String           @default("ZAR")

  // Content
  notes                String?
  terms                String?

  // Public access
  publicToken          String?          @unique @map("public_token")
  publicTokenExpiresAt DateTime?        @map("public_token_expires_at")

  // PDF
  pdfKey               String?          @map("pdf_key")
  pdfGeneratedAt       DateTime?        @map("pdf_generated_at")

  // Audit
  ownerId              String           @map("owner_id")
  createdBy            String           @map("created_by")
  createdAt            DateTime         @default(now()) @map("created_at")
  updatedAt            DateTime         @updatedAt @map("updated_at")

  // Relations
  tenant               Tenant           @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  quote                Quote?           @relation(fields: [quoteId], references: [id])
  booking              Booking?         @relation(fields: [bookingId], references: [id])
  deal                 Deal?            @relation(fields: [dealId], references: [id])
  company              Company?         @relation(fields: [companyId], references: [id])
  contact              Contact?         @relation(fields: [contactId], references: [id])
  lineItems            InvoiceLineItem[]
  payments             PaymentTransaction[]

  @@unique([tenantId, invoiceNumber])
  @@index([tenantId])
  @@index([tenantId, status])
  @@index([tenantId, dueDate])
  @@map("invoices")
}

model InvoiceLineItem {
  id                String    @id @default(uuid())
  invoiceId         String    @map("invoice_id")
  productId         String?   @map("product_id")
  description       String
  quantity          Decimal   @default(1) @db.Decimal(15, 2)
  unitPrice         Decimal   @map("unit_price") @db.Decimal(15, 2)
  discount          Decimal   @default(0) @db.Decimal(15, 2)
  taxRate           Decimal   @default(15) @map("tax_rate") @db.Decimal(5, 2)
  total             Decimal   @db.Decimal(15, 2)
  sortOrder         Int       @default(0) @map("sort_order")

  // Snapshot of dynamic pricing at time of invoice
  variableValues    Json?     @map("variable_values")
  calculationBreakdown Json?  @map("calculation_breakdown")

  invoice           Invoice   @relation(fields: [invoiceId], references: [id], onDelete: Cascade)
  product           Product?  @relation(fields: [productId], references: [id], onDelete: SetNull)

  @@index([invoiceId])
  @@map("invoice_line_items")
}

enum InvoiceStatus {
  draft
  sent
  viewed
  paid
  partially_paid
  overdue
  cancelled
  refunded
}
```

### Phase 3: Payment System

```prisma
model PaymentProvider {
  id              String          @id @default(uuid())
  tenantId        String          @map("tenant_id")
  provider        PaymentProviderType

  // Credentials (encrypted)
  merchantId      String          @map("merchant_id")
  merchantKey     String          @map("merchant_key")
  passphrase      String?

  // Configuration
  isLive          Boolean         @default(false) @map("is_live")
  isDefault       Boolean         @default(false) @map("is_default")
  isActive        Boolean         @default(true) @map("is_active")

  // Audit
  createdAt       DateTime        @default(now()) @map("created_at")
  updatedAt       DateTime        @updatedAt @map("updated_at")

  tenant          Tenant          @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  transactions    PaymentTransaction[]
  tokens          CustomerPaymentToken[]

  @@unique([tenantId, provider])
  @@index([tenantId])
  @@map("payment_providers")
}

model PaymentTransaction {
  id                String              @id @default(uuid())
  tenantId          String              @map("tenant_id")
  providerId        String              @map("provider_id")

  // External reference
  externalId        String              @map("external_id")  // pf_payment_id
  merchantPaymentId String?             @map("merchant_payment_id")  // m_payment_id

  // Type and status
  type              PaymentTransactionType
  status            PaymentTransactionStatus

  // Amounts
  grossAmount       Decimal             @map("gross_amount") @db.Decimal(15, 2)
  feeAmount         Decimal             @default(0) @map("fee_amount") @db.Decimal(15, 2)
  netAmount         Decimal             @map("net_amount") @db.Decimal(15, 2)
  currency          String              @default("ZAR")

  // Links to what was paid for
  invoiceId         String?             @map("invoice_id")
  quoteId           String?             @map("quote_id")
  bookingId         String?             @map("booking_id")
  contactId         String?             @map("contact_id")

  // Customer info from payment
  customerEmail     String?             @map("customer_email")
  customerName      String?             @map("customer_name")

  // Raw webhook data for debugging
  webhookPayload    Json?               @map("webhook_payload")

  // Timestamps
  paidAt            DateTime?           @map("paid_at")
  createdAt         DateTime            @default(now()) @map("created_at")
  updatedAt         DateTime            @updatedAt @map("updated_at")

  // Relations
  tenant            Tenant              @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  provider          PaymentProvider     @relation(fields: [providerId], references: [id])
  invoice           Invoice?            @relation(fields: [invoiceId], references: [id])

  @@unique([providerId, externalId])
  @@index([tenantId])
  @@index([tenantId, status])
  @@index([invoiceId])
  @@index([bookingId])
  @@map("payment_transactions")
}

model CustomerPaymentToken {
  id              String          @id @default(uuid())
  tenantId        String          @map("tenant_id")
  providerId      String          @map("provider_id")
  contactId       String          @map("contact_id")

  // Token info
  token           String          // Encrypted
  lastFour        String?         @map("last_four")
  cardBrand       String?         @map("card_brand")
  expiryMonth     Int?            @map("expiry_month")
  expiryYear      Int?            @map("expiry_year")

  // Status
  isDefault       Boolean         @default(false) @map("is_default")
  isActive        Boolean         @default(true) @map("is_active")

  // Timestamps
  createdAt       DateTime        @default(now()) @map("created_at")
  updatedAt       DateTime        @updatedAt @map("updated_at")

  tenant          Tenant          @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  provider        PaymentProvider @relation(fields: [providerId], references: [id])
  contact         Contact         @relation(fields: [contactId], references: [id])

  @@index([tenantId])
  @@index([contactId])
  @@map("customer_payment_tokens")
}

enum PaymentProviderType {
  payfast
  stripe
  peach
}

enum PaymentTransactionType {
  one_time
  deposit
  balance
  subscription
  refund
}

enum PaymentTransactionStatus {
  pending
  processing
  completed
  failed
  cancelled
  refunded
}
```

---

## API Endpoints

### Phase 1: Pricing

```
# Products - Quantity Tiers
PUT    /api/products/:id/tiers              # Update quantity tiers
DELETE /api/products/:id/tiers              # Remove quantity tiers

# Promotions
GET    /api/promotions                      # List promotions
POST   /api/promotions                      # Create promotion
GET    /api/promotions/:id                  # Get promotion
PUT    /api/promotions/:id                  # Update promotion
DELETE /api/promotions/:id                  # Delete promotion
POST   /api/promotions/validate             # Validate promo code
GET    /api/promotions/:id/usage            # Get promotion usage stats
```

### Phase 2: Invoices

```
GET    /api/invoices                        # List invoices
POST   /api/invoices                        # Create invoice
GET    /api/invoices/:id                    # Get invoice
PUT    /api/invoices/:id                    # Update invoice (limited)
DELETE /api/invoices/:id                    # Delete invoice (draft only)
POST   /api/invoices/:id/send               # Send invoice
POST   /api/quotes/:id/convert-to-invoice   # Convert quote to invoice
GET    /api/invoices/:id/pdf                # Download PDF

# Public
GET    /api/public/invoices/:token          # Get invoice by token
POST   /api/public/invoices/:token/payment  # Create payment link
```

### Phase 3: Payments

```
# Provider configuration
GET    /api/payments/providers              # List configured providers
POST   /api/payments/providers              # Add provider
PUT    /api/payments/providers/:id          # Update provider
DELETE /api/payments/providers/:id          # Remove provider
POST   /api/payments/providers/:id/test     # Test connection

# Transactions
GET    /api/payments/transactions           # List transactions
GET    /api/payments/transactions/:id       # Get transaction

# Payment links
POST   /api/payments/link                   # Generate payment link
POST   /api/payments/charge-token           # Charge saved token

# Webhooks (public)
POST   /api/webhooks/payfast                # PayFast ITN
```

---

## Security Considerations

### Payment Provider Credentials

- **Encryption:** All credentials encrypted at rest using AES-256-GCM
- **Access:** Only accessible by tenant owner/admin
- **Display:** Masked in UI (show last 4 characters only)
- **Logging:** Never log credentials, even in debug mode

### Webhook Security

1. **IP Whitelisting:** Verify request comes from PayFast IP ranges
2. **Signature Validation:** Verify MD5 signature using passphrase
3. **Amount Verification:** Confirm amount matches expected invoice total
4. **Idempotency:** Check pf_payment_id hasn't been processed before
5. **Timing:** Process webhook within 30 seconds or PayFast retries

### PCI Compliance

- **No card data storage:** PayFast handles all card data
- **Tokenization:** Only store tokens, never card numbers
- **HTTPS only:** All payment-related endpoints require HTTPS
- **Audit logging:** Log all payment events (without sensitive data)

### POPIA Compliance

- **Consent:** Inform users payment data is processed
- **Retention:** Define retention period for payment records
- **Access:** Allow users to view their payment history
- **Deletion:** Handle data deletion requests appropriately

---

## Phase 2A Detailed Design

> **Design Finalized:** 2026-01-15
> **Status:** Ready for Implementation

This section contains the complete technical specification for the Invoice System, including all design decisions made during the planning phase.

### Design Decisions Summary

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Invoice Numbering | Configurable format per tenant | Different business needs |
| Quote-Invoice Link | Bidirectional with `@unique` | Audit trail, prevent duplicates |
| Partial Payments | Full PaymentTransaction model | Industry standard, future-proof |
| Credit Notes | **Deferred to Phase 3+** | Complexity, needs refund flows first |
| Banking Details | Separate `TenantBillingSettings` model | SRP, sensitive data isolation |
| Overdue Reminders | Configurable, OFF by default | Prevent surprise emails |
| Templates | Shared `DocumentTemplate` with type selector | DRY, better UX |

### Database Schema: TenantBillingSettings

```prisma
model TenantBillingSettings {
  id                        String   @id @default(uuid())
  tenantId                  String   @unique @map("tenant_id")

  // Legal/Tax Information
  vatNumber                 String?  @map("vat_number")
  companyRegistration       String?  @map("company_registration")
  taxExempt                 Boolean  @default(false) @map("tax_exempt")

  // Primary Bank Account
  bankName                  String?  @map("bank_name")
  bankAccountName           String?  @map("bank_account_name")
  bankAccountNumber         String?  @map("bank_account_number")
  bankBranchCode            String?  @map("bank_branch_code")
  bankSwiftCode             String?  @map("bank_swift_code")

  // Invoice Defaults
  defaultPaymentTermsDays   Int      @default(30) @map("default_payment_terms_days")
  defaultInvoiceNotes       String?  @map("default_invoice_notes")
  defaultPaymentInstructions String? @map("default_payment_instructions")

  // Invoice Numbering
  invoiceNumberPrefix       String   @default("INV") @map("invoice_number_prefix")
  invoiceNumberFormat       InvoiceNumberFormat @default(prefix_year_seq) @map("invoice_number_format")
  invoiceNumberPadding      Int      @default(4) @map("invoice_number_padding")
  nextInvoiceSequence       Int      @default(1) @map("next_invoice_sequence")

  // Overdue Settings
  overdueReminderEnabled    Boolean  @default(false) @map("overdue_reminder_enabled")
  overdueReminderDays       Int[]    @default([7, 14, 30]) @map("overdue_reminder_days")

  // Audit
  createdAt                 DateTime @default(now()) @map("created_at")
  updatedAt                 DateTime @updatedAt @map("updated_at")

  // Relations
  tenant                    Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  @@map("tenant_billing_settings")
}

enum InvoiceNumberFormat {
  prefix_year_seq   // INV-2026-0001
  prefix_seq        // INV-0001
  year_seq          // 2026-0001
  seq_only          // 0001
}
```

### Database Schema: DocumentTemplate (Renamed from QuoteTemplate)

```prisma
model DocumentTemplate {
  id                      String      @id @default(uuid())
  tenantId                String      @map("tenant_id")
  name                    String
  description             String?

  // Type control - which document types can use this template
  documentTypes           String[]    @default(["quote"]) @map("document_types")
  // Valid values: "quote", "invoice", or both

  // Shared settings
  isDefault               Boolean     @default(false) @map("is_default")
  isActive                Boolean     @default(true) @map("is_active")
  pdfLayout               PDFLayout   @default(standard) @map("pdf_layout")
  branding                Json        @default("{}")

  // Quote-specific defaults
  defaultValidityDays     Int?        @map("default_validity_days")

  // Invoice-specific defaults
  defaultPaymentTermsDays Int?        @map("default_payment_terms_days")
  showBankDetails         Boolean     @default(true) @map("show_bank_details")
  showVatNumber           Boolean     @default(true) @map("show_vat_number")

  // Shared defaults
  defaultCurrency         String      @default("ZAR") @map("default_currency")
  defaultTaxRate          Decimal     @default(15) @map("default_tax_rate") @db.Decimal(5, 2)
  defaultDiscount         Decimal     @default(0) @map("default_discount") @db.Decimal(15, 2)
  defaultTerms            String?     @map("default_terms")
  defaultNotes            String?     @map("default_notes")
  defaultLineItems        Json        @default("[]") @map("default_line_items")
  paymentInstructions     String?     @map("payment_instructions")

  // Usage tracking
  usageCount              Int         @default(0) @map("usage_count")

  // Audit
  createdBy               String      @map("created_by")
  createdAt               DateTime    @default(now()) @map("created_at")
  updatedAt               DateTime    @updatedAt @map("updated_at")

  // Relations
  creator                 User        @relation("DocumentTemplateCreator", fields: [createdBy], references: [id])
  tenant                  Tenant      @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  quotes                  Quote[]
  invoices                Invoice[]

  @@unique([tenantId, name])
  @@index([tenantId])
  @@index([tenantId, isDefault])
  @@map("document_templates")
}
```

### Database Schema: Invoice

```prisma
model Invoice {
  id                      String           @id @default(uuid())
  tenantId                String           @map("tenant_id")
  invoiceNumber           String           @map("invoice_number")

  // Source - Where did this invoice come from?
  quoteId                 String?          @unique @map("quote_id")
  bookingId               String?          @unique @map("booking_id")
  dealId                  String?          @map("deal_id")

  // Customer
  companyId               String?          @map("company_id")
  contactId               String?          @map("contact_id")

  // Billing Details (snapshot at invoice time - immutable after finalization)
  billingName             String           @map("billing_name")
  billingEmail            String           @map("billing_email")
  billingAddress          String?          @map("billing_address")

  // Status Lifecycle
  status                  InvoiceStatus    @default(draft)

  // Dates
  issueDate               DateTime         @default(now()) @map("issue_date")
  dueDate                 DateTime         @map("due_date")
  paidAt                  DateTime?        @map("paid_at")

  // Amounts (calculated from line items)
  subtotal                Decimal          @default(0) @db.Decimal(15, 2)
  taxAmount               Decimal          @default(0) @map("tax_amount") @db.Decimal(15, 2)
  discount                Decimal          @default(0) @db.Decimal(15, 2)
  total                   Decimal          @default(0) @db.Decimal(15, 2)
  currency                String           @default("ZAR")
  amountPaid              Decimal          @default(0) @map("amount_paid") @db.Decimal(15, 2)
  amountDue               Decimal          @default(0) @map("amount_due") @db.Decimal(15, 2)

  // Promotion (carried from quote or applied directly)
  promotionId             String?          @map("promotion_id")
  promotionCode           String?          @map("promotion_code")
  promotionDiscount       Decimal?         @map("promotion_discount") @db.Decimal(15, 2)

  // Content
  notes                   String?          // Customer-facing notes
  internalNotes           String?          @map("internal_notes")
  terms                   String?
  paymentInstructions     String?          @map("payment_instructions")

  // Public Access
  publicToken             String?          @unique @map("public_token")
  publicTokenExpiresAt    DateTime?        @map("public_token_expires_at")

  // PDF Storage
  pdfKey                  String?          @map("pdf_key")
  pdfGeneratedAt          DateTime?        @map("pdf_generated_at")

  // Communication
  sentAt                  DateTime?        @map("sent_at")
  viewedAt                DateTime?        @map("viewed_at")
  conversationId          String?          @unique @map("conversation_id")

  // Overdue tracking
  lastReminderSentAt      DateTime?        @map("last_reminder_sent_at")
  reminderCount           Int              @default(0) @map("reminder_count")

  // Template
  templateId              String?          @map("template_id")

  // Finalization (immutability lock)
  finalizedAt             DateTime?        @map("finalized_at")
  finalizedBy             String?          @map("finalized_by")

  // Audit
  ownerId                 String           @map("owner_id")
  createdBy               String           @map("created_by")
  createdAt               DateTime         @default(now()) @map("created_at")
  updatedAt               DateTime         @updatedAt @map("updated_at")

  // Relations
  tenant                  Tenant           @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  quote                   Quote?           @relation(fields: [quoteId], references: [id])
  booking                 Booking?         @relation(fields: [bookingId], references: [id])
  deal                    Deal?            @relation(fields: [dealId], references: [id])
  company                 Company?         @relation(fields: [companyId], references: [id])
  contact                 Contact?         @relation(fields: [contactId], references: [id])
  promotion               Promotion?       @relation(fields: [promotionId], references: [id])
  conversation            Conversation?    @relation(fields: [conversationId], references: [id], onDelete: SetNull)
  template                DocumentTemplate? @relation(fields: [templateId], references: [id])
  lineItems               InvoiceLineItem[]
  recipients              InvoiceRecipient[]
  payments                PaymentTransaction[]
  activities              Activity[]

  @@unique([tenantId, invoiceNumber])
  @@index([tenantId])
  @@index([tenantId, status])
  @@index([tenantId, dueDate])
  @@index([tenantId, contactId])
  @@index([tenantId, companyId])
  @@map("invoices")
}

enum InvoiceStatus {
  draft           // Being created, not yet sent
  sent            // Sent to customer
  viewed          // Customer opened the invoice
  paid            // Fully paid
  partially_paid  // Some payment received
  overdue         // Past due date, not fully paid
  cancelled       // Voided (before payment)
  written_off     // Bad debt (after attempts)
}
```

### Database Schema: InvoiceLineItem

```prisma
model InvoiceLineItem {
  id                    String    @id @default(uuid())
  invoiceId             String    @map("invoice_id")
  productId             String?   @map("product_id")
  description           String
  quantity              Decimal   @default(1) @db.Decimal(15, 2)
  unitPrice             Decimal   @map("unit_price") @db.Decimal(15, 2)
  discount              Decimal   @default(0) @db.Decimal(15, 2)
  taxRate               Decimal   @default(15) @map("tax_rate") @db.Decimal(5, 2)
  total                 Decimal   @db.Decimal(15, 2)
  sortOrder             Int       @default(0) @map("sort_order")

  // Dynamic pricing fields (same as QuoteLineItem)
  originalQuantity      Decimal?  @map("original_quantity") @db.Decimal(15, 2)
  primaryUnit           String?   @map("primary_unit")
  variableValues        Json?     @map("variable_values")
  calculationBreakdown  Json?     @map("calculation_breakdown")

  // Relations
  invoice               Invoice   @relation(fields: [invoiceId], references: [id], onDelete: Cascade)
  product               Product?  @relation(fields: [productId], references: [id], onDelete: SetNull)

  @@index([invoiceId])
  @@index([productId])
  @@map("invoice_line_items")
}
```

### Database Schema: InvoiceRecipient

```prisma
model InvoiceRecipient {
  id              String              @id @default(uuid())
  invoiceId       String              @map("invoice_id")
  email           String
  type            InvoiceRecipientType
  token           String              @unique
  tokenExpiresAt  DateTime?           @map("token_expires_at")
  viewedAt        DateTime?           @map("viewed_at")
  viewCount       Int                 @default(0) @map("view_count")
  lastViewedAt    DateTime?           @map("last_viewed_at")
  createdAt       DateTime            @default(now()) @map("created_at")

  invoice         Invoice             @relation(fields: [invoiceId], references: [id], onDelete: Cascade)

  @@index([invoiceId])
  @@index([token])
  @@map("invoice_recipients")
}

enum InvoiceRecipientType {
  to
  cc
  bcc
}
```

### Database Schema: PaymentTransaction

```prisma
model PaymentTransaction {
  id                    String                    @id @default(uuid())
  tenantId              String                    @map("tenant_id")

  // What is being paid
  invoiceId             String?                   @map("invoice_id")
  bookingId             String?                   @map("booking_id")

  // Payment details
  amount                Decimal                   @db.Decimal(15, 2)
  currency              String                    @default("ZAR")
  paymentMethod         PaymentMethod
  reference             String?                   // Bank ref, PayFast ID, check number, etc.

  // Status
  status                PaymentTransactionStatus  @default(completed)

  // Timestamps
  paidAt                DateTime                  @map("paid_at")

  // Notes
  notes                 String?

  // For PayFast integration (Phase 2B)
  externalId            String?                   @map("external_id")    // pf_payment_id
  providerId            String?                   @map("provider_id")    // PaymentProvider.id
  webhookPayload        Json?                     @map("webhook_payload")

  // Audit
  recordedBy            String                    @map("recorded_by")
  createdAt             DateTime                  @default(now()) @map("created_at")
  updatedAt             DateTime                  @updatedAt @map("updated_at")

  // Relations
  tenant                Tenant                    @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  invoice               Invoice?                  @relation(fields: [invoiceId], references: [id])
  // booking relation will be added when Booking model is updated

  @@index([tenantId])
  @@index([invoiceId])
  @@index([bookingId])
  @@index([externalId])
  @@map("payment_transactions")
}

enum PaymentMethod {
  bank_transfer
  card
  cash
  payfast
  eft
  cheque
  other
}

enum PaymentTransactionStatus {
  pending
  completed
  failed
  refunded
}
```

### Database Schema: Quote Addition

```prisma
// Add to existing Quote model:
model Quote {
  // ... existing fields ...

  // Invoice link (bidirectional)
  invoiceId             String?          @unique @map("invoice_id")
  invoice               Invoice?         @relation(fields: [invoiceId], references: [id])
}
```

### API Endpoints

```
# Invoice CRUD
GET    /invoices                        - List with filters (status, date range, overdue)
GET    /invoices/:id                    - Get single invoice
POST   /invoices                        - Create invoice (direct)
PATCH  /invoices/:id                    - Update (draft only)
DELETE /invoices/:id                    - Delete (draft only)

# Conversion
POST   /quotes/:id/convert-to-invoice   - Convert accepted quote to invoice
POST   /bookings/:id/invoice            - Generate invoice from booking

# Lifecycle
POST   /invoices/:id/finalize           - Lock invoice (draft → finalized, generates number)
POST   /invoices/:id/send               - Send via email with PDF
POST   /invoices/:id/cancel             - Cancel/void invoice
POST   /invoices/:id/write-off          - Write off as bad debt

# Payments (manual recording for Phase 2A)
POST   /invoices/:id/payments           - Record a payment
GET    /invoices/:id/payments           - List payments for invoice
DELETE /invoices/:id/payments/:paymentId - Delete payment record

# PDF
GET    /invoices/:id/pdf                - Generate PDF on demand
POST   /invoices/:id/generate-pdf       - Generate and store in cloud

# Public (no auth)
GET    /i/:token                        - Get invoice by public token
GET    /i/:token/pdf                    - Download PDF
POST   /i/:token/pay                    - Initiate payment (Phase 2B - returns PayFast URL)

# Tenant Billing Settings
GET    /settings/billing                - Get billing settings
PUT    /settings/billing                - Update billing settings
```

### Invoice Number Generation

```typescript
function generateInvoiceNumber(settings: TenantBillingSettings): string {
  const { invoiceNumberPrefix, invoiceNumberFormat, invoiceNumberPadding, nextInvoiceSequence } = settings;
  const year = new Date().getFullYear();
  const seq = String(nextInvoiceSequence).padStart(invoiceNumberPadding, '0');

  switch (invoiceNumberFormat) {
    case 'prefix_year_seq': return `${invoiceNumberPrefix}-${year}-${seq}`;  // INV-2026-0001
    case 'prefix_seq':      return `${invoiceNumberPrefix}-${seq}`;           // INV-0001
    case 'year_seq':        return `${year}-${seq}`;                          // 2026-0001
    case 'seq_only':        return seq;                                       // 0001
    default:                return `${invoiceNumberPrefix}-${year}-${seq}`;
  }
}
```

### Quote → Invoice Conversion Flow

```
1. Validate quote status === 'accepted'
2. Check no invoice already exists (Quote.invoiceId is null)
3. Get TenantBillingSettings for numbering
4. Generate invoice number (atomic: increment sequence)
5. Create Invoice record:
   - Copy line items
   - Snapshot billing details (contact/company name, email, address)
   - Copy promotion if applied
   - Set issueDate = now
   - Set dueDate = now + defaultPaymentTermsDays
   - Set status = 'draft'
6. Link Quote.invoiceId → Invoice.id
7. Create activity: "Invoice {number} created from Quote {number}"
8. Return invoice
```

### Overdue Detection Cron Job

```typescript
// Run daily at 00:01
async function processOverdueInvoices() {
  const overdueInvoices = await prisma.invoice.findMany({
    where: {
      status: { in: ['sent', 'viewed', 'partially_paid'] },
      dueDate: { lt: new Date() },
    },
    include: { tenant: { include: { billingSettings: true } } },
  });

  for (const invoice of overdueInvoices) {
    // Update status
    await prisma.invoice.update({
      where: { id: invoice.id },
      data: { status: 'overdue' },
    });

    // Check if reminders are enabled and due
    const settings = invoice.tenant.billingSettings;
    if (settings?.overdueReminderEnabled) {
      const daysPastDue = differenceInDays(new Date(), invoice.dueDate);
      const reminderDays = settings.overdueReminderDays || [7, 14, 30];

      if (reminderDays.includes(daysPastDue) && invoice.reminderCount < reminderDays.length) {
        await sendOverdueReminder(invoice);
        await prisma.invoice.update({
          where: { id: invoice.id },
          data: {
            lastReminderSentAt: new Date(),
            reminderCount: { increment: 1 },
          },
        });
      }
    }

    // Create activity
    await createActivity({
      type: 'invoice_event',
      invoiceEventType: 'overdue',
      invoiceId: invoice.id,
    });
  }
}
```

### PDF Generation Extension

```typescript
// Extend existing PDFQuoteData interface
interface PDFInvoiceData {
  id: string;
  invoiceNumber: string;
  status: InvoiceStatus;
  issueDate: Date;
  dueDate: Date;

  // Amounts
  subtotal: number;
  taxAmount: number;
  discount: number;
  total: number;
  amountPaid: number;
  amountDue: number;
  currency: string;

  // Content
  terms: string | null;
  notes: string | null;
  paymentInstructions: string | null;

  // Customer
  billingName: string;
  billingEmail: string;
  billingAddress: string | null;
  company?: { name: string } | null;
  contact?: { firstName: string; lastName: string; email: string | null } | null;

  // Line items
  lineItems: PDFLineItem[];
}

// Extend PDFTenantData for invoice-specific fields
interface PDFInvoiceTenantData extends PDFTenantData {
  vatNumber?: string | null;
  companyRegistration?: string | null;
  bankDetails?: {
    bankName: string;
    accountName: string;
    accountNumber: string;
    branchCode: string;
  } | null;
}
```

---

## Deferred Features (Backlog)

> **Important**: These items were intentionally deferred during design discussions on 2026-01-15. Do not implement without explicit approval and design review.

| Feature | Deferred To | Reason | Dependencies | Notes |
|---------|-------------|--------|--------------|-------|
| **Credit Notes** | Phase 3+ | Complexity, needs refund flows first | PayFast refunds | Negative invoices for refunds/corrections. Need to decide: separate document type vs negative line items. Tax implications. |
| **Recurring Invoices** | Phase 4+ | Requires subscription management | Invoice system complete | Auto-generate invoices on schedule. Needs subscription/contract model. |
| **Multi-currency per tenant** | Phase 4+ | Complexity | Invoice system complete | Different bank accounts per currency. Exchange rate handling. |
| **Invoice approval workflow** | Phase 4+ | Enterprise feature | Invoice system complete | Manager approval before sending. Role-based. |
| **Accounting export (Xero, Sage)** | Phase 4+ | Integration complexity | Invoice system complete | Export invoices to accounting software. OAuth integration. |
| **Stripe integration** | Phase 4+ | International payments | PayFast complete | Alternative to PayFast for non-SA customers. |
| **Refund handling** | Phase 3+ | Depends on credit notes | Credit notes, PayFast | Process refunds through payment gateway. |
| **User context pricing** | Phase 4+ | Complexity | - | Membership tiers, regional pricing in rate calculator. |
| **Time-based pricing** | Phase 4+ | Complexity | - | Peak hours, seasonal pricing in rate calculator. |
| **Invoice Comments** | Phase 2A+ | Lower priority | Invoice system | Public/internal comments like QuoteComment. Can add later. |

---

## References

- [PayFast Developer Documentation](https://developers.payfast.co.za/)
- [PayFast ITN Documentation](https://developers.payfast.co.za/docs#step-4-confirm-payment)
- [PayFast Tokenization](https://developers.payfast.co.za/docs#ad-hoc-tokenization)
- [PayFast Recurring Billing](https://developers.payfast.co.za/docs#recurring-billing)
