# Testing

**Analysis Date:** 2026-01-16

## Test Framework

**Backend:**
- Framework: Vitest 4.0.16
- Coverage: @vitest/coverage-v8
- Config: `backend/vitest.config.ts`
- Scripts:
  - `npm test` - Run tests
  - `npm run test:watch` - Watch mode
  - `npm run test:coverage` - With coverage report

**Frontend:**
- No testing framework configured
- Vitest config exists but no test files found

## Test File Organization

**Structure:**
```
backend/
├── tests/
│   ├── unit/
│   │   ├── encryption.test.ts
│   │   ├── tenant-isolation.test.ts
│   │   └── quotes/
│   │       └── configured-package-pattern.test.ts
│   └── integration/
│       └── chatwoot-api.test.ts
```

**Naming:**
- Test files: `*.test.ts` suffix
- Location: `backend/tests/` directory (not co-located with source)

## Test Structure

**Pattern:** Vitest with describe/it blocks

```typescript
import { describe, it, expect, beforeEach } from 'vitest';

describe('FeatureName', () => {
  beforeEach(() => {
    // Setup
  });

  it('should do something', () => {
    expect(result).toBe(expected);
  });

  it('should handle edge case', () => {
    expect(() => fn()).toThrow(ExpectedError);
  });
});
```

## Mocking

**Approach:** Direct function testing where possible

**Database Mocking:** Not extensively used - tests may use actual database

**External Services:** Mock via dependency injection or module mocking

## Coverage

**Tool:** Vitest with @vitest/coverage-v8

**Run:** `npm run test:coverage`

**Current Coverage:** Low - only a few test files exist

**Target:** 70%+ on services (recommended)

## Test Types

**Unit Tests:**
- Location: `backend/tests/unit/`
- Purpose: Test individual functions/services in isolation
- Examples: `encryption.test.ts`, `tenant-isolation.test.ts`

**Integration Tests:**
- Location: `backend/tests/integration/`
- Purpose: Test API endpoints and external integrations
- Examples: `chatwoot-api.test.ts`

**E2E Tests:**
- None configured

## Common Patterns

**Async Testing:**
```typescript
it('should async operation', async () => {
  const result = await someAsyncFunction();
  expect(result).toBeDefined();
});
```

**Error Testing:**
```typescript
it('should throw on invalid input', () => {
  expect(() => validateInput(null)).toThrow('Invalid input');
});
```

**Parameterized Tests:**
```typescript
describe.each([
  { input: 'a', expected: 'A' },
  { input: 'b', expected: 'B' },
])('transform($input)', ({ input, expected }) => {
  it(`returns ${expected}`, () => {
    expect(transform(input)).toBe(expected);
  });
});
```

## Running Tests

**Commands:**
```bash
# Run all tests
cd backend && npm test

# Watch mode
cd backend && npm run test:watch

# With coverage
cd backend && npm run test:coverage

# Specific file
cd backend && npx vitest run tests/unit/encryption.test.ts
```

## Test Coverage Gaps

**Critical Gaps:**
- Core CRM modules (contacts, companies, deals) - No tests
- Invoice system - No tests
- Frontend components - No tests
- Background jobs - No tests
- Security/auth flows - Limited tests

**Existing Coverage:**
- Encryption utilities
- Tenant isolation
- Configured package pricing patterns
- Chatwoot API integration

## Recommendations

1. **Add CI/CD integration** - Run tests on every PR
2. **Add service unit tests** - Cover core business logic
3. **Add API integration tests** - Test endpoint contracts
4. **Add frontend tests** - Critical user journeys (auth, deals, quotes)
5. **Set coverage thresholds** - Enforce minimum coverage

---

*Testing analysis: 2026-01-16*
