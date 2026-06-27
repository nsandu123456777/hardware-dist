# Quotes System Audit Report

**Date:** January 12, 2026
**Auditor:** QC Agent
**Module:** Quotes (templates, pricing, accept/reject, comments, integrations)

---

## Summary

**Overall Status: PRODUCTION READY - EXCELLENT**

**Risk Level: LOW**

The quotes system is exceptionally well-built with comprehensive features including dynamic pricing, public quote viewing, customer responses, PDF generation, email sending, and deep integrations with deals, contacts, inbox, and scheduler.

---

## Architecture Overview

| Component | Lines | Status |
|-----------|-------|--------|
| **Backend Service** | `quote.service.ts` (2747 lines) | Excellent |
| **Backend Controller** | `quote.controller.ts` | Good |
| **Backend Routes** | `quote.routes.ts` (290 lines) | Excellent |
| **Backend Schema** | `quote.schema.ts` | Good |
| **Rate Calculator** | `rate-calculator.service.ts` (631 lines) | Excellent |
| **Quote Templates** | `quote-template.service.ts` | Good |
| **Frontend Page** | `Quotes.tsx` (414 lines) | Good |
| **Frontend Builder** | `QuoteBuilder.tsx` (603 lines) | Good |
| **Frontend Detail** | `QuoteDetail.tsx` (1071 lines) | Good |
| **Frontend Hooks** | `useQuotes.ts` (293 lines) | Good |

---

## Feature Completeness

### Core Quote Features

| Feature | Status | Notes |
|---------|--------|-------|
| Quote CRUD | Complete | Create, read, update, delete with soft delete |
| Quote Number Generation | Complete | Auto-generated `QT-YYYYMM-XXXX` format |
| Line Items | Complete | Multiple items with products, custom items |
| Pricing Calculations | Excellent | Subtotal, tax, discount, total |
| PDF Generation | Complete | Professional PDF with multiple layouts |
| Quote Templates | Complete | Reusable templates with branding |
| Email Sending | Complete | With customizable greeting, message, signoff |
| Public Viewing | Complete | Token-based public access |
| Status Tracking | Complete | draft, sent, viewed, accepted, rejected, expired |

### Dynamic Pricing Integration

| Feature | Status | Notes |
|---------|--------|-------|
| Variable Products | Complete | Supports all 5 impact types |
| Price Calculation | Excellent | Uses RateCalculatorService |
| Calculation Breakdown | Complete | Shows full breakdown in UI |
| Price Locking | Complete | Locks price on acceptance |
| Variable Snapshots | Complete | `variableValues` stored on line items |

### Customer Response System

| Feature | Status | Notes |
|---------|--------|-------|
| Public Accept | Complete | Guest can accept via token link |
| Public Reject | Complete | With rejection category and reason |
| Rejection Categories | Complete | 6 predefined categories |
| Comments | Complete | Public and internal comments |
| Responder Tracking | Complete | `respondedByName`, `respondedByEmail` |
| Response Date | Complete | `respondedAt` timestamp |

### Integrations

| Module | Integration | Status |
|--------|-------------|--------|
| **Deals** | Quote linked to Deal | Complete |
| **Contacts** | Quote linked to Contact | Complete |
| **Companies** | Quote linked to Company | Complete |
| **Products** | Line items reference Products | Complete |
| **Activities** | Quote events create Activities | Complete |
| **Inbox** | Quote conversation link | Complete |
| **Notifications** | Quote viewed/accepted/rejected | Complete |
| **Scheduler/Bookings** | Quote linked to paid bookings | Complete |

---

## Security Audit

### Passed

| Check | Status |
|-------|--------|
| SQL injection | Prisma parameterized queries |
| Multi-tenancy | `tenantId` in all queries |
| Auth on protected endpoints | `authenticate` + `requireTenant` + `requirePermission` |
| Public token security | Unique tokens with expiration |
| Zod input validation | Comprehensive |
| Price tampering | Price recalculated server-side on save |
| Proper error classes | `NotFoundError`, `BadRequestError` |

### Public Routes (No Auth)

| Route | Purpose | Protection |
|-------|---------|------------|
| `GET /q/:token` | View quote | Token validation |
| `GET /q/:token/pdf` | Download PDF | Token validation |
| `POST /q/:token/accept` | Accept quote | Token + Zod validation |
| `POST /q/:token/reject` | Reject quote | Token + Zod validation |
| `POST /q/:token/comment` | Add comment | Token + Zod validation |
| `GET /q/:token/comments` | List comments | Token validation |

---

## Weaknesses and Gaps Identified

### Medium Priority

#### 1. **No Quote Versioning**

- **Impact:** When a quote is edited after being sent, there's no history of previous versions.
- **Current Mitigation:** `lastPriceChange` field tracks when prices were modified, UI shows warning.
- **Recommendation:** Consider adding a `QuoteVersion` table for audit trail.

#### 2. **No Rate Limiting on Public Routes**

- **Impact:** Public quote routes have no rate limiting. Could be abused for enumeration or DoS.
- **Location:** `quote.routes.ts:122-289`
- **Risk:** Low (tokens are UUIDs, hard to guess)
- **Recommendation:** Add IP-based rate limiting similar to scheduler public routes.

#### 3. **Quote Expiry Job Not Enabled**

- **Impact:** `QUOTE_EXPIRY` task endpoint exists but may not be scheduled in Cloud Scheduler.
- **Location:** `taskService.ts:356`
- **Recommendation:** Verify Cloud Scheduler job is configured to run daily.

### Low Priority

#### 4. **No Partial Payments Tracking**

- **Impact:** While `paidAmount` exists on Bookings, Quotes don't track partial payments.
- **Recommendation:** This will be addressed by the invoicing system.

#### 5. **PDF Regeneration Not Automatic**

- **Impact:** When quote is updated, stored PDF isn't automatically regenerated.
- **Current Behavior:** PDF generated on-demand when downloading.
- **Recommendation:** Consider invalidating `pdfKey` when quote is updated.

#### 6. **No Quote Cloning API**

- **Impact:** Duplicating a quote requires loading full quote in frontend and creating new.
- **Current Behavior:** Frontend handles duplication via navigation state.
- **Recommendation:** Add `POST /quotes/:id/duplicate` endpoint (non-blocking).

---

## Quote Response Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                      QUOTE LIFECYCLE                                 │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  DRAFT ──[send]──> SENT ──[view]──> VIEWED ──┬──> ACCEPTED          │
│                                               │                      │
│                                               └──> REJECTED          │
│                                                                      │
│  Any status ──[time passes]──> EXPIRED (via scheduled job)          │
│                                                                      │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  On ACCEPT:                                                          │
│  1. Status -> 'accepted'                                             │
│  2. respondedAt, respondedByName, respondedByEmail set               │
│  3. priceLocked = true, priceLockedAt, priceLockedBy set            │
│  4. Activity created (quote_event: accepted)                         │
│  5. Notification sent to quote owner                                 │
│                                                                      │
│  On REJECT:                                                          │
│  1. Status -> 'rejected'                                             │
│  2. rejectionCategory, rejectionReason set                           │
│  3. respondedAt, respondedByName, respondedByEmail set               │
│  4. Activity created (quote_event: rejected)                         │
│  5. Notification sent to quote owner                                 │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Dynamic Pricing Formula

The RateCalculatorService implements a 14-step calculation:

```
1. Start with base price
2. Validate quantity (min/max)
3. Resolve variable values (with defaults)
4. Evaluate variable conditions (showIf, requiredIf, minValueIf, maxValueIf)
5. Apply modifiers (multiply)
6. Calculate effective quantity (considering qty multipliers)
7. Add per-unit costs (× effective quantity)
8. Add fixed add-ons
9. Calculate subtotal
10. Apply discounts (percentage of subtotal)
11. Apply percentage adjustments (with appliesTo targeting)
12. Apply min/max total limits
13. Calculate tax
14. Calculate margin (revenue - costs)
```

**Impact Types:**
- `modifier` - Multiplies base price
- `per_unit_cost` - Added per unit
- `addon` - Fixed addition
- `discount` - Percentage reduction
- `percentage` - Percentage adjustment (with `appliesTo` targeting)

---

## Module Connections Summary

```
┌────────────────────────────────────────────────────────────────────┐
│                        QUOTE                                        │
├────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌─────────┐    ┌─────────┐    ┌─────────┐    ┌─────────────────┐ │
│  │  Deal   │    │ Contact │    │ Company │    │ QuoteTemplate   │ │
│  │ dealId  │◄───┤contactId│◄───┤companyId│◄───┤ templateId      │ │
│  └────┬────┘    └────┬────┘    └─────────┘    └─────────────────┘ │
│       │              │                                              │
│       │              │         ┌─────────────────┐                 │
│       │              │         │   Booking       │                 │
│       │              │         │ (paid appts)    │                 │
│       │              │         │ quoteId ────────│─────────────────│
│       │              │         └─────────────────┘                 │
│       │              │                                              │
│       │              │         ┌─────────────────┐                 │
│       │              └─────────│ Activity        │                 │
│       │                        │ (quote_event)   │                 │
│       └────────────────────────┤ quoteId ────────│─────────────────│
│                                └─────────────────┘                 │
│                                                                     │
│  ┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐│
│  │ QuoteLineItem   │    │ QuoteRecipient  │    │ QuoteComment    ││
│  │ productId ──────│───►│ (email tracking)│    │ (discussions)   ││
│  │ variableValues  │    └─────────────────┘    └─────────────────┘│
│  │ calcBreakdown   │                                               │
│  └─────────────────┘    ┌─────────────────┐                       │
│                         │ Conversation    │                        │
│                         │ (inbox link)    │                        │
│                         │ conversationId ─│────────────────────────│
│                         └─────────────────┘                        │
└────────────────────────────────────────────────────────────────────┘
```

---

## Bottom Line

The quotes system is **exceptional** and one of the most complete modules in Zorah CRM:

- **Feature-rich:** Templates, dynamic pricing, public viewing, comments, PDF generation
- **Well-integrated:** Connects to deals, contacts, activities, inbox, notifications, scheduler
- **Secure:** Multi-tenancy, token validation, input validation, price locking
- **Good UX:** Rejection categories, response tracking, price change warnings
- **Clean architecture:** Service/controller/schema separation, TypeScript types

**Ready for production. The foundation for invoicing is solid.**

---

## Recommended Next Steps: Invoicing System

The natural evolution of the quotes system is invoicing. Key considerations:

1. **Invoice from Accepted Quote** - Convert accepted quote to invoice
2. **Standalone Invoices** - Create invoices without quotes
3. **Partial Payments** - Track deposits, partial payments, balance
4. **Payment Recording** - Record payments against invoices
5. **Invoice Templates** - Reuse quote template system
6. **PDF Generation** - Similar to quote PDFs
7. **Public Payment Links** - Integration with payment providers
8. **Recurring Invoices** - For subscription-based products

See `docs/INVOICE_SYSTEM_DESIGN.md` for detailed design.
