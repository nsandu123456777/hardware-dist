# Phase 3: Invoice Advanced Features - Executive Summary

**Research Date:** 2026-01-21
**Updated:** 2026-01-21 (Multi-provider architecture, go-live checklist)
**Full Research:** See `RESEARCH.md` for comprehensive findings (80+ pages)

## Quick Decision Guide

### What's in Phase 3?

1. ✅ **Payment Gateway Integration** - IMPLEMENT NOW (P0)
   - PayFast as first provider
   - Multi-provider architecture (future: native fintech partner)
   - Integrations page card/detail page
2. ✅ **Recurring Invoices** - IMPLEMENT NOW (P1)
3. ✅ **Credit Notes/Refunds** - IMPLEMENT NOW (P1)
4. ✅ **Late Fees** - IMPLEMENT NEXT (P2)
5. ⚠️ **Multi-Currency** - DEFER TO PHASE 4 (P3)

### Timeline & Effort

| Feature | Duration | Priority | ROI |
|---------|----------|----------|-----|
| PayFast Integration | 4-6 weeks | P0 Critical | Immediate revenue |
| Recurring Invoices | 6-8 weeks | P1 High | Automation, MRR |
| Credit Notes | 4-5 weeks | P1 High | Compliance, service |
| Late Fees | 3-4 weeks | P2 Medium | AR management |
| **Total** | **17-23 weeks** | | |

**Team Size:** 1-2 full-stack developers
**Confidence:** HIGH - well-defined, proven patterns

---

## Key Findings by Feature

### 1. Payment Gateway Integration (Multi-Provider Architecture)

**User Payment Options:**
1. **PayFast** - Self-service integration via Settings → Integrations
2. **Native Fintech Partner** - Future (pending partnership deal, ~months away)
3. **Bank Details Only** - No online payment, show bank details on invoice

**Why Multi-Provider Architecture?**
- Users may prefer different payment providers
- Future fintech partnership will add native payment rails
- Some users just want bank transfer (no integration needed)
- Settings page allows enabling/disabling per tenant

---

#### PayFast Integration

**Why PayFast First?**
- Leading SA payment gateway (80,000+ businesses)
- No setup fees, no monthly fees (2.9% + R1.50 per transaction)
- Fast settlement (2-3 days)
- Wide payment method support (card, EFT, SnapScan, Mobicred)

**Technical Approach:**
- Redirect integration for "Pay Now" button (simplest, PCI compliant)
- ITN webhook for payment notifications (MD5 signature verification critical)
- Existing `PaymentTransaction` model already supports it (no schema changes!)

**Comparison:**
- **vs PayGate:** PayFast has no monthly fees, faster integration
- **vs Peach Payments:** PayFast more recognized, better for SMBs
- **vs Stripe:** PayFast is ZAR-native, better rates for SA transactions

**Critical Implementation Details:**
- Passphrase handling differs between sandbox and production (major gotcha)
- Signature verification must use constant-time comparison
- IP whitelisting recommended for webhook security

---

#### Integrations Page Design

**Location:** Settings → Integrations → Payments (new category)

**PayFast Card:**
- Logo: PayFast green logo
- Description: "Accept card, EFT, SnapScan and more"
- Category: "Payments" (new category alongside Email, Calendar, etc.)

**PayFast Detail Page:**
- Overview section explaining PayFast
- Connection status (Connected / Not Connected)
- Credentials form: Merchant ID, Merchant Key, Passphrase
- Environment toggle: Sandbox / Production
- Test connection button
- Webhook URL display (copy to PayFast dashboard)

**Invoice Behavior Based on Settings:**
| PayFast Status | Invoice "Pay Now" Button |
|----------------|--------------------------|
| Connected + Production | Shows "Pay Now" → redirects to PayFast |
| Connected + Sandbox | Shows "Pay Now (Test)" → redirects to sandbox |
| Not Connected | Shows bank details only (from tenant settings) |

---

#### Database Schema Updates

**New: `TenantPaymentSettings` model**
```prisma
model TenantPaymentSettings {
  id            String   @id @default(uuid())
  tenantId      String   @unique
  tenant        Tenant   @relation(fields: [tenantId], references: [id])

  // PayFast
  payfastEnabled    Boolean  @default(false)
  payfastMerchantId String?
  payfastMerchantKey String?  // Encrypted
  payfastPassphrase String?   // Encrypted
  payfastSandbox    Boolean  @default(true)

  // Future: Native Fintech Partner
  nativePaymentEnabled Boolean @default(false)
  // ... fields TBD when partnership confirmed

  // Fallback: Bank Details
  bankDetailsEnabled  Boolean @default(true)
  bankName            String?
  bankAccountNumber   String?
  bankBranchCode      String?
  bankAccountHolder   String?

  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
}
```

### 2. Recurring Invoices (Subscription Billing)

**Industry Standards:**
- Automated generation on schedule (daily, weekly, monthly, quarterly, annually)
- Smart retry logic for failed payments (Stripe recovers 50-70% with proper dunning)
- Customer self-service (pause, cancel, update payment method)

**Architecture:**
- Leverage existing Cloud Tasks infrastructure (follow `queueBookingReminder` pattern)
- New `RecurringInvoice` model tracks template and schedule
- Link generated invoices back to template with `recurringInvoiceId`

**Dunning Management (Failed Payment Recovery):**
```
Retry Schedule:
1. Immediate retry (transient failures)
2. 1 hour later
3. 4 hours later
4. 24 hours later
5. 48 hours later
6. 7 days later (final attempt)

Email Sequence:
- Day 1: Soft notification
- Day 3: Urgent notification
- Day 7: Final notice + subscription pause
```

**Pro-Rating:** Calculate daily rate when customer upgrades/downgrades mid-cycle (Stripe pattern)

### 3. Credit Notes & Refunds

**When to Use Each:**
- **Credit Note:** Reduce amount owed (partial/full return, price adjustment)
- **Refund:** Credit note + money returned to customer
- **Void:** Invoice created in error (no financial impact)

**SARS Compliance (Critical):**
- Must contain "Credit Note" text
- Must reference original invoice number
- Must show VAT separately
- Must be issued within 21 days for VAT adjustment
- Must retain for 5 years (audit requirement)

**Database Design:**
- Separate `CreditNote` model recommended (not invoice type field)
- Distinct numbering: INV-001 vs CN-001
- Links to original invoice and line items
- Tracks refund status (gateway vs manual)

**PayFast Refunds:**
- API supports full and partial refunds
- 5-10 business day processing time
- Track via webhook notifications

### 4. Late Fees & Interest

**South African Legal Framework:**

**B2B Transactions (Zorah's primary use case):**
- No statutory cap - contractually agreed
- **24% per annum (2% per month) is standard practice**
- Repo rate + 2% is common (currently ~10-12% p.a.)
- Must disclose terms upfront

**Consumer Credit:**
- Maximum: Repo rate + 2% per month (NCA Regulation 42)
- Currently ~11-13% p.a. (repo rate fluctuates)

**Recommended Approach:**
- Default: 2% per month simple interest (24% p.a.) for B2B
- Alternative: R100-150 flat fee for small invoices (< R10,000)
- Grace period: 7 days before applying fees
- Always include late payment terms in invoice T&Cs

**Calculation Method:**
```
Simple Interest Formula:
Interest = Principal × (Annual Rate / 365 / 100) × Days Overdue

Example:
R10,000 invoice, 30 days overdue, 24% p.a.
= R10,000 × (24/365/100) × 30
= R197.26
```

**Automation:**
- Daily Cloud Scheduler job checks overdue invoices
- Auto-apply after grace period (if enabled)
- Email sequence: reminder → urgent → fee applied
- Manual reversal capability (goodwill adjustments)

### 5. Multi-Currency (DEFERRED)

**Recommendation: Phase 4 or Later**

**Arguments FOR:**
- Future-proofs system
- Global economy reality
- Currency field already exists (low technical debt)

**Arguments AGAINST:**
- PayFast is ZAR-only (primary payment gateway)
- Most customers are domestic South African SMBs
- Adds complexity to reporting
- Higher-priority features provide more immediate value

**When Implemented:**
- Use Open Exchange Rates API ($12/month for 10k calls)
- Store rates in `ExchangeRate` table
- Convert to base currency for reporting
- Handle FX gains/losses on payment

---

## Architecture Integration

### Existing Patterns We'll Leverage

✅ **Cloud Tasks** - Already used for booking reminders, perfect for recurring invoices
✅ **PaymentTransaction Model** - Already has `externalId`, `providerId`, `webhookPayload` fields
✅ **Email Templates** - Extend `systemEmailService` with invoice templates
✅ **PDF Generation** - Reuse existing PDFKit patterns for credit notes

### New Services Required

```
backend/src/modules/
├── payments/
│   ├── payment-gateway.service.ts  # NEW - Provider abstraction layer
│   ├── payment-gateway.interface.ts # NEW - Common interface
│   └── providers/
│       └── payfast/                # NEW
│           ├── payfast.provider.ts
│           ├── payfast.webhook.ts
│           └── payfast.signature.ts
├── recurring-invoices/             # NEW
│   ├── recurring-invoice.service.ts
│   └── recurring-invoice.jobs.ts
├── credit-notes/                   # NEW
│   └── credit-note.service.ts
└── invoices/
    └── late-fee.service.ts         # NEW

frontend/src/
├── lib/integrations/registry.ts    # MODIFY - Add 'payments' category, PayFast
├── pages/settings/integrations/
│   └── PayfastDetailPage.tsx       # NEW
└── components/settings/integrations/
    └── PayfastConnectionForm.tsx   # NEW
```

### Database Migrations

**Phase 1:** `TenantPaymentSettings` model + PayFast webhook route
**Phase 2:** `RecurringInvoice` model + `Invoice.recurringInvoiceId`
**Phase 3:** `CreditNote` + `CreditNoteLineItem` models + `Invoice.creditedAmount`
**Phase 4:** `LateFee` model + `TenantBillingSettings` extensions + `Invoice.totalLateFees`

---

## Risk Assessment

### Top Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| **PayFast signature mismatch** | HIGH | Extensive sandbox testing, follow docs exactly |
| **SARS compliance violations** | VERY HIGH | Legal review, accountant consultation |
| **Webhook replay attacks** | HIGH | Idempotency keys, signature verification |
| **Customer confusion with late fees** | MEDIUM | Clear disclosure, grace period, easy reversal |
| **Recurring billing cancellation issues** | HIGH | Customer self-service, clear communication |

### Security Critical Items

⚠️ **PayFast signature verification** - Use constant-time comparison
⚠️ **Webhook IP whitelisting** - Only accept from PayFast IPs
⚠️ **PCI compliance** - Never handle card data directly (use PayFast hosted pages)
⚠️ **Idempotency** - Prevent duplicate payment processing

---

## Success Metrics

### Feature Adoption
- **PayFast:** 40%+ invoices paid online within 3 months
- **Recurring:** 80%+ invoices auto-generated (not manual)
- **Dunning:** 50-70% failed payment recovery rate
- **Late Fees:** Reduce average days past due by 20%

### Business Impact
- **Payment Time:** Reduce from invoice→payment by 30%
- **Outstanding AR:** Reduce by 20%
- **Time Saved:** Measure hours/month on manual subscription invoicing

### Technical Performance
- **Webhook Processing:** <2 seconds
- **Invoice Generation:** <5 seconds
- **Payment Success Rate:** >95%

---

## Open Questions

### Requires Customer Validation
1. How urgent is multi-currency? (Affects Phase 3 vs 4 decision)
2. Do customers want automated late fees or manual judgment-based?
3. How common are partial credit notes vs full refunds?
4. Do customers need pro-rating for mid-cycle subscription changes?

### Requires Technical Validation
1. PayFast production sandbox testing (complete payment flow)
2. Cloud Tasks capacity at scale (daily late fee checks for 1000+ tenants)
3. Webhook reliability strategy (polling fallback if webhook fails?)
4. PDF generation performance (synchronous vs background queue)

### Requires Legal/Compliance Validation
1. SARS credit note format requirements (21-day VAT timeline)
2. National Credit Act compliance review (late fee rates)
3. Late fee disclosure language (legal review)
4. PayFast ToS restrictions (refund policies)

---

## Recommendation

### Build Order

**Phase 3A: PayFast Integration (4-6 weeks) - START IMMEDIATELY**
- Immediate revenue impact
- Customers expect online payment
- Unblocks recurring payments
- Lowest risk, highest value

**Phase 3B: Recurring Invoices (6-8 weeks) - HIGH PRIORITY**
- Massive automation benefit
- Enables subscription business models
- Predictable monthly recurring revenue (MRR)
- Builds on PayFast integration

**Phase 3C: Credit Notes (4-5 weeks) - HIGH PRIORITY**
- SARS compliance requirement
- Customer service necessity
- Professional business operation
- Integrates with PayFast refunds

**Phase 3D: Late Fees (3-4 weeks) - MEDIUM PRIORITY**
- Accounts receivable management
- Incentivizes timely payment
- Must be NCA-compliant
- Can implement after core features

**Phase 3E: Multi-Currency (DEFER)**
- Wait for customer demand
- PayFast is ZAR-only anyway
- Can add later without refactoring (currency field exists)
- Focus on higher-value features first

---

## PayFast Go-Live Checklist

### Development Blockers (Must complete before feature works)
These are implemented as part of the build:

- [ ] PayFast integration code complete
- [ ] Webhook endpoint deployed and accessible
- [ ] Signature verification working
- [ ] Sandbox testing passed
- [ ] Production environment variables configured

### External Setup (Owner responsibility - NOT development blockers)
These can be done in parallel with development or after:

#### PayFast Account Setup
- [ ] **Create PayFast Business Account** - https://www.payfast.co.za/registration
  - Business registration required (CIPC documents)
  - Bank account verification (statement or cancelled cheque)
  - ID verification for account holder
  - ~2-5 business days for approval

- [ ] **Get Sandbox Credentials** (for testing)
  - Merchant ID (sandbox)
  - Merchant Key (sandbox)
  - Passphrase (set in dashboard)
  - Available immediately after registration

- [ ] **Get Production Credentials** (for live payments)
  - Merchant ID (production)
  - Merchant Key (production)
  - Passphrase (set in dashboard)
  - Available after account approval

#### PayFast Dashboard Configuration
- [ ] **Configure ITN (Webhook) Settings**
  - ITN URL: `https://api.zorah.io/webhooks/payfast/itn`
  - Notification email (optional)

- [ ] **IP Whitelisting** (recommended for security)
  - Add Zorah server IPs to PayFast whitelist
  - PayFast IPs to whitelist in Zorah:
    - 197.97.145.144/28
    - 41.74.179.192/27

- [ ] **Set Passphrase** (required for signature verification)
  - Must match value configured in Zorah integration settings

#### Compliance / Legal
- [ ] **Review PayFast Terms of Service**
- [ ] **Add PayFast disclosure to invoice Terms & Conditions**
- [ ] **Configure refund policy** (if using PayFast refunds)

---

## Next Steps

1. ~~**Customer Validation**~~ - User has approved approach
2. **Build Phase 3A** - PayFast integration with multi-provider architecture
3. **PayFast Account Setup** - Owner creates production and sandbox accounts (parallel)
4. **Legal Review** - SARS compliance and NCA late fee rates

**Estimated Completion:** 17-23 weeks from start (excluding multi-currency)

**Confidence Level:** HIGH
- Well-defined requirements
- Proven industry patterns
- Existing architecture supports it
- No major technical unknowns
