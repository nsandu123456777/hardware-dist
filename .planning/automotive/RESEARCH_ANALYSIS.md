# Research Analysis: Group1 Auto Feature Comparison

## Summary

This document analyzes research findings from Group1 Auto's public website and operations against our current Zorah CRM automotive implementation, identifying gaps and opportunities.

---

## 1. Vehicle Fields Analysis

### Current Schema vs Group1 Fields

| Group1 Field | Our Schema | Status | Notes |
|--------------|------------|--------|-------|
| Title (generated) | make + model + variant | ✅ Can compose | "2024 Nissan Magnite 1.0T Acenta Plus" |
| Year | `year` | ✅ Implemented | |
| Make | `make` | ✅ Implemented | |
| Model | `model` | ✅ Implemented | |
| Derivative | `variant` | ✅ Implemented | Called "variant" in our schema |
| Mileage | `mileage` + `mileageUnit` | ✅ Implemented | |
| Demo/Used | `condition` | ✅ Implemented | String field: "New", "Used", "Demo" |
| Transmission | `transmission` | ✅ Implemented | Enum: MANUAL, AUTOMATIC, etc. |
| Body Style | `bodyType` | ✅ Implemented | "Hatch", "SUV", "Bakkie", etc. |
| Fuel | `fuelType` | ✅ Implemented | Enum: PETROL, DIESEL, etc. |
| Colour | `exteriorColor` | ✅ Implemented | |
| Branch | `branchId` | ✅ Implemented | Related to Branch model |
| Stock No | `stockNumber` | ✅ Implemented | Auto-generated |
| Price | `listPrice` | ✅ Implemented | |
| Description | `description` | ✅ Implemented | |
| Images | `VehicleMediaItem` | ✅ Implemented | Supports carousel |

### Gaps Identified

| Missing Field | Priority | Recommendation |
|---------------|----------|----------------|
| **Accessories** | Medium | Add `VehicleAccessory` model or JSON field |
| **Featured/Highlight** | Low | Add `isFeatured` boolean for homepage |
| **Web Visibility** | Medium | Add `isPublished` boolean for website sync |

### Accessories Deep Dive

Group1 shows detailed accessories for vehicles like Nissan Navara:
- Exterior: Decal Kits, Alloy wheels, Nudge Bar, Tonneau Cover, Canopy
- Interior: Leather Seats, Navigation System, Climate Control

**Recommendation:** Add JSON field `accessories` to Vehicle model:
```prisma
accessories Json @default("{}") // { exterior: [], interior: [], packages: [] }
```

Or create a more structured `VehicleAccessory` model if tracking inventory/pricing of accessories separately.

---

## 2. Pricing & Finance Analysis

### Current Schema

| Field | Location | Notes |
|-------|----------|-------|
| `costPrice` | Vehicle | What we paid |
| `listPrice` | Vehicle | Published price |
| `salePrice` | Vehicle | Discounted price (if applicable) |
| `currency` | Vehicle | Default ZAR |
| `value` | Deal | Deal total value |

### Group1 Finance Features (Gap Analysis)

| Feature | Current Status | Priority | Notes |
|---------|----------------|----------|-------|
| Deposit (fixed amount) | ❌ Not implemented | **High** | Need on Deal |
| Deposit (percentage) | ❌ Not implemented | **High** | Need on Deal |
| Loan Term (months) | ❌ Not implemented | **High** | 24, 36, 48, 60, 72 months |
| Interest Rate | ❌ Not implemented | **High** | e.g., 11.75% |
| Balloon/Residual | ❌ Not implemented | **High** | % of vehicle value |
| Monthly Payment | ❌ Not implemented | Medium | Can be calculated |
| Total Payment | ❌ Not implemented | Medium | Can be calculated |
| Interest Amount | ❌ Not implemented | Medium | Can be calculated |
| Service & Delivery Fee | ❌ Not implemented | Low | Often included |
| Warranty Cost | ❌ Not implemented | Low | Optional add-on |
| Step Payment Plans | ❌ Not implemented | Low | Rare, complex |
| Finance T&Cs link | ❌ Not implemented | Low | URL field |

### Recommended Schema Addition

```prisma
// Add to Deal model for automotive deals
model Deal {
  // ... existing fields ...

  // Finance Details (automotive extension)
  financeType         String?   @map("finance_type") // "CASH", "FINANCE", "LEASE"
  depositAmount       Decimal?  @map("deposit_amount") @db.Decimal(12, 2)
  depositPercent      Decimal?  @map("deposit_percent") @db.Decimal(5, 2)
  loanTermMonths      Int?      @map("loan_term_months")
  interestRate        Decimal?  @map("interest_rate") @db.Decimal(5, 2)
  balloonPercent      Decimal?  @map("balloon_percent") @db.Decimal(5, 2)
  balloonAmount       Decimal?  @map("balloon_amount") @db.Decimal(12, 2)
  monthlyPayment      Decimal?  @map("monthly_payment") @db.Decimal(12, 2)
  totalFinanceAmount  Decimal?  @map("total_finance_amount") @db.Decimal(12, 2)
  financeProvider     String?   @map("finance_provider")
  financeReference    String?   @map("finance_reference")
  financeStatus       String?   @map("finance_status") // "PENDING", "APPROVED", "DECLINED"
  financeApprovedAt   DateTime? @map("finance_approved_at")
}
```

**Note:** Some dealerships use structured payment plans (e.g., first 6 months lower payments). This is complex and can be stored as JSON if needed later.

---

## 3. Parts Module Requirements

### Research Findings

Group1 mentions "spare parts stores" which may be:
- Separate retail locations (parts-only stores)
- Parts departments within dealerships
- Online parts ordering

### Recommended Schema

```prisma
model Part {
  id          String  @id @default(uuid())
  tenantId    String  @map("tenant_id")
  branchId    String  @map("branch_id")

  // Required fields (per research)
  brand       String  // "Nissan" - OEM or aftermarket brand
  model       String  // "Micra" - Vehicle model compatibility
  partName    String  @map("part_name") // "Clutch Kit", "Brake Pads"
  partNumber  String? @map("part_number") // OEM/supplier part number

  // Categorization
  category    String? // "Engine", "Brakes", "Suspension"
  subcategory String? // "Clutch", "Pads", "Springs"

  // Inventory
  quantity    Int     @default(0)
  minStock    Int     @default(0) @map("min_stock")
  location    String? // "Shelf A-3", "Warehouse"

  // Pricing
  costPrice   Decimal @map("cost_price") @db.Decimal(12, 2)
  sellPrice   Decimal @map("sell_price") @db.Decimal(12, 2)
  currency    String  @default("ZAR")

  // Status
  isActive    Boolean @default(true) @map("is_active")

  // Audit
  createdBy   String    @map("created_by")
  createdAt   DateTime  @default(now()) @map("created_at")
  updatedAt   DateTime  @updatedAt @map("updated_at")
  deletedAt   DateTime? @map("deleted_at")

  // Relations
  tenant      Tenant @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  branch      Branch @relation(fields: [branchId], references: [id])

  @@index([tenantId])
  @@index([tenantId, branchId])
  @@index([tenantId, brand, model])
  @@index([tenantId, partNumber])
  @@map("parts")
}
```

### Parts Store Question

> "Group1 mentions spare parts stores - are these separate to dealerships?"

**Analysis:** For Zorah CRM, we should assume:
1. Parts are managed per branch (branchId required)
2. A branch could be a "Parts Store" vs "Dealership" (add field to Branch model?)
3. Each branch only adds parts they actually stock

**Recommendation:** Add optional `branchType` field to Branch model:
```prisma
branchType String? @map("branch_type") // "DEALERSHIP", "PARTS_STORE", "SERVICE_CENTER"
```

---

## 4. Website Forms Integration

### Research Findings

Group1 has forms like "Test Drive a Nissan" with fields:
- First name
- Surname
- Tel
- Email
- Model (dropdown)
- Province (dropdown - actually branch-based)

### Integration Opportunity

This maps well to our existing infrastructure:

| Form Field | Zorah CRM Entity | Notes |
|------------|------------------|-------|
| First name | Contact.firstName | Create/match contact |
| Surname | Contact.lastName | |
| Tel | Contact.phone | |
| Email | Contact.email | |
| Model | Deal.pipelineFields or custom | Vehicle interest |
| Province/Branch | Deal.branchId | Route to correct branch |

### Recommended Implementation

1. **Webhook endpoint** for website form submissions
2. **Auto-create Contact** (or match existing by email/phone)
3. **Auto-create Deal** in "Test Drive" or "Lead" pipeline
4. **Assign to Branch** based on province/branch selection
5. **Trigger Notification** to branch sales team
6. **Log in Inbox** as form submission

```typescript
// Proposed webhook schema
interface WebsiteFormSubmission {
  formType: 'TEST_DRIVE' | 'ENQUIRY' | 'TRADE_IN' | 'FINANCE';
  source: string; // Website URL
  branchCode?: string; // Map to branch
  contact: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
  };
  vehicle?: {
    make?: string;
    model?: string;
    stockNumber?: string;
  };
  message?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
}
```

---

## 5. Vehicle Listing & Filtering

### Research Findings

Group1 uses hierarchical navigation:
- Home > Used Vehicles > Nissan > Magnite

And filters including:
- Make
- Model
- Price range
- Body type
- Transmission
- Fuel type
- Year range
- Mileage range
- Branch/Location

### Current Implementation

Our Vehicle model supports all these filters. The frontend needs:
1. **Hierarchical breadcrumb navigation**
2. **Faceted search** with counts
3. **URL-based filtering** for shareable links

Example URL structure:
```
/vehicles?make=Nissan&model=Magnite&condition=Used
/vehicles/nissan/magnite  (SEO-friendly variant)
```

---

## 6. Finance Calculator Feature

### Research Findings

Group1's Pre-owned Finance Calculator:
- Input: Price, Deposit %, Loan Term, Interest Rate, Balloon %
- Output: Monthly Payment, Total Payment, Interest Amount

### Implementation

This is a **frontend-only calculation** (no backend needed):

```typescript
function calculateFinance(params: {
  price: number;
  depositPercent: number;
  loanTermMonths: number;
  interestRateAnnual: number;
  balloonPercent: number;
  serviceFee?: number;
  warranty?: number;
}) {
  const deposit = params.price * (params.depositPercent / 100);
  const balloon = params.price * (params.balloonPercent / 100);
  const principal = params.price - deposit + (params.serviceFee || 0) + (params.warranty || 0);
  const monthlyRate = params.interestRateAnnual / 100 / 12;
  const n = params.loanTermMonths;

  // PMT formula with balloon
  const pv = principal;
  const fv = balloon;
  const payment = (pv - fv / Math.pow(1 + monthlyRate, n)) *
                  (monthlyRate / (1 - Math.pow(1 + monthlyRate, -n)));

  return {
    deposit,
    loanAmount: principal,
    monthlyPayment: payment,
    totalPayment: (payment * n) + balloon,
    interestAmount: (payment * n) + balloon - principal,
    balloon,
  };
}
```

---

## 7. Priority Recommendations

### Phase 1: High Priority (Vehicle Sales Core)

1. **Add finance fields to Deal model** - Essential for automotive deals
2. **Add `isPublished` to Vehicle** - Control website visibility
3. **Add `accessories` JSON to Vehicle** - Store vehicle extras

### Phase 2: Medium Priority (Operations)

4. **Create Parts model** - Basic inventory management
5. **Add `branchType` to Branch** - Distinguish dealership vs parts store
6. **Website form webhook** - Capture leads from website

### Phase 3: Lower Priority (Enhancement)

7. **Finance calculator component** - Frontend only
8. **Hierarchical vehicle navigation** - Frontend routing
9. **`VehicleAccessory` model** - If structured accessory tracking needed
10. **Step payment plans** - Complex, rare requirement

---

## 8. Schema Changes Summary

### Vehicle Model Additions
```prisma
model Vehicle {
  // ... existing fields ...

  // New fields
  isPublished   Boolean @default(false) @map("is_published") // Website visibility
  isFeatured    Boolean @default(false) @map("is_featured")  // Homepage feature
  accessories   Json    @default("{}") // { exterior: [], interior: [] }
}
```

### Deal Model Additions (Automotive Finance)
```prisma
model Deal {
  // ... existing fields ...

  // Finance Details
  financeType         String?   @map("finance_type")
  depositAmount       Decimal?  @map("deposit_amount") @db.Decimal(12, 2)
  depositPercent      Decimal?  @map("deposit_percent") @db.Decimal(5, 2)
  loanTermMonths      Int?      @map("loan_term_months")
  interestRate        Decimal?  @map("interest_rate") @db.Decimal(5, 2)
  balloonPercent      Decimal?  @map("balloon_percent") @db.Decimal(5, 2)
  balloonAmount       Decimal?  @map("balloon_amount") @db.Decimal(12, 2)
  monthlyPayment      Decimal?  @map("monthly_payment") @db.Decimal(12, 2)
  totalFinanceAmount  Decimal?  @map("total_finance_amount") @db.Decimal(12, 2)
  financeProvider     String?   @map("finance_provider")
  financeStatus       String?   @map("finance_status")
}
```

### Branch Model Addition
```prisma
model Branch {
  // ... existing fields ...

  branchType String? @map("branch_type") // "DEALERSHIP", "PARTS_STORE", "SERVICE_CENTER"
}
```

### New Part Model
See full schema in Section 3.

---

*Created: 2026-01-22*
*Based on: Group1 Auto website research*
