# Frontend Architecture Patterns

## Overview

This document describes the key architectural patterns used in the Zorah CRM frontend. Following these patterns ensures consistency, maintainability, and optimal performance.

## React Query Patterns

The frontend uses TanStack Query (React Query) for server state management. All API hooks are located in `src/hooks/api/`.

### Query Key Structure

Each module uses a consistent query key factory pattern:

```typescript
export const dealKeys = {
  all: ['deals'] as const,
  lists: () => [...dealKeys.all, 'list'] as const,
  list: (params: DealListParams) => [...dealKeys.lists(), params] as const,
  details: () => [...dealKeys.all, 'detail'] as const,
  detail: (id: string) => [...dealKeys.details(), id] as const,
  kanban: (pipelineId: string) => [...dealKeys.all, 'kanban', pipelineId] as const,
}
```

This pattern enables:
- Precise cache invalidation
- Efficient cache lookups
- Hierarchical invalidation (e.g., invalidate all lists)

### Basic Mutation Pattern

For simple mutations where instant feedback isn't critical:

```typescript
export function useCreateDeal() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateDealData) => {
      const response = await api.post<ApiResponse<Deal>>('/deals', data)
      return response.data.data
    },
    onSuccess: (deal) => {
      queryClient.invalidateQueries({ queryKey: dealKeys.lists() })
      queryClient.invalidateQueries({ queryKey: dealKeys.kanban(deal.pipelineId) })
    },
  })
}
```

### Optimistic Update Pattern

For operations where instant UI feedback is essential (e.g., drag-and-drop, toggling):

```typescript
export function useMoveDealStage() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, stageId, pipelineId }) => {
      const response = await api.patch(`/deals/${id}/stage`, { stageId })
      return response.data.data
    },

    // 1. Optimistic update - runs BEFORE API call
    onMutate: async ({ id, stageId, pipelineId }) => {
      // Cancel outgoing refetches to prevent overwriting
      await queryClient.cancelQueries({ queryKey: dealKeys.kanban(pipelineId) })

      // Snapshot previous state for rollback
      const previousData = queryClient.getQueryData(dealKeys.kanban(pipelineId))

      // Optimistically update the cache
      queryClient.setQueryData(dealKeys.kanban(pipelineId), (old) => {
        // Transform the data optimistically
        return transformedData
      })

      // Return context for rollback
      return { previousData, pipelineId }
    },

    // 2. Rollback on error
    onError: (_err, _variables, context) => {
      if (context?.previousData) {
        queryClient.setQueryData(
          dealKeys.kanban(context.pipelineId),
          context.previousData
        )
      }
    },

    // 3. Background refetch for consistency
    onSettled: (_data, _error, { pipelineId }) => {
      queryClient.invalidateQueries({ queryKey: dealKeys.kanban(pipelineId) })
    },
  })
}
```

**Key principles:**
1. **Cancel outgoing queries** - Prevents race conditions
2. **Snapshot for rollback** - Always save previous state
3. **Update cache immediately** - User sees instant feedback
4. **Rollback on error** - Restore previous state if API fails
5. **Refetch on settle** - Ensure consistency with server

### When to Use Optimistic Updates

| Use Case | Pattern |
|----------|---------|
| Drag-and-drop operations | Optimistic |
| Toggle switches (complete/uncomplete) | Optimistic |
| Delete operations | Optimistic |
| Create operations | Standard (or optimistic with placeholder) |
| Form submissions | Standard |
| Complex updates with validation | Standard |

### Examples in Codebase

| Hook | Pattern | File |
|------|---------|------|
| `useMoveDealStage` | Optimistic | `src/hooks/api/useDeals.ts` |
| `useCompleteTask` | Optimistic | `src/hooks/api/useActivities.ts` |
| `useDeleteActivity` | Optimistic | `src/hooks/api/useActivities.ts` |
| `useCreateDeal` | Standard | `src/hooks/api/useDeals.ts` |
| `useUpdateContact` | Standard | `src/hooks/api/useContacts.ts` |
| `useCreateQuote` | Standard + Relationship | `src/hooks/api/useQuotes.ts` |
| `useUpdateQuote` | Standard + Relationship | `src/hooks/api/useQuotes.ts` |

## Type Safety

### API Response Types

All API responses use consistent types from `src/types/api.ts`:

```typescript
// Standard response wrapper
interface ApiResponse<T> {
  success: boolean
  data: T
}

// Paginated response
interface PaginatedResponse<T> {
  success: boolean
  data: T[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}
```

### Avoid `any` Types

Never use `any` in production code. Use proper types:

```typescript
// Bad
queryClient.setQueryData(key, (old: any) => { ... })

// Good
queryClient.setQueryData<KanbanResponse>(key, (old) => { ... })
```

## Component Patterns

### Radix UI Select - Empty String Values

**Important:** Radix UI Select v2.x reserves empty string (`""`) for clearing the selection and showing the placeholder. **Never use `<SelectItem value="">` as it will crash the application.**

```tsx
// BAD - Will crash!
<SelectContent>
  <SelectItem value="">None</SelectItem>  // CRASHES
  {items.map(...)}
</SelectContent>

// GOOD - Use undefined for no selection
<Select value={selectedValue || undefined} onValueChange={setSelectedValue}>
  <SelectTrigger>
    <SelectValue placeholder="Select option (optional)" />
  </SelectTrigger>
  <SelectContent>
    {items.map((item) => (
      <SelectItem key={item.id} value={item.id}>
        {item.name}
      </SelectItem>
    ))}
  </SelectContent>
</Select>
```

For optional selects, use the placeholder to indicate the field is optional. Users can leave the select unselected.

### Loading States

Always handle loading states with skeletons or spinners:

```tsx
if (isLoading) {
  return <Loader2 className="h-8 w-8 animate-spin" />
}
```

### Error States

Handle errors gracefully with user-friendly messages:

```tsx
if (error) {
  return (
    <div className="text-center">
      <h3>Error loading data</h3>
      <p>{(error as Error)?.message || 'Please try again'}</p>
    </div>
  )
}
```

### Toast Notifications

Use Sonner for toast notifications:

```typescript
import { toast } from 'sonner'

// Success
toast.success('Deal moved to new stage')

// Error
toast.error('Failed to move deal')
```

## Performance Considerations

### Minimize Invalidations

Only invalidate what's necessary:

```typescript
// Bad - invalidates too much
onSuccess: () => {
  queryClient.invalidateQueries({ queryKey: dealKeys.all })
  queryClient.invalidateQueries({ queryKey: pipelineKeys.all })
}

// Good - targeted invalidation
onSuccess: (deal, { id }) => {
  queryClient.invalidateQueries({ queryKey: dealKeys.kanban(deal.pipelineId) })
  queryClient.invalidateQueries({ queryKey: dealKeys.detail(id) })
}
```

### Query Configuration

Default query configuration in `src/main.tsx`:

```typescript
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30, // 30 seconds
      retry: 1,
      refetchOnWindowFocus: true,
    },
  },
})
```

## Relationship Invalidation Pattern

When creating or updating entities that have relationships (e.g., Deal → Company, Contact → Company), the mutation hook should invalidate both:
1. The entity's own queries
2. Related parent entity queries

### Pattern

```typescript
export function useCreateDeal() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateDealData) => {
      const response = await api.post<ApiResponse<Deal>>('/deals', data)
      return response.data.data
    },
    onSuccess: (deal) => {
      // 1. Invalidate own queries
      queryClient.invalidateQueries({ queryKey: dealKeys.lists() })
      queryClient.invalidateQueries({ queryKey: dealKeys.kanban(deal.pipelineId) })

      // 2. Invalidate related company (updates dealsSummary, deals list)
      if (deal.companyId) {
        queryClient.invalidateQueries({ queryKey: companyKeys.detail(deal.companyId) })
      }

      // 3. Invalidate related contact
      if (deal.contactId) {
        queryClient.invalidateQueries({ queryKey: contactKeys.detail(deal.contactId) })
      }
    },
  })
}
```

### Cross-Module Query Key Imports

Hooks can import query keys from other modules for invalidation:

```typescript
// In useDeals.ts
import { companyKeys } from './useCompanies'
import { contactKeys } from './useContacts'

// In useContacts.ts
import { companyKeys } from './useCompanies'
```

**Note:** Avoid circular dependencies. The import direction should be:
- `useQuotes` → `useDeals`
- `useDeals` → `useCompanies`, `useContacts`
- `useContacts` → `useCompanies`
- `useCompanies` → (no hook imports)

### Relationship Summary

| Entity Created/Updated | Also Invalidate |
|------------------------|-----------------|
| Quote with dealId | `dealKeys.detail(dealId)` |
| Deal with companyId | `companyKeys.detail(companyId)` |
| Deal with contactId | `contactKeys.detail(contactId)` |
| Contact with company | `companyKeys.contacts(company.id)`, `companyKeys.detail(company.id)` |

## Centralized Components

### PageTitle Component

The `PageTitle` component (`src/components/ui/page-title.tsx`) provides consistent page header styling across the application.

```tsx
import { PageTitle } from '@/components/ui/page-title'

// Basic usage
<PageTitle
  title="Contacts"
  description="Manage your contacts and their information"
/>

// With actions
<PageTitle
  title="Contacts"
  description="Manage your contacts and their information"
  actions={
    <Button onClick={() => setIsCreateDialogOpen(true)}>
      <Plus className="h-4 w-4 mr-2" />
      Add Contact
    </Button>
  }
/>

// Multiple action buttons
<PageTitle
  title="Deals"
  description="Manage your sales pipeline"
  actions={
    <>
      <Button variant="outline" asChild>
        <Link to="/pipelines">Manage Pipelines</Link>
      </Button>
      <Button onClick={() => setIsCreateOpen(true)}>Add Deal</Button>
    </>
  }
/>
```

**Props:**

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `title` | `string` | Yes | Page title (rendered as h1) |
| `description` | `string` | No | Subtitle text below title |
| `actions` | `ReactNode` | No | Action buttons/controls on the right |
| `className` | `string` | No | Additional classes for the container |

**Styling:** Uses `text-2xl font-bold` for consistent typography across all pages.

**Special Cases:**
- **Inbox**: Has unique split-panel layout, uses `text-2xl` directly in its constrained header area
- **Pages with back buttons**: Use `className="flex-1"` and wrap with the back button

---

## Shared Constants

Shared configuration is centralized in `src/lib/constants.ts` to maintain a single source of truth.

### Navigation Configuration

Navigation items are defined once and used by both the sidebar and header:

```typescript
// src/lib/constants.ts
export const NAVIGATION_ITEMS = [
  { name: 'Dashboard', href: '/' },
  { name: 'Inbox', href: '/inbox' },
  { name: 'Contacts', href: '/contacts' },
  // ... all navigation items
] as const

export const BOTTOM_NAVIGATION_ITEMS = [
  { name: 'Settings', href: '/settings' },
] as const

// Helper function for header page titles
export function getPageTitle(pathname: string): string {
  // Returns matching navigation item name or derives from pathname
}
```

**Usage:**

- **Header:** Uses `getPageTitle(pathname)` to display current page title
- **Sidebar:** Maps navigation items with icons from `navigationIcons` record

**Adding new pages:**

1. Add entry to `NAVIGATION_ITEMS` in `src/lib/constants.ts`
2. Add icon mapping in `src/components/layout/Sidebar.tsx` `navigationIcons` record
3. Create the page component and route

This pattern ensures the header automatically displays the correct title for any navigation item.

### Other Shared Constants

| Constant | Purpose |
|----------|---------|
| `LIFECYCLE_STAGES` | Contact lifecycle stage configuration |
| `LEAD_SCORE_THRESHOLDS` | Lead scoring display thresholds |
| `CUSTOM_FIELD_TYPES` | Available custom field types |
| `CUSTOM_FIELD_ENTITY_TYPES` | Entities supporting custom fields |

## Shared Form Fields Pattern

When multiple dialogs (e.g., Create and Edit) share the same form fields, extract the common fields into a reusable component to avoid duplication.

### Example: DealFormFields

The `DealFormFields` component (`src/components/deals/DealFormFields.tsx`) is shared between `CreateDealDialog` and `EditDealDialog`:

```tsx
// DealFormFields.tsx - Shared form fields
interface DealFormFieldsProps {
  form: UseFormReturn<any>
  stages: Stage[]
  contacts: Contact[]
  teamMembers: TeamMember[]
  pipelines?: Pipeline[]
  showPipelineSelector?: boolean
}

export function DealFormFields({
  form,
  stages,
  contacts,
  teamMembers,
  pipelines,
  showPipelineSelector = false,
}: DealFormFieldsProps) {
  // All shared form field logic:
  // - Product selection with auto-fill value
  // - Company/Contact filtering
  // - Pipeline/Stage selection
  // - Owner assignment
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {/* All form fields */}
    </div>
  )
}
```

**Usage in dialogs:**

```tsx
// CreateDealDialog - with pipeline selector
<DealFormFields
  form={form}
  stages={[]}  // Stages come from selected pipeline
  contacts={contacts}
  teamMembers={teamMembers}
  pipelines={pipelines}
  showPipelineSelector
/>

// EditDealDialog - without pipeline selector (can't change pipeline)
<DealFormFields
  form={form}
  stages={stages}  // Stages from existing deal's pipeline
  contacts={contacts}
  teamMembers={teamMembers}
/>
```

**Benefits:**
- **DRY**: Field logic defined once
- **Consistency**: Create and Edit always have matching fields
- **Maintainability**: Adding a field updates both dialogs automatically
- **Type Safety**: Shared interfaces ensure props alignment

**When to use:**
- Multiple dialogs with >3 shared fields
- Complex field interactions (auto-fill, filtering)
- Fields that must stay in sync between create/edit

---

## Related Documentation

- [EMAIL_INTEGRATIONS_UI.md](./EMAIL_INTEGRATIONS_UI.md) - Email integration patterns
- [Backend README](../../backend/docs/README.md) - API documentation
