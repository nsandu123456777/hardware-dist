# Plan 09-02: Backend Inbox Delete APIs

## Context

This plan adds soft delete APIs for inbox messages and conversations. The current `deleteConversation` performs a hard delete - we need to convert it to soft delete. Message deletion needs to be added entirely.

**Success Criteria addressed:**
- SC 1: User can delete their own messages (soft delete)
- SC 2: Admin can delete any message
- SC 4: Deletion is NOT synced to external providers
- SC 6-9: Conversation soft delete
- SC 19: Optimistic updates need proper API responses for rollback
- SC 23: WebSocket real-time sync for cross-user updates

## Current State

From exploration:
- `deleteConversation` exists in `inbox.service.ts:938` - performs HARD delete
- No `deleteMessage` method exists for inbox
- Team channels already has soft delete pattern to follow
- Frontend hook `useDeleteConversation` exists but is unused

## Tasks

### Task 1: Add deleteMessage method to inbox.service.ts

**File:** `backend/src/modules/inbox/inbox.service.ts`

```typescript
/**
 * Delete a message (soft delete)
 * Only sender can delete, or admin can delete any
 */
async deleteMessage(tenantId: string, userId: string, messageId: string, isAdmin: boolean = false) {
  const message = await prisma.message.findFirst({
    where: { id: messageId },
    include: {
      conversation: { select: { tenantId: true, id: true } }
    },
  });

  if (!message || message.conversation.tenantId !== tenantId) {
    throw new Error('Message not found');
  }

  // Permission check: sender or admin
  if (message.sentBy !== userId && !isAdmin) {
    throw new Error('Cannot delete this message');
  }

  // Soft delete
  const deleted = await prisma.message.update({
    where: { id: messageId },
    data: {
      deletedAt: new Date(),
      deletedBy: userId,
    },
  });

  // Emit WebSocket event for real-time sync
  emitToConversation(message.conversationId, 'message:deleted', {
    conversationId: message.conversationId,
    messageId,
    deletedBy: userId,
  });

  return deleted;
}
```

**Note:** NO sync to external providers (Chatwoot, email) - deletion is UI-only.

### Task 2: Update deleteConversation to soft delete

**File:** `backend/src/modules/inbox/inbox.service.ts`

Replace hard delete with soft delete:

```typescript
/**
 * Delete a conversation (soft delete)
 */
async deleteConversation(tenantId: string, conversationId: string, userId: string) {
  const existing = await prisma.conversation.findFirst({
    where: {
      id: conversationId,
      tenantId,
      deletedAt: null, // Only non-deleted
    },
  });

  if (!existing) {
    throw new Error('Conversation not found');
  }

  // Soft delete
  await prisma.conversation.update({
    where: { id: conversationId },
    data: {
      deletedAt: new Date(),
      deletedBy: userId,
    },
  });

  // Emit WebSocket event
  emitToTenant(tenantId, 'conversation:deleted', {
    conversationId,
    deletedBy: userId,
  });
}
```

### Task 3: Update all conversation queries to exclude deleted

**File:** `backend/src/modules/inbox/inbox.service.ts`

Add `deletedAt: null` filter to:

1. `listConversations` - add to where clause
2. `getConversation` - add to findFirst where
3. `getMessages` - add to message where clause

Example for listConversations:
```typescript
const where: any = {
  tenantId,
  deletedAt: null,  // Add this
};
```

Example for getMessages:
```typescript
const messages = await prisma.message.findMany({
  where: {
    conversationId,
    deletedAt: null,  // Add this
  },
  // ...
});
```

### Task 4: Add inbox.service.ts controller endpoints

**File:** `backend/src/modules/inbox/inbox.controller.ts`

Add deleteMessage handler:
```typescript
/**
 * DELETE /inbox/conversations/:conversationId/messages/:messageId
 * Delete a message (soft delete)
 */
async deleteMessage(
  request: FastifyRequest<{ Params: { conversationId: string; messageId: string } }>,
  reply: FastifyReply
) {
  const { conversationId, messageId } = request.params;
  const tenantId = request.tenantId!;
  const userId = request.userId!;

  // Check if user is admin
  const isAdmin = request.permissions?.includes('inbox:admin') ?? false;

  try {
    await inboxService.deleteMessage(tenantId, userId, messageId, isAdmin);
    return success(reply, { message: 'Message deleted successfully' });
  } catch (error: any) {
    if (error.message === 'Cannot delete this message') {
      return forbidden(reply, error.message);
    }
    return notFound(reply, 'Message not found');
  }
}
```

Update deleteConversation handler to pass userId:
```typescript
async deleteConversation(...) {
  // ...existing validation...
  await inboxService.deleteConversation(tenantId, request.params.id, request.userId!);
  // ...
}
```

### Task 5: Add route for message deletion

**File:** `backend/src/modules/inbox/inbox.routes.ts`

```typescript
// Delete message in conversation
app.delete('/conversations/:conversationId/messages/:messageId', {
  preHandler: [authenticate, requireTenant],
  handler: inboxController.deleteMessage.bind(inboxController),
});
```

### Task 6: Add undoDeleteMessage method (for undo toast)

**File:** `backend/src/modules/inbox/inbox.service.ts`

```typescript
/**
 * Undo message deletion (within 5s window)
 * Called when user clicks "Undo" on toast
 */
async undoDeleteMessage(tenantId: string, userId: string, messageId: string) {
  const message = await prisma.message.findFirst({
    where: {
      id: messageId,
      deletedBy: userId, // Only original deleter can undo
      deletedAt: { not: null },
    },
    include: { conversation: { select: { tenantId: true } } },
  });

  if (!message || message.conversation.tenantId !== tenantId) {
    throw new Error('Message not found or cannot undo');
  }

  // Check 5 second window
  const deletedAt = message.deletedAt!;
  const now = new Date();
  const diffSeconds = (now.getTime() - deletedAt.getTime()) / 1000;

  if (diffSeconds > 5) {
    throw new Error('Undo window expired');
  }

  await prisma.message.update({
    where: { id: messageId },
    data: {
      deletedAt: null,
      deletedBy: null,
    },
  });

  // Emit restore event
  emitToConversation(message.conversationId, 'message:restored', {
    conversationId: message.conversationId,
    messageId,
  });
}
```

Add controller and route for undo:
```typescript
// POST /inbox/conversations/:conversationId/messages/:messageId/undo-delete
```

## Verification

```bash
# Run existing tests
cd backend && npm test

# Test API manually
curl -X DELETE http://localhost:3000/api/inbox/conversations/{convId}/messages/{msgId} \
  -H "Authorization: Bearer ..."

# Verify soft delete
psql -c "SELECT id, deleted_at FROM messages WHERE id = '...';"
```

## Dependencies

- Plan 09-01 (schema migration must be complete)

## Outputs

- Inbox message soft delete API
- Conversation soft delete (converted from hard delete)
- Undo delete API for 5s window
- WebSocket events for real-time sync
- All queries filter out deleted records

## Estimated Complexity

Medium - Service changes with permission logic
