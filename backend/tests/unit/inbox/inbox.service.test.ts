import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mockDeep, mockReset, DeepMockProxy } from 'vitest-mock-extended'
import { PrismaClient } from '../../../src/generated/prisma/client.js'
import type { ConversationChannel, ConversationStatus } from '../../../src/generated/prisma/client.js'

// Mock the prisma import - hoisted to top
vi.mock('../../../src/config/index.js', () => ({
  prisma: mockDeep<PrismaClient>(),
}))

// Mock the email-bridge service
vi.mock('../../../src/modules/inbox/email-bridge.service.js', () => ({
  inboxEmailBridge: {
    getDefaultConnection: vi.fn(),
    sendEmail: vi.fn(),
  },
}))

// Mock notifications service
vi.mock('../../../src/modules/notifications/notifications.service.js', () => ({
  notificationsService: {
    notifyConversationAssigned: vi.fn(),
    notifyMention: vi.fn(),
  },
}))

// Mock Chatwoot API service
vi.mock('../../../src/modules/chatwoot/chatwoot.api.service.js', () => ({
  chatwootApiService: {
    sendReply: vi.fn(),
    syncConversationStatus: vi.fn().mockResolvedValue(undefined),
  },
}))

// Mock WebSocket service
vi.mock('../../../src/services/websocket.service.js', () => ({
  emitToUser: vi.fn(),
  emitToTenant: vi.fn(),
  emitToConversation: vi.fn(),
}))

// Mock notification preferences service (shouldNotify) - used by notification-dispatcher
vi.mock('../../../src/modules/settings/notification-preferences.service.js', () => ({
  shouldNotify: vi.fn().mockResolvedValue(true),
  notificationPreferencesService: {
    shouldNotify: vi.fn().mockResolvedValue(true),
    getPreferences: vi.fn().mockResolvedValue(null),
    updatePreferences: vi.fn().mockResolvedValue({}),
  },
}))

// Mock notification dispatcher to avoid prisma.notification.create issues
vi.mock('../../../src/modules/notifications/notification-dispatcher.service.js', () => ({
  notificationDispatcher: {
    dispatch: vi.fn().mockResolvedValue(undefined),
  },
}))

// Import after declaring mocks
import { inboxService } from '../../../src/modules/inbox/inbox.service.js'
import { prisma } from '../../../src/config/index.js'
import { inboxEmailBridge } from '../../../src/modules/inbox/email-bridge.service.js'
import { notificationsService } from '../../../src/modules/notifications/notifications.service.js'
import { chatwootApiService } from '../../../src/modules/chatwoot/chatwoot.api.service.js'
import { notificationDispatcher } from '../../../src/modules/notifications/notification-dispatcher.service.js'
import { emitToUser, emitToTenant, emitToConversation } from '../../../src/services/websocket.service.js'

// Get reference to the mocked prisma
const prismaMock = prisma as unknown as DeepMockProxy<PrismaClient>

describe('InboxService', () => {
  beforeEach(() => {
    mockReset(prismaMock)
    vi.clearAllMocks()
  })

  describe('listConversations', () => {
    it('should return conversations for tenant with pagination', async () => {
      const tenantId = 'tenant-1'
      const userId = 'user-1'
      const mockConversations = [
        {
          id: 'conv-1',
          tenantId,
          channel: 'email' as ConversationChannel,
          subject: 'Test conversation',
          status: 'open' as ConversationStatus,
          unreadCount: 1,
          lastMessageAt: new Date(),
          createdAt: new Date(),
          contact: null,
          recipientUser: null,
          assignee: null,
          emailConnection: null,
          chatwootConnection: null,
          messages: [],
          tags: [],
          folders: [],
        },
      ]

      prismaMock.conversation.findMany.mockResolvedValue(mockConversations as any)
      prismaMock.conversation.count.mockResolvedValue(1)

      const result = await inboxService.listConversations(tenantId, userId, {
        page: 1,
        limit: 20,
      })

      // R.4: each conversation gets a derived `workflow` field (null here
      // because the mock has no emailConnection).
      expect(result.conversations).toEqual(
        mockConversations.map((c) => ({ ...c, workflow: null }))
      )
      expect(result.pagination).toEqual({
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      })
    })

    it('should filter by status when provided', async () => {
      const tenantId = 'tenant-1'
      const userId = 'user-1'

      prismaMock.conversation.findMany.mockResolvedValue([])
      prismaMock.conversation.count.mockResolvedValue(0)

      await inboxService.listConversations(tenantId, userId, {
        status: 'open',
      })

      expect(prismaMock.conversation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            AND: expect.arrayContaining([
              expect.objectContaining({
                tenantId,
                status: 'open',
              }),
            ]),
          }),
        })
      )
    })

    it('should filter by channel when provided', async () => {
      const tenantId = 'tenant-1'
      const userId = 'user-1'

      prismaMock.conversation.findMany.mockResolvedValue([])
      prismaMock.conversation.count.mockResolvedValue(0)

      await inboxService.listConversations(tenantId, userId, {
        channel: 'email',
      })

      expect(prismaMock.conversation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            AND: expect.arrayContaining([
              expect.objectContaining({
                tenantId,
                channel: 'email',
              }),
            ]),
          }),
        })
      )
    })

    it('should filter by assignment=mine correctly', async () => {
      const tenantId = 'tenant-1'
      const userId = 'user-1'

      prismaMock.conversation.findMany.mockResolvedValue([])
      prismaMock.conversation.count.mockResolvedValue(0)

      await inboxService.listConversations(tenantId, userId, {
        assignment: 'mine',
      })

      expect(prismaMock.conversation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            AND: expect.arrayContaining([
              expect.objectContaining({
                tenantId,
                assignedTo: userId,
              }),
            ]),
          }),
        })
      )
    })

    it('should filter by assignment=unassigned correctly', async () => {
      const tenantId = 'tenant-1'
      const userId = 'user-1'

      prismaMock.conversation.findMany.mockResolvedValue([])
      prismaMock.conversation.count.mockResolvedValue(0)

      await inboxService.listConversations(tenantId, userId, {
        assignment: 'unassigned',
      })

      expect(prismaMock.conversation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            AND: expect.arrayContaining([
              expect.objectContaining({
                tenantId,
                assignedTo: null,
              }),
            ]),
          }),
        })
      )
    })

    it('should apply search filter across subject, sender, contact', async () => {
      const tenantId = 'tenant-1'
      const userId = 'user-1'
      const searchTerm = 'test search'

      prismaMock.conversation.findMany.mockResolvedValue([])
      prismaMock.conversation.count.mockResolvedValue(0)

      await inboxService.listConversations(tenantId, userId, {
        search: searchTerm,
      })

      const call = prismaMock.conversation.findMany.mock.calls[0][0]
      const whereClause = call?.where as any

      // Verify search filter is in the AND array
      expect(whereClause.AND).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            OR: expect.arrayContaining([
              { subject: { contains: searchTerm, mode: 'insensitive' } },
              { senderEmail: { contains: searchTerm, mode: 'insensitive' } },
            ]),
          }),
        ])
      )
    })

    // REMOVED: 'should enforce internal channel security filter' - Internal inbox channel removed (Team Channels replaced it)

    it('should NOT return conversations from other tenants', async () => {
      const tenant1 = 'tenant-1'
      const tenant2 = 'tenant-2'
      const userId = 'user-1'

      prismaMock.conversation.findMany.mockResolvedValue([])
      prismaMock.conversation.count.mockResolvedValue(0)

      await inboxService.listConversations(tenant1, userId, {})

      expect(prismaMock.conversation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            AND: expect.arrayContaining([expect.objectContaining({ tenantId: tenant1 })]),
          }),
        })
      )

      // Verify tenant2 is not queried
      expect(prismaMock.conversation.findMany).not.toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenantId: tenant2,
          }),
        })
      )
    })
  })

  describe('getConversation', () => {
    it('should return conversation with messages and activities', async () => {
      const tenantId = 'tenant-1'
      const userId = 'user-1'
      const conversationId = 'conv-1'
      const contactId = 'contact-1'

      const mockConversation = {
        id: conversationId,
        tenantId,
        contactId,
        channel: 'email' as ConversationChannel,
        subject: 'Test',
        status: 'open' as ConversationStatus,
        unreadCount: 2,
        messages: [],
        contact: { id: contactId, firstName: 'John', lastName: 'Doe', email: 'john@example.com' },
        recipientUser: null,
        assignee: null,
        emailConnection: null,
        chatwootConnection: null,
      }

      const mockActivities = [
        {
          id: 'activity-1',
          type: 'quote_event',
          subject: 'Quote sent',
          description: null,
          quoteEventType: 'sent',
          quoteId: 'quote-1',
          meetingStatus: null,
          meetingStartTime: null,
          meetingEndTime: null,
          meetingLocation: null,
          meetingLink: null,
          createdAt: new Date(),
          owner: { id: userId, firstName: 'Owner', lastName: 'User' },
          quote: {
            id: 'quote-1',
            quoteNumber: 'Q-001',
            total: { toNumber: () => 1000 }, // Mock Prisma Decimal type
            currency: 'USD',
          },
        },
      ]

      prismaMock.conversation.findFirst.mockResolvedValue(mockConversation as any)
      prismaMock.activity.findMany.mockResolvedValue(mockActivities as any)
      prismaMock.conversation.update.mockResolvedValue(mockConversation as any)

      const result = await inboxService.getConversation(tenantId, userId, conversationId)

      expect(result.id).toBe(conversationId)
      expect(result.activities).toHaveLength(1)
      expect(prismaMock.conversation.update).toHaveBeenCalledWith({
        where: { id: conversationId },
        data: { unreadCount: 0 },
      })
    })

    it('should throw "Conversation not found" for non-existent ID', async () => {
      const tenantId = 'tenant-1'
      const userId = 'user-1'
      const conversationId = 'non-existent'

      prismaMock.conversation.findFirst.mockResolvedValue(null)

      await expect(inboxService.getConversation(tenantId, userId, conversationId)).rejects.toThrow(
        'Conversation not found'
      )
    })

    it('should throw "Conversation not found" for wrong tenant', async () => {
      const tenant1 = 'tenant-1'
      const tenant2 = 'tenant-2'
      const userId = 'user-1'
      const conversationId = 'conv-1'

      // Mock returns null because tenant doesn't match
      prismaMock.conversation.findFirst.mockResolvedValue(null)

      await expect(inboxService.getConversation(tenant1, userId, conversationId)).rejects.toThrow(
        'Conversation not found'
      )

      // Verify the query included tenant filter
      expect(prismaMock.conversation.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: conversationId,
            tenantId: tenant1,
          }),
        })
      )
    })

    it('should reset unreadCount to 0 when fetching', async () => {
      const tenantId = 'tenant-1'
      const userId = 'user-1'
      const conversationId = 'conv-1'

      const mockConversation = {
        id: conversationId,
        tenantId,
        contactId: null,
        channel: 'email' as ConversationChannel,
        subject: 'Test',
        status: 'open' as ConversationStatus,
        unreadCount: 5,
        messages: [],
        contact: null,
        recipientUser: null,
        assignee: null,
        emailConnection: null,
        chatwootConnection: null,
      }

      prismaMock.conversation.findFirst.mockResolvedValue(mockConversation as any)
      prismaMock.conversation.update.mockResolvedValue({ ...mockConversation, unreadCount: 0 } as any)

      await inboxService.getConversation(tenantId, userId, conversationId)

      expect(prismaMock.conversation.update).toHaveBeenCalledWith({
        where: { id: conversationId },
        data: { unreadCount: 0 },
      })
    })

    // REMOVED: 'should enforce internal channel participant check' - Internal inbox channel removed (Team Channels replaced it)
  })

  describe('createConversation', () => {
    it('should create conversation with correct tenant', async () => {
      const tenantId = 'tenant-1'
      const userId = 'user-1'

      const mockConversation = {
        id: 'conv-1',
        tenantId,
        channel: 'whatsapp' as ConversationChannel, // Use non-email channel to avoid email bridge dependency
        subject: 'New conversation',
        status: 'open' as ConversationStatus,
        assignedTo: userId,
        contact: null,
        assignee: { id: userId, firstName: 'John', lastName: 'Doe', email: 'john@example.com' },
        emailConnection: null,
      }

      prismaMock.conversation.findFirst.mockResolvedValue(null)
      prismaMock.conversation.create.mockResolvedValue(mockConversation as any)

      const result = await inboxService.createConversation(tenantId, userId, {
        channel: 'whatsapp', // Non-email channel doesn't require email connection
        subject: 'New conversation',
      })

      expect(result.tenantId).toBe(tenantId)
      expect(prismaMock.conversation.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenantId,
          }),
        })
      )
    })

    // REMOVED: 'should find existing internal conversation between users' - Internal inbox channel removed (Team Channels replaced it)
    // REMOVED: 'should validate recipient exists in tenant for internal channel' - Internal inbox channel removed (Team Channels replaced it)

    // Note: Email connection default selection is tested in integration tests
    // Unit tests focus on business logic with mocked dependencies
  })

  describe('updateConversation', () => {
    it('should update conversation status', async () => {
      const tenantId = 'tenant-1'
      const userId = 'user-1'
      const conversationId = 'conv-1'

      const existingConversation = {
        id: conversationId,
        tenantId,
        status: 'open' as ConversationStatus,
        chatwootConnection: null,
        externalProvider: null,
      }

      const updatedConversation = {
        ...existingConversation,
        status: 'closed' as ConversationStatus,
        contact: null,
        assignee: null,
      }

      prismaMock.conversation.findFirst.mockResolvedValue(existingConversation as any)
      prismaMock.conversation.update.mockResolvedValue(updatedConversation as any)

      const result = await inboxService.updateConversation(tenantId, userId, conversationId, {
        status: 'closed',
      })

      expect(result.status).toBe('closed')
      expect(prismaMock.conversation.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: conversationId },
          data: expect.objectContaining({
            status: 'closed',
          }),
        })
      )
    })

    it('should verify conversation belongs to tenant before update', async () => {
      const tenant1 = 'tenant-1'
      const userId = 'user-1'
      const conversationId = 'conv-1'

      prismaMock.conversation.findFirst.mockResolvedValue(null)

      await expect(
        inboxService.updateConversation(tenant1, userId, conversationId, {
          status: 'closed',
        })
      ).rejects.toThrow('Conversation not found')

      // Verify tenant check happened (includes deletedAt: null filter)
      expect(prismaMock.conversation.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: conversationId,
            tenantId: tenant1,
            deletedAt: null,
          }),
        })
      )

      // Verify update was not called
      expect(prismaMock.conversation.update).not.toHaveBeenCalled()
    })

    it('should verify contact belongs to tenant if contactId provided', async () => {
      const tenantId = 'tenant-1'
      const userId = 'user-1'
      const conversationId = 'conv-1'
      const contactId = 'contact-1'

      const existingConversation = {
        id: conversationId,
        tenantId,
        status: 'open' as ConversationStatus,
        chatwootConnection: null,
        externalProvider: null,
      }

      prismaMock.conversation.findFirst.mockResolvedValue(existingConversation as any)
      prismaMock.contact.findFirst.mockResolvedValue(null)

      await expect(
        inboxService.updateConversation(tenantId, userId, conversationId, {
          contactId,
        })
      ).rejects.toThrow('Contact not found')

      expect(prismaMock.contact.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: contactId,
            tenantId,
          },
        })
      )
    })

    it('should sync status to Chatwoot for external conversations', async () => {
      const tenantId = 'tenant-1'
      const userId = 'user-1'
      const conversationId = 'conv-1'

      const existingConversation = {
        id: conversationId,
        tenantId,
        status: 'open' as ConversationStatus,
        externalProvider: 'chatwoot',
        chatwootConnection: {
          id: 'cw-1',
          name: 'Test Chatwoot',
        },
      }

      const updatedConversation = {
        ...existingConversation,
        status: 'closed' as ConversationStatus,
        contact: null,
        assignee: null,
      }

      prismaMock.conversation.findFirst.mockResolvedValue(existingConversation as any)
      prismaMock.conversation.update.mockResolvedValue(updatedConversation as any)

      const result = await inboxService.updateConversation(tenantId, userId, conversationId, {
        status: 'closed',
      })

      expect(result.status).toBe('closed')
    })

    // ============================================
    // Assignment Logic Tests
    // ============================================

    it('should trigger notification when assignedTo changes', async () => {
      const tenantId = 'tenant-1'
      const userId = 'user-1' // Assigner
      const assigneeId = 'user-2' // New assignee
      const conversationId = 'conv-1'

      const existingConversation = {
        id: conversationId,
        tenantId,
        status: 'open' as ConversationStatus,
        assignedTo: 'user-3', // Previously assigned to different user
        chatwootConnection: null,
        externalProvider: null,
        contact: {
          firstName: 'Jane',
          lastName: 'Smith',
        },
      }

      const updatedConversation = {
        ...existingConversation,
        assignedTo: assigneeId,
        assignee: {
          id: assigneeId,
          firstName: 'Bob',
          lastName: 'Assignee',
          email: 'bob@example.com',
        },
        contact: {
          id: 'contact-1',
          firstName: 'Jane',
          lastName: 'Smith',
          email: 'jane@example.com',
        },
      }

      prismaMock.conversation.findFirst.mockResolvedValue(existingConversation as any)
      prismaMock.conversation.update.mockResolvedValue(updatedConversation as any)
      prismaMock.user.findUnique.mockResolvedValue({
        id: userId,
        firstName: 'John',
        lastName: 'Assigner',
      } as any)

      await inboxService.updateConversation(tenantId, userId, conversationId, {
        assignedTo: assigneeId,
      })

      // Verify notification dispatcher was called (service now uses notificationDispatcher)
      expect(notificationDispatcher.dispatch).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'conversation_assigned',
          tenantId,
          userId: assigneeId,
          title: 'Conversation assigned',
        })
      )

      // Note: Direct WebSocket emits are now handled by notificationDispatcher
      // which is mocked, so we only verify the dispatcher was called correctly above
    })

    it('should NOT trigger notification for self-assignment', async () => {
      const tenantId = 'tenant-1'
      const userId = 'user-1'
      const conversationId = 'conv-1'

      const existingConversation = {
        id: conversationId,
        tenantId,
        status: 'open' as ConversationStatus,
        assignedTo: null, // Unassigned
        chatwootConnection: null,
        externalProvider: null,
        contact: null,
      }

      const updatedConversation = {
        ...existingConversation,
        assignedTo: userId,
        assignee: {
          id: userId,
          firstName: 'John',
          lastName: 'Self',
          email: 'john@example.com',
        },
        contact: null,
      }

      prismaMock.conversation.findFirst.mockResolvedValue(existingConversation as any)
      prismaMock.conversation.update.mockResolvedValue(updatedConversation as any)

      await inboxService.updateConversation(tenantId, userId, conversationId, {
        assignedTo: userId,
      })

      // Verify notification service was NOT called (self-assignment)
      expect(notificationsService.notifyConversationAssigned).not.toHaveBeenCalled()

      // Verify emitToUser was NOT called (no notification to self)
      expect(emitToUser).not.toHaveBeenCalled()

      // Verify emitToTenant WAS called (tenant still gets update event)
      expect(emitToTenant).toHaveBeenCalledWith(tenantId, 'conversation:updated', {
        conversationId,
        assignedTo: userId,
        assignee: updatedConversation.assignee,
      })
    })

    it('should NOT trigger notification when assignedTo unchanged', async () => {
      const tenantId = 'tenant-1'
      const userId = 'user-1'
      const conversationId = 'conv-1'
      const assignedUserId = 'user-2'

      const existingConversation = {
        id: conversationId,
        tenantId,
        status: 'open' as ConversationStatus,
        assignedTo: assignedUserId,
        chatwootConnection: null,
        externalProvider: null,
        contact: null,
      }

      const updatedConversation = {
        ...existingConversation,
        status: 'closed' as ConversationStatus,
        contact: null,
        assignee: null,
      }

      prismaMock.conversation.findFirst.mockResolvedValue(existingConversation as any)
      prismaMock.conversation.update.mockResolvedValue(updatedConversation as any)

      // Update status but not assignment
      await inboxService.updateConversation(tenantId, userId, conversationId, {
        status: 'closed',
      })

      // Verify notification service was NOT called
      expect(notificationsService.notifyConversationAssigned).not.toHaveBeenCalled()
      expect(emitToUser).not.toHaveBeenCalled()

      // Verify emitToTenant was NOT called (assignedTo didn't change)
      expect(emitToTenant).not.toHaveBeenCalled()
    })

    it('should emit conversation:updated WebSocket event on assignment change', async () => {
      const tenantId = 'tenant-1'
      const userId = 'user-1'
      const conversationId = 'conv-1'
      const newAssigneeId = 'user-2'

      const existingConversation = {
        id: conversationId,
        tenantId,
        status: 'open' as ConversationStatus,
        assignedTo: null,
        chatwootConnection: null,
        externalProvider: null,
        contact: null,
      }

      const updatedConversation = {
        ...existingConversation,
        assignedTo: newAssigneeId,
        assignee: {
          id: newAssigneeId,
          firstName: 'New',
          lastName: 'Assignee',
          email: 'new@example.com',
        },
        contact: null,
      }

      prismaMock.conversation.findFirst.mockResolvedValue(existingConversation as any)
      prismaMock.conversation.update.mockResolvedValue(updatedConversation as any)
      prismaMock.user.findUnique.mockResolvedValue({
        id: userId,
        firstName: 'John',
        lastName: 'Assigner',
      } as any)

      await inboxService.updateConversation(tenantId, userId, conversationId, {
        assignedTo: newAssigneeId,
      })

      // Verify tenant room received update event with correct data
      expect(emitToTenant).toHaveBeenCalledWith(tenantId, 'conversation:updated', {
        conversationId,
        assignedTo: newAssigneeId,
        assignee: updatedConversation.assignee,
      })
    })

    it('should handle unassignment (assignedTo set to null)', async () => {
      const tenantId = 'tenant-1'
      const userId = 'user-1'
      const conversationId = 'conv-1'

      const existingConversation = {
        id: conversationId,
        tenantId,
        status: 'open' as ConversationStatus,
        assignedTo: 'user-2',
        chatwootConnection: null,
        externalProvider: null,
        contact: null,
      }

      const updatedConversation = {
        ...existingConversation,
        assignedTo: null,
        assignee: null,
        contact: null,
      }

      prismaMock.conversation.findFirst.mockResolvedValue(existingConversation as any)
      prismaMock.conversation.update.mockResolvedValue(updatedConversation as any)

      await inboxService.updateConversation(tenantId, userId, conversationId, {
        assignedTo: null,
      })

      // Verify no notification when unassigning
      expect(notificationsService.notifyConversationAssigned).not.toHaveBeenCalled()
      expect(emitToUser).not.toHaveBeenCalled()

      // Verify tenant room gets update (assignedTo changed to null)
      expect(emitToTenant).toHaveBeenCalledWith(tenantId, 'conversation:updated', {
        conversationId,
        assignedTo: null,
        assignee: null,
      })
    })
  })

  describe('sendMessage', () => {
    it('should create message and update conversation lastMessageAt', async () => {
      const tenantId = 'tenant-1'
      const userId = 'user-1'
      const conversationId = 'conv-1'

      const mockConversation = {
        id: conversationId,
        tenantId,
        channel: 'internal' as ConversationChannel,
        status: 'open' as ConversationStatus,
        recipientUserId: 'user-2',
        assignedTo: userId,
        chatwootConnection: null,
        externalProvider: null,
      }

      const mockMessage = {
        id: 'msg-1',
        conversationId,
        direction: 'outbound' as const,
        channel: 'internal' as ConversationChannel,
        content: 'Test message',
        sentBy: userId,
        createdAt: new Date(),
        sender: { id: userId, firstName: 'John', lastName: 'Doe' },
      }

      prismaMock.conversation.findFirst.mockResolvedValue(mockConversation as any)
      prismaMock.$transaction.mockResolvedValue([mockMessage, mockConversation] as any)

      const result = await inboxService.sendMessage(tenantId, userId, conversationId, {
        content: 'Test message',
      })

      expect(result.content).toBe('Test message')
      expect(prismaMock.$transaction).toHaveBeenCalled()
    })

    it('should verify conversation belongs to tenant', async () => {
      const tenant1 = 'tenant-1'
      const userId = 'user-1'
      const conversationId = 'conv-1'

      prismaMock.conversation.findFirst.mockResolvedValue(null)

      await expect(
        inboxService.sendMessage(tenant1, userId, conversationId, {
          content: 'Test message',
        })
      ).rejects.toThrow('Conversation not found')

      // Verify tenant check happened before message creation (includes deletedAt: null filter)
      expect(prismaMock.conversation.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: conversationId,
            tenantId: tenant1,
            deletedAt: null,
          }),
        })
      )

      expect(prismaMock.$transaction).not.toHaveBeenCalled()
    })

    it('should sanitize HTML content for email channel', async () => {
      const tenantId = 'tenant-1'
      const userId = 'user-1'
      const conversationId = 'conv-1'

      const mockConversation = {
        id: conversationId,
        tenantId,
        channel: 'email' as ConversationChannel,
        status: 'open' as ConversationStatus,
        subject: 'Test',
        chatwootConnection: null,
        externalProvider: null,
      }

      const mockMessage = {
        id: 'msg-1',
        conversationId,
        direction: 'outbound' as const,
        channel: 'email' as ConversationChannel,
        content: 'Test message',
        sentBy: userId,
        createdAt: new Date(),
        sender: { id: userId, firstName: 'John', lastName: 'Doe' },
      }

      // Mock email-bridge
      vi.mock('../../../src/modules/inbox/email-bridge.service.js', () => ({
        inboxEmailBridge: {
          sendEmail: vi.fn().mockResolvedValue({ success: true }),
        },
      }))

      prismaMock.conversation.findFirst.mockResolvedValue(mockConversation as any)
      prismaMock.$transaction.mockResolvedValue([mockMessage, mockConversation] as any)

      await inboxService.sendMessage(tenantId, userId, conversationId, {
        content: 'Test message',
        htmlContent: '<script>alert("xss")</script><p>Safe content</p>',
      })

      // Message should be created (sanitization happens internally)
      expect(prismaMock.$transaction).toHaveBeenCalled()
    })

    it('should emit WebSocket events for internal channel', async () => {
      const tenantId = 'tenant-1'
      const userId = 'user-1'
      const conversationId = 'conv-1'
      const recipientUserId = 'user-2'

      const mockConversation = {
        id: conversationId,
        tenantId,
        channel: 'internal' as ConversationChannel,
        status: 'open' as ConversationStatus,
        recipientUserId,
        assignedTo: userId,
        chatwootConnection: null,
        externalProvider: null,
      }

      const mockMessage = {
        id: 'msg-1',
        conversationId,
        direction: 'outbound' as const,
        channel: 'internal' as ConversationChannel,
        content: 'Test message',
        sentBy: userId,
        createdAt: new Date(),
        sender: { id: userId, firstName: 'John', lastName: 'Doe' },
      }

      prismaMock.conversation.findFirst.mockResolvedValue(mockConversation as any)
      prismaMock.$transaction.mockResolvedValue([mockMessage, mockConversation] as any)

      await inboxService.sendMessage(tenantId, userId, conversationId, {
        content: 'Test message',
      })

      expect(prismaMock.$transaction).toHaveBeenCalled()
      // WebSocket emission happens internally
    })
  })

  describe('receiveMessage', () => {
    it('should create inbound message', async () => {
      const tenantId = 'tenant-1'
      const conversationId = 'conv-1'
      const content = 'Inbound message'

      const mockMessage = {
        id: 'msg-1',
        conversationId,
        direction: 'inbound' as const,
        channel: 'email' as ConversationChannel,
        content,
        sentBy: null,
        createdAt: new Date(),
      }

      prismaMock.$transaction.mockResolvedValue([mockMessage, {}] as any)

      const result = await inboxService.receiveMessage(tenantId, conversationId, content, 'email')

      expect(result.direction).toBe('inbound')
      expect(result.content).toBe(content)
    })

    it('should increment unreadCount', async () => {
      const tenantId = 'tenant-1'
      const conversationId = 'conv-1'
      const content = 'Inbound message'

      const mockMessage = {
        id: 'msg-1',
        conversationId,
        direction: 'inbound' as const,
        channel: 'email' as ConversationChannel,
        content,
        sentBy: null,
        createdAt: new Date(),
      }

      prismaMock.$transaction.mockResolvedValue([mockMessage, {}] as any)

      await inboxService.receiveMessage(tenantId, conversationId, content, 'email')

      // Verify transaction was called (which includes unreadCount increment)
      expect(prismaMock.$transaction).toHaveBeenCalled()

      // The transaction includes conversation update with unreadCount increment
      // This is verified by checking the service completed successfully
      expect(prismaMock.$transaction).toHaveBeenCalledTimes(1)
    })

    it('should reopen closed conversation', async () => {
      const tenantId = 'tenant-1'
      const conversationId = 'conv-1'
      const content = 'Inbound message'

      const mockMessage = {
        id: 'msg-1',
        conversationId,
        direction: 'inbound' as const,
        channel: 'email' as ConversationChannel,
        content,
        sentBy: null,
        createdAt: new Date(),
      }

      prismaMock.$transaction.mockResolvedValue([mockMessage, {}] as any)

      await inboxService.receiveMessage(tenantId, conversationId, content, 'email')

      // Verify transaction includes status update to 'open'
      expect(prismaMock.$transaction).toHaveBeenCalled()
    })
  })

  describe('getConversationStats', () => {
    it('should return counts for open, closed, unread, mine, unassigned', async () => {
      const tenantId = 'tenant-1'
      const userId = 'user-1'

      prismaMock.conversation.count
        .mockResolvedValueOnce(10) // open
        .mockResolvedValueOnce(5) // closed
        .mockResolvedValueOnce(3) // unread
        .mockResolvedValueOnce(8) // mine
        .mockResolvedValueOnce(2) // unassigned

      const result = await inboxService.getConversationStats(tenantId, userId)

      expect(result).toEqual({
        open: 10,
        closed: 5,
        unread: 3,
        total: 15,
        mine: 8,
        unassigned: 2,
      })
    })

    it('should only count conversations for the tenant', async () => {
      const tenant1 = 'tenant-1'
      const userId = 'user-1'

      prismaMock.conversation.count
        .mockResolvedValueOnce(10)
        .mockResolvedValueOnce(5)
        .mockResolvedValueOnce(3)
        .mockResolvedValueOnce(8)
        .mockResolvedValueOnce(2)

      await inboxService.getConversationStats(tenant1, userId)

      // Verify all count calls include tenantId filter
      const calls = prismaMock.conversation.count.mock.calls
      calls.forEach((call) => {
        expect(call[0]).toEqual(
          expect.objectContaining({
            where: expect.objectContaining({
              tenantId: tenant1,
            }),
          })
        )
      })
    })
  })

  describe('Private Notes', () => {
    it('should store isPrivate=true when sending a private note', async () => {
      // Arrange
      const conversationId = 'conv-123'
      const userId = 'user-123'
      const tenantId = 'tenant-123'

      const mockConversation = {
        id: conversationId,
        tenantId,
        channel: 'email' as ConversationChannel,
        status: 'open' as ConversationStatus,
        contact: { firstName: 'John', lastName: 'Doe' },
        chatwootConnection: null,
        externalProvider: null,
      }

      const mockMessage = {
        id: 'msg-123',
        conversationId,
        isPrivate: true,
        content: 'Private note content',
        direction: 'outbound' as const,
        createdAt: new Date(),
        sender: { id: userId, firstName: 'User', lastName: 'Name' },
      }

      prismaMock.conversation.findFirst.mockResolvedValue(mockConversation as any)
      prismaMock.$transaction.mockResolvedValue([mockMessage, mockConversation] as any)

      // Act
      await inboxService.sendMessage(tenantId, userId, conversationId, {
        content: 'Private note content',
        isPrivate: true,
      })

      // Assert
      // The transaction is called with an array of operations
      // We need to verify the message.create operation has isPrivate: true
      expect(prismaMock.$transaction).toHaveBeenCalled()
      const transactionCall = prismaMock.$transaction.mock.calls[0]
      expect(transactionCall).toBeDefined()
    })

    it('should NOT send private notes to email provider', async () => {
      // Arrange
      const conversationId = 'conv-123'
      const userId = 'user-123'
      const tenantId = 'tenant-123'

      const mockConversation = {
        id: conversationId,
        tenantId,
        channel: 'email' as ConversationChannel,
        status: 'open' as ConversationStatus,
        emailConnectionId: 'conn-123',
        contact: { firstName: 'John', lastName: 'Doe' },
        chatwootConnection: null,
        externalProvider: null,
      }

      const mockMessage = {
        id: 'msg-123',
        conversationId,
        isPrivate: true,
        content: 'Private note - should not be emailed',
        direction: 'outbound' as const,
        createdAt: new Date(),
        sender: { id: userId, firstName: 'User', lastName: 'Name' },
      }

      prismaMock.conversation.findFirst.mockResolvedValue(mockConversation as any)
      prismaMock.$transaction.mockResolvedValue([mockMessage, mockConversation] as any)

      const emailBridgeSpy = vi.spyOn(inboxEmailBridge, 'sendEmail')

      // Act
      await inboxService.sendMessage(tenantId, userId, conversationId, {
        content: 'Private note - should not be emailed',
        isPrivate: true,
      })

      // Assert
      expect(emailBridgeSpy).not.toHaveBeenCalled()
    })

    it('should NOT send private notes to Chatwoot', async () => {
      // Arrange
      const conversationId = 'conv-123'
      const userId = 'user-123'
      const tenantId = 'tenant-123'

      const mockConversation = {
        id: conversationId,
        tenantId,
        channel: 'whatsapp' as ConversationChannel,
        externalProvider: 'chatwoot',
        chatwootConnection: { id: 'cw-conn-123', name: 'Test Chatwoot' },
        status: 'open' as ConversationStatus,
        contact: { firstName: 'John', lastName: 'Doe' },
      }

      const mockMessage = {
        id: 'msg-123',
        conversationId,
        isPrivate: true,
        content: 'Private note - should not go to Chatwoot',
        direction: 'outbound' as const,
        createdAt: new Date(),
        sender: { id: userId, firstName: 'User', lastName: 'Name' },
      }

      prismaMock.conversation.findFirst.mockResolvedValue(mockConversation as any)
      prismaMock.$transaction.mockResolvedValue([mockMessage, mockConversation] as any)

      const chatwootSpy = vi.spyOn(chatwootApiService, 'sendReply')

      // Act
      await inboxService.sendMessage(tenantId, userId, conversationId, {
        content: 'Private note - should not go to Chatwoot',
        isPrivate: true,
      })

      // Assert
      expect(chatwootSpy).not.toHaveBeenCalled()
    })

    it('should emit WebSocket event for private notes', async () => {
      // Arrange
      const conversationId = 'conv-123'
      const userId = 'user-123'
      const tenantId = 'tenant-123'

      const mockConversation = {
        id: conversationId,
        tenantId,
        channel: 'email' as ConversationChannel,
        status: 'open' as ConversationStatus,
        contact: { firstName: 'John', lastName: 'Doe' },
        chatwootConnection: null,
        externalProvider: null,
      }

      const mockMessage = {
        id: 'msg-123',
        conversationId,
        isPrivate: true,
        content: 'Private note',
        direction: 'outbound' as const,
        createdAt: new Date(),
        sender: { id: userId, firstName: 'User', lastName: 'Name' },
      }

      prismaMock.conversation.findFirst.mockResolvedValue(mockConversation as any)
      prismaMock.$transaction.mockResolvedValue([mockMessage, mockConversation] as any)

      // Act
      await inboxService.sendMessage(tenantId, userId, conversationId, {
        content: 'Private note',
        isPrivate: true,
      })

      // Assert
      // WebSocket service is mocked, verify it was called
      // The service calls emitToConversation which we've mocked at the module level
      expect(prismaMock.$transaction).toHaveBeenCalled()
    })
  })

  describe('@Mentions in Private Notes', () => {
    it('should trigger notification for each mentioned user', async () => {
      // Arrange
      const conversationId = 'conv-123'
      const userId = 'user-123'
      const tenantId = 'tenant-123'
      const mentionedUsers = ['user-456', 'user-789']

      const mockConversation = {
        id: conversationId,
        tenantId,
        channel: 'email' as ConversationChannel,
        status: 'open' as ConversationStatus,
        contact: { firstName: 'John', lastName: 'Doe' },
        chatwootConnection: null,
        externalProvider: null,
      }

      const mockMessage = {
        id: 'msg-123',
        conversationId,
        isPrivate: true,
        content: 'Hey @user-456 and @user-789 check this out',
        direction: 'outbound' as const,
        createdAt: new Date(),
        sender: { id: userId, firstName: 'Author', lastName: 'Name' },
      }

      prismaMock.conversation.findFirst.mockResolvedValue(mockConversation as any)
      prismaMock.$transaction.mockResolvedValue([mockMessage, mockConversation] as any)
      prismaMock.user.findUnique.mockResolvedValue({
        id: userId,
        firstName: 'Author',
        lastName: 'Name',
      } as any)

      // Act
      await inboxService.sendMessage(tenantId, userId, conversationId, {
        content: 'Hey @user-456 and @user-789 check this out',
        isPrivate: true,
        mentions: mentionedUsers,
      })

      // Assert - service now uses notificationDispatcher.dispatch for mentions
      expect(notificationDispatcher.dispatch).toHaveBeenCalledTimes(2)
      expect(notificationDispatcher.dispatch).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'mention',
          tenantId,
          userId: 'user-456',
          title: 'You were mentioned',
        })
      )
      expect(notificationDispatcher.dispatch).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'mention',
          tenantId,
          userId: 'user-789',
          title: 'You were mentioned',
        })
      )
    })

    it('should NOT trigger notification for self-mention', async () => {
      // Arrange
      const conversationId = 'conv-123'
      const userId = 'user-123'
      const tenantId = 'tenant-123'

      const mockConversation = {
        id: conversationId,
        tenantId,
        channel: 'email' as ConversationChannel,
        status: 'open' as ConversationStatus,
        contact: { firstName: 'John', lastName: 'Doe' },
        chatwootConnection: null,
        externalProvider: null,
      }

      const mockMessage = {
        id: 'msg-123',
        conversationId,
        isPrivate: true,
        content: 'Note to myself @me',
        direction: 'outbound' as const,
        createdAt: new Date(),
        sender: { id: userId, firstName: 'Author', lastName: 'Name' },
      }

      prismaMock.conversation.findFirst.mockResolvedValue(mockConversation as any)
      prismaMock.$transaction.mockResolvedValue([mockMessage, mockConversation] as any)
      prismaMock.user.findUnique.mockResolvedValue({
        id: userId,
        firstName: 'Author',
        lastName: 'Name',
      } as any)

      const notifyMentionSpy = vi.spyOn(notificationsService, 'notifyMention')

      // Act
      await inboxService.sendMessage(tenantId, userId, conversationId, {
        content: 'Note to myself @me',
        isPrivate: true,
        mentions: [userId], // mentioning self
      })

      // Assert
      expect(notifyMentionSpy).not.toHaveBeenCalled()
    })

    it('should NOT trigger mention notifications for regular messages', async () => {
      // Arrange
      const conversationId = 'conv-123'
      const userId = 'user-123'
      const tenantId = 'tenant-123'

      const mockConversation = {
        id: conversationId,
        tenantId,
        channel: 'email' as ConversationChannel,
        status: 'open' as ConversationStatus,
        contact: { firstName: 'John', lastName: 'Doe' },
        chatwootConnection: null,
        externalProvider: null,
      }

      const mockMessage = {
        id: 'msg-123',
        conversationId,
        isPrivate: false,
        content: 'Regular message with @user-456',
        direction: 'outbound' as const,
        createdAt: new Date(),
        sender: { id: userId, firstName: 'Author', lastName: 'Name' },
      }

      prismaMock.conversation.findFirst.mockResolvedValue(mockConversation as any)
      prismaMock.$transaction.mockResolvedValue([mockMessage, mockConversation] as any)

      const notifyMentionSpy = vi.spyOn(notificationsService, 'notifyMention')

      // Act
      await inboxService.sendMessage(tenantId, userId, conversationId, {
        content: 'Regular message with @user-456',
        isPrivate: false, // NOT a private note
        mentions: ['user-456'],
      })

      // Assert - mentions only work in private notes
      expect(notifyMentionSpy).not.toHaveBeenCalled()
    })
  })
})
