import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ContactService } from '../../src/modules/contacts/contact.service.js'
import { ContactController } from '../../src/modules/contacts/contact.controller.js'
import { NotFoundError } from '../../src/utils/errors.js'

describe('ContactController - Timeline and Conversations Routes', () => {
  let controller: ContactController
  let mockService: ContactService

  beforeEach(() => {
    // Create a mock service with the methods we need
    mockService = {
      getContactTimeline: vi.fn(),
      getContactConversations: vi.fn(),
    } as unknown as ContactService

    controller = new ContactController(mockService)
  })

  describe('getContactTimeline', () => {
    it('returns 200 with timeline data', async () => {
      const mockTimeline = {
        items: [
          {
            id: 'activity-1',
            type: 'quote_event',
            subject: 'Quote sent',
            description: 'Sent quote',
            timestamp: '2026-01-18T10:00:00Z',
            quoteEventType: 'sent',
            invoiceEventType: null,
            dealEventType: null,
            bookingEventType: null,
            quote: {
              id: 'quote-1',
              quoteNumber: 'Q-001',
              total: 1000,
              status: 'sent',
            },
            owner: {
              id: 'user-1',
              firstName: 'John',
              lastName: 'Doe',
            },
          },
        ],
        total: 1,
        limit: 30,
        offset: 0,
        hasMore: false,
      }

      ;(mockService.getContactTimeline as any).mockResolvedValue(mockTimeline)

      const mockRequest = {
        params: { id: 'contact-1' },
        query: {},
        tenant: { id: 'tenant-1' },
        user: { userId: 'user-1' },
      }

      const mockReply = {
        status: vi.fn().mockReturnThis(),
        send: vi.fn().mockReturnThis(),
      }

      await controller.getContactTimeline(mockRequest as any, mockReply as any)

      expect(mockService.getContactTimeline).toHaveBeenCalledWith(mockRequest, 'contact-1', { limit: 30, offset: 0 })
      expect(mockReply.status).toHaveBeenCalledWith(200)
      expect(mockReply.send).toHaveBeenCalledWith({
        success: true,
        data: mockTimeline,
      })
    })

    it('passes query parameters to service', async () => {
      const mockTimeline = {
        items: [],
        total: 0,
        limit: 20,
        offset: 10,
        hasMore: false,
      }

      ;(mockService.getContactTimeline as any).mockResolvedValue(mockTimeline)

      const mockRequest = {
        params: { id: 'contact-1' },
        query: { limit: '20', offset: '10', type: 'quote_event' },
        tenant: { id: 'tenant-1' },
        user: { userId: 'user-1' },
      }

      const mockReply = {
        status: vi.fn().mockReturnThis(),
        send: vi.fn().mockReturnThis(),
      }

      await controller.getContactTimeline(mockRequest as any, mockReply as any)

      expect(mockService.getContactTimeline).toHaveBeenCalledWith(mockRequest, 'contact-1', {
        limit: 20,
        offset: 10,
        type: 'quote_event',
      })
    })

    it('handles service NotFoundError', async () => {
      ;(mockService.getContactTimeline as any).mockRejectedValue(new NotFoundError('Contact', 'invalid-id'))

      const mockRequest = {
        params: { id: 'invalid-id' },
        query: {},
        tenant: { id: 'tenant-1' },
        user: { userId: 'user-1' },
      }

      const mockReply = {
        status: vi.fn().mockReturnThis(),
        send: vi.fn().mockReturnThis(),
      }

      await expect(controller.getContactTimeline(mockRequest as any, mockReply as any)).rejects.toThrow(NotFoundError)
    })

    it('returns 400 for invalid query parameters', async () => {
      const mockRequest = {
        params: { id: 'contact-1' },
        query: { limit: 'invalid', offset: 'invalid' },
        tenant: { id: 'tenant-1' },
        user: { userId: 'user-1' },
      }

      const mockReply = {
        status: vi.fn().mockReturnThis(),
        send: vi.fn().mockReturnThis(),
      }

      await controller.getContactTimeline(mockRequest as any, mockReply as any)

      expect(mockReply.status).toHaveBeenCalledWith(400)
      expect(mockReply.send).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            message: 'Validation failed',
          }),
        })
      )
    })

    it('accepts type as array', async () => {
      const mockTimeline = {
        items: [],
        total: 0,
        limit: 30,
        offset: 0,
        hasMore: false,
      }

      ;(mockService.getContactTimeline as any).mockResolvedValue(mockTimeline)

      const mockRequest = {
        params: { id: 'contact-1' },
        query: { type: ['quote_event', 'invoice_event'] },
        tenant: { id: 'tenant-1' },
        user: { userId: 'user-1' },
      }

      const mockReply = {
        status: vi.fn().mockReturnThis(),
        send: vi.fn().mockReturnThis(),
      }

      await controller.getContactTimeline(mockRequest as any, mockReply as any)

      expect(mockService.getContactTimeline).toHaveBeenCalledWith(mockRequest, 'contact-1', {
        limit: 30,
        offset: 0,
        type: ['quote_event', 'invoice_event'],
      })
    })
  })

  describe('getContactConversations', () => {
    it('returns 200 with conversations list', async () => {
      const mockConversations = {
        conversations: [
          {
            id: 'conv-1',
            subject: 'Test conversation',
            channel: 'email',
            status: 'open',
            lastMessageAt: '2026-01-18T10:00:00Z',
            lastMessagePreview: 'Preview text',
            unreadCount: 2,
          },
        ],
        total: 1,
        limit: 15,
        offset: 0,
        hasMore: false,
      }

      ;(mockService.getContactConversations as any).mockResolvedValue(mockConversations)

      const mockRequest = {
        params: { id: 'contact-1' },
        query: {},
        tenant: { id: 'tenant-1' },
        user: { userId: 'user-1' },
      }

      const mockReply = {
        status: vi.fn().mockReturnThis(),
        send: vi.fn().mockReturnThis(),
      }

      await controller.getContactConversations(mockRequest as any, mockReply as any)

      expect(mockService.getContactConversations).toHaveBeenCalledWith(mockRequest, 'contact-1', {
        limit: 15,
        offset: 0,
      })
      expect(mockReply.status).toHaveBeenCalledWith(200)
      expect(mockReply.send).toHaveBeenCalledWith({
        success: true,
        data: mockConversations,
      })
    })

    it('accepts limit and offset query params', async () => {
      const mockConversations = {
        conversations: [],
        total: 0,
        limit: 5,
        offset: 10,
        hasMore: false,
      }

      ;(mockService.getContactConversations as any).mockResolvedValue(mockConversations)

      const mockRequest = {
        params: { id: 'contact-1' },
        query: { limit: '5', offset: '10' },
        tenant: { id: 'tenant-1' },
        user: { userId: 'user-1' },
      }

      const mockReply = {
        status: vi.fn().mockReturnThis(),
        send: vi.fn().mockReturnThis(),
      }

      await controller.getContactConversations(mockRequest as any, mockReply as any)

      expect(mockService.getContactConversations).toHaveBeenCalledWith(mockRequest, 'contact-1', {
        limit: 5,
        offset: 10,
      })
      expect(mockReply.status).toHaveBeenCalledWith(200)
    })

    it('uses default values when no query params provided', async () => {
      const mockConversations = {
        conversations: [],
        total: 0,
        limit: 15,
        offset: 0,
        hasMore: false,
      }

      ;(mockService.getContactConversations as any).mockResolvedValue(mockConversations)

      const mockRequest = {
        params: { id: 'contact-1' },
        query: {},
        tenant: { id: 'tenant-1' },
        user: { userId: 'user-1' },
      }

      const mockReply = {
        status: vi.fn().mockReturnThis(),
        send: vi.fn().mockReturnThis(),
      }

      await controller.getContactConversations(mockRequest as any, mockReply as any)

      expect(mockService.getContactConversations).toHaveBeenCalledWith(mockRequest, 'contact-1', {
        limit: 15,
        offset: 0,
      })
    })

    it('returns 400 for invalid query parameters', async () => {
      const mockRequest = {
        params: { id: 'contact-1' },
        query: { limit: 'invalid' },
        tenant: { id: 'tenant-1' },
        user: { userId: 'user-1' },
      }

      const mockReply = {
        status: vi.fn().mockReturnThis(),
        send: vi.fn().mockReturnThis(),
      }

      await controller.getContactConversations(mockRequest as any, mockReply as any)

      expect(mockReply.status).toHaveBeenCalledWith(400)
      expect(mockReply.send).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            message: 'Validation failed',
          }),
        })
      )
    })

    it('enforces max limit of 50', async () => {
      const mockRequest = {
        params: { id: 'contact-1' },
        query: { limit: '100' },
        tenant: { id: 'tenant-1' },
        user: { userId: 'user-1' },
      }

      const mockReply = {
        status: vi.fn().mockReturnThis(),
        send: vi.fn().mockReturnThis(),
      }

      await controller.getContactConversations(mockRequest as any, mockReply as any)

      expect(mockReply.status).toHaveBeenCalledWith(400)
      expect(mockReply.send).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            message: 'Validation failed',
          }),
        })
      )
    })

    it('handles service NotFoundError', async () => {
      ;(mockService.getContactConversations as any).mockRejectedValue(new NotFoundError('Contact', 'invalid-id'))

      const mockRequest = {
        params: { id: 'invalid-id' },
        query: {},
        tenant: { id: 'tenant-1' },
        user: { userId: 'user-1' },
      }

      const mockReply = {
        status: vi.fn().mockReturnThis(),
        send: vi.fn().mockReturnThis(),
      }

      await expect(controller.getContactConversations(mockRequest as any, mockReply as any)).rejects.toThrow(
        NotFoundError
      )
    })
  })
})
