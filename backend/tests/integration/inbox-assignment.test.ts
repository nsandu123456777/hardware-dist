/**
 * Inbox Assignment Integration Tests
 *
 * Tests the complete assignment flow with real database:
 * - Conversation assignment persistence
 * - Notification creation
 * - Tenant isolation
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { setupTestDatabase, teardownTestDatabase, cleanDatabase, getPrismaClient } from '../helpers/test-database'
import { createTenantContext } from '../helpers/tenant-context'
import { createUser, createConversation, createContact } from '../factories'
import { inboxService } from '../../src/modules/inbox/inbox.service.js'

describe('Inbox Assignment Integration', () => {
  beforeAll(async () => {
    await setupTestDatabase()
  })

  afterAll(async () => {
    await teardownTestDatabase()
  })

  beforeEach(async () => {
    await cleanDatabase()
  })

  describe('Assignment Persistence', () => {
    it('should persist assignment to database', async () => {
      const context = await createTenantContext('assign-test')
      const prisma = getPrismaClient()

      // Create a second user in the same tenant
      const assignee = await createUser({ email: 'assignee@test.com' })
      await prisma.tenantUser.create({
        data: {
          tenantId: context.tenant.id,
          userId: assignee.id,
          roleId: context.role.id,
          isOwner: false,
        },
      })

      // Create conversation
      const conv = await createConversation({
        tenantId: context.tenant.id,
        assignedTo: null, // Start unassigned
      })

      // Update conversation to assign to the new user
      const updated = await inboxService.updateConversation(context.tenant.id, context.user.id, conv.id, {
        assignedTo: assignee.id,
      })

      // Verify assignment in returned object
      expect(updated.assignedTo).toBe(assignee.id)
      expect(updated.assignee?.id).toBe(assignee.id)
      expect(updated.assignee?.email).toBe('assignee@test.com')

      // Verify database record updated
      const persisted = await prisma.conversation.findUnique({
        where: { id: conv.id },
        include: { assignee: true },
      })

      expect(persisted).not.toBeNull()
      expect(persisted?.assignedTo).toBe(assignee.id)
      expect(persisted?.assignee?.id).toBe(assignee.id)
      expect(persisted?.assignee?.email).toBe('assignee@test.com')
    })

    it('should persist unassignment to database', async () => {
      const context = await createTenantContext('unassign-test')
      const prisma = getPrismaClient()

      // Create conversation assigned to current user
      const conv = await createConversation({
        tenantId: context.tenant.id,
        assignedTo: context.user.id,
      })

      // Unassign
      const updated = await inboxService.updateConversation(context.tenant.id, context.user.id, conv.id, {
        assignedTo: null,
      })

      expect(updated.assignedTo).toBeNull()

      // Verify database record updated
      const persisted = await prisma.conversation.findUnique({
        where: { id: conv.id },
      })

      expect(persisted?.assignedTo).toBeNull()
    })

    it('should allow reassignment between users', async () => {
      const context = await createTenantContext('reassign-test')
      const prisma = getPrismaClient()

      // Create two users
      const user1 = await createUser({ email: 'user1@test.com' })
      const user2 = await createUser({ email: 'user2@test.com' })

      await prisma.tenantUser.createMany({
        data: [
          {
            tenantId: context.tenant.id,
            userId: user1.id,
            roleId: context.role.id,
            isOwner: false,
          },
          {
            tenantId: context.tenant.id,
            userId: user2.id,
            roleId: context.role.id,
            isOwner: false,
          },
        ],
      })

      // Create conversation assigned to user1
      const conv = await createConversation({
        tenantId: context.tenant.id,
        assignedTo: user1.id,
      })

      // Reassign to user2
      const updated = await inboxService.updateConversation(context.tenant.id, context.user.id, conv.id, {
        assignedTo: user2.id,
      })

      expect(updated.assignedTo).toBe(user2.id)

      // Verify database shows user2
      const persisted = await prisma.conversation.findUnique({
        where: { id: conv.id },
      })

      expect(persisted?.assignedTo).toBe(user2.id)
    })
  })

  describe('Notification Creation', () => {
    it('should create notification record for assignee', async () => {
      const context = await createTenantContext('notif-test')
      const prisma = getPrismaClient()

      // Create assignee user
      const assignee = await createUser({ email: 'assignee@test.com' })
      await prisma.tenantUser.create({
        data: {
          tenantId: context.tenant.id,
          userId: assignee.id,
          roleId: context.role.id,
          isOwner: false,
        },
      })

      // Create contact for conversation
      const contact = await createContact({
        tenantId: context.tenant.id,
        firstName: 'Jane',
        lastName: 'Customer',
        createdBy: context.user.id,
        ownerId: context.user.id,
      })

      // Create conversation
      const conv = await createConversation({
        tenantId: context.tenant.id,
        contactId: contact.id,
        assignedTo: null,
      })

      // Assign conversation
      await inboxService.updateConversation(context.tenant.id, context.user.id, conv.id, { assignedTo: assignee.id })

      // Query notifications table
      const notifications = await prisma.notification.findMany({
        where: {
          userId: assignee.id,
          type: 'conversation_assigned',
        },
      })

      expect(notifications).toHaveLength(1)
      expect(notifications[0].tenantId).toBe(context.tenant.id)
      expect(notifications[0].userId).toBe(assignee.id)
      expect(notifications[0].title).toBe('Conversation assigned')
      expect(notifications[0].message).toContain('Jane Customer')
      expect(notifications[0].link).toBe(`/inbox?conversationId=${conv.id}`)
      expect(notifications[0].isRead).toBe(false)
    })

    it('should NOT create notification for self-assignment', async () => {
      const context = await createTenantContext('self-assign-test')
      const prisma = getPrismaClient()

      // Create conversation unassigned
      const conv = await createConversation({
        tenantId: context.tenant.id,
        assignedTo: null,
      })

      // Self-assign
      await inboxService.updateConversation(context.tenant.id, context.user.id, conv.id, {
        assignedTo: context.user.id,
      })

      // Verify NO notification created
      const notifications = await prisma.notification.findMany({
        where: {
          userId: context.user.id,
          type: 'conversation_assigned',
        },
      })

      expect(notifications).toHaveLength(0)
    })

    it('should NOT create notification when unassigning', async () => {
      const context = await createTenantContext('unassign-notif-test')
      const prisma = getPrismaClient()

      // Create assignee
      const assignee = await createUser({ email: 'assignee@test.com' })
      await prisma.tenantUser.create({
        data: {
          tenantId: context.tenant.id,
          userId: assignee.id,
          roleId: context.role.id,
          isOwner: false,
        },
      })

      // Create conversation assigned
      const conv = await createConversation({
        tenantId: context.tenant.id,
        assignedTo: assignee.id,
      })

      // Unassign
      await inboxService.updateConversation(context.tenant.id, context.user.id, conv.id, { assignedTo: null })

      // Verify NO new notification (unassignment doesn't notify)
      const notifications = await prisma.notification.findMany({
        where: {
          type: 'conversation_assigned',
        },
      })

      expect(notifications).toHaveLength(0)
    })
  })

  describe('Tenant Isolation', () => {
    it('should only allow updating conversations within tenant', async () => {
      const context1 = await createTenantContext('tenant-x')
      const context2 = await createTenantContext('tenant-y')

      // Create conversation in tenant X
      const convX = await createConversation({
        tenantId: context1.tenant.id,
        assignedTo: null,
      })

      // Try to update using tenant Y's credentials
      await expect(
        inboxService.updateConversation(
          context2.tenant.id, // Wrong tenant ID
          context2.user.id,
          convX.id,
          { assignedTo: context2.user.id }
        )
      ).rejects.toThrow('Conversation not found')
    })

    it('should create notification in correct tenant', async () => {
      const context1 = await createTenantContext('tenant-a')
      const prisma = getPrismaClient()

      // Create assignee in tenant1
      const assignee = await createUser({ email: 'assignee@tenant-a.com' })
      await prisma.tenantUser.create({
        data: {
          tenantId: context1.tenant.id,
          userId: assignee.id,
          roleId: context1.role.id,
          isOwner: false,
        },
      })

      // Create conversation in tenant1
      const conv = await createConversation({
        tenantId: context1.tenant.id,
        assignedTo: null,
      })

      // Assign conversation
      await inboxService.updateConversation(context1.tenant.id, context1.user.id, conv.id, { assignedTo: assignee.id })

      // Verify notification is in tenant1
      const notifications = await prisma.notification.findMany({
        where: {
          userId: assignee.id,
          type: 'conversation_assigned',
        },
      })

      expect(notifications).toHaveLength(1)
      expect(notifications[0].tenantId).toBe(context1.tenant.id)
    })
  })
})
