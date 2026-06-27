# API Response Patterns Guide

> **IMPORTANT**: For code examples, see the canonical reference files below.
> DO NOT copy code from this document - always read the actual source files.

## Canonical Reference Files

| Pattern | File |
|---------|------|
| Response helpers | `backend/src/utils/response.ts` |
| Pagination utilities | `backend/src/utils/pagination.ts` |
| List endpoint (controller) | `backend/src/modules/deals/deal.controller.ts` |
| List endpoint (service) | `backend/src/modules/deals/deal.service.ts` |
| Frontend list hook | `frontend/src/hooks/api/useContacts.ts` |
| Frontend detail hook | `frontend/src/hooks/api/useDeals.ts` |

For complete patterns, see: `.planning/CODEBASE_PATTERNS.md`

---

## Critical Rules

### 1. List Endpoints MUST Use `paginated()` Helper

**See**: `backend/src/utils/response.ts:31-42` for the `paginated()` function
**See**: `backend/src/modules/deals/deal.controller.ts:20-24` for usage example

Controllers must call `paginated(reply, items, pagination)` for list endpoints.
DO NOT use `success(reply, result)` for lists - it causes nested structure bugs.

### 2. Services Return `{ items, pagination }` Structure

**See**: `backend/src/modules/deals/deal.service.ts` for service list method pattern

Services must return `{ items: T[], pagination: PaginationMeta }`.

### 3. Frontend Hooks Transform `meta` to `pagination`

**See**: `frontend/src/hooks/api/useContacts.ts:40-52` for the transformation pattern

Backend sends `meta`, frontend expects `pagination`. Hooks bridge this gap.

### 4. Single-Item Endpoints: Double Data Access

**See**: `frontend/src/hooks/api/useContacts.ts:65-74` for detail hook pattern

For single items, access `response.data.data.X` because:
1. `response.data` = axios extracts HTTP body
2. `.data` = API wrapper `{ success, data: {...} }`
3. `.X` = the actual entity

---

## Response Structures

### Backend `paginated()` sends:
```json
{ "success": true, "data": [...], "meta": { "page": 1, "limit": 20, "total": 100, "totalPages": 5 } }
```

### Frontend `PaginatedResponse<T>` expects:
```typescript
{ success: boolean; data: T[]; pagination: { page, limit, total, totalPages, hasNextPage, hasPrevPage } }
```

The hook transformation bridges this gap.

---

## Code Review Checklist

When reviewing PRs with new endpoints:

- [ ] Controller uses `paginated()` for list endpoints (not `success()`)
- [ ] Service returns `{ items, pagination }` structure
- [ ] Frontend hook transforms `meta` to `pagination`
- [ ] Single-item hooks access `response.data.data.X`
- [ ] Zod boolean transforms preserve `undefined` (not convert to `false`)

---

## Known Bug Patterns

These bugs have occurred before - watch for them:

1. **Nested structure bug**: Using `success(reply, result)` instead of `paginated()` for lists
2. **Boolean filter bug**: Zod transform converting `undefined` to `false` filters out active items
3. **Double nesting miss**: Frontend accessing `response.data.X` instead of `response.data.data.X`

---

*For full code patterns, always reference the actual source files listed above.*
