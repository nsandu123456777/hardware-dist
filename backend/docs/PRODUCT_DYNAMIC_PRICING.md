# Products & Dynamic Pricing Engine

## Overview

> **Note:** As of January 2026, the separate "Products" and "Catalog" systems have been merged into a single unified **Products** system. See [PRODUCT_CATALOG_MERGE.md](./PRODUCT_CATALOG_MERGE.md) for migration details.

The Products module provides a comprehensive pricing engine that supports both simple fixed-price items and complex variable-based dynamic pricing using the universal formula:

```
(Base × Quantity × Modifiers) + Per-Unit Costs + Add-Ons - Discounts + Percentages
```

## Key Concepts

### Simple vs Dynamic Products

| Type | Description | Use Case |
|------|-------------|----------|
| **Simple Product** | Product with no variables | Fixed-price items, basic services |
| **Dynamic Product** | Product with variables | Configurable pricing, quantity-based, tier-based |

A product is considered "simple" when it has no variables defined. Adding variables automatically makes it a "dynamic" product. The UI and API handle both types seamlessly.

### Variable Types

| Type | Description | Example |
|------|-------------|---------|
| `number` | Numeric input with validation | Hours: 1-24, Guards: 1-10 |
| `select` | Dropdown with predefined options | Risk Level: Low/Medium/High |
| `boolean` | On/off toggle | Include Equipment: Yes/No |

### Impact Types

| Type | Formula Effect | Use Case |
|------|----------------|----------|
| `modifier` | Multiplies base price | Risk premium (1.2x), Urgency (1.5x) |
| `per_unit_cost` | Added per quantity unit | Cost per guard per hour |
| `addon` | Fixed amount added | Setup fee, Equipment rental |
| `percentage` | % of discounted subtotal | Administrative fee (10%) |
| `discount` | % discount off subtotal | Loyalty discount (10%), Bulk discount (15%) |

### Formula Order (Important!)

The pricing calculation follows this specific order:

1. **Base Price** - Starting point from Product
2. **Modifiers** - Multiply base price (compound if multiple)
3. **Input Quantity** - The base quantity entered by the user (now shown in breakdown)
4. **Quantity Multipliers** - Variables that multiply the effective quantity
5. **Effective Quantity** - Input quantity × quantity multipliers
6. **Per-Unit Costs** - Added per effective unit
7. **Add-Ons** - Fixed amounts added
8. **Subtotal** - `(modifiedBase × effectiveQuantity) + perUnitCosts + addons`
9. **Discounts** - Percentage reduction of subtotal
10. **Discounted Subtotal** - `subtotal - discountAmount`
11. **Percentages** - Applied to discounted subtotal (e.g., admin fees)
12. **Total** - `discountedSubtotal + percentageAdjustments`
13. **Limits** - Min/max total enforcement
14. **Tax** - Applied to final total

> **Note:** The calculation breakdown now explicitly shows the input quantity (e.g., "× 8 hours per guard") to make it clear how the total was derived. Previously, the quantity was used in the calculation but not displayed in the breakdown.

### The `isQuantityMultiplier` Flag

When a variable has `isQuantityMultiplier: true`, its value multiplies the effective quantity:

```
Effective Quantity = Base Quantity × Quantity Multiplier Variables
```

Example: 8 hours × 3 guards = 24 effective units

**Important Constraint**: Only ONE variable per product can have `isQuantityMultiplier: true`. This is enforced at the service layer to prevent accidental compounding.

### Variable Costs (for Margin Calculation)

Each variable can have an optional `cost` field to track your actual cost. This enables real-time margin visibility:

```json
{
  "name": "equipment",
  "label": "Include Equipment",
  "variableType": "boolean",
  "impactType": "addon",
  "impactValue": 500,   // Charges customer R500
  "cost": 300           // Costs you R300 (R200 margin)
}
```

## API Endpoints

### Products

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/products` | List products with filters |
| GET | `/products/:id` | Get single product |
| POST | `/products` | Create product (with optional variables) |
| PATCH | `/products/:id` | Update product |
| DELETE | `/products/:id` | Soft delete product |
| POST | `/products/:id/duplicate` | Duplicate product |
| GET | `/products/:id/price-description` | Human-readable price string |

### Query Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `type` | `simple` \| `dynamic` \| `all` | Filter by product type (default: all) |
| `search` | string | Search name, SKU, description |
| `category` | string | Filter by category |
| `isActive` | boolean | Filter active/inactive |

### Variables

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/products/:id/variables` | Add variable |
| PATCH | `/products/:id/variables/:variableId` | Update variable |
| DELETE | `/products/:id/variables/:variableId` | Delete variable |
| PUT | `/products/:id/variables/reorder` | Reorder variables |

### Price Calculation

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/products/calculate` | Calculate price for single item |
| POST | `/products/calculate/bulk` | Calculate prices for multiple items |

## Example: Security Guard Service with Discount

### Create Product

```bash
POST /products
Content-Type: application/json
Authorization: Bearer <token>
X-Tenant-ID: <tenant-id>

{
  "name": "Security Guard Service",
  "sku": "SEC-GUARD-001",
  "description": "Professional security guard services",
  "category": "services",
  "billingType": "recurring",
  "basePrice": 250,
  "cost": 150,
  "primaryUnit": "hour",
  "perUnit": "guard",
  "minimumQuantity": 4,
  "maximumQuantity": 24,
  "taxRate": 15,
  "currency": "ZAR",
  "variables": [
    {
      "name": "guards",
      "label": "Number of Guards",
      "variableType": "number",
      "impactType": "modifier",
      "isQuantityMultiplier": true,
      "isRequired": true,
      "defaultValue": 1,
      "validationRules": { "min": 1, "max": 10 }
    },
    {
      "name": "risk_level",
      "label": "Risk Level",
      "variableType": "select",
      "impactType": "modifier",
      "isRequired": true,
      "defaultValue": "low",
      "options": [
        { "value": "low", "label": "Low Risk", "impactValue": 1.0 },
        { "value": "medium", "label": "Medium Risk", "impactValue": 1.25 },
        { "value": "high", "label": "High Risk", "impactValue": 1.5 }
      ]
    },
    {
      "name": "equipment",
      "label": "Include Equipment",
      "variableType": "boolean",
      "impactType": "addon",
      "isRequired": false,
      "defaultValue": false,
      "impactValue": 500,
      "cost": 300
    },
    {
      "name": "loyalty_discount",
      "label": "Loyalty Discount",
      "variableType": "select",
      "impactType": "discount",
      "isRequired": false,
      "defaultValue": "none",
      "options": [
        { "value": "none", "label": "No Discount", "impactValue": 0 },
        { "value": "bronze", "label": "Bronze (5%)", "impactValue": 5 },
        { "value": "silver", "label": "Silver (10%)", "impactValue": 10 },
        { "value": "gold", "label": "Gold (15%)", "impactValue": 15 }
      ]
    },
    {
      "name": "admin_fee",
      "label": "Administrative Fee",
      "variableType": "number",
      "impactType": "percentage",
      "isRequired": false,
      "defaultValue": 5,
      "validationRules": { "min": 0, "max": 20 }
    }
  ]
}
```

### Calculate Price

```bash
POST /products/calculate
Content-Type: application/json
Authorization: Bearer <token>
X-Tenant-ID: <tenant-id>

{
  "productId": "uuid-here",
  "quantity": 8,
  "variableValues": [
    { "variableName": "guards", "value": 3 },
    { "variableName": "risk_level", "value": "medium" },
    { "variableName": "equipment", "value": true },
    { "variableName": "loyalty_discount", "value": "silver" },
    { "variableName": "admin_fee", "value": 5 }
  ]
}
```

### Response (with Margin)

```json
{
  "success": true,
  "data": {
    "calculation": {
      "productId": "uuid-here",
      "productName": "Security Guard Service",
      "quantity": 8,
      "primaryUnit": "hour",
      "perUnit": "guard",
      "basePrice": 250,
      "modifiedBase": 312.5,
      "perUnitCosts": 0,
      "addons": 500,
      "subtotal": 8000,
      "discountAmount": 800,
      "discountedSubtotal": 7200,
      "percentageAdjustments": 360,
      "total": 7560,
      "taxAmount": 1134,
      "grandTotal": 8694,
      "costBreakdown": {
        "baseCost": 150,
        "variableCosts": 300,
        "totalCost": 450,
        "totalCostForQuantity": 3900
      },
      "margin": {
        "amount": 3660,
        "percentage": 48.41
      },
      "breakdown": [
        {
          "label": "Base Price",
          "type": "base",
          "value": 250,
          "calculation": "ZAR 250.00 / hour"
        },
        {
          "label": "Risk Level",
          "type": "modifier",
          "variableName": "risk_level",
          "value": 1.25,
          "calculation": "× 1.25 (Risk Level)"
        },
        {
          "label": "Quantity (hours)",
          "type": "modifier",
          "value": 8,
          "calculation": "× 8 hours per guard"
        },
        {
          "label": "Number of Guards (qty multiplier)",
          "type": "modifier",
          "variableName": "guards",
          "value": 3,
          "calculation": "× 3 guard"
        },
        {
          "label": "Include Equipment",
          "type": "addon",
          "variableName": "equipment",
          "value": 500,
          "calculation": "+ ZAR 500.00 (Include Equipment)"
        },
        {
          "label": "Loyalty Discount",
          "type": "discount",
          "variableName": "loyalty_discount",
          "value": -800,
          "calculation": "-10% of ZAR 8000.00 = -ZAR 800.00"
        },
        {
          "label": "Administrative Fee",
          "type": "percentage",
          "variableName": "admin_fee",
          "value": 360,
          "calculation": "5% of ZAR 7200.00 = ZAR 360.00"
        }
      ],
      "variableValues": {
        "guards": 3,
        "risk_level": "medium",
        "equipment": true,
        "loyalty_discount": "silver",
        "admin_fee": 5
      },
      "minimumApplied": false,
      "maximumApplied": false
    }
  }
}
```

## Database Schema

### Product

```sql
CREATE TABLE products (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  name TEXT NOT NULL,
  sku TEXT,
  description TEXT,
  category ProductCategory DEFAULT 'other',
  billing_type ProductBillingType DEFAULT 'one_time',
  base_price DECIMAL(15,2) DEFAULT 0,
  cost DECIMAL(15,2) DEFAULT 0,
  tax_rate DECIMAL(5,2) DEFAULT 15,
  currency TEXT DEFAULT 'ZAR',
  primary_unit TEXT DEFAULT 'unit',
  per_unit TEXT,
  minimum_quantity DECIMAL(15,2) DEFAULT 1,
  maximum_quantity DECIMAL(15,2),
  quantity_step DECIMAL(15,2) DEFAULT 1,
  minimum_total DECIMAL(15,2),
  maximum_total DECIMAL(15,2),
  is_active BOOLEAN DEFAULT true,
  custom_fields JSONB DEFAULT '{}',
  image_url TEXT,
  created_by TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  deleted_at TIMESTAMP
);
```

### ProductVariable

```sql
CREATE TABLE product_variables (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id),
  name TEXT NOT NULL,
  label TEXT NOT NULL,
  description TEXT,
  variable_type CatalogVariableType NOT NULL,  -- 'number', 'select', 'boolean'
  impact_type CatalogImpactType NOT NULL,       -- 'modifier', 'per_unit_cost', 'addon', 'percentage', 'discount'
  is_required BOOLEAN DEFAULT true,
  default_value JSONB,
  options JSONB,
  validation_rules JSONB,
  impact_value DECIMAL(15,4),
  cost DECIMAL(15,4),                           -- Cost for margin calculation
  is_quantity_multiplier BOOLEAN DEFAULT false,
  applies_to VARCHAR(20) DEFAULT 'subtotal',    -- P2.3: For percentage type targeting
  conditions JSONB,                             -- P2.2: Variable dependencies (showIf, requiredIf, etc.)
  display_order INTEGER DEFAULT 0,
  help_text TEXT,
  placeholder TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

### CatalogImpactType Enum

```sql
CREATE TYPE "CatalogImpactType" AS ENUM (
  'modifier',       -- Multiplies the base price
  'per_unit_cost',  -- Added per quantity unit
  'addon',          -- Fixed amount added
  'percentage',     -- Percentage of subtotal
  'discount'        -- Percentage discount (applied after subtotal, before percentages)
);
```

## Query Filters

### List Products

| Parameter | Type | Description |
|-----------|------|-------------|
| `page` | number | Page number (default: 1) |
| `limit` | number | Items per page (default: 20, max: 100) |
| `search` | string | Search name, SKU, description |
| `category` | string | Filter by category |
| `billingType` | string | Filter by billing type |
| `isActive` | boolean | Filter active/inactive |
| `type` | string | Filter by type: `simple`, `dynamic`, or `all` |
| `sortBy` | string | Sort field (default: createdAt) |
| `sortOrder` | asc/desc | Sort direction (default: desc) |

## Permissions

The products module uses the `products` permission resource:

| Action | Permission |
|--------|------------|
| List/View | `products:read` |
| Create | `products:create` |
| Update | `products:update` |
| Delete | `products:delete` |

## Integration with Quotes

When a Product is used in a QuoteLineItem:

1. The `productId` is stored on the line item
2. For dynamic products, `variableValues` are snapshot at quote time
3. The `calculationBreakdown` provides audit trail
4. The line item `quantity` supports decimals (Decimal(15,2))

```typescript
// QuoteLineItem structure
{
  id: string;
  quoteId: string;
  productId?: string;        // Reference to Product (simple or dynamic)
  description: string;
  quantity: number;          // Supports decimals (1 for dynamic products using configured package pattern)
  unitPrice: number;         // Full calculated price for dynamic products
  discount: number;
  taxRate: number;
  total: number;
  originalQuantity?: number; // User-entered quantity before configured package pattern (for dynamic products)
  primaryUnit?: string;      // Unit type from the product (e.g., "hour", "guard", "day")
  variableValues?: object;   // Snapshot of variable values (for dynamic products)
  calculationBreakdown?: object;  // Detailed calculation (for dynamic products)
}
```

## Integration with Deals

Deals can be linked to products, storing the product configuration directly on the deal for later use in quotes.

### Deal Product Fields

| Field | Type | Description |
|-------|------|-------------|
| `productId` | uuid? | Reference to Product (simple or dynamic) |
| `productQuantity` | Decimal? | Configured quantity (e.g., 2 guards, 160 hours) |
| `productVariableValues` | JSON? | Snapshot of variable values at deal creation |
| `productCalculation` | JSON? | Stored calculation breakdown |

### Deal Creation with Product

When creating a deal with a product:

1. User selects product from catalog
2. For dynamic products, user configures variables
3. Price is calculated and stored as deal `value`
4. Full configuration is stored for quote auto-population

```typescript
// Create deal with dynamic product
POST /deals
{
  "name": "Security Contract - ABC Corp",
  "pipelineId": "uuid",
  "stageId": "uuid",
  "productId": "uuid",
  "productQuantity": 2,
  "productVariableValues": {
    "rate": 75,
    "hours": 160,
    "shiftType": "day"
  },
  "value": 24000  // Calculated total
}
```

### Quote Auto-Population from Deal

When creating a quote from a deal that has a configured product:

1. Navigate to Deal Detail → "Create Quote"
2. QuoteBuilder receives deal context via URL params
3. Product, quantity, and variable values are pre-filled
4. User can adjust before saving

This ensures consistency between deal pricing and quote pricing without duplicate configuration.

See [DEALS.md](/docs/DEALS.md) for full deal-product workflow documentation.

## Migration Notes

### Migration: 20260108_add_catalog_items_dynamic_pricing

Initial catalog system:
1. New `CatalogVariableType` and `CatalogImpactType` enums
2. New `catalog_items` table
3. New `catalog_item_variables` table
4. Updated `quote_line_items` with:
   - `catalog_item_id` column (nullable FK)
   - `variable_values` JSONB column
   - `calculation_breakdown` JSONB column
   - `quantity` changed from INT to DECIMAL(15,2)

### Migration: 20260109_catalog_pricing_p0_enhancements

P0 enhancements:
1. Added `discount` value to `CatalogImpactType` enum
2. Added `cost` column to `catalog_item_variables` for margin calculation

### Migration: 20260109_catalog_pricing_p1_enhancements

P1 enhancements:
1. Added `price_locked` boolean to `quotes` table
2. Added `price_locked_at` timestamp to `quotes` table
3. Added `price_locked_by` text to `quotes` table

### Migration: 20260109_catalog_pricing_p2_enhancements

P2 enhancements:
1. Added `conditions` JSONB column to `catalog_item_variables` for variable dependencies
2. Added `applies_to` VARCHAR(20) column to `catalog_item_variables` for percentage targeting
3. Added `last_price_change` TIMESTAMP to `quotes` for recalculation warnings

### Migration: 20260112_add_original_quantity_fields

P3 enhancements - dedicated schema fields for dynamic product metadata:
1. Added `original_quantity` DECIMAL(15,2) column to `quote_line_items`
2. Added `primary_unit` TEXT column to `quote_line_items`

These fields replace the embedded `_originalQuantity` and `_primaryUnit` values in `variableValues` JSON.
The frontend maintains backward compatibility by reading from dedicated fields first, then falling back to JSON.

## Validation Rules

### Quantity Multiplier Constraint

Only ONE variable per product can have `isQuantityMultiplier: true`. This is enforced in:
- `product.service.ts` - `create()` method
- `product.service.ts` - `addVariable()` method
- `product.service.ts` - `updateVariable()` method

Error message: "Only one variable can be a quantity multiplier. Found X: [names]. Multiple quantity multipliers would compound (multiply together), which is usually not intended."

### Discount Value Constraint

Discount variable values must be between 0 and 100. This is enforced in:
- `product.service.ts` - `create()` method
- `product.service.ts` - `addVariable()` method
- `product.service.ts` - `updateVariable()` method

Error message: "Discount values must be between 0 and 100. Variable \"[name]\" has value [X]. For free items, use 100%."

Additionally, the discount floor ensures `discountedSubtotal = Math.max(0, subtotal - discountAmount)` to prevent negative totals if multiple discounts stack above 100%.

### Select Option Cost Support

Select-type variables can specify cost per option for granular margin calculation:

```json
{
  "name": "equipment_tier",
  "label": "Equipment Tier",
  "variableType": "select",
  "impactType": "addon",
  "options": [
    { "value": "basic", "label": "Basic Radio", "impactValue": 200, "cost": 150 },
    { "value": "premium", "label": "Premium Radio", "impactValue": 450, "cost": 320 }
  ]
}
```

Cost resolution order:
1. Option-level cost (if defined)
2. Variable-level cost (fallback)
3. Zero (if neither defined)

## Quote Builder Integration

### Adding Dynamic Products to Quotes

When adding products to quotes via the Quote Builder (`/quotes/new` or `/quotes/:id/edit`), the system detects whether a product has variables and handles it appropriately:

**Simple Products (no variables):**
- Added directly to the quote with base price
- User can edit quantity, unit price, discount, tax

**Dynamic Products (has variables):**
- Opens a configuration dialog (`DynamicProductDialog`)
- User sets quantity and fills out variable values
- Live price preview calculates as values change
- On confirm, adds to quote with calculated price and stored `variableValues`

### Frontend Components

| Component | Location | Purpose |
|-----------|----------|---------|
| `ProductVariableForm` | `components/products/ProductVariableForm.tsx` | Reusable form for variable inputs |
| `DynamicProductDialog` | `components/products/DynamicProductDialog.tsx` | Dialog wrapper with price calculation |
| `QuoteBuilder` | `pages/QuoteBuilder.tsx` | Main quote builder with dynamic product support |

### ProductVariableForm Features

- Renders inputs based on `variableType` (number, select, boolean)
- Shows help text, validation rules, quantity multiplier badges
- Evaluates conditional visibility (`showIf` conditions)
- Provides `initializeVariableValues()` utility for defaults
- Provides `validateVariableValues()` utility for validation
- Memoized for performance

### DynamicProductDialog Features

- Auto-calculates price on quantity/variable changes (300ms debounce)
- Shows detailed calculation breakdown (base, modifiers, addons, discounts, tax)
- Validates required fields before submission
- Shows calculation errors with retry option
- Returns `DynamicLineItemResult` with all pricing data

### Quote Line Item Structure - Configured Package Pattern

Dynamic products use the **Configured Package Pattern** to prevent double-counting:

**The Problem:**
The price calculation formula already includes quantity:
```
total = (Base × Modifiers × Quantity × QtyMultipliers) + Addons - Discounts + Percentages
```
If the line item then calculates `quantity × unitPrice`, quantity is counted twice!

**The Solution:**
Store dynamic products as `quantity: 1` with the full calculated price as `unitPrice`:

```typescript
{
  id: string;           // Local UUID for React
  productId: string;    // Reference to Product
  description: string;  // Descriptive (e.g., "Security Guards (24 hours, 8 guards)")
  quantity: 1;          // Always 1 for dynamic products (the "package")
  unitPrice: number;    // Full calculated total (pre-tax) - e.g., R100,000
  discount: number;     // Line item discount (applies to full price)
  taxRate: number;      // Product or default tax rate
  originalQuantity: number;  // Original quantity for audit trail (e.g., 24)
  primaryUnit: string;       // Unit type (e.g., "hour")
  variableValues: Record<string, unknown>;  // User-selected variable values
  calculationBreakdown: CalculatePriceResult;  // Full calculation for audit
  isDynamic: boolean;   // UI flag for badge display
}
```

**Example:**
| User Input | Stored Value | Display |
|------------|--------------|---------|
| 24 hours, 8 guards | qty=1, unitPrice=R100,000 | "Security Guards (24 hours, 8)" |
| Calculation: R4,166.67 base × 24h × 8 guards = R800,000 → capped at R100,000 |

**UI Behavior:**
- Quantity and unit price fields are **disabled** for dynamic products
- Users cannot accidentally change qty from 1 (which would break the calculation)
- The description shows the original configuration (24 hours, 8 guards)
- Hover tooltip explains: "Quantity is included in the configured price"

### Backend Price Recalculation

When the quote is saved, the backend **recalculates** prices server-side:

1. Receives `variableValues` from frontend
2. Calls `validateAndCalculateProduct()` in `quote.service.ts`
3. Uses `rateCalculatorService.calculate()` for pricing
4. Stores calculated `unitPrice` (ignores client-provided value)
5. Stores `calculationBreakdown` for audit trail

This ensures price integrity - clients cannot manipulate prices by modifying the payload.

### Visual Indicators

- **Product Search Dialog**: Shows badge with variable count (e.g., "7 variables")
- **Line Items Table**: Shows "Dynamic Pricing" badge for dynamic items
- **Price Column**: Shows "base price" hint for dynamic products in search

### Known Limitations

1. **Cannot edit dynamic line items**: Once added, variable values cannot be modified. User must delete and re-add.
2. **Quantity/price fields are locked**: Dynamic products show qty=1 with disabled inputs (by design - see Configured Package Pattern above).
3. **Backwards compatibility**: Quotes created before the Configured Package Pattern may have `quantity > 1` for dynamic products. These display correctly but use the old calculation method.

These limitations are documented for future enhancement.

### Dedicated Schema Fields for Dynamic Products

Dynamic products now store metadata in dedicated schema fields (as of January 2026):

| Field | Type | Purpose |
|-------|------|---------|
| `originalQuantity` | Decimal(15,2) | User's original quantity input (e.g., 24 for "24 hours") |
| `primaryUnit` | string | Unit type from product (e.g., "hour", "guard", "day") |

These fields exist on `QuoteLineItem` and provide proper queryability and type safety.

**Backward Compatibility:** For quotes created before this migration, the frontend falls back to reading `_originalQuantity` and `_primaryUnit` from `variableValues` JSON. The `_` prefix indicates legacy embedded metadata.

**Note:** Meta fields (prefixed with `_`) in `variableValues` are filtered out when building the description string.

---

## Frontend Implementation

The Products UI is available at `/products` and provides:

### Pages

| Route | Component | Description |
|-------|-----------|-------------|
| `/products` | `Products.tsx` | List all products with type filter (Simple/Dynamic/All) |
| `/products/new` | `ProductBuilder.tsx` | Create new product with optional variable builder |
| `/products/:id` | `ProductDetail.tsx` | View product details with analytics and test calculator |
| `/products/:id/edit` | `ProductBuilder.tsx` | Edit existing product |

### Features

- **List View**: Grid and list view modes, search, category filter, status filter, type filter
- **Type Filter**: Filter by Simple (no variables), Dynamic (has variables), or All
- **Variable Builder**: Inline collapsible editor for adding/editing variables
- **Test Calculator**: Real-time price calculation with variable inputs on detail page
- **Price Breakdown**: Visual breakdown of how the final price was calculated
- **Analytics**: Times sold, revenue generated, avg deal size, margin, recent activity
- **Discount Support**: Full support for discount impact type in variable builder
- **Cost Tracking**: Variable cost input for margin calculation
- **Image Upload**: Product image support

### Files

```
frontend/src/
├── types/api.ts (Product types, CostBreakdown, MarginInfo)
├── hooks/api/
│   ├── useProducts.ts         # React Query hooks
│   └── index.ts               # Export added
├── pages/
│   ├── Products.tsx           # List page with type filter
│   ├── ProductDetail.tsx      # Detail page with analytics and calculator
│   └── ProductBuilder.tsx     # Create/Edit form
├── lib/constants.ts           # Navigation item
├── components/layout/
│   └── Sidebar.tsx            # Icon mapping
└── App.tsx                    # Routes
```

## Future Enhancements

### Completed (P0)
- [x] Discount impact type
- [x] Variable cost tracking for margins
- [x] Margin calculation in API response
- [x] Quantity multiplier validation (max 1 per item)

### Completed (P1)
- [x] Discount floor (prevents negative totals)
- [x] Discount validation (0-100 range at save time)
- [x] Option-level cost for select variables
- [x] Price locking on quote acceptance
- [x] Full calculation breakdown stored in QuoteLineItem

### Completed (P2)
- [x] Quantity multiplier UX improvement (auto-configuration, warnings)
- [x] Variable dependencies (showIf, requiredIf, minValueIf, maxValueIf)
- [x] Percentage targeting (appliesTo: subtotal, base_only, addons_only, before_discounts)
- [x] Recalculation warning UI for sent-but-unlocked quotes

### Completed (P3)
- [x] Unit tests for Configured Package Pattern (19 tests covering rate calculator, line item math, and edge cases)
- [x] Refactored duplicated line item processing logic into `processLineItems()` helper function
- [x] "Reconfigure" button for dynamic products in quote builder (DynamicProductDialog now supports editing)
- [x] Moved `_originalQuantity` and `_primaryUnit` to dedicated `originalQuantity`/`primaryUnit` schema fields with backward compatibility

### Planned (P3)
- [ ] calculatedPrice/finalPrice split for audit trail
- [ ] Quote-level manual overrides with reason tracking

### Planned (P4+)
- [ ] Central rate cards (decouple modifier values from items)
- [ ] Tiered/volume pricing
- [ ] Bulk import from CSV
- [ ] Time-based pricing (peak hours)
- [ ] Quote template integration
- [ ] Product analytics/stats (times sold, revenue, avg deal size)

### Breakdown Display Improvements (Deferred)
The following UX improvements were identified during audit and documented for future consideration:
- [ ] Add `type: 'quantity'` to breakdown schema for semantic correctness
- [ ] Skip showing `Quantity: × 1` when quantity=1 and no multipliers
- [ ] Pluralization handling ("1 hour" vs "2 hours")
- [ ] Add `type: 'limit'` for min/max corrections instead of using `'addon'`
- [ ] Consistent "per X" formatting across breakdown items

## Server-Side Price Validation

When creating or updating quotes with products, the server enforces price integrity by recalculating prices server-side rather than trusting client-provided values.

### How It Works

1. **Product Validation**: Each line item with a `productId` is validated:
   - Item must exist in the database
   - Item must belong to the same tenant
   - Item must be active (`isActive: true`, `deletedAt: null`)

2. **Server-Side Calculation**: The `rateCalculatorService.calculate()` is invoked with:
   - The product and its variables
   - The provided quantity
   - The provided variable values (converted from `Record<string, unknown>` to `VariableValue[]`)

3. **Price Override**: The server-calculated `total` replaces any client-provided `unitPrice`

4. **Audit Trail**: The full `CalculatePriceResponse` is stored in `calculationBreakdown`

### Implementation Details

```typescript
// In quote.service.ts

async function validateAndCalculateProduct(
  tenantId: string,
  productId: string,
  quantity: number,
  variableValues: Record<string, unknown> | null | undefined
): Promise<ProductCalculationResult> {
  // 1. Fetch and validate product
  const product = await prisma.product.findFirst({
    where: { id: productId, tenantId, deletedAt: null },
    include: { variables: { orderBy: { displayOrder: 'asc' } } },
  });

  if (!product) throw new NotFoundError('Product', productId);
  if (!product.isActive) throw new BadRequestError('Product is inactive');

  // 2. Convert variable values format
  const variableValuesArray: VariableValue[] = [];
  if (variableValues && typeof variableValues === 'object') {
    for (const [variableName, value] of Object.entries(variableValues)) {
      if (typeof value === 'number' || typeof value === 'string' || typeof value === 'boolean') {
        variableValuesArray.push({ variableName, value });
      }
    }
  }

  // 3. Calculate price server-side
  const calculation = rateCalculatorService.calculate(product, quantity, variableValuesArray);

  return { calculation, taxRate: Number(product.taxRate) };
}
```

### Security Benefits

| Threat | Mitigation |
|--------|------------|
| Client submits fake low price | Server ignores `unitPrice`, uses calculated `total` |
| Client references other tenant's product | Validation includes `tenantId` filter |
| Client references deleted product | Validation excludes `deletedAt: not null` |
| Client references inactive product | Validation checks `isActive: true` |
| Client submits invalid variable values | Invalid types silently filtered, validation rules enforced |

### Known Limitations

See [Known Limitations & Future Improvements](#known-limitations--future-improvements) section for details on:
- TOCTOU race condition for product status changes
- No rate limiting on calculation-heavy requests
- Calculation breakdown staleness after product updates

---

## Price Locking

When a quote is accepted, prices are automatically locked to preserve the agreed terms:

```typescript
// On acceptance:
{
  priceLocked: true,
  priceLockedAt: Date,
  priceLockedBy: userId
}
```

### Behavior

1. **Automatic locking**: Triggered when quote status changes to `accepted`
2. **Protected fields**: Line items and currency cannot be modified on locked quotes
3. **Allowed updates**: Status, notes, terms, deal/company/contact associations remain editable
4. **Error handling**: Attempting to modify prices returns:
   ```
   BadRequestError: Cannot modify prices on an accepted quote. The quote was locked
   on acceptance to preserve the agreed terms.
   ```

### API Response

The `Quote` response now includes locking fields:

```typescript
{
  id: string;
  // ...existing fields...
  priceLocked: boolean;
  priceLockedAt: string | null;  // ISO datetime
  priceLockedBy: string | null;  // User ID
  lastPriceChange: string | null;  // ISO datetime (P2.4)
}
```

## P2 Enhancements

### P2.1: Quantity Multiplier UX Improvement

The frontend ProductBuilder provides smart auto-configuration when toggling the "Quantity Multiplier" checkbox:

**Auto-Configuration Behavior:**

When `isQuantityMultiplier` is toggled ON:
- If `impactType` is `modifier`, it's automatically changed to `addon`
- `impactValue` is reset to `0`
- A toast notification explains the change

**Dangerous Configuration Warning:**

If a user tries to change `impactType` to `modifier` while `isQuantityMultiplier: true`:
- A warning dialog is displayed explaining the multiplicative effect
- User must confirm to proceed (proceed is blocked by default)

**Rationale:**

A modifier + quantity multiplier combination causes compounding:
```
E.g., guards = 3 as modifier × quantity multiplier = 3 × 3 = 9x base price (usually unintended!)
```

The UX now steers users toward the safer pattern of using addon type with quantity multipliers.

### P2.2: Variable Dependencies (Conditions)

Variables can now have conditional visibility and validation based on other variables.

**Condition Types:**

| Condition | Description | Example |
|-----------|-------------|---------|
| `showIf` | Only show variable when condition matches | Show "Premium Equipment" only if "Include Equipment" is true |
| `requiredIf` | Make variable required when condition matches | Require "Risk Level" only if "Coverage Type" is "comprehensive" |
| `minValueIf` | Dynamic minimum based on condition | Min guards = 2 if risk_level = "high" |
| `maxValueIf` | Dynamic maximum based on condition | Max guards = 5 if budget_type = "limited" |

**Schema Structure:**

```typescript
interface ConditionMatch {
  variableName: string;
  equals: string | number | boolean;
}

interface MinMaxCondition {
  condition: ConditionMatch;
  value: number;
}

interface VariableConditions {
  showIf?: ConditionMatch;
  requiredIf?: ConditionMatch;
  minValueIf?: MinMaxCondition;
  maxValueIf?: MinMaxCondition;
}
```

**Example:**

```json
{
  "name": "premium_equipment",
  "label": "Premium Equipment",
  "variableType": "boolean",
  "impactType": "addon",
  "impactValue": 1000,
  "conditions": {
    "showIf": {
      "variableName": "include_equipment",
      "equals": true
    }
  }
}
```

**Calculation Behavior:**

- Hidden variables (`showIf` not met) are **skipped** in pricing calculation
- Their impact value is not applied
- Value coercion supports type flexibility (string "true" matches boolean true)

### P2.3: Percentage Targeting (appliesTo)

Percentage-type variables can now target different calculation bases.

**Target Options:**

| Target | Description | Formula |
|--------|-------------|---------|
| `subtotal` (default) | Apply to discounted subtotal | `discountedSubtotal × percentage` |
| `base_only` | Apply only to base price | `(modifiedBase × effectiveQuantity) × percentage` |
| `addons_only` | Apply only to addon amounts | `totalAddons × percentage` |
| `before_discounts` | Apply to subtotal before discounts | `subtotal × percentage` |

**Schema:**

```typescript
type PercentageAppliesTo = 'subtotal' | 'base_only' | 'addons_only' | 'before_discounts';
```

**Example:**

```json
{
  "name": "admin_fee",
  "label": "Administrative Fee",
  "variableType": "number",
  "impactType": "percentage",
  "defaultValue": 5,
  "appliesTo": "base_only",
  "validationRules": { "min": 0, "max": 20 }
}
```

**Use Cases:**

- **Commission on base only**: Agent gets percentage of labor, not equipment
- **Handling fee on addons**: Extra charge for optional equipment handling
- **Service charge before discounts**: Preserve service charge even with bulk discounts

### P2.4: Recalculation Warning UI

Quotes that were sent but had prices modified afterwards now show a warning banner.

**Tracking:**

- `lastPriceChange` timestamp is set when quote line items or currency are modified
- Comparison: `lastPriceChange > sentAt` indicates price drift

**Frontend Warning:**

```tsx
{quote.sentAt && quote.lastPriceChange &&
 new Date(quote.lastPriceChange) > new Date(quote.sentAt) && (
  <AlertBanner>
    Price changed after quote was sent.
    Sent on: {formatDate(quote.sentAt)}
    Modified on: {formatDate(quote.lastPriceChange)}
  </AlertBanner>
)}
```

**User Impact:**

- Yellow/amber warning banner on QuoteDetail page
- Alerts sales team that client may have seen different prices
- Helps prevent disputes from price mismatches

**Note:** This warning does NOT block editing - it's informational. Price locking on acceptance (P1) provides the hard protection

---

## Known Limitations & Future Improvements

The current implementation has several known limitations that are documented here for transparency. These represent acceptable trade-offs for the current phase but may be addressed in future iterations.

### 1. TOCTOU Race Condition

**Technical Explanation:**
TOCTOU (Time-Of-Check-Time-Of-Use) is a class of race condition where the state checked at one point in time differs from the state when that information is used. In our case:

```
T1: validateAndCalculateProduct() checks product.isActive = true
T2: Admin deactivates the product in another request
T3: Quote is created with the now-inactive product
```

The validation happens in a separate database query from the quote creation, creating a window where state can change.

**Functional Explanation:**
Imagine you're creating a quote for "Security Guard Service". The system checks that this service is available (active) and calculates the price. But in the split second between that check and actually saving the quote, someone else could deactivate that service. The quote would then be created with a service that's technically no longer offered.

**Current Risk Level:** LOW
- Products are rarely deactivated
- The window of vulnerability is milliseconds
- Impact is minimal (quote exists but with a now-inactive product)

**Potential Future Fix:**
- Use database transaction with `FOR UPDATE` lock
- Or accept as known behavior and handle at business level (quotes with inactive products still valid for historical record)

---

### 2. No Rate Limiting on Calculations

**Status: ✅ RESOLVED**

This issue has been fixed by adding `MAX_QUOTE_LINE_ITEMS = 100` validation to the quote schema.

**Implementation:**
```typescript
// quote.schema.ts
export const MAX_QUOTE_LINE_ITEMS = 100;

// In createQuoteSchema and updateQuoteSchema:
lineItems: z
  .array(quoteLineItemSchema)
  .max(MAX_QUOTE_LINE_ITEMS, `Maximum ${MAX_QUOTE_LINE_ITEMS} line items allowed per quote`)
  .optional()
  .default([]),
```

**Effect:**
- Requests with >100 line items are rejected at the validation layer
- Error message: "Maximum 100 line items allowed per quote"
- Prevents DoS via excessive calculations

---

### 3. Calculation Breakdown Staleness

**Technical Explanation:**
When a quote is created, the full `CalculatePriceResponse` is stored in `calculationBreakdown`:

```json
{
  "basePrice": 250,
  "modifiedBase": 312.5,
  "breakdown": [
    { "label": "Risk Level", "value": 1.25, "calculation": "× 1.25 (Medium Risk)" }
  ]
}
```

This is a **snapshot** at quote creation time. If the product's pricing formula changes later:
- Base price changes from R250 to R300
- Variable options are renamed
- New variables are added

The stored breakdown becomes misleading. It shows "how we calculated this back then" but doesn't reflect current pricing. Someone viewing an old quote might wonder why the breakdown doesn't match current product configuration.

**Functional Explanation:**
Imagine you take a photo of a restaurant menu with prices. Six months later, the restaurant raises prices. Your photo still shows the old prices—it's a historical snapshot, not the current reality.

The same happens with quote calculations. We store exactly how the price was calculated at the time, but if pricing rules change later, that stored breakdown won't match what you'd see if you recalculated today. This can cause confusion during audits or when customers ask "how did you get this price?"

**Current Risk Level:** LOW-MODERATE
- Snapshots are intentional for audit trail
- Confusion is informational, not functional
- Quotes are time-bound (validity dates)

**Potential Future Fix:**
- Store `productVersion` or `calculatedAt` timestamp with breakdown
- Add indicator in UI: "Calculated on [date] with product version [X]"
- Store product snapshot (basePrice, variables) for full historical accuracy
- Add "Recalculate with current prices" button that creates new breakdown

---

### 4. Silent Variable Value Filtering

**Status: ✅ RESOLVED**

This issue has been fixed by adding comprehensive logging when variable values are filtered.

**Implementation:**
```typescript
// In validateAndCalculateProduct():
interface FilteredVariableValue {
  variableName: string;
  providedValue: unknown;
  providedType: string;
  reason: string;
}

// Track filtered values with detailed information
const filteredValues: FilteredVariableValue[] = [];

for (const [variableName, value] of Object.entries(variableValues)) {
  const valueType = typeof value;

  if (valueType === 'number' || valueType === 'string' || valueType === 'boolean') {
    variableValuesArray.push({ variableName, value });
  } else if (value === null) {
    filteredValues.push({
      variableName,
      providedValue: value,
      providedType: 'null',
      reason: 'Null values are treated as not provided; default will be used',
    });
  } else if (value === undefined) {
    filteredValues.push({
      variableName,
      providedValue: value,
      providedType: 'undefined',
      reason: 'Undefined values are treated as not provided; default will be used',
    });
  } else {
    filteredValues.push({
      variableName,
      providedValue: value,
      providedType: valueType === 'object' ? (Array.isArray(value) ? 'array' : 'object') : valueType,
      reason: `Invalid type: expected number, string, or boolean, got ${valueType}`,
    });
  }
}

// Log filtered values as warnings
if (filteredValues.length > 0) {
  logger.warn(
    { productId, productName, filteredValues },
    'Some variable values were filtered out during quote calculation'
  );
}
```

**Effect:**
- All filtered values are now logged with `logger.warn`
- Logs include: variable name, provided value, provided type, and reason
- Makes debugging client issues straightforward
- Calculation still proceeds with defaults (no breaking change)

---

### 5. JSON Type Safety

**Technical Explanation:**
The `variableValues` and `calculationBreakdown` fields use Prisma's `Json` type, which is essentially `unknown` at runtime:

```typescript
variableValues: item.variableValues
  ? (item.variableValues as unknown as Prisma.InputJsonValue)
  : Prisma.JsonNull,
```

The double cast (`as unknown as`) bypasses TypeScript's type checking. We're telling TypeScript "trust me, this is valid JSON" without actually validating the structure.

**Functional Explanation:**
It's like putting a label on a box that says "Contains: Kitchen Items" without actually checking what's inside. Most of the time it's fine, but occasionally someone might put car parts in there, and you won't know until you open the box and find something unexpected.

In our case, we trust that the calculation response is properly structured JSON. But there's no runtime validation ensuring the structure is correct before storing. If something goes wrong, we might store malformed data that causes errors when retrieved later.

**Current Risk Level:** LOW
- `rateCalculatorService` is trusted internal code
- Output structure is well-defined
- TypeScript catches issues at compile time for most cases

**Potential Future Fix:**
- Create Zod schemas for JSON field validation
- Validate structure before storage
- Add runtime type guards

---

### Summary Table

| Issue | Status | Risk | Impact |
|-------|--------|------|--------|
| TOCTOU Race Condition | ⚠️ Open | Low | Quote with inactive product |
| No Rate Limiting | ✅ Resolved | - | Fixed: MAX_QUOTE_LINE_ITEMS = 100 |
| Calculation Staleness | ⚠️ Open | Low | Audit confusion |
| Silent Value Filtering | ✅ Resolved | - | Fixed: Logged with warnings |
| JSON Type Safety | ⚠️ Open | Low | Potential runtime errors |

**Remaining Open Issues:** TOCTOU, Calculation Staleness, and JSON Type Safety are low-risk and acceptable for production with current mitigations

---

## Testing

### Configured Package Pattern Unit Tests

Location: `tests/unit/quotes/configured-package-pattern.test.ts`

The test suite validates the Configured Package Pattern with **19 tests** covering:

**1. Rate Calculator - Quantity Inclusion (5 tests)**
- Simple product quantity inclusion
- Quantity breakdown display
- Modifier variable quantity handling
- Quantity multiplier calculation (e.g., guards × hours)
- Compound quantity with modifiers

**2. Configured Package Pattern (6 tests)**
- Line item total with qty=1 pattern
- Demonstration of double-counting bug without the pattern
- Discount handling on configured packages
- Mixed dynamic and simple products in quotes
- Multiple dynamic products calculation
- Original quantity preservation in variableValues

**3. End-to-End Pricing Scenarios (3 tests)**
- Security Guard Service realistic pricing (24h × 8 guards)
- Maximum total cap enforcement
- Mixed quote with dynamic and simple products

**4. Edge Cases (5 tests)**
- Quantity=1 in dialog (no special handling needed)
- Decimal quantities
- Zero discount handling
- 100% discount handling

**Running Tests:**

```bash
# Run only configured package pattern tests
npm run test -- --run tests/unit/quotes/configured-package-pattern.test.ts

# Run all unit tests
npm run test -- --run
```

**Test Utilities:**

The test file provides reusable utilities:

```typescript
// Mock Decimal objects for Prisma compatibility
function mockDecimal(value: number): Decimal

// Create mock product with defaults
function createMockProduct(overrides: Partial<Product>): Product

// Create mock variable with defaults
function createMockVariable(overrides: Partial<ProductVariable>): ProductVariable

// Line item calculation (mirrors quote.service.ts)
function calculateLineItemTotal(item: LineItemCalculationInput): number

// Quote totals calculation
function calculateQuoteTotals(lineItems: LineItemCalculationInput[]): QuoteTotals
```

**Key Test Pattern - Quantity Multiplier Setup:**

When testing quantity multipliers (like "guards"), use `impactType: 'addon'` with `impactValue: 0` to avoid double-counting:

```typescript
// CORRECT: Pure quantity multiplier
createMockVariable({
  name: 'guards',
  impactType: 'addon',     // Not 'modifier'
  impactValue: mockDecimal(0), // Zero addon value
  isQuantityMultiplier: true,
})

// WRONG: Double-counts (multiplier effect × quantity effect)
createMockVariable({
  name: 'guards',
  impactType: 'modifier',  // Also applies as price modifier!
  isQuantityMultiplier: true,
})
```

This matches the P2.1 UX improvement that auto-configures quantity multipliers to use addon type.
