import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { PrismaClient } from '../../../src/generated/prisma/client.js'
import { mockDeep, mockReset, DeepMockProxy } from 'vitest-mock-extended'
import type { FastifyRequest } from 'fastify'

// Mock prisma module - hoisted to top
vi.mock('../../../src/config/index.js', () => ({
  prisma: mockDeep<PrismaClient>(),
}))

// Import after declaring mock
import { ContactService } from '../../../src/modules/contacts/contact.service.js'
import { prisma } from '../../../src/config/index.js'
import { NotFoundError } from '../../../src/utils/errors.js'

// Get reference to the mocked prisma
const mockPrisma = prisma as unknown as DeepMockProxy<PrismaClient>

describe('ContactService', () => {
  let service: ContactService
  let mockRequest: FastifyRequest

  beforeEach(() => {
    mockReset(mockPrisma)
    vi.clearAllMocks()
    service = new ContactService()

    // Setup mock request
    mockRequest = {
      tenant: { id: 'tenant-1' },
      user: { userId: 'user-1' },
    } as unknown as FastifyRequest
  })

  describe('getContactTimeline', () => {
    it('returns activities for contact in chronological order', async () => {
      // Create mock activities with different types
      const mockActivities = [
        {
          id: 'activity-1',
          type: 'quote_event',
          subject: 'Quote sent',
          description: 'Sent quote #001',
          createdAt: new Date('2026-01-15T10:00:00Z'),
          quoteEventType: 'sent',
          invoiceEventType: null,
          dealEventType: null,
          bookingEventType: null,
          deal: null,
          quote: {
            id: 'quote-1',
            quoteNumber: 'Q-001',
            total: 1000,
            status: 'sent',
          },
          invoice: null,
          owner: {
            id: 'user-1',
            firstName: 'John',
            lastName: 'Doe',
          },
        },
        {
          id: 'activity-2',
          type: 'invoice_event',
          subject: 'Invoice paid',
          description: 'Payment received',
          createdAt: new Date('2026-01-16T14:30:00Z'),
          quoteEventType: null,
          invoiceEventType: 'paid',
          dealEventType: null,
          bookingEventType: null,
          deal: null,
          quote: null,
          invoice: {
            id: 'invoice-1',
            invoiceNumber: 'INV-001',
            total: 1000,
            status: 'paid',
          },
          owner: {
            id: 'user-1',
            firstName: 'John',
            lastName: 'Doe',
          },
        },
      ]

      mockPrisma.contact.findFirst.mockResolvedValue({ id: 'contact-1' } as any)
      mockPrisma.activity.findMany.mockResolvedValue(mockActivities as any)
      mockPrisma.activity.count.mockResolvedValue(2)

      const result = await service.getContactTimeline(mockRequest, 'contact-1', { limit: 10, offset: 0 })

      expect(result.items).toHaveLength(2)
      expect(result.total).toBe(2)
      expect(result.hasMore).toBe(false)
      expect(result.items[0].type).toBe('quote_event')
      expect(result.items[0].quoteEventType).toBe('sent')
      expect(result.items[1].type).toBe('invoice_event')
      expect(result.items[1].invoiceEventType).toBe('paid')
    })

    it('filters by activity type when provided (single type)', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue({ id: 'contact-1' } as any)
      mockPrisma.activity.findMany.mockResolvedValue([])
      mockPrisma.activity.count.mockResolvedValue(0)

      await service.getContactTimeline(mockRequest, 'contact-1', { limit: 10, offset: 0, type: 'quote_event' })

      expect(mockPrisma.activity.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            type: 'quote_event',
          }),
        })
      )
    })

    it('filters by activity type when provided (multiple types)', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue({ id: 'contact-1' } as any)
      mockPrisma.activity.findMany.mockResolvedValue([])
      mockPrisma.activity.count.mockResolvedValue(0)

      await service.getContactTimeline(mockRequest, 'contact-1', {
        limit: 10,
        offset: 0,
        type: ['quote_event', 'invoice_event'],
      })

      expect(mockPrisma.activity.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            type: { in: ['quote_event', 'invoice_event'] },
          }),
        })
      )
    })

    it('throws NotFoundError for non-existent contact', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue(null)

      await expect(service.getContactTimeline(mockRequest, 'invalid-id', { limit: 10, offset: 0 })).rejects.toThrow(
        NotFoundError
      )
    })

    it('respects pagination parameters', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue({ id: 'contact-1' } as any)
      mockPrisma.activity.findMany.mockResolvedValue([])
      mockPrisma.activity.count.mockResolvedValue(100)

      const result = await service.getContactTimeline(mockRequest, 'contact-1', {
        limit: 20,
        offset: 40,
      })

      expect(mockPrisma.activity.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 20,
          skip: 40,
        })
      )
      expect(result.hasMore).toBe(true)
      expect(result.limit).toBe(20)
      expect(result.offset).toBe(40)
    })

    it('calculates hasMore correctly when on last page', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue({ id: 'contact-1' } as any)
      mockPrisma.activity.findMany.mockResolvedValue(
        Array(10).fill({
          id: 'activity-1',
          type: 'note',
          subject: 'Note',
          createdAt: new Date(),
          quoteEventType: null,
          invoiceEventType: null,
          dealEventType: null,
          bookingEventType: null,
          deal: null,
          quote: null,
          invoice: null,
          owner: null,
        })
      )
      mockPrisma.activity.count.mockResolvedValue(50)

      const result = await service.getContactTimeline(mockRequest, 'contact-1', {
        limit: 30,
        offset: 40,
      })

      // offset 40 + 10 items = 50, which equals total
      expect(result.hasMore).toBe(false)
    })

    it('isolates by tenant', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue({ id: 'contact-1' } as any)
      mockPrisma.activity.findMany.mockResolvedValue([])
      mockPrisma.activity.count.mockResolvedValue(0)

      await service.getContactTimeline(mockRequest, 'contact-1', { limit: 10, offset: 0 })

      expect(mockPrisma.contact.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'contact-1',
            tenantId: 'tenant-1',
            deletedAt: null,
          }),
        })
      )

      expect(mockPrisma.activity.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenantId: 'tenant-1',
            contactId: 'contact-1',
          }),
        })
      )
    })

    it('orders activities by createdAt descending', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue({ id: 'contact-1' } as any)
      mockPrisma.activity.findMany.mockResolvedValue([])
      mockPrisma.activity.count.mockResolvedValue(0)

      await service.getContactTimeline(mockRequest, 'contact-1', { limit: 10, offset: 0 })

      expect(mockPrisma.activity.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { createdAt: 'desc' },
        })
      )
    })

    it('includes related entities in query', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue({ id: 'contact-1' } as any)
      mockPrisma.activity.findMany.mockResolvedValue([])
      mockPrisma.activity.count.mockResolvedValue(0)

      await service.getContactTimeline(mockRequest, 'contact-1', { limit: 10, offset: 0 })

      expect(mockPrisma.activity.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          include: expect.objectContaining({
            deal: expect.any(Object),
            quote: expect.any(Object),
            invoice: expect.any(Object),
            owner: expect.any(Object),
          }),
        })
      )
    })
  })

  describe('getContactConversations', () => {
    it('returns conversations for contact with channel info', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue({ id: 'contact-1' } as any)
      mockPrisma.conversation.findMany.mockResolvedValue([
        {
          id: 'conv-1',
          channel: 'email',
          subject: 'Hello',
          status: 'open',
          lastMessageAt: new Date('2026-01-18T10:00:00Z'),
          unreadCount: 2,
          messages: [{ content: 'Preview text here' }],
        },
        {
          id: 'conv-2',
          channel: 'whatsapp',
          subject: null,
          status: 'closed',
          lastMessageAt: new Date('2026-01-17T15:30:00Z'),
          unreadCount: 0,
          messages: [{ content: 'Another preview' }],
        },
      ] as any)
      mockPrisma.conversation.count.mockResolvedValue(2)

      const result = await service.getContactConversations(mockRequest, 'contact-1', { limit: 10, offset: 0 })

      expect(result.conversations).toHaveLength(2)
      expect(result.conversations[0].channel).toBe('email')
      expect(result.conversations[0].lastMessagePreview).toBe('Preview text here')
      expect(result.conversations[0].subject).toBe('Hello')
      expect(result.conversations[0].status).toBe('open')
      expect(result.conversations[0].unreadCount).toBe(2)
      expect(result.conversations[1].channel).toBe('whatsapp')
      expect(result.total).toBe(2)
      expect(result.hasMore).toBe(false)
    })

    it('truncates last message preview to 100 characters', async () => {
      const longMessage = 'a'.repeat(150)
      mockPrisma.contact.findFirst.mockResolvedValue({ id: 'contact-1' } as any)
      mockPrisma.conversation.findMany.mockResolvedValue([
        {
          id: 'conv-1',
          channel: 'email',
          subject: 'Test',
          status: 'open',
          lastMessageAt: new Date(),
          unreadCount: 0,
          messages: [{ content: longMessage }],
        },
      ] as any)
      mockPrisma.conversation.count.mockResolvedValue(1)

      const result = await service.getContactConversations(mockRequest, 'contact-1', { limit: 10, offset: 0 })

      expect(result.conversations[0].lastMessagePreview).toHaveLength(100)
      expect(result.conversations[0].lastMessagePreview).toBe('a'.repeat(100))
    })

    it('handles null message content gracefully', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue({ id: 'contact-1' } as any)
      mockPrisma.conversation.findMany.mockResolvedValue([
        {
          id: 'conv-1',
          channel: 'email',
          subject: 'Test',
          status: 'open',
          lastMessageAt: new Date(),
          unreadCount: 0,
          messages: [{ content: null }],
        },
      ] as any)
      mockPrisma.conversation.count.mockResolvedValue(1)

      const result = await service.getContactConversations(mockRequest, 'contact-1', { limit: 10, offset: 0 })

      expect(result.conversations[0].lastMessagePreview).toBeNull()
    })

    it('handles empty messages array', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue({ id: 'contact-1' } as any)
      mockPrisma.conversation.findMany.mockResolvedValue([
        {
          id: 'conv-1',
          channel: 'email',
          subject: 'Test',
          status: 'open',
          lastMessageAt: new Date(),
          unreadCount: 0,
          messages: [],
        },
      ] as any)
      mockPrisma.conversation.count.mockResolvedValue(1)

      const result = await service.getContactConversations(mockRequest, 'contact-1', { limit: 10, offset: 0 })

      expect(result.conversations[0].lastMessagePreview).toBeNull()
    })

    it('throws NotFoundError for non-existent contact', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue(null)

      await expect(
        service.getContactConversations(mockRequest, 'invalid-id', { limit: 10, offset: 0 })
      ).rejects.toThrow(NotFoundError)
    })

    it('orders by lastMessageAt descending', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue({ id: 'contact-1' } as any)
      mockPrisma.conversation.findMany.mockResolvedValue([])
      mockPrisma.conversation.count.mockResolvedValue(0)

      await service.getContactConversations(mockRequest, 'contact-1', { limit: 10, offset: 0 })

      expect(mockPrisma.conversation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { lastMessageAt: 'desc' },
        })
      )
    })

    it('respects pagination parameters', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue({ id: 'contact-1' } as any)
      mockPrisma.conversation.findMany.mockResolvedValue([])
      mockPrisma.conversation.count.mockResolvedValue(100)

      const result = await service.getContactConversations(mockRequest, 'contact-1', {
        limit: 10,
        offset: 20,
      })

      expect(mockPrisma.conversation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 10,
          skip: 20,
        })
      )
      expect(result.hasMore).toBe(true)
      expect(result.limit).toBe(10)
      expect(result.offset).toBe(20)
    })

    it('uses provided pagination values', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue({ id: 'contact-1' } as any)
      mockPrisma.conversation.findMany.mockResolvedValue([])
      mockPrisma.conversation.count.mockResolvedValue(0)

      const result = await service.getContactConversations(mockRequest, 'contact-1', { limit: 10, offset: 0 })

      expect(mockPrisma.conversation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 10,
          skip: 0,
        })
      )
      expect(result.limit).toBe(10)
      expect(result.offset).toBe(0)
    })

    it('isolates by tenant', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue({ id: 'contact-1' } as any)
      mockPrisma.conversation.findMany.mockResolvedValue([])
      mockPrisma.conversation.count.mockResolvedValue(0)

      await service.getContactConversations(mockRequest, 'contact-1', { limit: 10, offset: 0 })

      expect(mockPrisma.contact.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'contact-1',
            tenantId: 'tenant-1',
            deletedAt: null,
          }),
        })
      )

      expect(mockPrisma.conversation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenantId: 'tenant-1',
            contactId: 'contact-1',
          }),
        })
      )
    })

    it('calculates hasMore correctly', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue({ id: 'contact-1' } as any)
      mockPrisma.conversation.findMany.mockResolvedValue(
        Array(10).fill({
          id: 'conv-1',
          channel: 'email',
          subject: null,
          status: 'open',
          lastMessageAt: new Date(),
          unreadCount: 0,
          messages: [],
        })
      )
      mockPrisma.conversation.count.mockResolvedValue(25)

      const result = await service.getContactConversations(mockRequest, 'contact-1', {
        limit: 10,
        offset: 0,
      })

      expect(result.hasMore).toBe(true)

      // Last page
      mockPrisma.conversation.findMany.mockResolvedValue(
        Array(5).fill({
          id: 'conv-1',
          channel: 'email',
          subject: null,
          status: 'open',
          lastMessageAt: new Date(),
          unreadCount: 0,
          messages: [],
        })
      )

      const result2 = await service.getContactConversations(mockRequest, 'contact-1', {
        limit: 10,
        offset: 20,
      })

      expect(result2.hasMore).toBe(false)
    })

    it('converts lastMessageAt to ISO string', async () => {
      const testDate = new Date('2026-01-18T12:00:00Z')
      mockPrisma.contact.findFirst.mockResolvedValue({ id: 'contact-1' } as any)
      mockPrisma.conversation.findMany.mockResolvedValue([
        {
          id: 'conv-1',
          channel: 'email',
          subject: 'Test',
          status: 'open',
          lastMessageAt: testDate,
          unreadCount: 0,
          messages: [],
        },
      ] as any)
      mockPrisma.conversation.count.mockResolvedValue(1)

      const result = await service.getContactConversations(mockRequest, 'contact-1', { limit: 10, offset: 0 })

      expect(result.conversations[0].lastMessageAt).toBe(testDate.toISOString())
    })

    it('handles null lastMessageAt', async () => {
      mockPrisma.contact.findFirst.mockResolvedValue({ id: 'contact-1' } as any)
      mockPrisma.conversation.findMany.mockResolvedValue([
        {
          id: 'conv-1',
          channel: 'email',
          subject: 'Test',
          status: 'open',
          lastMessageAt: null,
          unreadCount: 0,
          messages: [],
        },
      ] as any)
      mockPrisma.conversation.count.mockResolvedValue(1)

      const result = await service.getContactConversations(mockRequest, 'contact-1', { limit: 10, offset: 0 })

      expect(result.conversations[0].lastMessageAt).toBeNull()
    })
  })
})
