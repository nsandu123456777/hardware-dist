# Pagination Patterns

## Offset Pagination
Use for small datasets (<10,000 records) where total count is needed.

**Query params:** `?page=1&limit=20`

**Response:**
```json
{
  "success": true,
  "data": [...],
  "meta": {
    "total": 150,
    "page": 1,
    "limit": 20,
    "totalPages": 8,
    "hasNextPage": true,
    "hasPrevPage": false
  }
}
```

## Cursor Pagination
Use for large datasets or infinite scroll UIs.

**Query params:** `?limit=20&cursor=abc123`

**Response:**
```json
{
  "success": true,
  "data": [...],
  "meta": {
    "limit": 20,
    "nextCursor": "xyz789",
    "hasMore": true
  }
}
```

## Usage Guidelines
- **Contacts, Companies, Deals**: Offset (typically <10K per tenant)
- **Inbox Conversations**: Cursor (can grow large) - supported via `?cursor=` param
- **Messages**: Cursor (unbounded)
- **Audit Logs**: Cursor (large dataset)

## Implementation

### Offset Pagination (Standard)

```typescript
import { parsePagination, getPrismaOffsets, buildPaginationMeta } from '../../utils/pagination.js';
import { paginated } from '../../utils/response.js';

// In service:
const pagination = parsePagination(request);
const { skip, take } = getPrismaOffsets(pagination);

const [items, total] = await Promise.all([
  prisma.model.findMany({ where, skip, take }),
  prisma.model.count({ where }),
]);

return {
  data: items,
  meta: buildPaginationMeta(total, pagination),
};

// In controller:
const result = await service.list(request);
return paginated(reply, result.data, result.meta);
```

### Cursor Pagination (Opt-in)

```typescript
import { getCursorPrismaQuery, processCursorResults } from '../../utils/pagination.js';
import { paginated } from '../../utils/response.js';

// In service:
const { cursor, limit } = query;
const cursorQuery = getCursorPrismaQuery(cursor, limit);

const items = await prisma.model.findMany({
  where,
  ...cursorQuery,
});

const result = processCursorResults(items, limit);

return {
  data: result.data,
  meta: result.meta,
};

// In controller:
const result = await service.list(request);
return paginated(reply, result.data, result.meta);
```

## Cursor Format

Cursors are base64url-encoded strings containing:
- Record ID
- Timestamp (createdAt)

Format: `{id}:{timestamp}` encoded as base64url

Example: `abc123:2026-01-19T10:00:00.000Z` → `YWJjMTIzOjIwMjYtMDEtMTlUMTA6MDA6MDAuMDAwWg`

## Migration Path

For endpoints currently using offset pagination:

1. **Add cursor parameter to schema** (optional)
2. **Detect pagination mode** in service:
   ```typescript
   if (cursor) {
     // Use cursor pagination
   } else {
     // Use offset pagination (backward compatible)
   }
   ```
3. **Update controller** to detect response type
4. **Document breaking change** if removing offset support

## Performance Considerations

- **Offset pagination**: `COUNT(*)` can be slow on large tables
- **Cursor pagination**: No count query needed, scales to millions of records
- **Trade-off**: Cursor pagination doesn't provide total count or page numbers
- **Recommendation**: Use offset for UI with page numbers, cursor for infinite scroll
