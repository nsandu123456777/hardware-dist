# WebSocket Events Reference

This document describes all WebSocket events in the Zorah CRM real-time messaging system.

---

## Architecture Overview

The WebSocket system uses **Socket.IO v4.8.3** with Redis adapter for horizontal scaling across multiple server instances.

### Connection Flow

```
1. Client connects with JWT token
2. Server authenticates and joins user to tenant-isolated rooms
3. Server delivers any pending offline messages
4. Bidirectional real-time communication begins
5. Heartbeat monitoring keeps connection alive
6. Token refresh happens automatically before expiry
```

### Room Naming Convention

All rooms are prefixed with tenant ID for isolation:

| Room Type | Format | Example |
|-----------|--------|---------|
| User | `{tenantId}:user:{userId}` | `abc123:user:user456` |
| Channel | `{tenantId}:channel:{channelId}` | `abc123:channel:ch789` |
| Conversation | `{tenantId}:conversation:{conversationId}` | `abc123:conversation:conv012` |
| Dynamic Group | `{tenantId}:dynamic_group:{groupId}` | `abc123:dynamic_group:dg345` |

---

## Connection Events

### Client → Server

| Event | Payload | Description |
|-------|---------|-------------|
| `authenticate` | `{ token: string }` | Re-authenticate with new JWT token (for token refresh) |
| `pong` | `{ timestamp: number }` | Response to server heartbeat ping |

### Server → Client

| Event | Payload | Description |
|-------|---------|-------------|
| `authenticated` | `void` | Token re-authentication successful |
| `auth_error` | `{ code: string }` | Authentication failed. Codes: `TOKEN_EXPIRED`, `TOKEN_INVALID`, `TENANT_ACCESS_REVOKED` |
| `ping` | `{ timestamp: number }` | Heartbeat ping (client must respond with `pong`) |
| `pending_messages_delivered` | `{ count: number }` | Notification that offline messages were delivered |
| `room_revoked` | `{ type: string, id: string }` | Access to a room was revoked (user should leave) |

---

## Direct Message Events

Direct messages are 1:1 or group conversations between users within a tenant.

### Client → Server

| Event | Payload | Description |
|-------|---------|-------------|
| `join_dm` | `conversationId: string` | Join a DM conversation room |
| `leave_dm` | `conversationId: string` | Leave a DM conversation room |
| `typing_start` | `{ conversationId: string }` | User started typing in DM |
| `typing_stop` | `{ conversationId: string }` | User stopped typing in DM |

### Server → Client

| Event | Payload | Description |
|-------|---------|-------------|
| `direct_message` | `DirectMessageEvent` | New message in a DM conversation |
| `dm:message_deleted` | `{ conversationId: string, messageId: string }` | Message was soft-deleted |
| `dm:message_restored` | `{ conversationId: string, messageId: string }` | Message was restored |
| `typing_start` | `{ conversationId: string, userId: string }` | Another user started typing |
| `typing_stop` | `{ conversationId: string, userId: string }` | Another user stopped typing |

#### DirectMessageEvent Payload

```typescript
interface DirectMessageEvent {
  conversationId: string
  message: {
    id: string
    content: string
    direction: 'inbound' | 'outbound'
    senderId: string
    senderName: string
    createdAt: string
    attachments?: Array<{
      id: string
      filename: string
      mimeType: string
      url: string
    }>
  }
}
```

---

## Channel Events

Channels are team-based chat rooms: public, private, or branch-specific.

### Client → Server

| Event | Payload | Description |
|-------|---------|-------------|
| `join_channel` | `channelId: string` | Join a channel room |
| `leave_channel` | `channelId: string` | Leave a channel room |
| `channel:typing_start` | `{ channelId: string }` | User started typing in channel |
| `channel:typing_stop` | `{ channelId: string }` | User stopped typing in channel |

### Server → Client

| Event | Payload | Description |
|-------|---------|-------------|
| `channel_message` | `ChannelMessageEvent` | New message in a channel |
| `channel:message_deleted` | `{ channelId: string, messageId: string }` | Message was soft-deleted |
| `channel:message_restored` | `{ channelId: string, messageId: string }` | Message was restored |
| `channel:typing_start` | `{ channelId: string, userId: string }` | Another user started typing |
| `channel:typing_stop` | `{ channelId: string, userId: string }` | Another user stopped typing |
| `channel:member_joined` | `{ channelId: string, userId: string, userName: string }` | New member joined channel |
| `channel:member_left` | `{ channelId: string, userId: string }` | Member left channel |

#### ChannelMessageEvent Payload

```typescript
interface ChannelMessageEvent {
  channelId: string
  message: {
    id: string
    content: string
    senderId: string
    senderName: string
    createdAt: string
    threadId?: string
    replyCount?: number
    attachments?: Array<{
      id: string
      filename: string
      mimeType: string
      url: string
    }>
  }
}
```

---

## Dynamic Group Events

Dynamic groups are auto-populated based on filter criteria (e.g., all sales reps, all managers).

### Client → Server

| Event | Payload | Description |
|-------|---------|-------------|
| `join_dynamic_group` | `groupId: string` | Join a dynamic group room |
| `leave_dynamic_group` | `groupId: string` | Leave a dynamic group room |

### Server → Client

| Event | Payload | Description |
|-------|---------|-------------|
| `dynamic_group_message` | `DynamicGroupMessageEvent` | New message in dynamic group |
| `dynamic_group:membership_changed` | `{ groupId: string, added: string[], removed: string[] }` | Group membership changed |

#### DynamicGroupMessageEvent Payload

```typescript
interface DynamicGroupMessageEvent {
  groupId: string
  message: {
    id: string
    content: string
    senderId: string
    senderName: string
    createdAt: string
    attachments?: Array<{
      id: string
      filename: string
      mimeType: string
      url: string
    }>
  }
}
```

---

## Inbox Conversation Events

Inbox conversations are external channel communications (Email, SMS, WhatsApp, etc.).

### Client → Server

| Event | Payload | Description |
|-------|---------|-------------|
| `join_conversation` | `conversationId: string` | Join an inbox conversation room |
| `leave_conversation` | `conversationId: string` | Leave an inbox conversation room |
| `typing_start` | `{ conversationId: string }` | Agent started typing |
| `typing_stop` | `{ conversationId: string }` | Agent stopped typing |

### Server → Client

| Event | Payload | Description |
|-------|---------|-------------|
| `new_message` | `InboxMessageEvent` | New message in inbox conversation |
| `conversation:updated` | `{ conversationId: string }` | Conversation metadata changed |
| `conversation:deleted` | `{ conversationId: string }` | Conversation was deleted |
| `message:deleted` | `{ conversationId: string, messageId: string }` | Message was deleted |
| `message:restored` | `{ conversationId: string, messageId: string }` | Message was restored |
| `typing_start` | `{ conversationId: string, userId: string }` | Another agent started typing |
| `typing_stop` | `{ conversationId: string, userId: string }` | Another agent stopped typing |

#### InboxMessageEvent Payload

```typescript
interface InboxMessageEvent {
  conversationId: string
  message: {
    id: string
    content: string
    direction: 'inbound' | 'outbound'
    senderId: string
    channel: 'email' | 'sms' | 'whatsapp' | 'web_chat' | 'facebook' | 'instagram'
    createdAt: string
    attachments?: Array<{
      id: string
      filename: string
      mimeType: string
      url: string
    }>
  }
}
```

---

## Offline Message Queue

When a user is offline, messages are queued in the database and delivered on reconnection.

### Queue Behavior

| Setting | Value | Description |
|---------|-------|-------------|
| TTL | 7 days | Messages expire after 7 days |
| Batch Size | 50 | Messages delivered in batches |
| Priority Levels | 0-2 | Higher priority = delivered first |

### Priority Levels

| Priority | Value | Use Case |
|----------|-------|----------|
| HIGH | 2 | Direct messages, mentions |
| NORMAL | 1 | Channel messages, updates |
| LOW | 0 | Bulk notifications |

### Cleanup

A daily job removes:
- Expired messages (past TTL)
- Delivered messages older than 24 hours

---

## Heartbeat & Connection Health

The server monitors connection health via heartbeat pings.

| Setting | Value | Description |
|---------|-------|-------------|
| Interval | 30 seconds | Time between pings |
| Timeout | 90 seconds | Max time without pong before disconnect |
| Grace | 2 missed pings | Pings missed before zombie detection |

### Reconnection (Client-Side)

| Setting | Value | Description |
|---------|-------|-------------|
| Initial Delay | 1 second | First reconnection attempt |
| Max Delay | 30 seconds | Cap on exponential backoff |
| Jitter | 0.5-1.5x | Randomization factor to prevent storms |
| Attempts | Infinite | Keep trying until connected |

---

## Token Refresh

Tokens are refreshed without disconnection:

1. Client detects token expires in < 5 minutes
2. Client refreshes token via REST API
3. Client emits `authenticate` with new token
4. Server validates and updates socket auth
5. Server emits `authenticated` on success

---

## Error Codes

| Code | Description | Recovery |
|------|-------------|----------|
| `TOKEN_EXPIRED` | JWT token has expired | Refresh token and re-authenticate |
| `TOKEN_INVALID` | JWT token is malformed or invalid | Re-login required |
| `TENANT_ACCESS_REVOKED` | User's tenant access was removed | Re-login required |
| `JOIN_ERROR` | Failed to join room | Check permissions |

---

## Metrics

The following Prometheus metrics are available at `/metrics`:

| Metric | Type | Description |
|--------|------|-------------|
| `zorah_crm_websocket_connections` | Gauge | Current active connections |
| `zorah_crm_websocket_messages_queued_total` | Counter | Total messages queued for offline delivery |
| `zorah_crm_websocket_messages_delivered_total` | Counter | Total offline messages delivered |
| `zorah_crm_websocket_pending_messages` | Gauge | Current pending messages in queue |
| `zorah_crm_websocket_heartbeat_latency_seconds` | Histogram | Heartbeat round-trip latency |
| `zorah_crm_websocket_zombie_connections_killed_total` | Counter | Zombie connections terminated |
| `zorah_crm_redis_health_status` | Gauge | Redis health (1=healthy, 0=unhealthy) |
| `zorah_crm_redis_health_latency_seconds` | Histogram | Redis ping latency |

---

## Connection Limits by Tier

| Tier | Max Connections per User | Max Message Size |
|------|--------------------------|------------------|
| Starter | 3 | 16 KB |
| Professional | 5 | 64 KB |
| Enterprise | 10 | 256 KB |

---

## Troubleshooting

### Messages Not Delivering

1. Check WebSocket connection status in browser DevTools
2. Verify user is joined to the correct room
3. Check Redis cluster health via `/health/ready`
4. Review `websocket_messages_queued_total` metric

### Stuck Typing Indicators

1. Server automatically cleans up on disconnect
2. Client-side 5-second fallback timeout
3. Check `typing_stop` events are being sent

### Reconnection Issues

1. Check network connectivity
2. Verify JWT token is valid
3. Check `reconnect_attempt` events in console
4. Review reconnection state in UI

### High Memory Usage

1. Check for zombie connections
2. Review `zombie_connections_killed_total` metric
3. Verify heartbeat is functioning
4. Check for memory leaks in event handlers

---

## Example Client Usage

### React/React Native

```typescript
import { useWebSocket, useTypingIndicator } from '@/hooks/useWebSocket'

function ChatComponent({ conversationId }) {
  const {
    isConnected,
    reconnectState,
    joinConversation,
    leaveConversation,
    emitTypingStart,
    emitTypingStop
  } = useWebSocket({
    onNewMessage: (data) => {
      console.log('New message:', data)
    }
  })

  const { startTyping, stopTyping } = useTypingIndicator(
    conversationId,
    emitTypingStart,
    emitTypingStop
  )

  useEffect(() => {
    if (isConnected && conversationId) {
      joinConversation(conversationId)
      return () => leaveConversation(conversationId)
    }
  }, [isConnected, conversationId])

  if (reconnectState.isReconnecting) {
    return <div>Reconnecting... (attempt {reconnectState.attempt})</div>
  }

  return (
    <input
      onChange={(e) => {
        startTyping()
        // handle input
      }}
      onBlur={stopTyping}
    />
  )
}
```
