# Plan 09-03: Backend Team Channel Edit API

## Context

This plan adds message editing for team channels. Team channels already have soft delete (from Phase 8), but editing is not implemented. We need to add edit capability with a 15-minute time limit.

**Success Criteria addressed:**
- SC 10: User can edit their own messages in team channels (15-minute time limit)
- SC 11: Edited messages show "edited" indicator with timestamp tooltip
- SC 14: Channel owner/admin can delete any message in their channels (already exists)
- SC 15: Inline edit mode with Esc to cancel, Enter to save (frontend, but API must support)
- SC 23: WebSocket real-time sync for cross-user updates

## Current State

From exploration:
- `deleteMessage` exists in `team-channel.service.ts:510` with soft delete
- No `editMessage` method exists
- `editedAt` field will be added by Plan 09-01
- WebSocket pattern exists: `emitToChannel(channelId, 'channel_message_deleted', ...)`

## Tasks

### Task 1: Add editMessage method to team-channel.service.ts

**File:** `backend/src/modules/team-channels/team-channel.service.ts`

```typescript
const EDIT_WINDOW_MINUTES = 15;

/**
 * Edit a team channel message
 * Only sender can edit, within 15-minute window
 */
async editMessage(tenantId: string, userId: string, messageId: string, newContent: string) {
  const message = await prisma.teamChannelMessage.findUnique({
    where: { id: messageId },
    include: { channel: true },
  });

  if (!message || message.channel.tenantId !== tenantId) {
    throw new Error('Message not found');
  }

  // Only sender can edit
  if (message.senderId !== userId) {
    throw new Error('Only the sender can edit this message');
  }

  // Cannot edit deleted messages
  if (message.deletedAt) {
    throw new Error('Cannot edit deleted message');
  }

  // Check 15-minute edit window
  const now = new Date();
  const createdAt = message.createdAt;
  const diffMinutes = (now.getTime() - createdAt.getTime()) / (1000 * 60);

  if (diffMinutes > EDIT_WINDOW_MINUTES) {
    throw new Error('Edit window expired (15 minutes)');
  }

  // Update message
  const updated = await prisma.teamChannelMessage.update({
    where: { id: messageId },
    data: {
      content: newContent,
      editedAt: new Date(),
    },
    include: {
      sender: { select: { id: true, firstName: true, lastName: true, avatar: true } },
    },
  });

  const result = this.transformMessage(updated);

  // Emit edit event for real-time sync
  emitToChannel(message.channelId, 'channel_message_edited', {
    channelId: message.channelId,
    message: result,
  });

  return result;
}
```

### Task 2: Add transformMessage helper for editedAt

**File:** `backend/src/modules/team-channels/team-channel.service.ts`

Update the existing `transformMessage` to include editedAt:

```typescript
private transformMessage(message: any) {
  return {
    id: message.id,
    channelId: message.channelId,
    content: message.content,
    attachments: message.attachments || [],
    createdAt: message.createdAt.toISOString(),
    editedAt: message.editedAt?.toISOString() || null,  // Add this
    isDeleted: !!message.deletedAt,
    sender: message.sender ? {
      id: message.sender.id,
      firstName: message.sender.firstName,
      lastName: message.sender.lastName,
      avatar: message.sender.avatar,
    } : null,
  };
}
```

### Task 3: Update getMessages to include editedAt

**File:** `backend/src/modules/team-channels/team-channel.service.ts`

Ensure the getMessages query includes editedAt (schema migration adds it):

```typescript
async getMessages(tenantId: string, userId: string, channelId: string, cursor?: string, limit = 50) {
  // ... existing verification code ...

  const messages = await prisma.teamChannelMessage.findMany({
    where: {
      channelId,
      // Note: We return deleted messages with isDeleted flag for "deleted" placeholder display
    },
    // ... rest of query
  });

  // transformMessage already handles editedAt after Task 2
  return {
    messages: messages.map(m => this.transformMessage(m)),
    // ...
  };
}
```

### Task 4: Add controller endpoint for edit

**File:** `backend/src/modules/team-channels/team-channel.controller.ts`

```typescript
/**
 * PUT /team-channels/:channelId/messages/:messageId
 * Edit a message in a channel
 */
async editMessage(
  request: FastifyRequest<{
    Params: { channelId: string; messageId: string };
    Body: { content: string };
  }>,
  reply: FastifyReply
) {
  const { channelId, messageId } = request.params;
  const { content } = request.body;
  const tenantId = request.tenantId!;
  const userId = request.userId!;

  if (!content?.trim()) {
    return badRequest(reply, 'Content is required');
  }

  try {
    const message = await teamChannelService.editMessage(tenantId, userId, messageId, content);
    return success(reply, message);
  } catch (error: any) {
    if (error.message === 'Edit window expired (15 minutes)') {
      return badRequest(reply, error.message);
    }
    if (error.message === 'Only the sender can edit this message') {
      return forbidden(reply, error.message);
    }
    return notFound(reply, 'Message not found');
  }
}
```

### Task 5: Add route for message editing

**File:** `backend/src/modules/team-channels/team-channel.routes.ts`

```typescript
// Edit message in channel
app.put('/channels/:channelId/messages/:messageId', {
  preHandler: [authenticate, requireTenant],
  handler: teamChannelController.editMessage.bind(teamChannelController),
});
```

### Task 6: Add canEdit helper for frontend

Add method to check if message can still be edited (for UI):

```typescript
/**
 * Check if a message can be edited
 * Used by frontend to show/hide edit button
 */
canEditMessage(message: { senderId: string; createdAt: Date; deletedAt: Date | null }, userId: string): boolean {
  if (message.senderId !== userId) return false;
  if (message.deletedAt) return false;

  const now = new Date();
  const diffMinutes = (now.getTime() - message.createdAt.getTime()) / (1000 * 60);
  return diffMinutes <= EDIT_WINDOW_MINUTES;
}
```

This is exposed via the message transform:
```typescript
private transformMessage(message: any, currentUserId?: string) {
  const canEdit = currentUserId
    ? this.canEditMessage(message, currentUserId)
    : false;

  return {
    // ...existing fields...
    canEdit,  // Frontend uses this to show/hide edit button
  };
}
```

## Verification

```bash
# Test edit API
curl -X PUT http://localhost:3000/api/team-channels/{channelId}/messages/{msgId} \
  -H "Authorization: Bearer ..." \
  -H "Content-Type: application/json" \
  -d '{"content": "edited message"}'

# Verify editedAt is set
psql -c "SELECT id, content, edited_at FROM team_channel_messages WHERE id = '...';"
```

## Dependencies

- Plan 09-01 (editedAt field must exist)

## Outputs

- Team channel message edit API with 15-minute window
- WebSocket event for real-time edit sync
- canEdit flag on message transform
- editedAt timestamp for "edited" indicator

## Estimated Complexity

Medium - New API with time-based validation
