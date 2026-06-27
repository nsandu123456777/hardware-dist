# Quote Accept/Reject/Comment + Inbox Events: Implementation Plan

**Created:** 2026-01-12
**Status:** Completed
**Completed:** 2026-01-12

## Executive Summary

This plan implements:
1. **Public quote responses** - Accept/Reject/Comment from public quote link
2. **Response tracking** - Who responded, when, and why (for rejections)
3. **Quote comments** - Threaded discussions on quotes
4. **Inbox integration** - Link quote conversations to inbox
5. **Inline events** - Show activities within conversation threads

---

## Business Value

### The Core Problem

Today, when a quote is sent:
1. Recipient opens the link → views the quote
2. **Dead end** - They can only download PDF or close the tab
3. To respond, they must email back separately → creates disconnected communication
4. Sales rep has to manually update quote status
5. Any negotiation happens outside the system → lost context

**Result:** The CRM loses visibility at the most critical moment - the decision point.

### The Solution

- **Accept/Reject buttons** on public quote page
- **Comment functionality** for questions before deciding
- **All responses linked** to Contact, Deal, Company, Inbox
- **Inline events** in conversation threads showing quote lifecycle

---

## Discovery Findings

### Existing Architecture

#### Activity Model
- Already has `quoteId` field - links to quotes
- Already has `conversationId` field - links to conversations
- `QuoteEventType` enum: sent, viewed, accepted, rejected

#### Conversation Model
- Has `activities` relation back to Activity
- Links to Contact via `contactId`
- Has Messages for chat history

#### Quote Model
- Has `respondedAt` timestamp
- Has internal accept/reject endpoints (authenticated only)
- NO public accept/reject endpoints
- NO rejection reason tracking
- NO conversation link

### What's Missing

| Feature | Gap |
|---------|-----|
| Public accept/reject endpoints | No `POST /q/:token/accept` |
| Quote comments | No QuoteComment model |
| Rejection reason | No fields on Quote |
| Quote → Conversation link | No `conversationId` on Quote |
| Inline events in inbox | Frontend doesn't render activities |

---

## Phase 1: Database Schema Changes

### Migration 1: Quote Response Fields

```sql
ALTER TABLE "quotes" ADD COLUMN "rejection_reason" TEXT;
ALTER TABLE "quotes" ADD COLUMN "rejection_category" TEXT;
ALTER TABLE "quotes" ADD COLUMN "responded_by_email" TEXT;
ALTER TABLE "quotes" ADD COLUMN "responded_by_name" TEXT;
ALTER TABLE "quotes" ADD COLUMN "conversation_id" TEXT UNIQUE;

ALTER TABLE "quotes" ADD CONSTRAINT "quotes_conversation_id_fkey"
  FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "quotes_conversation_id_idx" ON "quotes"("conversation_id");
```

### Migration 2: Quote Comments Table

```sql
CREATE TABLE "quote_comments" (
  "id" TEXT NOT NULL,
  "quote_id" TEXT NOT NULL,
  "author_email" TEXT NOT NULL,
  "author_name" TEXT,
  "content" TEXT NOT NULL,
  "is_internal" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "quote_comments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "quote_comments_quote_id_fkey"
    FOREIGN KEY ("quote_id") REFERENCES "quotes"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "quote_comments_quote_id_idx" ON "quote_comments"("quote_id");
CREATE INDEX "quote_comments_created_at_idx" ON "quote_comments"("created_at");
```

### Migration 3: Extend Enum

```sql
ALTER TYPE "QuoteEventType" ADD VALUE 'comment';
```

### Prisma Schema Updates

```prisma
model Quote {
  // ... existing fields ...

  // Response tracking (NEW)
  rejectionReason    String?        @map("rejection_reason")
  rejectionCategory  String?        @map("rejection_category")
  respondedByEmail   String?        @map("responded_by_email")
  respondedByName    String?        @map("responded_by_name")

  // Conversation link (NEW)
  conversationId     String?        @unique @map("conversation_id")
  conversation       Conversation?  @relation(fields: [conversationId], references: [id], onDelete: SetNull)

  comments           QuoteComment[]
}

model QuoteComment {
  id          String   @id @default(uuid())
  quoteId     String   @map("quote_id")
  authorEmail String   @map("author_email")
  authorName  String?  @map("author_name")
  content     String
  isInternal  Boolean  @default(false) @map("is_internal")
  createdAt   DateTime @default(now()) @map("created_at")

  quote       Quote    @relation(fields: [quoteId], references: [id], onDelete: Cascade)

  @@index([quoteId])
  @@index([createdAt])
  @@map("quote_comments")
}

enum QuoteEventType {
  sent
  viewed
  accepted
  rejected
  comment    // NEW
}
```

---

## Phase 2: Backend API

### New Public Endpoints

| Method | Route | Purpose |
|--------|-------|---------|
| POST | `/q/:token/accept` | Accept quote |
| POST | `/q/:token/reject` | Reject quote with reason |
| POST | `/q/:token/comment` | Add comment/question |
| GET | `/q/:token/comments` | Get quote comments |

### Request Schemas

```typescript
// Accept
{ message?: string, respondentName?: string }

// Reject
{
  category: 'price_too_high' | 'timeline_doesnt_work' | 'chose_competitor' |
            'project_cancelled' | 'scope_changed' | 'other',
  reason?: string,
  respondentName?: string
}

// Comment
{ content: string, authorName?: string }
```

### Rejection Categories

| Value | Label |
|-------|-------|
| price_too_high | Price is too high |
| timeline_doesnt_work | Timeline doesn't work |
| chose_competitor | Chose another vendor |
| project_cancelled | Project cancelled |
| scope_changed | Scope has changed |
| other | Other reason |

---

## Phase 3: Frontend - Public Quote Page

### New UI Elements

1. **Response Card** (when status is sent/viewed)
   - Accept Quote button (green)
   - Ask a Question button (outline)
   - Decline button (red outline)

2. **Rejection Dialog**
   - Category dropdown (required)
   - Reason textarea (optional)
   - Respondent name (optional)

3. **Comment Dialog**
   - Content textarea (required)
   - Author name (optional)

4. **Status Cards** (for already responded quotes)
   - Green card for accepted
   - Red card for rejected (with reason shown)

---

## Phase 4: Inbox Inline Events

### Requirements for Events to Appear

For quote events (sent, viewed, accepted, rejected, comment) to appear in inbox conversations:

| Requirement | Details |
|-------------|---------|
| **Quote must have a Contact** | The quote's `contactId` must be set |
| **Conversation must have same Contact** | The inbox conversation's `contactId` must match the quote's `contactId` |
| **No Deal required** | Quote does NOT need a `dealId` - events are linked via contact |

**How it works:**
1. When a quote event occurs (sent, viewed, etc.), an Activity is created with `contactId` from the quote
2. When loading an inbox conversation, activities are queried by `contactId` (not by direct conversation link)
3. All quote events for that contact appear in conversations with that contact

**Note:** Activities are NOT linked directly via `conversationId`. The connection is through the shared `contactId`, making the system flexible - a contact can have multiple conversations and quote events will appear in all of them.

### Timeline Item Types

```typescript
type TimelineItem = {
  id: string;
  type: 'message' | 'activity';
  createdAt: string;
  message?: MessageData;
  activity?: ActivityData;
}
```

### Event Display

| Event | Icon | Color | Example |
|-------|------|-------|---------|
| Quote sent | Send | Blue | "Quote Q-2025-0042 sent" |
| Quote viewed | Eye | Purple | "Quote Q-2025-0042 viewed" |
| Quote accepted | CheckCircle | Green | "Quote Q-2025-0042 accepted" |
| Quote rejected | XCircle | Red | "Quote Q-2025-0042 declined" |
| Comment | MessageSquare | Amber | "Comment added" |

Events render as centered pills between messages, not as message bubbles.

---

## Phase 5: Quote Detail Updates

### Response Info Section

Shows for accepted/rejected quotes:
- Respondent name/email
- Response date
- Rejection category and reason (if rejected)
- Link to conversation

### Comments Section

- List of all comments (internal and external)
- Badge for internal comments
- Form to add internal comments

---

## Implementation Order

1. **Database** - Migrations and schema
2. **Backend Core** - Service methods and routes
3. **Public Quote UI** - Response buttons and dialogs
4. **Inbox Integration** - Activity fetching and timeline
5. **Quote Detail** - Response info and comments
6. **Testing** - End-to-end verification

---

## Files to Change

### Backend
- `prisma/schema.prisma`
- `prisma/migrations/` (new migrations)
- `src/modules/quotes/quote.schema.ts`
- `src/modules/quotes/quote.service.ts`
- `src/modules/quotes/quote.routes.ts`
- `src/modules/inbox/inbox.service.ts`

### Frontend
- `src/pages/public/PublicQuotePage.tsx`
- `src/hooks/api/usePublicQuote.ts`
- `src/hooks/api/useInbox.ts`
- `src/pages/Inbox.tsx`
- `src/pages/QuoteDetail.tsx`
- `src/types/api.ts`
- `src/components/inbox/ConversationActivityEvent.tsx` (new)

---

## Security Considerations

1. Token validation on all public endpoints
2. Rate limiting (10 req/min per token)
3. Input sanitization
4. No internal user data exposed
5. All actions create audit trail (Activity records)

---

## Phase 6: Booking/Meeting Inline Events

**Added:** 2026-01-12

### Overview

Extended the inbox timeline to display booking/meeting activities alongside quote events. When a contact has meetings scheduled, cancelled, or rescheduled, these events appear inline in their conversation threads.

### Implementation

The scheduler already creates `type: 'meeting'` activities when bookings are made. The implementation extended:

1. **Backend query** - `inbox.service.ts` now fetches both `quote_event` and `meeting` activity types
2. **Frontend types** - Added `MeetingStatusType` and meeting fields to `ConversationActivity`
3. **Frontend component** - `ConversationActivityEvent` handles both quote and meeting events

### Meeting Event Display

| Event | Icon | Color | Example |
|-------|------|-------|---------|
| Meeting scheduled | Calendar | Green | "Discovery Call scheduled - Jan 15, 2:00 PM" |
| Meeting cancelled | CalendarX | Red | "Discovery Call cancelled" |
| Meeting completed | CalendarCheck | Gray | "Discovery Call completed" |
| No-show | Clock | Amber | "Discovery Call no-show" |

### How Meeting Events Appear in Inbox

For meeting events to appear in inbox conversations:

| Requirement | Details |
|-------------|---------|
| **Booking must have a Contact** | The booking's `contactId` must be set |
| **Conversation must have same Contact** | The inbox conversation's `contactId` must match |

Activities are linked via shared `contactId`, not direct `conversationId` relation.

### Files Changed

- `backend/src/modules/inbox/inbox.service.ts` - Extended activity query
- `frontend/src/hooks/api/useInbox.ts` - Added meeting types
- `frontend/src/components/inbox/ConversationActivityEvent.tsx` - Added meeting rendering

### Future Enhancements

The following meeting-related events can be added as inline events in future iterations:

| Event | Description |
|-------|-------------|
| Payment received | Any payment processed for a booking |
| Deposit paid | Partial payment/deposit received |
| Paid in full | Full payment completed |
| Meeting completed | Meeting marked as completed |
| No-show | Contact marked as no-show |

These would require:
1. Creating activities when payment status changes
2. Extending the `meetingEventConfig` with new status types
3. Potentially a new activity type for payment events
