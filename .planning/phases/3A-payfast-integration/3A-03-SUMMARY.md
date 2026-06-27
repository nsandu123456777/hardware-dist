---
phase: 3A-payfast-integration
plan: 03
subsystem: payments
tags: [payfast, payment-gateway, public-invoices, react, fastify]

# Dependency graph
requires:
  - phase: 3A-01
    provides: PaymentGatewayService with PayFast provider integration
  - phase: 3A-02
    provides: PayFast settings API and frontend configuration UI

provides:
  - Public invoice payment availability check
  - Payment initiation endpoint for public invoices
  - Pay Now button on public invoice page
  - Payment return pages (success and cancel)

affects: [3A-04-webhook-testing, invoicing, payments]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - Public payment flow with token-based return URLs
    - Payment availability check in public API responses
    - Redirect-based payment initiation
    - Payment return page pattern (success/cancel)

key-files:
  created:
    - frontend/src/pages/public/PaymentSuccessPage.tsx
    - frontend/src/pages/public/PaymentCancelPage.tsx
  modified:
    - backend/src/modules/invoices/invoice.schema.ts
    - backend/src/modules/invoices/invoice.service.ts
    - backend/src/modules/invoices/invoice.routes.ts
    - backend/src/modules/payments/payment-gateway.service.ts
    - frontend/src/types/api.ts
    - frontend/src/hooks/api/usePublicInvoice.ts
    - frontend/src/pages/public/PublicInvoicePage.tsx
    - frontend/src/App.tsx

key-decisions:
  - "Payment availability checked on public invoice API (not just frontend)"
  - "Token included in payment return URLs for easy navigation back to invoice"
  - "Pay Now button shown in both header and prominent payment section"
  - "Payment provider name displayed (PayFast or native)"
  - "Both online and manual payment options presented together"

patterns-established:
  - "Payment availability: paymentAvailable boolean + paymentProvider enum"
  - "Payment initiation: POST /public/i/:token/pay returns redirect URL"
  - "Return URLs: /payment/success?token=xxx&invoice=INV-001"
  - "Payment section shows online pay button + manual instructions"

# Metrics
duration: 8.5min
completed: 2026-01-21
---

# Phase 3A Plan 03: Public Invoice Pay Now Button Summary

**Public invoice payment with PayFast - "Pay Now" button redirects to hosted payment page, success/cancel return pages with token navigation**

## Performance

- **Duration:** 8.5 min (514 seconds)
- **Started:** 2026-01-21T12:58:47Z
- **Completed:** 2026-01-21T13:07:21Z
- **Tasks:** 4 completed
- **Files modified:** 11

## Accomplishments
- Public invoices show payment availability when tenant has PayFast enabled
- Pay Now button prominently displayed with amount when payment available
- Payment initiation endpoint validates token and returns PayFast redirect URL
- Success and cancel pages provide clear user feedback and navigation

## Task Commits

Each task was committed atomically:

1. **Task 3.1: Add payment availability to public invoice API** - `6dc1df20` (feat)
2. **Task 3.2: Create payment initiation endpoint** - `ad659629` (feat)
3. **Task 3.3: Add Pay Now button to Public Invoice Page** - `b9ca57b5` (feat)
4. **Task 3.4: Create payment return pages** - `ddc9d30b` (feat)

## Files Created/Modified

### Created
- `frontend/src/pages/public/PaymentSuccessPage.tsx` - Success page with processing status and next steps
- `frontend/src/pages/public/PaymentCancelPage.tsx` - Cancel page with retry options and common reasons

### Modified
- `backend/src/modules/invoices/invoice.schema.ts` - Added paymentAvailable and paymentProvider to PublicInvoiceResponse
- `backend/src/modules/invoices/invoice.service.ts` - Added toPublicResponse payment check, initiatePaymentByToken method
- `backend/src/modules/invoices/invoice.routes.ts` - Added POST /public/i/:token/pay endpoint
- `backend/src/modules/payments/payment-gateway.service.ts` - Updated return URLs to include token parameter
- `frontend/src/types/api.ts` - Added payment fields to Invoice interface
- `frontend/src/hooks/api/usePublicInvoice.ts` - Added useInitiatePayment mutation
- `frontend/src/pages/public/PublicInvoicePage.tsx` - Added Pay Now button and payment section
- `frontend/src/App.tsx` - Added routes for payment success/cancel pages

## Decisions Made

1. **Payment availability in API response** - Server determines if payment available based on tenant settings and invoice state, not just frontend check
2. **Token in return URLs** - Payment gateway return URLs include invoice token so users can navigate back to invoice
3. **Dual placement of Pay Now button** - Button shown in header for quick access AND in prominent payment section with provider info
4. **Combined payment options** - When gateway available, show both online pay button and manual payment instructions
5. **Success page shows processing** - Success page indicates payment is processing (not instant confirmation) with email notification notice

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None - all tasks completed as specified.

## User Setup Required

None - builds on existing PayFast configuration from Wave 2.

**Prerequisites:**
- Tenant must have PayFast enabled via Settings → Integrations → PayFast
- Invoice must have recipient tokens (from sendInvoice) or legacy publicToken

## Next Phase Readiness

**Ready for Wave 4:** Webhook processing and ITN handling
- Payment initiation complete - PayFast redirect URLs configured
- Return URLs include token for navigation after payment
- Need webhook endpoint to receive ITN notifications and update invoice status

**Integration points:**
- PaymentGatewayService.getPaymentUrl includes notifyUrl for webhooks
- Return URLs point to /payment/success and /payment/cancel
- Invoice token system supports tracking per-recipient views

---
*Phase: 3A-payfast-integration*
*Completed: 2026-01-21*
