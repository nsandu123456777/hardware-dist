# Notification System Best Practices Research

**Researched:** 2026-01-20
**Domain:** CRM Notification Systems
**Overall Confidence:** HIGH
**Target System:** Zorah CRM (Node.js/TypeScript, PostgreSQL, Prisma)

## Executive Summary

Modern notification systems for B2B SaaS and CRM platforms have evolved significantly in 2025, with clear patterns emerging around centralized event-driven architectures, intelligent preference management, and multi-channel delivery. This research examines industry best practices from Salesforce, HubSpot, Intercom, and broader SaaS ecosystem patterns to provide actionable recommendations for production-grade notification systems.

**Key findings:**
- Event-driven architecture with centralized notification dispatch is the industry standard
- Domain events pattern + Outbox pattern provides reliable, decoupled notifications
- BullMQ with Redis is the preferred async queue system for Node.js
- Multi-channel preferences with per-event, per-channel granularity are table stakes
- Notification fatigue mitigation through intelligent batching/digests is critical
- WebSocket for real-time + email for async creates optimal UX

**Current Zorah CRM Status:**
The existing notification system has solid foundations (in-app notifications with WebSocket, preference system, basic multi-channel support) but lacks centralized dispatch, event-driven architecture, async processing, and advanced features like batching, deduplication, and proper email delivery.

## 1. Industry Best Practices Overview

### 1.1 Salesforce Notification Architecture (2025)

Salesforce implements notifications using **event-driven architecture with platform events** for internal messaging.

**Key patterns:**
- Platform events for pub/sub within org (LOW confidence: not explicitly checked against Salesforce Platform Event limits)
- Synchronous triggers for critical updates, asynchronous for scalability
- Near real-time notifications via WebSocket delivery
- Event-driven pipelines ensure scalability, low latency, fault tolerance

**Architecture principles:**
- Horizontal scaling on event processors
- Automatic retry for failed workflows
- Push vs pull strategies for real-time delivery
- Metadata-driven services (85,000+ entities)

**Source:** [Salesforce Architects - Event-Driven Architecture](https://architect.salesforce.com/decision-guides/event-driven)

### 1.2 HubSpot Notification Patterns (2025)

HubSpot emphasizes **user control and multi-channel flexibility**.

**Key features:**
- Per-notification-type channel preferences (email, desktop, mobile)
- User-level defaults with super admin overrides (Enterprise)
- Workflow-based automation for custom alerts
- Smart digest notifications for performance trends (Fall 2025)
- Privacy-first: sensitive data notifications stay in-app only

**Best practices:**
- Integrate with collaboration tools (Slack) for contextual delivery
- Customize notifications to focus on high-priority items
- Mobile notifications persist 7 days (matching desktop)
- Filtering and sorting for better notification management

**Source:** [HubSpot User Notifications Documentation](https://knowledge.hubspot.com/user-management/how-to-set-up-user-notifications-in-hubspot)

### 1.3 Intercom Real-Time Architecture

Intercom built real-time messaging in-house rather than using third-party providers, given how core it is to their product.

**Key characteristics:**
- Real-time bidirectional messaging (not just server push)
- Typing indicators for natural conversation flow
- Audio alerts within the app (conversations tab)
- AI-powered Fin agent for instant resolution
- Slack-native integration with threaded replies

**Engineering insight:**
- Decided to build vs buy due to: feature criticality, third-party costs, need for custom control
- Supports email, WhatsApp, voice alongside chat

**Source:** [Intercom Real-Time Messaging](https://www.intercom.com/help/en/articles/258-real-time-messaging-explained)

### 1.4 B2B SaaS Notification Principles (2025)

**Core pillars:** Personalization, omni-channel coverage, continuous optimization

**Multi-channel strategy (2025):**
- 78% of enterprises use 3+ vendors for push/email/SMS
- Comprehensive services support: email, in-app, push, SMS, Slack
- Fractured observability when using multiple vendors

**Essential notification types for B2B:**
- Alert notifications: consumption thresholds, security anomalies, service unavailability, subscription expiry
- Collaboration notifications: assignments, mentions, approvals
- Transactional notifications: confirmations, receipts, status updates

**User experience principles:**
- Avoid overwhelming users (display one at a time)
- Clear, concise microcopy (no jargon)
- Personalize based on user data and feedback
- Proportional feedback to action importance

**Sources:**
- [Effective Notification Service in B2B Context - SuprSend](https://www.suprsend.com/post/what-is-an-effective-notification-service-in-b2b-context---selecting-implementing-and-optimizing-notification-services-for-saas-business)
- [10+ Notification Types For Engaging Users in SaaS](https://userpilot.com/blog/notification-types/)

## 2. Centralized Notification Architecture

### 2.1 Event-Driven Architecture Pattern

**Core components:**
1. **Event Producers** - Domain services emit business events
2. **Event Router/Bus** - Centralized location for audit and control
3. **Event Consumers** - Notification service subscribes to relevant events

**Benefits:**
- Decoupling: producers don't wait for notifications
- Scalability: multiple consumers process in parallel
- Reliability: events stay in queue until processed
- Backpressure handling: queue buffers during spikes

**2025 Best practice:** Start small with one bounded context (e.g., notifications), scale gradually. Invest in governance early (schema registries, AsyncAPI docs, ownership models).

**Key tools:**
- Confluent Schema Registry for centralized schema management
- EventCatalog for documenting events, schemas, ownership
- Apache Flink for stateful stream processing (enterprise-scale)

**Sources:**
- [Event-Driven Architecture - AWS](https://aws.amazon.com/event-driven-architecture/)
- [Event Driven Architecture Done Right - Growin](https://www.growin.com/blog/event-driven-architecture-scale-systems-2025/)

### 2.2 Domain Events + Outbox Pattern

**Domain Events Pattern:**
- Captures significant business changes as immutable events
- "Order Created", "Deal Won", "Task Assigned"
- Events include timestamps, IDs, domain data
- Decouples aggregates within bounded contexts

**Outbox Pattern for reliability:**
1. Domain event raised
2. Event saved to outbox table **within same transaction** as entity
3. Background process reads outbox and publishes to message broker
4. Ensures atomicity between DB operations and message publishing

**Implementation approach:**
```typescript
// Pseudo-code pattern
async createDeal(data) {
  await prisma.$transaction(async (tx) => {
    const deal = await tx.deal.create({ data });

    // Write to outbox table (same transaction)
    await tx.outbox.create({
      data: {
        eventType: 'deal.created',
        aggregateId: deal.id,
        payload: { dealId: deal.id, name: deal.name, ownerId: deal.ownerId },
      },
    });
  });
}
```

**Background processor:**
- Polls outbox table for unpublished events
- Publishes to message queue (BullMQ)
- Marks event as published
- Idempotency keys prevent duplicate processing

**Sources:**
- [Domain Events: Design and Implementation - Microsoft](https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/domain-events-design-implementation)
- [Reliable Messaging with Domain Events and Outbox Pattern](https://dev.to/stevsharp/reliable-messaging-in-net-domain-events-and-the-outbox-pattern-with-ef-core-interceptors-pjp)

### 2.3 Centralized Notification Dispatch Service

**Single responsibility:** Determine WHO should be notified, HOW, and WHEN.

**Service responsibilities:**
1. Receive domain events from queue
2. Fetch user preferences from cache (Redis)
3. Check business rules (quiet hours, frequency limits)
4. Determine channels (email, in-app, push)
5. Create channel-specific jobs (email queue, WebSocket event)
6. Apply deduplication logic
7. Log for audit trail

**Why centralized?**
- Single source of truth for notification logic
- Easier to audit and control
- Consistent preference checking
- Simplified testing and debugging
- Easier to add new notification types

**Anti-pattern:** Scattering notification calls throughout business logic (current Zorah CRM pattern)

**Source:** [Designing a Notification System - Medium](https://medium.com/@bangermadhur/design-a-notification-system-a-complete-system-design-guide-3b20d49298de)

## 3. Notification Preference System

### 3.1 Preference Hierarchy

**Four levels of control:**

1. **Global channel toggles** (master switches)
   - `emailEnabled: boolean`
   - `inAppEnabled: boolean`
   - `pushEnabled: boolean` (if applicable)
   - `smsEnabled: boolean` (if applicable)

2. **Per-event, per-channel preferences**
   ```typescript
   {
     taskAssigned: { email: true, inApp: true },
     dealWon: { email: true, inApp: true },
     dealLost: { email: false, inApp: true },
   }
   ```

3. **Frequency controls**
   - Daily digest: boolean
   - Weekly digest: boolean
   - Digest time: "09:00"
   - Digest timezone: "Africa/Johannesburg"

4. **Quiet hours** (Do Not Disturb)
   - Start time: "18:00"
   - End time: "08:00"
   - Applies to: email, push (NOT in-app)
   - Days: weekdays/weekends/all

**Preference evaluation order:**
```typescript
async shouldNotify(userId, eventType, channel) {
  const prefs = await getPreferences(userId); // from cache

  // 1. Check global toggle
  if (!prefs[`${channel}Enabled`]) return false;

  // 2. Check quiet hours (if email/push)
  if (channel !== 'inApp' && isQuietHours(prefs)) return false;

  // 3. Check event-specific preference
  if (!prefs[eventType]?.[channel]) return false;

  // 4. Check frequency limits (e.g., max 3 emails per day)
  if (await exceedsFrequencyLimit(userId, channel)) return false;

  return true;
}
```

**Sources:**
- [User Preference Service - System Design Handbook](https://www.systemdesignhandbook.com/guides/design-a-notification-system/)
- [PM's Guide to Preference Management - Courier](https://www.courier.com/blog/pm-guide-to-preference-management)

### 3.2 Notification Categories & Grouping

**Category-based preferences:**
Instead of per-event preferences, group by category:

- **Critical alerts** (always send): security, billing, system
- **Collaboration** (high priority): assignments, mentions, approvals
- **Updates** (medium priority): status changes, completions
- **Informational** (low priority): insights, tips, weekly summaries

Users can set preferences per category, reducing configuration complexity.

**Dynamic priority adjustment:**
- Machine learning can learn user engagement patterns
- Adjust priority based on user behavior
- Smart batching: group low-priority, send high-priority immediately

**Source:** [Notification Design Best Practices - Smashing Magazine](https://www.smashingmagazine.com/2025/07/design-guidelines-better-notifications-ux/)

### 3.3 Caching Strategy for Preferences

**Problem:** Querying preferences on every notification creates N+1 queries and database load.

**Solution:** Redis cache with smart invalidation

```typescript
// Cache key pattern
const CACHE_KEY = `prefs:${userId}`;
const CACHE_TTL = 3600; // 1 hour

async getPreferences(userId: string) {
  // Try cache first
  const cached = await redis.get(CACHE_KEY);
  if (cached) return JSON.parse(cached);

  // Cache miss: fetch from DB
  const prefs = await prisma.userNotificationPreferences.findUnique({
    where: { userId },
  });

  // Cache for 1 hour
  await redis.setex(CACHE_KEY, CACHE_TTL, JSON.stringify(prefs));

  return prefs;
}

// Invalidate on update
async updatePreferences(userId: string, updates: any) {
  const updated = await prisma.userNotificationPreferences.update({
    where: { userId },
    data: updates,
  });

  // Invalidate cache
  await redis.del(`prefs:${userId}`);

  return updated;
}
```

**Alternative: Cache-aside pattern with pub/sub**
- Update preferences writes to DB
- Publishes invalidation event to Redis pub/sub
- All notification workers subscribe and invalidate local cache
- Ensures consistency across distributed workers

**Sources:**
- [Redis Caching Best Practices - DragonflyDB](https://www.dragonflydb.io/guides/redis-memory-and-performance-optimization)
- [Intelligent Caching Strategies with Redis - Medium](https://medium.com/@elammarisoufiane/intelligent-caching-strategies-for-high-performance-applications-with-redis-bb3b559d6125)

## 4. Async Notification Processing

### 4.1 Message Queue Architecture

**Why queues are essential:**
- Don't block business logic with notification dispatch
- Handle notification spikes (e.g., 1000 users in tenant, 1 event = 1000 notifications)
- Retry failed deliveries with exponential backoff
- Rate limiting to external APIs (email providers)
- Horizontal scaling (add more workers)

**Queue-based architecture:**
```
Business Logic → Domain Event → Outbox Table
                                    ↓
                            Background Processor
                                    ↓
                            Event Queue (BullMQ)
                                    ↓
                        Notification Dispatch Worker
                            ↓           ↓           ↓
                        Email Queue  WebSocket  Push Queue
```

### 4.2 BullMQ: The Industry Standard for Node.js

**Why BullMQ (2025):**
- Rewrite of Bull with better performance, TypeScript support
- Built on Redis for speed and reliability
- Exactly-once semantics (or at-least-once in worst case)
- Advanced features: rate limiting, retries, priorities, CRON jobs
- Significantly better performance than alternatives (Bull, Bee-Queue, Agenda)

**Design goals:**
- Exactly once delivery semantics
- Easy horizontal scaling (add more workers)
- Consistency and high performance
- Efficient Lua scripts and pipelining

**Key features for notifications:**
- **Delayed jobs**: Schedule notifications for specific times
- **Priority queues**: Critical alerts skip ahead of low-priority
- **Rate limiting**: Respect email provider limits (e.g., 100/min)
- **Retries with backoff**: Auto-retry failed emails
- **Job events**: Track success/failure for observability

**Basic setup:**
```typescript
import { Queue, Worker } from 'bullmq';

// Create queue
const notificationQueue = new Queue('notifications', {
  connection: { host: 'localhost', port: 6379 },
});

// Add job
await notificationQueue.add('send-notification', {
  userId: 'user-123',
  type: 'task_assigned',
  channels: ['email', 'inApp'],
  data: { taskId: 'task-456', title: 'Review proposal' },
});

// Worker to process
const worker = new Worker('notifications', async (job) => {
  const { userId, type, channels, data } = job.data;

  for (const channel of channels) {
    if (await shouldNotify(userId, type, channel)) {
      await dispatchNotification(userId, type, channel, data);
    }
  }
}, { connection: { host: 'localhost', port: 6379 } });
```

**Production considerations:**
- Memory leaks: Always call `job.remove()` after completion
- Redis vs Dragonfly: Dragonfly is Redis-compatible, uses all CPU cores, faster
- Separate queues for different priorities (critical, normal, low)
- Monitor queue depth and processing time (avoid backlog)

**Sources:**
- [BullMQ - Official Documentation](https://docs.bullmq.io)
- [Building a Notification System with BullMQ - Medium](https://medium.com/@somendradev23/how-to-build-a-notification-system-with-bullmq-redis-and-node-js-997fc704ea0b)
- [BullMQ Ultimate Guide - DragonflyDB](https://www.dragonflydb.io/guides/bullmq)

### 4.3 Queue Strategy for Notifications

**Multi-queue approach:**

1. **Event processing queue** (`events`)
   - Processes domain events from outbox
   - Low concurrency (1-2 workers)
   - Fans out to notification queue

2. **Notification dispatch queue** (`notifications`)
   - Checks preferences, applies business rules
   - Medium concurrency (5-10 workers)
   - Creates channel-specific jobs

3. **Email queue** (`emails`)
   - Handles actual email sending
   - Rate limited (e.g., 100 jobs/min)
   - Retry with exponential backoff
   - High concurrency (10-20 workers)

4. **Push notification queue** (`push`)
   - Similar to email queue
   - Different rate limits

**Why separate queues?**
- Different scaling characteristics
- Independent rate limiting
- Isolate failures (email provider down ≠ in-app broken)
- Different retry strategies

**Priority levels:**
```typescript
await notificationQueue.add(
  'send-notification',
  { userId, type, data },
  { priority: type === 'security_alert' ? 1 : 10 } // Lower = higher priority
);
```

**Source:** [Designing a Scalable Notification Service - AlgoMaster](https://blog.algomaster.io/p/design-a-scalable-notification-service)

## 5. Email Notification Best Practices

### 5.1 Transactional vs Marketing Emails

**Transactional emails:**
- Triggered by user action or system event
- Examples: password resets, receipts, task assignments, deal updates
- **Do NOT require unsubscribe link** (if truly transactional)
- High deliverability (80-85% open rates vs 20-25% marketing)
- Use separate IP/subdomain from marketing

**When email needs unsubscribe:**
- Promotional content disguised as transactional
- Bulk notifications without specific trigger
- Weekly digests (arguably promotional)

**Best practice for CRM notifications:**
- Add "Adjust notification preferences" link (in-app settings)
- Don't force unsubscribe (reduces spam complaints)
- Let users control frequency/type rather than binary on/off

**Sources:**
- [Transactional Email Best Practices - Postmark](https://postmarkapp.com/guides/transactional-email-best-practices)
- [When Is It OK To Send Email Without Unsubscribe - Customer.io](https://customer.io/learn/deliverability/unsubscribe-link)

### 5.2 Email Authentication & Deliverability (2025)

**Required authentication (as of 2024/2025):**
- **SPF** (Sender Policy Framework): Authorizes sending IPs
- **DKIM** (DomainKeys Identified Mail): Cryptographic signature
- **DMARC** (Domain-based Message Authentication): Policy for failures

Gmail and Yahoo now **require** these for bulk senders (500+ emails/day).

**2025 updates:**
- Microsoft's May 2025 changes demand stricter DMARC compliance
- One-click unsubscribe in List-Unsubscribe header (new requirement)
- Spam complaint threshold: <0.1% (safe), >0.3% (danger zone)

**Best practices:**
- Separate subdomain for transactional vs marketing
- Use dedicated IP for high-volume transactional
- Include plain text version (accessibility + spam filter friendly)
- Don't vary HTML vs plain text content too much (spam red flag)

**Sources:**
- [State of Email Deliverability 2025 - Mailgun](https://www.mailgun.com/blog/deliverability/state-of-deliverability-takeaways/)
- [Email Deliverability Best Practices 2025 - Tie](https://meettie.com/blog/email-deliverability-best-practices)

### 5.3 Email Service Provider Selection

**Cost comparison (2025):**

| Provider | Entry Plan | Best For |
|----------|-----------|----------|
| **Postmark** | $15/mo (10K emails) | Transactional reliability, simple pricing, developer experience |
| **SendGrid** | $19.95/mo (50K emails) | High volume, marketing + transactional, complex needs |
| **Amazon SES** | $0.10/1K emails | Maximum cost savings, willing to build tooling |

**Recommendation for Zorah CRM:**
- **Start with Postmark** for transactional notifications
  - Reliable deliverability (their core focus)
  - Simple, predictable pricing
  - Excellent developer experience
  - Built-in templates and analytics
- **Consider SendGrid** if you need marketing automation later
- **Avoid SES** unless cost is critical and you have DevOps resources (minimal features)

**Cost optimization strategies:**
1. Don't send unnecessary notifications (check preferences first)
2. Batch digest emails instead of individual emails
3. Use in-app for low-priority notifications
4. Monitor bounce rates (remove invalid emails)
5. Implement frequency caps (max N emails per day per user)

**Sources:**
- [Postmark vs SendGrid Comparison 2025 - Moosend](https://moosend.com/blog/postmark-vs-sendgrid/)
- [Easy and Cost-Effective Transactional Email APIs - NotificationAPI](https://www.notificationapi.com/blog/transactional-email-apis)

### 5.4 Email Template System

**Dynamic templating patterns:**

**Handlebars-based approach:**
```handlebars
<h2>Hi {{firstName}},</h2>
<p>{{assignerName}} assigned you a task: <strong>{{taskTitle}}</strong></p>
<p>Due: {{dueDate}}</p>
<a href="{{actionUrl}}">View Task</a>
```

**Variables from context:**
```typescript
const context = {
  firstName: user.firstName,
  assignerName: assigner.fullName,
  taskTitle: task.title,
  dueDate: formatDate(task.dueDate),
  actionUrl: `${baseUrl}/tasks/${task.id}`,
};

const html = template.render(context);
```

**Best practices:**
- Provide default values: `{{username || "there"}}`
- Don't reference dynamic_content in fallbacks (causes failures)
- Use hard-coded fallbacks for reliability
- Store templates in DB for non-technical users to edit
- Version templates (rollback if needed)

**AI trends (2025):**
- Machine learning determines optimal send time per user
- AI-powered notification timing (analyze engagement patterns)
- Automated content generation (dynamic personalization)

**Sources:**
- [Dynamic Notification Templating - Echobell](https://echobell.one/en/docs/template)
- [Dynamic Templating - Coralogix](https://coralogix.com/docs/user-guides/notification-center/dynamic-templating/)

## 6. Real-Time Notification Patterns

### 6.1 WebSocket vs Server-Sent Events

**Server-Sent Events (SSE):**
- **Unidirectional**: Server → Client only
- **Simpler**: Uses standard HTTP, no protocol upgrade
- **Auto-reconnect**: Built-in reconnection logic
- **Firewall-friendly**: Corporate networks don't block
- **Text-only**: UTF-8 data only
- **Scalability**: Lower overhead than WebSockets

**WebSockets:**
- **Bidirectional**: Client ↔ Server
- **Binary support**: Can send binary data
- **Lower latency**: Persistent connection, no HTTP headers per message
- **Complex**: Requires protocol upgrade, manual reconnection
- **Use case**: Chat, gaming, collaborative editing

**Performance:** Tests show minimal difference in 2025. Choose based on functional requirements.

**Recommendation for CRM notifications:**
- **Use SSE** for notification updates (server push only)
- **Use WebSocket** for chat/inbox features (bidirectional needed)

**Zorah CRM current state:** Already uses WebSocket, which is fine for unified inbox + notifications.

**Fallback strategy:**
- WebSocket connects on page load
- If connection fails, fall back to polling (every 30s)
- Display connection status indicator in UI

**Sources:**
- [WebSockets vs Server-Sent Events - RxDB](https://rxdb.info/articles/websockets-sse-polling-webrtc-webtransport.html)
- [WebSocket vs SSE Comparison - Ably](https://ably.com/blog/websockets-vs-sse)

### 6.2 Connection Management at Scale

**Challenges:**
- Maintaining thousands of concurrent connections
- Reconnection storms (all clients reconnect at once)
- Sticky sessions (load balancer must route to same server)
- Horizontal scaling (pub/sub across servers)

**Solution: Redis Pub/Sub for WebSocket clusters**

```typescript
// Server 1 receives notification event
const notification = { userId: 'user-123', data: {...} };

// Publish to Redis channel
await redis.publish(`user:${userId}`, JSON.stringify(notification));

// All servers subscribe to user channels
redis.subscribe(`user:*`);

redis.on('message', (channel, message) => {
  const userId = channel.split(':')[1];
  const notification = JSON.parse(message);

  // Find connection on this server and send
  const socket = connections.get(userId);
  if (socket) {
    socket.send(notification);
  }
});
```

**Connection tracking:**
```typescript
// When user connects
connections.set(userId, socket);
await redis.sadd('online_users', userId);

// When user disconnects
connections.delete(userId);
await redis.srem('online_users', userId);
```

**Benefits:**
- Notifications sent to any server reach the right user
- Can add/remove servers without downtime
- Easy to query who's online

**Source:** [Real-Time Notification System with Node.js and WebSockets - Codefinity](https://codefinity.com/blog/Real-Time-Notification-System-with-Node.js-and-WebSockets)

### 6.3 Notification Deduplication

**Problem:** User opens app on phone and desktop simultaneously. Same notification delivered twice.

**Solution: Idempotency keys**

```typescript
interface Notification {
  id: string; // unique per notification
  idempotencyKey: string; // userId + eventType + entityId
  // ... other fields
}

// Generate idempotency key
function getIdempotencyKey(userId: string, event: DomainEvent): string {
  return `${userId}:${event.type}:${event.aggregateId}`;
}

// Before creating notification
const key = getIdempotencyKey(userId, event);
const exists = await redis.get(`notif:${key}`);

if (exists) {
  logger.debug('Notification already sent, skipping');
  return;
}

// Create notification
const notification = await createNotification(...);

// Store idempotency key (expire after 24 hours)
await redis.setex(`notif:${key}`, 86400, notification.id);
```

**Time-to-live (TTL) strategies:**
- 24-72 hours for most notifications
- Longer for critical/compliance (30 days)
- Balance between duplicate prevention and memory usage

**Sources:**
- [Idempotency in System Design - DEV Community](https://dev.to/nk_sk_6f24fdd730188b284bf/idempotency-in-system-design-2jcj)
- [Notification Deduplication - Customer.io](https://community.customer.io/campaigns-6/best-way-to-guarantee-idempotency-of-a-particular-notification-512)

## 7. Notification UX Best Practices

### 7.1 Grouping & Prioritization

**Grouping strategies:**
- **By source**: All notifications from a deal grouped
- **By type**: All task assignments in one group
- **By time**: All notifications from last hour
- **By urgency**: Critical, medium, low priority sections

**Visual prioritization:**
- **High priority**: High contrast, icons, sound alert, popup
- **Medium priority**: Standard styling, badge counter
- **Low priority**: Subtle styling, collapsed by default

**Best practices:**
- Consolidate multiple related notifications into one
- Don't stack 10 "Task assigned" - show "5 new tasks assigned"
- Stagger delivery: Don't send 10 notifications at once
- Critical notifications interrupt, low-priority accumulate

**Example grouping logic:**
```typescript
// Group by conversation
"3 new messages in conversation with Acme Corp"

// Group by type
"You have 5 unread task assignments"

// Group by time + type
"Daily summary: 3 deals updated, 5 tasks completed"
```

**Sources:**
- [Notification UX Design Guidelines - Smashing Magazine](https://www.smashingmagazine.com/2025/07/design-guidelines-better-notifications-ux/)
- [Push Notification UX Design Guide 2025 - UXCam](https://uxcam.com/blog/push-notification-guide/)

### 7.2 Read/Unread State Management

**Database schema best practices:**

**Option 1: Simple flag (current Zorah CRM approach)**
```sql
CREATE TABLE notifications (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL,
  is_read BOOLEAN DEFAULT false,
  read_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_notifications_unread ON notifications(user_id, is_read, created_at DESC);
```

**Option 2: Tiered storage (high scale)**
- **Hot storage (Redis)**: Last 24 hours + unread (fast retrieval)
- **Warm storage (PostgreSQL)**: Last 90 days (indexed queries)
- **Cold storage (S3)**: 90+ days (compliance/audit)

**Option 3: Mark-all-as-read optimization**
```sql
-- Instead of updating all rows, store a watermark
CREATE TABLE notification_watermarks (
  user_id UUID PRIMARY KEY,
  last_read_notification_id BIGINT, -- Assumes auto-increment IDs
  marked_read_at TIMESTAMP
);

-- Query: Consider all notifications before watermark as read
SELECT * FROM notifications
WHERE user_id = $1
  AND (
    id > (SELECT last_read_notification_id FROM notification_watermarks WHERE user_id = $1)
    OR is_read = false
  )
ORDER BY created_at DESC;
```

**Caching unread count:**
```typescript
// Cache in Redis
const UNREAD_KEY = `unread:${userId}`;

async getUnreadCount(userId: string): Promise<number> {
  const cached = await redis.get(UNREAD_KEY);
  if (cached) return parseInt(cached);

  const count = await prisma.notification.count({
    where: { userId, isRead: false },
  });

  await redis.setex(UNREAD_KEY, 300, count); // Cache 5 min
  return count;
}

// Invalidate on read
async markAsRead(notificationId: string, userId: string) {
  await prisma.notification.update({
    where: { id: notificationId },
    data: { isRead: true, readAt: new Date() },
  });

  await redis.del(`unread:${userId}`); // Invalidate cache
}
```

**Sources:**
- [Notification System Database Design - DEV Community](https://dev.to/nikl/how-to-design-a-mysql-database-for-your-basic-notification-system-2fln)
- [Scalable Notification System for 50M Users - DEV Community](https://dev.to/ndohjapan/scalable-notification-system-design-for-50-million-users-database-design-4cl)

### 7.3 Deep Linking & Action Buttons

**Deep linking pattern:**
```typescript
interface Notification {
  title: string;
  message: string;
  link: string; // Deep link to specific resource
  actions?: NotificationAction[];
}

interface NotificationAction {
  label: string;
  action: 'navigate' | 'api_call' | 'dismiss';
  url?: string; // For navigate
  endpoint?: string; // For api_call
  method?: 'POST' | 'PUT' | 'DELETE';
}

// Example: Task assignment notification
{
  title: "New task assigned",
  message: "Review proposal document",
  link: "/tasks/task-123", // Opens task detail
  actions: [
    { label: "Mark complete", action: "api_call", endpoint: "/api/tasks/task-123/complete", method: "PUT" },
    { label: "Reassign", action: "navigate", url: "/tasks/task-123?action=reassign" },
    { label: "Dismiss", action: "dismiss" }
  ]
}
```

**Frontend deep linking:**
```typescript
// Parse notification link on app mount
useEffect(() => {
  const params = new URLSearchParams(window.location.search);
  const conversationId = params.get('conversationId');

  if (conversationId) {
    // Open conversation detail, highlight message
    openConversation(conversationId);
  }
}, []);
```

**Security considerations:**
- Validate deep link URLs (prevent XSS)
- Verify user has permission to access linked resource
- Don't include sensitive data in links (use IDs only)

**Sources:**
- [Building Smart Push Notifications with Deep Linking - Medium](https://the-expert-developer.medium.com/building-smart-push-notifications-in-react-native-with-deep-linking-action-buttons-local-6d3a95b8a8c2)
- [Deep Linking for Notifications - Braze](https://www.braze.com/docs/developer_guide/push_notifications/deep_linking)

## 8. Notification Batching & Digests

### 8.1 Batching Strategies

**When to batch:**
- Low-priority events (non-urgent)
- High-volume events (100s per day)
- User prefers consolidated updates

**When NOT to batch:**
- Security alerts
- Critical system failures
- Time-sensitive actions (meeting starting in 5 min)
- Direct user mentions

**Batching patterns:**

**1. Time-based batching**
```typescript
// Collect notifications for 30 minutes, then send
{
  batchWindow: 30 * 60 * 1000, // 30 minutes
  minBatchSize: 2, // Only batch if 2+ notifications
}
```

**2. Count-based batching**
```typescript
// Send when 5 notifications accumulated OR 1 hour passes
{
  batchSize: 5,
  maxWaitTime: 60 * 60 * 1000,
}
```

**3. Smart batching (ML-powered)**
- Analyze user engagement patterns
- Send digest when user typically checks app (e.g., 9 AM)
- Group related notifications intelligently

**Digest frequencies:**
- **Hourly**: High-activity users
- **Daily**: Default for most users (9 AM local time)
- **Weekly**: Low-engagement users (Monday 9 AM)
- **Monthly**: Summary reports only

**Implementation:**
```typescript
// Store pending digest notifications
await redis.sadd(`digest:daily:${userId}`, notificationId);

// CRON job runs at 9 AM per timezone
for (const userId of usersWithDigest) {
  const notificationIds = await redis.smembers(`digest:daily:${userId}`);

  if (notificationIds.length === 0) continue;

  const notifications = await fetchNotifications(notificationIds);
  const grouped = groupNotifications(notifications); // By type/source

  await sendDigestEmail(userId, grouped);
  await redis.del(`digest:daily:${userId}`);
}
```

**Engagement benefits:**
- Apps using digest notifications see **35% higher engagement**
- Opt-out rates reduced by **28%** (Braze research)

**Sources:**
- [Batching & Digest - NotificationAPI](https://www.notificationapi.com/docs/features/digest)
- [Best Practices for Batching/Digest - SuprSend](https://docs.suprsend.com/docs/best-practices-for-batching-digest)

### 8.2 Frequency Controls & Throttling

**Frequency limit patterns:**

**Per-user daily limits:**
```typescript
// Max 3 emails per day
const EMAIL_LIMIT_PER_DAY = 3;

async canSendEmail(userId: string): Promise<boolean> {
  const key = `email_count:${userId}:${getCurrentDate()}`;
  const count = await redis.incr(key);

  if (count === 1) {
    // Set expiry for midnight
    await redis.expireat(key, getMidnightTimestamp());
  }

  return count <= EMAIL_LIMIT_PER_DAY;
}
```

**Global rate limiting (per tenant):**
```typescript
// Max 1000 notifications per tenant per hour
const TENANT_LIMIT_PER_HOUR = 1000;

async canSendForTenant(tenantId: string): Promise<boolean> {
  const key = `tenant_notif:${tenantId}:${getCurrentHour()}`;
  const count = await redis.incr(key);

  if (count === 1) {
    await redis.expire(key, 3600); // Expire after 1 hour
  }

  return count <= TENANT_LIMIT_PER_HOUR;
}
```

**Throttling with BullMQ:**
```typescript
// Limit to 100 emails per minute
const emailQueue = new Queue('emails', {
  limiter: {
    max: 100,
    duration: 60 * 1000, // 1 minute
  },
});
```

**User preference for frequency:**
```typescript
interface NotificationPreferences {
  // ... other prefs
  maxEmailsPerDay: number; // User-configurable
  maxPushPerHour: number;
  respectQuietHours: boolean;
}
```

**Sources:**
- [Notification Digests, Batching, Throttling - Courier](https://www.courier.com/changelog/005-notification-digests-batching-throttling)
- [How to Reduce Notification Fatigue - Courier](https://www.courier.com/blog/how-to-reduce-notification-fatigue-7-proven-product-strategies-for-saas)

## 9. Retry & Failure Handling

### 9.1 Exponential Backoff Pattern

**Why exponential backoff:**
- Avoid overwhelming downstream services during outages
- Give time for transient failures to resolve
- Reduce thundering herd problem (all retries at once)

**Standard pattern:**
```
Attempt 1: Wait 1 second
Attempt 2: Wait 2 seconds
Attempt 3: Wait 4 seconds
Attempt 4: Wait 8 seconds
Attempt 5: Wait 16 seconds
...
Attempt N: Wait min(2^N, maxBackoff) seconds
```

**With jitter (randomization):**
```typescript
function calculateBackoff(attemptNumber: number, maxBackoff = 60000): number {
  const exponential = Math.min(Math.pow(2, attemptNumber) * 1000, maxBackoff);
  const jitter = Math.random() * 1000; // Add 0-1s randomness
  return exponential + jitter;
}
```

**Jitter prevents:** All failed jobs retrying at exact same time (cascade failure)

**Industry examples:**

**Amazon SNS:**
- 10 retries with exponential backoff (1-60 seconds)
- 35 retries with fixed 60-second interval
- Total: 50 attempts before giving up
- Dead-letter queue (DLQ) for undeliverable messages

**Google Cloud Tasks:**
- `minBackoff` and `maxBackoff` parameters
- Increases delay exponentially up to max
- Prevents excessive delays with cap

**Sources:**
- [Amazon SNS Message Delivery Retries](https://docs.aws.amazon.com/sns/latest/dg/sns-message-delivery-retries.html)
- [Retry with Backoff Pattern - AWS Prescriptive Guidance](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/retry-backoff.html)

### 9.2 Dead Letter Queues (DLQ)

**Purpose:** Store jobs that fail after all retry attempts

**Implementation with BullMQ:**
```typescript
const emailQueue = new Queue('emails', {
  defaultJobOptions: {
    attempts: 5,
    backoff: {
      type: 'exponential',
      delay: 1000, // Start with 1 second
    },
  },
});

// Worker with failure handling
const worker = new Worker('emails', async (job) => {
  await sendEmail(job.data);
}, {
  failed: async (job, err) => {
    if (job.attemptsMade >= 5) {
      // Move to DLQ after all attempts failed
      await dlqQueue.add('failed-email', {
        originalJob: job.data,
        error: err.message,
        attempts: job.attemptsMade,
        failedAt: new Date(),
      });

      // Alert engineering team
      await alertTeam({
        title: 'Email delivery failed after retries',
        data: job.data,
        error: err.message,
      });
    }
  },
});
```

**DLQ monitoring:**
- Dashboard showing DLQ depth
- Alert if DLQ grows beyond threshold
- Periodic review and manual retry/fix

**Retry strategies by error type:**
```typescript
async function shouldRetry(error: Error): Promise<boolean> {
  // Retry transient errors
  if (error.code === 'ECONNRESET') return true;
  if (error.code === 'ETIMEDOUT') return true;
  if (error.statusCode >= 500) return true; // 5xx server errors
  if (error.statusCode === 429) return true; // Rate limited

  // Don't retry permanent errors
  if (error.statusCode === 400) return false; // Bad request
  if (error.statusCode === 404) return false; // Not found
  if (error.message.includes('Invalid email')) return false;

  return false; // Default: don't retry unknown errors
}
```

**Source:** [Best Practices for Retry Pattern - Medium](https://harish-bhattbhatt.medium.com/best-practices-for-retry-pattern-f29d47cd5117)

### 9.3 At-Least-Once vs Exactly-Once Delivery

**At-Least-Once (practical approach):**
- Notification may be delivered multiple times
- Requires idempotency on consumer side
- Simpler to implement, more reliable
- **Recommended for notifications**

**Exactly-Once (theoretical ideal):**
- Notification delivered exactly once, guaranteed
- Extremely difficult in distributed systems
- High complexity, potential performance cost
- Not worth it for notifications (users don't care about duplicates much)

**Idempotency keys for at-least-once:**
```typescript
// Generate unique key for each notification
const idempotencyKey = `${userId}:${eventType}:${aggregateId}:${eventTimestamp}`;

// Check before processing
const processed = await redis.get(`processed:${idempotencyKey}`);
if (processed) {
  logger.debug('Already processed, skipping');
  return; // Deduplicate
}

// Process notification
await sendNotification(...);

// Mark as processed (expire after 24 hours)
await redis.setex(`processed:${idempotencyKey}`, 86400, '1');
```

**Source:** [Idempotency Patterns in Distributed Systems - Architecture Weekly](https://www.architecture-weekly.com/p/deduplication-in-distributed-systems)

## 10. Cost Optimization Strategies

### 10.1 Minimize Unnecessary Notifications

**Check preferences BEFORE creating notification:**
```typescript
// ❌ Bad: Create notification, then check preferences
const notification = await createNotification(userId, data);
if (!await shouldNotify(userId, type, 'email')) {
  return; // Wasted DB write
}

// ✅ Good: Check preferences first
if (!await shouldNotify(userId, type, 'email')) {
  logger.debug('User opted out, skipping notification');
  return;
}

const notification = await createNotification(userId, data);
```

**Batch preference checks:**
```typescript
// ❌ Bad: N+1 queries for N users
for (const userId of userIds) {
  if (await shouldNotify(userId, type, 'email')) {
    await sendNotification(userId, ...);
  }
}

// ✅ Good: Fetch all preferences at once
const preferences = await fetchPreferencesForUsers(userIds);
const usersToNotify = userIds.filter(userId =>
  checkPreferences(preferences[userId], type, 'email')
);

await sendNotificationsBatch(usersToNotify, ...);
```

### 10.2 Email Cost Optimization

**Strategies:**

1. **Use in-app for low-priority**
   - "Task completed" → In-app only
   - "Deal updated" → In-app only
   - Save email for important/urgent

2. **Daily digest instead of individual emails**
   - 10 individual emails → 1 digest email
   - 10x cost savings
   - Better UX (less inbox clutter)

3. **Intelligent defaults**
   - Email disabled by default for noisy events
   - Require user opt-in for frequent notifications

4. **Monitor and remove bounced emails**
   ```typescript
   // Webhook from email provider
   async handleBounce(email: string, bounceType: 'hard' | 'soft') {
     if (bounceType === 'hard') {
       // Permanent failure: remove from list
       await suppressEmail(email, 'hard_bounce');
     } else {
       // Temporary failure: retry later
       await markForRetry(email);
     }
   }
   ```

5. **Respect frequency limits**
   - Max 3 emails per day per user
   - Excess notifications → digest or skip

**Cost comparison:**
- Postmark: $15/mo for 10K emails = $0.0015/email
- SendGrid: $19.95/mo for 50K emails = $0.0004/email
- Amazon SES: $0.10/1K emails = $0.0001/email

**At 100K emails/month:**
- Postmark: $150/mo (10 units × $15)
- SendGrid: $39.90/mo (2 units × $19.95)
- SES: $10/mo (but requires infrastructure)

**Recommendation:** Start with Postmark for simplicity, move to SendGrid if volume grows beyond 50K/month.

### 10.3 Database Optimization

**Efficient indexing:**
```sql
-- Current Zorah CRM indexes
CREATE INDEX idx_notifications_unread ON notifications(user_id, is_read, created_at DESC);
CREATE INDEX idx_notifications_user_created ON notifications(user_id, created_at);

-- Additional recommended indexes
CREATE INDEX idx_notifications_tenant_user ON notifications(tenant_id, user_id);

-- Partial index for unread (smaller, faster)
CREATE INDEX idx_notifications_unread_only ON notifications(user_id, created_at DESC)
WHERE is_read = false;
```

**Partition for scale:**
```sql
-- Partition by month for high-volume tenants
CREATE TABLE notifications (
  -- ... columns
) PARTITION BY RANGE (created_at);

CREATE TABLE notifications_2026_01 PARTITION OF notifications
  FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');

-- Monthly job creates next month's partition
```

**Automatic cleanup:**
```typescript
// Daily cron job
async cleanupOldNotifications() {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - 30); // 30 days ago

  const result = await prisma.notification.deleteMany({
    where: {
      isRead: true,
      createdAt: { lt: cutoffDate },
    },
  });

  logger.info({ deleted: result.count }, 'Cleaned up old notifications');
}
```

**JSONB for flexible metadata:**
```sql
-- Current schema already uses Json for metadata ✅
metadata Json?

-- Index metadata fields if queried frequently
CREATE INDEX idx_notifications_metadata_conversation
ON notifications USING GIN ((metadata->'conversationId'));
```

**Sources:**
- [Notification System Database Design - Medium](https://tannguyenit95.medium.com/designing-a-notification-system-1da83ca971bc)
- [Scalable Notification System Database Design - DEV](https://dev.to/ndohjapan/scalable-notification-system-design-for-50-million-users-database-design-4cl)

## 11. Anti-Patterns to Avoid

### 11.1 Scattering Notification Logic

**❌ Anti-pattern: Notifications in business logic**
```typescript
// deals.service.ts
async updateDealStage(dealId: string, stageId: string) {
  const deal = await prisma.deal.update({
    where: { id: dealId },
    data: { stageId },
    include: { owner: true },
  });

  // ❌ Tight coupling: business logic knows about notifications
  if (deal.stage === 'won') {
    await notificationsService.notifyDealWon(
      deal.tenantId,
      deal.ownerId,
      deal.name,
      deal.id,
      deal.value
    );
  }

  return deal;
}
```

**✅ Better: Domain events + centralized dispatch**
```typescript
// deals.service.ts
async updateDealStage(dealId: string, stageId: string) {
  const deal = await prisma.$transaction(async (tx) => {
    const updated = await tx.deal.update({
      where: { id: dealId },
      data: { stageId },
    });

    // ✅ Emit domain event (write to outbox)
    await tx.outbox.create({
      data: {
        eventType: 'deal.stage_changed',
        aggregateId: dealId,
        payload: {
          dealId,
          stageId,
          previousStageId: deal.stageId,
          ownerId: deal.ownerId,
        },
      },
    });

    return updated;
  });

  return deal;
}

// notification-dispatcher.service.ts
async handleDealStageChanged(event: DomainEvent) {
  const { stageId, dealId, ownerId } = event.payload;

  // Fetch deal details
  const deal = await prisma.deal.findUnique({ where: { id: dealId } });

  // Determine notification type
  if (deal.stage === 'won') {
    await dispatchNotification({
      type: 'deal_won',
      userId: ownerId,
      data: { dealId, dealName: deal.name, value: deal.value },
    });
  } else if (deal.stage === 'lost') {
    await dispatchNotification({
      type: 'deal_lost',
      userId: ownerId,
      data: { dealId, dealName: deal.name },
    });
  }
}
```

**Why this is better:**
- Business logic doesn't depend on notification service
- Easy to add/change notification logic without touching deals
- Can replay events to re-send notifications
- Testable in isolation

### 11.2 N+1 Preference Queries

**❌ Anti-pattern: Query preferences per user**
```typescript
async notifyTeamMembers(teamMemberIds: string[], event: Event) {
  for (const userId of teamMemberIds) {
    // ❌ N+1: One query per user
    const shouldSend = await shouldNotify(userId, event.type, 'email');

    if (shouldSend) {
      await sendNotification(userId, event);
    }
  }
}
```

**✅ Better: Batch fetch + cache**
```typescript
async notifyTeamMembers(teamMemberIds: string[], event: Event) {
  // Fetch all preferences in one query
  const preferences = await prisma.userNotificationPreferences.findMany({
    where: { userId: { in: teamMemberIds } },
  });

  // Build lookup map
  const prefsMap = new Map(preferences.map(p => [p.userId, p]));

  // Filter users who should be notified
  const usersToNotify = teamMemberIds.filter(userId => {
    const userPrefs = prefsMap.get(userId);
    return checkShouldNotify(userPrefs, event.type, 'email');
  });

  // Batch create notifications
  await prisma.notification.createMany({
    data: usersToNotify.map(userId => ({
      userId,
      tenantId: event.tenantId,
      type: event.type,
      title: event.title,
      message: event.message,
    })),
  });
}
```

**Even better: Cache preferences in Redis**
```typescript
// Single Redis query (pipelined)
const pipeline = redis.pipeline();
teamMemberIds.forEach(userId => {
  pipeline.get(`prefs:${userId}`);
});
const results = await pipeline.exec();

// Parse cached preferences
const preferences = results.map(([err, data]) =>
  data ? JSON.parse(data) : null
);
```

### 11.3 Blocking Main Thread

**❌ Anti-pattern: Synchronous notification sending**
```typescript
async createTask(data: CreateTaskInput) {
  const task = await prisma.task.create({ data });

  // ❌ Blocks response while sending notifications
  if (task.assigneeId) {
    await notificationsService.notifyTaskAssigned(...);
    await emailService.sendTaskAssignedEmail(...);
  }

  return task; // User waits for notification to send
}
```

**✅ Better: Fire and forget (queue job)**
```typescript
async createTask(data: CreateTaskInput) {
  const task = await prisma.task.create({ data });

  // ✅ Queue notification job (non-blocking)
  if (task.assigneeId) {
    await notificationQueue.add('task-assigned', {
      taskId: task.id,
      assigneeId: task.assigneeId,
      tenantId: task.tenantId,
    });
  }

  return task; // Returns immediately
}
```

**Even better: Domain events (decoupled)**
```typescript
async createTask(data: CreateTaskInput) {
  const task = await prisma.$transaction(async (tx) => {
    const created = await tx.task.create({ data });

    // Write event to outbox (same transaction)
    if (created.assigneeId) {
      await tx.outbox.create({
        data: {
          eventType: 'task.assigned',
          aggregateId: created.id,
          payload: { taskId: created.id, assigneeId: created.assigneeId },
        },
      });
    }

    return created;
  });

  return task; // Returns immediately, event processed async
}
```

### 11.4 Over-Notification (Notification Fatigue)

**Symptoms:**
- Users receiving 50+ notifications per day
- Low notification engagement (users ignore)
- High opt-out rates
- Complaints about "too many emails"

**Causes:**
- All events trigger notifications by default
- No frequency limits
- No batching/digesting
- No user control

**Solutions:**

1. **Intelligent defaults**: Only notify for important events
   ```typescript
   // Good defaults
   taskAssigned: { email: true, inApp: true }  // Important
   taskCompleted: { email: false, inApp: true } // Less important
   contactUpdated: { email: false, inApp: false } // Noise
   ```

2. **Frequency limits**: Max N notifications per day
   ```typescript
   const MAX_EMAILS_PER_DAY = 3;
   ```

3. **Batching**: Group related low-priority notifications
   ```typescript
   // Instead of 10 emails: "Task completed"
   // Send 1 email: "10 tasks completed today"
   ```

4. **User education**: Show notification volume in settings
   ```typescript
   "You received 45 notifications last week. Consider enabling digest mode."
   ```

**Source:** [SaaS Notifications: 5 UX Mistakes - Merveilleux Design](https://www.merveilleux.design/en/blog/article/ux-notification-management-for-digital-products)

### 11.5 No Audit Trail

**❌ Anti-pattern: Delete notifications permanently**
```typescript
// User dismisses notification
await prisma.notification.delete({ where: { id } });
// ❌ Lost forever, can't audit or debug
```

**✅ Better: Soft delete with dismissal tracking**
```typescript
// Add dismissed_at column
dismissed_at DateTime?

// Soft delete
await prisma.notification.update({
  where: { id },
  data: { dismissedAt: new Date() },
});

// Query only non-dismissed
await prisma.notification.findMany({
  where: { userId, dismissedAt: null },
});
```

**Even better: Event sourcing**
- Store all notification events (created, read, dismissed)
- Reconstruct state from events
- Perfect audit trail for compliance
- Can replay events to fix bugs

**Source:** [Audit Trail and Event Sourcing - Yields](https://www.yields.io/blog/audit-trail-and-event-sourcing-in-chiron/)

## 12. Recommendations for Zorah CRM

### 12.1 Current State Assessment

**Strengths:**
- ✅ In-app notifications with WebSocket delivery
- ✅ Basic preference system with per-event, per-channel control
- ✅ Notification types enum (good type safety)
- ✅ Basic helper methods for common notification types
- ✅ Unread count tracking
- ✅ Mark as read / mark all as read
- ✅ Cleanup job for old notifications

**Gaps:**
- ❌ No centralized notification dispatch (scattered throughout business logic)
- ❌ No event-driven architecture (tight coupling)
- ❌ No async queue processing (notifications sent synchronously)
- ❌ No email sending (only in-app)
- ❌ No batching/digest support
- ❌ No quiet hours implementation
- ❌ No frequency limits
- ❌ No deduplication
- ❌ No retry logic for failed notifications
- ❌ No audit trail beyond basic read/unread
- ❌ Preference caching not implemented (potential N+1 queries)

**Confidence:** HIGH (based on code review of notifications.service.ts and notification-preferences.service.ts)

### 12.2 Recommended Architecture

**Phase 1: Foundation (Must-Have)**

1. **Implement BullMQ queue system**
   ```
   npm install bullmq ioredis
   ```

2. **Create event queue for domain events**
   ```typescript
   // events.queue.ts
   export const eventsQueue = new Queue('events', {
     connection: redis,
   });
   ```

3. **Add outbox table to schema**
   ```prisma
   model Outbox {
     id            String   @id @default(uuid())
     eventType     String   @map("event_type")
     aggregateId   String   @map("aggregate_id")
     aggregateType String   @map("aggregate_type")
     payload       Json
     published     Boolean  @default(false)
     publishedAt   DateTime? @map("published_at")
     createdAt     DateTime @default(now()) @map("created_at")

     @@index([published, createdAt])
     @@map("outbox")
   }
   ```

4. **Create notification dispatcher service**
   ```typescript
   // notification-dispatcher.service.ts
   class NotificationDispatcher {
     async dispatch(event: DomainEvent) {
       // 1. Determine recipients
       const recipients = await this.getRecipients(event);

       // 2. Check preferences for each recipient
       const toNotify = await this.filterByPreferences(recipients, event);

       // 3. Create notification jobs
       for (const { userId, channels } of toNotify) {
         await notificationQueue.add('send-notification', {
           userId,
           eventType: event.type,
           channels,
           data: event.payload,
         });
       }
     }
   }
   ```

5. **Replace direct notification calls with events**
   ```typescript
   // Before
   await notificationsService.notifyTaskAssigned(...);

   // After
   await eventsQueue.add('task.assigned', {
     taskId: task.id,
     assigneeId: task.assigneeId,
     assignedBy: currentUserId,
   });
   ```

**Phase 2: Email Notifications (High Priority)**

1. **Add Postmark for transactional emails**
   ```
   npm install postmark
   ```

2. **Create email templates**
   - Store in DB for non-technical editing
   - Use Handlebars for variable substitution
   - Include unsubscribe link (points to preferences)

3. **Implement email queue**
   ```typescript
   const emailQueue = new Queue('emails', {
     connection: redis,
     limiter: { max: 100, duration: 60000 }, // 100/min
   });
   ```

4. **Add email delivery tracking**
   ```prisma
   model NotificationDelivery {
     id                String   @id @default(uuid())
     notificationId    String   @map("notification_id")
     channel           String   // 'email', 'inApp', 'push'
     status            String   // 'pending', 'sent', 'failed'
     attempts          Int      @default(0)
     lastAttemptAt     DateTime? @map("last_attempt_at")
     deliveredAt       DateTime? @map("delivered_at")
     errorMessage      String?  @map("error_message")

     @@index([notificationId, channel])
     @@map("notification_deliveries")
   }
   ```

**Phase 3: Advanced Features (Nice-to-Have)**

1. **Implement digest system**
   - Daily digest preference
   - Weekly digest preference
   - CRON job to send digests
   - Group notifications by type/source

2. **Add quiet hours**
   ```typescript
   interface NotificationPreferences {
     quietHoursEnabled: boolean;
     quietHoursStart: string; // "22:00"
     quietHoursEnd: string;   // "08:00"
     quietHoursDays: string[]; // ["mon", "tue", "wed", "thu", "fri"]
   }
   ```

3. **Implement frequency limits**
   ```typescript
   maxEmailsPerDay: 3,
   maxPushPerHour: 5,
   ```

4. **Add deduplication**
   - Redis-based idempotency keys
   - TTL of 24 hours

5. **Notification grouping in UI**
   - Group by conversation
   - Group by type
   - Collapsible sections

**Phase 4: Optimization (Scale)**

1. **Preference caching**
   - Redis cache with 1-hour TTL
   - Invalidate on update

2. **Connection pooling for Redis**
   - Reuse connections across workers

3. **Partition notifications table**
   - Monthly partitions for high volume

4. **Implement tiered storage**
   - Hot: Redis (24 hours + unread)
   - Warm: PostgreSQL (90 days)
   - Cold: Archive/delete (90+ days)

### 12.3 Migration Strategy

**Step 1: Add infrastructure (non-breaking)**
- Install BullMQ and Redis
- Add outbox table
- Create queue services

**Step 2: Migrate one module (pilot)**
- Choose low-risk module (e.g., tasks)
- Replace direct notification calls with events
- Monitor and verify

**Step 3: Gradually migrate other modules**
- Deals → Events
- Conversations → Events
- Quotes → Events

**Step 4: Add email notifications**
- Integrate Postmark
- Create templates
- Roll out per event type

**Step 5: Advanced features**
- Digests
- Quiet hours
- Frequency limits

**Step 6: Optimize**
- Caching
- Partitioning
- Monitoring

### 12.4 Database Schema Changes

**Add to existing schema:**

```prisma
// Outbox for domain events
model Outbox {
  id            String    @id @default(uuid())
  eventType     String    @map("event_type")
  aggregateId   String    @map("aggregate_id")
  aggregateType String    @map("aggregate_type")
  payload       Json
  published     Boolean   @default(false)
  publishedAt   DateTime? @map("published_at")
  createdAt     DateTime  @default(now()) @map("created_at")

  @@index([published, createdAt])
  @@map("outbox")
}

// Track email/push delivery status
model NotificationDelivery {
  id             String    @id @default(uuid())
  notificationId String    @map("notification_id")
  channel        String    // 'email', 'inApp', 'push', 'sms'
  status         String    // 'pending', 'sent', 'failed', 'bounced'
  attempts       Int       @default(0)
  lastAttemptAt  DateTime? @map("last_attempt_at")
  deliveredAt    DateTime? @map("delivered_at")
  errorMessage   String?   @map("error_message")
  externalId     String?   @map("external_id") // Postmark message ID
  metadata       Json?
  createdAt      DateTime  @default(now()) @map("created_at")
  updatedAt      DateTime  @updatedAt @map("updated_at")

  notification Notification @relation(fields: [notificationId], references: [id], onDelete: Cascade)

  @@index([notificationId, channel])
  @@index([status, createdAt])
  @@map("notification_deliveries")
}

// Update Notification model
model Notification {
  // ... existing fields
  deliveries NotificationDelivery[]
}

// Update UserNotificationPreferences
model UserNotificationPreferences {
  // ... existing fields

  // Add quiet hours
  quietHoursEnabled Boolean @default(false) @map("quiet_hours_enabled")
  quietHoursStart   String  @default("22:00") @map("quiet_hours_start")
  quietHoursEnd     String  @default("08:00") @map("quiet_hours_end")

  // Add frequency limits
  maxEmailsPerDay   Int     @default(5) @map("max_emails_per_day")
  maxPushPerHour    Int     @default(10) @map("max_push_per_hour")
}
```

### 12.5 Code Organization

**Recommended structure:**

```
src/
├── modules/
│   ├── notifications/
│   │   ├── notifications.service.ts           # In-app notification CRUD (keep)
│   │   ├── notifications.routes.ts            # API routes (keep)
│   │   ├── notification-dispatcher.service.ts # NEW: Central dispatch logic
│   │   ├── notification-channels/             # NEW: Channel implementations
│   │   │   ├── email-channel.service.ts
│   │   │   ├── push-channel.service.ts
│   │   │   └── websocket-channel.service.ts
│   │   ├── notification-templates/            # NEW: Template management
│   │   │   ├── template.service.ts
│   │   │   └── templates/                     # Handlebars templates
│   │   ├── queues/                            # NEW: Queue definitions
│   │   │   ├── events.queue.ts
│   │   │   ├── notifications.queue.ts
│   │   │   └── emails.queue.ts
│   │   └── workers/                           # NEW: Queue workers
│   │       ├── event-processor.worker.ts
│   │       ├── notification-dispatcher.worker.ts
│   │       └── email-sender.worker.ts
│   ├── settings/
│   │   ├── notification-preferences.service.ts # Keep, add caching
│   │   └── notification-preferences.routes.ts
│   └── [other modules]/
│       └── [module].events.ts                  # NEW: Domain events per module
└── services/
    ├── outbox.service.ts                       # NEW: Outbox pattern
    └── domain-events.service.ts                # NEW: Event emission helper
```

**Example domain event emission:**

```typescript
// src/modules/deals/deals.service.ts
import { domainEvents } from '../../services/domain-events.service.js';

async updateDealStage(dealId: string, stageId: string) {
  const deal = await prisma.$transaction(async (tx) => {
    const updated = await tx.deal.update({
      where: { id: dealId },
      data: { stageId },
      include: { stage: true, owner: true },
    });

    // Emit domain event
    await domainEvents.emit(tx, {
      type: 'deal.stage_changed',
      aggregateId: dealId,
      aggregateType: 'deal',
      payload: {
        dealId: updated.id,
        dealName: updated.name,
        stageId: updated.stageId,
        stageName: updated.stage.name,
        ownerId: updated.ownerId,
        tenantId: updated.tenantId,
      },
    });

    return updated;
  });

  return deal;
}
```

### 12.6 What NOT to Do

**Avoid these common mistakes:**

1. **Don't send notifications before checking preferences**
   - Always check `shouldNotify()` first
   - Prevents wasted DB writes and API calls

2. **Don't query preferences per user in a loop (N+1)**
   - Batch fetch preferences
   - Use Redis cache

3. **Don't block API responses for notification sending**
   - Always use async queues
   - Return immediately to user

4. **Don't scatter notification logic throughout codebase**
   - Centralize in notification dispatcher
   - Use domain events for decoupling

5. **Don't send all events as email by default**
   - Email should be opt-in for most events
   - Reserve email for important notifications

6. **Don't forget retry logic for emails**
   - Email providers fail temporarily
   - Use exponential backoff

7. **Don't ignore notification fatigue**
   - Implement frequency limits
   - Offer digest mode
   - Respect quiet hours

8. **Don't delete notifications permanently**
   - Soft delete for audit trail
   - Archive old notifications

9. **Don't hard-code notification messages**
   - Use templates for flexibility
   - Allow non-technical users to edit

10. **Don't skip monitoring**
    - Track queue depth
    - Monitor delivery success rates
    - Alert on DLQ growth

## 13. Monitoring & Observability

**Key metrics to track:**

1. **Queue metrics**
   - Queue depth (jobs waiting)
   - Processing time (avg, p95, p99)
   - Failed jobs count
   - DLQ depth

2. **Notification metrics**
   - Notifications created per hour
   - Notifications sent per channel
   - Delivery success rate
   - Bounce rate (email)

3. **User engagement**
   - Open rate (emails)
   - Click-through rate
   - Read rate (in-app)
   - Opt-out rate

4. **Performance metrics**
   - Notification latency (event → delivery)
   - Preference cache hit rate
   - Redis connection pool usage

**Alerting thresholds:**
- DLQ depth > 100 jobs
- Email delivery success < 95%
- Queue processing time > 5 seconds
- Cache hit rate < 80%

**Tools:**
- Prometheus + Grafana for metrics
- Sentry for error tracking
- BullBoard for queue monitoring (built-in UI for BullMQ)

## 14. Summary: Key Takeaways

**Architecture:**
- Use event-driven architecture with domain events + outbox pattern
- Centralize notification dispatch in dedicated service
- Process notifications asynchronously with BullMQ queues
- Separate queues for events, notifications, and channels

**Preferences:**
- Multi-level preferences: global toggles, per-event per-channel, frequency, quiet hours
- Cache preferences in Redis (1-hour TTL)
- Check preferences BEFORE creating notifications

**Email:**
- Use Postmark for transactional email (reliability + simplicity)
- Separate transactional from marketing (subdomain + IP)
- Implement retry with exponential backoff
- Include List-Unsubscribe header (one-click unsubscribe)

**Performance:**
- Batch preference checks (avoid N+1)
- Use Redis for caching and pub/sub
- Partition notifications table for high volume
- Implement tiered storage (hot/warm/cold)

**UX:**
- Group and prioritize notifications by urgency
- Implement batching/digests for low-priority events
- Support deep linking to specific resources
- Provide action buttons for quick actions

**Cost:**
- Check preferences before creating notifications
- Use in-app for low-priority, email for important
- Implement frequency limits
- Batch into digests where possible

**Anti-patterns:**
- Don't scatter notification logic
- Don't query preferences in loops
- Don't block API responses
- Don't send all events as email
- Don't ignore notification fatigue

**Zorah CRM next steps:**
1. Add BullMQ and outbox table
2. Create notification dispatcher service
3. Migrate one module to events
4. Add email channel with Postmark
5. Implement digests and quiet hours
6. Optimize with caching and monitoring

## Sources

### High Confidence (Official Documentation, Context7)

- [Salesforce Architects - Event-Driven Architecture](https://architect.salesforce.com/decision-guides/event-driven)
- [HubSpot User Notifications](https://knowledge.hubspot.com/user-management/how-to-set-up-user-notifications-in-hubspot)
- [Intercom Real-Time Messaging](https://www.intercom.com/help/en/articles/258-real-time-messaging-explained)
- [AWS Event-Driven Architecture](https://aws.amazon.com/event-driven-architecture/)
- [Microsoft Domain Events](https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/domain-events-design-implementation)
- [BullMQ Official Docs](https://docs.bullmq.io)
- [Amazon SNS Retries](https://docs.aws.amazon.com/sns/latest/dg/sns-message-delivery-retries.html)
- [Postmark Best Practices](https://postmarkapp.com/guides/transactional-email-best-practices)

### Medium Confidence (Industry Blogs, Expert Articles)

- [SuprSend B2B Notification Services](https://www.suprsend.com/post/what-is-an-effective-notification-service-in-b2b-context---selecting-implementing-and-optimizing-notification-services-for-saas-business)
- [System Design Handbook - Notification System](https://www.systemdesignhandbook.com/guides/design-a-notification-system/)
- [Smashing Magazine - Notification UX](https://www.smashingmagazine.com/2025/07/design-guidelines-better-notifications-ux/)
- [Event-Driven Architecture 2025 - Growin](https://www.growin.com/blog/event-driven-architecture-scale-systems-2025/)
- [DragonflyDB - BullMQ Guide](https://www.dragonflydb.io/guides/bullmq)
- [Reliable Messaging with Outbox Pattern - DEV](https://dev.to/stevsharp/reliable-messaging-in-net-domain-events-and-the-outbox-pattern-with-ef-core-interceptors-pjp)

### Low Confidence (WebSearch Only, Needs Verification)

- Various Medium articles on notification systems (unverified implementation details)
- Community blog posts on batching/digest patterns (principles valid, specifics may vary)

---

**Research valid until:** 2026-02-20 (30 days from research date)
**Re-evaluation recommended if:** Major changes to BullMQ, Redis, or notification providers; New email deliverability requirements; Significant Zorah CRM architecture changes
