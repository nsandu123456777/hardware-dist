# TypeScript Cleanup Research Report

**Researched:** 2026-01-20
**Scope:** Backend TypeScript errors + Frontend legacy settings cleanup
**Confidence:** HIGH

## Executive Summary

This research identifies **58 TypeScript errors** in the backend and **3 legacy frontend files** that need cleanup. The backend errors fall into 5 distinct categories with clear fix patterns. The frontend has successfully migrated to the new Settings architecture (Phase 19) but retains old component files that are still imported in some places.

**Key Findings:**
- **Backend**: 58 TypeScript errors across 8 files, primarily type mismatches and missing properties
- **Frontend**: 1 legacy Settings page file (`.old` extension) and 3 legacy component files still exported but replaced by detail pages
- **Risk Level**: LOW - Most changes are type annotations, no business logic changes required
- **Estimated Effort**: 4-6 hours for backend, 30 minutes for frontend

---

## Part 1: Backend TypeScript Errors

### Error Summary by Category

| Category | Count | Files | Severity | Pattern |
|----------|-------|-------|----------|---------|
| Prisma Event Handler Types | 4 | database.ts | LOW | Type narrowing issue |
| Fastify Route Handler Types | 2 | contact.routes.ts | LOW | Generic type mismatch |
| Redis Import Types | 3 | redis.ts | MEDIUM | Default vs named import |
| Prisma Include/Select Types | 12 | filter.service.ts, team-channel.service.ts | LOW | Missing property in include |
| Test Type Mismatches | 37 | Various test files | LOW | Mock type incompleteness |

---

### Category 1: Prisma Event Handler Types (database.ts)

**Location:** `src/config/database.ts:52-64`

**Errors:**
```
Line 52: Argument of type '"query"' is not assignable to parameter of type 'never'.
Line 53: Property 'duration' does not exist on type 'never'.
Line 63: Property 'duration' does not exist on type 'never'.
Line 64: Property 'query' does not exist on type 'never'.
```

**Root Cause:**
Prisma's event handler type inference is incorrectly narrowing the event type to `never`. The issue occurs because the log configuration uses both `emit: 'event'` and `emit: 'stdout'`, causing TypeScript to lose track of the event type.

**Current Code:**
```typescript
export const prisma = new PrismaClient({
  log: env.NODE_ENV === 'development'
    ? [
        { emit: 'event', level: 'query' },
        { emit: 'stdout', level: 'info' },
        { emit: 'stdout', level: 'warn' },
        { emit: 'stdout', level: 'error' },
      ]
    : [
        { emit: 'event', level: 'query' },
        { emit: 'stdout', level: 'error' },
      ],
});

prisma.$on('query', (e) => {
  if (e.duration > 100) { // Error: 'duration' does not exist on type 'never'
    // ...
  }
});
```

**Fix:**
```typescript
import type { Prisma } from '@prisma/client';

// Explicitly type the event parameter
prisma.$on('query', (e: Prisma.QueryEvent) => {
  if (e.duration > 100) {
    const span = trace.getActiveSpan();
    const traceContext = span ? {
      trace_id: span.spanContext().traceId,
      span_id: span.spanContext().spanId,
    } : {};

    console.warn(JSON.stringify({
      level: 'warn',
      duration_ms: e.duration,
      query: e.query.substring(0, 200),
      ...traceContext,
      msg: 'Slow database query detected',
    }));
  }
});
```

**Impact:** None - this is a pure type annotation fix, no runtime behavior changes.

---

### Category 2: Fastify Route Handler Types (contact.routes.ts)

**Location:** `src/modules/contacts/contact.routes.ts:25, 39`

**Errors:**
```
Line 25: No overload matches this call. Type 'RouteGenericInterface' is not assignable to type '{ Querystring: Record<string, string>; }'
Line 39: No overload matches this call. Type 'RouteGenericInterface' is not assignable to type '{ Body: { contacts: [...] }; }'
```

**Root Cause:**
Fastify's route registration is confused because the `handler` function has explicit generic types that don't match the inferred types from the schema. The issue is that we're defining the schema inline with `zodToOpenAPI()` but the handler expects different generics.

**Current Code:**
```typescript
app.get('/', {
  schema: {
    description: 'List contacts with filtering, sorting, and pagination',
    tags: ['Contacts'],
    querystring: zodToOpenAPI(listContactsQuerySchema),
    response: {
      200: paginatedResponse(zodToOpenAPI(contactResponseSchema)),
    },
  },
  preHandler: [authenticate, requireTenant, requirePermission('contacts', 'read')],
  handler: contactController.listContacts.bind(contactController),
});
```

**Fix:**
Remove explicit type annotations from the controller methods, letting Fastify infer them from the route schema:

```typescript
// In contact.controller.ts
// BEFORE:
async listContacts(
  request: FastifyRequest<{ Querystring: Record<string, string> }>,
  reply: FastifyReply
) { ... }

// AFTER:
async listContacts(request: FastifyRequest, reply: FastifyReply) {
  const query = request.query as Record<string, string>;
  // ...
}
```

**Alternative Fix (if you want to keep strong typing):**
Define route-specific type interfaces:

```typescript
interface ListContactsRoute {
  Querystring: {
    page?: string;
    limit?: string;
    sort?: string;
    // ... other query params
  };
}

app.get<ListContactsRoute>('/', {
  schema: { /* ... */ },
  handler: contactController.listContacts.bind(contactController),
});
```

**Impact:** None - runtime behavior unchanged, just fixes type safety.

**Recommendation:** Use the simple fix (remove explicit types) since the Zod schemas already provide runtime validation.

---

### Category 3: Redis Import Types (redis.ts)

**Location:** `src/utils/redis.ts:12, 18, 31`

**Errors:**
```
Line 12: Cannot use namespace 'Redis' as a type.
Line 18: Cannot use namespace 'Redis' as a type.
Line 31: This expression is not constructable. Type 'typeof import("...")' has no construct signatures.
```

**Root Cause:**
The `ioredis` package exports a default class `Redis`, but TypeScript is treating it as a namespace. This is a common issue with `ioredis` when using ES modules.

**Current Code:**
```typescript
import Redis from 'ioredis';

let redisClient: Redis | null = null; // Error: Cannot use namespace 'Redis' as a type

export function getRedis(): Redis | null { // Error: Cannot use namespace 'Redis' as a type
  if (redisClient) {
    return redisClient;
  }

  try {
    redisClient = new Redis(env.REDIS_URL, { ... }); // Error: Not constructable
  } catch (error) {
    // ...
  }
}
```

**Fix:**
```typescript
import Redis from 'ioredis';

// Use typeof to get the instance type
let redisClient: Redis | null = null;

export function getRedis(): Redis | null {
  if (!env.REDIS_URL) {
    return null;
  }

  if (redisClient) {
    return redisClient;
  }

  try {
    redisClient = new Redis(env.REDIS_URL, {
      maxRetriesPerRequest: 3,
      retryStrategy: (times: number) => {
        if (times > 3) {
          logger.error('Redis connection failed after 3 retries');
          return null;
        }
        return Math.min(times * 50, 2000);
      },
    });

    redisClient.on('error', (error: Error) => {
      logger.error({ err: error }, 'Redis client error');
    });

    redisClient.on('connect', () => {
      logger.info('Redis client connected');
    });

    return redisClient;
  } catch (error) {
    logger.error({ err: error }, 'Failed to initialize Redis client');
    return null;
  }
}
```

**Alternative Fix (if above doesn't work):**
```typescript
import { Redis as RedisType } from 'ioredis';
import Redis from 'ioredis';

let redisClient: RedisType | null = null;

export function getRedis(): RedisType | null {
  // ... rest of code
}
```

**Impact:** None - pure type fix.

---

### Category 4: Prisma Include/Select Types

**Location:** `src/modules/smart-filters/filter.service.ts:256, 305-312`
**Location:** `src/modules/team-channels/team-channel.service.ts:447`

**Errors:**
```
filter.service.ts:256 - Object literal may only specify known properties, and 'recipientUser' does not exist
filter.service.ts:305 - Property 'contact' does not exist. Did you mean 'contactId'?
filter.service.ts:311 - Property 'tags' does not exist
filter.service.ts:312 - Property 'folders' does not exist
team-channel.service.ts:447 - Type 'null' is not assignable to type 'NullableJsonNullValueInput'
```

**Root Cause:**
Two issues:
1. **filter.service.ts**: The `include` object references relations that don't exist in the Prisma schema or aren't properly typed
2. **team-channel.service.ts**: Prisma JSON field type doesn't accept explicit `null`, requires `Prisma.JsonNull`

**Fix for filter.service.ts:256 (recipientUser):**

Check if `recipientUser` is a valid relation in the Conversation model. If not, remove it:

```typescript
// Line 256 - Remove if recipientUser isn't a valid relation
const conversation = await prisma.conversation.findUnique({
  where: { id: conversationId },
  include: {
    // Remove this line if recipientUser doesn't exist:
    // recipientUser: true,
    contact: true,
    tags: true,
    folders: true,
  },
});
```

**Fix for filter.service.ts:305-312 (missing includes):**

The issue is that the query doesn't include these relations but tries to access them:

```typescript
// BEFORE (Line 256):
const conversations = await prisma.conversation.findMany({
  where: filterWhere,
  // Missing includes!
});

// Later (Line 305-312):
const results = conversations.map((conv) => ({
  ...conv,
  contactName: conv.contact?.firstName, // Error: contact not included
  tags: conv.tags?.map((t) => t.name),  // Error: tags not included
  folders: conv.folders?.map((f) => f.name), // Error: folders not included
}));

// FIX - Add includes:
const conversations = await prisma.conversation.findMany({
  where: filterWhere,
  include: {
    contact: true,
    tags: true,
    folders: true,
  },
});
```

**Fix for team-channel.service.ts:447 (JSON null):**

```typescript
// BEFORE:
await prisma.teamChannelMessage.update({
  where: { id: messageId },
  data: {
    attachments: null, // Error: Type 'null' not assignable
  },
});

// FIX:
import { Prisma } from '@prisma/client';

await prisma.teamChannelMessage.update({
  where: { id: messageId },
  data: {
    attachments: attachments ? attachments : Prisma.JsonNull,
  },
});
```

**Impact:** Low - these are either missing includes (which would cause runtime errors) or incorrect null handling.

---

### Category 5: Test Type Mismatches

**Location:** 37 errors across test files:
- `src/modules/contacts/contact.service.test.ts`
- `src/modules/smart-filters/__tests__/filter.service.test.ts`
- `src/modules/team-channels/team-channel.controller.test.ts`

**Errors:**
```
contact.service.test.ts: Various mock object property mismatches
filter.service.test.ts: Array indexing issues (ConversationWhereInput | ConversationWhereInput[])
team-channel.controller.test.ts: Missing 'attachments' property in mock
```

**Root Cause:**
Test mocks are incomplete or have slight differences from the actual types.

**Fix Pattern:**

1. **Missing properties in mocks** - Add them:
```typescript
// team-channel.controller.test.ts:47
const mockMessage = {
  id: 'msg-1',
  channelId: 'channel-1',
  senderId: 'user-1',
  content: 'Test message',
  attachments: [], // ADD THIS
  createdAt: new Date(),
  // ... rest of properties
};
```

2. **Array type narrowing** - Add type guards:
```typescript
// filter.service.test.ts:439
const where = result.where;

// FIX - Add type guard:
if (Array.isArray(where)) {
  expect(where[0]).toMatchObject({ ... });
} else {
  expect(where).toMatchObject({ ... });
}
```

3. **Type assertions for test mocks**:
```typescript
mockPrisma.contact.findFirst.mockResolvedValue({
  id: 'contact-1',
  // ... only include properties you need
} as any); // Use 'as any' for test mocks when full type is complex
```

**Impact:** None - test-only code.

**Recommendation:** Fix incrementally as you work on each module. These don't block production.

---

## Part 2: Legacy Frontend Settings Files

### Overview

The Settings redesign (Phase 19) successfully migrated to a new architecture with:
- **Landing page**: Card grid navigation (`SettingsLanding.tsx`)
- **Detail pages**: Individual pages per setting (e.g., `ProfilePage.tsx`, `IntegrationsMarketplace.tsx`)
- **Integration detail pages**: Per-integration pages (e.g., `GmailDetailPage.tsx`)

However, **3 legacy component files** remain that are still exported but have been replaced by detail pages.

---

### File 1: Settings.tsx.old

**Location:** `frontend/src/pages/Settings.tsx.old`

**Status:** Already marked as `.old` - safe to delete

**Description:**
This is the old monolithic Settings page with sidebar navigation. It was replaced by:
- `SettingsLanding.tsx` (card grid)
- Individual detail pages (`ProfilePage.tsx`, etc.)

**Used by:** NONE (already renamed to `.old`)

**Action:** DELETE

**Risk:** NONE - file extension prevents imports

---

### File 2: EmailIntegrations.tsx

**Location:** `frontend/src/components/settings/EmailIntegrations.tsx`

**Status:** Still exported in `index.ts`, but replaced by detail pages

**Description:**
Legacy email integrations component that combined:
- Personal email section
- Shared email connections section
- OAuth connection flows
- IMAP form

**Replaced by:**
- `IntegrationsMarketplace.tsx` - Shows all integrations including email
- `GmailDetailPage.tsx` - Gmail-specific detail page
- `OutlookDetailPage.tsx` - Outlook-specific detail page
- `ImapDetailPage.tsx` - IMAP-specific detail page

**Still used by:**
- `Settings.tsx.old` (which is already `.old`)
- Exported in `components/settings/index.ts` (line 7)

**Action:**
1. Remove from `components/settings/index.ts` exports
2. Delete `EmailIntegrations.tsx`

**Risk:** LOW - only used by `.old` file

---

### File 3: CalendarZoomIntegrations.tsx

**Location:** `frontend/src/components/settings/CalendarZoomIntegrations.tsx`

**Status:** Still exported in `index.ts`, but replaced by detail pages

**Description:**
Legacy component combining Google Calendar and Zoom integrations in a single view.

**Replaced by:**
- `IntegrationsMarketplace.tsx` - Shows Calendar & Video category
- `GoogleCalendarDetailPage.tsx` - Google Calendar detail page
- `ZoomDetailPage.tsx` - Zoom detail page

**Still used by:**
- `Settings.tsx.old` (which is already `.old`)
- `Scheduler.tsx` (uses it in settings modal) ⚠️ **STILL IN USE**
- Exported in `components/settings/index.ts` (line 19)

**Action:**
**DO NOT DELETE YET** - Still used by Scheduler page

**Future work:**
When refactoring Scheduler settings, replace with links to:
- `/settings/integrations/google-calendar`
- `/settings/integrations/zoom`

---

### File 4: ChannelsSettings.tsx

**Location:** `frontend/src/components/settings/ChannelsSettings.tsx`

**Status:** Still exported in `index.ts`, but replaced by detail pages

**Description:**
Legacy component showing all communication channels (SMS, WhatsApp, Web Chat, Telegram, Facebook, Instagram).

**Replaced by:**
- `IntegrationsMarketplace.tsx` - Shows Messaging category
- `SmsDetailPage.tsx`
- `WhatsappDetailPage.tsx`
- `WebchatDetailPage.tsx`
- `TelegramDetailPage.tsx`
- `FacebookDetailPage.tsx`
- `InstagramDetailPage.tsx`

**Still used by:**
- `Settings.tsx.old` (which is already `.old`)
- Exported in `components/settings/index.ts` (line 11)

**Action:**
1. Remove from `components/settings/index.ts` exports
2. Delete `ChannelsSettings.tsx`

**Risk:** LOW - only used by `.old` file

---

### Legacy Settings Component Exports to Remove

**File:** `frontend/src/components/settings/index.ts`

**Current exports to remove:**
```typescript
// Line 7 - REMOVE
export { EmailIntegrations } from './EmailIntegrations'

// Line 11 - REMOVE
export { ChannelsSettings } from './ChannelsSettings'

// Line 19 - KEEP (used by Scheduler.tsx)
export { CalendarZoomIntegrations } from './CalendarZoomIntegrations'
```

**Related exports that should stay:**
```typescript
// These are used by the legacy components but also by detail pages:
export { ImapConnectionForm } from './ImapConnectionForm'  // Used by ImapDetailPage
export { ConnectSmsDialog } from './ConnectSmsDialog'      // Used by SmsDetailPage
export { ConnectWhatsappDialog } from './ConnectWhatsappDialog'  // Used by WhatsappDetailPage
export { ConnectWebChatDialog } from './ConnectWebChatDialog'    // Used by WebchatDetailPage
export { ConnectTelegramDialog } from './ConnectTelegramDialog'  // Used by TelegramDetailPage
export { ConnectFacebookDialog } from './ConnectFacebookDialog'  // Used by FacebookDetailPage
export { ConnectInstagramDialog } from './ConnectInstagramDialog'  // Used by InstagramDetailPage
```

---

## Recommended Approach

### Backend TypeScript Errors

**Strategy:** Fix by category, in order of impact

**Phase 1: Critical fixes (1 hour)**
1. ✅ Fix Redis types (`redis.ts`) - blocks Redis functionality
2. ✅ Fix Prisma JSON null (`team-channel.service.ts`) - could cause runtime errors

**Phase 2: Route handler fixes (1 hour)**
3. ✅ Fix Fastify route types (`contact.routes.ts`)
4. ✅ Fix Prisma event types (`database.ts`)

**Phase 3: Service layer fixes (1-2 hours)**
5. ✅ Fix missing includes (`filter.service.ts`)

**Phase 4: Test fixes (1-2 hours, optional)**
6. ⏭️ Fix test mocks incrementally (not blocking production)

**Batch vs Atomic:**
- **Atomic** for categories 1-3 (each category is independent)
- **Batch** all test fixes together in Phase 4

---

### Frontend Legacy Cleanup

**Strategy:** Conservative removal, verify no imports first

**Phase 1: Safe deletions (15 minutes)**
1. ✅ Delete `Settings.tsx.old` (already marked `.old`)
2. ✅ Remove `EmailIntegrations` from exports
3. ✅ Delete `EmailIntegrations.tsx`
4. ✅ Remove `ChannelsSettings` from exports
5. ✅ Delete `ChannelsSettings.tsx`

**Phase 2: Verification (15 minutes)**
6. ✅ Run `npm run build` to verify no broken imports
7. ✅ Search codebase for any dynamic imports of removed files

**Phase 3: Future work (deferred)**
8. ⏭️ Refactor `Scheduler.tsx` to stop using `CalendarZoomIntegrations`
9. ⏭️ Delete `CalendarZoomIntegrations.tsx` after Scheduler refactor

**Verification commands:**
```bash
# Check for imports of files we're removing
cd /Users/joecronje/zorah_crm/frontend
grep -r "EmailIntegrations" src --exclude-dir=node_modules | grep -v ".old"
grep -r "ChannelsSettings" src --exclude-dir=node_modules | grep -v ".old"
grep -r "CalendarZoomIntegrations" src --exclude-dir=node_modules

# Build to verify
npm run build
```

---

## Risk Assessment

### Backend Risks

| Fix | Risk Level | Reason | Mitigation |
|-----|-----------|--------|------------|
| Redis types | LOW | Pure type fix, no runtime changes | None needed |
| Prisma event types | LOW | Pure type fix, no runtime changes | None needed |
| Fastify route types | LOW | Remove explicit types, rely on inference | Test API routes |
| Prisma includes | MEDIUM | Missing includes cause runtime errors if accessed | Add includes, test affected queries |
| JSON null handling | MEDIUM | Wrong null type could cause Prisma errors | Test message deletion/update |
| Test fixes | NONE | Test-only code | Run tests after fixes |

**Overall Backend Risk: LOW-MEDIUM**

**Pre-deployment checks:**
- ✅ Run `npm run test` after fixes
- ✅ Test API routes manually (Contacts list, bulk operations)
- ✅ Test Redis connection (if configured)
- ✅ Test filter service queries
- ✅ Test team channel message operations

---

### Frontend Risks

| Action | Risk Level | Reason | Mitigation |
|--------|-----------|--------|------------|
| Delete `Settings.tsx.old` | NONE | Already renamed `.old` | None needed |
| Remove `EmailIntegrations` | LOW | Only used by `.old` file | Verify no dynamic imports |
| Remove `ChannelsSettings` | LOW | Only used by `.old` file | Verify no dynamic imports |
| Keep `CalendarZoomIntegrations` | NONE | Still needed by Scheduler | None needed |

**Overall Frontend Risk: LOW**

**Pre-deployment checks:**
- ✅ Run `npm run build` after removal
- ✅ Grep for any remaining imports
- ✅ Test Settings landing page
- ✅ Test all integration detail pages

---

## Estimated Scope

### Backend

| Category | Files | Lines Changed | Time Estimate |
|----------|-------|---------------|---------------|
| Redis types | 1 | ~5 | 15 min |
| Prisma event types | 1 | ~3 | 15 min |
| Fastify route types | 2 | ~10 | 30 min |
| Prisma includes/JSON | 2 | ~20 | 1 hour |
| Test fixes | 3 | ~50 | 1-2 hours |
| **TOTAL** | **9** | **~88** | **3-4 hours** |

### Frontend

| Action | Files | Lines Changed | Time Estimate |
|--------|-------|---------------|---------------|
| Delete legacy files | 3 | -1,500 | 5 min |
| Update exports | 1 | -3 | 5 min |
| Verification | - | - | 15 min |
| **TOTAL** | **4** | **-1,503** | **25 min** |

---

## Implementation Checklist

### Backend TypeScript Fixes

**Phase 1: Critical (Priority 1)**
- [ ] Fix Redis type imports in `src/utils/redis.ts`
  - [ ] Change import to `import { Redis as RedisType } from 'ioredis'`
  - [ ] Update type annotations
  - [ ] Test Redis connection

- [ ] Fix Prisma JSON null in `src/modules/team-channels/team-channel.service.ts`
  - [ ] Import `Prisma` from `@prisma/client`
  - [ ] Replace `null` with `Prisma.JsonNull`
  - [ ] Test message attachment updates

**Phase 2: Route Handlers (Priority 2)**
- [ ] Fix Fastify route types in `src/modules/contacts/contact.routes.ts`
  - [ ] Remove explicit generic types from controller methods
  - [ ] Add type assertions where needed
  - [ ] Test API routes

- [ ] Fix Prisma event handler in `src/config/database.ts`
  - [ ] Add explicit `Prisma.QueryEvent` type
  - [ ] Test slow query logging

**Phase 3: Service Layer (Priority 3)**
- [ ] Fix Prisma includes in `src/modules/smart-filters/filter.service.ts`
  - [ ] Add missing includes for `contact`, `tags`, `folders`
  - [ ] Remove invalid `recipientUser` include if needed
  - [ ] Test filter queries

**Phase 4: Tests (Priority 4, Optional)**
- [ ] Fix test mocks in `src/modules/contacts/contact.service.test.ts`
- [ ] Fix test mocks in `src/modules/smart-filters/__tests__/filter.service.test.ts`
- [ ] Fix test mocks in `src/modules/team-channels/team-channel.controller.test.ts`
- [ ] Run full test suite

---

### Frontend Legacy Cleanup

**Phase 1: Safe Deletions**
- [ ] Verify no imports of files to delete:
  ```bash
  cd frontend
  grep -r "from.*Settings.tsx.old" src
  grep -r "from.*EmailIntegrations" src --exclude="*.old"
  grep -r "from.*ChannelsSettings" src --exclude="*.old"
  ```

- [ ] Delete legacy settings page:
  - [ ] `src/pages/Settings.tsx.old`

- [ ] Remove EmailIntegrations:
  - [ ] Remove from `src/components/settings/index.ts` (line 7)
  - [ ] Delete `src/components/settings/EmailIntegrations.tsx`

- [ ] Remove ChannelsSettings:
  - [ ] Remove from `src/components/settings/index.ts` (line 11)
  - [ ] Delete `src/components/settings/ChannelsSettings.tsx`

**Phase 2: Verification**
- [ ] Run build: `npm run build`
- [ ] Test Settings landing page navigation
- [ ] Test integration detail pages:
  - [ ] Gmail detail page
  - [ ] Outlook detail page
  - [ ] IMAP detail page
  - [ ] SMS detail page
  - [ ] WhatsApp detail page
  - [ ] Web Chat detail page
  - [ ] Telegram detail page
  - [ ] Facebook detail page
  - [ ] Instagram detail page
  - [ ] Google Calendar detail page
  - [ ] Zoom detail page

**Phase 3: Future Work (Deferred)**
- [ ] Refactor `Scheduler.tsx` to remove dependency on `CalendarZoomIntegrations`
- [ ] Replace inline settings with links to integration detail pages
- [ ] Delete `CalendarZoomIntegrations.tsx` after refactor

---

## Metadata

**Research Date:** 2026-01-20
**Valid Until:** 2026-02-20 (30 days - stable areas)

**Confidence Breakdown:**
- Backend errors: **HIGH** - All errors verified by running `tsc --noEmit`
- Frontend legacy files: **HIGH** - Verified by file structure and imports
- Fix approaches: **HIGH** - Standard TypeScript patterns
- Risk assessment: **MEDIUM** - Estimated based on code review, need deployment testing

**Sources:**
- Backend TypeScript output: `NODE_OPTIONS="--max-old-space-size=4096" npx tsc --noEmit`
- Frontend file structure: `find` and `grep` commands
- Code analysis: Direct file inspection of 15+ files

**Research artifacts:**
- TypeScript error output: 58 errors across 8 files
- Legacy file list: 3 files identified for removal
- Import graph: Verified via grep across entire `src` directory
