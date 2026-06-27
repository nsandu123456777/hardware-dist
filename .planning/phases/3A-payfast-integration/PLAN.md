# Phase 3A: PayFast Payment Gateway Integration

## Overview

Implement PayFast as the first payment gateway option, with a multi-provider architecture that supports:
1. **PayFast** - Self-service integration via Settings → Integrations
2. **Native Fintech Partner** - Future placeholder (deal pending)
3. **Bank Details Only** - Default fallback (no integration)

## Architecture Decisions

### Multi-Provider Design
```
PaymentGatewayService (abstraction)
├── PayFastProvider (implements PaymentProvider)
├── NativePaymentProvider (future - implements PaymentProvider)
└── BankDetailsOnly (no provider - just shows bank info)
```

### User Flow
```
1. Tenant enables PayFast in Settings → Integrations → PayFast
2. Tenant enters credentials (Merchant ID, Key, Passphrase)
3. Tenant tests connection (sandbox mode by default)
4. Tenant switches to production when ready
5. Public invoices show "Pay Now" button
6. Customer clicks → redirects to PayFast hosted page
7. Customer pays → PayFast sends ITN webhook
8. Webhook updates PaymentTransaction → marks invoice paid
```

## Execution Plan

### Wave 1: Database & Backend Foundation

#### Task 1.1: Add Payment Settings to TenantBillingSettings
**File:** `backend/prisma/schema.prisma`

Add PayFast fields to existing `TenantBillingSettings` model:
```prisma
model TenantBillingSettings {
  // ... existing fields ...

  // PayFast Integration
  payfastEnabled       Boolean  @default(false) @map("payfast_enabled")
  payfastMerchantId    String?  @map("payfast_merchant_id") @db.VarChar(100)
  payfastMerchantKey   String?  @map("payfast_merchant_key") @db.VarChar(100)
  payfastPassphrase    String?  @map("payfast_passphrase") @db.VarChar(100)
  payfastSandbox       Boolean  @default(true) @map("payfast_sandbox")
  payfastWebhookSecret String?  @map("payfast_webhook_secret") @db.VarChar(100)

  // Future: Native Payment Partner (placeholder)
  nativePaymentEnabled Boolean  @default(false) @map("native_payment_enabled")
}
```

#### Task 1.2: Run Prisma Migration
```bash
npx prisma migrate dev --name add_payfast_settings
```

#### Task 1.3: Create Payment Gateway Interface
**File:** `backend/src/modules/payments/payment-gateway.interface.ts`

```typescript
export interface PaymentProvider {
  name: string;

  // Generate payment URL for redirect
  createPaymentUrl(params: CreatePaymentParams): Promise<PaymentUrlResult>;

  // Verify webhook signature
  verifyWebhook(payload: unknown, signature: string): Promise<boolean>;

  // Process webhook notification
  processWebhook(payload: unknown): Promise<WebhookResult>;

  // Test connection
  testConnection(): Promise<{ success: boolean; error?: string }>;

  // Process refund (for Phase 3C)
  processRefund?(transactionId: string, amount: number): Promise<RefundResult>;
}

export interface CreatePaymentParams {
  invoiceId: string;
  invoiceNumber: string;
  amount: number;
  currency: string;
  customerEmail: string;
  customerName: string;
  itemDescription: string;
  returnUrl: string;
  cancelUrl: string;
  notifyUrl: string; // ITN webhook URL
}

export interface PaymentUrlResult {
  url: string;
  paymentId: string; // For tracking
}

export interface WebhookResult {
  success: boolean;
  invoiceId?: string;
  transactionId?: string;
  status: 'completed' | 'failed' | 'pending';
  error?: string;
}
```

#### Task 1.4: Create PayFast Provider
**File:** `backend/src/modules/payments/providers/payfast/payfast.provider.ts`

Implement the PaymentProvider interface for PayFast:
- MD5 signature generation/verification
- Redirect URL construction
- ITN webhook parsing
- Sandbox vs production URL handling

**File:** `backend/src/modules/payments/providers/payfast/payfast.signature.ts`

Signature utilities:
- `generateSignature(data, passphrase)` - For outgoing requests
- `verifySignature(payload, signature, passphrase)` - For ITN webhooks
- Use constant-time comparison for security

#### Task 1.5: Create Payment Gateway Service
**File:** `backend/src/modules/payments/payment-gateway.service.ts`

```typescript
class PaymentGatewayService {
  // Get payment URL for invoice
  async getPaymentUrl(tenantId: string, invoiceId: string): Promise<PaymentUrlResult | null>;

  // Check if tenant has payment gateway configured
  async hasPaymentGateway(tenantId: string): Promise<boolean>;

  // Get active provider for tenant
  async getProvider(tenantId: string): Promise<PaymentProvider | null>;

  // Handle webhook from any provider
  async handleWebhook(provider: string, payload: unknown, headers: Record<string, string>): Promise<void>;
}
```

#### Task 1.6: Create PayFast Webhook Route
**File:** `backend/src/modules/payments/payments.routes.ts`

```typescript
// POST /webhooks/payfast/itn - PayFast Instant Transaction Notification
fastify.post('/webhooks/payfast/itn', async (request, reply) => {
  // 1. Verify IP whitelist (optional but recommended)
  // 2. Parse form-urlencoded body
  // 3. Find tenant by merchant_id
  // 4. Verify signature
  // 5. Process payment
  // 6. Return 200 OK (PayFast requires this)
});
```

**Important:** This endpoint must be public (no auth) and return 200 OK quickly.

#### Task 1.7: Update Invoice Service for PayFast
**File:** `backend/src/modules/invoices/invoice.service.ts`

Add method:
```typescript
async getPaymentUrl(id: string, tenantId: string): Promise<{ url: string; provider: string } | null>;
```

Update `recordPayment` to handle webhook-initiated payments.

---

### Wave 2: Settings API & Frontend Integration Page

#### Task 2.1: Add PayFast Settings Endpoints
**File:** `backend/src/modules/tenant-billing/tenant-billing.service.ts`

Add methods:
```typescript
async getPayfastSettings(tenantId: string): Promise<PayfastSettingsResponse>;
async updatePayfastSettings(tenantId: string, data: UpdatePayfastSettingsInput): Promise<void>;
async testPayfastConnection(tenantId: string): Promise<{ success: boolean; error?: string }>;
```

**File:** `backend/src/modules/tenant-billing/tenant-billing.routes.ts`

Add routes:
```
GET  /settings/billing/payfast - Get PayFast settings
PUT  /settings/billing/payfast - Update PayFast settings
POST /settings/billing/payfast/test - Test PayFast connection
```

#### Task 2.2: Add PayFast to Integration Registry
**File:** `frontend/src/lib/integrations/registry.ts`

Add new category and PayFast integration:
```typescript
// Add to categories
{ id: 'payments', label: 'Payments' }

// Add PayFast to registry
{
  id: 'payfast',
  name: 'PayFast',
  description: 'Accept card, EFT, SnapScan, and more',
  category: 'payments',
  authType: 'form',
  logo: PayfastLogo, // SVG component
  logoColor: '#00457C',
  supportsMultiple: false,
  supportsShared: false,
  websiteUrl: 'https://www.payfast.co.za',
  docsUrl: 'https://developers.payfast.co.za',
}
```

#### Task 2.3: Create PayFast Logo Component
**File:** `frontend/src/components/icons/PayfastLogo.tsx`

SVG logo component matching other integration logos.

#### Task 2.4: Create PayFast Detail Page
**File:** `frontend/src/pages/settings/integrations/PayfastDetailPage.tsx`

Following the pattern from GmailDetailPage:
- Overview section explaining PayFast benefits
- Connection status indicator
- Credentials form (Merchant ID, Key, Passphrase)
- Environment toggle (Sandbox / Production)
- Test connection button
- Webhook URL display (read-only, copy button)
- Save button

#### Task 2.5: Create PayFast Settings Hook
**File:** `frontend/src/hooks/api/usePayfastSettings.ts`

```typescript
export function usePayfastSettings();
export function useUpdatePayfastSettings();
export function useTestPayfastConnection();
```

#### Task 2.6: Add Route for PayFast Page
**File:** `frontend/src/App.tsx`

Add route: `/settings/integrations/payfast`

---

### Wave 3: Public Invoice "Pay Now" Button

#### Task 3.1: Add Payment URL to Public Invoice API
**File:** `backend/src/modules/invoices/invoice.service.ts`

Update `getPublicInvoice` to include payment availability:
```typescript
interface PublicInvoiceResponse {
  // ... existing fields ...
  paymentAvailable: boolean;
  paymentProvider?: 'payfast' | 'native';
}
```

#### Task 3.2: Create Payment Initiation Endpoint
**File:** `backend/src/modules/invoices/invoice.routes.ts`

```
POST /public/invoices/:token/pay - Initiate payment (returns redirect URL)
```

This endpoint:
1. Validates token
2. Checks invoice is payable (not paid, not cancelled)
3. Gets payment URL from gateway service
4. Returns redirect URL

#### Task 3.3: Add Pay Now Button to Public Invoice Page
**File:** `frontend/src/pages/public/PublicInvoicePage.tsx`

Add "Pay Now" button in header and payment section:
```tsx
{invoice.paymentAvailable && !isPaid && !isCancelled && (
  <Button onClick={handlePayNow} className="bg-green-600 hover:bg-green-700">
    <CreditCard className="mr-2 h-4 w-4" />
    Pay Now - {formatCurrency(balanceDue, invoice.currency)}
  </Button>
)}
```

Button redirects to PayFast payment page.

#### Task 3.4: Create Payment Return Pages
**File:** `frontend/src/pages/public/PaymentSuccessPage.tsx`
**File:** `frontend/src/pages/public/PaymentCancelPage.tsx`

Pages shown after PayFast redirect:
- Success: "Payment received, thank you!"
- Cancel: "Payment cancelled, you can try again"

---

### Wave 4: Webhook Processing & Testing

#### Task 4.1: Implement ITN Webhook Handler
**File:** `backend/src/modules/payments/providers/payfast/payfast.webhook.ts`

Process PayFast ITN notifications:
1. Parse form-urlencoded body
2. Extract m_payment_id (our invoice ID)
3. Verify signature with passphrase
4. Check payment status (COMPLETE, FAILED, PENDING)
5. Create PaymentTransaction record
6. Update invoice status (paid/partially_paid)
7. Update contact financial metrics
8. Send notification to tenant
9. Return 200 OK

#### Task 4.2: Add Idempotency Protection
**File:** `backend/src/modules/payments/payment-gateway.service.ts`

Prevent duplicate payment processing:
- Use PayFast's pf_payment_id as idempotency key
- Check if PaymentTransaction with this externalId exists
- Skip processing if already processed

#### Task 4.3: Add IP Whitelisting (Optional)
**File:** `backend/src/modules/payments/providers/payfast/payfast.config.ts`

```typescript
export const PAYFAST_IPS = [
  '197.97.145.144/28',
  '41.74.179.192/27',
];

export function isPayfastIP(ip: string): boolean;
```

#### Task 4.4: Create Integration Tests
**File:** `backend/src/modules/payments/providers/payfast/__tests__/payfast.test.ts`

Test cases:
- Signature generation matches PayFast docs
- Signature verification with valid/invalid signatures
- Webhook processing creates payment transaction
- Duplicate webhook is idempotent
- Invoice status updates correctly

---

## Files to Create

| File | Description |
|------|-------------|
| `backend/src/modules/payments/payment-gateway.interface.ts` | Provider interface |
| `backend/src/modules/payments/payment-gateway.service.ts` | Gateway abstraction |
| `backend/src/modules/payments/payments.routes.ts` | Webhook routes |
| `backend/src/modules/payments/index.ts` | Module exports |
| `backend/src/modules/payments/providers/payfast/payfast.provider.ts` | PayFast implementation |
| `backend/src/modules/payments/providers/payfast/payfast.signature.ts` | Signature utils |
| `backend/src/modules/payments/providers/payfast/payfast.webhook.ts` | ITN handler |
| `backend/src/modules/payments/providers/payfast/payfast.config.ts` | Constants, IPs |
| `frontend/src/pages/settings/integrations/PayfastDetailPage.tsx` | Settings page |
| `frontend/src/hooks/api/usePayfastSettings.ts` | API hooks |
| `frontend/src/components/icons/PayfastLogo.tsx` | Logo SVG |
| `frontend/src/pages/public/PaymentSuccessPage.tsx` | Return page |
| `frontend/src/pages/public/PaymentCancelPage.tsx` | Cancel page |

## Files to Modify

| File | Changes |
|------|---------|
| `backend/prisma/schema.prisma` | Add PayFast fields to TenantBillingSettings |
| `backend/src/server.ts` | Register payment routes |
| `backend/src/modules/tenant-billing/tenant-billing.service.ts` | PayFast settings methods |
| `backend/src/modules/tenant-billing/tenant-billing.routes.ts` | PayFast settings routes |
| `backend/src/modules/invoices/invoice.service.ts` | Payment URL method |
| `backend/src/modules/invoices/invoice.routes.ts` | Public payment endpoint |
| `frontend/src/lib/integrations/registry.ts` | Add payments category + PayFast |
| `frontend/src/pages/public/PublicInvoicePage.tsx` | Pay Now button |
| `frontend/src/hooks/api/usePublicInvoice.ts` | Payment initiation hook |
| `frontend/src/App.tsx` | Add PayFast + payment return routes |

## Success Criteria

- [ ] PayFast appears in Settings → Integrations under "Payments" category
- [ ] User can enter PayFast credentials and test connection
- [ ] User can toggle between Sandbox and Production
- [ ] Public invoice shows "Pay Now" button when PayFast is enabled
- [ ] Clicking "Pay Now" redirects to PayFast hosted payment page
- [ ] PayFast ITN webhook processes payment correctly
- [ ] Invoice status updates to "paid" after successful payment
- [ ] PaymentTransaction record created with PayFast details
- [ ] Duplicate webhooks are handled idempotently
- [ ] TypeScript compiles without errors
- [ ] Existing invoice functionality preserved

## Environment Variables

```env
# PayFast (for testing only - production values in tenant settings)
PAYFAST_SANDBOX_MERCHANT_ID=10000100
PAYFAST_SANDBOX_MERCHANT_KEY=46f0cd694581a
PAYFAST_SANDBOX_PASSPHRASE=jt7NOE43FZPn

# Webhook URL base (for constructing ITN URL)
API_BASE_URL=https://api.zorah.io
```

## Security Considerations

1. **Never log sensitive data** - Passphrase, merchant key should never appear in logs
2. **Constant-time comparison** - For signature verification
3. **IP whitelisting** - Recommended for production
4. **HTTPS only** - Webhook endpoint must be HTTPS
5. **Idempotency** - Prevent duplicate payment processing
6. **Input validation** - Validate all webhook payload fields

## Rollback Plan

If issues arise:
1. Disable PayFast at tenant level (set `payfastEnabled: false`)
2. "Pay Now" button disappears from invoices
3. Existing payments unaffected
4. Bank details still shown as fallback

## Estimated Effort

| Wave | Tasks | Complexity |
|------|-------|------------|
| Wave 1 | Database + Backend Core | Medium |
| Wave 2 | Settings API + Frontend | Medium |
| Wave 3 | Public Invoice Integration | Low |
| Wave 4 | Webhook + Testing | Medium |

**Total: 4-6 weeks** (as estimated in research)
