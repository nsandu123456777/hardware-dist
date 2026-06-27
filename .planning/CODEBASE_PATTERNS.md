# Codebase Patterns Reference

> **IMPORTANT**: This document describes the ACTUAL patterns used in this codebase.
> When writing new code, ALWAYS read the referenced files directly - do not rely on code samples in planning docs.

---

## Quick Reference

| Pattern | Reference File |
|---------|----------------|
| Service class | `backend/src/modules/deals/deal.service.ts` |
| Controller class | `backend/src/modules/deals/deal.controller.ts` |
| Routes registration | `backend/src/modules/deals/deal.routes.ts` |
| Zod schemas | `backend/src/modules/deals/deal.schema.ts` |
| Frontend hooks | `frontend/src/hooks/api/useDeals.ts` |
| Response helpers | `backend/src/utils/response.ts` |
| Pagination | `backend/src/utils/pagination.ts` |
| Error classes | `backend/src/utils/errors.ts` |
| Auth middleware | `backend/src/middleware/authenticate.ts` |
| Tenant middleware | `backend/src/middleware/requireTenant.ts` |
| Permission middleware | `backend/src/middleware/requirePermission.ts` |

---

## 1. Backend Service Pattern

**Reference**: `backend/src/modules/deals/deal.service.ts`, `backend/src/modules/automotive/branch/branch.service.ts`

### Key characteristics:
- **NO dependency injection** - use direct imports
- **NO decorators** - plain TypeScript classes
- Import prisma directly from config
- Methods receive `FastifyRequest` to extract tenant context
- Return typed response objects

### Imports pattern:
```
import type { FastifyRequest } from 'fastify';
import { prisma } from '../../config/index.js';           // Direct import, .js extension
import { buildPaginationMeta } from '../../utils/pagination.js';
import { NotFoundError, BadRequestError } from '../../utils/errors.js';
import type { CreateXInput, UpdateXInput, ListXQuery } from './x.schema.js';
```

### Class structure:
```
export class XService {
  async list(request: FastifyRequest, query: ListXQuery): Promise<ListXResponse> {
    const tenantId = request.tenant!.id;
    // ... implementation
  }

  async getById(request: FastifyRequest, id: string): Promise<X> {
    const tenantId = request.tenant!.id;
    // ... implementation
  }

  async create(request: FastifyRequest, data: CreateXInput): Promise<X> {
    const tenantId = request.tenant!.id;
    const userId = request.userId!;
    // ... implementation
  }
}
```

---

## 2. Backend Controller Pattern

**Reference**: `backend/src/modules/deals/deal.controller.ts`

### Key characteristics:
- Receives service via constructor
- Parses request body/query with Zod schemas
- Uses response helpers from `utils/response.ts`
- Returns FastifyReply

### Structure:
```
export class XController {
  constructor(private xService: XService) {}

  async list(request: FastifyRequest, reply: FastifyReply) {
    const query = listXQuerySchema.parse(request.query);
    const result = await this.xService.list(request, query);
    return paginated(reply, result.items, result.pagination);
  }

  async getById(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const { id } = request.params;
    const item = await this.xService.getById(request, id);
    return reply.send({ success: true, data: item });
  }

  async create(request: FastifyRequest, reply: FastifyReply) {
    const data = createXSchema.parse(request.body);
    const item = await this.xService.create(request, data);
    return reply.status(201).send({ success: true, data: item });
  }
}
```

---

## 3. Backend Routes Pattern

**Reference**: `backend/src/modules/deals/deal.routes.ts`

### Key characteristics:
- Export default async function
- Instantiate service and controller at top
- Use preHandler array for middleware chain
- Bind controller methods

### Structure:
```
import type { FastifyInstance } from 'fastify';
import { XService } from './x.service.js';
import { XController } from './x.controller.js';
import { authenticate } from '../../middleware/authenticate.js';
import { requireTenant } from '../../middleware/requireTenant.js';
import { requirePermission } from '../../middleware/requirePermission.js';

export default async function xRoutes(app: FastifyInstance) {
  const xService = new XService();
  const xController = new XController(xService);

  app.get('/', {
    preHandler: [authenticate, requireTenant, requirePermission('resource', 'read')],
    handler: xController.list.bind(xController),
  });

  app.get('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('resource', 'read')],
    handler: xController.getById.bind(xController),
  });

  app.post('/', {
    preHandler: [authenticate, requireTenant, requirePermission('resource', 'create')],
    handler: xController.create.bind(xController),
  });

  app.patch('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('resource', 'update')],
    handler: xController.update.bind(xController),
  });

  app.delete('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('resource', 'delete')],
    handler: xController.delete.bind(xController),
  });
}
```

---

## 4. Response Helpers

**Reference**: `backend/src/utils/response.ts`

### Available helpers:
- `success(reply, data, statusCode?)` - Single item response
- `created(reply, data)` - 201 response
- `paginated(reply, data[], meta)` - List response with pagination
- `error(reply, code, message, statusCode?, details?)` - Error response
- `notFound(reply, message?)` - 404 response
- `noContent(reply)` - 204 response

### Response shapes:

**Single item (success helper)**:
```json
{
  "success": true,
  "data": { ... }
}
```

**Paginated list (paginated helper)**:
```json
{
  "success": true,
  "data": [ ... ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 100,
    "totalPages": 5,
    "hasNextPage": true,
    "hasPrevPage": false
  }
}
```

---

## 5. Frontend Hook Pattern

**Reference**: `frontend/src/hooks/api/useContacts.ts`, `frontend/src/hooks/api/useDeals.ts`

### Key characteristics:
- Define query keys object for cache management
- Define backend response interface (with `meta` field)
- Transform `meta` to `pagination` in queryFn
- Use `enabled` option for conditional queries

### Structure:
```typescript
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type { X, CreateXData, UpdateXData, XListParams, PaginatedResponse, ApiResponse } from '@/types/api'

// Query keys
export const xKeys = {
  all: ['x'] as const,
  lists: () => [...xKeys.all, 'list'] as const,
  list: (params: XListParams) => [...xKeys.lists(), params] as const,
  details: () => [...xKeys.all, 'detail'] as const,
  detail: (id: string) => [...xKeys.details(), id] as const,
}

// Backend response shape (uses meta, not pagination)
interface XListResponse {
  success: boolean
  data: X[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

// List hook - transforms meta to pagination
export function useXList(params?: XListParams) {
  return useQuery({
    queryKey: xKeys.list(params || {}),
    queryFn: async () => {
      const response = await api.get<XListResponse>('/x', { params })
      return {
        success: response.data.success,
        data: response.data.data,
        pagination: response.data.meta,  // Transform meta -> pagination
      } as PaginatedResponse<X>
    },
  })
}

// Detail hook - accesses response.data.data
export function useX(id: string) {
  return useQuery({
    queryKey: xKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<ApiResponse<X>>(`/x/${id}`)
      return response.data.data  // Note: response.data.data (axios wrapper + API wrapper)
    },
    enabled: !!id,
  })
}

// Mutation hooks
export function useCreateX() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateXData) => {
      const response = await api.post<ApiResponse<X>>('/x', data)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: xKeys.lists() })
    },
  })
}
```

---

## 6. Error Handling

**Reference**: `backend/src/utils/errors.ts`

### Available error classes:
- `NotFoundError(resource, id?)` - 404
- `UnauthorizedError(message?)` - 401
- `ForbiddenError(message?)` - 403
- `ValidationError(message, details?)` - 400
- `BadRequestError(message)` - 400
- `ConflictError(message)` - 409
- `TenantError(message)` - 400

### Usage in services:
```typescript
if (!item) {
  throw new NotFoundError('Vehicle', id);
}

if (existingItem) {
  throw new ConflictError('Item with this name already exists');
}
```

---

## 7. Pagination Pattern

**Reference**: `backend/src/utils/pagination.ts`

### In service:
```typescript
import { buildPaginationMeta, getPrismaOffsets } from '../../utils/pagination.js';

async list(request: FastifyRequest, query: ListXQuery) {
  const { page, limit } = query;
  const { skip, take } = getPrismaOffsets({ page, limit, sortOrder: 'desc' });

  const [items, total] = await Promise.all([
    this.prisma.x.findMany({ where, skip, take, orderBy: { createdAt: 'desc' } }),
    this.prisma.x.count({ where }),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, { page, limit, sortOrder: 'desc' }),
  };
}
```

### In controller:
```typescript
import { paginated } from '../../utils/response.js';

async list(request: FastifyRequest, reply: FastifyReply) {
  const query = listXQuerySchema.parse(request.query);
  const result = await this.xService.list(request, query);
  return paginated(reply, result.items, result.pagination);
}
```

---

## 8. Zod Schema Pattern

**Reference**: `backend/src/modules/deals/deal.schema.ts`, `backend/src/modules/automotive/branch/branch.schema.ts`

### Key characteristics:
- Use `z.coerce` for query params that come as strings
- Export both schema and inferred type
- Use `.optional()` for optional fields
- Use `.nullable()` for fields that can be null

### Example:
```typescript
import { z } from 'zod';

export const createXSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().optional(),
  isActive: z.boolean().default(true),
});

export type CreateXInput = z.infer<typeof createXSchema>;

export const listXQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  isActive: z.string().optional().transform(v => v === undefined ? undefined : v === 'true'),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type ListXQuery = z.infer<typeof listXQuerySchema>;
```

---

## 9. ESM Import Rules

This codebase uses ESM modules. All imports MUST:
- Use `.js` extension (even for .ts files)
- Use relative paths (no path aliases in backend)
- Frontend can use `@/` alias

### Backend imports:
```typescript
import { prisma } from '../../config/index.js';
import { NotFoundError } from '../../utils/errors.js';
import type { CreateXInput } from './x.schema.js';
```

### Frontend imports:
```typescript
import api from '@/lib/api'
import type { X } from '@/types/api'
```

---

## 10. Type Extensions

**Reference**: Check `backend/src/types/fastify.d.ts` for FastifyRequest extensions

The `FastifyRequest` object is extended with:
- `request.tenant` - Current tenant context
- `request.tenantUser` - Current user's tenant membership
- `request.userId` - Current user ID
- `request.user` - User object with userId and email

---

## Common Mistakes to Avoid

1. **DO NOT** use `@Injectable()` decorators - they don't exist
2. **DO NOT** use constructor injection for prisma/logger - import directly
3. **DO NOT** use `@/` path aliases in backend - use relative paths with `.js`
4. **DO NOT** forget `.js` extension in backend imports
5. **DO NOT** return `result` directly from controller - use `paginated()` or `success()`
6. **DO NOT** access `response.data.item` - it's `response.data.data.item` (double nesting)
7. **DO NOT** use `meta` in frontend types - transform to `pagination`

---

## 11. Frontend UI Component Patterns

### Radix Select - Empty Value Handling

**CRITICAL**: Radix UI's `<SelectItem>` **cannot** have an empty string `value=""`. This will throw a runtime error:
> "A <Select.Item /> must have a value prop that is not an empty string"

**Wrong** (will crash):
```tsx
<Select value={formData.providerId} onValueChange={(v) => setProviderId(v)}>
  <SelectContent>
    <SelectItem value="">None</SelectItem>  {/* ❌ CRASHES */}
    {items.map(item => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}
  </SelectContent>
</Select>
```

**Correct** (use sentinel value):
```tsx
<Select
  value={formData.providerId || 'none'}  // Map empty to sentinel
  onValueChange={(v) => setProviderId(v === 'none' ? '' : v)}  // Map sentinel back to empty
>
  <SelectContent>
    <SelectItem value="none">None</SelectItem>  {/* ✅ Works */}
    {items.map(item => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}
  </SelectContent>
</Select>
```

**Pattern**: Use `'none'` or `'__none__'` as a sentinel value for "no selection" options, and convert to/from empty string in the value prop and onChange handler.

---

### Radix Trigger Components - asChild Requirements

**CRITICAL**: When using `asChild` on Radix trigger components (`PopoverTrigger`, `DialogTrigger`, `TooltipTrigger`, etc.), the child must be a **single React element that can receive a ref**.

**Wrong** (will crash with "React.Children.only expected to receive a single React element"):
```tsx
// ❌ Empty/void elements don't work with asChild
<PopoverTrigger asChild>
  <span />
</PopoverTrigger>

// ❌ Fragment doesn't work
<PopoverTrigger asChild>
  <>
    <Button>Click me</Button>
  </>
</PopoverTrigger>

// ❌ Multiple children don't work
<PopoverTrigger asChild>
  <Button>Click</Button>
  <span>extra</span>
</PopoverTrigger>
```

**Correct patterns**:
```tsx
// ✅ Single element that forwards ref
<PopoverTrigger asChild>
  <Button>Open Popover</Button>
</PopoverTrigger>

// ✅ If you need programmatic control without a visible trigger,
// use conditional rendering instead of a hidden trigger:
{isOpen && (
  <div className="rounded-md border bg-popover p-2 shadow-md">
    {/* Popover content */}
  </div>
)}

// ✅ Or use Popover without asChild (renders its own button):
<Popover open={isOpen} onOpenChange={setIsOpen}>
  <PopoverTrigger>Open</PopoverTrigger>
  <PopoverContent>Content</PopoverContent>
</Popover>
```

**Pattern**: When you need programmatic control of a popover/dialog without a visible trigger button, prefer conditional rendering of the content panel instead of using a hidden trigger element with `asChild`.

---

*Last verified: 2026-01-26 from actual codebase files*
