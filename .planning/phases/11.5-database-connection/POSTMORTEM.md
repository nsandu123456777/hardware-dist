# Phase 11.5: Database Connection & Tag Count Fix - Postmortem

## Incident Summary

**Date**: 2026-01-19
**Duration**: ~2 hours investigation and fix
**Impact**: Local development blocked - backend would not start; inbox tag counts incorrect

## Root Causes

Four separate issues were identified and fixed:

### 1. Missing `pgbouncer=true` Parameter in DATABASE_URL

**Symptom**: `prepared statement "s0" already exists` error when running queries

**Root Cause**: When connecting to Supabase via their Transaction Pooler (port 6543), Prisma needs the `pgbouncer=true` query parameter to disable prepared statements. PgBouncer in transaction mode doesn't support prepared statements because connections are shared across clients.

**Fix**: Added `?pgbouncer=true` to DATABASE_URL:
```
# Before
DATABASE_URL="postgresql://...@aws-1-eu-central-1.pooler.supabase.com:6543/postgres"

# After
DATABASE_URL="postgresql://...@aws-1-eu-central-1.pooler.supabase.com:6543/postgres?pgbouncer=true"
```

### 2. Stale Password in DIRECT_URL

**Symptom**: `Can't reach database server at db.xchhegyvhlpxyecdatke.supabase.co:5432`

**Root Cause**: The DIRECT_URL (used for migrations) had an old database password that no longer worked. When the database password was changed in Supabase, only DATABASE_URL was updated.

**Fix**: Updated DIRECT_URL to use the same password as DATABASE_URL.

### 3. OpenTelemetry `--import` Flag Causing Startup Hang

**Symptom**: Server hangs after "SENTRY_DSN not configured" message with no further output

**Root Cause**: The `tsx watch --import ./src/observability/instrumentation.ts` command in the dev script caused the server to hang indefinitely. The exact cause appears to be an interaction between:
- tsx watch mode
- The `--import` flag for module preloading
- The OpenTelemetry auto-instrumentation package

When running `tsx src/server.ts` (without `--import`), the same instrumentation code works fine when imported directly in server.ts.

**Fix**:
1. Removed `--import` flag from dev script
2. Added instrumentation import as first line of server.ts
3. Made OpenTelemetry SDK initialization conditional (skip in dev without OTEL_EXPORTER_OTLP_ENDPOINT)

## Files Changed

1. **backend/.env**
   - Fixed DATABASE_URL with `?pgbouncer=true`
   - Fixed DIRECT_URL password

2. **backend/package.json**
   - `dev` script: `tsx watch src/server.ts` (removed --import)
   - `start` script: `node dist/server.js` (removed --import)

3. **backend/src/server.ts**
   - Added `import './observability/instrumentation.js';` as first import

4. **backend/src/observability/instrumentation.ts**
   - Made SDK initialization conditional on `isProduction || hasOtelEndpoint`
   - In development without OTEL endpoint, no SDK is created (avoiding overhead)

## Prevention

1. **Always use `?pgbouncer=true`** when connecting to Supabase pooler
2. **Keep DIRECT_URL and DATABASE_URL passwords in sync** when changing database credentials
3. **Use Session Pooler for DIRECT_URL** if on IPv4-only network (Supabase direct connection requires IPv6)
4. **Avoid `--import` flag with tsx watch** - import instrumentation inline instead
5. **Make observability conditional** in development to reduce startup complexity
6. **Always filter soft-deleted records in counts** - use Prisma's filtered `_count` for join tables

### 4. Inbox Tag/Folder Counts Including Soft-Deleted Conversations

**Symptom**: Tag count showing "3" when only 2 active conversations had that tag

**Root Cause**: `inbox-tag.service.ts` and `inbox-folder.service.ts` used Prisma's `_count` without filtering:
```typescript
// Before - counts ALL ConversationTag records
include: { _count: { select: { conversations: true } } }
```

This counted `ConversationTag` join table records even when the associated conversation was soft-deleted (`deletedAt IS NOT NULL`).

**Fix**: Used Prisma's filtered relation count (available since Prisma 4.3+):
```typescript
// After - only counts tags for active conversations
include: {
  _count: {
    select: {
      conversations: {
        where: { conversation: { deletedAt: null } },
      },
    },
  },
}
```

## Files Changed

1. **backend/.env**
   - Fixed DATABASE_URL with `?pgbouncer=true`
   - Fixed DIRECT_URL to use Session Pooler (port 5432 via pooler)

2. **backend/package.json**
   - `dev` script: `tsx watch src/server.ts` (removed --import)
   - `start` script: `node dist/server.js` (removed --import)

3. **backend/src/server.ts**
   - Added `import './observability/instrumentation.js';` as first import

4. **backend/src/observability/instrumentation.ts**
   - Made SDK initialization conditional on `isProduction || hasOtelEndpoint`
   - In development without OTEL endpoint, no SDK is created (avoiding overhead)

5. **backend/src/modules/inbox-tags/inbox-tag.service.ts**
   - Updated all `_count` queries to filter by `conversation.deletedAt: null`
   - Affected methods: `list()`, `create()`, `update()`, `getTagsForConversation()`

6. **backend/src/modules/inbox-folders/inbox-folder.service.ts**
   - Updated all `_count` queries to filter by `conversation.deletedAt: null`
   - Affected methods: `list()`, `create()`, `update()`, `getFoldersForConversation()`

## Verification

```bash
# Backend starts successfully
npm run dev
curl http://localhost:4000/health
# {"status":"ok","timestamp":"...","uptime":...}

# Database queries work
curl -X POST http://localhost:4000/v1/auth/login -H "Content-Type: application/json" -d '{"email":"test@test.com","password":"wrong"}'
# {"statusCode":401,"code":"UNAUTHORIZED",...} (expected - proves DB query ran)

# Tag counts are correct
# Sigma tag: total_associations=3, active_conversations=2 (1 deleted)
# API now returns conversationCount: 2 ✓
```
