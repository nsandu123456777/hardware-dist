# Codebase Concerns

**Analysis Date:** 2026-01-16

## Tech Debt

**Email Service Implementation Incomplete:**
- Issue: Password reset and user invitation emails have no delivery mechanism unless tenant has configured email provider or system SMTP is configured
- Files: `backend/src/modules/auth/auth.service.ts:448`, `backend/src/modules/tenants/tenant.service.ts:245`
- Impact: Users cannot reset passwords or receive invitations without manual intervention
- Fix: Implement system SMTP configuration or require tenant email setup during onboarding
- Priority: P0 for production

**Rate Limiting Uses In-Memory Store:**
- Issue: Rate limiting uses in-memory Map, won't work in multi-instance deployments
- Files: `backend/src/modules/auth/auth.ratelimit.ts`
- Impact: Rate limits can be bypassed by distributing requests across instances
- Fix: Migrate to Redis-backed store when deploying multiple instances
- Priority: P1 for multi-instance deployment

**Background Jobs Optional in Production:**
- Issue: Google Cloud Tasks is optional but critical features depend on it
- Files: `backend/src/jobs/index.ts`, `backend/src/config/env.ts:54-57`
- Impact: Sequences won't send emails, email inboxes won't sync
- Fix: Either require Cloud Tasks or implement local fallback with BullMQ/Redis
- Priority: P1

**Invoice PDF Generation Not Implemented:**
- Issue: Server-side PDF generation missing (client-side rendering works)
- Files: `docs/PRICING_ENHANCEMENTS_IMPLEMENTATION.md:62`
- Impact: Users cannot download/email professional invoices
- Fix: Implement PDF service similar to quotes using pdfkit
- Priority: P2

## Known Bugs

**Debug Console Logs in Production:**
- Symptoms: Console.debug statements output in production builds
- Files: `frontend/src/store/auth.ts:355`, `frontend/src/hooks/useWebSocket.ts:83-119`
- Fix: Replace with conditional logging or remove
- Priority: P2

**Uncommitted Migration File:**
- Symptoms: Git shows modified `backend/prisma/migrations/20260115_invoice_system/migration.sql`
- Fix: Review changes, potentially create new migration
- Priority: P1 if migration is applied to production

## Security Considerations

**Access Tokens in localStorage:**
- Risk: Tokens vulnerable to XSS attacks
- Files: `frontend/src/lib/api.ts:19-27`
- Recommendations:
  - Use httpOnly cookies for refresh tokens
  - Keep short-lived access tokens in memory
  - Implement Content Security Policy headers
- Priority: P1 for production hardening

**Type Safety Bypasses:**
- Risk: Multiple eslint-disable comments for `any` types
- Files: `backend/src/modules/email/providers/imap.provider.ts` (9 occurrences)
- Recommendations: Create proper type definitions where possible
- Priority: P3

## Performance Bottlenecks

**No Query Optimization Analysis:**
- Problem: No database query performance monitoring
- Improvement: Enable Prisma query logging, add APM
- Priority: P2 before scaling

**Large File Processing Synchronous:**
- Problem: File uploads process synchronously
- Improvement: Stream large files, process via background jobs
- Priority: P2 for enterprise customers

## Fragile Areas

**Dynamic Pricing Calculation Engine:**
- Files: `backend/src/modules/products/rate-calculator.service.ts`
- Why fragile: Complex formula evaluation with mathjs
- Safe modification: Add comprehensive unit tests
- Priority: P1 to add tests

**Multi-Tenant Context Resolution:**
- Files: `backend/src/middleware/tenantContext.ts`
- Why fragile: Wrong resolution leaks data between tenants
- Safe modification: Always test with multiple tenants
- Test coverage: Unit test exists

**Email Provider Abstraction:**
- Files: `backend/src/modules/email/providers/*.ts`
- Why fragile: OAuth token refresh, IMAP parsing, multiple providers
- Safe modification: Test OAuth flows end-to-end
- Priority: P2 for production stability

## Scaling Limits

**In-Memory Rate Limiting:**
- Current: Works for single instance only
- Scaling: Migrate to Redis-backed rate limiting
- Priority: P1 when deploying multiple instances

**No Database Connection Pooling Configured:**
- Current: Prisma default connection pool
- Scaling: Configure pool size, use PgBouncer
- Priority: P2 before production scale testing

## Missing Critical Features

**No Automated Testing Infrastructure:**
- Problem: No CI/CD integration, no coverage enforcement
- Blocks: Confident refactoring, regression prevention
- Implementation: Add GitHub Actions, configure coverage thresholds
- Priority: P1 before production

**No Audit Logging:**
- Problem: No audit trail for data modifications
- Blocks: Compliance (GDPR, SOC2), debugging
- Implementation: Add audit log table with before/after state
- Priority: P1 for enterprise customers

**Payment Gateway Integration Incomplete:**
- Problem: PayFast not integrated despite schema support
- Blocks: Automated payment collection
- Priority: P2 after invoice PDF generation

## Test Coverage Gaps

**Core CRM Modules Untested:**
- What: Contacts, Companies, Deals, Activities services
- Risk: Breaking changes go unnoticed
- Priority: High

**Invoice System Completely Untested:**
- What: Entire invoice module (Phase 2A)
- Risk: Billing calculation bugs
- Priority: High

**Frontend Components Untested:**
- What: Zero frontend tests
- Risk: UI regressions, broken user flows
- Priority: Medium

**Security Tests Missing:**
- What: No tests for auth bypass, tenant isolation
- Risk: Security vulnerabilities, data leaks
- Priority: Critical

---

*Concerns audit: 2026-01-16*
