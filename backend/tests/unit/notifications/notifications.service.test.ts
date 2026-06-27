import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mockDeep, mockReset, DeepMockProxy } from 'vitest-mock-extended'
import { PrismaClient } from '../../../src/generated/prisma/client.js'

// Mock the prisma import - hoisted to top
vi.mock('../../../src/config/index.js', () => ({
  prisma: mockDeep<PrismaClient>(),
}))

// Mock WebSocket service
vi.mock('../../../src/services/websocket.service.js', () => ({
  emitToUser: vi.fn(),
}))

// Import after declaring mocks
import { notificationsService } from '../../../src/modules/notifications/notifications.service.js'
import { prisma } from '../../../src/config/index.js'
import { emitToUser } from '../../../src/services/websocket.service.js'

// Get reference to the mocked prisma
const prismaMock = prisma as unknown as DeepMockProxy<PrismaClient>

describe('NotificationsService', () => {
  beforeEach(() => {
    mockReset(prismaMock)
    vi.clearAllMocks()
  })

  describe('notifyConversationAssigned', () => {
    it('should create notification with correct type', async () => {
      const tenantId = 'tenant-1'
      const userId = 'user-1'
      const conversationId = 'conv-1'
      const assignerName = 'John Doe'
      const contactName = 'Jane Smith'

      const mockNotification = {
        id: 'notif-1',
        tenantId,
        userId,
        type: 'conversation_assigned' as const,
        title: 'Conversation assigned',
        message: `${assignerName} assigned you a conversation from ${contactName}`,
        link: `/inbox?conversationId=${conversationId}`,
        isRead: false,
        createdAt: new Date(),
        readAt: null,
        metadata: { conversationId, assignerName },
      }

      prismaMock.notification.create.mockResolvedValue(mockNotification as any)

      const result = await notificationsService.notifyConversationAssigned(
        tenantId,
        userId,
        conversationId,
        assignerName,
        contactName
      )

      expect(result.type).toBe('conversation_assigned')
      expect(result.title).toBe('Conversation assigned')
      expect(result.message).toContain('John Doe')
      expect(result.message).toContain('Jane Smith')
      expect(result.link).toBe(`/inbox?conversationId=${conversationId}`)
    })

    it('should include metadata with conversationId and assignerName', async () => {
      const tenantId = 'tenant-1'
      const userId = 'user-2'
      const conversationId = 'conv-2'
      const assignerName = 'Alice Admin'
      const contactName = 'Bob Customer'

      const mockNotification = {
        id: 'notif-2',
        tenantId,
        userId,
        type: 'conversation_assigned' as const,
        title: 'Conversation assigned',
        message: `${assignerName} assigned you a conversation from ${contactName}`,
        link: `/inbox?conversationId=${conversationId}`,
        isRead: false,
        createdAt: new Date(),
        readAt: null,
        metadata: { conversationId, assignerName },
      }

      prismaMock.notification.create.mockResolvedValue(mockNotification as any)

      const result = await notificationsService.notifyConversationAssigned(
        tenantId,
        userId,
        conversationId,
        assignerName,
        contactName
      )

      expect(prismaMock.notification.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenantId,
          userId,
          type: 'conversation_assigned',
          title: 'Conversation assigned',
          message: expect.stringContaining(assignerName),
          link: `/inbox?conversationId=${conversationId}`,
          metadata: expect.objectContaining({
            conversationId,
            assignerName,
          }),
        }),
      })

      expect(result.metadata).toMatchObject({
        conversationId,
        assignerName,
      })
    })

    it('should use query param format for deep linking', async () => {
      const tenantId = 'tenant-1'
      const userId = 'user-1'
      const conversationId = 'conv-abc-123'
      const assignerName = 'Manager'
      const contactName = 'Contact'

      const mockNotification = {
        id: 'notif-3',
        tenantId,
        userId,
        type: 'conversation_assigned' as const,
        title: 'Conversation assigned',
        message: `${assignerName} assigned you a conversation from ${contactName}`,
        link: `/inbox?conversationId=${conversationId}`,
        isRead: false,
        createdAt: new Date(),
        readAt: null,
        metadata: { conversationId, assignerName },
      }

      prismaMock.notification.create.mockResolvedValue(mockNotification as any)

      const result = await notificationsService.notifyConversationAssigned(
        tenantId,
        userId,
        conversationId,
        assignerName,
        contactName
      )

      // Verify link uses query param format (not path param)
      expect(result.link).toBe('/inbox?conversationId=conv-abc-123')
      expect(result.link).not.toContain('/inbox/conv-abc-123')
    })

    it('should create notification for correct tenant', async () => {
      const tenant1 = 'tenant-alpha'
      const tenant2 = 'tenant-beta'
      const userId = 'user-1'
      const conversationId = 'conv-1'

      const mockNotification = {
        id: 'notif-4',
        tenantId: tenant1,
        userId,
        type: 'conversation_assigned' as const,
        title: 'Conversation assigned',
        message: 'Assigner assigned you a conversation from Contact',
        link: `/inbox?conversationId=${conversationId}`,
        isRead: false,
        createdAt: new Date(),
        readAt: null,
        metadata: { conversationId, assignerName: 'Assigner' },
      }

      prismaMock.notification.create.mockResolvedValue(mockNotification as any)

      await notificationsService.notifyConversationAssigned(tenant1, userId, conversationId, 'Assigner', 'Contact')

      expect(prismaMock.notification.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenantId: tenant1,
          }),
        })
      )

      // Verify it's not for the other tenant
      expect(prismaMock.notification.create).not.toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenantId: tenant2,
          }),
        })
      )
    })

    it('should create notification for assigned user only', async () => {
      const tenantId = 'tenant-1'
      const assignerId = 'user-1'
      const assigneeId = 'user-2'
      const conversationId = 'conv-1'

      const mockNotification = {
        id: 'notif-5',
        tenantId,
        userId: assigneeId,
        type: 'conversation_assigned' as const,
        title: 'Conversation assigned',
        message: 'Assigner assigned you a conversation from Contact',
        link: `/inbox?conversationId=${conversationId}`,
        isRead: false,
        createdAt: new Date(),
        readAt: null,
        metadata: { conversationId, assignerName: 'Assigner' },
      }

      prismaMock.notification.create.mockResolvedValue(mockNotification as any)

      await notificationsService.notifyConversationAssigned(tenantId, assigneeId, conversationId, 'Assigner', 'Contact')

      // Verify notification is for assignee, not assigner
      expect(prismaMock.notification.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: assigneeId,
          }),
        })
      )

      expect(prismaMock.notification.create).not.toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: assignerId,
          }),
        })
      )
    })
  })

  describe('notifyMention', () => {
    it('should create mention notification with correct data', async () => {
      // Arrange
      const tenantId = 'tenant-123'
      const mentionedUserId = 'user-456'
      const authorId = 'user-123'
      const authorName = 'John Doe'
      const conversationId = 'conv-123'
      const contactName = 'Jane Smith'

      const mockNotification = {
        id: 'notif-123',
        tenantId,
        userId: mentionedUserId,
        type: 'mention' as const,
        title: 'You were mentioned',
        message: 'John Doe mentioned you in a conversation with Jane Smith',
        link: '/inbox?conversationId=conv-123',
        createdAt: new Date(),
        isRead: false,
        readAt: null,
      }

      prismaMock.notification.create.mockResolvedValue(mockNotification as any)

      // Act
      await notificationsService.notifyMention(
        tenantId,
        mentionedUserId,
        authorId,
        authorName,
        conversationId,
        contactName
      )

      // Assert
      expect(prismaMock.notification.create).toHaveBeenCalledWith({
        data: {
          tenantId,
          userId: mentionedUserId,
          type: 'mention',
          title: 'You were mentioned',
          message: 'John Doe mentioned you in a conversation with Jane Smith',
          link: '/inbox?conversationId=conv-123',
        },
      })
    })

    it('should emit WebSocket event to mentioned user', async () => {
      // Arrange
      const mentionedUserId = 'user-456'

      const mockNotification = {
        id: 'notif-123',
        tenantId: 'tenant-123',
        userId: mentionedUserId,
        type: 'mention' as const,
        title: 'You were mentioned',
        message: 'Author mentioned you in a conversation with Contact',
        link: '/inbox?conversationId=conv-123',
        createdAt: new Date(),
        isRead: false,
        readAt: null,
      }

      prismaMock.notification.create.mockResolvedValue(mockNotification as any)

      const emitToUserSpy = vi.spyOn({ emitToUser }, 'emitToUser')

      // Act
      await notificationsService.notifyMention(
        'tenant-123',
        mentionedUserId,
        'user-123',
        'Author',
        'conv-123',
        'Contact'
      )

      // Assert
      expect(emitToUserSpy).toHaveBeenCalledWith(
        mentionedUserId,
        'notification',
        expect.objectContaining({
          type: 'mention',
        })
      )
    })

    it('should NOT create notification when author mentions themselves', async () => {
      // Arrange
      const userId = 'user-123' // Same as author

      // Act
      await notificationsService.notifyMention(
        'tenant-123',
        userId, // mentioned user
        userId, // author (same person)
        'Self',
        'conv-123',
        'Contact'
      )

      // Assert
      expect(prismaMock.notification.create).not.toHaveBeenCalled()
    })
  })
})
