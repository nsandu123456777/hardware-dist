# Chatwoot Integration for Zorah CRM

## Overview

Zorah CRM integrates with [Chatwoot](https://www.chatwoot.com/) to provide multi-channel messaging capabilities. This integration enables users to manage conversations across SMS, WhatsApp, Facebook, Instagram, Telegram, LINE, and web chat - all from the unified Zorah CRM inbox.

### Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           External Channels                              │
│   WhatsApp    SMS    Facebook    Instagram    Telegram    Web Chat       │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                           Chatwoot Instance                              │
│                    (Self-hosted or app.chatwoot.com)                     │
│   ┌─────────────────────────────────────────────────────────────────┐   │
│   │  Inboxes:  WhatsApp │ SMS │ Facebook │ Instagram │ Web Widget   │   │
│   └─────────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │ Webhooks
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                           Zorah CRM Backend                              │
│   ┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐   │
│   │ Webhook Handler │───▶│ Chatwoot Service │◀───│   Inbox API     │   │
│   └─────────────────┘    └──────────────────┘    └─────────────────┘   │
│            │                      │                       │             │
│            ▼                      ▼                       ▼             │
│   ┌─────────────────────────────────────────────────────────────────┐   │
│   │                      PostgreSQL Database                         │   │
│   │   Conversations │ Messages │ ChatwootConnections │ Contacts      │   │
│   └─────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                           Zorah CRM Frontend                             │
│            Unified Inbox │ Settings │ Conversation View                  │
└─────────────────────────────────────────────────────────────────────────┘
```

### Features

- **Multi-Channel Support**: SMS, WhatsApp, Facebook, Instagram, Telegram, LINE, Web Chat
- **Two-Way Sync**: Incoming messages appear in Zorah CRM; outgoing messages sync to Chatwoot
- **Status Sync**: Conversation open/closed status syncs bidirectionally
- **Contact Linking**: Automatic contact matching by email/phone
- **Multi-Tenant**: Each tenant can have their own Chatwoot connections
- **Webhook Security**: HMAC signature verification for incoming webhooks
- **Multiple Connections**: Tenants can connect to multiple Chatwoot accounts

## Setup Guide

### Prerequisites

1. **Chatwoot Account**: Either self-hosted or cloud (app.chatwoot.com)
2. **API Access Token**: From your Chatwoot profile settings
3. **Account ID**: From Chatwoot Settings > Account Settings

### 1. Getting Your Chatwoot Credentials

#### API Access Token

1. Log in to your Chatwoot instance
2. Go to **Profile Settings** (click your avatar > Profile Settings)
3. Scroll to **Access Token**
4. Copy the token

#### Account ID

1. Go to **Settings** > **Account Settings**
2. Note the Account ID (visible in the URL or settings page)

### 2. Adding a Connection in Zorah CRM

1. Navigate to **Settings** > **Integrations**
2. Scroll to **Chatwoot Connections**
3. Click **Add Connection**
4. Fill in the form:
   - **Name**: A friendly name (e.g., "Main Support")
   - **Chatwoot URL**: Your instance URL (e.g., `https://app.chatwoot.com`)
   - **Account ID**: Your Chatwoot account ID
   - **API Access Token**: Your access token
   - **Webhook Secret** (Optional): For enhanced security
5. Click **Test Connection** to verify
6. Click **Create Connection** to save

### 3. Configuring Webhooks in Chatwoot

After creating the connection, Zorah CRM generates a webhook URL. Configure this in Chatwoot:

1. Copy the webhook URL from the connection card in Zorah CRM
2. In Chatwoot, go to **Settings** > **Integrations** > **Webhooks**
3. Add a new webhook:
   - **Endpoint URL**: Paste the Zorah CRM webhook URL
   - **Events**: Select all events you want to sync
4. If using a webhook secret, configure it in both Chatwoot and Zorah CRM

### 4. Verify Integration

1. Send a test message to one of your Chatwoot inboxes
2. Check the Zorah CRM Inbox - the message should appear
3. Reply from Zorah CRM
4. Verify the reply appears in Chatwoot

## API Reference

### Connection Management

#### List Connections

```http
GET /chatwoot/connections
Authorization: Bearer <token>
X-Tenant-Id: <tenant-id>
```

Response:
```json
{
  "success": true,
  "connections": [
    {
      "id": "uuid",
      "name": "Main Support",
      "baseUrl": "https://app.chatwoot.com",
      "accountId": 1,
      "webhookUrl": "https://api.zorahcrm.com/webhooks/chatwoot/uuid",
      "hasWebhookSecret": true,
      "status": "active",
      "lastSyncAt": "2025-12-26T00:00:00.000Z",
      "lastError": null,
      "errorCount": 0,
      "inboxCount": 5
    }
  ]
}
```

#### Create Connection

```http
POST /chatwoot/connections
Authorization: Bearer <token>
X-Tenant-Id: <tenant-id>
Content-Type: application/json

{
  "name": "Main Support",
  "baseUrl": "https://app.chatwoot.com",
  "accountId": 1,
  "apiAccessToken": "your-token-here",
  "webhookSecret": "optional-secret"
}
```

#### Test Connection (Before Creating)

```http
POST /chatwoot/connections/test
Authorization: Bearer <token>
X-Tenant-Id: <tenant-id>
Content-Type: application/json

{
  "baseUrl": "https://app.chatwoot.com",
  "accountId": 1,
  "apiAccessToken": "your-token-here"
}
```

Response:
```json
{
  "success": true,
  "valid": true,
  "accountName": "My Company",
  "inboxCount": 5
}
```

#### Sync Inboxes

```http
POST /chatwoot/connections/:id/sync
Authorization: Bearer <token>
X-Tenant-Id: <tenant-id>
```

#### Reconnect Connection

```http
POST /chatwoot/connections/:id/reconnect
Authorization: Bearer <token>
X-Tenant-Id: <tenant-id>
```

### Inbox Management

#### List Inboxes

```http
GET /chatwoot/connections/:id/inboxes
Authorization: Bearer <token>
X-Tenant-Id: <tenant-id>
```

Response:
```json
{
  "success": true,
  "inboxes": [
    {
      "id": "uuid",
      "externalInboxId": 1,
      "name": "WhatsApp Support",
      "channelType": "whatsapp",
      "channelIdentifier": "+27123456789",
      "isActive": true,
      "autoAssign": false
    }
  ]
}
```

### Webhook Endpoints

#### Receive Webhook

```http
POST /webhooks/chatwoot/:connectionId
X-Chatwoot-Signature: <hmac-signature>
Content-Type: application/json

{
  "event": "message_created",
  "id": 12345,
  "content": "Hello!",
  ...
}
```

#### Health Check

```http
GET /webhooks/chatwoot/:connectionId/health
```

## Database Schema

### ChatwootConnection

```sql
CREATE TABLE chatwoot_connections (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL,
  name TEXT NOT NULL,
  base_url TEXT NOT NULL,
  account_id INTEGER NOT NULL,
  api_access_token TEXT NOT NULL,
  webhook_secret TEXT,
  webhook_url TEXT,
  status chatwoot_connection_status NOT NULL DEFAULT 'pending',
  last_sync_at TIMESTAMP,
  last_error TEXT,
  error_count INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  created_by UUID,

  UNIQUE(tenant_id, account_id)
);
```

### ChatwootInbox

```sql
CREATE TABLE chatwoot_inboxes (
  id UUID PRIMARY KEY,
  connection_id UUID NOT NULL,
  external_inbox_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  channel_type chatwoot_inbox_type NOT NULL,
  channel_identifier TEXT,
  is_active BOOLEAN DEFAULT true,
  auto_assign BOOLEAN DEFAULT false,
  default_assignee_id UUID,
  last_message_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),

  UNIQUE(connection_id, external_inbox_id)
);
```

### Conversation Extensions

Existing conversation table extended with:

```sql
ALTER TABLE conversations ADD COLUMN external_provider external_provider;
ALTER TABLE conversations ADD COLUMN external_conversation_id TEXT;
ALTER TABLE conversations ADD COLUMN external_inbox_id TEXT;
ALTER TABLE conversations ADD COLUMN chatwoot_connection_id UUID;
```

### Message Extensions

```sql
ALTER TABLE messages ADD COLUMN external_message_id TEXT;
```

## Channel Type Mapping

| Chatwoot Channel           | Zorah CRM Channel |
|---------------------------|-------------------|
| Channel::WebWidget        | chat              |
| Channel::Api              | api               |
| Channel::Email            | email             |
| Channel::FacebookPage     | facebook          |
| Channel::TwitterProfile   | chat              |
| Channel::TelegramChannel  | telegram          |
| Channel::Whatsapp         | whatsapp          |
| Channel::Sms              | sms               |
| Channel::Line             | line              |
| Channel::InstagramDirect  | instagram         |

## Webhook Events

### Supported Events

| Event                        | Description                        |
|-----------------------------|-------------------------------------|
| `message_created`           | New inbound/outbound message        |
| `message_updated`           | Message was edited                  |
| `conversation_created`      | New conversation started            |
| `conversation_status_changed` | Status changed (open/resolved)    |
| `conversation_updated`      | Conversation metadata updated       |
| `contact_created`           | New contact created                 |
| `contact_updated`           | Contact info updated                |

### Message Types

| Type | Description           | Action              |
|------|-----------------------|---------------------|
| 0    | Incoming (from user)  | Create inbound msg  |
| 1    | Outgoing (from agent) | Skip (we sent it)   |
| 2    | Activity              | Skip                |
| 3    | Template              | Create inbound msg  |

## Security

### Webhook Signature Verification

When a webhook secret is configured, all incoming webhooks are verified using HMAC-SHA256:

```typescript
const expectedSignature = crypto
  .createHmac('sha256', webhookSecret)
  .update(requestBody)
  .digest('hex');

// Compare using timing-safe comparison
crypto.timingSafeEqual(signature, expectedSignature);
```

### API Token Security

- API tokens are stored encrypted in the database
- Tokens are never returned in API responses
- Use HTTPS for all API communication

### Tenant Isolation

- Each connection is scoped to a tenant
- Webhook URLs include connection ID for routing
- All queries include tenant ID filtering

## Error Handling

### Connection Errors

When a connection fails:
1. Status is set to `error`
2. `lastError` contains the error message
3. `errorCount` is incremented
4. Connection can be reconnected via `/reconnect` endpoint

### Webhook Errors

- **2xx**: Success - webhook processed
- **4xx**: Permanent failure - won't retry
- **5xx**: Transient failure - Chatwoot will retry

### Message Send Failures

When outbound messages fail:
1. Message is still saved locally
2. Error is stored in `emailHeaders` field as JSON
3. Error is logged for debugging

## File Structure

```
backend/src/modules/chatwoot/
├── index.ts                      # Module exports
├── chatwoot.types.ts             # TypeScript type definitions
├── chatwoot.schema.ts            # Zod validation schemas
├── chatwoot.routes.ts            # Connection management routes
├── chatwoot.webhook.routes.ts    # Webhook receiver routes
├── chatwoot.controller.ts        # HTTP request handlers
├── chatwoot.connection.service.ts # Connection CRUD service
├── chatwoot.api.service.ts       # Chatwoot API client
└── chatwoot.webhook.service.ts   # Webhook processing logic
```

## Troubleshooting

### Connection Won't Activate

1. Verify the API token is correct
2. Check the Chatwoot URL (include https://)
3. Verify the account ID is correct
4. Check Chatwoot is accessible from your server

### Webhooks Not Arriving

1. Verify webhook URL is configured in Chatwoot
2. Check your server is publicly accessible
3. Verify firewall allows incoming HTTP/HTTPS
4. Check Cloud Run logs for incoming requests

### Messages Not Syncing

1. Check connection status is `active`
2. Verify webhook events are enabled
3. Check for errors in webhook logs
4. Ensure message type is incoming (not outgoing/activity)

### Outbound Messages Failing

1. Check connection status
2. Verify API token has write permissions
3. Check conversation has valid external ID
4. Look for errors in message `emailHeaders`

## Best Practices

1. **Use Webhook Secrets**: Always configure webhook secrets for security
2. **Monitor Error Count**: Set up alerts when errorCount increases
3. **Regular Syncs**: Periodically sync inboxes to pick up new channels
4. **Test Before Deploy**: Use test connection before creating
5. **Multiple Connections**: Separate connections for different use cases

## Cost Considerations

The Chatwoot integration itself adds no direct costs. However:

- **Chatwoot Cloud**: Has its own pricing
- **Self-Hosted**: Server costs for running Chatwoot
- **Channel Costs**: Some channels (WhatsApp Business) have per-message costs
- **API Calls**: Minimal - mostly webhook-based

## Future Enhancements

- [ ] Agent mapping between Zorah CRM and Chatwoot
- [ ] Auto-create contacts from Chatwoot contacts
- [ ] Template message support
- [ ] File attachment support
- [ ] Conversation assignment sync
- [ ] Labels/tags sync
