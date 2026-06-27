# Frontend Architecture Patterns - Zorah CRM

**Analysis Date:** 2026-01-25

This document outlines the architectural patterns used in the Zorah CRM frontend codebase, providing guidance for maintaining consistency when building new features.

---

## 1. Component Structure Patterns

### 1.1 Directory Organization

Components are organized by **feature domain** rather than technical role:

```
src/components/
├── deals/              # Deal management feature
├── contacts/           # Contact management feature
├── companies/          # Company management feature
├── vehicles/           # Automotive vehicle feature
├── invoices/           # Invoice feature
├── ui/                 # Shared UI primitives (shadcn/ui)
├── filters/            # Shared filter components
└── [feature]/          # Other feature domains
```

**Pattern:** Each feature directory contains all components related to that domain (cards, dialogs, tables, forms, etc.)

### 1.2 File Naming Conventions

- **Components:** PascalCase with descriptive names
  - `DealCard.tsx` - Single component
  - `CreateDealDialog.tsx` - Action-oriented name
  - `DealsTable.tsx` - Plural for list views
  - `MultiContactSelector.tsx` - Compound descriptive name

- **Types:** `types.ts` - Co-located with feature components
  - Example: `/Users/joecronje/zorah_crm/frontend/src/components/deals/types.ts`

- **Index files:** `index.ts` - Barrel exports for clean imports
  - Example: `/Users/joecronje/zorah_crm/frontend/src/components/deals/index.ts`

### 1.3 Compound Component Pattern

Components expose multiple related pieces via named exports:

```typescript
// From DealCard.tsx
export function DealCardContent({ ... }) { /* base component */ }
export function SortableDealCard({ ... }) { /* enhanced with dnd-kit */ }
export const DraggableDealCard = SortableDealCard // Alias for backwards compatibility
```

**Pattern:** Base component + enhanced variants exported from same file.

### 1.4 Barrel Export Pattern

Feature directories use `index.ts` to expose clean public API:

```typescript
// From /src/components/deals/index.ts
export { DealCardContent, SortableDealCard, DraggableDealCard } from './DealCard'
export { DealsTable } from './DealsTable'
export { CreateDealDialog, type CreateDealFormData } from './CreateDealDialog'
export { DealFormFields, type DealFormFieldsData, type HideableDealField } from './DealFormFields'
```

**Pattern:** Export both components AND types. Use explicit named exports (not `export *`).

**Usage:**
```typescript
import { CreateDealDialog, type CreateDealFormData } from '@/components/deals'
```

### 1.5 Component File Structure

Standard component file layout:

```typescript
// 1. Imports (external → internal → types)
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { useDeals } from '@/hooks/api'
import type { Deal } from '@/types/api'

// 2. Types/Interfaces
interface DealCardProps {
  deal: Deal
  onDelete: (id: string) => void
}

// 3. Helper functions (pure, outside component)
function getDaysInStage(stageEnteredAt: string): number {
  // ...
}

// 4. Main component
export function DealCard({ deal, onDelete }: DealCardProps) {
  // ...
}

// 5. Sub-components or variants (if any)
export function SortableDealCard(props: DealCardProps) {
  // ...
}
```

---

## 2. Styling Patterns

### 2.1 The `cn()` Utility

All styling uses the `cn()` utility for className merging:

**Location:** `/Users/joecronje/zorah_crm/frontend/src/utils/cn.ts`

```typescript
import { cn } from '@/utils/cn'

// Merges Tailwind classes with conflict resolution
<div className={cn(
  "base-classes always-applied",
  conditionalClasses && "conditional-class",
  className // Allow parent override
)} />
```

**Pattern:** Base classes first, conditionals second, props.className last for override support.

### 2.2 Tailwind Conventions

**Spacing:**
- Use design system scale: `gap-1.5`, `p-2.5`, `px-3`, `py-1`
- Compact UI: Defaults to small sizes (`h-7`, `text-xs`, `px-2.5`)

**Typography:**
- Headings: `text-lg font-semibold`
- Body: `text-sm`
- Muted text: `text-muted-foreground`
- Labels: `text-xs text-muted-foreground`

**Borders & Backgrounds:**
- Borders: `border`, `rounded-lg`, `rounded-xl` (larger containers)
- Backgrounds: `bg-muted/40`, `bg-background`, `bg-card`
- Hover states: `hover:bg-muted/60`

**Responsive:**
- Mobile-first: `flex flex-col sm:flex-row`
- Max widths: `max-w-lg`, `sm:max-w-lg`

### 2.3 Variant Patterns (shadcn/ui)

UI components use `class-variance-authority` (cva):

**Example from Button:**
```typescript
import { cva, type VariantProps } from "class-variance-authority"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 ...", // Base classes
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive: "bg-destructive text-destructive-foreground ...",
        outline: "border border-input bg-background ...",
        ghost: "hover:bg-accent hover:text-accent-foreground",
      },
      size: {
        default: "h-7 px-2.5 py-1",
        sm: "h-6 rounded-md px-2",
        lg: "h-8 rounded-lg px-4",
        icon: "h-7 w-7",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
```

**Pattern:** Use cva for variant-driven components. Expose `VariantProps` for prop typing.

### 2.4 Conditional Styling

```typescript
className={cn(
  'base-class',
  isDragging && 'opacity-0',
  pastDue && 'border-red-200 bg-red-50/50 dark:border-red-900/50 dark:bg-red-950/20',
  probability >= 75 && "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
)}
```

**Pattern:** Use `&&` for boolean conditionals, include dark mode variants inline.

---

## 3. Hook Patterns

### 3.1 React Query Hook Structure

All API hooks follow a consistent pattern using `@tanstack/react-query`:

**Location:** `/Users/joecronje/zorah_crm/frontend/src/hooks/api/`

**Query Keys Pattern:**
```typescript
// Hierarchical query keys for granular cache invalidation
export const dealKeys = {
  all: ['deals'] as const,
  lists: () => [...dealKeys.all, 'list'] as const,
  list: (params: DealListParams) => [...dealKeys.lists(), params] as const,
  details: () => [...dealKeys.all, 'detail'] as const,
  detail: (id: string) => [...dealKeys.details(), id] as const,
  history: (id: string) => [...dealKeys.detail(id), 'history'] as const,
  timeline: (id: string) => [...dealKeys.detail(id), 'timeline'] as const,
  kanban: (pipelineId: string) => [...dealKeys.all, 'kanban', pipelineId] as const,
}
```

**Pattern:** Nested keys allow invalidation at any level (all deals, all lists, specific list with params, etc.)

### 3.2 Query Hooks

```typescript
// Fetch list with pagination
export function useDeals(params?: DealListParams) {
  return useQuery({
    queryKey: dealKeys.list(params || {}),
    queryFn: async () => {
      const response = await api.get<DealsListResponse>('/deals', { params })
      return {
        success: response.data.success,
        data: response.data.data,
        pagination: response.data.meta,
      } as PaginatedResponse<Deal>
    },
  })
}

// Fetch single item
export function useDeal(id: string) {
  return useQuery({
    queryKey: dealKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<ApiResponse<Deal>>(`/deals/${id}`)
      return response.data.data
    },
    enabled: !!id, // Only fetch when id exists
  })
}
```

**Pattern:**
- Transform backend response to frontend shape in `queryFn`
- Use `enabled` to prevent unnecessary fetches
- Return raw `useQuery` result (data, isLoading, error, etc.)

### 3.3 Mutation Hooks

```typescript
export function useCreateDeal() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateDealData) => {
      const response = await api.post<ApiResponse<Deal>>('/deals', data)
      return response.data.data
    },
    onSuccess: (deal) => {
      // Invalidate related queries to trigger refetch
      queryClient.invalidateQueries({ queryKey: dealKeys.lists() })
      queryClient.invalidateQueries({ queryKey: dealKeys.kanban(deal.pipelineId) })
      queryClient.invalidateQueries({ queryKey: pipelineKeys.lists() })
      queryClient.invalidateQueries({ queryKey: dashboardKeys.v2() })

      // Invalidate related entities
      if (deal.companyId) {
        queryClient.invalidateQueries({ queryKey: companyKeys.detail(deal.companyId) })
      }
      if (deal.contactId) {
        queryClient.invalidateQueries({ queryKey: contactKeys.detail(deal.contactId) })
      }
      if (deal.productId) {
        queryClient.invalidateQueries({ queryKey: productKeys.deals(deal.productId) })
      }
    },
  })
}
```

**Pattern:**
- `mutationFn` performs API call
- `onSuccess` invalidates all affected queries (lists, details, related entities, dashboard)
- No manual cache updates (rely on invalidation + refetch)

### 3.4 Optimistic Updates

For high-interactivity features (drag-and-drop kanban):

```typescript
export function useMoveDealStage() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, stageId, order }: MoveParams) => {
      const response = await api.patch(`/deals/${id}/stage`, { stageId, order })
      return response.data.data
    },

    // Optimistic update - runs BEFORE API call
    onMutate: async ({ id, stageId, pipelineId, order }) => {
      // 1. Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: dealKeys.kanban(pipelineId) })

      // 2. Snapshot previous state
      const previousKanban = queryClient.getQueryData(dealKeys.kanban(pipelineId))

      // 3. Optimistically update cache
      queryClient.setQueryData(dealKeys.kanban(pipelineId), (old) => {
        // ... complex update logic
        return updatedKanban
      })

      // 4. Return context for rollback
      return { previousKanban, pipelineId }
    },

    // Rollback on error
    onError: (_err, _variables, context) => {
      if (context?.previousKanban) {
        queryClient.setQueryData(
          dealKeys.kanban(context.pipelineId),
          context.previousKanban
        )
      }
    },

    // Background refetch after mutation settles
    onSettled: (_data, _error, { pipelineId, id }) => {
      queryClient.invalidateQueries({ queryKey: dealKeys.kanban(pipelineId) })
      queryClient.invalidateQueries({ queryKey: dealKeys.detail(id) })
    },
  })
}
```

**Pattern:** Use optimistic updates for instant UI feedback on slow operations. Always include rollback and background sync.

### 3.5 Error Handling

Errors are handled by enhanced axios interceptor:

**Location:** `/Users/joecronje/zorah_crm/frontend/src/lib/api.ts`

```typescript
// Errors are automatically enhanced with parsed API response
// Components can access error details via mutation/query error:
const { mutate, error, isPending } = useCreateDeal()

// Error shape:
// error.response?.data?.error.code
// error.response?.data?.error.message
// error.response?.data?.error.details
```

**Pattern:** Let axios interceptor handle global error parsing. Components display error via `toast.error()` or inline UI.

### 3.6 Barrel Export Pattern for Hooks

**Location:** `/Users/joecronje/zorah_crm/frontend/src/hooks/api/index.ts`

```typescript
export * from './useContacts'
export * from './useDeals'
export * from './useProducts'
// ... all API hooks
```

**Usage:**
```typescript
import { useDeals, useCreateDeal } from '@/hooks/api'
```

---

## 4. State Management

### 4.1 State Decision Matrix

| State Type | Solution | Example |
|------------|----------|---------|
| Server state (API data) | React Query | Deals, contacts, products |
| Global UI state (auth, tenant) | Zustand store | `/src/store/auth.ts` |
| Feature-specific context | React Context | Branch selection (automotive) |
| Local component state | `useState` / `useReducer` | Form inputs, dialog open state |
| Form state | React Hook Form + Zod | All forms |

### 4.2 Context Pattern

**Example:** BranchContext (automotive feature)

**Location:** `/Users/joecronje/zorah_crm/frontend/src/contexts/BranchContext.tsx`

```typescript
interface BranchContextValue {
  branches: UserBranch[]
  activeBranch: UserBranch | null
  setActiveBranch: (branchId: string) => void
  isLoading: boolean
  isCorporateUser: boolean
}

const BranchContext = createContext<BranchContextValue | undefined>(undefined)

export function BranchProvider({ children }: { children: ReactNode }) {
  const user = useAuthStore((state) => state.user)
  const { data: branches = [], isLoading } = useUserBranches(user?.id || '')

  const [activeBranchId, setActiveBranchId] = useState<string | null>(() => {
    return localStorage.getItem('activeBranchId')
  })

  // ... derived state and handlers

  return (
    <BranchContext.Provider value={{ branches, activeBranch, setActiveBranch, isLoading, isCorporateUser }}>
      {children}
    </BranchContext.Provider>
  )
}

export function useBranchContext() {
  const context = useContext(BranchContext)
  if (!context) {
    throw new Error('useBranchContext must be used within BranchProvider')
  }
  return context
}
```

**Pattern:**
1. Define typed context value interface
2. Create context with `undefined` default
3. Provider fetches data via React Query hooks
4. Custom hook (`useBranchContext`) with error boundary
5. Persist selections to localStorage when needed

### 4.3 Local State Pattern

```typescript
export function CreateDealDialog({ ... }) {
  // Form state (managed by react-hook-form)
  const form = useForm<CreateDealFormData>({
    resolver: zodResolver(createDealSchema),
    defaultValues: { ... },
  })

  // Custom fields state (managed separately)
  const [customFields, setCustomFields] = useState<Record<string, unknown>>({})
  const [pipelineFields, setPipelineFields] = useState<Record<string, unknown>>({})

  // Watch for reactive updates
  const watchedPipelineId = form.watch('pipelineId')

  // Reset pipeline fields when pipeline changes
  useEffect(() => {
    setPipelineFields({})
  }, [watchedPipelineId])

  // Merge on submit
  const handleFormSubmit = async (data: CreateDealFormData) => {
    await onSubmit({ ...data, customFields, pipelineFields })
    reset()
  }
}
```

**Pattern:** Use React Hook Form for form fields, separate `useState` for non-form dynamic data, merge on submit.

---

## 5. TypeScript Patterns

### 5.1 Type Organization

**Central API types:** `/Users/joecronje/zorah_crm/frontend/src/types/api.ts`
- All backend contract types (User, Contact, Deal, etc.)
- Request/response shapes
- Pagination helpers
- 2275 lines - comprehensive source of truth

**Feature-specific types:** Co-located with components
- `/src/types/vehicle.ts` - Automotive-specific types
- `/src/types/brand.ts` - Brand hub types
- `/src/components/deals/types.ts` - Deal UI types (formatting helpers, stage colors)

### 5.2 Interface vs Type Convention

**Prefer `interface` for:**
- Object shapes (DTOs, props, config)
- Extensible contracts

```typescript
export interface Contact {
  id: string
  firstName: string
  lastName: string
  email?: string | null
  // ...
}

export interface CreateContactData {
  firstName: string
  lastName: string
  email?: string
  // ...
}
```

**Prefer `type` for:**
- Union types
- Mapped types
- Type aliases for clarity

```typescript
export type LifecycleStage = 'lead' | 'mql' | 'sql' | 'opportunity' | 'customer'
export type ActivityType = 'task' | 'note' | 'call' | 'meeting' | 'email'
export type VehicleStatus = 'IN_STOCK' | 'RESERVED' | 'SOLD' | 'IN_TRANSIT'
```

**Pattern:** Interface for objects, type for unions/literals.

### 5.3 Shared Type Patterns

**API Response Wrappers:**
```typescript
export interface ApiResponse<T> {
  success: boolean
  data: T
}

export interface PaginatedResponse<T> {
  success: boolean
  data: T[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}
```

**Input vs Output types:**
```typescript
// Output (from API)
export interface Deal {
  id: string
  name: string
  value: number
  // ... all fields including relations
}

// Input (to API - Create)
export interface CreateDealData {
  name: string
  value?: number
  pipelineId: string
  // ... only writable fields
}

// Input (to API - Update)
export interface UpdateDealData extends Partial<Omit<CreateDealData, 'pipelineId'>> {}
```

**Pattern:** Separate types for create/update inputs. Use `Partial<>` and `Omit<>` for updates.

### 5.4 Type Exports

**Export types alongside components:**
```typescript
// From CreateDealDialog.tsx
export interface CreateDealFormData extends z.infer<typeof createDealSchema> {
  customFields?: Record<string, unknown>
  pipelineFields?: Record<string, unknown>
}

export function CreateDealDialog({ ... }: CreateDealDialogProps) {
  // ...
}
```

**Re-export types in barrel:**
```typescript
// From index.ts
export { CreateDealDialog, type CreateDealFormData } from './CreateDealDialog'
```

**Usage:**
```typescript
import { CreateDealDialog, type CreateDealFormData } from '@/components/deals'
```

### 5.5 Nullable vs Optional

**Backend convention (Prisma):**
- Optional fields use `?` in TypeScript
- Nullable fields use `| null`

```typescript
export interface Contact {
  id: string               // Required
  email?: string | null    // Optional AND nullable (can be missing or explicitly null)
  phone?: string | null    // Optional AND nullable
  jobTitle?: string | null // Optional AND nullable
  company?: {              // Optional relation
    id: string
    name: string
  } | null
}
```

**Pattern:** Match backend nullability. Use `| null` for explicit null states, `?` for optional presence.

---

## 6. Import Patterns

### 6.1 Path Aliases

**tsconfig.json configuration:**
```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@/*": ["./src/*"]
    }
  }
}
```

**Usage:**
```typescript
import { Button } from '@/components/ui/button'
import { useDeals } from '@/hooks/api'
import { cn } from '@/utils/cn'
import type { Deal } from '@/types/api'
```

**Pattern:** Always use `@/` alias for src imports. Never use relative imports beyond sibling files.

### 6.2 Import Organization

```typescript
// 1. External dependencies
import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Loader2 } from 'lucide-react'

// 2. UI components
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader } from '@/components/ui/dialog'

// 3. Feature components
import { DealFormFields } from './DealFormFields'
import { CustomFieldsSection } from '@/components/custom-fields'

// 4. Hooks
import { useAutomotiveEnabled } from '@/hooks/useAutomotiveEnabled'

// 5. Types (with `type` keyword)
import type { DealContactInput } from '@/types/api'
```

**Pattern:** Group by category, use `type` keyword for type-only imports.

---

## 7. Form Patterns

### 7.1 React Hook Form + Zod

All forms use React Hook Form with Zod validation:

```typescript
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

// 1. Define schema
const createDealSchema = z.object({
  name: z.string().min(1, 'Deal name is required'),
  value: z.coerce.number().min(0, 'Value must be positive'),
  stageId: z.string().min(1, 'Stage is required'),
  expectedCloseDate: z.string().optional(),
})

// 2. Infer type from schema
export interface CreateDealFormData extends z.infer<typeof createDealSchema> {
  customFields?: Record<string, unknown> // Add non-validated fields
}

// 3. Initialize form
const form = useForm<CreateDealFormData>({
  resolver: zodResolver(createDealSchema),
  defaultValues: {
    name: '',
    value: 0,
    // ...
  },
})

// 4. Handle submit
const handleSubmit = form.handleSubmit(async (data) => {
  await onSubmit(data)
  form.reset()
})
```

**Pattern:** Schema → Inferred type → Form → Submit handler with reset.

### 7.2 Controlled Components

```typescript
const { register, control, watch, setValue } = form

// Register input
<Input {...register('name')} placeholder="Deal name" />

// Controlled custom components
<Controller
  name="contactId"
  control={control}
  render={({ field }) => (
    <ContactCombobox
      value={field.value}
      onChange={field.onChange}
    />
  )}
/>

// Watch for reactive updates
const watchedPipelineId = watch('pipelineId')

// Programmatic updates
useEffect(() => {
  if (defaultPipelineId) {
    setValue('pipelineId', defaultPipelineId)
  }
}, [defaultPipelineId, setValue])
```

---

## 8. Feature Flags / Conditional Features

### 8.1 Automotive Feature Toggle

```typescript
// Hook pattern
export function useAutomotiveEnabled() {
  const currentTenant = useAuthStore((state) => state.currentTenant)
  const featureFlags = currentTenant?.featureFlags as any
  return featureFlags?.automotive?.enabled === true
}

// Usage in components
const isAutomotive = useAutomotiveEnabled()
const hideFields = useMemo<HideableDealField[]>(
  () => (isAutomotive ? ['product', 'company', 'probability'] : []),
  [isAutomotive]
)
```

**Pattern:** Check feature flags from tenant settings. Use hooks for reusability.

---

## 9. Testing Patterns

### 9.1 Test File Location

Tests are co-located with components in `__tests__/` directories:

```
src/components/branches/
├── BranchSelector.tsx
└── __tests__/
    └── BranchSelector.test.tsx
```

Or adjacent to source files:
```
src/components/ui/
├── button.tsx
└── button.test.tsx
```

### 9.2 Test Files Found

- `/Users/joecronje/zorah_crm/frontend/src/components/ui/button.test.tsx`
- `/Users/joecronje/zorah_crm/frontend/src/components/branches/__tests__/BranchSelector.test.tsx`
- `/Users/joecronje/zorah_crm/frontend/src/pages/__tests__/Branches.test.tsx`
- `/Users/joecronje/zorah_crm/frontend/src/pages/InvoiceDetail.test.tsx`
- `/Users/joecronje/zorah_crm/frontend/src/store/auth.test.ts`

**Pattern:** Test coverage exists but is not comprehensive. Tests use `.test.tsx` or `.test.ts` suffix.

---

## 10. Key Architectural Principles

### 10.1 Single Source of Truth

- **API data:** React Query cache
- **Auth state:** Zustand store (`/src/store/auth.ts`)
- **Types:** `/src/types/api.ts` for backend contracts
- **Feature flags:** Tenant settings (via auth store)

### 10.2 Separation of Concerns

- **UI components:** `/src/components/ui/` - Pure presentation (shadcn/ui)
- **Feature components:** `/src/components/[feature]/` - Domain logic + presentation
- **API hooks:** `/src/hooks/api/` - Server state management
- **Utility hooks:** `/src/hooks/` - Reusable logic (theme, permissions, etc.)
- **Types:** `/src/types/` - Shared type definitions

### 10.3 Composition over Inheritance

Components compose smaller pieces rather than extend base classes:

```typescript
// Card is composed of smaller primitives
<Card>
  <CardHeader>
    <CardTitle>Title</CardTitle>
    <CardDescription>Description</CardDescription>
  </CardHeader>
  <CardContent>
    Content
  </CardContent>
  <CardFooter>
    Footer
  </CardFooter>
</Card>

// Dialog composes overlay + content
<Dialog>
  <DialogTrigger>Open</DialogTrigger>
  <DialogContent>
    <DialogHeader>
      <DialogTitle>Title</DialogTitle>
    </DialogHeader>
    Body content
    <DialogFooter>
      Actions
    </DialogFooter>
  </DialogContent>
</Dialog>
```

### 10.4 Explicit over Implicit

- Explicit type imports: `import type { Deal } from '@/types/api'`
- Explicit prop spreading: `const { className, variant, ...props } = buttonProps`
- Explicit error boundaries: `if (!context) throw new Error(...)`
- Explicit query invalidation: List all affected query keys

### 10.5 Progressive Enhancement

Features gracefully degrade when not available:

```typescript
// Automotive features only shown when enabled
const isAutomotive = useAutomotiveEnabled()

{isAutomotive && deal.vehicle && (
  <div className="vehicle-info">
    {deal.vehicle.year} {deal.vehicle.make} {deal.vehicle.model}
  </div>
)}
```

---

## 11. Critical File Paths Reference

| Purpose | Path |
|---------|------|
| API client config | `/Users/joecronje/zorah_crm/frontend/src/lib/api.ts` |
| Central API types | `/Users/joecronje/zorah_crm/frontend/src/types/api.ts` |
| Auth store | `/Users/joecronje/zorah_crm/frontend/src/store/auth.ts` |
| API hooks barrel | `/Users/joecronje/zorah_crm/frontend/src/hooks/api/index.ts` |
| cn() utility | `/Users/joecronje/zorah_crm/frontend/src/utils/cn.ts` |
| Button (variant example) | `/Users/joecronje/zorah_crm/frontend/src/components/ui/button.tsx` |
| Deal hooks (full pattern) | `/Users/joecronje/zorah_crm/frontend/src/hooks/api/useDeals.ts` |
| Multi-selector example | `/Users/joecronje/zorah_crm/frontend/src/components/deals/MultiContactSelector.tsx` |
| Branch context | `/Users/joecronje/zorah_crm/frontend/src/contexts/BranchContext.tsx` |

---

## 12. Anti-Patterns to Avoid

1. **Don't bypass React Query for API calls** - Always use hooks, never raw axios in components
2. **Don't mutate cache directly** - Use invalidation, let React Query refetch
3. **Don't use relative imports across features** - Use `@/` alias
4. **Don't skip className merging** - Always use `cn()` for dynamic classes
5. **Don't forget dark mode** - Include dark: variants in conditional styling
6. **Don't mix state solutions** - Server state → React Query, not useState
7. **Don't skip type exports** - Export types alongside components in barrel files

---

**Analysis completed:** 2026-01-25
**Codebase version:** Zorah CRM (frontend)
**Pattern coverage:** Component structure, styling, hooks, state, types, imports, forms, testing
