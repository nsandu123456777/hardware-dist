# Product-Catalog Merge Documentation

## Overview

This document describes the merge of the Products and Catalog systems into a single unified Products system (completed January 2026).

## Background

Previously, Zorah CRM had two separate product systems:
- **Products**: Simple fixed-price items
- **Catalog**: Dynamic pricing items with configurable variables

This created confusion and redundancy. The merge unifies these into a single "Products" system where:
- **Simple Products**: Products without variables (original Products behavior)
- **Dynamic Products**: Products with variables (original Catalog behavior)

## Key Changes

### Database Schema

- `catalog_items` table renamed to `products`
- `catalog_item_variables` table renamed to `product_variables`
- `CatalogItemVariable` model renamed to `ProductVariable`
- `CatalogVariableType` enum renamed to `ProductVariableType`
- `CatalogImpactType` enum renamed to `ProductImpactType`
- `QuoteLineItem.catalogItemId` removed (only `productId` remains)
- Product `price` field renamed to `basePrice` for consistency

### Backend API

All catalog endpoints have been moved to `/products`:

| Old Endpoint | New Endpoint |
|-------------|-------------|
| `GET /catalog` | `GET /products?type=all` |
| `GET /catalog/:id` | `GET /products/:id` |
| `POST /catalog` | `POST /products` |
| `PATCH /catalog/:id` | `PATCH /products/:id` |
| `DELETE /catalog/:id` | `DELETE /products/:id` |
| `POST /catalog/calculate` | `POST /products/calculate` |
| `POST /catalog/calculate/bulk` | `POST /products/calculate/bulk` |
| `POST /catalog/:id/variables` | `POST /products/:id/variables` |
| `PATCH /catalog/:id/variables/:vid` | `PATCH /products/:id/variables/:vid` |
| `DELETE /catalog/:id/variables/:vid` | `DELETE /products/:id/variables/:vid` |

### New Type Filter

The products list endpoint now supports a `type` query parameter:
- `?type=simple` - Products without variables
- `?type=dynamic` - Products with variables
- `?type=all` (default) - All products

### Frontend Types

All Catalog types have been renamed to Product types:

| Old Type | New Type |
|----------|----------|
| `CatalogItem` | `Product` |
| `CatalogVariable` | `ProductVariable` |
| `CatalogVariableType` | `ProductVariableType` |
| `CatalogImpactType` | `ProductImpactType` |
| `CreateCatalogItemData` | `CreateProductData` |
| `UpdateCatalogItemData` | `UpdateProductData` |

### Frontend Hooks

All catalog hooks have been renamed and unified under `useProducts.ts`:

| Old Hook | New Hook |
|----------|----------|
| `useCatalogItems()` | `useProducts()` |
| `useCatalogItem()` | `useProduct()` |
| `useCreateCatalogItem()` | `useCreateProduct()` |
| `useUpdateCatalogItem()` | `useUpdateProduct()` |
| `useDeleteCatalogItem()` | `useDeleteProduct()` |
| `useAddCatalogVariable()` | `useAddProductVariable()` |
| `useUpdateCatalogVariable()` | `useUpdateProductVariable()` |
| `useDeleteCatalogVariable()` | `useDeleteProductVariable()` |
| `useReorderCatalogVariables()` | `useReorderProductVariables()` |
| `useCatalogItemPriceDescription()` | `useProductPriceDescription()` |

**Note:** All deprecated catalog aliases have been removed. Use the new Product-prefixed hooks.

### Navigation

- Removed "Catalog" from sidebar navigation
- "Products" now handles both simple and dynamic products
- `/catalog/*` routes redirect to `/products`

## Migration Status

### Completed (January 2026)
- [x] Database schema migration (Prisma)
- [x] Backend routes, services, controllers
- [x] Quote service integration with unified products
- [x] Frontend API types (`api.ts`)
- [x] Frontend hooks (`useProducts.ts`) - renamed from `useCatalog.ts`
- [x] Navigation constants and sidebar
- [x] App.tsx routes with redirects
- [x] `Products.tsx` - Updated to use `basePrice`
- [x] `ProductDetail.tsx` - Updated price references
- [x] `Catalog.tsx` - Deleted (routes redirect to /products)
- [x] `ProductBuilder.tsx` - Renamed from `CatalogBuilder.tsx`, updated all terminology
- [x] `CatalogDetail.tsx` - Deleted (routes redirect to /products)
- [x] `QuoteBuilder.tsx` - Updated product references
- [x] `ProductCombobox.tsx` - Updated to use `basePrice`
- [x] `DealFormFields.tsx` - Already uses `basePrice`
- [x] Removed all deprecated catalog hook aliases
- [x] Consolidated `formatCurrency` function to centralized `@/utils/format`

### Resolved Issues

1. **Product.price vs Product.basePrice**: All frontend components now use `basePrice`.

2. **Response structure**: All components now correctly access `products` from the response (not `data`).

3. **Deprecated aliases removed**: All backward-compatibility catalog aliases have been removed from hooks.

4. **formatCurrency consolidation**: 15 duplicate implementations consolidated to `@/utils/format.ts`.

## API Response Structure

### List Products
```json
{
  "success": true,
  "data": {
    "products": [...],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 100,
      "totalPages": 5
    }
  }
}
```

### Single Product
```json
{
  "success": true,
  "data": {
    "product": {
      "id": "...",
      "name": "...",
      "basePrice": 100.00,
      "variables": [...],
      ...
    }
  }
}
```

## Determining Product Type

Products are automatically classified based on whether they have variables:

```typescript
// Helper function
function getProductType(product: Product): 'simple' | 'dynamic' {
  return product.variables.length > 0 ? 'dynamic' : 'simple'
}
```

## File Reference

### Backend Files Modified
- `prisma/schema.prisma` - Renamed models and relations
- `src/app.ts` - Removed catalog routes, updated products routes
- `src/modules/products/*` - Unified product module
- `src/modules/quotes/quote.service.ts` - Updated catalog refs to product
- `src/modules/quotes/quote.schema.ts` - Removed catalogItemId
- `src/modules/deals/deal.service.ts` - Updated price to basePrice

### Frontend Files Modified
- `src/types/api.ts` - Unified types
- `src/hooks/api/useProducts.ts` - Renamed from `useCatalog.ts`, all catalog aliases removed
- `src/lib/constants.ts` - Removed Catalog nav item
- `src/components/layout/Sidebar.tsx` - Removed catalog icon
- `src/App.tsx` - Updated routes with redirects, imports ProductBuilder
- `src/pages/ProductBuilder.tsx` - Renamed from `CatalogBuilder.tsx`
- `src/utils/format.ts` - Centralized formatting utilities (formatCurrency, formatDate, formatPercentage)

### Files Deleted
- `src/pages/Catalog.tsx` - Replaced by redirect to /products
- `src/pages/CatalogDetail.tsx` - Replaced by redirect to /products/:id
- `src/pages/CatalogBuilder.tsx` - Renamed to ProductBuilder.tsx
- `src/hooks/api/useCatalog.ts` - Renamed to useProducts.ts

## Testing

After the migration, verify:
1. Products list shows all products (simple + dynamic)
2. Type filter works correctly
3. Dynamic product price calculation works
4. Quote creation with products works
5. Old `/catalog` URLs redirect properly
