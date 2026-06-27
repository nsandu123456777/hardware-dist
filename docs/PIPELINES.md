# Pipeline Management Documentation

## Overview

The Pipeline Management feature allows users to create, edit, and manage sales pipelines with customizable stages. Pipelines organize deals through a sales process, from initial lead to closed (won/lost).

## Feature Scope

### Capabilities
- Create new pipelines with custom stages
- Edit existing pipeline names, descriptions, and default status
- Duplicate pipelines (copy with all stages)
- Delete pipelines
- **User-level default pipeline** - Each user has their own default pipeline preference
- Per-stage customization:
  - Stage name
  - Stage color (9 preset colors)
  - Win probability percentage (0-100%)
  - Mark as "Won" stage (auto-sets probability to 100%)
  - Mark as "Lost" stage (auto-sets probability to 0%)

### User Flow

1. **From Deals Page**: Click "Manage Pipelines" button in header
2. **Pipelines Page**: View all pipelines as cards with stats
3. **Create Pipeline**: Click "New Pipeline" → Opens builder dialog
4. **Edit Pipeline**: Click "..." menu → "Edit" → Opens builder dialog
5. **Navigate Back**: Click "Deals" button to return to deals view

---

## Database Schema

### Pipeline Model

```prisma
model Pipeline {
  id          String          @id @default(uuid())
  tenantId    String          @map("tenant_id")
  name        String
  description String?
  isDefault   Boolean         @default(false) @map("is_default")
  isActive    Boolean         @default(true) @map("is_active")
  createdAt   DateTime        @default(now()) @map("created_at")
  updatedAt   DateTime        @updatedAt @map("updated_at")

  tenant      Tenant          @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  stages      PipelineStage[]
  deals       Deal[]

  @@unique([tenantId, name])
  @@index([tenantId])
  @@map("pipelines")
}
```

### PipelineStage Model

```prisma
model PipelineStage {
  id          String   @id @default(uuid())
  pipelineId  String   @map("pipeline_id")
  name        String
  order       Int
  probability Int      @default(0)   // 0-100 percentage
  color       String   @default("#6b7280")
  isWon       Boolean  @default(false) @map("is_won")
  isLost      Boolean  @default(false) @map("is_lost")
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")

  pipeline    Pipeline @relation(fields: [pipelineId], references: [id], onDelete: Cascade)
  deals       Deal[]
  stageHistory DealStageHistory[]

  @@index([pipelineId])
  @@map("pipeline_stages")
}
```

---

## Backend API

### Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/pipelines` | List all pipelines for tenant |
| `POST` | `/pipelines` | Create new pipeline with stages |
| `GET` | `/pipelines/:id` | Get pipeline with stages and stats |
| `PATCH` | `/pipelines/:id` | Update pipeline metadata |
| `DELETE` | `/pipelines/:id` | Delete pipeline |
| `POST` | `/pipelines/:id/stages` | Add stage to pipeline |
| `PATCH` | `/pipelines/:id/stages/:stageId` | Update stage |
| `DELETE` | `/pipelines/:id/stages/:stageId` | Delete stage |
| `PUT` | `/pipelines/:id/stages/reorder` | Reorder stages |

### Create Pipeline Request

```typescript
POST /pipelines
{
  "name": "Enterprise Sales",
  "description": "For large enterprise deals",
  "isDefault": false,
  "stages": [
    { "name": "Lead", "probability": 10, "color": "#6b7280" },
    { "name": "Qualified", "probability": 25, "color": "#3b82f6" },
    { "name": "Proposal", "probability": 50, "color": "#06b6d4" },
    { "name": "Negotiation", "probability": 75, "color": "#eab308" },
    { "name": "Won", "probability": 100, "color": "#22c55e", "isWon": true },
    { "name": "Lost", "probability": 0, "color": "#ef4444", "isLost": true }
  ]
}
```

### Response Shape

```typescript
{
  "success": true,
  "data": {
    "id": "uuid",
    "name": "Enterprise Sales",
    "description": "For large enterprise deals",
    "isDefault": false,
    "isActive": true,
    "stages": [...],
    "dealsCount": 0,
    "totalValue": 0,
    "createdAt": "2026-01-04T...",
    "updatedAt": "2026-01-04T..."
  }
}
```

---

## Frontend Implementation

### Files Structure

```
frontend/src/
├── components/
│   └── pipelines/
│       ├── PipelineBuilderDialog.tsx   # Create/Edit dialog
│       └── index.ts                     # Barrel exports
├── pages/
│   ├── Pipelines.tsx                   # Pipeline management page
│   └── Deals.tsx                       # Updated with "Manage Pipelines" button
└── hooks/api/
    └── usePipelines.ts                 # React Query hooks (pre-existing)
```

### PipelineBuilderDialog Component

Full-featured dialog for creating and editing pipelines.

**Props:**
```typescript
interface PipelineBuilderDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (data: PipelineFormData) => Promise<void>
  isSubmitting: boolean
  pipeline?: Pipeline | null  // For edit mode
  mode?: 'create' | 'edit'
}
```

**Features:**
- Pipeline name and description fields
- "Set as default" checkbox
- Dynamic stage list with add/remove
- Per-stage color picker (9 preset colors)
- Per-stage probability input
- Won/Lost toggle buttons per stage
- Form validation with Zod
- Accessible (ARIA labels on all interactive elements)

### Pipelines Page

Grid-based management interface at `/pipelines`.

**Features:**
- Card layout showing all pipelines
- Each card displays:
  - Pipeline name and description
  - Default badge (if applicable)
  - Deal count and total value
  - Stage preview with colors (up to 6 shown)
- Actions menu per card:
  - Edit
  - Duplicate
  - Set as Default
  - Delete
- Navigation to/from Deals page

### React Query Hooks

All hooks are in `frontend/src/hooks/api/usePipelines.ts`:

| Hook | Purpose |
|------|---------|
| `usePipelines()` | Fetch all pipelines |
| `usePipeline(id)` | Fetch single pipeline with stats |
| `useCreatePipeline()` | Create pipeline mutation |
| `useUpdatePipeline()` | Update pipeline mutation |
| `useDeletePipeline()` | Delete pipeline mutation |
| `useAddStage()` | Add stage to pipeline |
| `useUpdateStage()` | Update stage |
| `useDeleteStage()` | Delete stage |
| `useReorderStages()` | Reorder stages |

---

## Stage Colors

Available preset colors for stages:

| Color | Hex | Suggested Use |
|-------|-----|---------------|
| Gray | `#6b7280` | New/Unqualified leads |
| Blue | `#3b82f6` | Qualified prospects |
| Cyan | `#06b6d4` | In discussion |
| Green | `#22c55e` | Won deals |
| Yellow | `#eab308` | Negotiation |
| Orange | `#f97316` | Pending action |
| Red | `#ef4444` | Lost deals |
| Purple | `#a855f7` | Special handling |
| Pink | `#ec4899` | VIP/Priority |

---

## Default Stages

When creating a new pipeline, these default stages are pre-populated:

1. **Lead** (10% probability, Gray)
2. **Qualified** (25% probability, Blue)
3. **Proposal** (50% probability, Cyan)
4. **Negotiation** (75% probability, Yellow)
5. **Won** (100% probability, Green, isWon: true)
6. **Lost** (0% probability, Red, isLost: true)

Users can modify, add, or remove stages as needed.

---

## User Default Pipeline

Each user has their own default pipeline preference, stored per-tenant in `TenantUser.settings.defaultPipelineId`.

### Behavior

1. **Pipelines are workspace-level**: All users in a workspace see the same pipelines
2. **Default preference is user-level**: Each user can set their own default pipeline
3. **Automatic saving**: When a user switches pipelines on the Deals page, their preference is saved
4. **Fallback**: If the user's default pipeline is deleted, the first available pipeline is used

### API Endpoint

```
PATCH /auth/me/tenant-settings
```

**Request Body:**
```json
{
  "defaultPipelineId": "uuid-of-pipeline"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "settings": {
      "defaultPipelineId": "uuid-of-pipeline"
    }
  }
}
```

### Frontend Integration

The `Deals.tsx` page:
1. Reads user's default from `useAuthStore().getCurrentTenantSettings()`
2. Falls back to first pipeline if user's default is invalid
3. Saves preference via `useAuthStore().updateTenantSettings()` when user changes pipeline

The `Dashboard.tsx` page:
1. Pipeline Overview section displays the user's preferred pipeline
2. If no preference set, falls back to tenant's default pipeline
3. Pipeline selection on Deals page automatically updates Dashboard display

### TenantMembership Settings Structure

```typescript
interface TenantUserSettings {
  defaultPipelineId?: string | null
}

interface TenantMembership {
  tenant: Tenant
  role: { id: string; name: string }
  isOwner: boolean
  settings: TenantUserSettings  // Per-user, per-tenant settings
}
```

---

## Won/Lost Stage Behavior

- **Won Toggle**: When enabled, probability auto-sets to 100%
- **Lost Toggle**: When enabled, probability auto-sets to 0%
- Toggles are mutually exclusive (enabling one disables the other)
- Probability input is disabled when Won or Lost is enabled

---

## Navigation

### From Deals Page
```
/deals → Click "Manage Pipelines" → /pipelines
```

### From Pipelines Page
```
/pipelines → Click "Deals" → /deals
/pipelines → Click "New Pipeline" → Opens dialog
```

---

## Accessibility

The Pipeline Builder Dialog includes:

- `aria-label` on color picker buttons: "Select {color} color"
- `aria-pressed` state on color picker and Won/Lost toggles
- Proper `htmlFor` labels on form inputs
- Keyboard navigation support
- Focus management in dialog

---

## Testing Checklist

### Pipeline CRUD
- [ ] Create pipeline with custom stages
- [ ] Edit pipeline name and description
- [ ] Set pipeline as default (unsets previous default)
- [ ] Duplicate pipeline
- [ ] Delete pipeline

### Stage Management
- [ ] Add new stage
- [ ] Remove stage (minimum 1 required)
- [ ] Change stage color
- [ ] Set probability
- [ ] Toggle Won stage (probability → 100%)
- [ ] Toggle Lost stage (probability → 0%)

### Navigation
- [ ] "Manage Pipelines" from Deals page works
- [ ] "Deals" button from Pipelines page works
- [ ] Back arrow navigation works

### Display
- [ ] Pipeline cards show correct stats
- [ ] Default badge appears on default pipeline
- [ ] Stage colors display correctly in preview
- [ ] "+N more" shows when more than 6 stages

---

## Related Documentation

- [API Documentation](./API.md) - Full API reference
- [Architecture](./ARCHITECTURE.md) - System architecture overview
- [Deals Module](./deals/) - Deal management within pipelines
