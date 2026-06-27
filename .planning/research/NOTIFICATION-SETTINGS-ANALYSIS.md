# Notification Settings Functionality Analysis

**Researched:** 2026-01-20
**Verdict:** PARTIALLY FUNCTIONAL - Settings save to database but are NOT enforced when sending notifications
**Overall Confidence:** HIGH

---

## Executive Summary

The Settings > Notifications page has a **fully functional UI and backend for saving preferences**, but the preferences are **NOT CHECKED when sending notifications**. This is similar to the Profile settings issue - the settings save successfully but don't actually affect system behavior.

**Critical Finding:** The `shouldNotify()` function exists in the notification preferences service to check user preferences before sending notifications, but **it is never called** by any of the notification-sending code.

---

## Notification Settings Inventory

### Global Controls

| Setting | UI | Saves to DB | Checked When Sending | Status |
|---------|----|-----------|-----------------------|--------|
| Email Notifications (global toggle) | ✅ Yes | ✅ Yes (`emailEnabled`) | ❌ No | **SAVES BUT NOT CHECKED** |
| In-App Notifications (global toggle) | ✅ Yes | ✅ Yes (`inAppEnabled`) | ❌ No | **SAVES BUT NOT CHECKED** |

### Deal Notifications

| Setting | UI | Saves to DB | Checked When Sending | Status |
|---------|----|-----------|-----------------------|--------|
| Deal Created | ✅ Yes (Email/In-App toggles) | ✅ Yes (`dealCreated` JSON) | ❌ No | **SAVES BUT NOT CHECKED** |
| Stage Changed | ✅ Yes (Email/In-App toggles) | ✅ Yes (`dealStageChanged` JSON) | ❌ No | **SAVES BUT NOT CHECKED** |
| Deal Won | ✅ Yes (Email/In-App toggles) | ✅ Yes (`dealWon` JSON) | ❌ No | **SAVES BUT NOT CHECKED** |
| Deal Lost | ✅ Yes (Email/In-App toggles) | ✅ Yes (`dealLost` JSON) | ❌ No | **SAVES BUT NOT CHECKED** |

**Default Values:**
- `dealCreated`: Email ✅ / In-App ✅
- `dealStageChanged`: Email ✅ / In-App ✅
- `dealWon`: Email ✅ / In-App ✅
- `dealLost`: Email ❌ / In-App ✅

### Task Notifications

| Setting | UI | Saves to DB | Checked When Sending | Status |
|---------|----|-----------|-----------------------|--------|
| Task Assigned | ✅ Yes (Email/In-App toggles) | ✅ Yes (`taskAssigned` JSON) | ❌ No | **SAVES BUT NOT CHECKED** |
| Task Due Soon | ✅ Yes (Email/In-App toggles) | ✅ Yes (`taskDueSoon` JSON) | ❌ No | **SAVES BUT NOT CHECKED** |
| Task Overdue | ✅ Yes (Email/In-App toggles) | ✅ Yes (`taskOverdue` JSON) | ❌ No | **SAVES BUT NOT CHECKED** |
| Task Completed | ✅ Yes (Email/In-App toggles) | ✅ Yes (`taskCompleted` JSON) | ❌ No | **SAVES BUT NOT CHECKED** |

**Default Values:**
- `taskAssigned`: Email ✅ / In-App ✅
- `taskDueSoon`: Email ✅ / In-App ✅
- `taskOverdue`: Email ✅ / In-App ✅
- `taskCompleted`: Email ❌ / In-App ✅

### Contact Notifications

| Setting | UI | Saves to DB | Checked When Sending | Status |
|---------|----|-----------|-----------------------|--------|
| Contact Created | ✅ Yes (Email/In-App toggles) | ✅ Yes (`contactCreated` JSON) | ❌ No | **SAVES BUT NOT CHECKED** |
| Contact Updated | ✅ Yes (Email/In-App toggles) | ✅ Yes (`contactUpdated` JSON) | ❌ No | **SAVES BUT NOT CHECKED** |

**Default Values:**
- `contactCreated`: Email ❌ / In-App ✅
- `contactUpdated`: Email ❌ / In-App ❌

### Team Notifications

| Setting | UI | Saves to DB | Checked When Sending | Status |
|---------|----|-----------|-----------------------|--------|
| Member Joined | ✅ Yes (Email/In-App toggles) | ✅ Yes (`teamMemberJoined` JSON) | ❌ No | **SAVES BUT NOT CHECKED** |
| Member Left | ✅ Yes (Email/In-App toggles) | ✅ Yes (`teamMemberLeft` JSON) | ❌ No | **SAVES BUT NOT CHECKED** |

**Default Values:**
- `teamMemberJoined`: Email ✅ / In-App ✅
- `teamMemberLeft`: Email ✅ / In-App ✅

### Sequence Notifications

| Setting | UI | Saves to DB | Checked When Sending | Status |
|---------|----|-----------|-----------------------|--------|
| Sequence Completed | ✅ Yes (Email/In-App toggles) | ✅ Yes (`sequenceCompleted` JSON) | ❌ No | **SAVES BUT NOT CHECKED** |
| Sequence Error | ✅ Yes (Email/In-App toggles) | ✅ Yes (`sequenceError` JSON) | ❌ No | **SAVES BUT NOT CHECKED** |

**Default Values:**
- `sequenceCompleted`: Email ✅ / In-App ✅
- `sequenceError`: Email ✅ / In-App ✅

### Invoice Notifications

| Setting | UI | Saves to DB | Checked When Sending | Status |
|---------|----|-----------|-----------------------|--------|
| Invoice Paid | ✅ Yes (Email/In-App toggles) | ✅ Yes (`invoicePaid` JSON) | ❌ No | **SAVES BUT NOT CHECKED** |
| Invoice Overdue | ✅ Yes (Email/In-App toggles) | ✅ Yes (`invoiceOverdue` JSON) | ❌ No | **SAVES BUT NOT CHECKED** |

**Default Values:**
- `invoicePaid`: Email ✅ / In-App ✅
- `invoiceOverdue`: Email ✅ / In-App ✅

### Digest Settings

| Setting | UI | Saves to DB | Sent | Status |
|---------|----|-----------|-----------------------|--------|
| Daily Digest | ✅ Yes (toggle + time) | ✅ Yes (`dailyDigest`, `digestTime`) | ❌ No implementation found | **SAVES BUT NOT SENT** |
| Weekly Digest | ✅ Yes (toggle) | ✅ Yes (`weeklyDigest`) | ❌ No implementation found | **SAVES BUT NOT SENT** |

**Default Values:**
- `dailyDigest`: Disabled (❌)
- `weeklyDigest`: Enabled (✅)
- `digestTime`: "09:00"
- `digestTimezone`: "Africa/Johannesburg"

---

## Code Evidence

### 1. Frontend Implementation (FUNCTIONAL)

**File:** `/Users/joecronje/zorah_crm/frontend/src/components/settings/NotificationSettings.tsx`

The UI has:
- Global email/in-app toggles
- Per-category notifications with dual channel controls (email + in-app)
- Daily/weekly digest toggles
- Proper state management and API integration

**Verification:**
- Uses `useNotificationPreferences()` hook to fetch settings
- Uses `useUpdateNotificationPreferences()` mutation to save changes
- Has proper optimistic updates and error handling
- All 16 notification types are properly rendered with controls

### 2. Backend API (FUNCTIONAL)

**File:** `/Users/joecronje/zorah_crm/backend/src/modules/settings/notification-preferences.routes.ts`

API endpoints:
- `GET /settings/notification-preferences` - Fetch user preferences ✅
- `PATCH /settings/notification-preferences` - Update preferences ✅

**Verification:**
- Proper authentication middleware
- Zod validation for all fields
- Creates preferences with defaults if not exists (upsert pattern)

### 3. Database Storage (FUNCTIONAL)

**File:** `/Users/joecronje/zorah_crm/backend/prisma/schema.prisma` (lines 2533-2581)

```prisma
model UserNotificationPreferences {
  id       String @id @default(uuid())
  userId   String @unique @map("user_id")
  tenantId String @map("tenant_id")

  // Global controls
  emailEnabled Boolean @default(true) @map("email_enabled")
  inAppEnabled Boolean @default(true) @map("in_app_enabled")

  // Per-event preferences (JSON with {email: boolean, inApp: boolean})
  dealCreated      Json @default("{\"email\": true, \"inApp\": true}") @map("deal_created")
  dealStageChanged Json @default("{\"email\": true, \"inApp\": true}") @map("deal_stage_changed")
  dealWon          Json @default("{\"email\": true, \"inApp\": true}") @map("deal_won")
  dealLost         Json @default("{\"email\": false, \"inApp\": true}") @map("deal_lost")
  // ... (all 16 notification types)

  // Digest
  dailyDigest    Boolean @default(false) @map("daily_digest")
  weeklyDigest   Boolean @default(true) @map("weekly_digest")
  digestTime     String  @default("09:00") @map("digest_time")
  digestTimezone String  @default("Africa/Johannesburg") @map("digest_timezone")
}
```

**Verification:** All settings have proper defaults and storage.

### 4. Preference Checking Function (EXISTS BUT UNUSED)

**File:** `/Users/joecronje/zorah_crm/backend/src/modules/settings/notification-preferences.service.ts` (lines 114-137)

```typescript
export async function shouldNotify(
  userId: string,
  event: string,
  channel: 'email' | 'inApp'
): Promise<boolean> {
  const prefs = await prisma.userNotificationPreferences.findUnique({
    where: { userId },
  });

  if (!prefs) return true;

  // Check global toggle first
  if (channel === 'email' && !prefs.emailEnabled) return false;
  if (channel === 'inApp' && !prefs.inAppEnabled) return false;

  // Check specific event preference
  const eventPref = (prefs as Record<string, unknown>)[event];
  if (eventPref && typeof eventPref === 'object') {
    const pref = eventPref as ChannelPreference;
    return pref[channel] ?? true;
  }

  return true;
}
```

**This function is PERFECT** - it checks both global toggles and per-event preferences. **BUT IT'S NEVER CALLED.**

### 5. Notification Sending Code (IGNORES PREFERENCES)

**Examples of notifications being sent WITHOUT checking preferences:**

#### Deal Won Notification
**File:** `/Users/joecronje/zorah_crm/backend/src/modules/deals/deal.service.ts` (lines 774-780)

```typescript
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

**Missing:** No call to `shouldNotify()` before sending.

#### Quote Accepted Notification
**File:** `/Users/joecronje/zorah_crm/backend/src/modules/quotes/quote.service.ts` (lines 1424-1429)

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

**Missing:** No call to `shouldNotify()` before sending.

#### Meeting Booked Notification
**File:** `/Users/joecronje/zorah_crm/backend/src/modules/scheduler/scheduler.service.ts` (lines 1046-1052)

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

**Missing:** No call to `shouldNotify()` before sending.

### 6. Notification Service Helper Methods

**File:** `/Users/joecronje/zorah_crm/backend/src/modules/notifications/notifications.service.ts`

The notification service has helper methods like:
- `notifyTaskAssigned()` (lines 157-173)
- `notifyTaskDue()` (lines 178-194)
- `notifyDealWon()` (lines 241-257)
- `notifyDealLost()` (lines 262-278)
- `notifyQuoteAccepted()` (lines 330-348)
- `notifyMeetingBooked()` (lines 380-404)
- `notifyConversationAssigned()` (lines 413-429)
- `notifyMention()` (lines 434-473)

**All of these methods:**
- Create in-app notifications directly via `this.create()`
- Do NOT check `shouldNotify()` before creating
- Do NOT send email notifications (only in-app)
- Do NOT respect user preferences

### 7. Email Notifications

**Search Result:** No email notifications are actually being sent for any of these events.

**Files checked:**
- `src/modules/email/email.service.ts` - Generic email sending
- `src/modules/email/system-email.service.ts` - System emails only
- No integration between notification preferences and email sending

**Conclusion:** Even the "email" toggle in preferences is completely non-functional because:
1. No code sends notification emails
2. No code checks the email preference even if emails were being sent

### 8. Digest Functionality

**Search Result:** No implementation found for daily or weekly digest emails.

**Files searched:**
- No cron jobs or scheduled tasks found
- No digest email templates found
- `dailyDigest` and `weeklyDigest` fields only appear in schema and preference service

**Conclusion:** Digest settings save but nothing sends digests.

---

## What Actually Works vs. What Doesn't

### ✅ WORKS (Saves Successfully)

1. **UI Controls** - All toggles and switches function correctly
2. **API Endpoints** - GET and PATCH requests work properly
3. **Database Storage** - All preferences persist to `user_notification_preferences` table
4. **Optimistic Updates** - UI updates immediately with rollback on error
5. **Default Values** - New users get sensible defaults

### ❌ DOESN'T WORK (Saved But Not Applied)

1. **Global Email Toggle** - Saved but not checked (no emails sent anyway)
2. **Global In-App Toggle** - Saved but not checked (all in-app notifications still sent)
3. **All 16 Per-Event Toggles** - Saved but not checked when sending notifications
4. **Daily Digest** - Saved but no digest emails are sent
5. **Weekly Digest** - Saved but no digest emails are sent
6. **Digest Time** - Saved but no scheduler uses it
7. **Digest Timezone** - Saved but no scheduler uses it

---

## Current Notification Flow

```
Event Occurs (e.g., Deal Won)
    ↓
Service calls notificationsService.notifyDealWon()
    ↓
Notification created in database (IN-APP ONLY)
    ↓
WebSocket emits to user (if connected)
    ↓
User sees notification in UI
```

**Missing Steps:**
- ❌ Check `shouldNotify(userId, 'dealWon', 'inApp')`
- ❌ Check `shouldNotify(userId, 'dealWon', 'email')`
- ❌ Send email notification if enabled
- ❌ Skip notification if user disabled it

---

## What Would Be Needed to Make This Functional

### 1. Modify Notification Service Methods (CRITICAL)

Each notification helper method needs to:

```typescript
// BEFORE (current - always sends)
async notifyDealWon(tenantId, userId, dealName, dealId, value) {
  return this.create({
    tenantId,
    userId,
    type: 'deal_won',
    title: 'Deal Won! 🎉',
    message: `Congratulations! "${dealName}" has been won`,
    link: `/deals/${dealId}`,
    metadata: { dealId, value },
  });
}

// AFTER (should check preferences)
async notifyDealWon(tenantId, userId, dealName, dealId, value) {
  // Check in-app notification preference
  const shouldSendInApp = await shouldNotify(userId, 'dealWon', 'inApp');
  if (shouldSendInApp) {
    await this.create({
      tenantId,
      userId,
      type: 'deal_won',
      title: 'Deal Won! 🎉',
      message: `Congratulations! "${dealName}" has been won`,
      link: `/deals/${dealId}`,
      metadata: { dealId, value },
    });
  }

  // Check email notification preference
  const shouldSendEmail = await shouldNotify(userId, 'dealWon', 'email');
  if (shouldSendEmail) {
    // TODO: Implement email sending
    await emailService.sendNotificationEmail(userId, {
      subject: 'Deal Won! 🎉',
      template: 'deal-won',
      data: { dealName, dealId, value },
    });
  }
}
```

**Files to modify:**
- `/Users/joecronje/zorah_crm/backend/src/modules/notifications/notifications.service.ts` (all 8+ helper methods)

**Estimated effort:** 2-4 hours (modify all helper methods consistently)

### 2. Implement Email Notification Sending (MEDIUM)

Create email templates and sending logic for each notification type:

**Required:**
- Email templates for each notification type (16 templates)
- Integration with existing `email.service.ts`
- Map notification types to email templates
- Include unsubscribe links (legal requirement)

**Files to create/modify:**
- Email templates (e.g., `templates/notifications/deal-won.html`)
- `/Users/joecronje/zorah_crm/backend/src/modules/email/notification-email.service.ts` (new file)

**Estimated effort:** 8-12 hours (create templates + sending logic)

### 3. Implement Digest Functionality (MEDIUM)

Create scheduled jobs to send daily/weekly digests:

**Required:**
- Cron job or scheduled task runner
- Aggregate notifications since last digest
- Generate digest email from aggregated data
- Respect user's `digestTime` and `digestTimezone`
- Mark which notifications were included in digest

**Files to create:**
- `/Users/joecronje/zorah_crm/backend/src/jobs/notification-digest.job.ts`
- Digest email templates

**Estimated effort:** 12-16 hours (aggregation logic + scheduler + templates)

### 4. Add Preference Checking to All Call Sites (LOW)

Import and use `shouldNotify()` before sending notifications:

**Files with notification calls:**
- `/Users/joecronje/zorah_crm/backend/src/modules/deals/deal.service.ts`
- `/Users/joecronje/zorah_crm/backend/src/modules/quotes/quote.service.ts`
- `/Users/joecronje/zorah_crm/backend/src/modules/scheduler/scheduler.service.ts`
- `/Users/joecronje/zorah_crm/backend/src/modules/inbox/inbox.service.ts`
- `/Users/joecronje/zorah_crm/backend/src/modules/group-automations/group-automation.service.ts`

**Estimated effort:** 1-2 hours (add checks to existing call sites)

---

## Testing Recommendations

To verify the issue:

1. **Open Settings > Notifications**
2. **Turn OFF "In-App Notifications" (global toggle)**
3. **Trigger any notification** (e.g., mark a deal as won)
4. **Expected:** No in-app notification appears
5. **Actual:** In-app notification still appears (bug confirmed)

Alternatively:

1. **Open Settings > Notifications**
2. **Turn OFF "Deal Won" in-app notification**
3. **Mark a deal as won**
4. **Expected:** No notification
5. **Actual:** Notification still appears

---

## Comparison to Profile Settings Issue

**Similarity:** Both save to database but don't apply the saved values.

**Difference:**
- Profile settings: Values save but UI doesn't read them back (theme, timezone, etc.)
- Notification settings: Values save, but notification-sending code doesn't check them before sending

**Root cause:** Same pattern - **settings are stored but not consumed** by the relevant systems.

---

## Metadata

**Files Analyzed:**
1. Frontend: `/Users/joecronje/zorah_crm/frontend/src/components/settings/NotificationSettings.tsx`
2. Frontend Hooks: `/Users/joecronje/zorah_crm/frontend/src/hooks/api/useSettings.ts`
3. Backend Routes: `/Users/joecronje/zorah_crm/backend/src/modules/settings/notification-preferences.routes.ts`
4. Backend Service: `/Users/joecronje/zorah_crm/backend/src/modules/settings/notification-preferences.service.ts`
5. Notifications Service: `/Users/joecronje/zorah_crm/backend/src/modules/notifications/notifications.service.ts`
6. Database Schema: `/Users/joecronje/zorah_crm/backend/prisma/schema.prisma`
7. Notification Call Sites (8 files)

**Confidence Levels:**
- UI Implementation: HIGH (code verified)
- Backend API: HIGH (code verified)
- Database Storage: HIGH (schema verified)
- Preference Checking: HIGH (`shouldNotify()` exists but unused - verified via grep)
- Email Sending: HIGH (no implementation found - verified via grep)
- Digest Sending: HIGH (no implementation found - verified via grep)

**Research Date:** 2026-01-20
**Codebase State:** Latest on `main` branch (commit e739267a)
