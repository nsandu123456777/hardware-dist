# Deals System

## Overview

The Deals system manages sales opportunities through customizable pipelines with stages. Deals can be linked to contacts, companies, and products, with full integration into the quoting workflow.

## Key Features

- **Pipeline Management**: Organize deals through customizable stages
- **Kanban Board**: Visual drag-and-drop deal management
- **Product Integration**: Link products to deals with dynamic pricing configuration
- **Quote Auto-Population**: Automatically pre-fill quotes from deal's configured product
- **Stage History**: Track deal progression with duration analytics
- **Custom Fields**: Extend deals with tenant-specific fields

## Product Integration

Deals support linking to products from the catalog, including dynamic products with configurable variables.

### Schema Fields

| Field | Type | Description |
|-------|------|-------------|
| `productId` | uuid? | Reference to Product |
| `productQuantity` | Decimal? | Configured quantity (e.g., number of guards, hours) |
| `productVariableValues` | JSON? | Snapshot of variable values for dynamic products |
| `productCalculation` | JSON? | Stored calculation breakdown |

### Creating a Deal with a Product

When creating a deal with a product:

1. Select the product in the Create Deal dialog
2. For dynamic products, configure variables and quantity
3. The calculated price updates the deal value automatically
4. Product configuration is stored on the deal for reference

```typescript
// Create deal with product
POST /deals
{
  "name": "Security Contract - ABC Corp",
  "pipelineId": "uuid",
  "stageId": "uuid",
  "productId": "uuid",                    // Link to product
  "productQuantity": 2,                   // e.g., 2 guards
  "productVariableValues": {              // Dynamic product variables
    "rate": 75,
    "hours": 160,
    "shiftType": "day"
  },
  "value": 24000                          // Calculated from product
}
```

### Deal Card Display

On the Kanban board, deals with products display:
- Product name badge
- Configured quantity with primary unit
- Quick visual identification of product-linked deals

### Quote Auto-Population

When creating a quote from a deal with a configured product:

1. Navigate to Deal Detail page
2. Click "Create Quote" button
3. QuoteBuilder automatically pre-fills:
   - Product from `deal.productId`
   - Quantity from `deal.productQuantity`
   - Variable values from `deal.productVariableValues`
4. User can modify before saving quote

This eliminates duplicate configuration and ensures consistency between deal and quote.

## API Reference

### Product-Related Fields in Deal Responses

All deal endpoints return product information when present:

```json
{
  "id": "uuid",
  "name": "Security Contract",
  "value": 24000,
  "productId": "uuid",
  "productQuantity": 2,
  "productVariableValues": {
    "rate": 75,
    "hours": 160
  },
  "productCalculation": {
    "basePrice": 12000,
    "total": 24000,
    "breakdown": [...]
  },
  "product": {
    "id": "uuid",
    "name": "Security Guard Service",
    "sku": "SEC-001",
    "primaryUnit": "guard"
  }
}
```

### Update Deal Product Configuration

```
PATCH /deals/:id
{
  "productId": "uuid",
  "productQuantity": 3,
  "productVariableValues": { ... },
  "productCalculation": { ... }
}
```

Set `productId` to `null` to remove product association.

## UI Components

### DealProductSection

Located in the Deal Detail page, this component displays:

- Current product configuration (if any)
- Calculated pricing breakdown
- Variable values in a readable format
- Link to edit product configuration

### DealCard (Kanban)

Enhanced to show:
- Product name as a colored badge
- Quantity indicator (e.g., "2 guards")
- Visual distinction from non-product deals

## Workflow Integration

```
┌─────────────────────────────────────────────────────────────┐
│                    DEALS WORKFLOW                           │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  1. Create Deal                                             │
│     └─ Select Product (optional)                            │
│        └─ Configure variables/quantity                      │
│           └─ Deal value auto-calculated                     │
│                                                             │
│  2. Progress Through Pipeline                               │
│     └─ Kanban shows product badge                           │
│     └─ Stage history tracked                                │
│                                                             │
│  3. Create Quote                                            │
│     └─ Product auto-populated from deal                     │
│     └─ All variables pre-filled                             │
│     └─ User can adjust before saving                        │
│                                                             │
│  4. Deal Outcome                                            │
│     └─ Mark Won/Lost                                        │
│     └─ Link to accepted quote                               │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

## Permissions

| Action | Permission |
|--------|------------|
| List deals | `deals:read` |
| View deal | `deals:read` |
| Create deal | `deals:create` |
| Update deal | `deals:update` |
| Delete deal | `deals:delete` |

Note: Product selection in deals requires `products:read` permission.

## Related Documentation

- [PRODUCT_DYNAMIC_PRICING.md](/backend/docs/PRODUCT_DYNAMIC_PRICING.md) - Product catalog and dynamic pricing
- [QUOTES.md](/docs/QUOTES.md) - Quote system and workflow
- [PIPELINES.md](/docs/PIPELINES.md) - Pipeline and stage configuration
