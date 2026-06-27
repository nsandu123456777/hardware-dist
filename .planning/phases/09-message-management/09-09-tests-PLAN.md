# Plan 09-09: Tests

## Context

This plan adds comprehensive test coverage for Phase 9 features. Following established patterns from Phase 1, we need unit tests for services, controller tests for routes, and WebSocket event tests.

**Production Standards:**
- 70%+ coverage on new code
- Unit tests for new service methods
- Integration tests for API endpoints
- WebSocket event tests for real-time features
- Multi-tenant isolation verification

## Tasks

### Task 1: Unit tests for inbox message deletion

**File:** `backend/src/modules/inbox/inbox.service.test.ts`

```typescript
describe('deleteMessage', () => {
  it('should soft delete own message', async () => {
    const message = await messageFactory.create({
      tenantId: tenant.id,
      conversationId: conversation.id,
      sentBy: user.id,
    })

    await inboxService.deleteMessage(tenant.id, user.id, message.id)

    const deleted = await prisma.message.findUnique({
      where: { id: message.id },
    })
    expect(deleted?.deletedAt).toBeDefined()
    expect(deleted?.deletedBy).toBe(user.id)
  })

  it('should not allow deleting other user message (non-admin)', async () => {
    const otherUser = await userFactory.create()
    const message = await messageFactory.create({
      tenantId: tenant.id,
      conversationId: conversation.id,
      sentBy: otherUser.id,
    })

    await expect(
      inboxService.deleteMessage(tenant.id, user.id, message.id)
    ).rejects.toThrow('Cannot delete this message')
  })

  it('should allow admin to delete any message', async () => {
    const otherUser = await userFactory.create()
    const message = await messageFactory.create({
      tenantId: tenant.id,
      conversationId: conversation.id,
      sentBy: otherUser.id,
    })

    await inboxService.deleteMessage(tenant.id, user.id, message.id, true)

    const deleted = await prisma.message.findUnique({
      where: { id: message.id },
    })
    expect(deleted?.deletedAt).toBeDefined()
  })

  it('should not sync deletion to external providers', async () => {
    const message = await messageFactory.create({
      tenantId: tenant.id,
      conversationId: conversation.id,
      sentBy: user.id,
    })

    const chatwootSpy = vi.spyOn(chatwootApiService, 'deleteMessage')
    const emailSpy = vi.spyOn(emailService, 'deleteMessage')

    await inboxService.deleteMessage(tenant.id, user.id, message.id)

    expect(chatwootSpy).not.toHaveBeenCalled()
    expect(emailSpy).not.toHaveBeenCalled()
  })

  it('should emit WebSocket event on delete', async () => {
    const emitSpy = vi.spyOn(websocketService, 'emitToConversation')

    const message = await messageFactory.create({
      tenantId: tenant.id,
      conversationId: conversation.id,
      sentBy: user.id,
    })

    await inboxService.deleteMessage(tenant.id, user.id, message.id)

    expect(emitSpy).toHaveBeenCalledWith(
      conversation.id,
      'message:deleted',
      expect.objectContaining({
        messageId: message.id,
        conversationId: conversation.id,
      })
    )
  })
})
```

### Task 2: Unit tests for conversation soft delete

**File:** `backend/src/modules/inbox/inbox.service.test.ts`

```typescript
describe('deleteConversation', () => {
  it('should soft delete conversation', async () => {
    await inboxService.deleteConversation(tenant.id, conversation.id, user.id)

    const deleted = await prisma.conversation.findUnique({
      where: { id: conversation.id },
    })
    expect(deleted?.deletedAt).toBeDefined()
    expect(deleted?.deletedBy).toBe(user.id)
  })

  it('should not return deleted conversations in list', async () => {
    await inboxService.deleteConversation(tenant.id, conversation.id, user.id)

    const result = await inboxService.listConversations(tenant.id, user.id, {})

    expect(result.conversations).not.toContainEqual(
      expect.objectContaining({ id: conversation.id })
    )
  })

  it('should enforce tenant isolation', async () => {
    const otherTenant = await tenantFactory.create()

    await expect(
      inboxService.deleteConversation(otherTenant.id, conversation.id, user.id)
    ).rejects.toThrow('Conversation not found')
  })
})
```

### Task 3: Unit tests for undo delete

**File:** `backend/src/modules/inbox/inbox.service.test.ts`

```typescript
describe('undoDeleteMessage', () => {
  it('should restore message within 5s window', async () => {
    const message = await messageFactory.create({
      tenantId: tenant.id,
      conversationId: conversation.id,
      sentBy: user.id,
    })

    await inboxService.deleteMessage(tenant.id, user.id, message.id)
    await inboxService.undoDeleteMessage(tenant.id, user.id, message.id)

    const restored = await prisma.message.findUnique({
      where: { id: message.id },
    })
    expect(restored?.deletedAt).toBeNull()
  })

  it('should reject undo after 5s window', async () => {
    const message = await messageFactory.create({
      tenantId: tenant.id,
      conversationId: conversation.id,
      sentBy: user.id,
    })

    // Manually set deletedAt to 10 seconds ago
    await prisma.message.update({
      where: { id: message.id },
      data: {
        deletedAt: new Date(Date.now() - 10000),
        deletedBy: user.id,
      },
    })

    await expect(
      inboxService.undoDeleteMessage(tenant.id, user.id, message.id)
    ).rejects.toThrow('Undo window expired')
  })

  it('should only allow original deleter to undo', async () => {
    const otherUser = await userFactory.create()
    const message = await messageFactory.create({
      tenantId: tenant.id,
      conversationId: conversation.id,
      sentBy: user.id,
    })

    await inboxService.deleteMessage(tenant.id, user.id, message.id)

    await expect(
      inboxService.undoDeleteMessage(tenant.id, otherUser.id, message.id)
    ).rejects.toThrow()
  })
})
```

### Task 4: Unit tests for team channel message edit

**File:** `backend/src/modules/team-channels/team-channel.service.test.ts`

```typescript
describe('editMessage', () => {
  it('should edit own message within 15-minute window', async () => {
    const message = await channelMessageFactory.create({
      channelId: channel.id,
      senderId: user.id,
    })

    const result = await teamChannelService.editMessage(
      tenant.id,
      user.id,
      message.id,
      'edited content'
    )

    expect(result.content).toBe('edited content')
    expect(result.editedAt).toBeDefined()
  })

  it('should reject edit after 15-minute window', async () => {
    const message = await channelMessageFactory.create({
      channelId: channel.id,
      senderId: user.id,
      createdAt: new Date(Date.now() - 20 * 60 * 1000), // 20 minutes ago
    })

    await expect(
      teamChannelService.editMessage(tenant.id, user.id, message.id, 'edited')
    ).rejects.toThrow('Edit window expired')
  })

  it('should not allow editing other user message', async () => {
    const otherUser = await userFactory.create()
    const message = await channelMessageFactory.create({
      channelId: channel.id,
      senderId: otherUser.id,
    })

    await expect(
      teamChannelService.editMessage(tenant.id, user.id, message.id, 'edited')
    ).rejects.toThrow('Only the sender can edit')
  })

  it('should not allow editing deleted message', async () => {
    const message = await channelMessageFactory.create({
      channelId: channel.id,
      senderId: user.id,
      deletedAt: new Date(),
    })

    await expect(
      teamChannelService.editMessage(tenant.id, user.id, message.id, 'edited')
    ).rejects.toThrow('Cannot edit deleted message')
  })

  it('should emit WebSocket event on edit', async () => {
    const emitSpy = vi.spyOn(websocketService, 'emitToChannel')

    const message = await channelMessageFactory.create({
      channelId: channel.id,
      senderId: user.id,
    })

    await teamChannelService.editMessage(tenant.id, user.id, message.id, 'edited')

    expect(emitSpy).toHaveBeenCalledWith(
      channel.id,
      'channel_message_edited',
      expect.objectContaining({
        channelId: channel.id,
        message: expect.objectContaining({ content: 'edited' }),
      })
    )
  })
})
```

### Task 5: Controller tests for new endpoints

**File:** `backend/src/modules/inbox/inbox.controller.test.ts`

```typescript
describe('DELETE /inbox/conversations/:conversationId/messages/:messageId', () => {
  it('should return 200 on successful delete', async () => {
    const message = await messageFactory.create({
      tenantId: tenant.id,
      conversationId: conversation.id,
      sentBy: user.id,
    })

    const response = await app.inject({
      method: 'DELETE',
      url: `/inbox/conversations/${conversation.id}/messages/${message.id}`,
      headers: { Authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(200)
  })

  it('should return 403 when not message owner and not admin', async () => {
    const otherUser = await userFactory.create()
    const message = await messageFactory.create({
      tenantId: tenant.id,
      conversationId: conversation.id,
      sentBy: otherUser.id,
    })

    const response = await app.inject({
      method: 'DELETE',
      url: `/inbox/conversations/${conversation.id}/messages/${message.id}`,
      headers: { Authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(403)
  })

  it('should return 404 for non-existent message', async () => {
    const response = await app.inject({
      method: 'DELETE',
      url: `/inbox/conversations/${conversation.id}/messages/non-existent`,
      headers: { Authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(404)
  })
})

describe('PUT /team-channels/channels/:channelId/messages/:messageId', () => {
  it('should return 200 with edited message', async () => {
    const message = await channelMessageFactory.create({
      channelId: channel.id,
      senderId: user.id,
    })

    const response = await app.inject({
      method: 'PUT',
      url: `/team-channels/channels/${channel.id}/messages/${message.id}`,
      headers: { Authorization: `Bearer ${token}` },
      payload: { content: 'edited content' },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json().data.content).toBe('edited content')
    expect(response.json().data.editedAt).toBeDefined()
  })

  it('should return 400 when edit window expired', async () => {
    const message = await channelMessageFactory.create({
      channelId: channel.id,
      senderId: user.id,
      createdAt: new Date(Date.now() - 20 * 60 * 1000),
    })

    const response = await app.inject({
      method: 'PUT',
      url: `/team-channels/channels/${channel.id}/messages/${message.id}`,
      headers: { Authorization: `Bearer ${token}` },
      payload: { content: 'edited' },
    })

    expect(response.statusCode).toBe(400)
  })
})
```

### Task 6: WebSocket event tests

**File:** `backend/src/modules/inbox/inbox.websocket.test.ts`

```typescript
describe('WebSocket events', () => {
  it('should emit message:deleted to conversation room', async () => {
    const socket = await connectSocket(user, tenant)
    socket.emit('join:conversation', { conversationId: conversation.id })

    const eventPromise = new Promise((resolve) => {
      socket.on('message:deleted', resolve)
    })

    await inboxService.deleteMessage(tenant.id, user.id, message.id)

    const event = await eventPromise
    expect(event).toMatchObject({
      conversationId: conversation.id,
      messageId: message.id,
    })
  })

  it('should emit conversation:deleted to tenant room', async () => {
    const socket = await connectSocket(user, tenant)

    const eventPromise = new Promise((resolve) => {
      socket.on('conversation:deleted', resolve)
    })

    await inboxService.deleteConversation(tenant.id, conversation.id, user.id)

    const event = await eventPromise
    expect(event).toMatchObject({
      conversationId: conversation.id,
    })
  })

  it('should emit channel_message_edited to channel room', async () => {
    const socket = await connectSocket(user, tenant)
    socket.emit('join:channel', { channelId: channel.id })

    const eventPromise = new Promise((resolve) => {
      socket.on('channel_message_edited', resolve)
    })

    await teamChannelService.editMessage(tenant.id, user.id, message.id, 'edited')

    const event = await eventPromise
    expect(event).toMatchObject({
      channelId: channel.id,
      message: expect.objectContaining({ content: 'edited' }),
    })
  })
})
```

### Task 7: Multi-tenant isolation tests

**File:** `backend/src/modules/inbox/inbox.isolation.test.ts`

```typescript
describe('Multi-tenant isolation', () => {
  it('should not allow deleting message from another tenant', async () => {
    const otherTenant = await tenantFactory.create()
    const otherConversation = await conversationFactory.create({
      tenantId: otherTenant.id,
    })
    const otherMessage = await messageFactory.create({
      conversationId: otherConversation.id,
      sentBy: user.id, // Same user but different tenant
    })

    await expect(
      inboxService.deleteMessage(tenant.id, user.id, otherMessage.id)
    ).rejects.toThrow('Message not found')
  })

  it('should not return deleted messages from other tenant even if IDs match', async () => {
    const message = await messageFactory.create({
      tenantId: tenant.id,
      conversationId: conversation.id,
    })

    // Delete in correct tenant
    await inboxService.deleteMessage(tenant.id, user.id, message.id)

    // Verify still not accessible from other tenant context
    const otherTenant = await tenantFactory.create()
    await expect(
      inboxService.undoDeleteMessage(otherTenant.id, user.id, message.id)
    ).rejects.toThrow()
  })
})
```

## Verification

```bash
# Run all tests
cd backend && npm test

# Run with coverage
npm run test:coverage

# Verify 70%+ on new files
# - inbox.service.ts (delete methods)
# - team-channel.service.ts (edit method)
# - inbox.controller.ts (new endpoints)
```

## Dependencies

- All previous plans (09-01 through 09-08)

## Outputs

- Unit tests for message/conversation soft delete
- Unit tests for undo delete
- Unit tests for team channel edit
- Controller tests for new endpoints
- WebSocket event tests
- Multi-tenant isolation tests
- 70%+ coverage on new code

## Estimated Complexity

Medium - Following established test patterns
