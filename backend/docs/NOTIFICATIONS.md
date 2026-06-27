# Notifications System

## Overview

Zorah CRM includes a real-time notification system to keep users informed about important events such as task assignments, email receipts, deal updates, and system alerts.

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    NOTIFICATION FLOW                              │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌──────────────┐    ┌───────────────┐    ┌──────────────────┐  │
│  │   Event      │───▶│  Notification │───▶│   Store in DB    │  │
│  │   Trigger    │    │   Service     │    │   (notifications)│  │
│  └──────────────┘    └───────────────┘    └──────────────────┘  │
│         │                                           │            │
│         ▼                                           ▼            │
│  ┌──────────────┐                         ┌──────────────────┐  │
│  │ Task Assigned│                         │  Frontend Polls  │  │
│  │ Email Recv'd │                         │  every 30 sec    │  │
│  │ Deal Won/Lost│                         │  for updates     │  │
│  │ Sequence Rply│                         └──────────────────┘  │
│  │ System Alert │                                               │
│  └──────────────┘                                               │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
```

## Database Schema

```prisma
enum NotificationType {
  task_assigned     // User assigned to a task
  task_due          // Task due date approaching
  task_completed    // Task marked complete
  email_received    // New email in inbox
  sequence_reply    // Contact replied to sequence
  contact_created   // New contact created
  deal_won          // Deal marked as won
  deal_lost         // Deal marked as lost
  mention           // User mentioned in comment/note
  system            // System announcements
}

model Notification {
  id          String           @id @default(uuid())
  tenantId    String           @map("tenant_id")
  userId      String           @map("user_id")
  type        NotificationType
  title       String
  message     String?
  link        String?          // Optional deep link
  isRead      Boolean          @default(false) @map("is_read")
  readAt      DateTime?        @map("read_at")
  metadata    Json?            // Additional context
  createdAt   DateTime         @default(now()) @map("created_at")

  // Relations
  tenant      Tenant           @relation(...)
  user        User             @relation(...)

  @@index([userId, isRead])
  @@index([userId, createdAt])
  @@index([tenantId, userId])
  @@map("notifications")
}
```

## API Endpoints

All endpoints require authentication.

| Method | Path | Description |
|--------|------|-------------|
| GET | /notifications | Get user's notifications |
| GET | /notifications/unread-count | Get unread notification count |
| PATCH | /notifications/:id/read | Mark notification as read |
| POST | /notifications/mark-all-read | Mark all notifications as read |
| DELETE | /notifications/:id | Delete a notification |

## Request/Response Examples

### Get Notifications

```bash
GET /notifications?unreadOnly=false&limit=50&offset=0
Authorization: Bearer eyJhbG...
```

Query Parameters:
| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| unreadOnly | boolean | false | Only return unread notifications |
| limit | number | 50 | Maximum notifications to return |
| offset | number | 0 | Pagination offset |

Response (200 OK):
```json
{
  "success": true,
  "data": {
    "notifications": [
      {
        "id": "uuid",
        "tenantId": "uuid",
        "userId": "uuid",
        "type": "task_assigned",
        "title": "Task Assigned",
        "message": "You've been assigned: Follow up with client",
        "link": "/activities?task=123",
        "isRead": false,
        "readAt": null,
        "metadata": {
          "taskId": "123",
          "assignedBy": "John Doe"
        },
        "createdAt": "2024-12-31T10:00:00.000Z"
      },
      {
        "id": "uuid",
        "tenantId": "uuid",
        "userId": "uuid",
        "type": "deal_won",
        "title": "Deal Won! 🎉",
        "message": "Congratulations! \"Enterprise Deal\" has been won",
        "link": "/deals/456",
        "isRead": true,
        "readAt": "2024-12-31T09:30:00.000Z",
        "metadata": {
          "dealId": "456",
          "value": 50000
        },
        "createdAt": "2024-12-31T09:00:00.000Z"
      }
    ],
    "unreadCount": 3
  }
}
```

### Get Unread Count

```bash
GET /notifications/unread-count
Authorization: Bearer eyJhbG...
```

Response (200 OK):
```json
{
  "success": true,
  "data": {
    "count": 3
  }
}
```

### Mark as Read

```bash
PATCH /notifications/abc123/read
Authorization: Bearer eyJhbG...
```

Response (200 OK):
```json
{
  "success": true,
  "data": {
    "success": true
  }
}
```

### Mark All as Read

```bash
POST /notifications/mark-all-read
Authorization: Bearer eyJhbG...
```

Response (200 OK):
```json
{
  "success": true,
  "data": {
    "success": true,
    "count": 5
  }
}
```

### Delete Notification

```bash
DELETE /notifications/abc123
Authorization: Bearer eyJhbG...
```

Response (200 OK):
```json
{
  "success": true,
  "data": {
    "success": true
  }
}
```

## Backend Service

Located in `src/modules/notifications/notifications.service.ts`:

### Creating Notifications

```typescript
import { notificationsService } from './modules/notifications';

// Generic notification
await notificationsService.create({
  tenantId: '...',
  userId: '...',
  type: 'system',
  title: 'Welcome!',
  message: 'Welcome to Zorah CRM',
  link: '/dashboard',
  metadata: { source: 'onboarding' }
});

// Specific notification helpers
await notificationsService.notifyTaskAssigned(
  tenantId,
  userId,
  'Follow up with client',
  taskId,
  'John Doe' // assignedBy
);

await notificationsService.notifyEmailReceived(
  tenantId,
  userId,
  'Meeting Request',
  conversationId,
  'client@example.com'
);

await notificationsService.notifySequenceReply(
  tenantId,
  userId,
  'John Smith',
  sequenceId,
  enrollmentId
);

await notificationsService.notifyDealWon(
  tenantId,
  userId,
  'Enterprise Deal',
  dealId,
  50000 // value
);

await notificationsService.notifyDealLost(
  tenantId,
  userId,
  'Small Business Deal',
  dealId,
  'Budget constraints'
);

await notificationsService.notifySystem(
  tenantId,
  userId,
  'Maintenance Notice',
  'System maintenance scheduled for tonight',
  '/settings'
);
```

### Reading Notifications

```typescript
// Get user's notifications
const notifications = await notificationsService.getForUser(userId, {
  unreadOnly: true,
  limit: 20,
  offset: 0
});

// Get unread count
const count = await notificationsService.getUnreadCount(userId);
```

### Managing Notifications

```typescript
// Mark single as read
await notificationsService.markAsRead(notificationId, userId);

// Mark all as read
await notificationsService.markAllAsRead(userId);

// Delete notification
await notificationsService.delete(notificationId, userId);

// Cleanup old notifications (for cron job)
await notificationsService.cleanupOldNotifications(30); // days
```

## Frontend Integration

### React Query Hooks

Located in `src/hooks/api/useNotifications.ts`:

```typescript
import {
  useNotifications,
  useUnreadCount,
  useMarkAsRead,
  useMarkAllAsRead,
  useDeleteNotification,
  formatNotificationTime,
  type Notification,
  type NotificationType
} from '@/hooks/api/useNotifications';

// In component
function NotificationBell() {
  const { data, isLoading } = useNotifications();
  const markAsRead = useMarkAsRead();
  const markAllAsRead = useMarkAllAsRead();

  const notifications = data?.notifications || [];
  const unreadCount = data?.unreadCount || 0;

  const handleClick = (notification: Notification) => {
    if (!notification.isRead) {
      markAsRead.mutate(notification.id);
    }
    if (notification.link) {
      navigate(notification.link);
    }
  };

  return (
    <div>
      <Bell />
      {unreadCount > 0 && <Badge>{unreadCount}</Badge>}
      {notifications.map(n => (
        <div key={n.id} onClick={() => handleClick(n)}>
          <p>{n.title}</p>
          <p>{n.message}</p>
          <p>{formatNotificationTime(n.createdAt)}</p>
        </div>
      ))}
    </div>
  );
}
```

### Auto-Polling

Notifications are automatically polled every 30 seconds:

```typescript
useQuery({
  queryKey: ['notifications'],
  queryFn: fetchNotifications,
  refetchInterval: 30000, // 30 seconds
  staleTime: 10000,       // Consider stale after 10s
});
```

### Time Formatting

The `formatNotificationTime` helper provides human-readable times:

```typescript
formatNotificationTime('2024-12-31T10:00:00Z');
// Returns: "Just now", "5m ago", "2h ago", "3d ago", or "Dec 28, 2024"
```

## Notification Types

| Type | Title | Link Pattern | Use Case |
|------|-------|--------------|----------|
| task_assigned | Task Assigned | /activities?task=:id | User assigned to task |
| task_due | Task Due Soon | /activities?task=:id | Task approaching due date |
| task_completed | Task Completed | /activities?task=:id | Task marked complete |
| email_received | New Email | /inbox/:conversationId | New inbound email |
| sequence_reply | Sequence Reply | /sequences/:sequenceId | Contact replied to sequence |
| contact_created | Contact Created | /contacts/:contactId | New contact added |
| deal_won | Deal Won! 🎉 | /deals/:dealId | Deal closed-won |
| deal_lost | Deal Lost | /deals/:dealId | Deal closed-lost |
| mention | You were mentioned | varies | @mention in comment/note |
| system | System | varies | System announcements |

## Integration Points

### When to Create Notifications

Add notification creation to existing event handlers:

#### Task Assignment (activities module)
```typescript
// In activity.service.ts when assigning task
await notificationsService.notifyTaskAssigned(
  tenantId,
  assigneeId,
  activity.subject,
  activity.id,
  assignerName
);
```

#### Email Received (email module)
```typescript
// In email.service.ts when processing inbound email
await notificationsService.notifyEmailReceived(
  tenantId,
  ownerId,
  message.subject,
  conversation.id,
  senderEmail
);
```

#### Sequence Reply (sequences module)
```typescript
// In tracking.service.ts when reply detected
await notificationsService.notifySequenceReply(
  tenantId,
  enrollment.createdBy,
  contact.firstName + ' ' + contact.lastName,
  enrollment.sequenceId,
  enrollment.id
);
```

#### Deal Status Change (deals module)
```typescript
// In deal.service.ts when stage changes
if (newStage === 'won') {
  await notificationsService.notifyDealWon(
    tenantId,
    deal.ownerId,
    deal.name,
    deal.id,
    deal.value
  );
} else if (newStage === 'lost') {
  await notificationsService.notifyDealLost(
    tenantId,
    deal.ownerId,
    deal.name,
    deal.id,
    lossReason
  );
}
```

## Cleanup Job

For production, set up a scheduled job to clean old notifications:

```typescript
// Run daily via Cloud Scheduler
await notificationsService.cleanupOldNotifications(30);
```

This deletes read notifications older than 30 days.

## File Structure

```
src/modules/notifications/
├── index.ts                   # Module exports
├── notifications.service.ts   # Business logic
└── notifications.routes.ts    # API endpoints

frontend/src/
├── hooks/api/useNotifications.ts  # React Query hooks
└── components/layout/Header.tsx   # Notification bell UI
```

## Future Enhancements

- [ ] WebSocket support for real-time push notifications
- [ ] Email digest for unread notifications
- [ ] Notification preferences per user
- [ ] Browser push notifications
- [ ] Notification grouping/batching

## Changelog

| Date | Change |
|------|--------|
| 2024-12-31 | Initial notifications system implementation |
| 2024-12-31 | Added Notification model to Prisma schema |
| 2024-12-31 | Created notifications.service.ts with helper methods |
| 2024-12-31 | Created notifications.routes.ts with REST endpoints |
| 2024-12-31 | Created useNotifications.ts React Query hooks |
| 2024-12-31 | Updated Header.tsx to use real notifications |
