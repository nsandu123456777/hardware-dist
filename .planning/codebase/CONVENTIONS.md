# Coding Conventions

**Analysis Date:** 2026-01-16

## Naming Patterns

**Files:**
- Backend: kebab-case for all files (e.g., `company.controller.ts`, `pipeline.service.ts`)
- Frontend Components: PascalCase for React components (e.g., `AuthLayout.tsx`, `Register.tsx`)
- Frontend UI: kebab-case for shadcn/ui components (e.g., `button.tsx`, `dropdown-menu.tsx`)
- Test files: `*.test.ts` suffix (e.g., `encryption.test.ts`)

**Functions:**
- camelCase for all functions and methods
- Backend controllers: action-based names (`listCompanies`, `createCompany`, `updateCompany`)
- Backend services: CRUD pattern (`list`, `getById`, `create`, `update`, `delete`)
- Frontend hooks: `use` prefix for custom hooks (`useAuthStore`, `useTheme`)
- Frontend utilities: descriptive verb phrases (`formatCurrency`, `formatDate`)

**Variables:**
- camelCase for all variables
- Backend: descriptive names (`tenantId`, `parseResult`, `pipeline`)
- Frontend: React conventions (`isLoading`, `showPassword`, `handleSubmit`)

**Types:**
- PascalCase for types and interfaces
- Backend schemas: Input/Output suffix pattern (`CreateCompanyInput`, `CompanyResponse`)
- Type extraction from Zod: `type X = z.infer<typeof xSchema>`

**Classes:**
- PascalCase for class names
- Service/Controller suffix (`CompanyService`, `CompanyController`)
- Error suffix for error classes (`NotFoundError`, `ValidationError`)

**Constants:**
- SCREAMING_SNAKE_CASE for global constants (`TOKEN_KEY`, `REFRESH_TOKEN_KEY`)
- camelCase for local constants in enums/arrays

## Code Style

**Formatting:**
- Indentation: 2 spaces
- Trailing commas: Used in arrays and objects
- Semicolons: Used consistently
- Quotes: Single quotes in TypeScript/JavaScript

**Linting:**
- Tool: ESLint
- TypeScript: Strict mode enabled (`"strict": true`)
- Additional checks: `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`

**TypeScript Configuration:**
- Backend: `module: "NodeNext"`, `moduleResolution: "NodeNext"`, target ES2022
- Frontend: `module: "ESNext"`, `moduleResolution: "bundler"`, target ES2020
- Both use path aliases: `"@/*": ["./src/*"]`

## Import Organization

**Order:**
1. External dependencies (framework/library imports)
2. Internal absolute imports via path alias (`@/`)
3. Relative imports from same module
4. Type imports (using `type` keyword)

**Examples:**

Backend:
```typescript
import type { FastifyRequest, FastifyReply } from 'fastify';
import { CompanyService } from './company.service.js';
import { createCompanySchema, type CreateCompanyInput } from './company.schema.js';
import { success, created, badRequest } from '../../utils/response.js';
```

Frontend:
```typescript
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { AuthLayout } from '@/components/auth/AuthLayout'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/store/auth'
```

**Module Extensions:**
- Backend: Always use `.js` extension in imports (ES modules requirement)
- Frontend: No extensions in imports

## Error Handling

**Strategy:** Class-based custom errors extending base `AppError` class

**Backend Error Classes:**
- `AppError` - Base class with `code`, `statusCode`, `details` properties
- `NotFoundError` - 404 errors
- `UnauthorizedError` - 401 errors
- `ForbiddenError` - 403 errors
- `ValidationError` - 400 errors with optional details
- `BadRequestError` - 400 errors for business logic violations
- `ConflictError` - 409 errors for duplicate resources

**Error Location:** `backend/src/utils/errors.ts`

**Usage Pattern:**
```typescript
if (!pipeline) {
  throw new NotFoundError('Pipeline', id);
}

if (dealsCount > 0) {
  throw new BadRequestError(
    `Cannot delete pipeline with ${dealsCount} deal(s).`
  );
}
```

**Frontend Error Handling:**
- Axios errors caught in try/catch blocks
- User feedback via `toast.error()` from sonner library
- Enhanced handling via `enhanceAxiosError()` in `frontend/src/lib/api-errors.ts`

**Response Helpers:** `backend/src/utils/response.ts`
- `success(reply, data, statusCode?)` - Generic success response
- `created(reply, data)` - 201 response for resource creation
- `paginated(reply, data, meta)` - Paginated list responses
- `badRequest(reply, message, details?)` - 400 response

## Logging

**Framework:** Pino (structured JSON logging)

**Location:** `backend/src/utils/logger.ts`

**Configuration:**
- Development: `pino-pretty` for human-readable output
- Production: Structured JSON logs
- Sensitive field redaction: passwords, tokens, auth headers

**Patterns:**
```typescript
import { logger } from '../utils/logger.js';

logger.info({ userId }, 'User logged in');
logger.error({ err }, 'Failed to process request');
```

## Comments

**When to Comment:**
- JSDoc for public API functions
- Complex business logic that isn't self-explanatory
- Workarounds or non-obvious solutions

**JSDoc Format:**
```typescript
/**
 * Format a number as a currency string.
 *
 * @param amount - The numeric amount to format
 * @param currency - The currency code (default: 'ZAR')
 * @returns Formatted currency string (e.g., "R 1,234.56")
 *
 * @example
 * formatCurrency(1234.56) // "R 1,234.56"
 */
export function formatCurrency(amount: number, currency = 'ZAR'): string
```

## Function Design

**Size:**
- Controllers: 10-30 lines (validation and delegation)
- Services: Can be 50+ lines for complex operations
- Utilities: Single-purpose, typically under 30 lines

**Parameters:**
- Backend controllers: `(request: FastifyRequest, reply: FastifyReply)`
- Use TypeScript generics: `FastifyRequest<{ Params: { id: string } }>`
- Options objects for multiple optional parameters

**Validation:**
- Input validation via Zod schemas using `safeParse()`
- Pattern: Parse, check success, return error if failed, use parsed data

```typescript
const parseResult = createCompanySchema.safeParse(request.body);
if (!parseResult.success) {
  return badRequest(reply, 'Validation failed', parseResult.error.format());
}
const company = await this.companyService.create(request, parseResult.data);
```

## Module Design

**Backend Module Structure:**
```
modules/
  companies/
    company.controller.ts   # Route handlers
    company.service.ts      # Business logic
    company.routes.ts       # Route definitions
    company.schema.ts       # Zod schemas + types
```

**Exports:**
- Named exports preferred over default exports (except React components)

**Separation of Concerns:**
- `.controller.ts` - HTTP request/response handling, validation
- `.service.ts` - Business logic, database operations
- `.schema.ts` - Data validation schemas and TypeScript types
- `.routes.ts` - Route registration and middleware application

---

*Convention analysis: 2026-01-16*
