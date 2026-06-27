# Pricing Enhancements Implementation Plan

> **Status:** Phase 2A Complete (Invoice System - Backend + Frontend), Phase 1 Complete (UI built, integration pending)
> **Created:** 2026-01-15
> **Updated:** 2026-01-15
> **Sprint:** Phase 2A Invoice System Frontend

---

## 🚨 IMPORTANT: For New Claude Sessions

If you're a new Claude instance picking up this work, read these files first to understand the system:

### Essential Reading (in order)

1. **This document** - Current implementation status and plans
2. **`docs/PAYMENTS_AND_PRICING_STRATEGY.md`** - Master strategy document covering PayFast, invoices, and the full Quote → Invoice → Payment flow
3. **`backend/prisma/schema.prisma`** - Database models (search for `Promotion`, `Product`, `Quote`, `Invoice`, `TenantBillingSettings`)
4. **`backend/src/modules/invoices/`** - Invoice backend (schema, service, controller, routes)
5. **`backend/src/modules/tenant-billing/`** - TenantBillingSettings module
6. **`backend/src/modules/quotes/quote.service.ts`** - Quote service including `convertToInvoice` method
7. **`backend/src/modules/promotions/`** - Promotion backend (schema, service, controller, routes)
8. **`backend/src/modules/products/rate-calculator.service.ts`** - Dynamic pricing calculation engine
9. **`frontend/src/pages/Promotions.tsx`** - Promotions list page
10. **`frontend/src/components/promotions/PromotionDialog.tsx`** - Create/edit promotion dialog
11. **`frontend/src/pages/ProductBuilder.tsx`** - Product builder with quantity tier integration
12. **`frontend/src/components/products/QuantityTierEditor.tsx`** - Quantity tier pricing UI

### Key Architectural Concepts

| Concept | Description |
|---------|-------------|
| **Multi-tenancy** | All data is tenant-scoped. Every query needs `tenantId`. |
| **Dynamic Pricing** | Products have variables that modify price. See `rate-calculator.service.ts`. |
| **Quantity Tiers** | Products can have volume-based pricing (stored in `quantityTiers` JSON field). |
| **Promotions** | Coupon codes with date validity, usage limits, product scope. Separate from product pricing. |
| **Scheduler** | Not just meetings - supports paid appointments linked to Products. |
| **Payment Status** | Payment processing NOT built yet. `paymentStatus` fields exist but are manual. |

### Current State Summary

**What's Built:**
- ✅ Quantity tier pricing (backend + UI in ProductBuilder)
- ✅ Promotion system (backend + Promotions page + create/edit dialog)
- ✅ Enhanced condition operators in rate calculator
- ✅ Product scope selector in promotion dialog
- ✅ **Invoice System (Phase 2A)** - Full backend + frontend implementation:
  - TenantBillingSettings module (VAT, banking, invoice numbering config)
  - Invoice model with full CRUD, lifecycle (finalize/cancel)
  - InvoiceLineItem with product linking and dynamic pricing support
  - PaymentTransaction model (manual recording)
  - Quote → Invoice conversion with bidirectional linking
  - Public invoice sharing (same pattern as quotes)
  - Activity tracking for invoice events
  - **Frontend UI:**
    - Invoice list page (Invoices.tsx) with stats, filtering, search
    - Invoice detail page (InvoiceDetail.tsx) with payment recording
    - Invoice builder (InvoiceBuilder.tsx) for create/edit
    - Public invoice page (PublicInvoicePage.tsx) for shared links
    - Navigation integration (sidebar + routes)

**What's NOT Built:**
- ❌ Invoice PDF generation (client-side rendering works, server-side PDF pending)
- ❌ PayFast payment gateway integration
- ❌ Promo code application in Quotes/Scheduler
- ❌ Scheduled auto-activation of promotions (needs cron job)
- ❌ Promotion visibility enhancements (status badges, notifications)

---

## Implementation Order (CRITICAL)

The following must be built **in this exact order** due to dependencies:

### Phase 2A: Invoice System (PREREQUISITE) ✅ BACKEND COMPLETE
**Why first:** Payments need something to pay. Invoices are the payment target.

**Backend Implementation (Complete):**
- ✅ TenantBillingSettings model (VAT, banking, invoice numbering config)
- ✅ Invoice model with CRUD, lifecycle (draft/pending/paid/cancelled)
- ✅ InvoiceLineItem with product linking and dynamic pricing
- ✅ PaymentTransaction model (manual recording)
- ✅ Quote → Invoice conversion with bidirectional linking
- ✅ Public invoice sharing routes
- ✅ Invoice activity event tracking

**API Endpoints Available:**
- `GET/POST /invoices` - List and create invoices
- `GET/PATCH/DELETE /invoices/:id` - Invoice CRUD
- `POST /invoices/:id/finalize` - Finalize draft invoice
- `POST /invoices/:id/cancel` - Cancel invoice
- `POST /invoices/:id/payments` - Record payment
- `GET /invoices/:id/payments` - List payments
- `DELETE /invoices/:id/payments/:paymentId` - Delete payment
- `POST/DELETE /invoices/:id/share` - Generate/revoke public link
- `GET /public/i/:token` - Public invoice view
- `GET/PATCH /tenant-billing` - Tenant billing settings
- `POST /quotes/:id/convert-to-invoice` - Convert accepted quote to invoice

**Frontend Implementation (Complete):**
- ✅ Invoice list page (`frontend/src/pages/Invoices.tsx`)
- ✅ Invoice create/edit forms (`frontend/src/pages/InvoiceBuilder.tsx`)
  - ✅ Dynamic/variable product support (reuses QuoteBuilder hooks)
  - ✅ Reconfigure button for dynamic products
- ✅ Invoice detail view (`frontend/src/pages/InvoiceDetail.tsx`)
- ✅ Public invoice page UI (`frontend/src/pages/public/PublicInvoicePage.tsx`)
- ✅ Quote → Invoice conversion button in QuoteDetail (for accepted quotes)
- ✅ API hooks (`frontend/src/hooks/api/useInvoices.ts`, `useTenantBilling.ts`, `usePublicInvoice.ts`)
- ✅ TypeScript types in `frontend/src/types/api.ts`
- ✅ Navigation & routes in `App.tsx`, `constants.ts`, `Sidebar.tsx`
- ⏳ Invoice PDF generation (server-side - pending)

See `docs/PAYMENTS_AND_PRICING_STRATEGY.md` → "Phase 2: Invoice System" for full schema.

### Phase 2B: PayFast Integration
**Why second:** Enables actual payment collection. Without this, all payment fields are manual-entry only.

- Payment provider configuration (per-tenant settings)
- PayFast link generation
- ITN (Instant Transaction Notification) webhook handler
- Payment transaction tracking
- Integration with Invoice, Quote, and Booking payment flows

See `docs/PAYMENTS_AND_PRICING_STRATEGY.md` → "Phase 3: PayFast Integration" for full details.

### Phase 2C: Promotion Integration (FINISH FEATURE)
**Why last:** Promotions are already usable for configuration, but need integration points to apply discounts.

1. **Quote Integration:**
   - Add promo code input to QuoteBuilder
   - Store promotion on Quote model
   - Apply discount to quote totals
   - Record usage in `promotion_usages`

2. **Scheduler/Booking Integration:**
   - Add promo code to booking price calculation
   - Apply discount to `calculatedPrice`
   - Store promotion reference on Booking

3. **Visibility Enhancements:**
   - Status badges (Active/Scheduled/Expired) on Promotions page
   - Dashboard notification for upcoming activations
   - Optional: Cron job for auto-activation based on dates

### Phase 3: Advanced Features (Future)
- User context in pricing (membership tiers, regional pricing)
- Time-based pricing rules
- Stripe integration (international payments)
- Recurring subscription management
- Refund handling

---

## Implementation Status

| Component | Status |
|-----------|--------|
| Database Migration | ✅ Complete |
| Backend Schemas | ✅ Complete |
| Backend Services | ✅ Complete |
| Backend Routes | ✅ Complete |
| Frontend Types | ✅ Complete |
| Frontend Hooks | ✅ Complete |
| Frontend UI - Promotions Page | ✅ Complete |
| Frontend UI - QuantityTierEditor | ✅ Complete |
| Frontend UI - ProductBuilder Integration | ✅ Complete |
| Frontend UI - Product Scope in Promotions | ✅ Complete |
| **Invoice System (Phase 2A)** | |
| - Invoice Database Migration | ✅ Complete |
| - TenantBillingSettings Module | ✅ Complete |
| - Invoice Backend (CRUD, lifecycle) | ✅ Complete |
| - PaymentTransaction Recording | ✅ Complete |
| - Quote → Invoice Conversion | ✅ Complete |
| - Public Invoice Routes | ✅ Complete |
| - Invoice Frontend UI | ✅ Complete |
| - Invoice PDF Generation | ⏳ Server-side pending |
| PayFast Integration | ❌ Not Started |
| Quote Promotion Integration | ❌ Not Started |
| Scheduler Promotion Integration | ❌ Not Started |
| Promotion Auto-Activation | ❌ Not Started |
| Integration Tests | ⏳ Pending |

---

This document details the implementation plan for Phase 1 pricing enhancements: Quantity Tier Pricing, Promotions/Coupons, and Enhanced Condition Operators.

---

## Table of Contents

1. [Discovery Summary](#discovery-summary)
2. [Implementation Approach](#implementation-approach)
3. [Phase 1A: Quantity Tier Pricing](#phase-1a-quantity-tier-pricing)
4. [Phase 1B: Promotion System](#phase-1b-promotion-system)
5. [Phase 1C: Enhanced Condition Operators](#phase-1c-enhanced-condition-operators)
6. [Files to Change](#files-to-change)
7. [Migration Strategy](#migration-strategy)
8. [UI/UX Design](#uiux-design)
9. [Testing Strategy](#testing-strategy)

---

## Discovery Summary

### Existing Patterns Found

**Backend:**
- Service pattern: `ProductService` in `product.service.ts` with typed methods
- Schema validation: Zod schemas in `product.schema.ts`
- Calculator: `RateCalculatorService` with formula: `(Base × Quantity × Modifiers) + Per-Unit Costs + Add-Ons - Discounts + Percentages`
- Routes: RESTful patterns in `product.routes.ts`
- Migrations: Prisma migrate with descriptive naming convention `YYYYMMDD_description`

**Frontend:**
- Types: Centralized in `types/api.ts`
- API hooks: React Query patterns in `hooks/api/useProducts.ts`
- Pages: `ProductDetail.tsx` (view), `ProductBuilder.tsx` (create/edit)
- Components: `VariableCard`, `VariableEditor` for variable display/editing
- Settings: Tab-based layout in `Settings.tsx` with component separation

**Database:**
- Product model with JSON fields for flexible data (`customFields`, `conditions`)
- Proper indexing on tenant-scoped queries
- Soft deletes with `deletedAt` pattern

### Key Constraints

1. Multi-tenancy: All queries must be tenant-scoped
2. Type safety: Full TypeScript with no `any` (or minimal justified use)
3. Consistency: Follow existing service/controller/routes pattern
4. Migrations: Production-grade, no `db push`

---

## Implementation Approach

### Architecture Decisions

1. **Quantity Tiers:** Add as JSON field on Product (like `customFields`)
   - Keeps schema flexible
   - Calculator applies tiers during calculation
   - UI shows tier editor on ProductBuilder

2. **Promotions:** New module with full CRUD
   - Separate table for proper querying/reporting
   - Usage tracking in separate table
   - Validation endpoint for public use

3. **Condition Operators:** Extend existing schema
   - Backward compatible with existing `equals`
   - New operators: `gt`, `gte`, `lt`, `lte`, `in`, `not_in`, `not_equals`

### Implementation Order

1. Database migrations (all three features in single migration)
2. Backend schemas and types
3. Backend services
4. Backend routes/controllers
5. Frontend types
6. Frontend hooks
7. Frontend UI components
8. Integration testing

---

## Phase 1A: Quantity Tier Pricing

### Schema Addition

```typescript
// Add to product.schema.ts
export const quantityTierSchema = z.object({
  minQty: z.number().min(1),
  maxQty: z.number().nullable(), // null = unlimited
  unitPrice: z.number().min(0),
  label: z.string().max(100).optional(), // e.g., "Bulk discount"
});

export const quantityTiersSchema = z.array(quantityTierSchema).optional().nullable();

export const quantityTierModeSchema = z.enum(['per_unit', 'graduated']).optional().default('per_unit');
```

### Database Addition

```prisma
model Product {
  // ... existing fields

  quantityTiers     Json?     @map("quantity_tiers")
  quantityTierMode  String?   @default("per_unit") @map("quantity_tier_mode") @db.VarChar(20)
}
```

### Calculator Changes

Location: `rate-calculator.service.ts`

```typescript
// In calculate() method, after quantity validation, before base price usage:

private getEffectiveBasePrice(
  product: Product,
  quantity: number
): { basePrice: number; tierApplied: QuantityTier | null } {
  const basePrice = Number(product.basePrice);

  if (!product.quantityTiers) {
    return { basePrice, tierApplied: null };
  }

  const tiers = product.quantityTiers as QuantityTier[];

  // Sort tiers by minQty ascending
  const sortedTiers = [...tiers].sort((a, b) => a.minQty - b.minQty);

  // Find applicable tier (last tier where minQty <= quantity)
  let applicableTier: QuantityTier | null = null;
  for (const tier of sortedTiers) {
    if (quantity >= tier.minQty) {
      if (tier.maxQty === null || quantity <= tier.maxQty) {
        applicableTier = tier;
      }
    }
  }

  if (applicableTier) {
    return { basePrice: applicableTier.unitPrice, tierApplied: applicableTier };
  }

  return { basePrice, tierApplied: null };
}
```

### API Endpoints

```
PUT /api/products/:id/tiers
  Body: { tiers: QuantityTier[], mode: 'per_unit' | 'graduated' }

DELETE /api/products/:id/tiers
  Removes quantity tiers from product
```

### UI Component: QuantityTierEditor

Location: `frontend/src/components/products/QuantityTierEditor.tsx`

```
┌─────────────────────────────────────────────────────────────────┐
│  Quantity Pricing                                               │
│  ─────────────────────────────────────────────────────────────  │
│                                                                  │
│  ☑ Enable quantity-based pricing                                │
│                                                                  │
│  Mode: ○ Per Unit (same price for all)  ○ Graduated (tiered)   │
│                                                                  │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  From    To        Price/Unit   Label                   │   │
│  ├─────────────────────────────────────────────────────────┤   │
│  │  [1  ]   [9   ]    [R150.00]   [Standard       ]   [×]  │   │
│  │  [10 ]   [49  ]    [R130.00]   [Bulk discount  ]   [×]  │   │
│  │  [50 ]   [∞   ]    [R110.00]   [Wholesale      ]   [×]  │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                  │
│  [+ Add Tier]                                                   │
│                                                                  │
│  Preview:                                                       │
│  • 5 units → R750.00 (R150.00/unit)                            │
│  • 25 units → R3,250.00 (R130.00/unit)                         │
│  • 100 units → R11,000.00 (R110.00/unit)                       │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## Phase 1B: Promotion System

### Database Schema

```prisma
model Promotion {
  id                String          @id @default(uuid())
  tenantId          String          @map("tenant_id")

  // Identification
  code              String          // Uppercase, alphanumeric + dash/underscore
  name              String          // Display name
  description       String?

  // Discount configuration
  type              PromotionType   // percentage, fixed_amount
  value             Decimal         @db.Decimal(15, 2)

  // Constraints
  minPurchase       Decimal?        @map("min_purchase") @db.Decimal(15, 2)
  maxDiscount       Decimal?        @map("max_discount") @db.Decimal(15, 2)

  // Validity period
  startsAt          DateTime        @map("starts_at")
  endsAt            DateTime?       @map("ends_at")

  // Usage limits
  usageLimit        Int?            @map("usage_limit")
  usageCount        Int             @default(0) @map("usage_count")
  perCustomerLimit  Int?            @map("per_customer_limit")

  // Scope (empty = all products)
  productIds        String[]        @map("product_ids")

  // Status
  isActive          Boolean         @default(true) @map("is_active")

  // Audit
  createdBy         String          @map("created_by")
  createdAt         DateTime        @default(now()) @map("created_at")
  updatedAt         DateTime        @updatedAt @map("updated_at")

  // Relations
  tenant            Tenant          @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  usages            PromotionUsage[]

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

  // What was this used on?
  contactId       String?     @map("contact_id")
  quoteId         String?     @map("quote_id")
  invoiceId       String?     @map("invoice_id")
  bookingId       String?     @map("booking_id")

  // Amount discounted
  discountAmount  Decimal     @map("discount_amount") @db.Decimal(15, 2)

  usedAt          DateTime    @default(now()) @map("used_at")

  promotion       Promotion   @relation(fields: [promotionId], references: [id], onDelete: Cascade)

  @@index([promotionId])
  @@index([tenantId, contactId])
  @@map("promotion_usages")
}

enum PromotionType {
  percentage
  fixed_amount
}
```

### Backend Module Structure

```
backend/src/modules/promotions/
├── promotion.schema.ts      # Zod validation schemas
├── promotion.service.ts     # Business logic
├── promotion.controller.ts  # Request handlers
└── promotion.routes.ts      # Route definitions
```

### API Endpoints

```
GET    /api/promotions                    # List promotions
POST   /api/promotions                    # Create promotion
GET    /api/promotions/:id                # Get promotion
PUT    /api/promotions/:id                # Update promotion
DELETE /api/promotions/:id                # Delete promotion
POST   /api/promotions/validate           # Validate promo code (public-safe)
GET    /api/promotions/:id/stats          # Get usage statistics

// Public endpoint (no auth, but needs tenant context)
POST   /api/public/promotions/validate    # Validate code + calculate discount
  Body: { code: string, subtotal: number, productIds?: string[] }
  Returns: { valid: boolean, discount: number, message?: string }
```

### Promotion Service Methods

```typescript
class PromotionService {
  // CRUD
  async list(request: FastifyRequest, query: ListPromotionsQuery): Promise<ListPromotionsResponse>
  async getById(request: FastifyRequest, id: string): Promise<PromotionResponse>
  async create(request: FastifyRequest, data: CreatePromotionInput): Promise<PromotionResponse>
  async update(request: FastifyRequest, id: string, data: UpdatePromotionInput): Promise<PromotionResponse>
  async delete(request: FastifyRequest, id: string): Promise<void>

  // Validation
  async validateCode(
    tenantId: string,
    code: string,
    subtotal: number,
    productIds?: string[],
    contactId?: string
  ): Promise<PromotionValidationResult>

  // Usage
  async recordUsage(
    promotionId: string,
    data: RecordUsageInput
  ): Promise<void>

  async getStats(request: FastifyRequest, id: string): Promise<PromotionStatsResponse>
}
```

### UI: Promotions Management Page

Location: `frontend/src/pages/Promotions.tsx`

Add to sidebar under "Sales" section or as a settings sub-page.

```
┌─────────────────────────────────────────────────────────────────┐
│  Promotions                                     [+ New Promotion]│
│  ─────────────────────────────────────────────────────────────  │
│                                                                  │
│  Active (3)     Scheduled (1)     Expired (5)     All (9)       │
│  ─────────────────────────────────────────────────────────────  │
│                                                                  │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ SUMMER20              Active                            │   │
│  │ Summer Sale 2026      20% off                          │   │
│  │ Valid: Jan 1 - Jan 31, 2026                            │   │
│  │ Used: 45 / 100 times  •  R12,450 total discounted     │   │
│  │                                          [Edit] [...]   │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                  │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ WELCOME50             Active                            │   │
│  │ New Customer Discount  R50 off                         │   │
│  │ Valid: Always  •  Min purchase: R300                   │   │
│  │ Used: 128 times (unlimited)  •  R6,400 discounted     │   │
│  │                                          [Edit] [...]   │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### UI: Create/Edit Promotion Dialog

```
┌─────────────────────────────────────────────────────────────────┐
│  Create Promotion                                          [×]  │
│  ─────────────────────────────────────────────────────────────  │
│                                                                  │
│  Code *                                                         │
│  [SUMMER20               ]  (uppercase, no spaces)             │
│                                                                  │
│  Display Name *                                                 │
│  [Summer Sale 2026       ]                                     │
│                                                                  │
│  Description                                                    │
│  [Get 20% off all products during our summer sale...       ]   │
│                                                                  │
│  ─────────────────────────────────────────────────────────────  │
│  Discount                                                       │
│                                                                  │
│  Type: ○ Percentage  ○ Fixed Amount                            │
│                                                                  │
│  Value *                      Maximum Discount                  │
│  [20        ] %               [R1000.00    ] (optional)        │
│                                                                  │
│  Minimum Purchase                                               │
│  [R0.00      ] (optional)                                      │
│                                                                  │
│  ─────────────────────────────────────────────────────────────  │
│  Validity                                                       │
│                                                                  │
│  Start Date *                 End Date                          │
│  [2026-01-01]                 [2026-01-31] (optional)          │
│                                                                  │
│  ─────────────────────────────────────────────────────────────  │
│  Usage Limits                                                   │
│                                                                  │
│  Total Uses                   Per Customer                      │
│  [100       ] (∞ if empty)    [1         ] (∞ if empty)        │
│                                                                  │
│  ─────────────────────────────────────────────────────────────  │
│  Product Scope                                                  │
│                                                                  │
│  ○ All Products                                                 │
│  ○ Specific Products                                            │
│    [Select products...]                                         │
│                                                                  │
│  ─────────────────────────────────────────────────────────────  │
│                                                                  │
│                               [Cancel]  [Create Promotion]      │
└─────────────────────────────────────────────────────────────────┘
```

### UI: Apply Promotion in Quote Builder

Add promo code input to QuoteBuilder.tsx:

```
┌─────────────────────────────────────────────────────────────────┐
│  Quote Summary                                                   │
│  ─────────────────────────────────────────────────────────────  │
│                                                                  │
│  Subtotal                                    R15,200.00         │
│                                                                  │
│  Promo Code                                                     │
│  [SUMMER20        ] [Apply]                                     │
│  ✓ SUMMER20 applied: 20% off (-R3,040.00)                      │
│                                                                  │
│  Discount                                    -R3,040.00         │
│  VAT (15%)                                    R1,824.00         │
│  ─────────────────────────────────────────────────────────────  │
│  Total                                       R13,984.00         │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## Phase 1C: Enhanced Condition Operators

### Schema Changes

Update `product.schema.ts`:

```typescript
// Enhanced condition operators
export const conditionOperatorSchema = z.enum([
  'equals',
  'not_equals',
  'gt',      // greater than
  'gte',     // greater than or equal
  'lt',      // less than
  'lte',     // less than or equal
  'in',      // value in array
  'not_in',  // value not in array
]);

export const conditionMatchSchema = z.object({
  variableName: z.string(),
  operator: conditionOperatorSchema.optional().default('equals'),
  value: z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.array(z.union([z.string(), z.number()])), // For 'in' and 'not_in'
  ]),
});
```

### Calculator Changes

Update `evaluateConditions` in `rate-calculator.service.ts`:

```typescript
private evaluateCondition(
  actual: unknown,
  operator: ConditionOperator,
  expected: ConditionValue
): boolean {
  switch (operator) {
    case 'equals':
      return this.valuesEqual(actual, expected);

    case 'not_equals':
      return !this.valuesEqual(actual, expected);

    case 'gt':
      return typeof actual === 'number' && typeof expected === 'number' && actual > expected;

    case 'gte':
      return typeof actual === 'number' && typeof expected === 'number' && actual >= expected;

    case 'lt':
      return typeof actual === 'number' && typeof expected === 'number' && actual < expected;

    case 'lte':
      return typeof actual === 'number' && typeof expected === 'number' && actual <= expected;

    case 'in':
      if (!Array.isArray(expected)) return false;
      return expected.some(v => this.valuesEqual(actual, v));

    case 'not_in':
      if (!Array.isArray(expected)) return true;
      return !expected.some(v => this.valuesEqual(actual, v));

    default:
      return this.valuesEqual(actual, expected);
  }
}
```

### UI: Enhanced Condition Editor

Update condition editor in ProductBuilder.tsx:

```
┌─────────────────────────────────────────────────────────────────┐
│  Conditional Logic                                              │
│  ─────────────────────────────────────────────────────────────  │
│                                                                  │
│  Show this variable when:                                       │
│  Variable: [quantity      ▼]                                    │
│  Operator: [is at least   ▼]    // gte                         │
│  Value:    [10            ]                                     │
│                                                                  │
│  Operators available:                                           │
│  • equals          - is exactly                                 │
│  • not_equals      - is not                                     │
│  • gt              - is greater than                            │
│  • gte             - is at least                                │
│  • lt              - is less than                               │
│  • lte             - is at most                                 │
│  • in              - is one of                                  │
│  • not_in          - is not one of                              │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## Files to Change

### Backend

| File | Change Type | Description |
|------|-------------|-------------|
| `prisma/schema.prisma` | Modify | Add quantityTiers, Promotion, PromotionUsage |
| `prisma/migrations/2026XXXX_pricing_enhancements` | New | Migration file |
| `src/modules/products/product.schema.ts` | Modify | Add tier schemas, enhance conditions |
| `src/modules/products/product.service.ts` | Modify | Add tier CRUD methods |
| `src/modules/products/rate-calculator.service.ts` | Modify | Apply tiers, enhance conditions |
| `src/modules/products/product.routes.ts` | Modify | Add tier endpoints |
| `src/modules/promotions/` | New | Entire new module |
| `src/modules/promotions/promotion.schema.ts` | New | Zod schemas |
| `src/modules/promotions/promotion.service.ts` | New | Business logic |
| `src/modules/promotions/promotion.controller.ts` | New | Request handlers |
| `src/modules/promotions/promotion.routes.ts` | New | Routes |
| `src/app.ts` | Modify | Register promotion routes |

### Frontend

| File | Change Type | Description |
|------|-------------|-------------|
| `src/types/api.ts` | Modify | Add tier types, promotion types, condition operators |
| `src/hooks/api/useProducts.ts` | Modify | Add tier mutation hooks |
| `src/hooks/api/usePromotions.ts` | New | Promotion API hooks |
| `src/pages/Promotions.tsx` | New | Promotions list page |
| `src/pages/ProductBuilder.tsx` | Modify | Add tier editor, enhance condition UI |
| `src/components/products/QuantityTierEditor.tsx` | New | Tier configuration UI |
| `src/components/products/ConditionEditor.tsx` | New/Modify | Enhanced condition UI |
| `src/components/promotions/` | New | Promotion components |
| `src/components/promotions/PromotionCard.tsx` | New | List item card |
| `src/components/promotions/PromotionForm.tsx` | New | Create/edit form |
| `src/pages/QuoteBuilder.tsx` | Modify | Add promo code input |
| `src/App.tsx` | Modify | Add promotions route |

---

## Migration Strategy

### Single Migration Approach

Create one migration covering all Phase 1 changes:

```bash
npx prisma migrate dev --name pricing_enhancements_phase1
```

### Migration SQL Preview

```sql
-- Add quantity tiers to products
ALTER TABLE "products" ADD COLUMN "quantity_tiers" JSONB;
ALTER TABLE "products" ADD COLUMN "quantity_tier_mode" VARCHAR(20) DEFAULT 'per_unit';

-- Create promotions table
CREATE TABLE "promotions" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "code" VARCHAR(50) NOT NULL,
  "name" VARCHAR(200) NOT NULL,
  "description" TEXT,
  "type" VARCHAR(20) NOT NULL,
  "value" DECIMAL(15,2) NOT NULL,
  "min_purchase" DECIMAL(15,2),
  "max_discount" DECIMAL(15,2),
  "starts_at" TIMESTAMP NOT NULL,
  "ends_at" TIMESTAMP,
  "usage_limit" INTEGER,
  "usage_count" INTEGER NOT NULL DEFAULT 0,
  "per_customer_limit" INTEGER,
  "product_ids" TEXT[] NOT NULL DEFAULT '{}',
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_by" UUID NOT NULL,
  "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMP NOT NULL DEFAULT NOW(),
  CONSTRAINT "promotions_tenant_code_unique" UNIQUE ("tenant_id", "code")
);

CREATE INDEX "promotions_tenant_id_idx" ON "promotions"("tenant_id");
CREATE INDEX "promotions_tenant_id_is_active_idx" ON "promotions"("tenant_id", "is_active");
CREATE INDEX "promotions_code_idx" ON "promotions"("code");

-- Create promotion usages table
CREATE TABLE "promotion_usages" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "promotion_id" UUID NOT NULL REFERENCES "promotions"("id") ON DELETE CASCADE,
  "tenant_id" UUID NOT NULL,
  "contact_id" UUID,
  "quote_id" UUID,
  "invoice_id" UUID,
  "booking_id" UUID,
  "discount_amount" DECIMAL(15,2) NOT NULL,
  "used_at" TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX "promotion_usages_promotion_id_idx" ON "promotion_usages"("promotion_id");
CREATE INDEX "promotion_usages_tenant_contact_idx" ON "promotion_usages"("tenant_id", "contact_id");

-- Create enum for promotion type
CREATE TYPE "PromotionType" AS ENUM ('percentage', 'fixed_amount');
```

### Rollback Plan

If migration fails:
1. Check error message for specific constraint/type issue
2. Fix in schema.prisma
3. Re-run migration
4. DO NOT use `db push` or `--skip-seed`

---

## UI/UX Design

### Design Principles

1. **Progressive Disclosure:** Show advanced features (tiers, conditions) only when enabled
2. **Inline Feedback:** Validate promo codes immediately, show applied discount
3. **Consistency:** Follow existing card/form patterns from ProductBuilder
4. **Mobile-Friendly:** Tier editor and promo inputs work on smaller screens

### Component Reuse

- Use existing `Card`, `Button`, `Input`, `Select` from shadcn/ui
- Follow `VariableEditor` pattern for `TierEditor`
- Use `Dialog` for promotion create/edit (like other settings)
- Use `Badge` for status indicators (Active, Expired, etc.)

### Accessibility

- All form inputs have proper labels
- Error messages linked via `aria-describedby`
- Keyboard navigation for tier list (add/remove/reorder)
- Focus management in dialogs

---

## Testing Strategy

### Backend Unit Tests

Location: `backend/src/modules/products/__tests__/`

```typescript
// rate-calculator.service.test.ts
describe('RateCalculatorService', () => {
  describe('quantity tiers', () => {
    it('applies correct tier for quantity', () => {});
    it('falls back to base price when no tier matches', () => {});
    it('handles graduated pricing mode', () => {});
  });

  describe('enhanced conditions', () => {
    it('evaluates gte operator correctly', () => {});
    it('evaluates in operator with array', () => {});
    it('handles type coercion for comparisons', () => {});
  });
});

// promotion.service.test.ts
describe('PromotionService', () => {
  it('validates active promotion', () => {});
  it('rejects expired promotion', () => {});
  it('enforces usage limits', () => {});
  it('enforces per-customer limits', () => {});
  it('applies percentage discount correctly', () => {});
  it('applies fixed amount discount correctly', () => {});
  it('respects max discount cap', () => {});
  it('validates min purchase requirement', () => {});
});
```

### Manual Testing Checklist

- [ ] Create product with quantity tiers
- [ ] Verify calculator applies correct tier
- [ ] Create promotion with all options
- [ ] Apply promotion in quote builder
- [ ] Verify usage count increments
- [ ] Test expired promotion rejection
- [ ] Test enhanced conditions in product variables
- [ ] Verify UI updates in real-time

---

## Verification Steps

After implementation:

1. **TypeScript:** `cd backend && npm run typecheck`
2. **Build:** `cd backend && npm run build`
3. **Migration:** `npx prisma migrate deploy`
4. **Frontend Types:** `cd frontend && npm run typecheck`
5. **Frontend Build:** `cd frontend && npm run build`
6. **Manual Test:** Create product with tiers, create promotion, apply in quote

---

## What Was Implemented (2026-01-15)

### Files Created

**Backend:**
- `prisma/migrations/20260115_pricing_enhancements_phase1/migration.sql` - Database migration
- `src/modules/promotions/promotion.schema.ts` - Promotion validation schemas
- `src/modules/promotions/promotion.service.ts` - Promotion business logic
- `src/modules/promotions/promotion.controller.ts` - HTTP handlers
- `src/modules/promotions/promotion.routes.ts` - Route definitions

**Frontend:**
- `src/hooks/api/usePromotions.ts` - React Query hooks for promotions

### Files Modified

**Backend:**
- `prisma/schema.prisma` - Added Promotion, PromotionUsage models, quantityTiers field to Product
- `src/modules/products/product.schema.ts` - Added quantity tier types, enhanced condition operators
- `src/modules/products/product.service.ts` - Added updateQuantityTiers, removeQuantityTiers methods
- `src/modules/products/product.controller.ts` - Added quantity tier endpoints
- `src/modules/products/product.routes.ts` - Added quantity tier routes
- `src/modules/products/rate-calculator.service.ts` - Added tier pricing calculation, enhanced operator evaluation
- `src/app.ts` - Registered promotion routes

**Frontend:**
- `src/types/api.ts` - Added QuantityTier, Promotion, enhanced operator types
- `src/hooks/api/useProducts.ts` - Added useUpdateQuantityTiers, useRemoveQuantityTiers
- `src/hooks/api/index.ts` - Exported promotion hooks

### New API Endpoints

**Products:**
- `PUT /products/:id/quantity-tiers` - Update quantity tiers
- `DELETE /products/:id/quantity-tiers` - Remove quantity tiers

**Promotions:**
- `GET /promotions` - List promotions
- `GET /promotions/:id` - Get promotion
- `POST /promotions` - Create promotion
- `PATCH /promotions/:id` - Update promotion
- `DELETE /promotions/:id` - Delete promotion
- `POST /promotions/validate` - Validate promotion code
- `POST /promotions/apply` - Apply promotion (record usage)
- `GET /promotions/:id/usage` - Get usage history

---

## Quote Integration Plan (Phase 2)

### Overview

The quote integration will allow users to apply promotion codes when creating or editing quotes. This requires changes to both the QuoteBuilder and QuoteDetail pages, plus backend changes to store and validate promotions on quotes.

### Database Changes Required

The Quote model needs to store promotion information:

```prisma
model Quote {
  // ... existing fields

  // Promotion (Phase 2)
  promotionId       String?   @map("promotion_id")
  promotionCode     String?   @map("promotion_code")
  promotionDiscount Decimal?  @map("promotion_discount") @db.Decimal(15, 2)

  promotion         Promotion? @relation(fields: [promotionId], references: [id])
}
```

### Backend Changes Required

1. **Quote Schema (`quote.schema.ts`):**
   - Add `promotionCode` to CreateQuoteInput and UpdateQuoteInput
   - Add promotion fields to QuoteResponse

2. **Quote Service (`quote.service.ts`):**
   - On create/update: validate promotion code if provided
   - Calculate discount and store on quote
   - Record usage in `promotion_usages` table
   - Recalculate totals with discount

3. **Quote Routes:**
   - Add endpoint `POST /quotes/:id/apply-promotion`
   - Add endpoint `DELETE /quotes/:id/remove-promotion`

### Frontend Changes Required

1. **QuoteBuilder.tsx:**
   - Add promo code input field in the summary section
   - Add "Apply" button that calls promotion validation
   - Show applied discount inline with success message
   - Allow removing applied promotion
   - Pass promotion data when saving quote

2. **QuoteDetail.tsx:**
   - Display applied promotion in quote summary
   - Show discount amount in breakdown
   - Consider allowing promotion edit from detail view

3. **New Components:**
   - `PromoCodeInput.tsx` - Reusable component for promo code entry
   - Can be used in QuoteBuilder, public quote page, future checkout

### UI Mockup (QuoteBuilder)

```
┌─────────────────────────────────────────────────────────────────┐
│  Quote Summary                                                   │
│  ─────────────────────────────────────────────────────────────  │
│                                                                  │
│  Subtotal                                    R15,200.00         │
│                                                                  │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  Promo Code                                              │   │
│  │  [SUMMER20        ] [Apply]                              │   │
│  │                                                          │   │
│  │  ✓ SUMMER20 applied - Summer Sale 2026                  │   │
│  │    20% discount (-R3,040.00)               [Remove]     │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                  │
│  Discount                                    -R3,040.00         │
│  VAT (15%)                                    R1,824.00         │
│  ─────────────────────────────────────────────────────────────  │
│  Total                                       R13,984.00         │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Implementation Steps

1. **Migration:** Add promotion fields to quotes table
2. **Backend Schemas:** Update quote schemas
3. **Backend Service:** Add promotion validation/application logic
4. **Frontend Types:** Update Quote type with promotion fields
5. **Frontend Hooks:** Add useApplyPromotion, useRemovePromotion
6. **PromoCodeInput Component:** Create reusable promo input
7. **QuoteBuilder Integration:** Add promo section to summary
8. **QuoteDetail Integration:** Show applied promotion
9. **Public Quote Page:** Allow promo code entry for guest users

### Validation Logic

When applying a promotion:
1. Check code is valid and active
2. Check current date is within valid period
3. Check usage limits not exceeded
4. Check per-customer limit (if contact is linked)
5. Check minimum purchase requirement against subtotal
6. Check product scope matches line items (if restricted)

### State Management Considerations

- Promotion validation should happen client-side for UX (immediate feedback)
- Final validation must happen server-side when saving quote
- If quote is edited and items change, re-validate promotion eligibility
- If promotion becomes invalid, show warning but allow save without promotion

### Public Quote Page Integration

When a guest views a shared quote:
1. Show promo code input if quote doesn't have one applied
2. Validate against public endpoint (no auth required)
3. Update displayed totals in real-time
4. Store promo code in localStorage for session persistence
5. Include in quote acceptance/response

---

## UI Implementation Completed (2026-01-15)

### Files Created

**Frontend:**
- `src/pages/Promotions.tsx` - Full promotions list page with filtering
- `src/components/promotions/PromotionDialog.tsx` - Create/edit promotion dialog
- `src/components/promotions/index.ts` - Component exports
- `src/components/products/QuantityTierEditor.tsx` - Tier pricing editor with live preview

### Files Modified

**Frontend:**
- `src/lib/constants.ts` - Added Promotions to navigation
- `src/components/layout/Sidebar.tsx` - Added Tag icon for promotions
- `src/App.tsx` - Added Promotions route and lazy import
- `src/components/products/index.ts` - Exported QuantityTierEditor
- `src/pages/ProductBuilder.tsx` - Integrated QuantityTierEditor with checkbox toggle

### Key Features Implemented

1. **Promotions Page:**
   - List view with card-based display
   - Filter by status (Active/Scheduled/Expired/All)
   - Search by code or name
   - Usage statistics display
   - Create/Edit dialog with full field support

2. **QuantityTierEditor:**
   - Mode selection (Per Unit / Graduated)
   - Dynamic tier table with add/remove
   - Auto-adjusting quantity ranges
   - Live preview calculator
   - Integrated into ProductBuilder with checkbox toggle

---

## Invoice Frontend Implementation (2026-01-15)

### Files Created

**Frontend:**
- `src/pages/Invoices.tsx` - Invoice list page with:
  - Stats cards (Total, Value, Paid, Overdue)
  - Search and status filtering
  - Table with action dropdowns (View, Edit, Finalize, Send, Record Payment, Download PDF, Cancel, Delete)

- `src/pages/InvoiceDetail.tsx` - Invoice detail page with:
  - Status badge header with action buttons
  - 2/3 + 1/3 layout (main content + sidebar)
  - Line items table with totals
  - Payment history sidebar
  - Dialogs: Send Invoice, Record Payment, Share Link

- `src/pages/InvoiceBuilder.tsx` - Create/edit invoice form with:
  - Client selection (Company/Contact comboboxes)
  - Billing details auto-population
  - Line items table with product search
  - Notes, Terms, Payment Instructions fields
  - Summary sidebar with totals

- `src/pages/public/PublicInvoicePage.tsx` - Public invoice view with:
  - Payment status cards (Paid, Partial, Overdue, Cancelled)
  - Payment instructions display
  - Invoice header with dates and status
  - Line items and totals breakdown
  - Payment history section
  - Download PDF and Print buttons

- `src/hooks/api/useInvoices.ts` - Invoice API hooks:
  - `useInvoices`, `useInvoice` - List and detail queries
  - `useCreateInvoice`, `useUpdateInvoice`, `useDeleteInvoice` - CRUD mutations
  - `useFinalizeInvoice`, `useCancelInvoice` - Lifecycle mutations
  - `useSendInvoice` - Send invoice email
  - `useRecordPayment`, `useInvoicePayments`, `useDeletePayment` - Payment management
  - `useGenerateInvoiceShareLink`, `useRevokeInvoiceShareLink` - Public sharing
  - `useDownloadInvoicePDF`, `usePrintInvoicePDF` - PDF generation
  - `useConvertQuoteToInvoice` - Quote conversion

- `src/hooks/api/useTenantBilling.ts` - Tenant billing hooks:
  - `useTenantBillingSettings` - Get settings query
  - `useTenantBankDetails` - Get bank details
  - `useUpdateTenantBillingSettings` - Update mutation

- `src/hooks/api/usePublicInvoice.ts` - Public invoice hooks:
  - `usePublicInvoice` - Fetch by token
  - `useDownloadPublicInvoicePDF` - Download PDF

### Files Modified

**Frontend:**
- `src/types/api.ts` - Added Invoice types:
  - `InvoiceStatus`, `PaymentMethod`, `InvoiceRecipientType`, `PaymentTransactionStatus`
  - `Invoice`, `InvoiceLineItem`, `InvoiceRecipient`, `PaymentTransaction`
  - `CreateInvoiceData`, `UpdateInvoiceData`, `CreateInvoiceLineItem`
  - `INVOICE_STATUS_CONFIG`, `PAYMENT_METHOD_LABELS`

- `src/hooks/api/index.ts` - Added exports for invoice hooks

- `src/App.tsx` - Added:
  - Lazy imports for Invoices, InvoiceDetail, InvoiceBuilder, PublicInvoicePage
  - Routes: `/invoices`, `/invoices/new`, `/invoices/:id`, `/invoices/:id/edit`, `/i/:token`

- `src/lib/constants.ts` - Added:
  - "Invoices" to NAVIGATION_ITEMS
  - "/invoices" to NAV_GROUPS Sales section

- `src/components/layout/Sidebar.tsx` - Added:
  - Receipt icon import from lucide-react
  - `/invoices` to navigationIcons mapping

- `src/utils/format.ts` - Added:
  - `formatDateTime` function for displaying dates with times

### API Endpoints Used

The frontend consumes these backend endpoints (all implemented previously):

```
GET    /invoices                    - List invoices
POST   /invoices                    - Create invoice
GET    /invoices/:id                - Get invoice
PATCH  /invoices/:id                - Update invoice
DELETE /invoices/:id                - Delete invoice
POST   /invoices/:id/finalize       - Finalize draft
POST   /invoices/:id/cancel         - Cancel invoice
POST   /invoices/:id/send           - Send invoice email
POST   /invoices/:id/payments       - Record payment
GET    /invoices/:id/payments       - List payments
DELETE /invoices/:id/payments/:pid  - Delete payment
POST   /invoices/:id/share          - Generate share link
DELETE /invoices/:id/share          - Revoke share link
GET    /invoices/:id/pdf            - Download PDF
GET    /public/i/:token             - Public invoice view
GET    /public/i/:token/pdf         - Public PDF download
GET    /tenant-billing              - Get billing settings
PATCH  /tenant-billing              - Update billing settings
POST   /quotes/:id/convert-to-invoice - Convert quote
```

---

## Next Steps (Updated 2026-01-15)

### Completed (Phase 1)
1. ~~Review this plan~~ ✅
2. ~~Create database migration~~ ✅
3. ~~Implement backend changes~~ ✅
4. ~~Implement frontend types/hooks~~ ✅
5. ~~Implement frontend UI components~~ ✅
6. ~~Add product scope selector to PromotionDialog~~ ✅

### Remaining Work (in order)

**Phase 2A: Invoice System** ✅ COMPLETE (with gaps - see below)
- [x] Create TenantBillingSettings model (VAT, banking, invoice numbering)
- [x] Create Invoice, InvoiceLineItem, InvoiceRecipient models
- [x] Create PaymentTransaction model (for manual recording now, PayFast later)
- [x] Add invoiceId to Quote model (bidirectional link)
- [x] Create invoice module (schema, service, controller, routes)
- [x] Implement Quote → Invoice conversion (backend only)
- [x] Create public invoice page (frontend)
- [x] Create invoice list page (frontend)
- [x] Create invoice detail page (frontend)
- [x] Create invoice builder page (frontend)
- [x] Add navigation & routes (frontend)
- [x] **Quote → Invoice conversion UI** - "Convert to Invoice" button in QuoteDetail for accepted quotes, "View Invoice" if already converted
- [x] **Dynamic/variable product support in InvoiceBuilder** - Reuses QuoteBuilder hooks (useQuoteLineItems, useDynamicProductConfig, useQuoteCalculations)
- [ ] **DEFERRED:** Rename QuoteTemplate → DocumentTemplate (reverted - breaks existing code)
- [ ] **GAP:** Template support in InvoiceBuilder
- [ ] Implement Booking → Invoice generation (deferred - needs scheduler integration)
- [ ] Add invoice PDF generation (server-side - pending)
- [ ] Add invoice email sending (pending - uses existing email infrastructure)
- [ ] Implement overdue detection cron job (pending)

**Phase 2B: PayFast Integration**
- [ ] Create PaymentProvider model (per-tenant credentials)
- [ ] Create payments module
- [ ] Implement PayFast provider service
- [ ] Add payment link generation
- [ ] Implement ITN webhook handler
- [ ] Connect PaymentTransaction to PayFast webhooks
- [ ] Add tenant payment settings UI

**Phase 2C: Promotion Integration**
- [ ] Add promotion fields to Quote model
- [ ] Add promotion fields to Invoice model
- [ ] Add promo code input to QuoteBuilder
- [ ] Add promo code to scheduler booking price calculation
- [ ] Add status badges to Promotions page (Active/Scheduled/Expired)
- [ ] (Optional) Add cron job for scheduled auto-activation
- [ ] (Optional) Add dashboard notification for upcoming promotions

### Notes for Future Sessions

- The Promotions page exists but promotions can't actually be "applied" anywhere yet
- The `dates` on promotions (startsAt/endsAt) are for validation only - no auto-activation
- The `isActive` toggle is manual - user must remember to turn promotions on/off
- Payment fields on Booking/Quote exist but are manually updated (no payment gateway yet)
- Read `docs/PAYMENTS_AND_PRICING_STRATEGY.md` for the full picture

---

## Deferred Features (Backlog)

> **Important**: These items were intentionally deferred during design discussions. Do not implement without explicit approval.

| Feature | Deferred To | Reason | Notes |
|---------|-------------|--------|-------|
| Credit Notes | Phase 3+ | Complexity, needs refund flows first | Negative invoices for refunds/corrections |
| Recurring Invoices | Phase 4+ | Requires subscription management | Auto-generate invoices on schedule |
| Multi-currency per tenant | Phase 4+ | Complexity | Different bank accounts per currency |
| Invoice approval workflow | Phase 4+ | Enterprise feature | Manager approval before sending |
| Accounting export (Xero, Sage) | Phase 4+ | Integration complexity | Export invoices to accounting software |
| Stripe integration | Phase 4+ | International payments | Alternative to PayFast for non-SA |
| Refund handling | Phase 3+ | Depends on credit notes | Process refunds through payment gateway |
| User context pricing | Phase 4+ | Complexity | Membership tiers, regional pricing |
| Time-based pricing | Phase 4+ | Complexity | Peak hours, seasonal pricing |
