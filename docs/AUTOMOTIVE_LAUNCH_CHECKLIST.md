# Automotive Module Launch Checklist

**Client Launch Preparation Guide**

This checklist covers what's needed to launch the Automotive module for a real client, separate from the full CRM production hardening.

---

## Current State Assessment

### What's Production-Ready NOW

| Component | Status | Notes |
|-----------|--------|-------|
| Prisma connection pooling | ✅ Ready | Singleton + Supabase PgBouncer |
| Compression (gzip/brotli) | ✅ Ready | Fastify compress configured |
| Structured logging | ✅ Ready | Pino with redaction |
| Error tracking | ✅ Ready | Sentry integrated |
| Health checks | ✅ Ready | /health, /ready endpoints |
| Code splitting | ✅ Ready | Lazy loading throughout |
| Error boundaries | ✅ Ready | Page-level error handling |
| Docker builds | ✅ Ready | Multi-stage, non-root |
| OpenTelemetry | ✅ Ready | 10% sampling configured |
| Prometheus metrics | ✅ Ready | HTTP, DB, WS metrics |

### Automotive-Specific Features to Verify

| Feature | Path | Status |
|---------|------|--------|
| Vehicle inventory CRUD | `/automotive/inventory` | Verify |
| Test drive booking | `/automotive/test-drives` | Verify |
| Public booking page | `/test-drive/:tenant/:branch/:vehicle` | Verify |
| Rep booking links | `/test-drive/:tenant/rep/:repId/:vehicleId` | Verify |
| Quote builder | `/automotive/quotes` | Verify |
| Invoice builder | `/automotive/invoices` | Verify |
| Deal pipeline | `/deals` | Verify |
| Parts management | `/automotive/parts` | Verify |
| Trade-in management | `/automotive/trade-ins` | Verify |

---

## Pre-Launch Tasks (REQUIRED)

### 1. Security Hardening (Critical)

#### 1.1 Rate Limiting for Public Endpoints
**Priority: CRITICAL** | **Effort: 2 hours**

The public test drive booking pages are exposed to the internet and need protection.

```typescript
// File: /backend/src/app.ts
// Add rate limiting specifically for public routes

// Public booking endpoints - prevent abuse
app.register(rateLimit, {
  max: 20,
  timeWindow: '1 minute',
  keyGenerator: (req) => req.ip,
  prefix: '/test-drive/public/'
})

// Public slot queries - slightly higher limit
app.register(rateLimit, {
  max: 60,
  timeWindow: '1 minute',
  keyGenerator: (req) => req.ip,
  prefix: '/test-drive/public/',
  routeMatch: /\/slots$/
})
```

**Acceptance Criteria:**
- [ ] Public booking endpoints rate limited (20/min)
- [ ] Slot queries rate limited (60/min)
- [ ] Returns 429 with retry-after header
- [ ] Logged when limits exceeded

#### 1.2 Input Validation Audit
**Priority: CRITICAL** | **Effort: 1 hour**

Verify all public-facing endpoints validate input:

- [ ] `/test-drive/public/.../book` - Guest info, license, indemnity
- [ ] Public slot queries - Date format, duration
- [ ] Contact form submissions (if any)

#### 1.3 CORS Configuration
**Priority: HIGH** | **Effort: 30 min**

Verify CORS allows only your domains:

```typescript
// Allowed origins for client launch
const allowedOrigins = [
  'https://app.clientdomain.com',      // Client's app domain
  'https://book.clientdomain.com',     // Public booking domain
  'https://admin.zorahcrm.com',        // Your admin access
]
```

---

### 2. Client Tenant Setup

#### 2.1 Tenant Configuration
- [ ] Create tenant record in database
- [ ] Configure tenant branding (logo, colors)
- [ ] Set up branches with correct addresses/hours
- [ ] Configure test drive settings per branch
- [ ] Set up indemnity terms URL

#### 2.2 User Accounts
- [ ] Create admin user for client
- [ ] Create sales rep accounts
- [ ] Assign users to correct branches
- [ ] Verify role permissions

#### 2.3 Initial Data
- [ ] Import vehicle inventory
- [ ] Set up parts catalog (if needed)
- [ ] Configure quote templates
- [ ] Set up email templates

---

### 3. Monitoring & Alerting

#### 3.1 Health Check Monitoring
**Priority: HIGH** | **Effort: 1 hour**

Set up external monitoring for:

```
GET https://api.domain.com/health     → Should return 200
GET https://api.domain.com/ready      → Should return 200
GET https://app.domain.com            → Should return 200
```

Options:
- UptimeRobot (free tier available)
- Pingdom
- AWS CloudWatch Synthetics

#### 3.2 Error Alerting
**Priority: HIGH** | **Effort: 30 min**

Configure Sentry alerts:
- [ ] Alert on first occurrence of new error types
- [ ] Alert when error rate spikes (>10 errors/hour)
- [ ] Set up Slack/email notification channel

#### 3.3 Basic Dashboard
**Priority: MEDIUM** | **Effort: 2 hours**

Create Grafana dashboard (if using Prometheus) showing:
- Request rate
- Error rate
- Response times (p50, p95, p99)
- Active WebSocket connections
- Database query times

---

### 4. Backup & Recovery

#### 4.1 Database Backups
**Priority: CRITICAL** | **Effort: 30 min**

Supabase includes automatic backups, but verify:
- [ ] Daily backups enabled
- [ ] Point-in-time recovery available
- [ ] Tested restore procedure documented

#### 4.2 Document Recovery Procedures
- [ ] How to restore from backup
- [ ] How to rollback a bad deployment
- [ ] Emergency contact list

---

### 5. Performance Baseline

#### 5.1 Load Test Critical Paths
**Priority: MEDIUM** | **Effort: 2 hours**

Test with expected concurrent users (start with 10-20):

```bash
# Simple load test with hey or ab
hey -n 1000 -c 20 https://api.domain.com/health
hey -n 100 -c 10 https://api.domain.com/test-drive/public/{tenant}/{branch}/{vehicle}/slots?date=2026-02-15
```

Expected results:
- Health check: <50ms p95
- Slot query: <200ms p95
- Booking creation: <500ms p95

#### 5.2 Database Query Performance
- [ ] Check for missing indexes on tenant-scoped queries
- [ ] Verify no N+1 queries in list endpoints
- [ ] Test with realistic data volume (100+ vehicles)

---

### 6. Client Handoff Documentation

#### 6.1 User Guide
Create simple documentation for client:
- [ ] How to add/edit vehicles
- [ ] How to manage test drive bookings
- [ ] How to create quotes/invoices
- [ ] How to view reports

#### 6.2 Support Process
- [ ] Define support hours
- [ ] Set up support email/channel
- [ ] Document escalation path
- [ ] Create FAQ for common issues

---

## Launch Day Checklist

### Morning of Launch

- [ ] Verify all health checks passing
- [ ] Check Sentry for any overnight errors
- [ ] Confirm monitoring alerts are active
- [ ] Test a complete booking flow manually
- [ ] Verify client can log in

### First Hour After Launch

- [ ] Monitor error rates in Sentry
- [ ] Watch request latency in metrics
- [ ] Check database connection pool usage
- [ ] Be available for immediate support

### First Day

- [ ] Review all errors that occurred
- [ ] Check for any performance issues
- [ ] Gather initial client feedback
- [ ] Document any issues for follow-up

---

## Post-Launch (First Week)

### Daily Checks
- [ ] Review Sentry errors
- [ ] Check uptime reports
- [ ] Monitor response times
- [ ] Check for unusual traffic patterns

### Client Communication
- [ ] Daily check-in with client (first 3 days)
- [ ] Collect feature requests/bugs
- [ ] Prioritize any critical fixes

---

## What Can Wait Until Full CRM Launch

These items from the full production checklist are NOT needed for automotive client launch:

| Item | Why It Can Wait |
|------|-----------------|
| Global rate limiting (all routes) | Single client, low traffic |
| Circuit breakers | Limited external integrations for automotive |
| E2E test suite | Manual testing sufficient for single client |
| K8s manifests | Can deploy with Docker Compose or simple container |
| Load testing infrastructure | Manual load test sufficient |
| Multi-region deployment | Single region fine for one client |
| Feature flags | Not needed for dedicated deployment |
| PWA/Service Worker | Nice-to-have, not critical |

---

## Quick Reference: Automotive Module Endpoints

### Public (No Auth)
```
GET  /test-drive/public/:tenant/:branch/:vehicle
GET  /test-drive/public/:tenant/:branch/:vehicle/slots
POST /test-drive/public/:tenant/:branch/:vehicle/book

GET  /test-drive/public/:tenant/rep/:repId/:vehicleId
GET  /test-drive/public/:tenant/rep/:repId/:vehicleId/slots
POST /test-drive/public/:tenant/rep/:repId/:vehicleId/book
```

### Authenticated (Sales/Admin)
```
# Vehicles
GET    /api/vehicles
POST   /api/vehicles
GET    /api/vehicles/:id
PATCH  /api/vehicles/:id
DELETE /api/vehicles/:id

# Test Drives
GET    /api/test-drives
POST   /api/test-drives
GET    /api/test-drives/:id
PATCH  /api/test-drives/:id
POST   /api/test-drives/:id/complete
POST   /api/test-drives/:id/no-show
POST   /api/test-drives/:id/cancel

# Quotes
GET    /api/quotes
POST   /api/quotes
GET    /api/quotes/:id
PATCH  /api/quotes/:id
POST   /api/quotes/:id/send

# Deals
GET    /api/deals
POST   /api/deals
GET    /api/deals/:id
PATCH  /api/deals/:id
```

---

## Emergency Contacts

| Role | Contact | Availability |
|------|---------|--------------|
| Lead Developer | [Your contact] | [Hours] |
| Backend Support | [Contact] | [Hours] |
| Database Admin | [Contact] | [Hours] |
| Client Contact | [Contact] | [Hours] |

---

*Created: February 2026*
*Target Launch: [DATE]*
