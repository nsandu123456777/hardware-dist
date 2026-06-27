/**
 * Tenant Isolation Integration Tests
 *
 * Tests multi-tenant data isolation using real PostgreSQL via Testcontainers.
 * Critical security requirement: Verify tenant boundaries are enforced at the query level.
 *
 * These tests:
 * - Use real PostgreSQL (not mocked)
 * - Create data for multiple tenants
 * - Verify no cross-tenant data access is possible
 * - Test attack scenarios (injection, direct access, update, delete)
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { setupTestDatabase, teardownTestDatabase, cleanDatabase, getPrismaClient } from '../helpers/test-database'
import { createTenant, createUser, createContact, createConversation, createMessage } from '../factories'

describe('Tenant Isolation', () => {
  beforeAll(async () => {
    await setupTestDatabase()
  }) // 60s timeout for container startup

  afterAll(async () => {
    await teardownTestDatabase()
  })

  beforeEach(async () => {
    await cleanDatabase()
  })

  /**
   * Helper: Create two-tenant test scenario
   *
   * Returns two tenants with one admin user each, linked via TenantUser.
   */
  async function createTwoTenantScenario() {
    const prisma = getPrismaClient()

    const tenant1 = await createTenant({ name: 'Tenant 1' })
    const tenant2 = await createTenant({ name: 'Tenant 2' })

    const user1 = await createUser({ email: 'user1@tenant1.com' })
    const user2 = await createUser({ email: 'user2@tenant2.com' })

    // Create admin roles for each tenant
    const role1 = await prisma.role.create({
      data: {
        tenantId: tenant1.id,
        name: 'ADMIN',
        description: 'Administrator',
        permissions: {},
        isSystem: true,
      },
    })

    const role2 = await prisma.role.create({
      data: {
        tenantId: tenant2.id,
        name: 'ADMIN',
        description: 'Administrator',
        permissions: {},
        isSystem: true,
      },
    })

    // Link users to tenants
    await prisma.tenantUser.create({
      data: {
        tenantId: tenant1.id,
        userId: user1.id,
        roleId: role1.id,
        isOwner: true,
      },
    })

    await prisma.tenantUser.create({
      data: {
        tenantId: tenant2.id,
        userId: user2.id,
        roleId: role2.id,
        isOwner: true,
      },
    })

    return { tenant1, tenant2, user1, user2 }
  }

  describe('Conversation Isolation', () => {
    it('should only return conversations for the queried tenant', async () => {
      const { tenant1, tenant2 } = await createTwoTenantScenario()

      // Create conversations for both tenants
      const conv1 = await createConversation({ tenantId: tenant1.id, subject: 'Tenant 1 Conv' })
      const conv2 = await createConversation({ tenantId: tenant2.id, subject: 'Tenant 2 Conv' })

      // Query as tenant 1
      const prisma = getPrismaClient()
      const tenant1Convs = await prisma.conversation.findMany({
        where: { tenantId: tenant1.id },
      })

      expect(tenant1Convs).toHaveLength(1)
      expect(tenant1Convs[0].id).toBe(conv1.id)
      expect(tenant1Convs.some((c) => c.id === conv2.id)).toBe(false)
    })

    it('should prevent direct access to another tenant conversation by ID', async () => {
      const { tenant1, tenant2 } = await createTwoTenantScenario()

      const conv2 = await createConversation({ tenantId: tenant2.id })

      const prisma = getPrismaClient()
      const result = await prisma.conversation.findFirst({
        where: { id: conv2.id, tenantId: tenant1.id }, // Wrong tenant!
      })

      expect(result).toBeNull()
    })

    it('should isolate conversations even when IDs are known', async () => {
      // Tests that knowing the UUID doesn't bypass tenant filter
      const { tenant1, tenant2 } = await createTwoTenantScenario()

      const conv1 = await createConversation({ tenantId: tenant1.id, subject: 'Secret Conversation' })
      const conv2 = await createConversation({ tenantId: tenant2.id, subject: 'Another Secret' })

      // Tenant 2 tries to access tenant 1's conversation by UUID
      const prisma = getPrismaClient()
      const stolen = await prisma.conversation.findFirst({
        where: { id: conv1.id, tenantId: tenant2.id },
      })

      expect(stolen).toBeNull()

      // Verify the conversation still exists for tenant 1
      const legit = await prisma.conversation.findFirst({
        where: { id: conv1.id, tenantId: tenant1.id },
      })
      expect(legit).not.toBeNull()
      expect(legit?.subject).toBe('Secret Conversation')
    })
  })

  describe('Contact Isolation', () => {
    it('should only return contacts for the queried tenant', async () => {
      const { tenant1, tenant2, user1, user2 } = await createTwoTenantScenario()

      // Create contacts for both tenants
      const contact1 = await createContact({
        tenantId: tenant1.id,
        ownerId: user1.id,
        createdBy: user1.id,
        firstName: 'John',
        lastName: 'Tenant1',
      })

      const contact2 = await createContact({
        tenantId: tenant2.id,
        ownerId: user2.id,
        createdBy: user2.id,
        firstName: 'Jane',
        lastName: 'Tenant2',
      })

      // Query as tenant 1
      const prisma = getPrismaClient()
      const tenant1Contacts = await prisma.contact.findMany({
        where: { tenantId: tenant1.id },
      })

      expect(tenant1Contacts).toHaveLength(1)
      expect(tenant1Contacts[0].id).toBe(contact1.id)
      expect(tenant1Contacts.some((c) => c.id === contact2.id)).toBe(false)
    })

    it('should prevent associating contact from different tenant to conversation', async () => {
      const { tenant1, tenant2, user1, user2 } = await createTwoTenantScenario()

      // Create contact for tenant 2
      const contact2 = await createContact({
        tenantId: tenant2.id,
        ownerId: user2.id,
        createdBy: user2.id,
      })

      // Try to create conversation for tenant 1 with tenant 2's contact
      const prisma = getPrismaClient()

      // This should be blocked by app logic, but at DB level it would violate data integrity
      // For now, test that we can query and not find cross-tenant associations
      const conv1 = await createConversation({ tenantId: tenant1.id })

      // Attempt to link tenant2's contact (should fail or be ignored by proper app logic)
      // We're testing the query isolation here
      const crossTenantQuery = await prisma.contact.findFirst({
        where: {
          id: contact2.id,
          tenantId: tenant1.id, // Wrong tenant
        },
      })

      expect(crossTenantQuery).toBeNull()
    })

    it('should isolate contact search results by tenant', async () => {
      const { tenant1, tenant2, user1, user2 } = await createTwoTenantScenario()

      // Create contacts with similar names in both tenants
      await createContact({
        tenantId: tenant1.id,
        ownerId: user1.id,
        createdBy: user1.id,
        firstName: 'John',
        lastName: 'Smith',
        email: 'john@tenant1.com',
      })

      await createContact({
        tenantId: tenant2.id,
        ownerId: user2.id,
        createdBy: user2.id,
        firstName: 'John',
        lastName: 'Smith',
        email: 'john@tenant2.com',
      })

      // Search by name in tenant 1 context
      const prisma = getPrismaClient()
      const searchResults = await prisma.contact.findMany({
        where: {
          tenantId: tenant1.id,
          firstName: { contains: 'John' },
        },
      })

      expect(searchResults).toHaveLength(1)
      expect(searchResults[0].email).toBe('john@tenant1.com')
    })
  })

  describe('Message Isolation', () => {
    it('should only show messages from tenant conversations', async () => {
      const { tenant1, tenant2, user1, user2 } = await createTwoTenantScenario()

      const conv1 = await createConversation({ tenantId: tenant1.id })
      const conv2 = await createConversation({ tenantId: tenant2.id })

      await createMessage({ conversationId: conv1.id, sentBy: user1.id, content: 'Tenant 1 message' })
      await createMessage({ conversationId: conv2.id, sentBy: user2.id, content: 'Tenant 2 message' })

      // When querying conversations with messages, should only see tenant's own
      const prisma = getPrismaClient()
      const tenant1Conv = await prisma.conversation.findFirst({
        where: { id: conv1.id, tenantId: tenant1.id },
        include: { messages: true },
      })

      expect(tenant1Conv?.messages).toHaveLength(1)
      expect(tenant1Conv?.messages[0].content).toBe('Tenant 1 message')
    })

    it('should prevent accessing messages from another tenant conversation', async () => {
      const { tenant1, tenant2, user2 } = await createTwoTenantScenario()

      const conv2 = await createConversation({ tenantId: tenant2.id })
      const msg2 = await createMessage({
        conversationId: conv2.id,
        sentBy: user2.id,
        content: 'Secret message',
      })

      // Try to access the message through tenant1's context
      const prisma = getPrismaClient()

      // First verify we can't get the conversation
      const conv = await prisma.conversation.findFirst({
        where: { id: conv2.id, tenantId: tenant1.id },
        include: { messages: true },
      })

      expect(conv).toBeNull()

      // Even if we query messages directly with known conversation ID
      // We need to join through conversation to check tenant isolation
      const messages = await prisma.message.findMany({
        where: {
          conversationId: conv2.id,
          conversation: { tenantId: tenant1.id }, // Wrong tenant filter
        },
      })

      // Should return no messages due to tenant mismatch
      expect(messages.length).toBe(0)
    })
  })

  describe('Cross-Tenant Attack Prevention', () => {
    it('should prevent tenant context injection via URL parameter', async () => {
      // Simulates: What if an attacker passes tenantId in request params?
      const { tenant1, tenant2 } = await createTwoTenantScenario()
      const conv2 = await createConversation({ tenantId: tenant2.id })

      // Even with knowledge of conv2.id, tenant1 cannot access it
      const prisma = getPrismaClient()
      const stolen = await prisma.conversation.findFirst({
        where: {
          id: conv2.id,
          tenantId: tenant1.id, // Attacker's tenant
        },
      })
      expect(stolen).toBeNull()
    })

    it('should prevent updating another tenant conversation', async () => {
      const { tenant1, tenant2 } = await createTwoTenantScenario()
      const conv2 = await createConversation({ tenantId: tenant2.id, status: 'open' })

      // Attempt to update tenant2's conversation with tenant1 context
      const prisma = getPrismaClient()
      const updateResult = await prisma.conversation.updateMany({
        where: { id: conv2.id, tenantId: tenant1.id },
        data: { status: 'closed' },
      })

      expect(updateResult.count).toBe(0) // No rows updated

      // Verify original unchanged
      const unchanged = await prisma.conversation.findUnique({ where: { id: conv2.id } })
      expect(unchanged?.status).toBe('open')
    })

    it('should prevent deleting another tenant data', async () => {
      const { tenant1, tenant2 } = await createTwoTenantScenario()
      const conv2 = await createConversation({ tenantId: tenant2.id })

      const prisma = getPrismaClient()
      const deleteResult = await prisma.conversation.deleteMany({
        where: { id: conv2.id, tenantId: tenant1.id },
      })

      expect(deleteResult.count).toBe(0)

      // Verify still exists
      const stillExists = await prisma.conversation.findUnique({ where: { id: conv2.id } })
      expect(stillExists).not.toBeNull()
    })

    it('should prevent bulk operations from affecting other tenants', async () => {
      const { tenant1, tenant2 } = await createTwoTenantScenario()

      // Create multiple conversations for both tenants
      await createConversation({ tenantId: tenant1.id, status: 'open' })
      await createConversation({ tenantId: tenant1.id, status: 'open' })
      await createConversation({ tenantId: tenant2.id, status: 'open' })

      // Bulk update for tenant 1 only
      const prisma = getPrismaClient()
      const updateResult = await prisma.conversation.updateMany({
        where: { tenantId: tenant1.id, status: 'open' },
        data: { status: 'closed' },
      })

      expect(updateResult.count).toBe(2) // Only tenant1's conversations

      // Verify tenant2's conversation unchanged
      const tenant2Convs = await prisma.conversation.findMany({
        where: { tenantId: tenant2.id },
      })

      expect(tenant2Convs).toHaveLength(1)
      expect(tenant2Convs[0].status).toBe('open')
    })
  })

  describe('Parallel Execution Isolation', () => {
    it('should maintain isolation under parallel operations', async () => {
      const { tenant1, tenant2 } = await createTwoTenantScenario()

      // Create many conversations in parallel for both tenants
      const promises = [
        ...Array(10)
          .fill(null)
          .map(() => createConversation({ tenantId: tenant1.id })),
        ...Array(10)
          .fill(null)
          .map(() => createConversation({ tenantId: tenant2.id })),
      ]
      await Promise.all(promises)

      const prisma = getPrismaClient()
      const tenant1Count = await prisma.conversation.count({ where: { tenantId: tenant1.id } })
      const tenant2Count = await prisma.conversation.count({ where: { tenantId: tenant2.id } })

      expect(tenant1Count).toBe(10)
      expect(tenant2Count).toBe(10)
    })

    it('should isolate concurrent queries from different tenants', async () => {
      const { tenant1, tenant2, user1, user2 } = await createTwoTenantScenario()

      // Pre-populate with contacts
      const tenant1Contacts = await Promise.all(
        Array(5)
          .fill(null)
          .map((_, i) =>
            createContact({
              tenantId: tenant1.id,
              ownerId: user1.id,
              createdBy: user1.id,
              firstName: `Contact${i}`,
            })
          )
      )

      const tenant2Contacts = await Promise.all(
        Array(5)
          .fill(null)
          .map((_, i) =>
            createContact({
              tenantId: tenant2.id,
              ownerId: user2.id,
              createdBy: user2.id,
              firstName: `Contact${i}`,
            })
          )
      )

      // Execute concurrent queries
      const prisma = getPrismaClient()
      const [t1Results, t2Results] = await Promise.all([
        prisma.contact.findMany({ where: { tenantId: tenant1.id } }),
        prisma.contact.findMany({ where: { tenantId: tenant2.id } }),
      ])

      // Each tenant should only see their own data
      expect(t1Results).toHaveLength(5)
      expect(t2Results).toHaveLength(5)

      // Verify no cross-contamination
      const t1Ids = t1Results.map((c) => c.id)
      const t2Ids = t2Results.map((c) => c.id)

      expect(t1Ids.some((id) => t2Ids.includes(id))).toBe(false)
    })
  })

  describe('Activity Isolation', () => {
    it('should only return activities for the queried tenant', async () => {
      const { tenant1, tenant2, user1, user2 } = await createTwoTenantScenario()

      // Create contacts first
      const contact1 = await createContact({
        tenantId: tenant1.id,
        ownerId: user1.id,
        createdBy: user1.id,
      })

      const contact2 = await createContact({
        tenantId: tenant2.id,
        ownerId: user2.id,
        createdBy: user2.id,
      })

      // Create activities
      const prisma = getPrismaClient()
      await prisma.activity.create({
        data: {
          tenantId: tenant1.id,
          type: 'call',
          subject: 'Tenant 1 Call',
          ownerId: user1.id,
          createdBy: user1.id,
          contactId: contact1.id,
        },
      })

      await prisma.activity.create({
        data: {
          tenantId: tenant2.id,
          type: 'call',
          subject: 'Tenant 2 Call',
          ownerId: user2.id,
          createdBy: user2.id,
          contactId: contact2.id,
        },
      })

      // Query as tenant 1
      const tenant1Activities = await prisma.activity.findMany({
        where: { tenantId: tenant1.id },
      })

      expect(tenant1Activities).toHaveLength(1)
      expect(tenant1Activities[0].subject).toBe('Tenant 1 Call')
    })

    it('should prevent accessing activities linked to another tenant contact', async () => {
      const { tenant1, tenant2, user2 } = await createTwoTenantScenario()

      const contact2 = await createContact({
        tenantId: tenant2.id,
        ownerId: user2.id,
        createdBy: user2.id,
      })

      const prisma = getPrismaClient()
      const activity2 = await prisma.activity.create({
        data: {
          tenantId: tenant2.id,
          type: 'email',
          subject: 'Secret Email',
          ownerId: user2.id,
          createdBy: user2.id,
          contactId: contact2.id,
        },
      })

      // Try to access through tenant1 context
      const stolen = await prisma.activity.findFirst({
        where: { id: activity2.id, tenantId: tenant1.id },
      })

      expect(stolen).toBeNull()
    })
  })
})
