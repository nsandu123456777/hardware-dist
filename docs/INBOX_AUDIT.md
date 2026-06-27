# Inbox System Audit Report

**Date:** January 12, 2026
**Auditor:** QC Agent
**Module:** Inbox (email + Chatwoot channels)

---

## Summary

**Overall Status: PRODUCTION READY (with minor issues)**

**Risk Level: LOW-MEDIUM**

The inbox system is well-architected with proper multi-tenancy, security, and error handling. A few issues need attention but none are blocking.

---

## Architecture Overview

| Component | Files | Status |
|-----------|-------|--------|
| **Backend Service** | `inbox.service.ts` (773 lines) | ✅ Solid |
| **Backend Controller** | `inbox.controller.ts` (237 lines) | ✅ Good |
| **Backend Routes** | `inbox.routes.ts` (83 lines) | ✅ Good |
| **Backend Schema** | `inbox.schema.ts` (87 lines) | ✅ Good |
| **Email Bridge** | `email-bridge.service.ts` (378 lines) | ✅ Good |
| **Inbox Utils** | `inbox.utils.ts` (153 lines) | ✅ Good |
| **Chatwoot Webhook** | `chatwoot.webhook.service.ts` (823 lines) | ✅ Excellent |
| **Chatwoot API** | `chatwoot.api.service.ts` (598 lines) | ✅ Good |
| **Frontend Page** | `Inbox.tsx` (239 lines) | ✅ Good |
| **Frontend Hooks** | `useInbox.ts` (270 lines) | ✅ Good |
| **Frontend Components** | 20+ components | ✅ Good |

---

## What's Working Well

### Security ✅

| Feature | Implementation | Location |
|---------|----------------|----------|
| Multi-tenancy | `tenantId` in all queries | `inbox.service.ts:37-52` |
| Auth middleware | All routes protected | `inbox.routes.ts:22-24` |
| Zod validation | All inputs validated | `inbox.schema.ts` |
| HTML sanitization | `sanitize-html` for email | `inbox.service.ts:21-31` |
| Webhook signature | HMAC-SHA256 with timing-safe compare | `chatwoot.webhook.service.ts:85-110` |
| Replay protection | Timestamp validation | `chatwoot.webhook.service.ts:120-149` |
| Rate limiting | Upload URLs limited 10/min | `inbox.routes.ts:8-16` |
| Message deduplication | `externalMessageId` checks | `chatwoot.webhook.service.ts:309-329` |
| GCS tenant isolation | `inbox-uploads/{tenantId}` folder | `inbox.controller.ts:219` |

### Error Handling ✅

| Feature | Implementation |
|---------|----------------|
| Email send failures | Logged, stored in `emailHeaders` with `X-Send-Error` |
| Chatwoot failures | Logged, error stored in message metadata |
| Attachment verification | Size/existence validated before send |
| Connection fallbacks | Falls back to any active connection if default unavailable |
| Transaction safety | Multi-step ops use `prisma.$transaction` |

### Code Quality ✅

| Feature | Status |
|---------|--------|
| No `console.log` in inbox components | ✅ Clean |
| TypeScript types | ✅ Proper (only 2 `any` in activity event typing) |
| Consistent patterns | ✅ Follows Fastify/Zod/TanStack Query patterns |
| Logging | ✅ Proper Pino logging with context |

---

## Issues Found

### Medium Priority

#### 1. Failed Message UI Not Implemented

- **Impact:** When email/Chatwoot send fails, the error is stored in `emailHeaders['X-Send-Error']` but frontend doesn't display this.
- **Location:** `inbox.service.ts:577-584`, `inbox.service.ts:618-626`
- **Recommendation:** Add UI indicator for failed messages (red badge, retry button)

#### 2. Generic `throw new Error` Instead of `AppError`

- **Impact:** Error responses may not be consistent across the API. Using `AppError` would provide proper HTTP status codes.
- **Location:** `inbox.service.ts:207, 374, 386, 463, 643, 647, 657, 674, 735`
- **Recommendation:** Replace with `AppError` for consistent error responses

#### 3. Missing Mutation `onError` Callbacks

- **Impact:** Frontend mutations don't have explicit error handlers. TanStack Query will show errors but toast notifications may be missing.
- **Location:** `useInbox.ts` - mutations don't have `onError`
- **Recommendation:** Add `onError` to mutations to show toast notifications

### Low Priority

#### 4. Two `any` Types in Frontend

- **Impact:** Type safety gap
- **Location:** `ConversationActivityEvent.tsx:221, 229`
- **Recommendation:** Define proper message type

#### 5. Attachment Download Timeout Could Be Shorter

- **Impact:** 30-second timeout for GCS downloads may be too long for large files
- **Location:** `inbox.utils.ts:13`
- **Recommendation:** Consider adaptive timeout based on file size, or abort earlier

#### 6. No Retry for Failed Email Sends

- **Impact:** If email send fails, there's no automatic retry mechanism
- **Location:** `email-bridge.service.ts:70-292`
- **Recommendation:** Consider Cloud Tasks for retry queue (requires Cloud Tasks to be enabled)

---

## Security Audit

### Passed ✅

| Check | Status |
|-------|--------|
| SQL injection | ✅ Prisma parameterized queries |
| XSS in email | ✅ `sanitize-html` with allowlist |
| Tenant isolation | ✅ `tenantId` in all queries |
| Auth on all endpoints | ✅ `authenticate` + `requireTenant` |
| Webhook verification | ✅ HMAC-SHA256 + timing-safe |
| File upload limits | ✅ Per-channel limits enforced |
| Sensitive data in logs | ✅ No tokens/passwords logged |

### Minor Concerns

| Item | Risk | Recommendation |
|------|------|----------------|
| `javascript:` URL stripping | Low | Already handled in `MessageContent.tsx:45` |
| Large HTML content | Low | 100KB limit in schema is reasonable |

---

## Performance Assessment

| Aspect | Status | Notes |
|--------|--------|-------|
| N+1 queries | ✅ Good | Uses `include` for relations |
| Pagination | ✅ Good | All list endpoints paginated |
| Attachment streaming | ⚠️ Watch | Large files download to memory before send |
| Polling | ✅ Good | 5-second for active conversation |

---

## Comparison to System Standards

| Pattern | Expected | Actual | Status |
|---------|----------|--------|--------|
| Fastify routes | ✅ | ✅ | Match |
| Zod validation | ✅ | ✅ | Match |
| TanStack Query | ✅ | ✅ | Match |
| Prisma transactions | ✅ | ✅ | Match |
| Pino logging | ✅ | ✅ | Match |
| AppError for errors | ✅ | ❌ Generic Error | Needs fix |
| Multi-tenancy | ✅ | ✅ | Match |

---

## Required Changes (Blocking: None)

No blocking changes. The inbox is production-ready.

---

## Recommended Improvements (Non-blocking)

1. **Add failed message UI indicator** - Show when email/Chatwoot send failed
2. **Replace `throw new Error` with `AppError`** - For consistent error responses
3. **Add `onError` to mutations** - Better user feedback on failures
4. **Fix 2 `any` types** - `ConversationActivityEvent.tsx`

---

## Deferred (Not Critical)

1. **Retry mechanism for failed sends** - Requires Cloud Tasks (not enabled)
2. **Streaming for large attachments** - Current approach works, optimization later

---

## Bottom Line

The inbox system is **well-built and production-ready**. The architecture is solid:
- Proper security (multi-tenancy, auth, sanitization, webhook verification)
- Good error handling (failures logged, stored for debugging)
- Clean code (no console.logs, good typing, consistent patterns)
- Chatwoot integration is excellent with deduplication and replay protection

The identified issues are polish, not blockers. **Ship it.**
