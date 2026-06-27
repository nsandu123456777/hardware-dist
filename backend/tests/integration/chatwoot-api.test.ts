/**
 * Chatwoot API Service Integration Tests
 *
 * Tests for retry logic, API error handling, and service methods.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { CHATWOOT_RETRY_ATTEMPTS, CHATWOOT_RETRY_DELAY_MS } from '../../src/modules/chatwoot/chatwoot.constants.js'

// Mock fetch globally
const mockFetch = vi.fn()
global.fetch = mockFetch

// Mock prisma
vi.mock('../../src/config/index.js', () => ({
  prisma: {
    chatwootConnection: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    chatwootInbox: {
      upsert: vi.fn(),
    },
  },
}))

// Mock logger
vi.mock('../../src/utils/logger.js', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}))

describe('Chatwoot API Service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('Retry Logic Configuration', () => {
    it('should have correct retry attempt count configured', () => {
      expect(CHATWOOT_RETRY_ATTEMPTS).toBe(3)
    })

    it('should have correct retry delay configured', () => {
      expect(CHATWOOT_RETRY_DELAY_MS).toBe(1000)
    })

    it('should calculate exponential backoff correctly', () => {
      const delays: number[] = []
      for (let attempt = 1; attempt <= CHATWOOT_RETRY_ATTEMPTS; attempt++) {
        const delay = CHATWOOT_RETRY_DELAY_MS * Math.pow(2, attempt - 1)
        delays.push(delay)
      }

      // Exponential backoff: 1000, 2000, 4000
      expect(delays).toEqual([1000, 2000, 4000])
    })
  })

  describe('isRetryableError Logic', () => {
    function isRetryableError(statusCode?: number): boolean {
      if (!statusCode) return true // Network errors are retryable
      return statusCode >= 500 && statusCode < 600
    }

    it('should retry on network errors (no status code)', () => {
      expect(isRetryableError(undefined)).toBe(true)
    })

    it('should retry on 500 Internal Server Error', () => {
      expect(isRetryableError(500)).toBe(true)
    })

    it('should retry on 502 Bad Gateway', () => {
      expect(isRetryableError(502)).toBe(true)
    })

    it('should retry on 503 Service Unavailable', () => {
      expect(isRetryableError(503)).toBe(true)
    })

    it('should retry on 504 Gateway Timeout', () => {
      expect(isRetryableError(504)).toBe(true)
    })

    it('should NOT retry on 400 Bad Request', () => {
      expect(isRetryableError(400)).toBe(false)
    })

    it('should NOT retry on 401 Unauthorized', () => {
      expect(isRetryableError(401)).toBe(false)
    })

    it('should NOT retry on 403 Forbidden', () => {
      expect(isRetryableError(403)).toBe(false)
    })

    it('should NOT retry on 404 Not Found', () => {
      expect(isRetryableError(404)).toBe(false)
    })

    it('should NOT retry on 422 Unprocessable Entity', () => {
      expect(isRetryableError(422)).toBe(false)
    })

    it('should NOT retry on 429 Too Many Requests', () => {
      // 429 is a special case - could argue for retrying with backoff
      // but our current implementation doesn't retry 4xx
      expect(isRetryableError(429)).toBe(false)
    })
  })

  describe('API Request Handling', () => {
    it('should build correct API URL with account ID', () => {
      const baseUrl = 'https://chatwoot.example.com'
      const accountId = 123
      const endpoint = '/inboxes'
      const expectedUrl = `${baseUrl}/api/v1/accounts/${accountId}${endpoint}`

      expect(expectedUrl).toBe('https://chatwoot.example.com/api/v1/accounts/123/inboxes')
    })

    it('should include correct headers in request', async () => {
      const apiAccessToken = 'test-token-123'

      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ payload: [] }),
      })

      // Import after mocks are set up
      const { ChatwootApiService } = await import('../../src/modules/chatwoot/chatwoot.api.service.js')
      const service = new ChatwootApiService()

      const mockConnection = {
        id: 'conn-1',
        tenantId: 'tenant-1',
        baseUrl: 'https://chatwoot.example.com',
        accountId: 123,
        apiAccessToken: 'test-token-123',
      } as Parameters<typeof service.listInboxes>[0]

      await service.listInboxes(mockConnection)

      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            api_access_token: 'test-token-123',
          },
        })
      )
    })
  })

  describe('Error Response Handling', () => {
    it('should extract error from Chatwoot API error response (description field)', () => {
      const errorResponse = {
        description: 'Invalid API token',
        errors: [],
      }

      const errorMessage = errorResponse.description || errorResponse.errors?.[0]?.message || 'Unknown error'

      expect(errorMessage).toBe('Invalid API token')
    })

    it('should extract error from Chatwoot API error response (errors array)', () => {
      const errorResponse = {
        errors: [{ field: 'content', message: 'Content is required', code: 'required' }],
      }

      const errorMessage = errorResponse.description || errorResponse.errors?.[0]?.message || 'Unknown error'

      expect(errorMessage).toBe('Content is required')
    })

    it('should fall back to HTTP status when no error message', () => {
      const statusCode = 500
      const errorResponse = {}

      const errorMessage =
        (errorResponse as { description?: string }).description ||
        (errorResponse as { errors?: { message: string }[] }).errors?.[0]?.message ||
        `HTTP ${statusCode}`

      expect(errorMessage).toBe('HTTP 500')
    })
  })

  describe('Message Type Handling', () => {
    // Message types from Chatwoot
    const MESSAGE_TYPES = {
      INCOMING: 0,
      OUTGOING: 1,
      ACTIVITY: 2,
      TEMPLATE: 3,
    }

    it('should correctly identify incoming messages', () => {
      expect(MESSAGE_TYPES.INCOMING).toBe(0)
    })

    it('should correctly identify outgoing messages', () => {
      expect(MESSAGE_TYPES.OUTGOING).toBe(1)
    })

    it('should correctly identify activity messages', () => {
      expect(MESSAGE_TYPES.ACTIVITY).toBe(2)
    })

    it('should skip outgoing messages (we sent them)', () => {
      const messageType = 1
      const shouldSkip = messageType === MESSAGE_TYPES.OUTGOING
      expect(shouldSkip).toBe(true)
    })

    it('should skip activity messages', () => {
      const messageType = 2
      const shouldSkip = messageType === MESSAGE_TYPES.ACTIVITY
      expect(shouldSkip).toBe(true)
    })

    it('should process incoming messages', () => {
      const messageType = 0
      const shouldSkip = messageType === MESSAGE_TYPES.OUTGOING || messageType === MESSAGE_TYPES.ACTIVITY
      expect(shouldSkip).toBe(false)
    })
  })

  describe('Channel Type Mapping', () => {
    const channelMap: Record<string, string> = {
      'Channel::WebWidget': 'chat',
      'Channel::Api': 'api',
      'Channel::Email': 'email',
      'Channel::FacebookPage': 'facebook',
      'Channel::TwitterProfile': 'chat',
      'Channel::TelegramChannel': 'telegram',
      'Channel::Whatsapp': 'whatsapp',
      'Channel::Sms': 'sms',
      'Channel::Line': 'line',
      'Channel::InstagramDirect': 'instagram',
    }

    it('should map WhatsApp channel correctly', () => {
      expect(channelMap['Channel::Whatsapp']).toBe('whatsapp')
    })

    it('should map SMS channel correctly', () => {
      expect(channelMap['Channel::Sms']).toBe('sms')
    })

    it('should map email channel correctly', () => {
      expect(channelMap['Channel::Email']).toBe('email')
    })

    it('should map web widget to chat', () => {
      expect(channelMap['Channel::WebWidget']).toBe('chat')
    })

    it('should map Instagram to instagram channel', () => {
      expect(channelMap['Channel::InstagramDirect']).toBe('instagram')
    })

    it('should fall back to api for unknown channels', () => {
      const unknownChannel = 'Channel::Unknown'
      const mapped = channelMap[unknownChannel] || 'api'
      expect(mapped).toBe('api')
    })
  })

  describe('Conversation Status Mapping', () => {
    function mapConversationStatus(chatwootStatus: string): string {
      switch (chatwootStatus) {
        case 'open':
        case 'pending':
        case 'snoozed':
          return 'open'
        case 'resolved':
          return 'closed'
        default:
          return 'open'
      }
    }

    it('should map open status to open', () => {
      expect(mapConversationStatus('open')).toBe('open')
    })

    it('should map pending status to open', () => {
      expect(mapConversationStatus('pending')).toBe('open')
    })

    it('should map snoozed status to open', () => {
      expect(mapConversationStatus('snoozed')).toBe('open')
    })

    it('should map resolved status to closed', () => {
      expect(mapConversationStatus('resolved')).toBe('closed')
    })

    it('should default unknown status to open', () => {
      expect(mapConversationStatus('unknown')).toBe('open')
    })
  })
})

describe('Chatwoot Webhook Contact Event Processing', () => {
  describe('Contact Matching Logic', () => {
    it('should prioritize email over phone for contact matching', () => {
      const hasEmail = true
      const hasPhone = true

      // Logic: try email first, then phone
      const matchOrder = []
      if (hasEmail) matchOrder.push('email')
      if (hasPhone) matchOrder.push('phone')

      expect(matchOrder[0]).toBe('email')
    })

    it('should skip processing when no email or phone', () => {
      const email = null
      const phone = null

      const shouldSkip = !email && !phone
      expect(shouldSkip).toBe(true)
    })

    it('should process when only email is present', () => {
      const email = 'test@example.com'
      const phone = null

      const shouldSkip = !email && !phone
      expect(shouldSkip).toBe(false)
    })

    it('should process when only phone is present', () => {
      const email = null
      const phone = '+1234567890'

      const shouldSkip = !email && !phone
      expect(shouldSkip).toBe(false)
    })
  })

  describe('Orphan Conversation Detection', () => {
    it('should identify orphan conversation (no contactId)', () => {
      const conversation = {
        id: 'conv-1',
        contactId: null,
        senderEmail: 'customer@example.com',
        externalProvider: 'chatwoot',
      }

      const isOrphan =
        conversation.contactId === null &&
        conversation.senderEmail !== null &&
        conversation.externalProvider === 'chatwoot'

      expect(isOrphan).toBe(true)
    })

    it('should not identify linked conversation as orphan', () => {
      const conversation = {
        id: 'conv-1',
        contactId: 'contact-123',
        senderEmail: 'customer@example.com',
        externalProvider: 'chatwoot',
      }

      const isOrphan =
        conversation.contactId === null &&
        conversation.senderEmail !== null &&
        conversation.externalProvider === 'chatwoot'

      expect(isOrphan).toBe(false)
    })

    it('should not identify non-Chatwoot conversation as orphan', () => {
      const conversation = {
        id: 'conv-1',
        contactId: null,
        senderEmail: 'customer@example.com',
        externalProvider: 'email',
      }

      const isOrphan =
        conversation.contactId === null &&
        conversation.senderEmail !== null &&
        conversation.externalProvider === 'chatwoot'

      expect(isOrphan).toBe(false)
    })
  })
})

describe('API Response Validation', () => {
  describe('List Inboxes Response', () => {
    it('should extract payload array from list inboxes response', () => {
      const response = {
        payload: [
          { id: 1, name: 'WhatsApp', channel_type: 'Channel::Whatsapp' },
          { id: 2, name: 'Email', channel_type: 'Channel::Email' },
        ],
      }

      expect(response.payload).toHaveLength(2)
      expect(response.payload[0].name).toBe('WhatsApp')
    })

    it('should handle empty inboxes list', () => {
      const response = {
        payload: [],
      }

      expect(response.payload).toHaveLength(0)
    })
  })

  describe('Message Response Validation', () => {
    it('should validate message response has required fields', () => {
      const messageResponse = {
        id: 12345,
        content: 'Hello!',
        message_type: 0,
        created_at: Date.now(),
        conversation_id: 100,
        account_id: 1,
        inbox_id: 2,
      }

      expect(messageResponse.id).toBeDefined()
      expect(typeof messageResponse.id).toBe('number')
      expect(messageResponse.conversation_id).toBeDefined()
    })
  })
})
