# Search Infrastructure Implementation Plan

## Overview

This document outlines a comprehensive search infrastructure for the Zorah CRM platform, addressing inconsistent search patterns across 30+ pages and fixing the Deals kanban search bug.

---

## Phase 1: Infrastructure & Immediate Fix (COMPLETED)

### Problem Statement

1. **Deals Kanban Search Bug**: Search on the Deals page showed loading but didn't filter results in Kanban view
2. **Root Cause**: Kanban view used `useKanban()` which didn't accept search params; search was only passed to `useDeals()` which is used in list view
3. **No Debouncing**: Every keystroke triggered an API call
4. **Duplicated Pattern**: 30+ pages implemented the same search state pattern manually

### Solution Implemented

#### 1. New Hooks Created

**`frontend/src/hooks/useDebouncedValue.ts`**
- Generic debounce hook for any value
- Configurable delay (default 300ms)
- Proper cleanup on unmount
- Usage: `const debouncedValue = useDebouncedValue(value, 300)`

**`frontend/src/hooks/useSearch.ts`**
- Unified search state management
- Returns both immediate (`query`) and debounced (`debouncedQuery`) values
- Optional URL sync via `syncToUrl: true`
- Auto page reset when search changes
- Usage: `const { query, debouncedQuery, setQuery } = useSearch()`

#### 2. Backend Changes

**`backend/src/modules/deals/deal.schema.ts`** (line 126-129)
- Added `search` parameter to `kanbanQuerySchema`
- Type: `z.string().max(200).optional()`

**`backend/src/modules/deals/deal.controller.ts`** (line 29-32)
- Updated `getKanban` to extract and pass `search` parameter

**`backend/src/modules/deals/deal.service.ts`** (line 1325)
- Updated `getKanban` method signature to accept optional `search` parameter
- Added search filter using same pattern as `list()` method:
  ```typescript
  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
    ];
  }
  ```

#### 3. Frontend Hook Changes

**`frontend/src/hooks/api/useDeals.ts`**

Query Keys Updated:
```typescript
// New key structure
kanbanBase: (pipelineId: string) => [...dealKeys.all, 'kanban', pipelineId] as const,
kanban: (params: KanbanParams) => [...dealKeys.kanbanBase(params.pipelineId), { search: params.search }] as const,
```

`useKanban` Hook Updated:
```typescript
export function useKanban(pipelineId: string, options?: { search?: string })
```

Optimistic Updates Updated:
- `useMoveDealStage`: Uses `setQueriesData` to update ALL kanban caches for a pipeline
- `useDeleteDeal`: Uses `setQueriesData` to update ALL kanban caches for a pipeline
- Both use `kanbanBase` for invalidation to match all search variants

#### 4. Deals Page Update

**`frontend/src/pages/Deals.tsx`**
- Replaced manual `useState` with `useSearch()` hook
- Uses `debouncedSearch` for API calls (both kanban and list)
- Uses `searchQuery` for input value (immediate feedback)

---

## Phase 2: Platform-Wide Migration (PLANNED)

### Pages Requiring Migration

The following pages currently use the manual pattern:
```typescript
const [searchQuery, setSearchQuery] = useState('')
```

And should be migrated to:
```typescript
const { query, debouncedQuery, setQuery } = useSearch()
```

| Page | File | URL Sync Recommended |
|------|------|---------------------|
| Invoices | `src/pages/Invoices.tsx:95` | No |
| Contacts | `src/pages/Contacts.tsx:102` | Yes |
| QuoteTemplates | `src/pages/QuoteTemplates.tsx:72` | No |
| FIProducts | `src/pages/FIProducts.tsx:207` | No |
| Branches | `src/pages/Branches.tsx:32` | Already syncs - migrate |
| Products | `src/pages/Products.tsx:64` | No |
| TradeIns | `src/pages/TradeIns.tsx:33` | Already syncs - migrate |
| Promotions | `src/pages/Promotions.tsx:213` | No |
| FIClaims | `src/pages/FIClaims.tsx:71` | No |
| Activities | `src/pages/Activities.tsx:48` | No |
| Automations | `src/pages/Automations.tsx:176` | No |
| Vehicles | `src/pages/Vehicles.tsx:24` | Already syncs - migrate |
| Data/TableView | `src/pages/Data/TableView.tsx:269` | No |
| Inbox | `src/pages/Inbox.tsx:82` | No |
| Calls | `src/pages/Calls.tsx:84` | No |
| Agents | `src/pages/Agents.tsx:188` | No |
| Data/index | `src/pages/Data/index.tsx:71` | No |
| Sequences | `src/pages/Sequences.tsx:80` | No |
| Quotes | `src/pages/Quotes.tsx:79` | No |
| Companies | `src/pages/Companies.tsx:69` | No |
| FIProviders | `src/pages/FIProviders.tsx:102` | No |
| Parts | `src/pages/Parts.tsx:25` | Already syncs - migrate |
| Campaigns | `src/pages/settings/Campaigns.tsx:116` | No |
| IntegrationsMarketplace | `src/pages/settings/IntegrationsMarketplace.tsx:21` | No |
| EmailTemplates | `src/pages/settings/EmailTemplates.tsx:76` | No |
| Knowledge | `src/pages/Knowledge.tsx:167` | No |
| BrandHubPanel | `src/components/brand-hub/BrandHubPanel.tsx:41` | No |
| BrandAssetLibrary | `src/components/brand-hub/BrandAssetLibrary.tsx:171` | No |
| AssigneeSelector | `src/components/inbox/ConversationDetail/AssigneeSelector.tsx:53` | No |

### Migration Pattern

**Before (manual pattern):**
```typescript
const [searchQuery, setSearchQuery] = useState('')
// ... later in component
const { data } = useProducts({ search: searchQuery })
// ... SearchInput
<SearchInput value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
```

**After (useSearch hook):**
```typescript
const { query, debouncedQuery, setQuery } = useSearch()
// ... later in component
const { data } = useProducts({ search: debouncedQuery || undefined })
// ... SearchInput
<SearchInput value={query} onChange={(e) => setQuery(e.target.value)} />
```

**For pages with URL sync (Vehicles, Parts, Branches, TradeIns):**
```typescript
const { query, debouncedQuery, setQuery } = useSearch({ syncToUrl: true })
```

### Migration Steps Per Page

1. Import `useSearch` from `@/hooks/useSearch`
2. Replace `useState` with `useSearch()` call
3. Update API hook to use `debouncedQuery` instead of `searchQuery`
4. Update SearchInput to use `query` for value and `setQuery` for onChange
5. Remove any manual URL sync logic if using `syncToUrl: true`
6. Test search functionality

### Priority Order

1. **High Priority** (high traffic pages):
   - Contacts
   - Companies
   - Vehicles
   - Inbox

2. **Medium Priority** (frequently used):
   - Products
   - Invoices
   - Quotes
   - Parts

3. **Lower Priority** (less frequent):
   - Settings pages
   - Component-level search (BrandHub, AssigneeSelector)

---

## Technical Notes

### Query Key Strategy

The kanban query keys use a hierarchical structure:
```
['deals', 'kanban', pipelineId, { search: '...' }]
```

This allows:
- `kanbanBase(pipelineId)` to match ALL kanban queries for that pipeline (for invalidation)
- `kanban(params)` to match a specific search query (for exact cache lookup)

### Optimistic Update Pattern

When updating kanban cache optimistically, we use `setQueriesData` (plural) instead of `setQueryData` (singular) to update ALL cached kanban queries for the pipeline, regardless of their search params.

### Performance Considerations

- Debounce delay of 300ms balances responsiveness vs API calls
- React Query's stale-while-revalidate handles cache staleness
- URL sync uses `{ replace: true }` to avoid polluting browser history

---

## Verification Checklist

### Phase 1 Complete
- [x] `useDebouncedValue` hook created
- [x] `useSearch` hook created
- [x] Backend kanban schema updated
- [x] Backend kanban service updated
- [x] Frontend `useKanban` hook updated
- [x] `Deals.tsx` migrated to new pattern
- [x] TypeScript compiles
- [x] Build succeeds

### Phase 2 Checklist (per page)
- [ ] Import updated
- [ ] State replaced with hook
- [ ] API calls use debounced value
- [ ] Input uses immediate value
- [ ] URL sync removed if applicable
- [ ] Tested manually
