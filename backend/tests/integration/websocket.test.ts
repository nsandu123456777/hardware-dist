/**
 * WebSocket Integration Tests
 *
 * Tests WebSocket event emission and tenant isolation for real-time updates.
 * CRITICAL: Tests must verify that events don't leak between tenants.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest'
import { setupTestDatabase, teardownTestDatabase, cleanDatabase, getPrismaClient } from '../helpers/test-database'
import { buildTestServer, initializeTestWebSocket } from '../helpers/test-server'
import { createTestSocketClient, TestSocketClient } from '../helpers/socket-client'
import { generateTestJWT, createTenantContext } from '../helpers/tenant-context'
import { createTenant, createUser, createConversation, createContact } from '../factories'
import type { FastifyInstance } from 'fastify'

describe('WebSocket Events', () => {
  let app: FastifyInstance
  let serverUrl: string
  let clients: TestSocketClient[] = []

  beforeAll(async () => {
    await setupTestDatabase()
    const prisma = getPrismaClient()
    app = await buildTestServer({ prisma, withSocket: true })
    await app.listen({ port: 0 }) // Random port
    initializeTestWebSocket(app)

    const address = app.server.address()
    const port = typeof address === 'object' && address ? address.port : 0
    serverUrl = `http://localhost:${port}`
  }, 60000)

  afterAll(async () => {
    clients.forEach((c) => c.disconnect())
    await app.close()
    await teardownTestDatabase()
  })

  beforeEach(async () => {
    await cleanDatabase()
    clients = []
  })

  afterEach(() => {
    clients.forEach((c) => c.disconnect())
    clients = []
  })

  /**
   * Helper to create connected client for a user
   */
  async function connectAsUser(tenantId: string, userId: string): Promise<TestSocketClient> {
    const token = generateTestJWT(userId, tenantId)
    const client = createTestSocketClient(serverUrl, { token })
    await client.connect()
    // Small delay to ensure connection is fully established and rooms are joined
    await new Promise((resolve) => setTimeout(resolve, 100))
    clients.push(client)
    return client
  }

  /**
   * Helper to wait for events with polling (more reliable than fixed timeout)
   * Polls every 50ms for up to maxWaitMs, returns true if condition is met
   */
  async function waitForCondition(condition: () => boolean, maxWaitMs: number = 2000): Promise<boolean> {
    const startTime = Date.now()
    while (Date.now() - startTime < maxWaitMs) {
      if (condition()) return true
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
    return condition()
  }

  describe('Connection Authentication', () => {
    it('should connect with valid JWT', async () => {
      const context = await createTenantContext('test-tenant')

      const client = await connectAsUser(context.tenant.id, context.user.id)
      expect(client.socket.connected).toBe(true)
    })

    it('should reject connection with invalid JWT', async () => {
      const client = createTestSocketClient(serverUrl, { token: 'invalid-token' })

      await expect(client.connect()).rejects.toThrow()
      expect(client.socket.connected).toBe(false)
    })

    it('should reject connection without JWT', async () => {
      const client = createTestSocketClient(serverUrl, { token: '' })

      await expect(client.connect()).rejects.toThrow()
      expect(client.socket.connected).toBe(false)
    })
  })

  describe('Tenant Room Isolation', () => {
    it('should only receive events for own tenant', async () => {
      // Create two separate tenants with users
      const context1 = await createTenantContext('tenant-1')
      const context2 = await createTenantContext('tenant-2')

      // Connect both clients
      const client1 = await connectAsUser(context1.tenant.id, context1.user.id)
      const client2 = await connectAsUser(context2.tenant.id, context2.user.id)

      // Create conversation for tenant1
      const conv = await createConversation({ tenantId: context1.tenant.id })

      // Emit event to tenant1 room only
      ;(app as any).io.to(`tenant:${context1.tenant.id}`).emit('conversation:new', {
        id: conv.id,
        tenantId: context1.tenant.id,
      })

      // Wait for event to be received (polling is more reliable than fixed timeout)
      await waitForCondition(() => client1.getEvents('conversation:new').length >= 1)

      // Tenant1 should receive, tenant2 should NOT
      expect(client1.getEvents('conversation:new')).toHaveLength(1)
      expect(client1.getEvents('conversation:new')[0].id).toBe(conv.id)
      expect(client2.getEvents('conversation:new')).toHaveLength(0)
    })

    it('should prevent cross-tenant event leakage with multiple event types', async () => {
      // Create two tenants
      const context1 = await createTenantContext('tenant-alpha')
      const context2 = await createTenantContext('tenant-beta')

      // Connect both clients
      const client1 = await connectAsUser(context1.tenant.id, context1.user.id)
      const client2 = await connectAsUser(context2.tenant.id, context2.user.id)

      // Create test data for tenant1
      const conv1 = await createConversation({ tenantId: context1.tenant.id })
      const conv2 = await createConversation({ tenantId: context2.tenant.id })

      // Emit different events to different tenants
      ;(app as any).io.to(`tenant:${context1.tenant.id}`).emit('conversation:updated', {
        conversationId: conv1.id,
        status: 'closed',
      })

      ;(app as any).io.to(`tenant:${context2.tenant.id}`).emit('conversation:updated', {
        conversationId: conv2.id,
        status: 'open',
      })

      // Wait for both events to be received
      await waitForCondition(
        () =>
          client1.getEvents('conversation:updated').length >= 1 && client2.getEvents('conversation:updated').length >= 1
      )

      // Each client should only see their own tenant's events
      const client1Events = client1.getEvents('conversation:updated')
      const client2Events = client2.getEvents('conversation:updated')

      expect(client1Events).toHaveLength(1)
      expect(client1Events[0].conversationId).toBe(conv1.id)

      expect(client2Events).toHaveLength(1)
      expect(client2Events[0].conversationId).toBe(conv2.id)
    })

    it('should handle multiple clients from same tenant', async () => {
      const context = await createTenantContext('multi-user-tenant')

      // Create two users in same tenant
      const user1 = await createUser({ email: 'user1@test.com' })
      const user2 = await createUser({ email: 'user2@test.com' })

      const prisma = getPrismaClient()
      await prisma.tenantUser.create({
        data: {
          tenantId: context.tenant.id,
          userId: user1.id,
          roleId: context.role.id,
          isOwner: false,
        },
      })
      await prisma.tenantUser.create({
        data: {
          tenantId: context.tenant.id,
          userId: user2.id,
          roleId: context.role.id,
          isOwner: false,
        },
      })

      // Connect both users
      const client1 = await connectAsUser(context.tenant.id, user1.id)
      const client2 = await connectAsUser(context.tenant.id, user2.id)

      // Emit to tenant room
      ;(app as any).io.to(`tenant:${context.tenant.id}`).emit('notification', {
        message: 'Tenant-wide announcement',
      })

      // Wait for both clients to receive the event
      await waitForCondition(
        () => client1.getEvents('notification').length >= 1 && client2.getEvents('notification').length >= 1
      )

      // Both should receive the event
      expect(client1.getEvents('notification')).toHaveLength(1)
      expect(client2.getEvents('notification')).toHaveLength(1)
    })
  })

  describe('Conversation Room Events', () => {
    it('should join conversation room', async () => {
      const context = await createTenantContext('conv-test')
      const conv = await createConversation({ tenantId: context.tenant.id })

      const client = await connectAsUser(context.tenant.id, context.user.id)

      // Join conversation room
      client.socket.emit('join_conversation', conv.id)

      // Wait for join to complete (allow extra time for CI)
      await new Promise((resolve) => setTimeout(resolve, 500))

      // Emit to conversation room (must include tenantId prefix)
      ;(app as any).io.to(`${context.tenant.id}:conversation:${conv.id}`).emit('new_message', {
        conversationId: conv.id,
        message: { content: 'Test message' },
      })

      // Wait for event
      const event = await client.waitForEvent('new_message', 2000)
      expect(event.conversationId).toBe(conv.id)
      expect(event.message.content).toBe('Test message')
    })

    it('should leave conversation room', async () => {
      const context = await createTenantContext('leave-test')
      const conv = await createConversation({ tenantId: context.tenant.id })

      const client = await connectAsUser(context.tenant.id, context.user.id)

      // Join then leave
      client.socket.emit('join_conversation', conv.id)
      await new Promise((resolve) => setTimeout(resolve, 500))
      client.socket.emit('leave_conversation', conv.id)
      await new Promise((resolve) => setTimeout(resolve, 500))

      // Emit to conversation room (must include tenantId prefix)
      ;(app as any).io.to(`${context.tenant.id}:conversation:${conv.id}`).emit('new_message', {
        conversationId: conv.id,
        message: { content: 'Should not receive' },
      })

      await new Promise((resolve) => setTimeout(resolve, 500))

      // Should not receive event after leaving
      expect(client.getEvents('new_message')).toHaveLength(0)
    })

    it('should only receive events in joined conversation rooms', async () => {
      const context = await createTenantContext('multi-conv-test')
      const conv1 = await createConversation({ tenantId: context.tenant.id })
      const conv2 = await createConversation({ tenantId: context.tenant.id })

      const client = await connectAsUser(context.tenant.id, context.user.id)

      // Only join conv1
      client.socket.emit('join_conversation', conv1.id)
      await new Promise((resolve) => setTimeout(resolve, 500))

      // Emit to both conversation rooms (must include tenantId prefix)
      ;(app as any).io.to(`${context.tenant.id}:conversation:${conv1.id}`).emit('new_message', {
        conversationId: conv1.id,
        message: { content: 'Message 1' },
      })
      ;(app as any).io.to(`${context.tenant.id}:conversation:${conv2.id}`).emit('new_message', {
        conversationId: conv2.id,
        message: { content: 'Message 2' },
      })

      // Wait for event from conv1 to be received
      await waitForCondition(() => client.getEvents('new_message').length >= 1)

      // Should only receive event from joined room
      const events = client.getEvents('new_message')
      expect(events).toHaveLength(1)
      expect(events[0].conversationId).toBe(conv1.id)
    })
  })

  describe('Typing Indicators', () => {
    it('should broadcast typing_start to conversation room', async () => {
      const context = await createTenantContext('typing-test')
      const conv = await createConversation({ tenantId: context.tenant.id })

      // Create two users
      const user2 = await createUser({ email: 'user2@test.com' })
      const prisma = getPrismaClient()
      await prisma.tenantUser.create({
        data: {
          tenantId: context.tenant.id,
          userId: user2.id,
          roleId: context.role.id,
          isOwner: false,
        },
      })

      const client1 = await connectAsUser(context.tenant.id, context.user.id)
      const client2 = await connectAsUser(context.tenant.id, user2.id)

      // Both join conversation
      client1.socket.emit('join_conversation', conv.id)
      client2.socket.emit('join_conversation', conv.id)
      await new Promise((resolve) => setTimeout(resolve, 500))

      // User1 starts typing
      client1.socket.emit('typing_start', { conversationId: conv.id })

      // User2 should receive typing indicator
      const event = await client2.waitForEvent('typing_start', 2000)
      expect(event.conversationId).toBe(conv.id)
      expect(event.userId).toBe(context.user.id)
    })

    it('should broadcast typing_stop to conversation room', async () => {
      const context = await createTenantContext('typing-stop-test')
      const conv = await createConversation({ tenantId: context.tenant.id })

      // Create two users
      const user2 = await createUser({ email: 'user2-stop@test.com' })
      const prisma = getPrismaClient()
      await prisma.tenantUser.create({
        data: {
          tenantId: context.tenant.id,
          userId: user2.id,
          roleId: context.role.id,
          isOwner: false,
        },
      })

      const client1 = await connectAsUser(context.tenant.id, context.user.id)
      const client2 = await connectAsUser(context.tenant.id, user2.id)

      // Both join conversation
      client1.socket.emit('join_conversation', conv.id)
      client2.socket.emit('join_conversation', conv.id)
      await new Promise((resolve) => setTimeout(resolve, 500))

      // User1 stops typing
      client1.socket.emit('typing_stop', { conversationId: conv.id })

      // User2 should receive stop indicator
      const event = await client2.waitForEvent('typing_stop', 2000)
      expect(event.conversationId).toBe(conv.id)
      expect(event.userId).toBe(context.user.id)
    })

    it('should not receive own typing indicators', async () => {
      const context = await createTenantContext('own-typing-test')
      const conv = await createConversation({ tenantId: context.tenant.id })

      const client = await connectAsUser(context.tenant.id, context.user.id)

      client.socket.emit('join_conversation', conv.id)
      await new Promise((resolve) => setTimeout(resolve, 500))

      // Start typing
      client.socket.emit('typing_start', { conversationId: conv.id })

      await new Promise((resolve) => setTimeout(resolve, 500))

      // Should not receive own typing event (socket.to() excludes sender)
      expect(client.getEvents('typing_start')).toHaveLength(0)
    })
  })

  describe('User-Specific Events', () => {
    it('should emit to specific user room', async () => {
      const context1 = await createTenantContext('user-specific-1')
      const context2 = await createTenantContext('user-specific-2')

      const client1 = await connectAsUser(context1.tenant.id, context1.user.id)
      const client2 = await connectAsUser(context2.tenant.id, context2.user.id)

      // Emit to user1 only - use tenant-prefixed room format
      ;(app as any).io.to(`${context1.tenant.id}:user:${context1.user.id}`).emit('notification', {
        message: 'Direct notification to user1',
      })

      // Wait for client1 to receive the event
      await waitForCondition(() => client1.getEvents('notification').length >= 1)

      // Only user1 should receive
      expect(client1.getEvents('notification')).toHaveLength(1)
      expect(client2.getEvents('notification')).toHaveLength(0)
    })

    it('should support internal messages to specific user', async () => {
      const context = await createTenantContext('internal-msg-test')

      // Create second user in same tenant
      const user2 = await createUser({ email: 'user2-internal@test.com' })
      const prisma = getPrismaClient()
      await prisma.tenantUser.create({
        data: {
          tenantId: context.tenant.id,
          userId: user2.id,
          roleId: context.role.id,
          isOwner: false,
        },
      })

      const client1 = await connectAsUser(context.tenant.id, context.user.id)
      const client2 = await connectAsUser(context.tenant.id, user2.id)

      // Send internal message to user2 only - use tenant-prefixed room format
      ;(app as any).io.to(`${context.tenant.id}:user:${user2.id}`).emit('internal_message', {
        from: context.user.id,
        to: user2.id,
        content: 'Private message',
      })

      // Wait for client2 to receive the event
      await waitForCondition(() => client2.getEvents('internal_message').length >= 1)

      // Only user2 should receive
      expect(client1.getEvents('internal_message')).toHaveLength(0)
      expect(client2.getEvents('internal_message')).toHaveLength(1)
      expect(client2.getEvents('internal_message')[0].content).toBe('Private message')
    })
  })

  describe('Team Channel Events', () => {
    it('should join channel room', async () => {
      const context = await createTenantContext('channel-join-test')
      const client = await connectAsUser(context.tenant.id, context.user.id)

      // Join channel room
      client.socket.emit('join_channel', 'channel-123')

      // Wait for join to complete
      await new Promise((resolve) => setTimeout(resolve, 500))

      // Emit to channel room - use tenant-prefixed room format
      ;(app as any).io.to(`${context.tenant.id}:channel:channel-123`).emit('channel:message', {
        channelId: 'channel-123',
        message: { content: 'Team message' },
      })

      const event = await client.waitForEvent('channel:message', 2000)
      expect(event.channelId).toBe('channel-123')
      expect(event.message.content).toBe('Team message')
    })

    it('should leave channel room', async () => {
      const context = await createTenantContext('channel-leave-test')
      const client = await connectAsUser(context.tenant.id, context.user.id)

      // Join then leave
      client.socket.emit('join_channel', 'channel-456')
      await new Promise((resolve) => setTimeout(resolve, 500))
      client.socket.emit('leave_channel', 'channel-456')
      await new Promise((resolve) => setTimeout(resolve, 500))

      // Emit to channel room
      ;(app as any).io.to('channel:channel-456').emit('channel:message', {
        channelId: 'channel-456',
        message: { content: 'Should not receive' },
      })

      await new Promise((resolve) => setTimeout(resolve, 500))

      // Should not receive event after leaving
      expect(client.getEvents('channel:message')).toHaveLength(0)
    })

    it('should broadcast channel typing indicators', async () => {
      const context = await createTenantContext('channel-typing-test')

      // Create two users
      const user2 = await createUser({ email: 'user2-channel@test.com' })
      const prisma = getPrismaClient()
      await prisma.tenantUser.create({
        data: {
          tenantId: context.tenant.id,
          userId: user2.id,
          roleId: context.role.id,
          isOwner: false,
        },
      })

      const client1 = await connectAsUser(context.tenant.id, context.user.id)
      const client2 = await connectAsUser(context.tenant.id, user2.id)

      // Both join channel
      client1.socket.emit('join_channel', 'channel-789')
      client2.socket.emit('join_channel', 'channel-789')
      await new Promise((resolve) => setTimeout(resolve, 500))

      // User1 starts typing
      client1.socket.emit('channel_typing_start', { channelId: 'channel-789' })

      // User2 should receive typing indicator
      const event = await client2.waitForEvent('channel_typing_start', 2000)
      expect(event.channelId).toBe('channel-789')
      expect(event.userId).toBe(context.user.id)
    })

    it('should broadcast channel typing stop', async () => {
      const context = await createTenantContext('channel-typing-stop-test')

      // Create two users
      const user2 = await createUser({ email: 'user2-channel-stop@test.com' })
      const prisma = getPrismaClient()
      await prisma.tenantUser.create({
        data: {
          tenantId: context.tenant.id,
          userId: user2.id,
          roleId: context.role.id,
          isOwner: false,
        },
      })

      const client1 = await connectAsUser(context.tenant.id, context.user.id)
      const client2 = await connectAsUser(context.tenant.id, user2.id)

      // Both join channel
      client1.socket.emit('join_channel', 'channel-999')
      client2.socket.emit('join_channel', 'channel-999')
      await new Promise((resolve) => setTimeout(resolve, 500))

      // User1 stops typing
      client1.socket.emit('channel_typing_stop', { channelId: 'channel-999' })

      // User2 should receive stop indicator
      const event = await client2.waitForEvent('channel_typing_stop', 2000)
      expect(event.channelId).toBe('channel-999')
      expect(event.userId).toBe(context.user.id)
    })

    it('should not receive own channel typing indicators', async () => {
      const context = await createTenantContext('own-channel-typing-test')
      const client = await connectAsUser(context.tenant.id, context.user.id)

      client.socket.emit('join_channel', 'channel-solo')
      await new Promise((resolve) => setTimeout(resolve, 500))

      // Start typing
      client.socket.emit('channel_typing_start', { channelId: 'channel-solo' })

      await new Promise((resolve) => setTimeout(resolve, 500))

      // Should not receive own typing event (socket.to() excludes sender)
      expect(client.getEvents('channel_typing_start')).toHaveLength(0)
    })
  })
})
