# Production Best Practices Guide

This document outlines the production best practices for Zorah CRM, based on 2025-2026 industry standards. All contributors should follow these guidelines to ensure the application remains maintainable, scalable, and production-ready.

---

## Table of Contents

1. [Current Production Readiness Status](#current-production-readiness-status)
2. [Backend Best Practices](#backend-best-practices)
3. [Frontend Best Practices](#frontend-best-practices)
4. [Database Best Practices](#database-best-practices)
5. [Security Best Practices](#security-best-practices)
6. [Observability & Monitoring](#observability--monitoring)
7. [Testing Requirements](#testing-requirements)
8. [CI/CD & Deployment](#cicd--deployment)
9. [Performance Optimization](#performance-optimization)
10. [Implementation Roadmap](#implementation-roadmap)

---

## Current Production Readiness Status

| Component | Status | Score | Notes |
|-----------|--------|-------|-------|
| Backend Fundamentals | READY | 9/10 | Compression, logging, error handling complete |
| Observability | EXCELLENT | 9.5/10 | OpenTelemetry, Prometheus, Sentry integrated |
| Frontend | READY | 8.5/10 | Code splitting, error boundaries, lazy loading |
| Testing | GOOD | 7/10 | Unit tests exist, E2E testing needed |
| CI/CD | GOOD | 7.5/10 | Tests run, deployment automation needed |
| Infrastructure | PARTIAL | 6.5/10 | Docker ready, K8s manifests needed |

**Overall Score: 7.8/10 (GOOD)**

---

## Backend Best Practices

### Node.js & Fastify

#### Environment Configuration
```typescript
// ALWAYS set NODE_ENV in production
NODE_ENV=production

// Use Node.js LTS (v24 recommended for 2026)
// Validate all env vars with Zod schema (see /backend/src/config/env.ts)
```

#### Rate Limiting (CRITICAL)

**Current State:** Partial - only specific routes protected.

**Required Implementation:**
```typescript
// Global rate limiting configuration
// File: /backend/src/middleware/rateLimit.ts

import rateLimit from '@fastify/rate-limit'

// Global API rate limit
const globalRateLimit = {
  max: 100,           // requests per window
  timeWindow: '1 minute',
  keyGenerator: (request) => {
    // Prefer user ID over IP for authenticated routes
    return request.user?.id || request.ip
  },
  errorResponseBuilder: (request, context) => ({
    statusCode: 429,
    error: 'Too Many Requests',
    message: `Rate limit exceeded. Try again in ${Math.ceil(context.ttl / 1000)} seconds.`,
    retryAfter: Math.ceil(context.ttl / 1000)
  })
}

// Stricter limits for sensitive endpoints
const authRateLimit = {
  max: 5,
  timeWindow: '15 minutes',
  keyGenerator: (request) => request.ip
}

// Per-tenant limits (for multi-tenant isolation)
const tenantRateLimit = {
  max: 1000,
  timeWindow: '1 minute',
  keyGenerator: (request) => request.tenantId
}
```

#### Request Timeouts
```typescript
// File: /backend/src/app.ts

// Add explicit timeout configuration
fastify.server.setTimeout(30000) // 30 seconds

// Per-route timeout for long operations
fastify.register(async (instance) => {
  instance.addHook('onRequest', async (request, reply) => {
    reply.raw.setTimeout(120000) // 2 minutes for exports
  })
}, { prefix: '/api/exports' })
```

#### Graceful Shutdown
```typescript
// Already implemented in /backend/src/app.ts
// Ensure these signals are handled:
// - SIGTERM (container orchestration)
// - SIGINT (ctrl+c)
// - uncaughtException
// - unhandledRejection
```

#### Circuit Breaker for External Services
```typescript
// File: /backend/src/lib/circuitBreaker.ts

import CircuitBreaker from 'opossum'

const circuitBreakerOptions = {
  timeout: 10000,      // 10 second timeout
  errorThresholdPercentage: 50,
  resetTimeout: 30000  // 30 seconds before retry
}

// Usage for external APIs (Chatwoot, Google, AWS)
export function createCircuitBreaker<T>(fn: () => Promise<T>): CircuitBreaker {
  const breaker = new CircuitBreaker(fn, circuitBreakerOptions)

  breaker.on('open', () => logger.warn('Circuit breaker opened'))
  breaker.on('halfOpen', () => logger.info('Circuit breaker half-open'))
  breaker.on('close', () => logger.info('Circuit breaker closed'))

  return breaker
}
```

### Logging Standards

**Current Implementation:** Pino with structured JSON logging (EXCELLENT)

```typescript
// Follow these patterns for all logging:

// 1. Always include correlation ID
logger.info({ correlationId, userId, action: 'user.login' }, 'User logged in')

// 2. Use appropriate log levels
logger.trace()  // Verbose debugging (disabled in prod)
logger.debug()  // Development debugging
logger.info()   // Normal operations
logger.warn()   // Recoverable issues
logger.error()  // Errors requiring attention
logger.fatal()  // Application crash

// 3. Never log sensitive data (already redacted in config)
// - passwords, tokens, auth headers, credit cards

// 4. Include context for debugging
logger.error({
  err,
  userId,
  action: 'payment.process',
  paymentId
}, 'Payment processing failed')
```

### Process Management

**For Production Deployment:**
```bash
# Option 1: PM2 (recommended for VMs)
pm2 start ecosystem.config.js --env production

# Option 2: Docker (recommended for containers)
# Already configured with health checks

# Option 3: Kubernetes (recommended for scale)
# See /k8s/deployment.yaml (to be created)
```

---

## Frontend Best Practices

### Performance Optimization

#### Code Splitting (Already Implemented)
```typescript
// All routes should use lazy loading except critical paths
// Critical (eager): Login, Register, Dashboard
// Lazy: Everything else

// Example:
const Settings = lazy(() => import('@/pages/Settings'))
const Reports = lazy(() => import('@/pages/Reports'))

// With Suspense wrapper
<Suspense fallback={<PageLoader />}>
  <Settings />
</Suspense>
```

#### Bundle Optimization (vite.config.ts)
```typescript
// Current manual chunks configuration is GOOD
// Vendor splits: react, radix, data, forms, dnd, date, icons, tiptap

// Additional optimizations to consider:
build: {
  rollupOptions: {
    output: {
      manualChunks: {
        // Current chunks...

        // Add feature-based splitting for large features
        'feature-inbox': [/src\/components\/inbox/],
        'feature-deals': [/src\/components\/deals/],
      }
    }
  },
  // Target modern browsers only
  target: 'es2020',
  // Enable minification
  minify: 'esbuild',
  // Source maps for error tracking
  sourcemap: true
}
```

#### Avoiding Common Performance Issues
```typescript
// 1. Avoid barrel file imports for large libraries
// BAD:
import { Button, Input, Select } from '@/components/ui'

// GOOD:
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

// 2. Memoize expensive computations
const expensiveValue = useMemo(() => computeExpensive(data), [data])

// 3. Memoize callbacks passed to child components
const handleClick = useCallback(() => {
  // handler logic
}, [dependencies])

// 4. Use React.memo for pure presentational components
const Card = memo(function Card({ title, children }) {
  return <div>{title}{children}</div>
})
```

### State Management

#### Zustand Best Practices
```typescript
// File: /frontend/src/store/example.ts

import { create } from 'zustand'
import { devtools, persist } from 'zustand/middleware'

interface ExampleState {
  items: Item[]
  addItem: (item: Item) => void
  removeItem: (id: string) => void
}

export const useExampleStore = create<ExampleState>()(
  devtools(
    persist(
      (set) => ({
        items: [],
        addItem: (item) => set((state) => ({
          items: [...state.items, item]
        })),
        removeItem: (id) => set((state) => ({
          items: state.items.filter(i => i.id !== id)
        })),
      }),
      {
        name: 'example-storage',
        // Disable in production to avoid devtools overhead
        enabled: process.env.NODE_ENV !== 'production'
      }
    )
  )
)
```

#### React Query Best Practices
```typescript
// 1. Configure appropriate stale times
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,  // 5 minutes
      gcTime: 1000 * 60 * 30,    // 30 minutes (formerly cacheTime)
      retry: 3,
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
    },
  },
})

// 2. Use query key factories consistently
export const contactKeys = {
  all: ['contacts'] as const,
  lists: () => [...contactKeys.all, 'list'] as const,
  list: (filters: ContactFilters) => [...contactKeys.lists(), filters] as const,
  details: () => [...contactKeys.all, 'detail'] as const,
  detail: (id: string) => [...contactKeys.details(), id] as const,
}

// 3. Invalidate efficiently
queryClient.invalidateQueries({ queryKey: contactKeys.lists() })

// 4. Use optimistic updates for better UX
useMutation({
  mutationFn: updateContact,
  onMutate: async (newContact) => {
    await queryClient.cancelQueries({ queryKey: contactKeys.detail(newContact.id) })
    const previous = queryClient.getQueryData(contactKeys.detail(newContact.id))
    queryClient.setQueryData(contactKeys.detail(newContact.id), newContact)
    return { previous }
  },
  onError: (err, newContact, context) => {
    queryClient.setQueryData(contactKeys.detail(newContact.id), context?.previous)
  },
  onSettled: () => {
    queryClient.invalidateQueries({ queryKey: contactKeys.lists() })
  },
})
```

### Error Handling

```typescript
// 1. Use ErrorBoundary for React errors (already implemented)
<ErrorBoundary fallback={<ErrorPage />}>
  <App />
</ErrorBoundary>

// 2. Handle API errors consistently
// File: /frontend/src/lib/api.ts
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Log to Sentry
    Sentry.captureException(error)

    // Handle specific error codes
    if (error.response?.status === 401) {
      // Redirect to login
    }
    if (error.response?.status === 429) {
      // Show rate limit message
    }

    return Promise.reject(error)
  }
)

// 3. Show user-friendly error messages
const { error } = useQuery(...)
if (error) {
  return <ErrorState
    message={getErrorMessage(error)}
    onRetry={() => refetch()}
  />
}
```

---

## Database Best Practices

### Prisma Configuration

#### Singleton Pattern (Already Implemented)
```typescript
// File: /backend/src/config/database.ts
// CORRECT - prevents multiple instances during hot reload

import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient }

export const prisma = globalForPrisma.prisma ?? new PrismaClient({
  log: process.env.NODE_ENV === 'development'
    ? ['query', 'error', 'warn']
    : ['error'],
})

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma
}
```

#### Connection Pooling
```typescript
// Connection string with pooling parameters
DATABASE_URL="postgresql://user:pass@host:5432/db?connection_limit=20&pool_timeout=10"

// For Supabase with PgBouncer (transaction mode)
DATABASE_URL="postgresql://...?pgbouncer=true&connection_limit=10"

// Pool sizing formula:
// max_connections = (database_max_connections × 0.8) / number_of_app_instances
// Example: (100 × 0.8) / 4 instances = 20 connections per instance
```

#### Query Optimization
```typescript
// 1. Always select only needed fields
const users = await prisma.user.findMany({
  select: {
    id: true,
    email: true,
    firstName: true,
    // Don't select password, large text fields unless needed
  }
})

// 2. Use pagination for large datasets
const contacts = await prisma.contact.findMany({
  take: 50,
  skip: (page - 1) * 50,
  orderBy: { createdAt: 'desc' }
})

// 3. Create indexes for frequently queried fields
// In schema.prisma:
model Contact {
  @@index([tenantId, email])
  @@index([tenantId, createdAt])
  @@index([tenantId, lastName, firstName])
}

// 4. Use transactions for related operations
await prisma.$transaction([
  prisma.deal.update({ ... }),
  prisma.activity.create({ ... }),
  prisma.contact.update({ ... }),
])
```

#### Migration Best Practices
```bash
# Development: create and apply migrations
npx prisma migrate dev --name descriptive_name

# Production: ONLY apply migrations (never create)
npx prisma migrate deploy

# NEVER modify the database schema directly in production
```

---

## Security Best Practices

### Authentication (JWT)

```typescript
// 1. Use secure algorithms (ES256 or RS256)
// 2. Short-lived access tokens (15 minutes)
// 3. Long-lived refresh tokens (7 days)
// 4. Rotate refresh tokens on use

const accessToken = jwt.sign(payload, privateKey, {
  algorithm: 'ES256',
  expiresIn: '15m',
  issuer: 'zorah-crm',
  audience: 'zorah-crm-api'
})

// 5. Store tokens securely
// - Access token: Memory only (not localStorage)
// - Refresh token: HTTP-only, Secure, SameSite=Strict cookie
```

### Input Validation

```typescript
// 1. Validate ALL inputs with Zod
const createContactSchema = z.object({
  email: z.string().email(),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  phone: z.string().regex(/^\+?[1-9]\d{1,14}$/).optional(),
})

// 2. Sanitize HTML content
import DOMPurify from 'dompurify'
const cleanHtml = DOMPurify.sanitize(userInput)

// 3. Parameterize all database queries (Prisma does this automatically)
// NEVER use string interpolation for SQL
```

### Security Headers (Already Implemented)

```typescript
// helmet.js configuration in /backend/src/app.ts
// - HSTS (1 year, preload)
// - X-Frame-Options: DENY
// - X-Content-Type-Options: nosniff
// - CSP with strict directives
```

---

## Observability & Monitoring

### Current Implementation (EXCELLENT)

| Tool | Purpose | Status |
|------|---------|--------|
| OpenTelemetry | Distributed tracing | Implemented |
| Prometheus | Metrics collection | Implemented |
| Pino | Structured logging | Implemented |
| Sentry | Error tracking | Implemented |

### Adding New Metrics

```typescript
// File: /backend/src/observability/metrics.ts

import { Counter, Histogram } from 'prom-client'

// Business metrics example
export const dealsCreatedCounter = new Counter({
  name: 'deals_created_total',
  help: 'Total number of deals created',
  labelNames: ['tenant_id', 'branch_id', 'source']
})

// Usage:
dealsCreatedCounter.inc({
  tenant_id: tenantId,
  branch_id: branchId,
  source: 'web'
})
```

### Health Checks (Already Implemented)

```
GET /health         - Liveness probe
GET /ready          - Readiness probe (DB + Redis)
GET /health/startup - Startup probe
GET /health/ws      - WebSocket health
```

---

## Testing Requirements

### Unit Tests

```typescript
// Coverage thresholds (enforced in CI):
// Backend: 70% (statements, branches, functions, lines)
// Frontend: 60% (statements, branches, functions, lines)

// Test file naming: *.test.ts or *.spec.ts
// Location: Adjacent to source file or in __tests__ folder
```

### Integration Tests

```typescript
// Use Testcontainers for database tests
// File: /backend/src/__tests__/integration/contacts.test.ts

import { PostgreSqlContainer } from '@testcontainers/postgresql'

describe('Contacts API', () => {
  let container: StartedPostgreSqlContainer

  beforeAll(async () => {
    container = await new PostgreSqlContainer().start()
    // Run migrations, seed data
  })

  afterAll(async () => {
    await container.stop()
  })

  it('should create a contact', async () => {
    // Test implementation
  })
})
```

### E2E Tests (TO BE IMPLEMENTED)

```typescript
// Use Playwright for E2E tests
// File: /e2e/auth.spec.ts

import { test, expect } from '@playwright/test'

test('user can login', async ({ page }) => {
  await page.goto('/login')
  await page.fill('[name="email"]', 'test@example.com')
  await page.fill('[name="password"]', 'password123')
  await page.click('button[type="submit"]')
  await expect(page).toHaveURL('/dashboard')
})
```

### Performance Tests (TO BE IMPLEMENTED)

```javascript
// Use k6 for load testing
// File: /k6/load-test.js

import http from 'k6/http'
import { check, sleep } from 'k6'

export const options = {
  stages: [
    { duration: '2m', target: 100 },  // Ramp up
    { duration: '5m', target: 100 },  // Steady
    { duration: '2m', target: 0 },    // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],  // 95% under 500ms
    http_req_failed: ['rate<0.01'],    // <1% failure rate
  },
}

export default function () {
  const res = http.get('https://api.example.com/contacts')
  check(res, { 'status is 200': (r) => r.status === 200 })
  sleep(1)
}
```

---

## CI/CD & Deployment

### GitHub Actions Workflows

```yaml
# .github/workflows/ci.yml
name: CI

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Lint
        run: npm run lint

      - name: Type check
        run: npm run typecheck

      - name: Test
        run: npm test -- --coverage

      - name: Build
        run: npm run build

      - name: Security scan
        uses: snyk/actions/node@master
        env:
          SNYK_TOKEN: ${{ secrets.SNYK_TOKEN }}

  e2e:
    runs-on: ubuntu-latest
    needs: test
    steps:
      - uses: actions/checkout@v4
      - name: Run E2E tests
        run: npx playwright test

  deploy-staging:
    runs-on: ubuntu-latest
    needs: [test, e2e]
    if: github.ref == 'refs/heads/develop'
    steps:
      - name: Deploy to staging
        # Deployment steps
```

### Zero-Downtime Deployment

```yaml
# Kubernetes rolling update strategy
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0

  # Health checks for deployment
  containers:
    - name: api
      livenessProbe:
        httpGet:
          path: /health
          port: 3000
        initialDelaySeconds: 10
        periodSeconds: 10
      readinessProbe:
        httpGet:
          path: /ready
          port: 3000
        initialDelaySeconds: 5
        periodSeconds: 5
```

---

## Performance Optimization

### Backend Optimization Checklist

- [ ] Enable gzip compression (DONE)
- [ ] Use connection pooling (DONE via Supabase)
- [ ] Implement caching (Redis for sessions, API responses)
- [ ] Add database indexes for query patterns
- [ ] Use pagination for list endpoints
- [ ] Implement rate limiting (PARTIAL)
- [ ] Add request timeouts (TODO)

### Frontend Optimization Checklist

- [ ] Code splitting with React.lazy (DONE)
- [ ] Vendor chunk splitting (DONE)
- [ ] Image optimization (WebP format)
- [ ] Font optimization (preload critical fonts)
- [ ] Reduce bundle size (analyze with visualizer)
- [ ] Implement virtual scrolling for long lists
- [ ] Add service worker for offline support (TODO)

---

## Implementation Roadmap

### Phase 1: Critical Security & Stability (Week 1-2)

| Task | Priority | Effort | Status |
|------|----------|--------|--------|
| Add global API rate limiting | CRITICAL | 2h | TODO |
| Add request timeout configuration | CRITICAL | 1h | TODO |
| Add circuit breaker for external APIs | HIGH | 4h | TODO |
| Document environment variables | HIGH | 2h | TODO |

### Phase 2: Testing & Quality (Week 3-4)

| Task | Priority | Effort | Status |
|------|----------|--------|--------|
| Set up Playwright for E2E tests | HIGH | 8h | TODO |
| Add E2E tests for auth flow | HIGH | 4h | TODO |
| Add E2E tests for core CRM features | HIGH | 8h | TODO |
| Add security scanning to CI (Snyk) | HIGH | 2h | TODO |

### Phase 3: Infrastructure & Deployment (Week 5-6)

| Task | Priority | Effort | Status |
|------|----------|--------|--------|
| Create Kubernetes manifests | HIGH | 8h | TODO |
| Add staging deployment workflow | HIGH | 4h | TODO |
| Add production deployment workflow | HIGH | 4h | TODO |
| Create deployment runbook | MEDIUM | 4h | TODO |

### Phase 4: Performance & Scale (Week 7-8)

| Task | Priority | Effort | Status |
|------|----------|--------|--------|
| Set up k6 load testing | MEDIUM | 4h | TODO |
| Add performance regression tests | MEDIUM | 4h | TODO |
| Implement Redis caching layer | MEDIUM | 8h | TODO |
| Add Web Vitals monitoring | MEDIUM | 2h | TODO |

### Phase 5: Advanced Features (Week 9+)

| Task | Priority | Effort | Status |
|------|----------|--------|--------|
| Add service worker for PWA | LOW | 8h | TODO |
| Implement feature flags system | LOW | 8h | TODO |
| Add A/B testing infrastructure | LOW | 8h | TODO |
| Multi-region deployment setup | LOW | 16h | TODO |

---

## References

- [Express.js Production Best Practices](https://expressjs.com/en/advanced/best-practice-performance.html)
- [React Performance Optimization](https://react.dev/learn/render-and-commit)
- [Prisma Production Checklist](https://www.prisma.io/docs/guides/deployment/deploy-database-changes-with-prisma-migrate)
- [PostgreSQL Best Practices](https://www.instaclustr.com/education/postgresql/top-10-postgresql-best-practices-for-2025/)
- [OpenTelemetry Documentation](https://opentelemetry.io/docs/)
- [Kubernetes Deployment Strategies](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)

---

*Last Updated: February 2026*
*Maintainer: Development Team*
