# Scheduler System Audit Report

**Date:** January 12, 2026
**Updated:** January 14, 2026
**Auditor:** QC Agent
**Module:** Scheduler (meeting types, bookings, paid appointments, integrations)

---

## Summary

**Overall Status: PRODUCTION READY - EXCELLENT**

**Risk Level: LOW**

The scheduler module is exceptionally well-built. It's one of the most complete and well-architected modules in the system with comprehensive features including paid appointments, timezone handling, calendar integrations, and self-service booking management.

---

## Architecture Overview

| Component | Lines | Status |
|-----------|-------|--------|
| **Backend Service** | `scheduler.service.ts` (2553 lines) | ✅ Excellent |
| **Backend Controller** | `scheduler.controller.ts` (447 lines) | ✅ Good |
| **Backend Routes** | `scheduler.routes.ts` (275 lines) | ✅ Good |
| **Backend Schema** | `scheduler.schema.ts` (414 lines) | ✅ Excellent |
| **Frontend Page** | `Scheduler.tsx` (731 lines) | ✅ Good |
| **Frontend Hooks** | `useScheduler.ts` (758 lines) | ✅ Excellent |
| **Frontend Components** | `SchedulerCalendar.tsx`, `SchedulerSettings.tsx` + others | ✅ Good |

---

## What's Working Exceptionally Well

### 1. Feature Completeness ✅

| Feature | Status | Notes |
|---------|--------|-------|
| Meeting Types | ✅ Complete | CRUD, activation, slugs, colors |
| Availability | ✅ Complete | Weekly schedule, multiple time windows per day |
| Conflict Detection | ✅ Excellent | Detects bookings affected by availability changes |
| Conflict Resolution | ✅ Excellent | Cancel or request reschedule options |
| Public Booking | ✅ Complete | Tenant landing page, meeting type pages |
| Guest Self-Service | ✅ Complete | Cancel & reschedule via secure tokens |
| Paid Appointments | ✅ Complete | Product linking, deposit types, payment recording |
| Price Calculation | ✅ Complete | Uses rate calculator service |
| Calendar Integration | ✅ Complete | Google Calendar + Google Meet |
| Video Integration | ✅ Complete | Zoom meeting creation/deletion |
| CRM Integration | ✅ Complete | Auto-creates contacts, activities |
| **Entity Linking** | ✅ Complete | Link bookings to Contact, Company, Deal *(Added Jan 14)* |
| Email Notifications | ✅ Complete | Confirmation, cancellation, reschedule |
| In-App Notifications | ✅ Complete | Meeting booked, cancelled, rescheduled |
| Branding | ✅ Complete | Brand color, background themes |

### 2. Security ✅

| Feature | Implementation | Location |
|---------|----------------|----------|
| Multi-tenancy | `tenantId` in all queries | `scheduler.service.ts:43-52, 126-140, etc.` |
| Auth middleware | All authenticated routes protected | `scheduler.routes.ts:31-163` |
| Public route rate limiting | 30/min fetch, 5/hour bookings | `scheduler.routes.ts:7-8, 246-259` |
| Secure tokens | 32-byte random tokens for cancel/reschedule | `scheduler.service.ts:760-761` |
| Token invalidation | Tokens cleared after use | `scheduler.service.ts:1306-1308` |
| Past booking protection | Can't cancel past meetings | `scheduler.service.ts:1856-1858` |
| Zod validation | Comprehensive input validation | `scheduler.schema.ts` |
| Proper error classes | `NotFoundError`, `BadRequestError` | `scheduler.service.ts:5` |

### 3. Timezone Handling ✅

The scheduler has **excellent timezone support** using dedicated utility functions:

| Function | Purpose | Location |
|----------|---------|----------|
| `getDayStartInTimezone` | Get midnight in user's timezone | `scheduler.service.ts:1412` |
| `getDayEndInTimezone` | Get end of day in user's timezone | `scheduler.service.ts:1413` |
| `getTimeInTimezone` | Convert HH:mm to Date in timezone | `scheduler.service.ts:1361, 1451` |
| `getDayOfWeekInTimezone` | Correct day of week for timezone | `scheduler.service.ts:1392` |
| `toLocalTime` | Convert UTC to local | `scheduler.service.ts:329` |

This is critical for a scheduler - many systems get this wrong. **Well done.**

### 4. Conflict Detection ✅

The availability conflict detection is sophisticated:

1. Before updating availability, checks all future bookings
2. Converts booking times to user's timezone for correct day-of-week comparison
3. Checks if booking falls within ANY of the new time windows
4. Returns detailed conflict info including guest name/email
5. Supports three actions: none (legacy), cancel, request_reschedule

### 5. Error Handling ✅

| Pattern | Status |
|---------|--------|
| Uses `NotFoundError` | ✅ |
| Uses `BadRequestError` | ✅ |
| Frontend `AvailabilityConflictError` | ✅ Custom error class |
| Toast notifications on mutation errors | ✅ |
| Proper logging throughout | ✅ |

### 6. Code Quality ✅

| Aspect | Status |
|--------|--------|
| No `console.log` in frontend | ✅ Clean |
| Minimal `any` types | ✅ Only in Zod `z.record(z.any())` for dynamic product variables |
| Proper TypeScript types | ✅ Extensive type exports |
| Query key factory | ✅ `schedulerKeys` object |
| Consistent patterns | ✅ Follows TanStack Query patterns |

---

## Issues Found

### Low Priority

#### 1. **Hardcoded Timezone Default**

- **Impact:** Default timezone is `'Africa/Johannesburg'` throughout the code.
- **Location:** `scheduler.service.ts:116, 281, 600-602`, `scheduler.schema.ts:93, 297`
- **Risk:** Low - this is appropriate for your primary market
- **Recommendation:** Consider making this configurable at tenant level if expanding internationally

#### 2. **In-Memory Rate Limiting for Public Routes**

- **Impact:** Same as auth rate limiting - bypassed in multi-instance Cloud Run
- **Location:** `scheduler.routes.ts:12-23`
- **Risk:** Low for scheduler (booking abuse is self-limiting by available slots)
- **Recommendation:** When implementing Redis for auth rate limiting, apply here too

#### 3. **Missing `onError` in Some Mutations**

- **Impact:** Frontend catch blocks show toast, but mutations don't have explicit `onError`
- **Location:** `useScheduler.ts` - all mutations
- **Risk:** Very low - error handling exists at call site
- **Recommendation:** Add `onError` callbacks for consistency (non-blocking)

#### 4. **Calendar/Zoom Deletion Not Awaited**

- **Impact:** Calendar event and Zoom meeting deletions are fire-and-forget (not awaited)
- **Location:** `scheduler.service.ts:1173-1178, 1877-1881`
- **Risk:** Very low - these are cleanup operations
- **Recommendation:** Consider logging failures if cleanup fails (currently logs are already in place)

---

## Security Audit

### Passed ✅

| Check | Status |
|-------|--------|
| SQL injection | ✅ Prisma parameterized queries |
| Multi-tenancy | ✅ `tenantId` in all queries |
| Auth on protected endpoints | ✅ `authenticate` middleware |
| Public endpoint rate limiting | ✅ IP-based |
| Cancel token security | ✅ 32-byte random, cleared after use |
| Reschedule token security | ✅ 32-byte random, regenerated on reschedule |
| Past meeting protection | ✅ Can't cancel past meetings |
| Zod input validation | ✅ Comprehensive |
| Proper error types | ✅ NotFoundError, BadRequestError |

### No Concerns Found

The scheduler security is solid.

---

## Performance Assessment

| Aspect | Status | Notes |
|--------|--------|-------|
| N+1 queries | ✅ Good | Uses `include` for relations |
| Pagination | ✅ Good | All list endpoints paginated |
| Calendar query optimization | ✅ Good | Dedicated calendar endpoint without pagination |
| Slot generation | ✅ Good | Efficient algorithm with interval stepping |
| Google Calendar integration | ⚠️ Watch | Fetches busy times per slot query (external API) |

---

## Comparison to System Standards

| Pattern | Expected | Actual | Status |
|---------|----------|--------|--------|
| Fastify routes | ✅ | ✅ | Match |
| Zod validation | ✅ | ✅ | Match |
| TanStack Query | ✅ | ✅ | Match |
| Prisma transactions | ✅ | ⚠️ Not needed | OK (no multi-step ops that require atomicity) |
| Pino logging | ✅ | ✅ | Match |
| Proper error classes | ✅ | ✅ | Match |
| Multi-tenancy | ✅ | ✅ | Match |
| Rate limiting | ✅ | ✅ | Match (in-memory limitation noted) |

---

## Pricing Formula Impact

**None** - The scheduler uses `rateCalculatorService.calculate()` correctly for paid appointments. It does NOT modify the pricing engine, only consumes it.

---

## Required Changes (Blocking: None)

No blocking changes. The scheduler is production-ready.

---

## Recommended Improvements (Non-blocking)

1. **Move timezone default to env/config** - For future international expansion
2. **Add Redis-backed rate limiting** - When implementing for auth, apply here too
3. **Add `onError` to mutations** - For consistency with other modules

---

## Notable Implementation Details

### Paid Appointments Flow

1. Meeting type linked to Product via `productId`
2. On booking, price calculated via `rateCalculatorService`
3. Deposit amount calculated (fixed or percentage)
4. Payment status tracked: `not_required`, `pending`, `deposit_paid`, `paid_in_full`
5. `recordBookingPayment` updates `paidAmount` and auto-calculates status
6. Overpayment prevention included

### Calendar Integration Flow

1. Check if user has Google Calendar connected
2. Fetch busy times for conflict checking
3. Create event with optional Google Meet link generation
4. Update/delete event on booking changes
5. Handle integration failures gracefully (log and continue)

### Guest Self-Service Flow

1. Booking confirmation email includes cancel/reschedule links
2. Links contain secure 32-byte tokens
3. Token lookup validates booking state
4. Actions update booking and send notifications
5. Tokens regenerated on reschedule (new links sent)
6. Tokens cleared on cancellation (prevent reuse)

### Booking Entity Linking *(Added January 14, 2026)*

Bookings can now be linked to CRM entities for complete relationship visibility.

#### What It Does

| Link Type | Purpose | Benefit |
|-----------|---------|---------|
| **Contact** | Connect booking to an existing CRM contact | See all meetings on a contact's timeline |
| **Company** | Connect booking to a business account | Track "Company XYZ booked 5 consultations this month" |
| **Deal** | Connect booking to an active opportunity | Associate discovery calls with active deals |

#### How It Works

**Public Bookings (Automatic)**:
1. Guest submits booking with their email
2. System checks if email exists as a contact in CRM
3. If found → booking auto-linked to that contact
4. If contact has a company → booking also linked to company
5. Deal linking remains manual (no automatic inference)

**Internal Bookings (Manual)**:
- When creating/updating a booking, user can optionally select:
  - Contact to link
  - Company to link
  - Deal to link
- All links are validated against tenant ownership

#### API Changes

```
POST /scheduler/bookings
PATCH /scheduler/bookings/:id

# New optional fields:
{
  "contactId": "uuid",    // Link to existing contact
  "companyId": "uuid",    // Link to existing company
  "dealId": "uuid"        // Link to existing deal
}
```

#### Frontend Changes

- `BookingDetailPanel` now displays linked Company and Deal with navigation links
- `Booking` interface includes optional `contact`, `company`, `deal` relations
- Clicking linked entities navigates to their detail pages

#### Entity Validation

All entity links are validated on create/update:
- Entity must exist and belong to the same tenant
- Invalid or cross-tenant references are rejected with `BadRequestError`
- Soft-deleted entities are also rejected

---

## Bottom Line

The scheduler module is **exceptional**. It demonstrates:

- **Deep feature completeness** (paid appointments, integrations, self-service)
- **Proper timezone handling** (critical for scheduling)
- **Sophisticated conflict detection** (availability vs. existing bookings)
- **Strong security** (tokens, rate limiting, validation)
- **Clean architecture** (service/controller/schema separation)
- **Good UX** (conflict resolution options, notifications)

**This is one of the best-built modules in the system. Ship it with confidence.**
