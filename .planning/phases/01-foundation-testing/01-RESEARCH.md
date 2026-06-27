# Phase 1: Foundation & Testing Infrastructure - Research

**Researched:** 2026-01-16
**Domain:** Testing infrastructure for Fastify + Prisma + Socket.IO + Multi-tenant SaaS
**Confidence:** HIGH

## Summary

Testing a Fastify + Prisma + Socket.IO multi-tenant SaaS application requires a specific stack and patterns that differ from typical Node.js testing. The standard approach combines Vitest for test execution, Fastify's built-in `.inject()` for route testing, Testcontainers for real database isolation, factory libraries for test data, and careful multi-tenant context management.

**Key insight:** Multi-tenant isolation is NOT just a database pattern - it must be enforced at the test level through explicit tenant context in every test case. The biggest risk is tests that accidentally pass when run individually but leak data between tenants when run in parallel.

**Primary recommendation:** Use Vitest with Fastify's `.inject()` for unit/integration tests, Testcontainers with Prisma for database isolation, Fishery for type-safe test data factories, and GitHub Actions with coverage reporting. Test multi-tenant isolation explicitly by running parallel tests with different tenant contexts.

## Standard Stack

The established libraries/tools for testing this stack:

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Vitest | 4.0+ | Test runner and framework | Next-gen testing powered by Vite, unified config, native ESM and TypeScript support, faster than Jest |
| @vitest/coverage-v8 | 4.0+ | Code coverage | V8-based coverage with Istanbul-level accuracy (since 3.2.0), faster than Istanbul |
| Testcontainers | 10.0+ | PostgreSQL containers | Real database isolation per test suite, no mocking, production-like environment |
| Fishery | 2.2+ | Test data factories | TypeScript-first, type-safe factories, no ORM coupling, from thoughtbot (factory_bot creators) |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| vitest-mock-extended | Latest | Deep Prisma Client mocking | Unit tests that need to mock database calls |
| socket.io-mock-ts | Latest | Socket.IO testing | Unit tests for WebSocket events (integration tests use real Socket.IO) |
| @testcontainers/postgresql | 10.0+ | PostgreSQL module | Integration tests requiring real database |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Vitest | Jest | Jest is slower, requires more config, but has larger ecosystem |
| Testcontainers | Docker Compose manually | Manual setup is brittle, requires developers to manage containers |
| Fishery | factory.ts | factory.ts has async pipelines but less TypeScript inference |
| Fastify .inject() | SuperTest | SuperTest requires fastify.server, can have behavioral differences, extra dependency |

**Installation:**
```bash
npm install -D vitest @vitest/coverage-v8 vitest-mock-extended @testcontainers/postgresql fishery
npm install -D @types/node  # Ensure TypeScript support
```

## Architecture Patterns

### Recommended Project Structure
```
backend/
├── src/
│   └── modules/
│       └── inbox/
│           ├── inbox.service.ts
│           ├── inbox.routes.ts
│           └── __tests__/          # Co-located tests
│               ├── inbox.service.test.ts
│               └── inbox.routes.test.ts
├── tests/
│   ├── setup.ts                    # Global test setup
│   ├── helpers/
│   │   ├── test-server.ts          # Fastify test instance factory
│   │   ├── test-database.ts        # Testcontainers setup
│   │   └── tenant-context.ts       # Multi-tenant test utilities
│   ├── factories/
│   │   ├── user.factory.ts
│   │   ├── tenant.factory.ts
│   │   ├── conversation.factory.ts
│   │   └── message.factory.ts
│   ├── unit/                       # Isolated business logic
│   │   ├── encryption.test.ts
│   │   └── tenant-isolation.test.ts
│   └── integration/                # Database + routes
│       ├── inbox.integration.test.ts
│       └── socket.integration.test.ts
└── vitest.config.ts
```

### Pattern 1: Testing Fastify Routes with .inject()

**What:** Use Fastify's built-in `.inject()` method to test HTTP routes without starting a real server
**When to use:** All route testing (unit and integration)
**Source:** [Fastify Official Testing Guide](https://fastify.dev/docs/latest/Guides/Testing/)

**Example:**
```typescript
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildTestServer } from '../helpers/test-server';

describe('Inbox Routes', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildTestServer();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /inbox/conversations returns conversations for tenant', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/inbox/conversations',
      headers: {
        authorization: 'Bearer <tenant-jwt>',
      },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toHaveProperty('conversations');
  });
});
```

**Key points:**
- `.inject()` ensures all plugins are booted before testing
- Supports method, url, query, payload, headers, cookies parameters
- Can be chained by omitting callback
- Use `beforeAll`/`afterAll` to create/close server once per suite
- Always call `app.close()` to clean up connections

### Pattern 2: Multi-Tenant Test Isolation

**What:** Explicitly test tenant isolation by running parallel tests with different tenant contexts
**When to use:** Any test involving tenant-scoped data
**Source:** [AWS SaaS Lens - Multi-tenant Testing](https://wa.aws.amazon.com/saas.question.REL_3.en.html)

**Example:**
```typescript
import { describe, it, expect } from 'vitest';
import { createTenantContext } from '../helpers/tenant-context';
import { conversationFactory } from '../factories/conversation.factory';

describe('Tenant Isolation', () => {
  it('should isolate conversations by tenant', async () => {
    const tenant1 = await createTenantContext('tenant-1');
    const tenant2 = await createTenantContext('tenant-2');

    // Create data for tenant 1
    await conversationFactory.create({ tenantId: tenant1.id });
    await conversationFactory.create({ tenantId: tenant1.id });

    // Create data for tenant 2
    await conversationFactory.create({ tenantId: tenant2.id });

    // Query as tenant 1
    const tenant1Conversations = await getConversations(tenant1.id);
    expect(tenant1Conversations).toHaveLength(2);

    // Query as tenant 2
    const tenant2Conversations = await getConversations(tenant2.id);
    expect(tenant2Conversations).toHaveLength(1);

    // Verify no cross-contamination
    expect(tenant1Conversations[0].tenantId).toBe(tenant1.id);
    expect(tenant2Conversations[0].tenantId).toBe(tenant2.id);
  });

  it('should prevent tenant context injection attacks', async () => {
    const tenant1 = await createTenantContext('tenant-1');
    const tenant2 = await createTenantContext('tenant-2');

    const conversation = await conversationFactory.create({ tenantId: tenant1.id });

    // Attempt to access tenant1's conversation with tenant2's context
    await expect(
      getConversation(tenant2.id, conversation.id)
    ).rejects.toThrow('Not found');
  });
});
```

**Key principles from AWS SaaS Lens:**
- Simulate tenant context injection by attempting to change tenant identifier in queries
- Verify shared libraries/frameworks correctly apply tenant isolation
- Test under multi-tenant load to ensure SLAs are maintained
- Create tests that attempt to cross tenant boundaries and verify they're blocked

### Pattern 3: Testcontainers for Database Isolation

**What:** Spin up real PostgreSQL containers for integration tests, ensuring true isolation
**When to use:** Integration tests requiring database, migration testing
**Source:** [Testcontainers Node.js PostgreSQL Module](https://node.testcontainers.org/modules/postgresql/)

**Example:**
```typescript
// tests/helpers/test-database.ts
import { PostgreSqlContainer, StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { PrismaClient } from '@prisma/client';
import { execSync } from 'child_process';

let container: StartedPostgreSqlContainer;
let prisma: PrismaClient;

export async function setupTestDatabase() {
  // Start PostgreSQL container
  container = await new PostgreSqlContainer('postgres:15-alpine')
    .withDatabase('test_db')
    .withUsername('test_user')
    .withPassword('test_password')
    .start();

  // Set DATABASE_URL for Prisma
  process.env.DATABASE_URL = container.getConnectionUri();

  // Run migrations
  execSync('npx prisma migrate deploy', { stdio: 'inherit' });

  // Create Prisma client
  prisma = new PrismaClient();
  await prisma.$connect();

  return prisma;
}

export async function teardownTestDatabase() {
  await prisma.$disconnect();
  await container.stop();
}

export function getPrismaClient() {
  return prisma;
}
```

**Setup in test file:**
```typescript
import { beforeAll, afterAll, beforeEach } from 'vitest';
import { setupTestDatabase, teardownTestDatabase, getPrismaClient } from '../helpers/test-database';

describe('Inbox Integration', () => {
  beforeAll(async () => {
    await setupTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  beforeEach(async () => {
    // Clean database between tests
    const prisma = getPrismaClient();
    await prisma.$transaction([
      prisma.message.deleteMany(),
      prisma.conversation.deleteMany(),
      prisma.inbox.deleteMany(),
    ]);
  });

  // Tests here
});
```

**Why this matters:**
- Tests run against real PostgreSQL, not mocks or SQLite
- Each test suite gets isolated database (can run parallel)
- Teammates don't need to install PostgreSQL locally
- Production-like environment catches migration issues

### Pattern 4: Test Data Factories with Fishery

**What:** Type-safe factories for generating test data with sensible defaults and relationships
**When to use:** Any test requiring database records
**Source:** [Fishery Documentation](https://thoughtbot.com/blog/announcing-fishery-a-javascript-and-typescript-factory-library)

**Example:**
```typescript
// tests/factories/tenant.factory.ts
import { Factory } from 'fishery';
import { Tenant } from '@prisma/client';
import { getPrismaClient } from '../helpers/test-database';

export const tenantFactory = Factory.define<Tenant>(({ sequence }) => ({
  id: `tenant-${sequence}`,
  name: `Tenant ${sequence}`,
  status: 'ACTIVE',
  createdAt: new Date(),
  updatedAt: new Date(),
}));

// tests/factories/conversation.factory.ts
import { Factory } from 'fishery';
import { Conversation } from '@prisma/client';
import { getPrismaClient } from '../helpers/test-database';
import { tenantFactory } from './tenant.factory';

export const conversationFactory = Factory.define<Conversation>(({ sequence, associations }) => ({
  id: `conv-${sequence}`,
  tenantId: associations.tenant?.id || 'default-tenant',
  contactId: `contact-${sequence}`,
  status: 'OPEN',
  createdAt: new Date(),
  updatedAt: new Date(),
}));

// Usage in tests
const tenant = await tenantFactory.create(); // Persists to DB
const conversation = await conversationFactory.create({ tenantId: tenant.id });

// Or with associations
const conversation = await conversationFactory.create({
  associations: { tenant: await tenantFactory.create() },
});
```

**Benefits:**
- TypeScript inference from Prisma types
- Sensible defaults reduce test noise
- Easy to override specific fields
- Supports relationships and associations
- No coupling to Prisma (uses create-or-connect pattern)

### Pattern 5: Testing Socket.IO Events

**What:** Test WebSocket event emission and handling without mocking in integration tests
**When to use:** Integration tests for real-time features, unit tests can mock
**Source:** [Socket.IO Official Testing Guide](https://socket.io/docs/v4/testing/)

**Example:**
```typescript
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { io as ioClient, Socket as ClientSocket } from 'socket.io-client';
import { buildTestServer } from '../helpers/test-server';

describe('Conversation WebSocket Events', () => {
  let app: FastifyInstance;
  let serverAddress: string;
  let clientSocket: ClientSocket;

  beforeAll(async () => {
    app = await buildTestServer();
    await app.listen({ port: 0 }); // Random port
    serverAddress = `http://localhost:${app.server.address().port}`;
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach((done) => {
    clientSocket = ioClient(serverAddress, {
      auth: { token: 'test-jwt-token' },
    });
    clientSocket.on('connect', done);
  });

  afterEach(() => {
    clientSocket.disconnect();
  });

  it('should emit conversation:updated when conversation changes', async () => {
    const promise = new Promise<any>((resolve) => {
      clientSocket.on('conversation:updated', resolve);
    });

    // Trigger update
    await app.inject({
      method: 'PATCH',
      url: '/inbox/conversations/conv-123',
      payload: { status: 'CLOSED' },
      headers: { authorization: 'Bearer test-jwt' },
    });

    const event = await promise;
    expect(event.conversationId).toBe('conv-123');
    expect(event.status).toBe('CLOSED');
  });

  it('should only send events to correct tenant', async () => {
    let tenant1Received = false;
    let tenant2Received = false;

    const client1 = ioClient(serverAddress, { auth: { token: 'tenant-1-jwt' } });
    const client2 = ioClient(serverAddress, { auth: { token: 'tenant-2-jwt' } });

    client1.on('conversation:new', () => { tenant1Received = true; });
    client2.on('conversation:new', () => { tenant2Received = true; });

    // Create conversation for tenant 1
    await createConversation({ tenantId: 'tenant-1' });

    await new Promise(resolve => setTimeout(resolve, 100));

    expect(tenant1Received).toBe(true);
    expect(tenant2Received).toBe(false);

    client1.disconnect();
    client2.disconnect();
  });
});
```

**Helper utility for async events:**
```typescript
function waitFor(socket: Socket, event: string): Promise<any> {
  return new Promise((resolve) => {
    socket.once(event, resolve);
  });
}

// Usage
const data = await waitFor(clientSocket, 'conversation:updated');
```

### Pattern 6: Database Cleanup Strategy

**What:** Clean database state between tests without persisting changes
**When to use:** Every integration test
**Source:** [Test Isolation Best Practices](https://www.thegreenreport.blog/articles/techniques-for-effective-test-data-cleanup-in-cicd/techniques-for-effective-test-data-cleanup-in-cicd.html)

**Recommended approach: `beforeEach` cleanup (not `afterEach`):**
```typescript
import { beforeEach } from 'vitest';
import { getPrismaClient } from '../helpers/test-database';

beforeEach(async () => {
  const prisma = getPrismaClient();

  // Delete in reverse foreign key order
  await prisma.$transaction([
    prisma.message.deleteMany(),
    prisma.conversation.deleteMany(),
    prisma.inbox.deleteMany(),
    prisma.chatwootConnection.deleteMany(),
    prisma.user.deleteMany(),
    prisma.tenant.deleteMany(),
  ]);
});
```

**Why `beforeEach` instead of `afterEach`:**
- If test fails or you stop during debug, cleanup still happens next run
- Ensures clean state at start of each test
- Prevents test pollution from affecting subsequent tests

**Alternative: Transaction Rollback (faster but more complex):**
```typescript
import { beforeEach, afterEach } from 'vitest';
import { getPrismaClient } from '../helpers/test-database';

let testTransaction: any;

beforeEach(async () => {
  const prisma = getPrismaClient();
  // Start transaction that will be rolled back
  testTransaction = await prisma.$transaction(async (tx) => {
    // Never actually commits - keep transaction open
    return tx;
  });
});

afterEach(async () => {
  // Rollback by disconnecting transaction
  await testTransaction.$disconnect();
});
```

**Note:** Transaction rollback is faster but doesn't work with Testcontainers' isolation model. Use `beforeEach` cleanup instead.

### Anti-Patterns to Avoid

- **Testing with SQLite in tests, PostgreSQL in production** - Subtle differences in SQL dialects cause production bugs. Use Testcontainers.
- **Mocking Prisma Client in integration tests** - Defeats the purpose of integration testing. Use real database.
- **Global database seeding without cleanup** - Tests affect each other, causing flaky failures.
- **Running migrations manually in CI** - Testcontainers handles this automatically.
- **Using SuperTest instead of fastify.inject()** - Extra dependency, requires `fastify.server`, behavioral differences reported.
- **Testing multi-tenant isolation only with unit tests** - Must test with real database to catch leaky queries.
- **afterEach cleanup instead of beforeEach** - Fails to clean if test crashes or debugger stops execution.

## Don't Hand-Roll

Problems that look simple but have existing solutions:

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Test data generation | Custom faker wrappers | Fishery | TypeScript-first, handles relationships, no Prisma coupling, battle-tested by thoughtbot |
| Prisma mocking | Manual mock objects | vitest-mock-extended | Deep mocking with type safety, mockDeep() enables method chaining |
| Database isolation | Manual Docker Compose scripts | Testcontainers | Automatic lifecycle, parallel test support, no manual container management |
| HTTP request testing | Custom fetch wrappers | Fastify .inject() | Built-in, no extra deps, ensures plugin boot, official recommendation |
| Socket.IO mocking (unit) | Custom event emitters | socket.io-mock-ts | Tested with Vitest, TypeScript support, handles server/client mocking |
| Migration rollback scripts | Custom SQL scripts | Prisma migrate diff | Official tool, generates correct down migrations, version-aware |
| CI coverage reporting | Custom scripts | Vitest Coverage Report Action | PR comments, threshold enforcement, file-level reports with line links |
| Test environment setup | Custom setup files | Vitest setupFiles config | Official pattern, runs before tests, supports async setup |

**Key insight:** Test infrastructure has hidden complexity. Custom solutions break when running tests in parallel, across different machines, or with CI/CD. Use battle-tested libraries.

## Common Pitfalls

### Pitfall 1: Multi-Tenant Data Leakage in Parallel Tests
**What goes wrong:** Tests pass individually but fail when run in parallel because they share tenant context or database state.

**Why it happens:** Developers test with single tenant in mind, don't consider concurrent execution.

**How to avoid:**
- Always include `tenantId` in test data factories
- Run tests with `--pool=threads --poolOptions.threads.minThreads=2` to catch parallel issues
- Use Testcontainers to give each test suite isolated database
- Create explicit tests that attempt to cross tenant boundaries

**Warning signs:**
- Tests pass in `--no-threads` mode but fail in parallel
- Intermittent failures that disappear when re-run
- "Record not found" errors that shouldn't happen

**Example fix:**
```typescript
// BAD: Assumes global tenant context
it('should list conversations', async () => {
  const conversations = await listConversations(); // Missing tenantId!
  expect(conversations.length).toBeGreaterThan(0);
});

// GOOD: Explicit tenant context
it('should list conversations for tenant', async () => {
  const tenant = await tenantFactory.create();
  await conversationFactory.create({ tenantId: tenant.id });

  const conversations = await listConversations(tenant.id);
  expect(conversations).toHaveLength(1);
  expect(conversations[0].tenantId).toBe(tenant.id);
});
```

### Pitfall 2: Testing Against Wrong Database Engine
**What goes wrong:** Tests pass but production fails due to SQL dialect differences between SQLite (common in tests) and PostgreSQL (production).

**Why it happens:** SQLite is "easier" to set up, developers avoid Docker.

**How to avoid:**
- Use Testcontainers with PostgreSQL in tests
- Never use SQLite for integration tests
- Document that tests require Docker

**Warning signs:**
- JSON operators work in production but fail in tests (or vice versa)
- Date/timestamp handling differs
- Transaction isolation levels behave differently
- Full-text search features missing in tests

### Pitfall 3: Migration Rollback Scripts Not Tested
**What goes wrong:** Database migration fails in production, rollback script doesn't exist or doesn't work, causing downtime.

**Why it happens:** Developers only test "up" migrations, assume rollback "just works".

**How to avoid:**
- Use `prisma migrate diff` to generate down migrations
- Test both up AND down migrations in CI
- Store down migrations alongside up migrations in version control

**Example test:**
```typescript
describe('Migration 20260115_invoice_system', () => {
  it('should apply migration successfully', async () => {
    execSync('npx prisma migrate deploy', { stdio: 'inherit' });
    // Verify schema changes applied
  });

  it('should rollback migration successfully', async () => {
    // Apply migration
    execSync('npx prisma migrate deploy');

    // Rollback
    execSync('npx prisma db execute --file ./prisma/migrations/20260115_invoice_system/down.sql');
    execSync('npx prisma migrate resolve --rolled-back 20260115_invoice_system');

    // Verify schema reverted
    const prisma = getPrismaClient();
    await expect(
      prisma.invoice.findMany()
    ).rejects.toThrow(); // Table should not exist
  });
});
```

**Warning signs:**
- No `down.sql` files in migration folders
- No CI step testing rollback
- "We'll just restore from backup" mentality

### Pitfall 4: Socket.IO Tests Don't Check Tenant Isolation
**What goes wrong:** WebSocket events broadcast to wrong tenants, leaking sensitive data in real-time.

**Why it happens:** Socket.IO makes broadcasting easy, developers forget to filter by tenant.

**How to avoid:**
- Test that events only reach intended tenant's sockets
- Use Socket.IO rooms namespaced by tenantId
- Create tests with multiple connected clients from different tenants

**Example:**
```typescript
it('should only broadcast to tenant room', async () => {
  const tenant1Client = ioClient(serverAddress, { auth: { token: tenant1JWT } });
  const tenant2Client = ioClient(serverAddress, { auth: { token: tenant2JWT } });

  let tenant1Received = null;
  let tenant2Received = null;

  tenant1Client.on('conversation:new', (data) => { tenant1Received = data; });
  tenant2Client.on('conversation:new', (data) => { tenant2Received = data; });

  // Create conversation for tenant 1
  io.to(`tenant:${tenant1.id}`).emit('conversation:new', { id: 'conv-123' });

  await new Promise(resolve => setTimeout(resolve, 100));

  expect(tenant1Received).toBeTruthy();
  expect(tenant2Received).toBeNull(); // Should NOT receive
});
```

### Pitfall 5: Vitest Configuration Not Split for Monorepo
**What goes wrong:** Frontend tests require jsdom environment, backend tests require node environment, single config can't satisfy both.

**Why it happens:** Monorepo shares single vitest.config.ts, environment must be global.

**How to avoid:**
- Use Vitest "projects" feature (workspace is deprecated in 3.2+)
- Separate configs for frontend and backend
- Root config imports both

**Example:**
```typescript
// vitest.config.ts (root)
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      './backend/vitest.config.ts',
      './frontend/vitest.config.ts',
    ],
  },
});

// backend/vitest.config.ts
import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
  },
});

// frontend/vitest.config.ts
import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.tsx', 'src/**/*.test.ts'],
  },
});
```

**Warning signs:**
- Tests require `// @vitest-environment jsdom` comment
- Segfaults with Prisma when running all tests
- Frontend tests fail with "document is not defined"
- Backend tests fail with "localStorage is not defined"

### Pitfall 6: Coverage Thresholds Set Too Low
**What goes wrong:** Coverage gradually degrades because thresholds don't enforce quality.

**Why it happens:** Team sets 50% threshold "to start", never raises it.

**How to avoid:**
- Start with current coverage, use `autoUpdate: true` to ratchet up
- Set per-file thresholds for critical modules (authentication, multi-tenancy)
- Fail CI on coverage decrease

**Example:**
```typescript
// vitest.config.ts
export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 75,
        statements: 80,
        autoUpdate: true, // Auto-raises thresholds when coverage improves

        // Critical modules require higher coverage
        'src/modules/auth/**': {
          lines: 95,
          functions: 95,
          branches: 90,
        },
        'src/modules/chatwoot/**/*.service.ts': {
          lines: 90,
          functions: 90,
        },
      },
    },
  },
});
```

## Code Examples

Verified patterns from official sources:

### Testing Fastify Route with Decorators
```typescript
// Source: https://fastify.dev/docs/latest/Guides/Testing/
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify, { FastifyInstance } from 'fastify';

describe('Fastify Decorators', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = Fastify();

    // Register decorator
    app.decorate('getUserTenant', function(userId: string) {
      return this.prisma.user.findUnique({
        where: { id: userId },
        select: { tenantId: true },
      });
    });

    app.get('/user-tenant/:id', async (request, reply) => {
      const tenant = await app.getUserTenant(request.params.id);
      return { tenantId: tenant?.tenantId };
    });

    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('should use decorator to get tenant', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/user-tenant/user-123',
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toHaveProperty('tenantId');
  });
});
```

### Mocking Prisma Client for Unit Tests
```typescript
// Source: https://www.prisma.io/docs/orm/prisma-client/testing/unit-testing
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { mockDeep, mockReset, DeepMockProxy } from 'vitest-mock-extended';

// Create mock
const prismaMock = mockDeep<PrismaClient>() as DeepMockProxy<PrismaClient>;

// Service using Prisma
class ConversationService {
  constructor(private prisma: PrismaClient) {}

  async getConversation(tenantId: string, conversationId: string) {
    return this.prisma.conversation.findFirst({
      where: { id: conversationId, tenantId },
    });
  }
}

describe('ConversationService', () => {
  let service: ConversationService;

  beforeEach(() => {
    mockReset(prismaMock);
    service = new ConversationService(prismaMock as unknown as PrismaClient);
  });

  it('should get conversation with tenant filter', async () => {
    const mockConversation = {
      id: 'conv-123',
      tenantId: 'tenant-1',
      status: 'OPEN',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    prismaMock.conversation.findFirst.mockResolvedValue(mockConversation);

    const result = await service.getConversation('tenant-1', 'conv-123');

    expect(result).toEqual(mockConversation);
    expect(prismaMock.conversation.findFirst).toHaveBeenCalledWith({
      where: { id: 'conv-123', tenantId: 'tenant-1' },
    });
  });
});
```

### Generating and Testing Migration Rollbacks
```typescript
// Source: https://www.prisma.io/docs/orm/prisma-migrate/workflows/generating-down-migrations
import { describe, it, expect } from 'vitest';
import { execSync } from 'child_process';
import { PrismaClient } from '@prisma/client';

describe('Migration Rollback', () => {
  it('should generate down migration', () => {
    // Generate down migration for latest migration
    const output = execSync(
      'npx prisma migrate diff ' +
      '--from-schema prisma/schema.prisma ' +
      '--to-migrations prisma/migrations ' +
      '--script',
      { encoding: 'utf-8' }
    );

    expect(output).toContain('DROP TABLE');
    // Save output to down.sql file in migration folder
  });

  it('should rollback migration successfully', async () => {
    const prisma = new PrismaClient();

    // Apply migration
    execSync('npx prisma migrate deploy', { stdio: 'inherit' });

    // Verify table exists
    const tables = await prisma.$queryRaw<any[]>`
      SELECT tablename FROM pg_tables WHERE schemaname = 'public'
    `;
    const tableNames = tables.map(t => t.tablename);
    expect(tableNames).toContain('invoices');

    // Rollback using down.sql
    execSync(
      'npx prisma db execute --file ./prisma/migrations/20260115_invoice_system/down.sql',
      { stdio: 'inherit' }
    );

    // Mark as rolled back
    execSync(
      'npx prisma migrate resolve --rolled-back 20260115_invoice_system',
      { stdio: 'inherit' }
    );

    // Verify table removed
    const tablesAfter = await prisma.$queryRaw<any[]>`
      SELECT tablename FROM pg_tables WHERE schemaname = 'public'
    `;
    const tableNamesAfter = tablesAfter.map(t => t.tablename);
    expect(tableNamesAfter).not.toContain('invoices');

    await prisma.$disconnect();
  });
});
```

### GitHub Actions CI with Coverage
```yaml
# Source: https://github.com/actions/setup-node + https://vitest.dev/guide/coverage
name: Backend Tests

on:
  pull_request:
    paths:
      - 'backend/**'
      - '.github/workflows/backend-tests.yml'
  push:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest

    steps:
      - uses: actions/checkout@v6

      - uses: actions/setup-node@v6
        with:
          node-version: '20'
          cache: 'npm'
          cache-dependency-path: 'backend/package-lock.json'

      - name: Install dependencies
        working-directory: backend
        run: npm ci

      - name: Run tests with coverage
        working-directory: backend
        run: npm run test:coverage

      - name: Coverage Report
        uses: davelosert/vitest-coverage-report-action@v2
        if: github.event_name == 'pull_request'
        with:
          working-directory: backend
          json-summary-path: coverage/coverage-summary.json
          json-final-path: coverage/coverage-final.json

      - name: Check coverage thresholds
        working-directory: backend
        run: |
          npm run test:coverage -- --reporter=json --outputFile=coverage-report.json
          # Vitest exits with error code if thresholds not met
```

### Vitest Configuration with Coverage Thresholds
```typescript
// Source: https://vitest.dev/config/coverage
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
    setupFiles: ['./tests/setup.ts'],
    testTimeout: 10000,

    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'json-summary'],
      include: ['src/**/*.ts'],
      exclude: [
        'src/**/*.test.ts',
        'src/types/**',
        'src/**/*.d.ts',
      ],

      thresholds: {
        lines: 80,
        functions: 80,
        branches: 75,
        statements: 80,
        autoUpdate: true, // Ratchet up thresholds when coverage improves

        // Per-file thresholds for critical modules
        'src/modules/auth/**': {
          lines: 95,
          functions: 95,
          branches: 90,
          statements: 95,
        },
        'src/modules/**/tenant*.ts': {
          lines: 90,
          functions: 90,
          branches: 85,
          statements: 90,
        },
      },
    },
  },

  resolve: {
    alias: {
      '@': './src',
    },
  },
});
```

## State of the Art (2026)

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Jest | Vitest | 2023+ | 2-10x faster, native ESM, unified Vite config, better TypeScript DX |
| Istanbul coverage | V8 coverage | Vitest 3.2.0 (2024) | Same accuracy, much faster, uses V8 profiler with AST remapping |
| Manual Docker Compose | Testcontainers | Mature in 2024 | Automatic lifecycle, parallel tests, no manual setup |
| SuperTest | Fastify .inject() | Always preferred | Built-in, no extra deps, official recommendation |
| jest-mock-extended | vitest-mock-extended | Vitest adoption | Same API, works with Vitest |
| Workspace config | Projects config | Vitest 3.2 (2024) | "workspace" deprecated, use "projects" instead |
| factory_bot (Ruby) port attempts | Fishery | Launched 2020 | TypeScript-first, no ORM coupling, by thoughtbot |

**New tools/patterns to consider:**
- **Vitest Browser Mode (3.0+)**: Test UI components in real browsers, not just jsdom - useful for frontend testing
- **Vitest UI (built-in)**: Interactive test UI with time travel debugging - run `npx vitest --ui`
- **@vitest/coverage-v8**: Default since 3.2.0, no need to choose coverage provider anymore
- **GitHub Actions cache for pnpm**: Built-in support in actions/setup-node v4+, simpler than manual caching

**Deprecated/outdated:**
- **sqlite in tests, postgres in production**: Use Testcontainers with real PostgreSQL
- **jest-prisma (transaction rollback)**: Works with Jest only, not Vitest - use Testcontainers instead
- **Manual migration rollback scripts**: Use `prisma migrate diff` to generate down migrations
- **Global vitest.workspace.ts**: Renamed to "projects" in 3.2+, update configs

## Open Questions

Things that couldn't be fully resolved:

1. **Background Job Testing (Bull/Redis)**
   - What we know: BullMQ is standard for background jobs with Redis, provides retry/backoff/error queues
   - What's unclear: Best pattern for testing queue processing - use real Redis container, or mock queue?
   - Recommendation: Use Testcontainers with Redis for integration tests, mock for unit tests. Test retry logic explicitly.

2. **Google Cloud Tasks Integration Testing**
   - What we know: Current project uses Cloud Tasks for background jobs
   - What's unclear: How to test Cloud Tasks locally without hitting real GCP endpoints
   - Recommendation: Create abstraction layer over Cloud Tasks, mock in tests, or use Cloud Tasks emulator if available

3. **Vitest Browser Mode for E2E**
   - What we know: Vitest 3.0+ has browser mode for testing in real browsers
   - What's unclear: Whether this replaces need for Playwright/Cypress, or complements it
   - Recommendation: Investigate if Vitest browser mode can handle full E2E scenarios, or stick with Playwright for E2E

4. **Migration Testing in CI**
   - What we know: Should test both up and down migrations
   - What's unclear: How to test against production database snapshot safely
   - Recommendation: Create sanitized production snapshot, restore to test container, run migrations, verify schema matches expected state

## Sources

### Primary (HIGH confidence)
- [Vitest Official Guide](https://vitest.dev/guide/) - Test framework setup and configuration
- [Vitest Coverage Configuration](https://vitest.dev/config/coverage) - Coverage thresholds and reporting
- [Fastify Official Testing Guide](https://fastify.dev/docs/latest/Guides/Testing/) - `.inject()` method and testing patterns
- [Prisma Testing Documentation](https://www.prisma.io/docs/orm/prisma-client/testing) - Unit and integration testing approaches
- [Prisma Unit Testing](https://www.prisma.io/docs/orm/prisma-client/testing/unit-testing) - Mocking with jest-mock-extended
- [Prisma Generating Down Migrations](https://www.prisma.io/docs/orm/prisma-migrate/workflows/generating-down-migrations) - Migration rollback workflow
- [Socket.IO Official Testing Guide](https://socket.io/docs/v4/testing/) - WebSocket testing patterns with Vitest
- [Testcontainers PostgreSQL Module](https://node.testcontainers.org/modules/postgresql/) - PostgreSQL container setup
- [GitHub Actions setup-node](https://github.com/actions/setup-node) - Node.js CI with dependency caching
- [pnpm Continuous Integration](https://pnpm.io/continuous-integration) - pnpm cache setup in CI

### Secondary (MEDIUM confidence)
- [Testing Fastify Apps Like a Boss](https://www.james-gardner.dev/posts/testing-fastify-apps/) - Real-world Fastify testing patterns
- [How to Write Integration Tests for WebSockets using Vitest and Socket.io](https://medium.com/@juaogui159/how-to-effectively-write-integration-tests-for-websockets-using-vitest-and-socket-io-360208978210) - Socket.IO integration testing patterns
- [Isolated Integration Testing with Remix, Vitest, and Prisma](https://www.simplethread.com/isolated-integration-testing-with-remix-vitest-and-prisma/) - Database isolation with transactions
- [Announcing Fishery](https://thoughtbot.com/blog/announcing-fishery-a-javascript-and-typescript-factory-library) - Factory library for TypeScript
- [Improving E2E Testing using TestContainers](https://dev.to/medaymentn/improving-intergratione2e-testing-using-nestjs-and-testcontainers-3eh0) - Testcontainers patterns
- [Vitest Monorepo Setup](https://www.thecandidstartup.org/2025/09/08/vitest-3-monorepo-setup.html) - Projects vs workspace configuration
- [AWS SaaS Lens - Multi-tenant Testing](https://wa.aws.amazon.com/saas.question.REL_3.en.html) - Testing tenant isolation
- [Designing Multi-Tenant SaaS Systems with Node.js](https://medium.com/@aliaftabk/designing-multi-tenant-saas-systems-with-node-js-4a12688dba27) - Multi-tenant patterns
- [GitHub Actions in 2026: Complete Guide to Monorepo CI/CD](https://dev.to/pockit_tools/github-actions-in-2026-the-complete-guide-to-monorepo-cicd-and-self-hosted-runners-1jop) - CI/CD best practices
- [Vitest Coverage with GitHub Actions](https://medium.com/@alvarado.david/vitest-code-coverage-with-github-actions-report-compare-and-block-prs-on-low-coverage-67fceaa79a47) - Coverage reporting in PRs

### Tertiary (LOW confidence)
- Various Stack Overflow and GitHub discussions on specific testing issues
- Community blog posts on test data factories and fixtures

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - All from official documentation and established libraries
- Architecture patterns: HIGH - Verified with official sources (Fastify, Prisma, Socket.IO docs)
- Testcontainers usage: HIGH - Official Node.js module documentation
- Multi-tenant testing: MEDIUM - Based on AWS best practices and community patterns, needs project-specific adaptation
- Migration testing: HIGH - Prisma official documentation for migrate diff/resolve commands
- CI/CD setup: HIGH - GitHub Actions official documentation and pnpm CI guide
- Pitfalls: MEDIUM - Based on common issues reported in community, validated with documentation where possible

**Research date:** 2026-01-16
**Valid until:** ~30 days (testing infrastructure is relatively stable, but check for Vitest major updates)
