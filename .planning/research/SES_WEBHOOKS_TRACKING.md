# SES Webhook Handling and Deliverability Tracking

**Researched:** 2026-01-25
**Confidence:** HIGH (Official AWS documentation)
**Context:** Node.js/Fastify backend, PostgreSQL, CampaignSend tracking

## Executive Summary

AWS SES delivers bounce, complaint, delivery, open, and click events via SNS topics. Each event contains a unique `messageId` that maps to the original email. Hard bounces and complaints must trigger immediate suppression to maintain <5% bounce rate and <0.1% complaint rate, or AWS will suspend sending.

**Critical:** Handle SubscriptionConfirmation automatically. Verify SNS message signatures. Suppress hard bounces and complaints immediately.

---

## 1. SNS Configuration

### Topic Setup

Create separate SNS topics for each event type (recommended):

```bash
# Create topics
aws sns create-topic --name ses-bounces
aws sns create-topic --name ses-complaints
aws sns create-topic --name ses-deliveries
aws sns create-topic --name ses-opens-clicks

# Subscribe webhook endpoint to each topic
aws sns subscribe \
  --topic-arn arn:aws:sns:us-east-1:123456789012:ses-bounces \
  --protocol https \
  --notification-endpoint https://yourapp.com/webhooks/ses
```

### Configuration Set (Required for Open/Click Tracking)

```bash
# Create configuration set
aws sesv2 create-configuration-set --configuration-set-name campaign-tracking

# Add event destinations
aws sesv2 create-configuration-set-event-destination \
  --configuration-set-name campaign-tracking \
  --event-destination-name bounces-complaints \
  --event-destination '{
    "Enabled": true,
    "MatchingEventTypes": ["BOUNCE", "COMPLAINT"],
    "SnsDestination": {
      "TopicArn": "arn:aws:sns:us-east-1:123456789012:ses-bounces"
    }
  }'

aws sesv2 create-configuration-set-event-destination \
  --configuration-set-name campaign-tracking \
  --event-destination-name opens-clicks \
  --event-destination '{
    "Enabled": true,
    "MatchingEventTypes": ["OPEN", "CLICK"],
    "SnsDestination": {
      "TopicArn": "arn:aws:sns:us-east-1:123456789012:ses-opens-clicks"
    }
  }'
```

### Enable Open/Click Tracking

SES automatically injects:
- **Opens:** 1x1 transparent GIF with unique filename
- **Clicks:** Redirect URLs through SES tracking server

When sending, include configuration set:
```javascript
// Using AWS SDK v3
await sesClient.send(new SendEmailCommand({
  // ... email params
  ConfigurationSetName: 'campaign-tracking'
}));

// Or via SMTP header
headers: {
  'X-SES-CONFIGURATION-SET': 'campaign-tracking'
}
```

---

## 2. Webhook Payloads

### SNS Message Structure

All SNS notifications wrap the actual event in this envelope:

```json
{
  "Type": "SubscriptionConfirmation|Notification",
  "MessageId": "sns-message-id",
  "TopicArn": "arn:aws:sns:...",
  "Message": "{...JSON string of actual event...}",
  "Timestamp": "2026-01-25T12:00:00.000Z",
  "SignatureVersion": "1",
  "Signature": "base64-signature",
  "SigningCertURL": "https://sns.us-east-1.amazonaws.com/...",
  "SubscribeURL": "https://sns.us-east-1.amazonaws.com/..." // Only for SubscriptionConfirmation
}
```

**Important:** `Message` field is a JSON string that must be parsed again.

### Bounce Event

```json
{
  "eventType": "Bounce",
  "mail": {
    "timestamp": "2026-01-25T14:05:45.000Z",
    "messageId": "000001378603177f-7a5433e7-8edb-42ae-af10-f0181f34d6ee-000000",
    "source": "noreply@yourapp.com",
    "destination": ["recipient@example.com"],
    "tags": {
      "ses:configuration-set": ["campaign-tracking"],
      "campaign_id": ["123"],           // Your custom tag
      "campaign_send_id": ["456"]       // Your custom tag
    }
  },
  "bounce": {
    "bounceType": "Permanent|Transient|Undetermined",
    "bounceSubType": "General|NoEmail|Suppressed|OnAccountSuppressionList|MailboxFull|MessageTooLarge|ContentRejected",
    "bouncedRecipients": [
      {
        "emailAddress": "recipient@example.com",
        "action": "failed",
        "status": "5.1.1",
        "diagnosticCode": "smtp; 550 5.1.1 user unknown"
      }
    ],
    "timestamp": "2026-01-25T14:05:48.605Z",
    "feedbackId": "000001378603176d-5a4b5ad9-000000"
  }
}
```

### Complaint Event

```json
{
  "eventType": "Complaint",
  "mail": {
    "timestamp": "2026-01-25T14:05:45.000Z",
    "messageId": "000001378603177f-7a5433e7-8edb-42ae-af10-f0181f34d6ee-000000",
    "source": "noreply@yourapp.com",
    "destination": ["recipient@example.com"],
    "tags": {
      "campaign_id": ["123"],
      "campaign_send_id": ["456"]
    }
  },
  "complaint": {
    "complainedRecipients": [
      {"emailAddress": "recipient@example.com"}
    ],
    "timestamp": "2026-01-25T14:06:00.000Z",
    "feedbackId": "000001378603177f-18c07c78-000000",
    "complaintFeedbackType": "abuse|auth-failure|fraud|not-spam|other|virus",
    "complaintSubType": null
  }
}
```

### Delivery Event

```json
{
  "eventType": "Delivery",
  "mail": {
    "messageId": "000001378603177f-7a5433e7-000000",
    "tags": {
      "campaign_send_id": ["456"]
    }
  },
  "delivery": {
    "timestamp": "2026-01-25T14:05:47.184Z",
    "processingTimeMillis": 2341,
    "recipients": ["recipient@example.com"],
    "smtpResponse": "250 2.6.0 Message received"
  }
}
```

### Open Event

```json
{
  "eventType": "Open",
  "mail": {
    "messageId": "000001378603177f-7a5433e7-000000",
    "tags": {
      "campaign_send_id": ["456"]
    }
  },
  "open": {
    "ipAddress": "192.0.2.1",
    "timestamp": "2026-01-25T15:30:19.652Z",
    "userAgent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)"
  }
}
```

### Click Event

```json
{
  "eventType": "Click",
  "mail": {
    "messageId": "000001378603177f-7a5433e7-000000",
    "tags": {
      "campaign_send_id": ["456"]
    }
  },
  "click": {
    "ipAddress": "192.0.2.1",
    "link": "https://yourapp.com/promo",
    "timestamp": "2026-01-25T15:51:25.570Z",
    "userAgent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"
  }
}
```

**Mapping Events to CampaignSend:**
- Use `mail.tags.campaign_send_id` (pass as custom tag when sending)
- Or use `mail.messageId` and store SES messageId in CampaignSend table

---

## 3. Bounce Handling

### Bounce Types

| bounceType | bounceSubType | Action | Retry? |
|------------|---------------|--------|--------|
| **Permanent** | General | Suppress immediately | Never |
| **Permanent** | NoEmail | Suppress immediately | Never |
| **Permanent** | Suppressed | Already suppressed (global list) | Never |
| **Permanent** | OnAccountSuppressionList | Already suppressed (account list) | Never |
| **Transient** | General | Retry later | Yes (SES retries automatically) |
| **Transient** | MailboxFull | Mark as temp failure | Yes (retry after 24h) |
| **Transient** | MessageTooLarge | Don't retry with same content | No |
| **Transient** | ContentRejected | Check spam indicators | No |
| **Undetermined** | - | Treat as permanent | No |

### SES Retry Logic

- **Hard bounces:** No retry (except DNS failures)
- **Soft bounces:** SES retries automatically over several hours
- **Notification timing:** You receive bounce notification after SES stops retrying

### Suppression Strategy

```sql
-- Email suppression table
CREATE TABLE email_suppressions (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  reason VARCHAR(50) NOT NULL, -- 'BOUNCE' or 'COMPLAINT'
  bounce_type VARCHAR(50), -- 'Permanent', 'Transient', etc.
  bounce_subtype VARCHAR(100),
  source VARCHAR(50) NOT NULL, -- 'ses_webhook', 'manual', 'import'
  suppressed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  metadata JSONB -- Store full bounce/complaint data
);

CREATE INDEX idx_email_suppressions_email ON email_suppressions(email);
CREATE INDEX idx_email_suppressions_reason ON email_suppressions(reason);
```

**Suppression Rules:**
1. **Permanent bounces:** Add to suppression list immediately
2. **Complaints:** Add to suppression list immediately (required by law)
3. **Transient bounces:** Don't suppress, but track retry count
4. **Global suppression (bounceSubType: Suppressed):** Log but don't re-add

### Bounce Rate Monitoring

**AWS Requirements:**
- Bounce rate must stay below 5%
- Complaint rate must stay below 0.1%
- Exceeding triggers account review/suspension

**Implementation:**
```sql
-- Track bounce/complaint rates
SELECT
  COUNT(*) FILTER (WHERE status = 'delivered') as delivered,
  COUNT(*) FILTER (WHERE status = 'bounced') as bounced,
  COUNT(*) FILTER (WHERE status = 'complained') as complained,
  (COUNT(*) FILTER (WHERE status = 'bounced')::float / NULLIF(COUNT(*), 0) * 100) as bounce_rate,
  (COUNT(*) FILTER (WHERE status = 'complained')::float / NULLIF(COUNT(*), 0) * 100) as complaint_rate
FROM campaign_sends
WHERE created_at > NOW() - INTERVAL '7 days';
```

---

## 4. Complaint Handling

### Immediate Actions Required

When complaint received:
1. **Suppress email immediately** (legal requirement)
2. **Update CampaignSend status** to 'complained'
3. **Update Contact record** if needed (mark as unsubscribed)
4. **Log complaint details** for compliance audit trail

### Compliance Requirements

**CAN-SPAM Act (US):**
- Honor complaints immediately (interpret as unsubscribe)
- Process within 10 business days
- Never send again to complained addresses

**GDPR (EU):**
- Treat complaint as withdrawal of consent
- Stop processing personal data for marketing
- Document complaint in audit log

### Complaint Types

| complaintFeedbackType | Meaning | Action |
|----------------------|---------|--------|
| **abuse** | Recipient marked as spam | Suppress + review content |
| **fraud** | Suspected phishing/scam | Suppress + security review |
| **virus** | Attachment flagged as malware | Suppress + scan attachments |
| **auth-failure** | DKIM/SPF failure | Fix authentication |
| **not-spam** | False positive (rare) | Log only |
| **other** | Unspecified | Suppress |

**Note:** Gmail does NOT provide complaint data to SES. Only ISPs with feedback loops send complaints.

---

## 5. Tracking: Opens & Clicks

### How SES Tracks Opens

SES injects a tracking pixel into HTML emails:

```html
<!-- Automatically added by SES -->
<img src="https://r.us-east-1.awstrack.me/L0/https:%2F%2Ftracking-pixel-url/1/..."
     width="1" height="1" alt="" />
```

**Limitations:**
- Only works for HTML emails (not plain text)
- Blocked by email clients with images disabled
- Privacy tools (Apple Mail Privacy Protection) prefetch images
- Multiple opens tracked if email reopened

### How SES Tracks Clicks

SES rewrites all links in HTML emails:

```html
<!-- Original -->
<a href="https://yourapp.com/promo">Click here</a>

<!-- Rewritten by SES -->
<a href="https://r.us-east-1.awstrack.me/L0/https:%2F%2Fyourapp.com%2Fpromo/1/...">Click here</a>
```

SES redirects immediately (302) to destination URL.

**To disable tracking for specific links:**
```html
<a href="https://yourapp.com/unsubscribe" ses:no-track>Unsubscribe</a>
```

SES removes `ses:no-track` attribute before delivery.

### Privacy Considerations

**Apple Mail Privacy Protection (iOS 15+):**
- Prefetches all images on receipt (triggers "open" immediately)
- Hides real IP address
- Makes open tracking unreliable for Apple Mail users

**GDPR Compliance:**
- Open/click tracking processes personal data (IP, user agent)
- Include tracking disclosure in privacy policy
- Allow users to opt out of tracking

**Best Practices:**
- Don't use open tracking for critical business logic
- Treat open rates as directional, not absolute
- Use click tracking for engagement metrics
- Provide unsubscribe links that aren't tracked

### Tracking Metrics Retention

- SES stores open/click events for 60 days
- Each open/click is counted as unique event (even if duplicate)
- Retrieve via CloudWatch or event publishing to SNS

---

## 6. Fastify Webhook Implementation

### Install Dependencies

```bash
npm install sns-validator
```

### SNS Webhook Endpoint

```typescript
// routes/webhooks/ses.ts
import { FastifyPluginAsync } from 'fastify';
import MessageValidator from 'sns-validator';

const validator = new MessageValidator();

interface SNSMessage {
  Type: 'SubscriptionConfirmation' | 'Notification' | 'UnsubscribeConfirmation';
  MessageId: string;
  TopicArn: string;
  Message: string;
  Timestamp: string;
  SignatureVersion: string;
  Signature: string;
  SigningCertURL: string;
  SubscribeURL?: string;
}

interface SESEvent {
  eventType: 'Bounce' | 'Complaint' | 'Delivery' | 'Send' | 'Open' | 'Click';
  mail: {
    messageId: string;
    timestamp: string;
    source: string;
    destination: string[];
    tags?: Record<string, string[]>;
  };
  bounce?: {
    bounceType: 'Permanent' | 'Transient' | 'Undetermined';
    bounceSubType: string;
    bouncedRecipients: Array<{
      emailAddress: string;
      action: string;
      status: string;
      diagnosticCode?: string;
    }>;
    timestamp: string;
  };
  complaint?: {
    complainedRecipients: Array<{ emailAddress: string }>;
    timestamp: string;
    complaintFeedbackType?: string;
  };
  delivery?: {
    timestamp: string;
    recipients: string[];
  };
  open?: {
    ipAddress: string;
    timestamp: string;
    userAgent: string;
  };
  click?: {
    ipAddress: string;
    link: string;
    timestamp: string;
    userAgent: string;
  };
}

const sesWebhookRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post('/webhooks/ses', async (request, reply) => {
    const message = request.body as SNSMessage;

    // 1. Validate SNS message signature
    try {
      await new Promise((resolve, reject) => {
        validator.validate(message, (err, validatedMessage) => {
          if (err) reject(err);
          else resolve(validatedMessage);
        });
      });
    } catch (error) {
      fastify.log.error({ error }, 'SNS message validation failed');
      return reply.code(400).send({ error: 'Invalid SNS message' });
    }

    // 2. Handle subscription confirmation
    if (message.Type === 'SubscriptionConfirmation') {
      fastify.log.info({ topicArn: message.TopicArn }, 'Confirming SNS subscription');

      // Fetch the SubscribeURL to confirm
      if (message.SubscribeURL) {
        await fetch(message.SubscribeURL);
        return reply.code(200).send({ status: 'subscription confirmed' });
      }
      return reply.code(400).send({ error: 'Missing SubscribeURL' });
    }

    // 3. Handle notification
    if (message.Type === 'Notification') {
      const event: SESEvent = JSON.parse(message.Message);

      try {
        await handleSESEvent(fastify, event);
        return reply.code(200).send({ status: 'processed' });
      } catch (error) {
        fastify.log.error({ error, event }, 'Failed to process SES event');
        return reply.code(500).send({ error: 'Processing failed' });
      }
    }

    return reply.code(200).send({ status: 'ignored' });
  });
};

async function handleSESEvent(fastify: any, event: SESEvent) {
  const { eventType, mail } = event;

  // Extract campaign_send_id from tags
  const campaignSendId = mail.tags?.campaign_send_id?.[0];
  if (!campaignSendId) {
    fastify.log.warn({ messageId: mail.messageId }, 'Missing campaign_send_id tag');
    return;
  }

  switch (eventType) {
    case 'Bounce':
      await handleBounce(fastify, campaignSendId, event);
      break;
    case 'Complaint':
      await handleComplaint(fastify, campaignSendId, event);
      break;
    case 'Delivery':
      await handleDelivery(fastify, campaignSendId, event);
      break;
    case 'Open':
      await handleOpen(fastify, campaignSendId, event);
      break;
    case 'Click':
      await handleClick(fastify, campaignSendId, event);
      break;
  }
}

async function handleBounce(fastify: any, campaignSendId: string, event: SESEvent) {
  const { bounce, mail } = event;
  if (!bounce) return;

  const recipient = bounce.bouncedRecipients[0];
  const isPermanent = bounce.bounceType === 'Permanent' || bounce.bounceType === 'Undetermined';

  // Update campaign send
  await fastify.prisma.campaignSend.update({
    where: { id: parseInt(campaignSendId) },
    data: {
      status: 'bounced',
      bouncedAt: new Date(bounce.timestamp),
      bounceType: bounce.bounceType,
      bounceSubtype: bounce.bounceSubType,
      errorMessage: recipient.diagnosticCode,
    },
  });

  // Suppress if permanent bounce
  if (isPermanent && bounce.bounceSubType !== 'OnAccountSuppressionList') {
    await fastify.prisma.emailSuppression.upsert({
      where: { email: recipient.emailAddress },
      create: {
        email: recipient.emailAddress,
        reason: 'BOUNCE',
        bounceType: bounce.bounceType,
        bounceSubtype: bounce.bounceSubType,
        source: 'ses_webhook',
        metadata: bounce,
      },
      update: {
        bounceType: bounce.bounceType,
        bounceSubtype: bounce.bounceSubType,
        suppressedAt: new Date(),
      },
    });
  }
}

async function handleComplaint(fastify: any, campaignSendId: string, event: SESEvent) {
  const { complaint } = event;
  if (!complaint) return;

  const recipient = complaint.complainedRecipients[0];

  // Update campaign send
  await fastify.prisma.campaignSend.update({
    where: { id: parseInt(campaignSendId) },
    data: {
      status: 'complained',
      complainedAt: new Date(complaint.timestamp),
      complaintType: complaint.complaintFeedbackType,
    },
  });

  // Suppress immediately (legal requirement)
  await fastify.prisma.emailSuppression.upsert({
    where: { email: recipient.emailAddress },
    create: {
      email: recipient.emailAddress,
      reason: 'COMPLAINT',
      source: 'ses_webhook',
      metadata: complaint,
    },
    update: {
      reason: 'COMPLAINT',
      suppressedAt: new Date(),
    },
  });
}

async function handleDelivery(fastify: any, campaignSendId: string, event: SESEvent) {
  const { delivery } = event;
  if (!delivery) return;

  await fastify.prisma.campaignSend.update({
    where: { id: parseInt(campaignSendId) },
    data: {
      status: 'delivered',
      deliveredAt: new Date(delivery.timestamp),
    },
  });
}

async function handleOpen(fastify: any, campaignSendId: string, event: SESEvent) {
  const { open } = event;
  if (!open) return;

  // Record open event (can be multiple)
  await fastify.prisma.campaignOpen.create({
    data: {
      campaignSendId: parseInt(campaignSendId),
      openedAt: new Date(open.timestamp),
      ipAddress: open.ipAddress,
      userAgent: open.userAgent,
    },
  });

  // Update first open timestamp on campaign send
  await fastify.prisma.campaignSend.updateMany({
    where: {
      id: parseInt(campaignSendId),
      firstOpenedAt: null,
    },
    data: {
      firstOpenedAt: new Date(open.timestamp),
    },
  });
}

async function handleClick(fastify: any, campaignSendId: string, event: SESEvent) {
  const { click } = event;
  if (!click) return;

  // Record click event (can be multiple)
  await fastify.prisma.campaignClick.create({
    data: {
      campaignSendId: parseInt(campaignSendId),
      clickedAt: new Date(click.timestamp),
      url: click.link,
      ipAddress: click.ipAddress,
      userAgent: click.userAgent,
    },
  });

  // Update first click timestamp on campaign send
  await fastify.prisma.campaignSend.updateMany({
    where: {
      id: parseInt(campaignSendId),
      firstClickedAt: null,
    },
    data: {
      firstClickedAt: new Date(click.timestamp),
    },
  });
}

export default sesWebhookRoutes;
```

---

## 7. Database Schema

```sql
-- Campaign sends tracking
ALTER TABLE campaign_sends ADD COLUMN IF NOT EXISTS ses_message_id VARCHAR(255);
ALTER TABLE campaign_sends ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'sent';
ALTER TABLE campaign_sends ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ;
ALTER TABLE campaign_sends ADD COLUMN IF NOT EXISTS bounced_at TIMESTAMPTZ;
ALTER TABLE campaign_sends ADD COLUMN IF NOT EXISTS bounce_type VARCHAR(50);
ALTER TABLE campaign_sends ADD COLUMN IF NOT EXISTS bounce_subtype VARCHAR(100);
ALTER TABLE campaign_sends ADD COLUMN IF NOT EXISTS complained_at TIMESTAMPTZ;
ALTER TABLE campaign_sends ADD COLUMN IF NOT EXISTS complaint_type VARCHAR(50);
ALTER TABLE campaign_sends ADD COLUMN IF NOT EXISTS first_opened_at TIMESTAMPTZ;
ALTER TABLE campaign_sends ADD COLUMN IF NOT EXISTS first_clicked_at TIMESTAMPTZ;

CREATE INDEX idx_campaign_sends_ses_message_id ON campaign_sends(ses_message_id);

-- Separate tables for multiple opens/clicks
CREATE TABLE campaign_opens (
  id SERIAL PRIMARY KEY,
  campaign_send_id INTEGER NOT NULL REFERENCES campaign_sends(id),
  opened_at TIMESTAMPTZ NOT NULL,
  ip_address INET,
  user_agent TEXT
);

CREATE TABLE campaign_clicks (
  id SERIAL PRIMARY KEY,
  campaign_send_id INTEGER NOT NULL REFERENCES campaign_sends(id),
  clicked_at TIMESTAMPTZ NOT NULL,
  url TEXT NOT NULL,
  ip_address INET,
  user_agent TEXT
);
```

---

## Sources

**HIGH Confidence (Official AWS Documentation):**
- [Amazon SNS Notification Contents](https://docs.aws.amazon.com/ses/latest/dg/notification-contents.html)
- [Event Publishing Examples](https://docs.aws.amazon.com/ses/latest/dg/event-publishing-retrieving-sns-examples.html)
- [Account-Level Suppression List](https://docs.aws.amazon.com/ses/latest/dg/sending-email-suppression-list.html)
- [Global Suppression List](https://docs.aws.amazon.com/ses/latest/dg/sending-email-global-suppression-list.html)
- [Understanding Email Deliverability](https://docs.aws.amazon.com/ses/latest/dg/send-email-concepts-deliverability.html)
- [Open and Click Tracking Configuration](https://docs.aws.amazon.com/ses/latest/dg/configure-custom-open-click-domains.html)
- [Email Sending Metrics FAQs](https://docs.aws.amazon.com/ses/latest/dg/faqs-metrics.html)

**MEDIUM Confidence (Verified AWS Resources):**
- [AWS SNS Message Validator (GitHub)](https://github.com/aws/aws-js-sns-message-validator)
- [Handling Bounces and Complaints](https://aws.amazon.com/blogs/messaging-and-targeting/handling-bounces-and-complaints/)
- [Setting Up Notifications](https://aws.amazon.com/blogs/messaging-and-targeting/amazon-ses-set-up-notifications-for-bounces-and-complaints/)
- [Verify SNS Messages in Node.js](https://cloudonaut.io/verify-sns-messages-delivered-via-http-or-https-in-node-js/)
