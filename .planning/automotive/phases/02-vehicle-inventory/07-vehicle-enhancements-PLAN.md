# Vehicle Enhancements Implementation Plan

## Overview

Enhance the Vehicle module with additional fields based on Group1 Auto research to support:
1. Website publishing controls
2. Vehicle accessories
3. Registration/compliance fields
4. Service history tracking

## Current State Analysis

### Existing Schema (40+ fields)
- **Identification**: id, tenantId, branchId, vin, stockNumber, registrationNo
- **Details**: make, model, variant, year, bodyType
- **Specs**: engineSize, engineCode, fuelType, transmission, drivetrain, seats, doors, mileage
- **Colors**: exteriorColor, interiorColor
- **Pricing**: costPrice, listPrice, salePrice, currency
- **Status**: status (enum), condition (string)
- **Content**: features[], description, notes
- **Dates**: purchaseDate, soldDate, arrivalDate
- **Source**: source, sourceId
- **Relations**: branch, mediaItems, deals, sourceTradeIn

### Gaps Identified (from Research)

| Gap | Field | Priority | Rationale |
|-----|-------|----------|-----------|
| Website visibility | `isPublished` | High | Control which vehicles appear on website |
| Featured vehicles | `isFeatured` | Medium | Highlight specific vehicles |
| Accessories | `accessories` | Medium | Store exterior/interior accessories |
| Service history | `hasServiceHistory` | Medium | Important for used vehicles |
| Finance eligibility | `isFinanceAvailable` | Low | Quick filter for financeable vehicles |
| Warranty info | `warrantyExpiry` | Low | Track remaining warranty |
| Last service | `lastServiceDate`, `lastServiceMileage` | Low | Service records |

---

## Implementation Plan

### Phase 1: Schema Migration

**File**: `backend/prisma/schema.prisma`

Add to Vehicle model:

```prisma
model Vehicle {
  // ... existing fields ...

  // Website & Marketing
  isPublished       Boolean   @default(false) @map("is_published")
  isFeatured        Boolean   @default(false) @map("is_featured")
  publishedAt       DateTime? @map("published_at")

  // Accessories (JSON for flexibility)
  // Structure: { exterior: string[], interior: string[], packages: string[] }
  accessories       Json      @default("{}") @map("accessories")

  // Service & Warranty
  hasServiceHistory Boolean   @default(false) @map("has_service_history")
  lastServiceDate   DateTime? @map("last_service_date")
  lastServiceMileage Int?     @map("last_service_mileage")
  warrantyExpiry    DateTime? @map("warranty_expiry")

  // Finance
  isFinanceAvailable Boolean  @default(true) @map("is_finance_available")

  // ... existing relations ...
}
```

**Migration SQL**:
```sql
ALTER TABLE vehicles
  ADD COLUMN is_published BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN is_featured BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN published_at TIMESTAMP,
  ADD COLUMN accessories JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN has_service_history BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN last_service_date TIMESTAMP,
  ADD COLUMN last_service_mileage INTEGER,
  ADD COLUMN warranty_expiry TIMESTAMP,
  ADD COLUMN is_finance_available BOOLEAN NOT NULL DEFAULT true;

-- Add index for published vehicles (for website queries)
CREATE INDEX idx_vehicles_published ON vehicles(tenant_id, is_published) WHERE deleted_at IS NULL;
CREATE INDEX idx_vehicles_featured ON vehicles(tenant_id, is_featured) WHERE deleted_at IS NULL AND is_published = true;
```

---

### Phase 2: Backend Updates

#### 2.1 Update Types

**File**: `backend/src/modules/automotive/vehicle/vehicle.types.ts`

```typescript
// Add accessories type
export interface VehicleAccessories {
  exterior?: string[];
  interior?: string[];
  packages?: string[];
}

// Add to VehicleResponse interface
export interface VehicleResponse {
  // ... existing fields ...

  // Website & Marketing
  isPublished: boolean;
  isFeatured: boolean;
  publishedAt: string | null;

  // Accessories
  accessories: VehicleAccessories;

  // Service & Warranty
  hasServiceHistory: boolean;
  lastServiceDate: string | null;
  lastServiceMileage: number | null;
  warrantyExpiry: string | null;

  // Finance
  isFinanceAvailable: boolean;
}
```

#### 2.2 Update Validation Schema

**File**: `backend/src/modules/automotive/vehicle/vehicle.schema.ts`

```typescript
// Add to createVehicleSchema
const accessoriesSchema = z.object({
  exterior: z.array(z.string()).optional().default([]),
  interior: z.array(z.string()).optional().default([]),
  packages: z.array(z.string()).optional().default([]),
}).optional().default({});

// In createVehicleSchema body:
isPublished: z.boolean().optional().default(false),
isFeatured: z.boolean().optional().default(false),
accessories: accessoriesSchema,
hasServiceHistory: z.boolean().optional().default(false),
lastServiceDate: z.string().optional().nullable(),
lastServiceMileage: z.number().int().min(0).optional().nullable(),
warrantyExpiry: z.string().optional().nullable(),
isFinanceAvailable: z.boolean().optional().default(true),

// Add to listVehicleQuerySchema
isPublished: z.enum(['true', 'false']).optional(),
isFeatured: z.enum(['true', 'false']).optional(),
hasServiceHistory: z.enum(['true', 'false']).optional(),
isFinanceAvailable: z.enum(['true', 'false']).optional(),
```

#### 2.3 Update Service

**File**: `backend/src/modules/automotive/vehicle/vehicle.service.ts`

1. Add new fields to `toVehicleResponse()` mapping
2. Add new filters in `list()` method
3. Handle `publishedAt` auto-set when `isPublished` changes to true
4. Add `publish()` and `unpublish()` methods for batch operations

```typescript
// In list() add filters:
if (query.isPublished !== undefined) {
  where.isPublished = query.isPublished === 'true';
}
if (query.isFeatured !== undefined) {
  where.isFeatured = query.isFeatured === 'true';
}
// ... etc

// In update() handle publishedAt:
if (data.isPublished === true && !existing.isPublished) {
  updateData.publishedAt = new Date();
} else if (data.isPublished === false) {
  updateData.publishedAt = null;
}
```

#### 2.4 Add Bulk Publish Endpoint

**File**: `backend/src/modules/automotive/vehicle/vehicle.routes.ts`

```typescript
// POST /vehicles/bulk-publish
fastify.post('/bulk-publish', {
  preHandler: [authenticate, requireTenant, requireAutomotiveFeature, requirePermission('vehicles', 'update')],
  schema: {
    body: z.object({
      vehicleIds: z.array(z.string().uuid()),
      isPublished: z.boolean(),
    }),
  },
  handler: vehicleController.bulkPublish,
});

// POST /vehicles/bulk-feature
fastify.post('/bulk-feature', {
  preHandler: [authenticate, requireTenant, requireAutomotiveFeature, requirePermission('vehicles', 'update')],
  schema: {
    body: z.object({
      vehicleIds: z.array(z.string().uuid()),
      isFeatured: z.boolean(),
    }),
  },
  handler: vehicleController.bulkFeature,
});
```

---

### Phase 3: Frontend Updates

#### 3.1 Update Types

**File**: `frontend/src/types/vehicle.ts`

```typescript
export interface VehicleAccessories {
  exterior?: string[];
  interior?: string[];
  packages?: string[];
}

export interface Vehicle {
  // ... existing fields ...

  // Website & Marketing
  isPublished: boolean;
  isFeatured: boolean;
  publishedAt: string | null;

  // Accessories
  accessories: VehicleAccessories;

  // Service & Warranty
  hasServiceHistory: boolean;
  lastServiceDate: string | null;
  lastServiceMileage: number | null;
  warrantyExpiry: string | null;

  // Finance
  isFinanceAvailable: boolean;
}
```

#### 3.2 Update Form Schema

**File**: `frontend/src/components/vehicles/vehicle-form-schema.ts`

Add new fields with validation.

#### 3.3 Update VehicleForm

**File**: `frontend/src/components/vehicles/VehicleForm.tsx`

Add new tab "Website & Service" with:

```tsx
// Tab 5: Website & Service
<TabsContent value="website">
  <div className="grid grid-cols-2 gap-6">
    {/* Publishing Controls */}
    <div className="space-y-4">
      <h3 className="font-medium">Website Publishing</h3>
      <FormField name="isPublished" render={...}>
        <Switch /> Publish to Website
      </FormField>
      <FormField name="isFeatured" render={...}>
        <Switch /> Feature on Homepage
      </FormField>
      <FormField name="isFinanceAvailable" render={...}>
        <Switch /> Finance Available
      </FormField>
    </div>

    {/* Service History */}
    <div className="space-y-4">
      <h3 className="font-medium">Service & Warranty</h3>
      <FormField name="hasServiceHistory" render={...}>
        <Switch /> Has Service History
      </FormField>
      <FormField name="lastServiceDate" render={...}>
        <DatePicker />
      </FormField>
      <FormField name="lastServiceMileage" render={...}>
        <Input type="number" />
      </FormField>
      <FormField name="warrantyExpiry" render={...}>
        <DatePicker />
      </FormField>
    </div>
  </div>

  {/* Accessories */}
  <div className="mt-6">
    <h3 className="font-medium mb-4">Accessories</h3>
    <div className="grid grid-cols-3 gap-4">
      <FormField name="accessories.exterior">
        <Label>Exterior Accessories</Label>
        <TagInput placeholder="Add exterior accessory..." />
      </FormField>
      <FormField name="accessories.interior">
        <Label>Interior Accessories</Label>
        <TagInput placeholder="Add interior accessory..." />
      </FormField>
      <FormField name="accessories.packages">
        <Label>Packages</Label>
        <TagInput placeholder="Add package..." />
      </FormField>
    </div>
  </div>
</TabsContent>
```

#### 3.4 Update Vehicle List Page

**File**: `frontend/src/pages/Vehicles.tsx`

1. Add publish/unpublish quick action in table row
2. Add "Published" filter
3. Show published/featured status indicators
4. Add bulk actions for publish/unpublish

```tsx
// Table column
<TableCell>
  <div className="flex items-center gap-2">
    {vehicle.isPublished && (
      <Badge variant="outline" className="text-green-600">
        <Globe className="h-3 w-3 mr-1" />
        Published
      </Badge>
    )}
    {vehicle.isFeatured && (
      <Badge variant="outline" className="text-yellow-600">
        <Star className="h-3 w-3 mr-1" />
        Featured
      </Badge>
    )}
  </div>
</TableCell>
```

#### 3.5 Update Vehicle Detail Page

**File**: `frontend/src/pages/VehicleDetail.tsx`

1. Add "Website" section showing published status with quick toggle
2. Add "Service & Warranty" card in sidebar
3. Add "Accessories" section (if any exist)

```tsx
// Service & Warranty Card
<Card>
  <CardHeader>
    <CardTitle className="text-sm">Service & Warranty</CardTitle>
  </CardHeader>
  <CardContent className="space-y-2">
    <div className="flex justify-between">
      <span className="text-muted-foreground">Service History</span>
      <Badge variant={vehicle.hasServiceHistory ? "default" : "secondary"}>
        {vehicle.hasServiceHistory ? "Available" : "None"}
      </Badge>
    </div>
    {vehicle.lastServiceDate && (
      <div className="flex justify-between">
        <span className="text-muted-foreground">Last Service</span>
        <span>{formatDate(vehicle.lastServiceDate)}</span>
      </div>
    )}
    {vehicle.warrantyExpiry && (
      <div className="flex justify-between">
        <span className="text-muted-foreground">Warranty Until</span>
        <span>{formatDate(vehicle.warrantyExpiry)}</span>
      </div>
    )}
  </CardContent>
</Card>

// Accessories Section
{(vehicle.accessories?.exterior?.length > 0 ||
  vehicle.accessories?.interior?.length > 0 ||
  vehicle.accessories?.packages?.length > 0) && (
  <Card>
    <CardHeader>
      <CardTitle>Accessories</CardTitle>
    </CardHeader>
    <CardContent>
      {vehicle.accessories.exterior?.length > 0 && (
        <div className="mb-4">
          <h4 className="text-sm font-medium mb-2">Exterior</h4>
          <div className="flex flex-wrap gap-2">
            {vehicle.accessories.exterior.map(acc => (
              <Badge key={acc} variant="secondary">{acc}</Badge>
            ))}
          </div>
        </div>
      )}
      {/* Similar for interior and packages */}
    </CardContent>
  </Card>
)}
```

#### 3.6 Update Vehicle Card

**File**: `frontend/src/components/vehicles/VehicleCard.tsx`

Add published/featured indicators:

```tsx
// In card header/image area
{vehicle.isFeatured && (
  <div className="absolute top-2 right-2">
    <Badge className="bg-yellow-500">
      <Star className="h-3 w-3" />
    </Badge>
  </div>
)}
{!vehicle.isPublished && (
  <div className="absolute top-2 left-2">
    <Badge variant="secondary">Draft</Badge>
  </div>
)}
```

#### 3.7 Update Vehicle Filters

**File**: `frontend/src/components/vehicles/VehicleFilters.tsx`

Add new filters:

```tsx
// Published filter
<Select value={filters.isPublished} onValueChange={...}>
  <SelectItem value="all">All</SelectItem>
  <SelectItem value="true">Published</SelectItem>
  <SelectItem value="false">Unpublished</SelectItem>
</Select>

// Service history filter
<div className="flex items-center space-x-2">
  <Checkbox checked={filters.hasServiceHistory === 'true'} onCheckedChange={...} />
  <Label>Has Service History</Label>
</div>
```

---

## Task Breakdown

### Backend Tasks (8 tasks)

| # | Task | File | Estimate |
|---|------|------|----------|
| 1 | Create schema migration | prisma/schema.prisma | Small |
| 2 | Run migration | prisma CLI | Trivial |
| 3 | Update VehicleResponse type | vehicle.types.ts | Small |
| 4 | Update create/update schemas | vehicle.schema.ts | Small |
| 5 | Update list query schema | vehicle.schema.ts | Small |
| 6 | Update service methods | vehicle.service.ts | Medium |
| 7 | Add bulk publish endpoints | vehicle.routes.ts | Small |
| 8 | Add bulk publish service methods | vehicle.service.ts | Small |

### Frontend Tasks (9 tasks)

| # | Task | File | Estimate |
|---|------|------|----------|
| 9 | Update Vehicle type | types/vehicle.ts | Small |
| 10 | Update form schema | vehicle-form-schema.ts | Small |
| 11 | Add TagInput component | components/ui/tag-input.tsx | Medium |
| 12 | Update VehicleForm (new tab) | VehicleForm.tsx | Medium |
| 13 | Update Vehicles list page | Vehicles.tsx | Medium |
| 14 | Update VehicleDetail page | VehicleDetail.tsx | Medium |
| 15 | Update VehicleCard | VehicleCard.tsx | Small |
| 16 | Update VehicleFilters | VehicleFilters.tsx | Small |
| 17 | Add bulk publish hooks | useVehicles.ts | Small |

---

## Files to Change

### Backend (6 files)
1. `backend/prisma/schema.prisma` - Add new fields
2. `backend/src/modules/automotive/vehicle/vehicle.types.ts` - Update response type
3. `backend/src/modules/automotive/vehicle/vehicle.schema.ts` - Update validation
4. `backend/src/modules/automotive/vehicle/vehicle.service.ts` - Update logic
5. `backend/src/modules/automotive/vehicle/vehicle.controller.ts` - Add bulk methods
6. `backend/src/modules/automotive/vehicle/vehicle.routes.ts` - Add bulk routes

### Frontend (8 files)
1. `frontend/src/types/vehicle.ts` - Update type
2. `frontend/src/components/vehicles/vehicle-form-schema.ts` - Update schema
3. `frontend/src/components/vehicles/VehicleForm.tsx` - Add new tab
4. `frontend/src/components/ui/tag-input.tsx` - New component
5. `frontend/src/pages/Vehicles.tsx` - Add indicators & bulk actions
6. `frontend/src/pages/VehicleDetail.tsx` - Add new sections
7. `frontend/src/components/vehicles/VehicleCard.tsx` - Add indicators
8. `frontend/src/components/vehicles/VehicleFilters.tsx` - Add new filters
9. `frontend/src/hooks/api/useVehicles.ts` - Add bulk hooks

---

## Execution Order

1. **Backend Schema** → Migration → Generate client
2. **Backend Types** → Validation → Service → Routes
3. **Frontend Types** → Form Schema → Components → Pages → Hooks

---

## Verification Checklist

- [ ] Migration runs without errors
- [ ] Backend compiles (npx tsc)
- [ ] All existing vehicle CRUD still works
- [ ] New fields appear in create form
- [ ] New fields appear in edit form
- [ ] New fields appear in vehicle detail
- [ ] New filters work in list view
- [ ] Bulk publish/unpublish works
- [ ] Published indicator shows correctly
- [ ] Featured indicator shows correctly
- [ ] Accessories display correctly
- [ ] Service info displays correctly
- [ ] Frontend compiles without errors

---

*Plan Created: 2026-01-22*
*Estimated Tasks: 17*
*Dependencies: None*
