# F&I Module, Automotive Quotes & Communication Enhancement Plan

## Executive Summary

This plan details the implementation of three key automotive platform enhancements:
1. **F&I Module** - Finance house integrations and approval workflows
2. **Automotive Quotes** - Vehicle configuration with finance illustrations
3. **Communication Routing** - Automotive-specific inquiry handling

**Estimated Scope:** ~15-20 new files, ~8 schema changes, ~25 components

---

## 1. F&I MODULE ENHANCEMENTS

### Current State (70% complete)
- ✅ Finance application CRUD
- ✅ Finance types (CASH, HIRE_PURCHASE, LEASE, BALLOON, GFV, RENT_TO_OWN)
- ✅ Provider tracking (WesBank, MFC, Absa, etc.)
- ✅ Status workflow (DRAFT → SUBMITTED → APPROVED/DECLINED → SELECTED)
- ✅ Basic calculations (monthly payment, total repayment)
- ❌ Finance house API integrations
- ❌ Document management for applications
- ❌ Manager approval workflow for high-value deals
- ❌ Rate tables and affordability calculations

### 1.1 Schema Changes

```prisma
// Add to schema.prisma

// Finance house configuration per tenant
model FinanceHouseConfig {
  id              String   @id @default(uuid())
  tenantId        String   @map("tenant_id")
  provider        String   // WesBank, MFC, etc.
  isEnabled       Boolean  @default(true) @map("is_enabled")
  apiEndpoint     String?  @map("api_endpoint")
  apiKey          String?  @map("api_key") // Encrypted
  apiSecret       String?  @map("api_secret") // Encrypted
  webhookSecret   String?  @map("webhook_secret")
  defaultTerms    Int[]    @default([36, 48, 60, 72]) @map("default_terms")
  maxLoanAmount   Decimal? @db.Decimal(12, 2) @map("max_loan_amount")
  minDeposit      Decimal? @db.Decimal(5, 2) @map("min_deposit") // Percentage
  createdAt       DateTime @default(now()) @map("created_at")
  updatedAt       DateTime @updatedAt @map("updated_at")

  tenant          Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  @@unique([tenantId, provider])
  @@map("finance_house_configs")
}

// Documents attached to finance applications
model FinanceApplicationDocument {
  id                    String   @id @default(uuid())
  financeApplicationId  String   @map("finance_application_id")
  documentType          FinanceDocumentType @map("document_type")
  filename              String
  url                   String
  mimeType              String   @map("mime_type")
  size                  Int
  uploadedBy            String   @map("uploaded_by")
  verifiedAt            DateTime? @map("verified_at")
  verifiedBy            String?  @map("verified_by")
  notes                 String?
  createdAt             DateTime @default(now()) @map("created_at")

  financeApplication    FinanceApplication @relation(fields: [financeApplicationId], references: [id], onDelete: Cascade)
  uploader              User @relation("FinanceDocUploader", fields: [uploadedBy], references: [id])
  verifier              User? @relation("FinanceDocVerifier", fields: [verifiedBy], references: [id])

  @@index([financeApplicationId])
  @@map("finance_application_documents")
}

enum FinanceDocumentType {
  ID_DOCUMENT
  PROOF_OF_RESIDENCE
  BANK_STATEMENT
  PAYSLIP
  PROOF_OF_INCOME
  SIGNED_APPLICATION
  CREDIT_REPORT
  OTHER
}

// Manager approval for high-value finance
model FinanceApproval {
  id                    String   @id @default(uuid())
  financeApplicationId  String   @map("finance_application_id")
  tenantId              String   @map("tenant_id")
  requestedBy           String   @map("requested_by")
  requestedAt           DateTime @default(now()) @map("requested_at")
  threshold             Decimal  @db.Decimal(12, 2) // Value that triggered approval
  reason                String?
  status                ApprovalStatus @default(PENDING)
  approvedBy            String?  @map("approved_by")
  approvedAt            DateTime? @map("approved_at")
  rejectedBy            String?  @map("rejected_by")
  rejectedAt            DateTime? @map("rejected_at")
  notes                 String?

  financeApplication    FinanceApplication @relation(fields: [financeApplicationId], references: [id], onDelete: Cascade)
  tenant                Tenant @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  @@index([financeApplicationId])
  @@index([tenantId, status])
  @@map("finance_approvals")
}

// Rate tables for affordability calculations
model FinanceRateTable {
  id          String   @id @default(uuid())
  tenantId    String   @map("tenant_id")
  provider    String
  vehicleType String   @map("vehicle_type") // NEW, USED, DEMO
  termMonths  Int      @map("term_months")
  minRate     Decimal  @db.Decimal(5, 2) @map("min_rate")
  maxRate     Decimal  @db.Decimal(5, 2) @map("max_rate")
  balloonMax  Decimal? @db.Decimal(5, 2) @map("balloon_max") // Max balloon %
  effectiveFrom DateTime @map("effective_from")
  effectiveTo   DateTime? @map("effective_to")
  createdAt   DateTime @default(now()) @map("created_at")

  tenant      Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  @@index([tenantId, provider, vehicleType])
  @@map("finance_rate_tables")
}

// Add to FinanceApplication model:
// approvals          FinanceApproval[]
// documents          FinanceApplicationDocument[]
// externalReference  String?  @map("external_reference") // Finance house ref
// submittedToApi     Boolean  @default(false) @map("submitted_to_api")
// apiResponse        Json?    @map("api_response")
```

### 1.2 Backend Implementation

#### New Files:
```
backend/src/modules/automotive/finance-application/
├── finance-application.routes.ts     # Update with new endpoints
├── finance-application.controller.ts # Update with new handlers
├── finance-application.service.ts    # Update with new methods
├── finance-application.schema.ts     # Update with new schemas
├── finance-document.service.ts       # NEW: Document management
├── finance-approval.service.ts       # NEW: Approval workflow
├── finance-calculation.service.ts    # NEW: Rate calculations
└── integrations/
    ├── index.ts                      # Provider factory
    ├── base-provider.ts              # Abstract base class
    ├── wesbank.provider.ts           # WesBank API integration
    ├── mfc.provider.ts               # MFC API integration
    └── mock.provider.ts              # Mock for testing
```

#### New Endpoints:
```typescript
// Document management
POST   /finance-applications/:id/documents       // Upload document
GET    /finance-applications/:id/documents       // List documents
DELETE /finance-applications/:id/documents/:docId // Delete document
PATCH  /finance-applications/:id/documents/:docId/verify // Mark verified

// Approval workflow
POST   /finance-applications/:id/request-approval // Request manager approval
POST   /finance-applications/:id/approve          // Approve (manager only)
POST   /finance-applications/:id/reject           // Reject (manager only)

// Calculations
POST   /finance-applications/calculate           // Calculate monthly payment
GET    /finance-applications/rates               // Get available rates

// Integration (future)
POST   /finance-applications/:id/submit-to-provider // Submit to finance house API
GET    /finance-applications/:id/provider-status    // Check status from API
```

#### Calculation Service:
```typescript
// finance-calculation.service.ts
export class FinanceCalculationService {

  calculateMonthlyPayment(params: {
    principal: number;
    interestRate: number; // Annual %
    termMonths: number;
    balloon?: number; // % of principal
  }): CalculationResult {
    const { principal, interestRate, termMonths, balloon = 0 } = params;

    const monthlyRate = interestRate / 100 / 12;
    const balloonAmount = principal * (balloon / 100);
    const financeAmount = principal - balloonAmount;

    // PMT formula
    const monthlyPayment = financeAmount *
      (monthlyRate * Math.pow(1 + monthlyRate, termMonths)) /
      (Math.pow(1 + monthlyRate, termMonths) - 1);

    const totalRepayment = (monthlyPayment * termMonths) + balloonAmount;
    const totalInterest = totalRepayment - principal;

    return {
      monthlyPayment: Math.round(monthlyPayment * 100) / 100,
      totalRepayment: Math.round(totalRepayment * 100) / 100,
      totalInterest: Math.round(totalInterest * 100) / 100,
      balloonAmount: Math.round(balloonAmount * 100) / 100,
      effectiveRate: interestRate,
    };
  }

  async getAffordability(params: {
    tenantId: string;
    grossIncome: number;
    existingObligations: number;
    vehiclePrice: number;
    deposit: number;
  }): Promise<AffordabilityResult> {
    // Max 30% of net income for vehicle payment
    const maxPayment = (params.grossIncome * 0.7 - params.existingObligations) * 0.3;
    const principal = params.vehiclePrice - params.deposit;

    // Find best term/rate combo that fits budget
    const rates = await this.getRates(params.tenantId);
    // ... calculation logic
  }
}
```

### 1.3 Frontend Implementation

#### New/Updated Components:
```
frontend/src/components/finance/
├── FinanceApplicationDialog.tsx      # UPDATE: Add document upload section
├── FinanceDocumentUpload.tsx         # NEW: Document upload with type selection
├── FinanceDocumentList.tsx           # NEW: List uploaded documents
├── FinanceCalculator.tsx             # NEW: Interactive payment calculator
├── FinanceApprovalBanner.tsx         # NEW: Approval request banner
├── FinanceRateComparison.tsx         # NEW: Compare rates across providers
├── AffordabilityCalculator.tsx       # NEW: Customer affordability tool
└── index.ts
```

#### Updated Hooks:
```typescript
// useFinanceApplications.ts - Add:
export function useUploadFinanceDocument();
export function useDeleteFinanceDocument();
export function useVerifyFinanceDocument();
export function useRequestFinanceApproval();
export function useApproveFinanceApplication();
export function useRejectFinanceApplication();
export function useCalculatePayment();
export function useFinanceRates();
```

### 1.4 FICA Document Checklist

Add document checklist to finance application UI:
- [ ] ID Document (certified copy)
- [ ] Proof of Residence (< 3 months)
- [ ] 3 Months Bank Statements
- [ ] 3 Months Payslips (or proof of income)
- [ ] Signed Application Form

Track verification status per document with verifier info.

---

## 2. AUTOMOTIVE QUOTES

### Current State (60% complete)
- ✅ Basic quote builder with line items
- ✅ Quote templates
- ✅ PDF generation
- ❌ Vehicle configuration in quotes
- ❌ Trade-in integration
- ❌ Finance illustrations (payment scenarios)
- ❌ Accessory/add-on packages
- ❌ Multi-option comparison

### 2.1 Schema Changes

```prisma
// Automotive-specific quote extension
model VehicleQuote {
  id              String   @id @default(uuid())
  quoteId         String   @unique @map("quote_id")
  vehicleId       String?  @map("vehicle_id")
  tenantId        String   @map("tenant_id")
  branchId        String?  @map("branch_id")

  // Vehicle details (snapshot or custom config)
  make            String
  model           String
  variant         String?
  year            Int
  color           String?
  vin             String?
  stockNumber     String?  @map("stock_number")

  // Pricing breakdown
  vehiclePrice    Decimal  @db.Decimal(12, 2) @map("vehicle_price")
  accessoriesTotal Decimal @default(0) @db.Decimal(12, 2) @map("accessories_total")
  tradeInAllowance Decimal @default(0) @db.Decimal(12, 2) @map("trade_in_allowance")
  discountAmount  Decimal  @default(0) @db.Decimal(12, 2) @map("discount_amount")
  discountReason  String?  @map("discount_reason")

  // Trade-in details
  tradeInId       String?  @map("trade_in_id")
  tradeInMake     String?  @map("trade_in_make")
  tradeInModel    String?  @map("trade_in_model")
  tradeInYear     Int?     @map("trade_in_year")
  tradeInMileage  Int?     @map("trade_in_mileage")
  tradeInSettlement Decimal? @db.Decimal(12, 2) @map("trade_in_settlement")

  // Finance options (multiple scenarios)
  financeOptions  Json?    @map("finance_options") // Array of FinanceOption
  selectedFinanceOption Int? @map("selected_finance_option")

  createdAt       DateTime @default(now()) @map("created_at")
  updatedAt       DateTime @updatedAt @map("updated_at")

  quote           Quote    @relation(fields: [quoteId], references: [id], onDelete: Cascade)
  vehicle         Vehicle? @relation(fields: [vehicleId], references: [id])
  tradeIn         TradeIn? @relation(fields: [tradeInId], references: [id])
  tenant          Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  branch          Branch?  @relation(fields: [branchId], references: [id])
  accessories     VehicleQuoteAccessory[]

  @@index([quoteId])
  @@index([tenantId])
  @@map("vehicle_quotes")
}

// Accessories/add-ons on vehicle quote
model VehicleQuoteAccessory {
  id              String   @id @default(uuid())
  vehicleQuoteId  String   @map("vehicle_quote_id")
  name            String
  description     String?
  category        String?  // Exterior, Interior, Protection, Technology
  price           Decimal  @db.Decimal(12, 2)
  isIncluded      Boolean  @default(true) @map("is_included")
  sortOrder       Int      @default(0) @map("sort_order")

  vehicleQuote    VehicleQuote @relation(fields: [vehicleQuoteId], references: [id], onDelete: Cascade)

  @@index([vehicleQuoteId])
  @@map("vehicle_quote_accessories")
}

// Accessory catalog for quick selection
model AccessoryCatalog {
  id          String   @id @default(uuid())
  tenantId    String   @map("tenant_id")
  name        String
  description String?
  category    String
  defaultPrice Decimal @db.Decimal(12, 2) @map("default_price")
  makes       String[] @default([]) // Applicable makes, empty = all
  isActive    Boolean  @default(true) @map("is_active")
  sortOrder   Int      @default(0) @map("sort_order")
  createdAt   DateTime @default(now()) @map("created_at")

  tenant      Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  @@index([tenantId, category])
  @@map("accessory_catalog")
}
```

### 2.2 Finance Option Structure (JSON)

```typescript
interface FinanceOption {
  id: number; // 1, 2, 3 for comparison
  label: string; // "Option A: 60 months"
  financeType: FinanceType;
  provider?: string;
  termMonths: number;
  interestRate: number;
  deposit: number;
  depositPercent: number;
  balloon?: number; // Amount
  balloonPercent?: number;
  monthlyPayment: number;
  totalRepayment: number;
  totalInterest: number;
  isRecommended?: boolean;
}
```

### 2.3 Backend Implementation

#### New Files:
```
backend/src/modules/automotive/vehicle-quote/
├── vehicle-quote.routes.ts
├── vehicle-quote.controller.ts
├── vehicle-quote.service.ts
├── vehicle-quote.schema.ts
└── vehicle-quote.types.ts

backend/src/modules/automotive/accessory-catalog/
├── accessory-catalog.routes.ts
├── accessory-catalog.controller.ts
├── accessory-catalog.service.ts
└── accessory-catalog.schema.ts
```

#### Endpoints:
```typescript
// Vehicle Quote (extends base Quote)
POST   /quotes/:quoteId/vehicle-config          // Add vehicle config to quote
GET    /quotes/:quoteId/vehicle-config          // Get vehicle config
PATCH  /quotes/:quoteId/vehicle-config          // Update vehicle config
DELETE /quotes/:quoteId/vehicle-config          // Remove vehicle config

// Accessories on quote
POST   /quotes/:quoteId/accessories             // Add accessory
PATCH  /quotes/:quoteId/accessories/:id         // Update accessory
DELETE /quotes/:quoteId/accessories/:id         // Remove accessory

// Finance options
POST   /quotes/:quoteId/finance-options         // Calculate & add finance option
PATCH  /quotes/:quoteId/finance-options/:index  // Update option
DELETE /quotes/:quoteId/finance-options/:index  // Remove option
PATCH  /quotes/:quoteId/select-finance/:index   // Select preferred option

// Accessory Catalog
GET    /accessory-catalog                       // List catalog items
POST   /accessory-catalog                       // Add item (admin)
PATCH  /accessory-catalog/:id                   // Update item
DELETE /accessory-catalog/:id                   // Delete item
```

### 2.4 Frontend Implementation

#### New/Updated Files:
```
frontend/src/pages/
├── QuoteBuilder.tsx                  # UPDATE: Add vehicle config step
└── QuoteDetail.tsx                   # UPDATE: Show vehicle config section

frontend/src/components/quotes/
├── VehicleQuoteConfig.tsx            # NEW: Vehicle selection/config
├── VehicleQuoteSummary.tsx           # NEW: Summary card for quote
├── TradeInQuoteSection.tsx           # NEW: Trade-in integration
├── AccessorySelector.tsx             # NEW: Add accessories from catalog
├── FinanceOptionBuilder.tsx          # NEW: Build finance scenarios
├── FinanceOptionComparison.tsx       # NEW: Side-by-side comparison
├── QuotePricingBreakdown.tsx         # NEW: Detailed pricing table
└── index.ts
```

#### Quote Builder Flow:
```
Step 1: Customer Selection (existing)
  └── Select contact/company

Step 2: Vehicle Configuration (NEW)
  ├── Select from inventory OR
  └── Manual entry (custom order)
      └── Make/Model/Variant/Year/Color

Step 3: Pricing & Add-ons (NEW)
  ├── Vehicle price (from inventory or manual)
  ├── Add accessories from catalog
  ├── Apply discount (with reason)
  └── Add trade-in (link or manual entry)

Step 4: Finance Options (NEW)
  ├── Add up to 3 payment scenarios
  ├── Different terms/deposits/balloons
  └── Mark recommended option

Step 5: Review & Send (existing enhanced)
  ├── Full quote preview
  ├── PDF generation with all sections
  └── Send via email/WhatsApp
```

### 2.5 PDF Template Enhancement

Add sections to quote PDF:
1. **Vehicle Details** - Photo, specs, features
2. **Pricing Breakdown** - Base + accessories - trade-in - discount = total
3. **Trade-In Summary** - If applicable
4. **Finance Comparison Table** - All options side by side
5. **Terms & Conditions** - Auto-populated from tenant settings

---

## 3. COMMUNICATION ROUTING

### Current State (75% complete)
- ✅ Unified inbox (email, SMS, WhatsApp, chat)
- ✅ Conversation threading
- ✅ Contact linking
- ✅ Quick actions (send quote, create task)
- ❌ Automotive inquiry detection
- ❌ Vehicle interest tracking
- ❌ Auto-routing to appropriate department
- ❌ Test drive request handling
- ❌ Trade-in inquiry workflow

### 3.1 Schema Changes

```prisma
// Automotive context for conversations
model ConversationAutomotiveContext {
  id              String   @id @default(uuid())
  conversationId  String   @unique @map("conversation_id")
  tenantId        String   @map("tenant_id")

  // Inquiry classification
  inquiryType     AutomotiveInquiryType? @map("inquiry_type")
  confidence      Float?   // AI confidence score 0-1

  // Vehicle interest
  interestedVehicleId String? @map("interested_vehicle_id")
  interestedMake  String?  @map("interested_make")
  interestedModel String?  @map("interested_model")
  budgetMin       Decimal? @db.Decimal(12, 2) @map("budget_min")
  budgetMax       Decimal? @db.Decimal(12, 2) @map("budget_max")

  // Trade-in interest
  hasTradeIn      Boolean  @default(false) @map("has_trade_in")
  tradeInMake     String?  @map("trade_in_make")
  tradeInModel    String?  @map("trade_in_model")
  tradeInYear     Int?     @map("trade_in_year")

  // Test drive
  wantsTestDrive  Boolean  @default(false) @map("wants_test_drive")
  preferredDate   DateTime? @map("preferred_date")
  preferredBranch String?  @map("preferred_branch")

  // Routing
  routedToBranchId String? @map("routed_to_branch_id")
  routedToUserId  String?  @map("routed_to_user_id")
  routedAt        DateTime? @map("routed_at")

  // Conversion tracking
  convertedToDealId String? @map("converted_to_deal_id")
  convertedToTestDriveId String? @map("converted_to_test_drive_id")
  convertedToTradeInId String? @map("converted_to_trade_in_id")

  createdAt       DateTime @default(now()) @map("created_at")
  updatedAt       DateTime @updatedAt @map("updated_at")

  conversation    Conversation @relation(fields: [conversationId], references: [id], onDelete: Cascade)
  interestedVehicle Vehicle? @relation(fields: [interestedVehicleId], references: [id])
  routedToBranch  Branch?  @relation(fields: [routedToBranchId], references: [id])
  routedToUser    User?    @relation(fields: [routedToUserId], references: [id])

  @@index([tenantId, inquiryType])
  @@map("conversation_automotive_contexts")
}

enum AutomotiveInquiryType {
  VEHICLE_INQUIRY      // Asking about specific vehicle
  GENERAL_INQUIRY      // General questions
  PRICE_INQUIRY        // Asking about pricing
  AVAILABILITY_INQUIRY // Stock availability
  TEST_DRIVE_REQUEST   // Wants to test drive
  TRADE_IN_INQUIRY     // Has trade-in questions
  FINANCE_INQUIRY      // Finance/payment questions
  SERVICE_INQUIRY      // Service/workshop related
  PARTS_INQUIRY        // Parts related
  COMPLAINT            // Customer complaint
  OTHER
}
```

### 3.2 Backend Implementation

#### New Files:
```
backend/src/modules/automotive/communication/
├── automotive-context.routes.ts
├── automotive-context.controller.ts
├── automotive-context.service.ts
├── automotive-context.schema.ts
├── inquiry-classifier.service.ts     # Classify inquiry type
├── auto-router.service.ts            # Route to appropriate person
└── quick-actions.service.ts          # Handle automotive quick actions
```

#### Inquiry Classification Logic:
```typescript
// inquiry-classifier.service.ts
export class InquiryClassifierService {

  private patterns: Record<AutomotiveInquiryType, RegExp[]> = {
    VEHICLE_INQUIRY: [
      /interested in/i, /tell me about/i, /more info/i,
      /is the .* available/i, /stock number/i
    ],
    TEST_DRIVE_REQUEST: [
      /test drive/i, /come see/i, /view the/i,
      /can i see/i, /book a viewing/i, /when can i/i
    ],
    TRADE_IN_INQUIRY: [
      /trade.?in/i, /my current/i, /what.*(worth|value|get)/i,
      /swap/i, /part exchange/i
    ],
    PRICE_INQUIRY: [
      /price/i, /cost/i, /how much/i, /afford/i,
      /monthly payment/i, /finance/i, /deposit/i
    ],
    FINANCE_INQUIRY: [
      /finance/i, /loan/i, /credit/i, /payment plan/i,
      /balloon/i, /interest rate/i, /pre-?approv/i
    ],
    // ... more patterns
  };

  classify(message: string): ClassificationResult {
    const scores: Record<AutomotiveInquiryType, number> = {};

    for (const [type, patterns] of Object.entries(this.patterns)) {
      scores[type] = patterns.filter(p => p.test(message)).length;
    }

    const maxScore = Math.max(...Object.values(scores));
    if (maxScore === 0) return { type: 'OTHER', confidence: 0.5 };

    const type = Object.entries(scores).find(([, s]) => s === maxScore)?.[0];
    return {
      type: type as AutomotiveInquiryType,
      confidence: Math.min(maxScore / 3, 1), // Normalize to 0-1
    };
  }

  extractVehicleInterest(message: string): VehicleInterest | null {
    // Extract make/model mentions
    const makes = ['Toyota', 'VW', 'Volkswagen', 'Ford', 'BMW', ...];
    // ... extraction logic
  }

  extractBudget(message: string): BudgetRange | null {
    // Extract price mentions like "R300k-400k" or "around 350000"
    const pricePattern = /R?\s*(\d{1,3}[,\s]?\d{3}|\d+k)/gi;
    // ... extraction logic
  }
}
```

#### Auto-Router Logic:
```typescript
// auto-router.service.ts
export class AutoRouterService {

  async routeConversation(
    conversationId: string,
    context: ConversationAutomotiveContext
  ): Promise<RoutingResult> {

    // 1. If specific vehicle mentioned, route to that branch
    if (context.interestedVehicleId) {
      const vehicle = await this.getVehicle(context.interestedVehicleId);
      return this.routeToBranch(conversationId, vehicle.branchId);
    }

    // 2. If branch preference stated, route there
    if (context.preferredBranch) {
      return this.routeToBranch(conversationId, context.preferredBranch);
    }

    // 3. Route by inquiry type
    switch (context.inquiryType) {
      case 'SERVICE_INQUIRY':
      case 'PARTS_INQUIRY':
        return this.routeToServiceDepartment(conversationId);

      case 'FINANCE_INQUIRY':
        return this.routeToFIDepartment(conversationId);

      case 'COMPLAINT':
        return this.routeToManager(conversationId);

      default:
        return this.routeToSalesFloor(conversationId);
    }
  }

  private async routeToSalesFloor(conversationId: string): Promise<RoutingResult> {
    // Round-robin or least-busy assignment
    const availableReps = await this.getAvailableSalesReps();
    const leastBusy = this.findLeastBusy(availableReps);
    return this.assignToUser(conversationId, leastBusy.id);
  }
}
```

#### Endpoints:
```typescript
// Context management
GET    /conversations/:id/automotive-context    // Get automotive context
PATCH  /conversations/:id/automotive-context    // Update context
POST   /conversations/:id/classify              // Re-classify inquiry

// Quick actions
POST   /conversations/:id/create-deal           // Create deal from conversation
POST   /conversations/:id/book-test-drive       // Book test drive
POST   /conversations/:id/create-trade-in       // Start trade-in process
POST   /conversations/:id/link-vehicle          // Link interested vehicle

// Routing
POST   /conversations/:id/route                 // Manual route
POST   /conversations/:id/auto-route            // Trigger auto-routing
```

### 3.3 Frontend Implementation

#### New Components:
```
frontend/src/components/inbox/
├── AutomotiveContextPanel.tsx        # NEW: Show automotive context in sidebar
├── InquiryTypeBadge.tsx              # NEW: Visual inquiry type indicator
├── VehicleInterestCard.tsx           # NEW: Show interested vehicle
├── QuickActionBar.tsx                # UPDATE: Add automotive actions
├── CreateDealFromConversation.tsx    # NEW: Quick deal creation
├── BookTestDriveQuick.tsx            # NEW: Quick test drive booking
├── TradeInQuickStart.tsx             # NEW: Start trade-in from chat
└── index.ts
```

#### Inbox UI Enhancements:
```
┌─────────────────────────────────────────────────────────────────┐
│ Inbox                                    [Vehicle Inquiries ▾]  │
├─────────────┬───────────────────────────┬───────────────────────┤
│ Folders     │ Conversation Thread       │ Context Panel         │
│             │                           │                       │
│ All (24)    │ John: "Is the white       │ ┌─────────────────┐   │
│ Unread (5)  │ Hilux still available?"   │ │ 🚗 Vehicle      │   │
│ Mine (12)   │                           │ │ Inquiry         │   │
│             │ ─────────────────────     │ │ Confidence: 92% │   │
│ ──────────  │                           │ └─────────────────┘   │
│ 🚗 Vehicle  │ You: "Yes! It's at our    │                       │
│    (8)      │ Sandton branch..."        │ Interested In:        │
│ 💰 Finance  │                           │ ┌─────────────────┐   │
│    (3)      │                           │ │ 2024 Hilux 2.8  │   │
│ 🔄 Trade-In │                           │ │ R749,000        │   │
│    (2)      │                           │ │ Sandton Branch  │   │
│ 📅 Test     │                           │ │ [View] [Quote]  │   │
│    Drive(4) │                           │ └─────────────────┘   │
│             │                           │                       │
│             │ ┌─────────────────────┐   │ Quick Actions:        │
│             │ │ Type message...     │   │ [📋 Create Deal]      │
│             │ └─────────────────────┘   │ [🚗 Book Test Drive]  │
│             │                           │ [💰 Send Quote]       │
│             │ [📎] [📋Quote] [🚗Test]   │ [🔄 Start Trade-In]   │
└─────────────┴───────────────────────────┴───────────────────────┘
```

### 3.4 Message Hook for Auto-Classification

```typescript
// On new message received (webhook or polling)
async function onNewMessage(message: IncomingMessage) {
  // 1. Classify the inquiry
  const classification = await classifierService.classify(message.content);

  // 2. Extract vehicle interest
  const vehicleInterest = await classifierService.extractVehicleInterest(message.content);

  // 3. Update or create automotive context
  await automotiveContextService.upsert(message.conversationId, {
    inquiryType: classification.type,
    confidence: classification.confidence,
    ...vehicleInterest,
  });

  // 4. Auto-route if configured
  if (shouldAutoRoute(message.conversation)) {
    await autoRouterService.routeConversation(message.conversationId);
  }

  // 5. Notify assigned user
  await notificationService.notifyNewMessage(message);
}
```

---

## 4. IMPLEMENTATION PHASES

### Phase 1: F&I Enhancements (1-2 days)
1. Schema migration for documents, approvals, rate tables
2. Document upload/verification endpoints
3. Approval workflow endpoints
4. Calculation service
5. Frontend document upload in dialog
6. Frontend approval banner/flow
7. Finance calculator component

### Phase 2: Automotive Quotes (2-3 days)
1. Schema migration for vehicle quotes, accessories
2. Vehicle quote service and endpoints
3. Accessory catalog CRUD
4. Finance option calculation endpoints
5. Quote builder vehicle config step
6. Accessory selector component
7. Finance comparison component
8. PDF template updates

### Phase 3: Communication Routing (1-2 days)
1. Schema migration for automotive context
2. Inquiry classifier service
3. Auto-router service
4. Context management endpoints
5. Quick action endpoints
6. Frontend context panel
7. Quick action bar updates
8. Inbox folder filters

### Phase 4: Integration & Testing (1 day)
1. End-to-end testing of all flows
2. Cross-module integration testing
3. Performance optimization
4. Documentation updates

---

## 5. FEATURE FLAGS

Add to tenant feature flags:
```typescript
{
  automotive: {
    enabled: true,
    modules: {
      fi: true,
      fiDocuments: true,        // NEW
      fiApprovals: true,        // NEW
      fiRateTables: true,       // NEW
      quotes: true,
      vehicleQuotes: true,      // NEW
      accessoryCatalog: true,   // NEW
      financeIllustrations: true, // NEW
      testDrives: true,
      communication: {
        autoClassify: true,     // NEW
        autoRoute: true,        // NEW
        inquiryFilters: true,   // NEW
      }
    }
  }
}
```

---

## 6. SUCCESS METRICS

### F&I Module
- [ ] Documents can be uploaded and verified
- [ ] Manager approvals work for high-value deals
- [ ] Payment calculator returns accurate results
- [ ] Rate tables can be configured per provider

### Automotive Quotes
- [ ] Vehicles can be added to quotes from inventory
- [ ] Accessories can be selected from catalog
- [ ] Trade-in allowance is calculated correctly
- [ ] Finance options show accurate monthly payments
- [ ] PDF includes all new sections

### Communication Routing
- [ ] Inquiries are classified with >80% accuracy
- [ ] Vehicle interest is extracted from messages
- [ ] Conversations route to correct department
- [ ] Quick actions create linked records
- [ ] Inbox filters by inquiry type

---

## 7. FILES TO CREATE/MODIFY

### Backend (New Files: ~12)
```
backend/prisma/migrations/XXXXXX_fi_enhancements.sql
backend/prisma/migrations/XXXXXX_vehicle_quotes.sql
backend/prisma/migrations/XXXXXX_communication_context.sql

backend/src/modules/automotive/finance-application/
  - finance-document.service.ts (NEW)
  - finance-approval.service.ts (NEW)
  - finance-calculation.service.ts (NEW)

backend/src/modules/automotive/vehicle-quote/
  - vehicle-quote.routes.ts (NEW)
  - vehicle-quote.controller.ts (NEW)
  - vehicle-quote.service.ts (NEW)
  - vehicle-quote.schema.ts (NEW)

backend/src/modules/automotive/accessory-catalog/
  - accessory-catalog.routes.ts (NEW)
  - accessory-catalog.controller.ts (NEW)
  - accessory-catalog.service.ts (NEW)

backend/src/modules/automotive/communication/
  - automotive-context.routes.ts (NEW)
  - automotive-context.controller.ts (NEW)
  - automotive-context.service.ts (NEW)
  - inquiry-classifier.service.ts (NEW)
  - auto-router.service.ts (NEW)
```

### Frontend (New Files: ~15)
```
frontend/src/components/finance/
  - FinanceDocumentUpload.tsx (NEW)
  - FinanceDocumentList.tsx (NEW)
  - FinanceCalculator.tsx (NEW)
  - FinanceApprovalBanner.tsx (NEW)
  - FinanceRateComparison.tsx (NEW)

frontend/src/components/quotes/
  - VehicleQuoteConfig.tsx (NEW)
  - VehicleQuoteSummary.tsx (NEW)
  - TradeInQuoteSection.tsx (NEW)
  - AccessorySelector.tsx (NEW)
  - FinanceOptionBuilder.tsx (NEW)
  - FinanceOptionComparison.tsx (NEW)

frontend/src/components/inbox/
  - AutomotiveContextPanel.tsx (NEW)
  - InquiryTypeBadge.tsx (NEW)
  - VehicleInterestCard.tsx (NEW)
  - QuickActionBar.tsx (UPDATE)

frontend/src/hooks/api/
  - useFinanceDocuments.ts (NEW)
  - useFinanceApprovals.ts (NEW)
  - useVehicleQuotes.ts (NEW)
  - useAccessoryCatalog.ts (NEW)
  - useAutomotiveContext.ts (NEW)
```

---

## Questions for Approval

1. **F&I Documents**: Should document verification require manager sign-off, or can any sales rep verify?

2. **Finance Calculations**: Should we include a full affordability calculator (income/expense capture) or just payment scenarios?

3. **Quote PDF**: Should the PDF support multiple languages (English/Afrikaans)?

4. **Auto-Routing**: Should auto-routing be opt-in per tenant, or default on for automotive tenants?

5. **Inquiry Classification**: Should we invest in AI/ML classification later, or is regex pattern matching sufficient for MVP?

6. **Accessory Catalog**: Should accessories be global (all tenants) or tenant-specific?

---

Ready for your review and comments!
