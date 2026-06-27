# Zorah CRM Production Readiness Audit

**Audit Date:** January 12, 2026
**Last Updated:** January 13, 2026
**Auditor:** Claude Code Production Audit
**Codebase:** Zorah CRM (Full-stack TypeScript)

---

## Recent Fixes (January 13, 2026)

The following frontend issues have been addressed:

| Issue | Status | Commit |
|-------|--------|--------|
| Missing Error Boundaries | ✅ Fixed | Added PageErrorBoundary to App.tsx and Layout.tsx |
| Mutations missing onError | ✅ Fixed | Added toast notifications to useQuotes mutations |
| Console.logs in production | ✅ Fixed | Removed/silenced non-dev console statements |
| Incomplete quick actions | ✅ Fixed | Removed non-functional stub buttons |

---

## Executive Summary

**Overall Production Readiness: ~70-75%** (improved from ~65-70%)

The CRM has solid architectural foundations but has critical gaps preventing safe production deployment:

| Area | Status | Risk Level |
|------|--------|------------|
| Backend Architecture | Good | Low |
| Frontend Quality | Partial | Medium |
| Security | Solid fundamentals, gaps | Medium |
| CI/CD & Testing | Critical gaps | **High** |
| Monitoring/Observability | Missing | **High** |
| Documentation | Excellent | Low |

---

## Critical Issues (Blocking Production)

### 1. No CI/CD Pipeline
- **Location:** `.github/workflows/` does not exist
- **Impact:** Cannot guarantee code quality, no automated testing gates
- **Risk:** High chance of broken deployments

### 2. Health Check Endpoints Not Implemented
- **Location:** `backend/src/app.ts` - missing `/health` and `/ready` routes
- **Impact:** Cloud Run health checks fail, load balancers can't verify instances
- **Note:** Documented in `backend/docs/` but not implemented

### 3. In-Memory Rate Limiting (Multi-Instance Failure)
- **Location:** `backend/src/modules/auth/auth.ratelimit.ts:23-24`
- **Code:**
  ```typescript
  // TODO: Replace with Redis for production multi-instance deployments
  const emailRateLimitStore = new Map<string, RateLimitEntry>();
  ```
- **Impact:** Brute force protection bypassed in multi-instance deployments
- **Fix:** Implement Redis-backed rate limiting

### 4. Incomplete Bulk Operations
- **Location:** `backend/src/modules/tasks/tasks.routes.ts:555`
- **Code:** `// TODO: Implement actual bulk operations`
- **Impact:** Users may think operations succeeded when they didn't
- **Fix:** Implement or remove bulk operation endpoints

### 5. Cloud Tasks Not Enabled
- **Location:** GCP console - APIs disabled
- **Impact:** Background jobs (email sync, sequences) won't process
- **Fix:** Run `backend/scripts/setup-cloud-tasks.js`

### 6. No Frontend Tests
- **Location:** `frontend/src/` - zero test files found
- **Impact:** No regression protection, can't detect breaking changes
- **Fix:** Set up Vitest and add test coverage

### 7. ~~Missing Error Boundaries (Frontend)~~ ✅ FIXED
- **Location:** ~~No ErrorBoundary components in entire frontend~~
- **Impact:** ~~Unhandled errors crash entire app with white screen~~
- **Fix:** ✅ Added PageErrorBoundary to App.tsx and Layout.tsx (Jan 13, 2026)

---

## High Priority Issues

### Security Issues

| Issue | Location | Impact |
|-------|----------|--------|
| Missing security headers | `backend/src/app.ts` | No CSP, X-Frame-Options, HSTS |
| CORS allows wildcard subdomains | `backend/src/app.ts:67-71` | Subdomain takeover vulnerability |
| Cloud Tasks service account not enforced | `backend/src/config/cloudTasks.ts:146-148` | Only warns, doesn't fail in production |
| Unsubscribe token reuses JWT_SECRET | `backend/src/modules/compliance/unsubscribe.routes.ts:15` | Secret separation violation |
| ENCRYPTION_SALT optional with dev fallback | `backend/src/utils/encryption.ts:30, 44-56` | Could cause data recovery issues |

### Backend Issues

| Issue | Location | Impact |
|-------|----------|--------|
| Manager role access incomplete | `backend/src/utils/dataAccess.ts:47-49` | Managers see all data (same as Admin) |
| Workspaces not implemented | Multiple files | `// TODO: When workspaces are implemented` |
| No request ID tracking | `backend/src/app.ts` | Can't trace requests through logs |
| Missing database indexes | `backend/prisma/schema.prisma` | N+1 query risks, slow queries |
| No database query timeout | Prisma config | Slow queries can hang indefinitely |
| Tenant access verification timing | `backend/src/middleware/authenticate.ts:40-52` | Tenant context bypass risk |

### Frontend Issues

| Issue | Location | Impact |
|-------|----------|--------|
| ~~Mutations missing onError handlers~~ | ~~`frontend/src/hooks/api/useQuotes.ts`~~ | ✅ Fixed - Added toast notifications |
| 784 `any` types | Throughout frontend | Type safety compromised |
| ~~Console.logs in production code~~ | ~~Multiple files (6+)~~ | ✅ Fixed - Removed/silenced |
| ~~Incomplete quick actions~~ | ~~`frontend/src/components/inbox/QuickActions/QuickActionsBar.tsx:75`~~ | ✅ Fixed - Removed stubs |
| Generic error messages | Multiple components | Poor UX when things fail |

---

## Medium Priority Issues

### Infrastructure

| Issue | Impact |
|-------|--------|
| No log aggregation | Logs local only, lost on container restart |
| No error tracking service | No Sentry or similar for production errors |
| No APM/performance monitoring | Can't track latency, throughput |
| No alerting rules configured | Won't know when things break |
| Region mismatch | Cloud Run in `europe-west1`, Cloud Tasks defaults to `us-central1` |

### Code Quality

| Issue | Location |
|-------|----------|
| 4 TODOs in production code paths | Backend modules |
| Hardcoded timezone | `frontend/src/pages/Scheduler.tsx:88` (`Africa/Johannesburg`) |
| Phone format assumptions | Multiple components use `+27 XX XXX XXXX` |
| Deprecated functions still exist | `frontend/src/hooks/api/useIntegrations.ts:208, 217` |

### Database

| Issue | Impact |
|-------|--------|
| No query timeout configuration | Slow queries can hang |
| RefreshToken stored as plaintext | Should be hashed like passwords |
| No coverage thresholds enforced | Tests exist but no minimum required |
| Missing composite indexes | Common query patterns not optimized |

---

## Incomplete Features (TODOs Found)

| Feature | Location | Status |
|---------|----------|--------|
| Workspace/team filtering | `backend/src/utils/dataAccess.ts` | Not implemented |
| Bulk task operations | `backend/src/modules/tasks/tasks.routes.ts` | Stubbed with TODO |
| Redis rate limiting | `backend/src/modules/auth/auth.ratelimit.ts` | Uses in-memory Map |
| Tenant invitation emails | `backend/src/modules/tenants/tenant.service.ts` | TODO comment |
| Quote selector dialog | `frontend/src/components/inbox/QuickActions/QuickActionsBar.tsx` | Stubbed |
| Quick action items | `QuickActionsBar.tsx` | Add tag, Snooze, Create task, Link to deal - disabled |

---

## ~~Frontend Error Handling Gaps~~ ✅ FIXED (Jan 13, 2026)

### ~~Missing Error Handlers in Mutations~~ ✅ FIXED

All quote mutations now have onError handlers with toast notifications:
- useDeleteQuote, useSendQuote, useDownloadQuotePDF, usePrintQuotePDF

### ~~Console Statements~~ ✅ FIXED

Console statements have been removed or wrapped in DEV checks:
- Products.tsx, Quotes.tsx: Removed redundant error logging
- useAvatarUpload.ts: Removed console.error (toast handles UX)
- useTheme.ts: Silent catch for theme sync failures
- PriceBreakdownPopover.tsx: Removed console.warn
- auth.ts: ✅ Already properly wrapped in `import.meta.env.DEV`

---

## Security Deep Dive

### What's Working Well

- **Password Security:** Bcrypt with 12 rounds
- **Token Management:** JWT with 15-minute expiry + 7-day refresh tokens
- **Authorization:** RBAC with granular permissions (resource:action format)
- **Multi-tenancy:** Proper tenant isolation at middleware level
- **Validation:** Zod schemas on all endpoints
- **Webhook Security:** Timing-safe signature verification
- **Encryption:** AES-256-GCM for OAuth tokens
- **Logging:** Sensitive data redacted (passwords, tokens, auth headers)
- **XSS Protection:** DOMPurify for HTML content rendering

### What Needs Attention

1. **Security Headers Missing**
   ```typescript
   // Need to add helmet.js with:
   - Content-Security-Policy
   - X-Frame-Options: DENY
   - X-Content-Type-Options: nosniff
   - Strict-Transport-Security
   - X-XSS-Protection
   ```

2. **CORS Configuration Too Broad**
   ```typescript
   // Current:
   origin: ['https://*.zorahcrm.com']

   // Should enumerate specific subdomains
   ```

3. **Rate Limiting Gap**
   - Login rate limiting uses in-memory store
   - No rate limiting on expensive operations (PDF generation, exports)

---

## Infrastructure Status

### Cloud Services

| Service | Status | Notes |
|---------|--------|-------|
| Cloud Run | Deployed | `europe-west1` |
| Cloud SQL | Configured | Via Supabase |
| Cloud Storage | Configured | `zorah-uploads` bucket |
| Cloud Tasks | **NOT ENABLED** | APIs disabled, needs setup |
| Cloud Scheduler | **NOT ENABLED** | APIs disabled |

### Build Configuration

| Aspect | Backend | Frontend |
|--------|---------|----------|
| Build Tool | TypeScript/TSC | Vite |
| Output | `./dist/` | `./dist/` |
| Code Splitting | N/A | Configured (8 vendor chunks) |
| Lazy Loading | N/A | All pages except Auth/Dashboard |
| Bundle Size | N/A | Optimized |

### Database

- **Provider:** Supabase PostgreSQL
- **Pooling:** Transaction mode via port 6543
- **Migrations:** 20 migrations (Dec 26 - Jan 12, 2026)
- **Latest:** `20260112_add_quote_response_tracking`

---

## Testing Status

### Backend Tests (Partial Coverage)

```
Found 10 test files:
- tests/unit/tenant-isolation.test.ts
- tests/unit/encryption.test.ts
- tests/unit/channel-schema.test.ts
- tests/unit/chatwoot-webhook.test.ts
- tests/unit/quotes/configured-package-pattern.test.ts
- tests/integration/chatwoot-api.test.ts
- tests/email/system-email.test.ts
- tests/email/encryption.test.ts
- tests/email/providers.test.ts
- tests/email/oauth.test.ts
```

**Gaps:**
- No coverage thresholds enforced
- Limited integration tests
- No E2E tests
- No performance/load tests

### Frontend Tests

**Status:** None found

---

## Documentation Quality

**Status: Excellent**

```
docs/
├── ARCHITECTURE.md           - System design, patterns
├── ARCHITECTURE_PATTERNS.md  - Auth events, advanced patterns
├── API.md                    - Comprehensive API reference
├── ACTIVITIES.md             - Activity/task management
├── PIPELINES.md             - Sales pipeline configuration
├── QUOTES.md                - Quote generation system
├── INBOX_MODERNIZATION.md   - Inbox component refactoring
├── APPEARANCE.md            - UI/theme customization
├── CHATWOOT_SETUP.md        - Multi-channel setup
├── TROUBLESHOOTING.md       - Common issues
└── ... (20+ files total)

backend/docs/
├── AUTH.md                  - Authentication system
├── DATABASE.md              - Connection pooling
├── CLOUD_TASKS_DEPLOYMENT.md - Background jobs setup
├── EMAIL_INTEGRATION.md     - Gmail/Outlook OAuth
├── GCS_STORAGE.md          - File uploads
├── SCHEDULER_BOOKING.md    - Booking system
└── ... (15+ files total)
```

---

## Recommended Fix Priority

### Immediate (Before ANY production traffic)

1. Implement `/health` and `/ready` endpoints
2. Add security headers (install and configure helmet.js)
3. Enable Cloud Tasks API - run `backend/scripts/setup-cloud-tasks.js`
4. Replace in-memory rate limiting with Redis
5. Add ErrorBoundary components to frontend

### Short-term (Before public launch)

1. Set up basic CI pipeline (lint, typecheck, test, build)
2. Add frontend test infrastructure (Vitest)
3. Implement error tracking (Sentry)
4. Complete or remove stubbed bulk operations
5. Fix manager role data access (`dataAccess.ts`)
6. Add `onError` handlers to all mutations

### Medium-term (Post-launch priority)

1. Full CI/CD with staging environment
2. APM and log aggregation (Cloud Logging/Datadog)
3. Implement workspace feature properly
4. Add composite database indexes
5. Remove all console.log statements
6. Fix TypeScript `any` types

---

## Production Readiness Checklist

| Category | Item | Status |
|----------|------|--------|
| **Build** | Frontend optimized | ✅ |
| | Backend builds | ✅ |
| | Environment configs | ✅ |
| **Security** | Authentication | ✅ |
| | Authorization | ✅ |
| | Input validation | ✅ |
| | XSS protection | ✅ |
| | Security headers | ❌ |
| | Rate limiting | ⚠️ Partial |
| **Testing** | Backend unit tests | ✅ |
| | Frontend tests | ❌ |
| | E2E tests | ❌ |
| | Coverage thresholds | ❌ |
| **Infrastructure** | Cloud Run deployed | ✅ |
| | Database configured | ✅ |
| | File storage | ✅ |
| | Background jobs | ❌ Not enabled |
| | Health checks | ❌ Not implemented |
| **Monitoring** | Structured logging | ✅ |
| | Log aggregation | ❌ |
| | Error tracking | ❌ |
| | APM | ❌ |
| | Alerting | ❌ |
| **CI/CD** | Automated tests | ❌ |
| | Automated builds | ❌ |
| | Automated deploy | ❌ |
| **Documentation** | API docs | ✅ |
| | Architecture docs | ✅ |
| | Deployment guide | ✅ |

---

## Summary

**Ready for production?** Not yet, but close.

**What's solid:**
- Core architecture and patterns
- Security fundamentals (auth, authorization, encryption)
- Documentation
- Frontend build optimization

**What's blocking:**
- No CI/CD (high risk of broken deployments)
- No health checks (Cloud Run issues)
- In-memory rate limiting (security bypass in multi-instance)
- Missing error boundaries (crash = white screen)
- Cloud Tasks not enabled (background jobs won't work)

**Estimated effort to production-ready:**
- Critical fixes: 1-2 weeks
- Full hardening: 4-6 weeks
