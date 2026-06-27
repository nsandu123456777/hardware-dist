# Component Refactoring Guide

This guide documents the standard procedures for refactoring large React components in the Zorah CRM codebase. Use this as a reference when onboarding new team members or when tackling technical debt.

## When to Refactor

### Triggers
- Page component exceeds **500 lines**
- Individual component exceeds **200 lines**
- Multiple similar patterns exist (forms, lists, cards)
- Props drilling exceeds 2 levels
- Component has more than 3 levels of JSX nesting

### Priority Assessment
| Lines | Priority | Action |
|-------|----------|--------|
| < 300 | Low | Optional refactor |
| 300-500 | Medium | Consider splitting |
| 500-800 | High | Should refactor |
| > 800 | Critical | Must refactor |

## Refactoring Procedure

### Step 1: Analyze the Component

1. **Identify distinct sections** in the component:
   - Forms (create, edit)
   - Lists/tables/grids
   - Filters and search
   - Cards/items
   - Dialogs/modals
   - Configuration/settings

2. **Identify shared types and constants**:
   - Interface definitions
   - Type unions/enums
   - Color mappings
   - Static configuration objects
   - Utility functions

3. **Map dependencies**:
   - Which sections use which state?
   - What props would each section need?
   - Are there circular dependencies?

### Step 2: Create Feature Directory

```bash
mkdir -p src/components/{feature}
```

Standard files to create:
```
src/components/{feature}/
├── types.ts          # Types, interfaces, constants
├── {Component1}.tsx  # Individual components
├── {Component2}.tsx
├── {Component3}.tsx
└── index.ts          # Barrel exports
```

### Step 3: Extract Types First

Create `types.ts` with all shared definitions:

```typescript
// types.ts

// Enums and type unions
export type ViewMode = 'grid' | 'list'
export type FilterStatus = 'all' | 'active' | 'archived'

// Interfaces
export interface Item {
  id: string
  name: string
  status: FilterStatus
  // ...
}

// Constants
export const STATUS_COLORS: Record<FilterStatus, string> = {
  all: 'bg-gray-500',
  active: 'bg-green-500',
  archived: 'bg-yellow-500',
}

// Utility functions
export function formatValue(value: number): string {
  return new Intl.NumberFormat('en-ZA', {
    style: 'currency',
    currency: 'ZAR',
  }).format(value)
}
```

### Step 4: Extract Components

For each identified section, create a component file:

```typescript
// ItemCard.tsx
import { type Item, STATUS_COLORS } from './types'

interface ItemCardProps {
  item: Item
  onEdit: (id: string) => void
  onDelete: (id: string) => void
}

export function ItemCard({ item, onEdit, onDelete }: ItemCardProps) {
  return (
    // Component JSX
  )
}
```

**Guidelines:**
- One component per file
- Props interface defined in the component file
- Import types from `./types`
- Keep components focused on presentation

### Step 5: Handle Forms

For create/edit operations, create a unified form component:

```typescript
// ItemForm.tsx
interface ItemFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: 'create' | 'edit'
  initialData?: Partial<ItemFormData>
  onSubmit: (data: ItemFormData) => Promise<void>
  isSubmitting: boolean
}

export function ItemForm({
  open,
  onOpenChange,
  mode,
  initialData,
  onSubmit,
  isSubmitting,
}: ItemFormProps) {
  // Form implementation
}
```

This pattern:
- Reduces code duplication
- Ensures consistent validation
- Makes testing easier

### Step 6: Create Barrel Exports

Create `index.ts` to expose the public API:

```typescript
// index.ts

// Components
export { ItemCard } from './ItemCard'
export { ItemList } from './ItemList'
export { ItemForm } from './ItemForm'
export { ItemFilters } from './ItemFilters'

// Types and utilities
export {
  type Item,
  type ViewMode,
  type FilterStatus,
  STATUS_COLORS,
  formatValue,
} from './types'
```

### Step 7: Update the Page Component

Refactor the page to use the new components:

```typescript
// Before (800+ lines)
export default function ItemsPage() {
  // All state, handlers, and JSX in one file
}

// After (~300 lines)
import {
  ItemList,
  ItemForm,
  ItemFilters,
  type FilterStatus,
} from '@/components/items'

export default function ItemsPage() {
  // State management
  const [filters, setFilters] = useState<FilterStatus>('all')

  // API hooks
  const { data, isLoading } = useItems({ status: filters })

  // Handlers (business logic stays in page)
  const handleCreate = async (data: CreateItemData) => {
    await createItem.mutateAsync(data)
    toast.success('Item created')
  }

  return (
    <div>
      <ItemFilters value={filters} onChange={setFilters} />
      <ItemList items={data} onEdit={handleEdit} />
      <ItemForm open={isOpen} onSubmit={handleCreate} />
    </div>
  )
}
```

### Step 8: Verify Build

Always verify the build passes after refactoring:

```bash
npm run build
```

Fix any TypeScript errors before committing.

## Example Refactoring Sizes

| Original | After Refactor | Components Created |
|----------|----------------|-------------------|
| Scheduler.tsx (1166 lines) | 424 lines | 6 components |
| Knowledge.tsx (931 lines) | 417 lines | 5 components |
| Deals.tsx (917 lines) | 450 lines | 5 components |
| Settings.tsx (789 lines) | 544 lines | 4 components |
| Activities.tsx (728 lines) | 357 lines | 4 components |

## Common Patterns

### List + Filters + Form Pattern
Most CRUD pages follow this pattern:

```
components/{feature}/
├── types.ts           # Types and constants
├── {Feature}List.tsx  # List/table/grid display
├── {Feature}Filters.tsx # Search and filter controls
├── {Feature}Form.tsx  # Create/edit dialog
├── {Feature}Card.tsx  # Individual item card (optional)
└── index.ts           # Exports
```

### Tabbed Settings Pattern
For settings pages with multiple sections:

```
components/settings/
├── types.ts               # Section definitions, config
├── ProfileSettings.tsx    # Profile section
├── NotificationSettings.tsx
├── SecuritySettings.tsx
└── index.ts
```

### Kanban Board Pattern
For drag-and-drop interfaces:

```
components/deals/
├── types.ts           # Stage colors, formatters
├── DealCard.tsx       # Draggable card
├── KanbanBoard.tsx    # Board with droppable columns
├── DealsTable.tsx     # Alternative list view
├── CreateDealDialog.tsx
└── index.ts
```

## Checklist

Before submitting a refactoring PR:

- [ ] Feature directory created under `src/components/`
- [ ] `types.ts` contains all shared types and constants
- [ ] Each component has clear props interface
- [ ] `index.ts` exports all public components and types
- [ ] Page component updated to use new components
- [ ] Business logic (API calls, state) stays in page component
- [ ] Build passes with no TypeScript errors
- [ ] No functionality regression (manual testing)
- [ ] Line counts documented (before/after)

## Anti-patterns to Avoid

1. **Over-extraction**: Don't create a component for every 10 lines of JSX
2. **Premature abstraction**: Wait until you see patterns before abstracting
3. **Logic in presentation components**: Keep API calls and complex state in pages
4. **Deep prop drilling**: If props go through 3+ levels, consider context or composition
5. **Circular dependencies**: Types should only be imported, not import other components

## Questions?

Refer to existing refactored components for examples:
- `src/components/scheduler/` - Full-featured example with forms, lists, settings
- `src/components/deals/` - Kanban + DnD example
- `src/components/activities/` - Simple list + form pattern
