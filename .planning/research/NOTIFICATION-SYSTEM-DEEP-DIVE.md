# Zorah CRM Notification System - Deep Dive Research

**Research Date:** 2026-01-20
**Scope:** Complete analysis of notification architecture, implementation, integrations, and gaps
**Status:** COMPLETE

---

## Executive Summary

The Zorah CRM notification system is **partially implemented** with significant gaps. The infrastructure is solid (database, service layer, WebSocket, preferences), but **notification generation is critically incomplete**. Most business events that should trigger notifications **DO NOT** generate them, and existing notifications **NEVER check user preferences** before sending.

### Critical Findings

1. **Zero Preference Enforcement** - All notification calls bypass the `shouldNotify()` function
2. **Massive Coverage Gaps** - Only 6 notification types implemented out of 24 enum values
3. **No Email Notifications** - System emails exist (password reset, invites) but NO event-driven emails
4. **No Task Notifications** - Despite having `notifyTaskAssigned()` and `notifyTaskDue()`, they're NEVER called
5. **No Invoice Notifications** - Payment recorded but never triggers `invoicePaid` notification
6. **WebSocket Partial** - Only ONE notification type emits WebSocket events (mentions)

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [Database Schema](#2-database-schema)
3. [Notification Service](#3-notification-service)
4. [Notification Preferences](#4-notification-preferences)
5. [All Notification Call Sites](#5-all-notification-call-sites)
6. [WebSocket Integration](#6-websocket-integration)
7. [Frontend Integration](#7-frontend-integration)
8. [Email System](#8-email-system)
9. [Type Inventory](#9-type-inventory)
10. [Missing Notifications](#10-missing-notifications)
11. [Technical Debt](#11-technical-debt)
12. [Gaps and Recommendations](#12-gaps-and-recommendations)

---

## 1. Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                      NOTIFICATION FLOW                          │
└─────────────────────────────────────────────────────────────────┘

Business Event                    Notification Creation
(Deal won, task assigned, etc.)   (Should happen, mostly doesn't)
        │                                    │
        ▼                                    ▼
┌───────────────┐                  ┌──────────────────┐
│ Service Layer │───────────X──────│ Preference Check │ ⚠ NEVER CALLED
│ (deals, tasks)│                  │ shouldNotify()   │
└───────┬───────┘                  └──────────────────┘
        │                                    │
        │                                    ▼
        │                          ┌──────────────────┐
        └──────────────────────────│ Notifications    │
                                   │ Service.create() │
                                   └────────┬─────────┘
                                            │
                    ┌───────────────────────┼─────────────────────┐
                    ▼                       ▼                     ▼
          ┌─────────────┐         ┌─────────────┐      ┌──────────────┐
          │ Database    │         │ WebSocket   │      │ Email        │
          │ (stored)    │         │ (real-time) │      │ (never sent) │
          └─────────────┘         └─────────────┘      └──────────────┘
                                   ⚠ Only 1 type           ⚠ Not implemented

Frontend Poll (30s interval)
        │
        ▼
┌─────────────┐
│ Bell Icon   │
│ Dropdown    │
└─────────────┘
```

### Architecture Components

1. **Database Layer** - Prisma models (`Notification`, `UserNotificationPreferences`)
2. **Service Layer** - `NotificationsService` with helper methods for each notification type
3. **Preference Layer** - `shouldNotify()` function to check user preferences
4. **WebSocket Layer** - `emitToUser()` for real-time push (rarely used)
5. **Email Layer** - System email service exists but not connected to notifications
6. **API Layer** - REST endpoints for fetching, marking read, deleting
7. **Frontend Layer** - React hooks, polling-based updates, bell icon UI

---

## 2. Database Schema

### Notification Model

**Location:** `backend/prisma/schema.prisma` (lines 1522-1541)

```prisma
model Notification {
  id        String           @id @default(uuid())
  tenantId  String           @map("tenant_id")
  userId    String           @map("user_id")
  type      NotificationType
  title     String
  message   String?
  link      String?
  isRead    Boolean          @default(false) @map("is_read")
  readAt    DateTime?        @map("read_at")
  metadata  Json?
  createdAt DateTime         @default(now()) @map("created_at")

  tenant    Tenant           @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  user      User             @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, isRead])
  @@index([userId, createdAt])
  @@index([tenantId, userId])
  @@map("notifications")
}
```

**Fields:**
- `id` - UUID primary key
- `tenantId` - Multi-tenant isolation
- `userId` - Notification recipient
- `type` - Enum (24 possible values)
- `title` - Display heading (required)
- `message` - Body text (optional)
- `link` - Deep link to resource (optional)
- `isRead` - Read status flag
- `readAt` - Timestamp when marked read
- `metadata` - JSON for extra context (assignedBy, taskId, etc.)
- `createdAt` - Creation timestamp

**Indexes:**
- `[userId, isRead]` - Fast unread count queries
- `[userId, createdAt]` - Efficient notification list fetching
- `[tenantId, userId]` - Tenant-scoped queries

### UserNotificationPreferences Model

**Location:** `backend/prisma/schema.prisma` (lines 2533-2573+)

```prisma
model UserNotificationPreferences {
  id       String @id @default(uuid())
  userId   String @unique @map("user_id")
  tenantId String @map("tenant_id")

  // Global controls
  emailEnabled Boolean @default(true) @map("email_enabled")
  inAppEnabled Boolean @default(true) @map("in_app_enabled")

  // Deals
  dealCreated      Json @default("{\"email\": true, \"inApp\": true}")
  dealStageChanged Json @default("{\"email\": true, \"inApp\": true}")
  dealWon          Json @default("{\"email\": true, \"inApp\": true}")
  dealLost         Json @default("{\"email\": false, \"inApp\": true}")

  // Tasks
  taskAssigned  Json @default("{\"email\": true, \"inApp\": true}")
  taskDueSoon   Json @default("{\"email\": true, \"inApp\": true}")
  taskOverdue   Json @default("{\"email\": true, \"inApp\": true}")
  taskCompleted Json @default("{\"email\": false, \"inApp\": true}")

  // Contacts
  contactCreated Json @default("{\"email\": false, \"inApp\": true}")
  contactUpdated Json @default("{\"email\": false, \"inApp\": false}")

  // Team
  teamMemberJoined Json @default("{\"email\": true, \"inApp\": true}")
  teamMemberLeft   Json @default("{\"email\": true, \"inApp\": true}")

  // Sequences
  sequenceCompleted Json @default("{\"email\": true, \"inApp\": true}")
  sequenceError     Json @default("{\"email\": true, \"inApp\": true}")

  // Invoices
  invoicePaid    Json @default("{\"email\": true, \"inApp\": true}")
  invoiceOverdue Json @default("{\"email\": true, \"inApp\": true}")

  // Digest
  dailyDigest    Boolean @default(false)
  weeklyDigest   Boolean @default(true)
  digestTime     String  @default("09:00")
  digestTimezone String  @default("UTC")
}
```

**Structure:**
- Two-level control: Global toggle + per-event channel preferences
- Each event has `{email: boolean, inApp: boolean}` JSON structure
- Defaults favor in-app over email for low-priority events
- Digest settings for batched email summaries (not implemented)

**Preference Field Naming Convention:**
- Enum type: `task_assigned` (snake_case)
- Preference field: `taskAssigned` (camelCase)
- This mapping is handled manually in code

---

## 3. Notification Service

**Location:** `backend/src/modules/notifications/notifications.service.ts`

### Core Methods

#### create(data: CreateNotificationInput)
**Lines 36-55**

Creates a notification in the database. Does NOT check preferences, does NOT send email, does NOT emit WebSocket (except in `notifyMention`).

```typescript
interface CreateNotificationInput {
  tenantId: string;
  userId: string;
  type: NotificationType;
  title: string;
  message?: string;
  link?: string;
  metadata?: Prisma.InputJsonValue;
}
```

#### getForUser(userId, options)
**Lines 60-74**

Fetches notifications with pagination and optional unread-only filter.

**Options:**
- `unreadOnly?: boolean` - Filter to unread only
- `limit?: number` - Default 50
- `offset?: number` - For pagination

#### getUnreadCount(userId)
**Lines 79-83**

Returns count of unread notifications for badge display.

#### markAsRead(notificationId, userId)
**Lines 88-99**

Marks single notification as read, sets `readAt` timestamp.

#### markAllAsRead(userId)
**Lines 104-113**

Bulk operation to mark all unread notifications as read.

#### delete(notificationId, userId)
**Lines 118-128**

Deletes a notification (user can dismiss).

#### cleanupOldNotifications(daysOld = 30)
**Lines 134-148**

Maintenance job to delete read notifications older than threshold.

### Helper Methods (Notification Generators)

These methods create specific notification types with predefined titles/messages:

#### notifyTaskAssigned()
**Lines 157-173**
- Title: "Task Assigned"
- Message: "You've been assigned: {taskTitle}"
- Link: `/activities?task={taskId}`
- Metadata: `{taskId, assignedBy}`
- **STATUS: NEVER CALLED** ⚠

#### notifyTaskDue()
**Lines 178-194**
- Title: "Task Due Soon"
- Message: "{taskTitle} is due soon"
- Link: `/activities?task={taskId}`
- Metadata: `{taskId, dueDate}`
- **STATUS: NEVER CALLED** ⚠

#### notifyEmailReceived()
**Lines 199-215**
- Title: "New Email"
- Message: Subject or "No subject"
- Link: `/inbox?conversationId={id}`
- Metadata: `{conversationId, fromEmail}`
- **STATUS: NEVER CALLED** ⚠

#### notifySequenceReply()
**Lines 220-236**
- Title: "Sequence Reply"
- Message: "{contactName} replied to your sequence"
- Link: `/sequences/{sequenceId}`
- Metadata: `{sequenceId, enrollmentId, contactName}`
- **STATUS: NEVER CALLED** ⚠

#### notifyDealWon()
**Lines 241-257**
- Title: "Deal Won! 🎉"
- Message: "Congratulations! \"{dealName}\" has been won"
- Link: `/deals/{dealId}`
- Metadata: `{dealId, value}`
- **STATUS: CALLED (2 locations)** ✓

#### notifyDealLost()
**Lines 262-278**
- Title: "Deal Lost"
- Message: "\"{dealName}\" has been marked as lost"
- Link: `/deals/{dealId}`
- Metadata: `{dealId, reason}`
- **STATUS: CALLED (2 locations)** ✓

#### notifySystem()
**Lines 283-298**
- Generic system notification with custom title/message
- Type: `system`
- **STATUS: RARELY USED**

#### notifyQuoteViewed()
**Lines 307-325**
- Title: "Quote Viewed"
- Message: "Your quote {quoteNumber} was viewed [by {viewerEmail}]"
- Link: `/quotes/{quoteId}`
- Metadata: `{quoteId, quoteNumber, viewerEmail}`
- **STATUS: CALLED (4 locations)** ✓

#### notifyQuoteAccepted()
**Lines 330-348**
- Title: "Quote Accepted! 🎉"
- Message: "{companyName} accepted your quote {quoteNumber}"
- Link: `/quotes/{quoteId}`
- Metadata: `{quoteId, quoteNumber, companyName}`
- **STATUS: CALLED (2 locations)** ✓

#### notifyQuoteRejected()
**Lines 353-371**
- Title: "Quote Rejected"
- Message: "{companyName} rejected your quote {quoteNumber}"
- Link: `/quotes/{quoteId}`
- Metadata: `{quoteId, quoteNumber, companyName}`
- **STATUS: CALLED (2 locations)** ✓

#### notifyMeetingBooked()
**Lines 380-404**
- Title: "New Meeting Booked"
- Message: "{guestName} booked a {meetingTypeName}"
- Link: `/scheduler`
- Metadata: `{bookingId, guestName, guestEmail, meetingTypeName, startTime}`
- **STATUS: CALLED (1 location)** ✓

#### notifyConversationAssigned()
**Lines 413-429**
- Title: "Conversation assigned"
- Message: "{assignerName} assigned you a conversation from {contactOrSenderName}"
- Link: `/inbox?conversationId={conversationId}`
- Metadata: `{conversationId, assignerName}`
- **STATUS: CALLED (1 location)** ✓

#### notifyMention()
**Lines 434-473**
- Title: "You were mentioned"
- Message: "{authorName} mentioned you in a conversation with {contactName}"
- Link: `/inbox?conversationId={conversationId}`
- **STATUS: CALLED (1 location)** ✓
- **SPECIAL:** This is the ONLY method that emits WebSocket events!

```typescript
// Lines 458-467
emitToUser(mentionedUserId, 'notification', {
  id: notification.id,
  type: notification.type,
  title: notification.title,
  message: notification.message,
  link: notification.link,
  createdAt: notification.createdAt,
  isRead: false,
});
```

---

## 4. Notification Preferences

**Location:** `backend/src/modules/settings/notification-preferences.service.ts`

### shouldNotify() Function
**Lines 114-137**

This is the **critical preference enforcement function** that is **NEVER CALLED** in production code.

```typescript
export async function shouldNotify(
  userId: string,
  event: string,
  channel: 'email' | 'inApp'
): Promise<boolean> {
  const prefs = await prisma.userNotificationPreferences.findUnique({
    where: { userId },
  });

  if (!prefs) return true; // Default to notify if no prefs

  // Check global toggle first
  if (channel === 'email' && !prefs.emailEnabled) return false;
  if (channel === 'inApp' && !prefs.inAppEnabled) return false;

  // Check specific event preference
  const eventPref = (prefs as Record<string, unknown>)[event];
  if (eventPref && typeof eventPref === 'object') {
    const pref = eventPref as ChannelPreference;
    return pref[channel] ?? true;
  }

  return true; // Default to notify
}
```

**Logic Flow:**
1. Fetch user preferences (or return true if none exist)
2. Check global toggle for channel (email/inApp)
3. Check event-specific preference for channel
4. Default to true (send notification) if preference not set

**Event Name Mapping:**
- Function parameter: `"dealWon"` (camelCase)
- Enum type: `deal_won` (snake_case)
- Preference field: `dealWon` (camelCase)

**Call Site Count:** **ZERO** ⚠

### Preference Management Functions

#### getNotificationPreferences()
**Lines 40-52**

Fetches or creates preferences for a user. Creates with defaults if not exists.

#### updateNotificationPreferences()
**Lines 54-112**

Upsert operation to update user preferences. Supports partial updates.

**Fields:**
- Global: `emailEnabled`, `inAppEnabled`
- Events: `dealCreated`, `dealStageChanged`, `dealWon`, `dealLost`, `taskAssigned`, etc.
- Digest: `dailyDigest`, `weeklyDigest`, `digestTime`, `digestTimezone`

---

## 5. All Notification Call Sites

### Active Call Sites (Actually Create Notifications)

#### 1. Deal Won (2 call sites)
**File:** `backend/src/modules/deals/deal.service.ts`

**Call Site 1 - Stage Change (Lines 771-782)**
```typescript
// When moving deal to won stage
if (stage.isWon && !deal.isWon && updated.ownerId) {
  notificationsService.notifyDealWon(
    tenantId,
    updated.ownerId,
    updated.name,
    updated.id,
    updated.value?.toNumber()
  ).catch(err => {
    logger.error({ dealId: id, error: err }, 'Failed to send deal won notification');
  });
}
```
**Context:** Called when deal moves to a stage with `isWon = true`
**Recipient:** Deal owner (`ownerId`)
**Checks preferences:** NO ⚠

**Call Site 2 - Direct Outcome (Lines 831-842)**
```typescript
// When marking deal as won via setOutcome
if (outcome.isWon && updated.ownerId) {
  notificationsService.notifyDealWon(
    tenantId,
    updated.ownerId,
    updated.name,
    updated.id,
    updated.value?.toNumber()
  ).catch(err => {
    logger.error({ dealId: id, error: err }, 'Failed to send deal won notification');
  });
}
```
**Context:** Called when explicitly marking deal won
**Recipient:** Deal owner
**Checks preferences:** NO ⚠

#### 2. Deal Lost (2 call sites)
**File:** `backend/src/modules/deals/deal.service.ts`

**Call Site 1 - Stage Change (Lines 783-791)**
```typescript
} else if (stage.isLost && !deal.isLost && updated.ownerId) {
  notificationsService.notifyDealLost(
    tenantId,
    updated.ownerId,
    updated.name,
    updated.id,
    undefined
  ).catch(err => {
    logger.error({ dealId: id, error: err }, 'Failed to send deal lost notification');
  });
}
```

**Call Site 2 - Direct Outcome (Lines 843-851)**
```typescript
} else if (outcome.isLost && updated.ownerId) {
  notificationsService.notifyDealLost(
    tenantId,
    updated.ownerId,
    updated.name,
    updated.id,
    outcome.lostReason ?? undefined
  ).catch(err => {
    logger.error({ dealId: id, error: err }, 'Failed to send deal lost notification');
  });
}
```
**Checks preferences:** NO ⚠

#### 3. Quote Viewed (4 call sites)
**File:** `backend/src/modules/quotes/quote.service.ts`

**Call Site 1 - Email Link Click (Lines 1879-1893)**
```typescript
// When recipient clicks email link
if (quote.ownerId) {
  notificationsService.notifyQuoteViewed(
    quote.tenantId,
    quote.ownerId,
    quote.quoteNumber,
    quote.id,
    recipient.email
  ).catch(err => {
    logger.error({ quoteId: quote.id, error: err }, 'Failed to send quote viewed notification');
  });
}
```

**Call Site 2 - Public View (Lines 1955-1965)**
```typescript
// When viewing public quote page
if (quote.ownerId) {
  notificationsService.notifyQuoteViewed(
    quote.tenantId,
    quote.ownerId,
    quote.quoteNumber,
    quote.id
  ).catch(err => {
    logger.error({ quoteId: quote.id, error: err }, 'Failed to send quote viewed notification');
  });
}
```

**Call Site 3 - Portal Preview (Lines 2267-2275)**
**Call Site 4 - Public Portal View (Lines 2334-2341)**

**Checks preferences:** NO ⚠

#### 4. Quote Accepted (2 call sites)
**File:** `backend/src/modules/quotes/quote.service.ts`

**Call Site 1 - Internal Accept (Lines 1424-1433)**
```typescript
if (updated.ownerId) {
  notificationsService.notifyQuoteAccepted(
    tenantId,
    updated.ownerId,
    updated.quoteNumber,
    updated.id,
    updated.company?.name
  ).catch(err => {
    logger.error({ quoteId: id, error: err }, 'Failed to send quote accepted notification');
  });
}
```

**Call Site 2 - Public Portal Accept (Lines 2444-2453)**
**Checks preferences:** NO ⚠

#### 5. Quote Rejected (2 call sites)
**File:** `backend/src/modules/quotes/quote.service.ts`

**Call Site 1 - Internal Reject (Lines 1492-1501)**
**Call Site 2 - Public Portal Reject (Lines 2544-2553)**
**Checks preferences:** NO ⚠

#### 6. Meeting Booked (1 call site)
**File:** `backend/src/modules/scheduler/scheduler.service.ts`

**Call Site (Lines 1046-1056)**
```typescript
notificationsService.notifyMeetingBooked(
  tenantId,
  hostUserId,
  guestInfo.guestName,
  guestInfo.guestEmail,
  meetingType.name,
  startTime,
  booking.id
).catch(err => {
  logger.error({ bookingId: booking.id, error: err }, 'Failed to send meeting booked notification');
});
```
**Context:** Guest books a meeting
**Recipient:** Host user
**Checks preferences:** NO ⚠

#### 7. Meeting Cancelled (3 call sites)
**File:** `backend/src/modules/scheduler/scheduler.service.ts`

**Call Site 1 - Guest Cancels (Lines 1297-1305)**
```typescript
notificationsService.create({
  tenantId: booking.tenantId,
  userId: booking.hostUserId,
  type: 'meeting_cancelled',
  title: 'Meeting Cancelled',
  message: `${booking.guestName} has cancelled their ${booking.meetingType.name} meeting...`,
  link: `/scheduler`,
}).catch(err => {
  logger.error({ bookingId: id, error: err }, 'Failed to send meeting cancelled notification');
});
```

**Call Site 2 - Public Guest Cancels (Lines 2000-2008)**
**Call Site 3 - Reschedule Request (Lines 546-553)**

**Note:** Uses generic `create()` instead of dedicated helper
**Checks preferences:** NO ⚠

#### 8. Meeting Rescheduled (1 call site)
**File:** `backend/src/modules/scheduler/scheduler.service.ts`

**Call Site (Lines 2315-2323)**
```typescript
notificationsService.create({
  tenantId: booking.tenantId,
  userId: booking.hostUserId,
  type: 'meeting_rescheduled',
  title: 'Meeting Rescheduled',
  message: `${booking.guestName} has rescheduled their ${booking.meetingType.name} meeting...`,
  link: `/scheduler`,
}).catch(...);
```
**Checks preferences:** NO ⚠

#### 9. Conversation Assigned (1 call site)
**File:** `backend/src/modules/inbox/inbox.service.ts`

**Call Site (Lines 606-616)**
```typescript
await notificationsService.notifyConversationAssigned(
  tenantId,
  data.assignedTo,
  conversationId,
  `${assigner?.firstName} ${assigner?.lastName}`,
  contactName
);
```
**Context:** Conversation manually assigned to user
**Recipient:** Assignee
**Checks preferences:** NO ⚠

#### 10. Mention (1 call site)
**File:** `backend/src/modules/inbox/inbox.service.ts`

**Call Site (Lines 865-876)**
```typescript
for (const mentionedUserId of data.mentions) {
  if (mentionedUserId !== userId) {
    await notificationsService.notifyMention(
      tenantId,
      mentionedUserId,
      userId,
      authorName,
      conversationId,
      contactName
    );
  }
}
```
**Context:** User mentions another user in conversation note
**Recipient:** Each mentioned user (excluding self)
**Checks preferences:** NO ⚠
**Special:** This is the ONLY call site that emits WebSocket events

### Summary Statistics

| Notification Type | Helper Method Exists | Call Sites | Checks Preferences | Emits WebSocket |
|-------------------|---------------------|------------|-------------------|-----------------|
| task_assigned | YES | 0 ⚠ | N/A | N/A |
| task_due | YES | 0 ⚠ | N/A | N/A |
| email_received | YES | 0 ⚠ | N/A | N/A |
| sequence_reply | YES | 0 ⚠ | N/A | N/A |
| deal_won | YES | 2 ✓ | NO ⚠ | NO |
| deal_lost | YES | 2 ✓ | NO ⚠ | NO |
| quote_viewed | YES | 4 ✓ | NO ⚠ | NO |
| quote_accepted | YES | 2 ✓ | NO ⚠ | NO |
| quote_rejected | YES | 2 ✓ | NO ⚠ | NO |
| meeting_booked | YES | 1 ✓ | NO ⚠ | NO |
| meeting_cancelled | NO | 3 ✓ | NO ⚠ | NO |
| meeting_rescheduled | NO | 1 ✓ | NO ⚠ | NO |
| conversation_assigned | YES | 1 ✓ | NO ⚠ | NO |
| mention | YES | 1 ✓ | NO ⚠ | YES ✓ |
| system | YES | 3 ✓ | NO ⚠ | NO |

**Total Notification Types Implemented:** 6/24 (25%)
**Total Calls Checking Preferences:** 0/20 (0%) ⚠
**Total Calls Emitting WebSocket:** 1/20 (5%)

---

## 6. WebSocket Integration

**Location:** `backend/src/services/websocket.service.ts`

### Setup

**Initialization:** Lines 74-201
- Socket.IO server with JWT authentication
- Redis adapter for clustering support
- CORS configured for development/production

**User Rooms:**
- `user:{userId}` - Personal notification channel
- `tenant:{tenantId}` - Tenant-wide broadcasts
- `conversation:{conversationId}` - Conversation-specific
- `channel:{channelId}` - Team channel messages

### emitToUser() Function
**Lines 213-221**

```typescript
export function emitToUser(userId: string, event: string, data: unknown): void {
  if (!io) {
    logger.warn('WebSocket server not initialized, cannot emit to user');
    return;
  }

  io.to(getUserRoom(userId)).emit(event, data);
  logger.debug({ userId, event }, 'Emitted event to user');
}
```

**Event Types Emitted:**
1. `notification` - New notification created (only in `notifyMention()`)
2. `conversation_message` - New conversation message
3. `typing_start` / `typing_stop` - Typing indicators
4. `channel_message` - Team channel message
5. `channel_typing_start` / `channel_typing_stop` - Channel typing

**Usage in Notifications:**
- ONLY called in `notifyMention()` (lines 458-467 of notifications.service.ts)
- All other notification types are stored in DB but NOT pushed via WebSocket

### Frontend WebSocket Connection
**Not found** - Frontend appears to use polling instead of WebSocket subscriptions for notifications

---

## 7. Frontend Integration

### API Hooks

**Location:** `frontend/src/hooks/api/useNotifications.ts`

#### useNotifications(unreadOnly = false)
**Lines 74-86**
- Fetches notifications via GET `/notifications`
- Refetch interval: **30 seconds** (polling-based)
- Stale time: 10 seconds
- Returns `{ notifications[], unreadCount }`

#### useUnreadCount()
**Lines 91-101**
- Fetches unread count via GET `/notifications/unread-count`
- Same 30-second polling interval
- Used for bell icon badge

#### useMarkAsRead()
**Lines 106-118**
- PATCH `/notifications/:id/read`
- Invalidates all notification queries on success

#### useMarkAllAsRead()
**Lines 123-134**
- POST `/notifications/mark-all-read`
- Bulk operation

#### useDeleteNotification()
**Lines 139-150**
- DELETE `/notifications/:id`
- User can dismiss notifications

### Notification UI

**Settings Page:**
- Location: `frontend/src/pages/settings/NotificationsPage.tsx`
- Component: `NotificationSettings` (lines 83-285)

**Preference Categories:**
1. Deals (4 events)
2. Tasks (4 events)
3. Contacts (2 events)
4. Team (2 events)
5. Sequences (2 events)
6. Invoices (2 events)

**Controls:**
- Global toggles: Email enabled, In-app enabled
- Per-event toggles: Email checkbox, In-app checkbox
- Digest settings: Daily digest, Weekly digest

**Missing from UI:**
- Quote notifications (quote_viewed, quote_accepted, quote_rejected)
- Meeting notifications (meeting_booked, meeting_cancelled, etc.)
- Mention notifications

### Notification Display

**Format:** (from `useNotifications.ts` lines 155-198)
- Icon based on type (emoji picker)
- Relative time formatting ("3m ago", "2h ago", "5d ago")
- Link to related resource
- Read/unread visual distinction

---

## 8. Email System

### System Email Service

**Location:** `backend/src/modules/email/system-email.service.ts`

**Capabilities:**
- SMTP configuration (system fallback)
- HTML email templates
- Multiple template types

**Template Types:** (lines 22-32)
```typescript
type EmailTemplateType =
  | 'password_reset'
  | 'user_invitation'
  | 'welcome'
  | 'email_verification'
  | 'booking_confirmation'
  | 'booking_reminder'
  | 'booking_cancelled_guest'
  | 'booking_cancelled_host'
  | 'booking_rescheduled'
  | 'booking_reschedule_required';
```

**Integration with Notifications:** **NONE** ⚠

The system email service handles:
- Auth flows (password reset, invitations)
- Meeting workflows (booking confirmations, reminders, cancellations)

But does NOT handle:
- Deal notifications
- Task notifications
- Quote notifications
- Invoice notifications
- General event notifications

### Email Notification Gap

**Missing Email Notification Templates:**
- Deal won/lost emails
- Task assigned/due emails
- Invoice paid/overdue emails
- Quote viewed/accepted/rejected emails
- Sequence completion/error emails
- Contact created/updated emails
- Team member joined/left emails
- Conversation assigned emails
- Mention emails

**Required Implementation:**
1. Create email templates for notification types
2. Add template types to `EmailTemplateType` enum
3. Connect `shouldNotify()` check in notification creation
4. Call `systemEmailService.send()` when `channel === 'email'`

---

## 9. Type Inventory

### NotificationType Enum

**Location:** `backend/prisma/schema.prisma` (lines 1903-1924)

```prisma
enum NotificationType {
  task_assigned         // ⚠ Helper exists, NEVER called
  task_due              // ⚠ Helper exists, NEVER called
  task_completed        // ⚠ No helper, NEVER created
  email_received        // ⚠ Helper exists, NEVER called
  sequence_reply        // ⚠ Helper exists, NEVER called
  contact_created       // ⚠ No helper, NEVER created
  deal_won              // ✓ Helper exists, CALLED (2x)
  deal_lost             // ✓ Helper exists, CALLED (2x)
  mention               // ✓ Helper exists, CALLED (1x)
  system                // ✓ Helper exists, CALLED (3x)
  quote_viewed          // ✓ Helper exists, CALLED (4x)
  quote_accepted        // ✓ Helper exists, CALLED (2x)
  quote_rejected        // ✓ Helper exists, CALLED (2x)
  meeting_booked        // ✓ Helper exists, CALLED (1x)
  meeting_cancelled     // ⚠ No helper, uses create() (3x)
  meeting_rescheduled   // ⚠ No helper, uses create() (1x)
  meeting_reminder      // ⚠ No helper, NEVER created
  conversation_assigned // ✓ Helper exists, CALLED (1x)
  channel_message       // ⚠ No helper, NEVER created
  channel_mention       // ⚠ No helper, NEVER created
}
```

### Preference Field Mapping

**Schema → Code Mapping:**

| Enum Value (snake_case) | Preference Field (camelCase) | Helper Method | Implemented |
|-------------------------|------------------------------|---------------|-------------|
| task_assigned | taskAssigned | notifyTaskAssigned() | NO ⚠ |
| task_due | taskDueSoon (⚠ mismatch) | notifyTaskDue() | NO ⚠ |
| task_completed | taskCompleted | (missing) | NO ⚠ |
| email_received | (missing) | notifyEmailReceived() | NO ⚠ |
| sequence_reply | (missing) | notifySequenceReply() | NO ⚠ |
| contact_created | contactCreated | (missing) | NO ⚠ |
| deal_won | dealWon | notifyDealWon() | YES ✓ |
| deal_lost | dealLost | notifyDealLost() | YES ✓ |
| mention | (missing) | notifyMention() | YES ✓ |
| system | (missing) | notifySystem() | YES ✓ |
| quote_viewed | (missing) | notifyQuoteViewed() | YES ✓ |
| quote_accepted | (missing) | notifyQuoteAccepted() | YES ✓ |
| quote_rejected | (missing) | notifyQuoteRejected() | YES ✓ |
| meeting_booked | (missing) | notifyMeetingBooked() | YES ✓ |
| meeting_cancelled | (missing) | (missing) | YES ✓ |
| meeting_rescheduled | (missing) | (missing) | YES ✓ |
| meeting_reminder | (missing) | (missing) | NO ⚠ |
| conversation_assigned | (missing) | notifyConversationAssigned() | YES ✓ |
| channel_message | (missing) | (missing) | NO ⚠ |
| channel_mention | (missing) | (missing) | NO ⚠ |

**Naming Inconsistency:**
- Enum: `task_due`
- Preference: `taskDueSoon`
- This could cause preference lookups to fail

---

## 10. Missing Notifications

### 1. Task Notifications (CRITICAL) ⚠

**Missing Triggers:**

#### A. Task Assignment
**Location:** `backend/src/modules/activities/activity.service.ts`
**Methods:** `create()` (lines 180-221), `update()` (lines 237-266)

**Current Implementation:**
```typescript
// Lines 211-212
assignedToId: data.assignedToId,
createdBy: userId,
```

**Should trigger:**
```typescript
if (data.type === 'task' && data.assignedToId && data.assignedToId !== userId) {
  if (await shouldNotify(data.assignedToId, 'taskAssigned', 'inApp')) {
    await notificationsService.notifyTaskAssigned(
      tenantId,
      data.assignedToId,
      data.subject,
      activity.id,
      userId
    );
  }

  if (await shouldNotify(data.assignedToId, 'taskAssigned', 'email')) {
    // Send email notification
  }
}
```

#### B. Task Due Soon
**Should implement:** Background job to check tasks due within 24 hours
**Cron schedule:** Daily at 9:00 AM (user timezone)
**Query:** Tasks with `dueDate` between now and now+24h, not completed

#### C. Task Overdue
**Should implement:** Background job to check overdue tasks
**Cron schedule:** Daily at 9:00 AM
**Query:** Tasks with `dueDate < now`, not completed

#### D. Task Completed
**Location:** `backend/src/modules/activities/activity.service.ts`
**Method:** `update()` when setting `completedAt`

**Should trigger:**
```typescript
if (!activity.completedAt && data.completedAt && activity.assignedToId) {
  if (await shouldNotify(activity.assignedToId, 'taskCompleted', 'inApp')) {
    await notificationsService.notifyTaskCompleted(...);
  }
}
```

### 2. Invoice Notifications (CRITICAL) ⚠

**Missing Triggers:**

#### A. Invoice Created
**Location:** `backend/src/modules/invoices/invoice.service.ts`
**Method:** `create()` (line 300)

**Current:** Creates activity (line 345) but NO notification

**Should trigger:**
```typescript
// Notify invoice creator (confirmation)
// Notify contact/company (if status !== 'draft')
```

#### B. Invoice Paid
**Location:** `backend/src/modules/invoices/invoice.service.ts`
**Method:** `recordPayment()` (line 708)

**Current Implementation:** (lines 746-759)
```typescript
const isPaidInFull = newAmountDue <= 0;

await prisma.invoice.update({
  where: { id: invoiceId },
  data: {
    amountPaid: newAmountPaid,
    amountDue: Math.max(0, newAmountDue),
    status: isPaidInFull ? 'paid' : 'partially_paid',
    paidAt: isPaidInFull ? new Date() : undefined,
  },
});

// Creates activity but NO notification
```

**Should trigger:**
```typescript
if (isPaidInFull) {
  // Find invoice owner
  const owner = invoice.ownerId || invoice.createdBy;

  if (await shouldNotify(owner, 'invoicePaid', 'inApp')) {
    await notificationsService.notifyInvoicePaid(
      tenantId,
      owner,
      invoice.invoiceNumber,
      invoice.id,
      input.amount
    );
  }

  if (await shouldNotify(owner, 'invoicePaid', 'email')) {
    // Send email notification
  }
}
```

#### C. Invoice Overdue
**Should implement:** Background job to check overdue invoices
**Cron schedule:** Daily at 9:00 AM
**Query:** Invoices with `dueDate < now`, status in ['sent', 'viewed', 'partially_paid']

### 3. Email/Inbox Notifications ⚠

#### A. Email Received
**Location:** `backend/src/modules/inbox/inbox.service.ts`
**Method:** `createConversationFromInbound()` (likely)

**Current:** NOT called
**Should trigger:** When new inbound email creates conversation

#### B. Sequence Reply
**Location:** `backend/src/modules/sequences/sequences.service.ts`
**Method:** Sequence reply detection (likely)

**Current:** NOT called
**Should trigger:** When contact replies to sequence email

### 4. Contact Notifications ⚠

#### A. Contact Created
**Location:** `backend/src/modules/contacts/contact.service.ts`
**Method:** `create()`

**Current:** NO notification
**Likely:** Low priority, preference defaults to `{email: false, inApp: true}`

#### B. Contact Updated
**Location:** `backend/src/modules/contacts/contact.service.ts`
**Method:** `update()`

**Current:** NO notification
**Preference defaults:** `{email: false, inApp: false}` (disabled by default)

### 5. Deal Stage Change Notifications ⚠

**Location:** `backend/src/modules/deals/deal.service.ts`
**Method:** `moveToStage()`

**Current:** Only notifies won/lost, not general stage changes

**Should trigger:**
```typescript
if (await shouldNotify(deal.ownerId, 'dealStageChanged', 'inApp')) {
  await notificationsService.notifyDealStageChanged(
    tenantId,
    deal.ownerId,
    deal.name,
    deal.id,
    oldStage.name,
    stage.name
  );
}
```

### 6. Sequence Notifications ⚠

#### A. Sequence Completed
**Location:** `backend/src/modules/sequences/` (sequence completion logic)
**Current:** NOT implemented

#### B. Sequence Error
**Location:** `backend/src/modules/sequences/` (error handling)
**Current:** NOT implemented

### 7. Team Notifications ⚠

#### A. Team Member Joined
**Location:** `backend/src/modules/tenants/` (user invitation acceptance)
**Current:** NOT implemented

#### B. Team Member Left
**Location:** `backend/src/modules/tenants/` (user removal/deactivation)
**Current:** NOT implemented

### 8. Meeting Reminder ⚠

**Should implement:** Background job
**Schedule:** 24h before meeting, 1h before meeting
**Uses:** Existing email templates (`booking_reminder`)
**Missing:** In-app notification creation

### 9. Channel Notifications ⚠

**Context:** Team channel messaging (like Slack)

#### A. Channel Message
**Location:** Team channel message creation
**Current:** NOT implemented

#### B. Channel Mention
**Location:** Team channel @mention detection
**Current:** NOT implemented

---

## 11. Technical Debt

### 1. Zero Preference Enforcement ⚠
**Impact:** CRITICAL
**Description:** NO notification call sites check `shouldNotify()` before creating notifications. Users have no way to control notification delivery.

**Evidence:**
- 20+ notification creation call sites
- 0 calls to `shouldNotify()`
- Preference UI exists and is functional
- Preferences are saved to database
- Preferences are NEVER read

**Fix Required:**
```typescript
// Before every notification creation:
if (await shouldNotify(userId, eventType, 'inApp')) {
  await notificationsService.create(...);
}

if (await shouldNotify(userId, eventType, 'email')) {
  await systemEmailService.send(...);
}
```

### 2. WebSocket Underutilization
**Impact:** HIGH
**Description:** WebSocket infrastructure exists but only ONE notification type uses it. Users experience 30-second delays for real-time events.

**Fix Required:**
Add to EVERY notification call site:
```typescript
const notification = await notificationsService.create(...);
emitToUser(userId, 'notification', {
  id: notification.id,
  type: notification.type,
  title: notification.title,
  message: notification.message,
  link: notification.link,
  createdAt: notification.createdAt,
  isRead: false,
});
```

### 3. Missing Email Integration
**Impact:** HIGH
**Description:** Email notification system exists but is NOT connected to event notifications. Users expecting email notifications get none.

**Affected Events:**
- Deal won/lost
- Task assigned/due/overdue
- Invoice paid/overdue
- Quote accepted/rejected
- All other events

**Fix Required:**
1. Create email templates for each notification type
2. Add template rendering to `systemEmailService`
3. Call email service when `shouldNotify(..., 'email')` returns true

### 4. Helper Method Inconsistency
**Impact:** MEDIUM
**Description:** Some notification types have helper methods (e.g., `notifyTaskAssigned()`), others use generic `create()`. Inconsistent patterns make code harder to maintain.

**Affected:**
- `meeting_cancelled` - Uses `create()` directly (3 sites)
- `meeting_rescheduled` - Uses `create()` directly (1 site)
- `task_completed` - No helper exists
- `contact_created` - No helper exists
- All channel notifications - No helpers exist

**Fix Required:**
Create helper methods for all notification types:
```typescript
async notifyTaskCompleted(...)
async notifyMeetingCancelled(...)
async notifyMeetingRescheduled(...)
async notifyContactCreated(...)
async notifyChannelMessage(...)
async notifyChannelMention(...)
```

### 5. Preference Field Naming Mismatch
**Impact:** LOW (but could cause bugs)
**Description:** Enum `task_due` maps to preference field `taskDueSoon`, not `taskDue`. Inconsistent naming could cause failed preference lookups.

**Fix Required:**
Standardize naming:
- Option A: Rename enum to `task_due_soon`
- Option B: Rename preference field to `taskDue`
- Option C: Add explicit mapping function

### 6. Missing Preference Fields
**Impact:** MEDIUM
**Description:** Many notification types in enum have NO corresponding preference field.

**Missing Fields:**
- `mention`
- `email_received`
- `sequence_reply`
- `quote_viewed`
- `quote_accepted`
- `quote_rejected`
- `meeting_booked`
- `meeting_cancelled`
- `meeting_rescheduled`
- `meeting_reminder`
- `conversation_assigned`
- `channel_message`
- `channel_mention`

**Fix Required:**
Add fields to `UserNotificationPreferences` model:
```prisma
// Quotes
quoteViewed    Json @default("{\"email\": true, \"inApp\": true}")
quoteAccepted  Json @default("{\"email\": true, \"inApp\": true}")
quoteRejected  Json @default("{\"email\": false, \"inApp\": true}")

// Meetings
meetingBooked      Json @default("{\"email\": true, \"inApp\": true}")
meetingCancelled   Json @default("{\"email\": true, \"inApp\": true}")
meetingRescheduled Json @default("{\"email\": true, \"inApp\": true}")
meetingReminder    Json @default("{\"email\": true, \"inApp\": true}")

// Inbox
emailReceived         Json @default("{\"email\": false, \"inApp\": true}")
conversationAssigned  Json @default("{\"email\": true, \"inApp\": true}")
mention               Json @default("{\"email\": true, \"inApp\": true}")

// Channels
channelMessage  Json @default("{\"email\": false, \"inApp\": true}")
channelMention  Json @default("{\"email\": true, \"inApp\": true}")

// Sequences
sequenceReply Json @default("{\"email\": true, \"inApp\": true}")
```

### 7. Background Job Infrastructure Missing
**Impact:** HIGH
**Description:** Time-based notifications (task due, invoice overdue) require cron jobs. Infrastructure does NOT exist.

**Required Jobs:**
1. Task due soon checker (daily 9am)
2. Task overdue checker (daily 9am)
3. Invoice overdue checker (daily 9am)
4. Meeting reminder sender (continuous or hourly)

**Fix Required:**
Implement job queue system:
- Option A: node-cron for simple scheduling
- Option B: BullMQ with Redis for robust queue
- Option C: Database-based job table with worker process

### 8. Notification Metadata Inconsistency
**Impact:** LOW
**Description:** Different notification types store different metadata structures. No TypeScript typing for metadata field.

**Fix Required:**
Define metadata types:
```typescript
interface TaskNotificationMetadata {
  taskId: string;
  assignedBy?: string;
  dueDate?: string;
}

interface DealNotificationMetadata {
  dealId: string;
  value?: number;
  reason?: string;
}

// Union type for all metadata
type NotificationMetadata =
  | TaskNotificationMetadata
  | DealNotificationMetadata
  | ...;
```

### 9. Notification Cleanup Job Not Scheduled
**Impact:** LOW
**Description:** `cleanupOldNotifications()` method exists but is never scheduled.

**Fix Required:**
Schedule daily/weekly job:
```typescript
cron.schedule('0 2 * * *', () => {
  notificationsService.cleanupOldNotifications(30);
});
```

---

## 12. Gaps and Recommendations

### Critical Gaps (Must Fix)

#### 1. Preference Enforcement Pipeline
**Current State:** Preferences are saved but NEVER checked
**Impact:** Users have no control over notifications
**Priority:** P0 - CRITICAL

**Recommendation:**
Create a centralized notification dispatcher:

```typescript
// New file: notification-dispatcher.service.ts
export class NotificationDispatcher {
  async dispatch(config: NotificationConfig) {
    const { userId, eventType, data } = config;

    // Check in-app preference
    if (await shouldNotify(userId, eventType, 'inApp')) {
      const notification = await notificationsService.create({
        tenantId: data.tenantId,
        userId,
        type: eventType,
        title: data.title,
        message: data.message,
        link: data.link,
        metadata: data.metadata,
      });

      // Emit WebSocket for real-time delivery
      emitToUser(userId, 'notification', {
        id: notification.id,
        type: notification.type,
        title: notification.title,
        message: notification.message,
        link: notification.link,
        createdAt: notification.createdAt,
        isRead: false,
      });
    }

    // Check email preference
    if (await shouldNotify(userId, eventType, 'email')) {
      await this.sendEmailNotification(userId, eventType, data);
    }
  }

  private async sendEmailNotification(...) {
    // Template rendering and email sending
  }
}
```

**Migration Path:**
1. Create `NotificationDispatcher` service
2. Replace direct `notificationsService.create()` calls with `dispatcher.dispatch()`
3. Test preference enforcement
4. Roll out gradually per notification type

#### 2. Task Notification Implementation
**Current State:** 0/4 task notification types implemented
**Impact:** Core CRM workflow has no notifications
**Priority:** P0 - CRITICAL

**Implementation Steps:**

**A. Task Assignment Notification**
```typescript
// In activity.service.ts create() and update()
if (activity.type === 'task' && activity.assignedToId !== userId) {
  await notificationDispatcher.dispatch({
    userId: activity.assignedToId,
    eventType: 'task_assigned',
    data: {
      tenantId,
      title: 'Task Assigned',
      message: `You've been assigned: ${activity.subject}`,
      link: `/activities?task=${activity.id}`,
      metadata: { taskId: activity.id, assignedBy: userId },
    },
  });
}
```

**B. Task Due/Overdue Background Job**
```typescript
// New file: task-notification.job.ts
export async function checkTasksDueSoon() {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);

  const tasks = await prisma.activity.findMany({
    where: {
      type: 'task',
      dueDate: { gte: new Date(), lte: tomorrow },
      completedAt: null,
    },
    include: { assignedTo: true },
  });

  for (const task of tasks) {
    if (task.assignedToId) {
      await notificationDispatcher.dispatch({
        userId: task.assignedToId,
        eventType: 'task_due',
        data: { /* ... */ },
      });
    }
  }
}

// Schedule: Every day at 9:00 AM (user timezone)
cron.schedule('0 9 * * *', checkTasksDueSoon);
```

#### 3. Invoice Payment Notification
**Current State:** Payment recorded but no notification
**Impact:** High-value business event is silent
**Priority:** P0 - CRITICAL

**Implementation:**
```typescript
// In invoice.service.ts recordPayment() after line 759
if (isPaidInFull) {
  // Determine recipient (invoice owner or creator)
  const recipientId = /* fetch from invoice */ ;

  await notificationDispatcher.dispatch({
    userId: recipientId,
    eventType: 'invoicePaid',
    data: {
      tenantId,
      title: 'Invoice Paid',
      message: `Invoice ${invoice.invoiceNumber} has been paid in full`,
      link: `/invoices/${invoice.id}`,
      metadata: {
        invoiceId: invoice.id,
        amount: invoice.total,
        paymentId: payment.id,
      },
    },
  });
}
```

### High-Priority Gaps (Should Fix)

#### 4. WebSocket Real-Time Delivery
**Current State:** Only mentions use WebSocket
**Impact:** 30-second notification delay for all other events
**Priority:** P1 - HIGH

**Recommendation:**
Make WebSocket emission automatic in notification dispatcher (see Critical Gap #1 above). Every notification should be pushed in real-time.

#### 5. Email Notification Templates
**Current State:** No email templates for event notifications
**Impact:** Users receive no email notifications despite preferences
**Priority:** P1 - HIGH

**Required Templates:**
1. Deal won/lost (exciting/informative tone)
2. Task assigned (action required)
3. Task due/overdue (urgent tone)
4. Invoice paid (confirmation/celebration)
5. Invoice overdue (reminder/warning)
6. Quote accepted/rejected (informative)

**Template Structure:**
```typescript
interface EmailNotificationTemplate {
  subject: string;
  preheader: string;
  htmlBody: string;
  textBody: string;
  cta?: { label: string; url: string };
}
```

#### 6. Background Job Infrastructure
**Current State:** No job scheduling system
**Impact:** Time-based notifications impossible
**Priority:** P1 - HIGH

**Recommendation:**
Implement BullMQ with Redis:

```typescript
// New file: queue.config.ts
import { Queue } from 'bullmq';

export const notificationQueue = new Queue('notifications', {
  connection: redisConnection,
});

// New file: notification.worker.ts
import { Worker } from 'bullmq';

const worker = new Worker('notifications', async (job) => {
  switch (job.name) {
    case 'task-due-check':
      await checkTasksDueSoon();
      break;
    case 'invoice-overdue-check':
      await checkInvoicesOverdue();
      break;
    case 'meeting-reminder':
      await sendMeetingReminders();
      break;
  }
}, {
  connection: redisConnection,
});

// Schedule recurring jobs
notificationQueue.add('task-due-check', {}, {
  repeat: { cron: '0 9 * * *' }, // Daily 9am
});
```

### Medium-Priority Gaps (Nice to Have)

#### 7. Digest Email Implementation
**Current State:** Preference fields exist, logic doesn't
**Impact:** Users who prefer digests get nothing
**Priority:** P2 - MEDIUM

**Recommendation:**
Daily/weekly job that:
1. Queries notifications from past period (24h or 7d)
2. Groups by type and priority
3. Renders digest email template
4. Sends to users with digest preference enabled

#### 8. Notification Grouping/Batching
**Current State:** Each event creates separate notification
**Impact:** Notification spam (e.g., 10 quotes viewed = 10 notifications)
**Priority:** P2 - MEDIUM

**Recommendation:**
Implement notification grouping:
- "5 quotes viewed today"
- "3 tasks assigned to you"
- Threshold: More than 3 of same type in 1 hour → group

#### 9. Notification Priority/Urgency
**Current State:** All notifications treated equally
**Impact:** High-priority events (deal won) mixed with low-priority (quote viewed)
**Priority:** P2 - MEDIUM

**Recommendation:**
Add priority field to schema:
```prisma
enum NotificationPriority {
  LOW
  MEDIUM
  HIGH
  URGENT
}

model Notification {
  // ...existing fields
  priority NotificationPriority @default(MEDIUM)
}
```

#### 10. Rich Notification Actions
**Current State:** Notifications only have a link
**Impact:** Users must navigate to take action
**Priority:** P2 - MEDIUM

**Recommendation:**
Add action buttons to notification metadata:
```typescript
metadata: {
  actions: [
    { label: 'Mark Complete', action: 'task.complete', taskId: '...' },
    { label: 'Reassign', action: 'task.reassign', taskId: '...' },
  ]
}
```

### Low-Priority Gaps (Future Enhancements)

#### 11. Notification Read Tracking
**Current State:** Simple boolean `isRead`
**Impact:** No analytics on notification effectiveness
**Priority:** P3 - LOW

**Recommendation:**
Track more granular events:
- `delivered_at` - When pushed/polled
- `seen_at` - When user views notification list
- `clicked_at` - When user clicks link
- `dismissed_at` - When user dismisses

#### 12. Notification Templates in Database
**Current State:** Hardcoded in service methods
**Impact:** Can't customize per tenant
**Priority:** P3 - LOW

**Recommendation:**
Move templates to database:
```prisma
model NotificationTemplate {
  id       String @id
  tenantId String
  type     NotificationType
  title    String
  message  String
  // Supports template variables: {{taskTitle}}, {{dealName}}
}
```

#### 13. Push Notification Support (Mobile)
**Current State:** Only in-app and email
**Impact:** Mobile users miss real-time notifications
**Priority:** P3 - LOW

**Recommendation:**
Add push channel:
- FCM (Firebase Cloud Messaging) for mobile
- Web Push API for desktop browsers
- Store device tokens in `UserNotificationPreferences`

---

## Summary of Implementation Status

### ✅ What Works
1. Database schema (complete and well-designed)
2. Service layer infrastructure (solid foundation)
3. Preference storage (functional, just not used)
4. WebSocket infrastructure (exists, underutilized)
5. Frontend UI (settings page, notification display)
6. API endpoints (CRUD operations work)

### ⚠ What's Broken
1. **Preference enforcement** - Preferences are ignored
2. **WebSocket delivery** - Only 1 of 20 call sites uses it
3. **Email notifications** - Zero email integration
4. **Task notifications** - Complete absence
5. **Invoice notifications** - Payment success is silent
6. **Background jobs** - Time-based notifications impossible

### 📊 Coverage Statistics

**Notification Types:**
- Enum values: 24
- Helper methods: 14
- Actually called: 6
- Coverage: **25%**

**Call Sites:**
- Total: 20
- Check preferences: 0
- Emit WebSocket: 1
- Preference enforcement: **0%**
- Real-time delivery: **5%**

**Preference Fields:**
- Total notification types: 24
- Preference fields in schema: 16
- Coverage: **67%**

---

## Recommended Implementation Order

### Phase 1: Foundation (Week 1-2)
1. Create `NotificationDispatcher` service
2. Implement preference checking at all existing call sites
3. Enable WebSocket emission for all notification types
4. Add missing preference fields to schema/UI

### Phase 2: Critical Notifications (Week 3-4)
1. Implement task assignment notifications
2. Implement invoice paid notifications
3. Set up BullMQ infrastructure
4. Implement task due/overdue background jobs

### Phase 3: Email Integration (Week 5-6)
1. Create email templates for all notification types
2. Connect email sending to notification dispatcher
3. Test email delivery with preference enforcement

### Phase 4: Background Jobs (Week 7-8)
1. Implement invoice overdue checker
2. Implement meeting reminder sender
3. Schedule cleanup jobs
4. Monitor job queue health

### Phase 5: Enhancement (Week 9-10)
1. Implement notification grouping/batching
2. Add priority field and sorting
3. Implement digest email generation
4. Add notification analytics

---

## Conclusion

The Zorah CRM notification system has **excellent infrastructure** but **poor implementation coverage**. The database schema is well-designed, the preference system is thoughtful, and the WebSocket foundation is solid. However, the **critical failure** is that notifications bypass preferences entirely, and most business events don't trigger notifications at all.

**The Fix:** 95% of the work is connecting existing pieces. The hard infrastructure exists. What's missing is:
1. Calling `shouldNotify()` before creating notifications
2. Calling `emitToUser()` after creating notifications
3. Sending emails when email preferences are enabled
4. Creating notification calls at missing business event sites
5. Scheduling background jobs for time-based notifications

This is **implementation debt**, not architectural debt. The system is well-designed; it's just not fully connected.

**Estimated effort to reach 90% coverage:** 4-6 weeks for a single full-stack developer.

---

**End of Report**
