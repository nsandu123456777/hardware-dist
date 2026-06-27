import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { PrismaClient } from '../../../src/generated/prisma/client.js'
import { mockDeep, mockReset, DeepMockProxy } from 'vitest-mock-extended'

// Mock prisma module - hoisted to top
vi.mock('../../../src/config/index.js', () => ({
  prisma: mockDeep<PrismaClient>(),
}))

// Mock websocket service
vi.mock('../../../src/services/websocket.service.js', () => ({
  emitToConversation: vi.fn(),
  emitToTenant: vi.fn(),
}))

// Import after declaring mock
import { InboxService } from '../../../src/modules/inbox/inbox.service.js'
import { prisma } from '../../../src/config/index.js'
import { emitToConversation, emitToTenant } from '../../../src/services/websocket.service.js'

// Get reference to the mocked prisma
const mockPrisma = prisma as unknown as DeepMockProxy<PrismaClient>

describe('InboxService link operations', () => {
  let inboxService: InboxService

  beforeEach(() => {
    mockReset(mockPrisma)
    vi.clearAllMocks()
    inboxService = new InboxService()
  })

  describe('linkContactToConversation', () => {
    it('links contact to conversation', async () => {
      mockPrisma.conversation.findFirst.mockResolvedValue({
        id: 'conv-1',
        tenantId: 'tenant-1',
      } as any)

      mockPrisma.contact.findFirst.mockResolvedValue({
        id: 'contact-1',
        tenantId: 'tenant-1',
      } as any)

      mockPrisma.conversation.update.mockResolvedValue({} as any)

      await inboxService.linkContactToConversation('tenant-1', 'conv-1', 'contact-1')

      expect(mockPrisma.conversation.update).toHaveBeenCalledWith({
        where: { id: 'conv-1' },
        data: { contactId: 'contact-1' },
      })
    })

    it('throws error for missing conversation', async () => {
      mockPrisma.conversation.findFirst.mockResolvedValue(null)

      await expect(inboxService.linkContactToConversation('tenant-1', 'conv-1', 'contact-1')).rejects.toThrow(
        'Conversation not found'
      )
    })

    it('throws error for missing contact', async () => {
      mockPrisma.conversation.findFirst.mockResolvedValue({
        id: 'conv-1',
        tenantId: 'tenant-1',
      } as any)
      mockPrisma.contact.findFirst.mockResolvedValue(null)

      await expect(inboxService.linkContactToConversation('tenant-1', 'conv-1', 'contact-1')).rejects.toThrow(
        'Contact not found'
      )
    })

    it('verifies conversation belongs to tenant', async () => {
      mockPrisma.conversation.findFirst.mockResolvedValue(null)
      mockPrisma.contact.findFirst.mockResolvedValue({
        id: 'contact-1',
        tenantId: 'tenant-1',
      } as any)

      await expect(inboxService.linkContactToConversation('tenant-1', 'conv-1', 'contact-1')).rejects.toThrow(
        'Conversation not found'
      )

      expect(mockPrisma.conversation.findFirst).toHaveBeenCalledWith({
        where: { id: 'conv-1', tenantId: 'tenant-1', deletedAt: null },
      })
    })

    it('verifies contact belongs to tenant and is not deleted', async () => {
      mockPrisma.conversation.findFirst.mockResolvedValue({
        id: 'conv-1',
        tenantId: 'tenant-1',
      } as any)

      mockPrisma.contact.findFirst.mockResolvedValue({
        id: 'contact-1',
        tenantId: 'tenant-1',
      } as any)

      mockPrisma.conversation.update.mockResolvedValue({} as any)

      await inboxService.linkContactToConversation('tenant-1', 'conv-1', 'contact-1')

      expect(mockPrisma.contact.findFirst).toHaveBeenCalledWith({
        where: { id: 'contact-1', tenantId: 'tenant-1', deletedAt: null },
      })
    })

    it('updates conversation with contactId', async () => {
      mockPrisma.conversation.findFirst.mockResolvedValue({
        id: 'conv-1',
        tenantId: 'tenant-1',
      } as any)

      mockPrisma.contact.findFirst.mockResolvedValue({
        id: 'contact-1',
        tenantId: 'tenant-1',
      } as any)

      mockPrisma.conversation.update.mockResolvedValue({} as any)

      await inboxService.linkContactToConversation('tenant-1', 'conv-1', 'contact-1')

      expect(mockPrisma.conversation.update).toHaveBeenCalledWith({
        where: { id: 'conv-1' },
        data: { contactId: 'contact-1' },
      })
    })
  })

  describe('unlinkContactFromConversation', () => {
    it('sets contactId to null', async () => {
      mockPrisma.conversation.findFirst.mockResolvedValue({
        id: 'conv-1',
        tenantId: 'tenant-1',
      } as any)

      mockPrisma.conversation.update.mockResolvedValue({} as any)

      await inboxService.unlinkContactFromConversation('tenant-1', 'conv-1')

      expect(mockPrisma.conversation.update).toHaveBeenCalledWith({
        where: { id: 'conv-1' },
        data: { contactId: null },
      })
    })

    it('throws error for missing conversation', async () => {
      mockPrisma.conversation.findFirst.mockResolvedValue(null)

      await expect(inboxService.unlinkContactFromConversation('tenant-1', 'conv-1')).rejects.toThrow(
        'Conversation not found'
      )
    })

    it('verifies conversation belongs to tenant', async () => {
      mockPrisma.conversation.findFirst.mockResolvedValue(null)

      await expect(inboxService.unlinkContactFromConversation('tenant-1', 'conv-1')).rejects.toThrow(
        'Conversation not found'
      )

      expect(mockPrisma.conversation.findFirst).toHaveBeenCalledWith({
        where: { id: 'conv-1', tenantId: 'tenant-1', deletedAt: null },
      })
    })

    it('removes contact association without deleting conversation', async () => {
      mockPrisma.conversation.findFirst.mockResolvedValue({
        id: 'conv-1',
        tenantId: 'tenant-1',
        contactId: 'contact-1',
      } as any)

      mockPrisma.conversation.update.mockResolvedValue({
        id: 'conv-1',
        tenantId: 'tenant-1',
        contactId: null,
      } as any)

      await inboxService.unlinkContactFromConversation('tenant-1', 'conv-1')

      // Verify update was called with null contactId
      expect(mockPrisma.conversation.update).toHaveBeenCalledWith({
        where: { id: 'conv-1' },
        data: { contactId: null },
      })

      // Verify conversation was not deleted
      expect(mockPrisma.conversation.delete).not.toHaveBeenCalled()
    })
  })

  describe('deleteMessage', () => {
    it('should soft delete own message', async () => {
      const mockMessage = {
        id: 'message-1',
        sentBy: 'user-1',
        conversation: {
          id: 'conv-1',
          tenantId: 'tenant-1',
        },
      }

      mockPrisma.message.findFirst.mockResolvedValue(mockMessage as any)
      mockPrisma.message.update.mockResolvedValue({
        ...mockMessage,
        deletedAt: new Date(),
        deletedBy: 'user-1',
      } as any)

      await inboxService.deleteMessage('tenant-1', 'user-1', 'message-1')

      expect(mockPrisma.message.update).toHaveBeenCalledWith({
        where: { id: 'message-1' },
        data: {
          deletedAt: expect.any(Date),
          deletedBy: 'user-1',
        },
      })
    })

    it('should not allow deleting other user message (non-admin)', async () => {
      const mockMessage = {
        id: 'message-1',
        sentBy: 'other-user',
        conversation: {
          id: 'conv-1',
          tenantId: 'tenant-1',
        },
      }

      mockPrisma.message.findFirst.mockResolvedValue(mockMessage as any)

      await expect(inboxService.deleteMessage('tenant-1', 'user-1', 'message-1', false)).rejects.toThrow(
        'Cannot delete this message'
      )
    })

    it('should allow admin to delete any message', async () => {
      const mockMessage = {
        id: 'message-1',
        sentBy: 'other-user',
        conversation: {
          id: 'conv-1',
          tenantId: 'tenant-1',
        },
      }

      mockPrisma.message.findFirst.mockResolvedValue(mockMessage as any)
      mockPrisma.message.update.mockResolvedValue({
        ...mockMessage,
        deletedAt: new Date(),
        deletedBy: 'user-1',
      } as any)

      await inboxService.deleteMessage('tenant-1', 'user-1', 'message-1', true)

      expect(mockPrisma.message.update).toHaveBeenCalledWith({
        where: { id: 'message-1' },
        data: {
          deletedAt: expect.any(Date),
          deletedBy: 'user-1',
        },
      })
    })

    it('should emit WebSocket event on delete', async () => {
      const mockMessage = {
        id: 'message-1',
        sentBy: 'user-1',
        conversation: {
          id: 'conv-1',
          tenantId: 'tenant-1',
        },
      }

      mockPrisma.message.findFirst.mockResolvedValue(mockMessage as any)
      mockPrisma.message.update.mockResolvedValue({
        ...mockMessage,
        deletedAt: new Date(),
        deletedBy: 'user-1',
      } as any)

      await inboxService.deleteMessage('tenant-1', 'user-1', 'message-1')

      expect(emitToConversation).toHaveBeenCalledWith(
        'conv-1',
        'message:deleted',
        expect.objectContaining({
          messageId: 'message-1',
          conversationId: 'conv-1',
          deletedBy: 'user-1',
        })
      )
    })

    it('should enforce tenant isolation', async () => {
      const mockMessage = {
        id: 'message-1',
        sentBy: 'user-1',
        conversation: {
          id: 'conv-1',
          tenantId: 'tenant-2', // Different tenant
        },
      }

      mockPrisma.message.findFirst.mockResolvedValue(mockMessage as any)

      await expect(inboxService.deleteMessage('tenant-1', 'user-1', 'message-1')).rejects.toThrow('Message not found')
    })
  })

  describe('deleteConversation', () => {
    it('should soft delete conversation', async () => {
      const mockConversation = {
        id: 'conv-1',
        tenantId: 'tenant-1',
        deletedAt: null,
      }

      mockPrisma.conversation.findFirst.mockResolvedValue(mockConversation as any)
      mockPrisma.conversation.update.mockResolvedValue({
        ...mockConversation,
        deletedAt: new Date(),
        deletedBy: 'user-1',
      } as any)

      await inboxService.deleteConversation('tenant-1', 'conv-1', 'user-1')

      expect(mockPrisma.conversation.update).toHaveBeenCalledWith({
        where: { id: 'conv-1' },
        data: {
          deletedAt: expect.any(Date),
          deletedBy: 'user-1',
        },
      })
    })

    it('should emit WebSocket event to tenant', async () => {
      const mockConversation = {
        id: 'conv-1',
        tenantId: 'tenant-1',
        deletedAt: null,
      }

      mockPrisma.conversation.findFirst.mockResolvedValue(mockConversation as any)
      mockPrisma.conversation.update.mockResolvedValue({
        ...mockConversation,
        deletedAt: new Date(),
        deletedBy: 'user-1',
      } as any)

      await inboxService.deleteConversation('tenant-1', 'conv-1', 'user-1')

      expect(emitToTenant).toHaveBeenCalledWith(
        'tenant-1',
        'conversation:deleted',
        expect.objectContaining({
          conversationId: 'conv-1',
          deletedBy: 'user-1',
        })
      )
    })

    it('should enforce tenant isolation', async () => {
      mockPrisma.conversation.findFirst.mockResolvedValue(null)

      await expect(inboxService.deleteConversation('tenant-1', 'conv-1', 'user-1')).rejects.toThrow(
        'Conversation not found'
      )
    })

    it('should not delete already deleted conversation', async () => {
      mockPrisma.conversation.findFirst.mockResolvedValue(null)

      await expect(inboxService.deleteConversation('tenant-1', 'conv-1', 'user-1')).rejects.toThrow(
        'Conversation not found'
      )

      expect(mockPrisma.conversation.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'conv-1',
          tenantId: 'tenant-1',
          deletedAt: null,
        },
      })
    })
  })

  describe('undoDeleteMessage', () => {
    it('should restore message within 5s window', async () => {
      const mockMessage = {
        id: 'message-1',
        deletedBy: 'user-1',
        deletedAt: new Date(),
        conversation: {
          id: 'conv-1',
          tenantId: 'tenant-1',
        },
      }

      mockPrisma.message.findFirst.mockResolvedValue(mockMessage as any)
      mockPrisma.message.update.mockResolvedValue({
        ...mockMessage,
        deletedAt: null,
        deletedBy: null,
      } as any)

      await inboxService.undoDeleteMessage('tenant-1', 'user-1', 'message-1')

      expect(mockPrisma.message.update).toHaveBeenCalledWith({
        where: { id: 'message-1' },
        data: {
          deletedAt: null,
          deletedBy: null,
        },
      })
    })

    it('should reject undo after 5s window', async () => {
      const mockMessage = {
        id: 'message-1',
        deletedBy: 'user-1',
        deletedAt: new Date(Date.now() - 10000), // 10 seconds ago
        conversation: {
          id: 'conv-1',
          tenantId: 'tenant-1',
        },
      }

      mockPrisma.message.findFirst.mockResolvedValue(mockMessage as any)

      await expect(inboxService.undoDeleteMessage('tenant-1', 'user-1', 'message-1')).rejects.toThrow(
        'Undo window expired'
      )
    })

    it('should only allow original deleter to undo', async () => {
      const mockMessage = {
        id: 'message-1',
        deletedBy: 'other-user',
        deletedAt: new Date(),
        conversation: {
          id: 'conv-1',
          tenantId: 'tenant-1',
        },
      }

      mockPrisma.message.findFirst.mockResolvedValue(null) // findFirst filters by deletedBy

      await expect(inboxService.undoDeleteMessage('tenant-1', 'user-1', 'message-1')).rejects.toThrow(
        'Message not found or cannot undo'
      )
    })

    it('should emit restore event on undo', async () => {
      const mockMessage = {
        id: 'message-1',
        deletedBy: 'user-1',
        deletedAt: new Date(),
        conversation: {
          id: 'conv-1',
          tenantId: 'tenant-1',
        },
      }

      mockPrisma.message.findFirst.mockResolvedValue(mockMessage as any)
      mockPrisma.message.update.mockResolvedValue({
        ...mockMessage,
        deletedAt: null,
        deletedBy: null,
      } as any)

      await inboxService.undoDeleteMessage('tenant-1', 'user-1', 'message-1')

      expect(emitToConversation).toHaveBeenCalledWith(
        'conv-1',
        'message:restored',
        expect.objectContaining({
          conversationId: 'conv-1',
          messageId: 'message-1',
        })
      )
    })
  })
})
