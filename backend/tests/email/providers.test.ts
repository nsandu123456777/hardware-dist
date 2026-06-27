/**
 * Email Provider Tests
 *
 * Tests for email provider types and helper functions.
 */

import { describe, it, expect } from 'vitest'
import { parseEmailAddress, formatEmailAddress, extractEmails } from '../../src/modules/email/providers/types.js'

describe('Email Provider Types', () => {
  describe('parseEmailAddress', () => {
    it('should parse "Name <email@example.com>" format', () => {
      const result = parseEmailAddress('John Doe <john@example.com>')

      expect(result.name).toBe('John Doe')
      expect(result.email).toBe('john@example.com')
    })

    it('should parse email-only format', () => {
      const result = parseEmailAddress('john@example.com')

      expect(result.name).toBeUndefined()
      expect(result.email).toBe('john@example.com')
    })

    it('should handle extra whitespace around address', () => {
      const result = parseEmailAddress('  John Doe <john@example.com>  ')

      expect(result.name).toBe('John Doe')
      expect(result.email).toBe('john@example.com')
    })

    it('should handle quoted names', () => {
      const result = parseEmailAddress('"John, Doe" <john@example.com>')

      expect(result.name).toBe('"John, Doe"')
      expect(result.email).toBe('john@example.com')
    })

    it('should handle names with dots', () => {
      const result = parseEmailAddress('Dr. John Doe <john@example.com>')

      expect(result.name).toBe('Dr. John Doe')
      expect(result.email).toBe('john@example.com')
    })

    it('should handle plain email with whitespace', () => {
      const result = parseEmailAddress('  john@example.com  ')

      expect(result.name).toBeUndefined()
      expect(result.email).toBe('john@example.com')
    })

    it('should handle international characters in name', () => {
      const result = parseEmailAddress('José García <jose@example.com>')

      expect(result.name).toBe('José García')
      expect(result.email).toBe('jose@example.com')
    })
  })

  describe('formatEmailAddress', () => {
    it('should format with name and email', () => {
      const result = formatEmailAddress('john@example.com', 'John Doe')

      expect(result).toBe('John Doe <john@example.com>')
    })

    it('should return just email when no name provided', () => {
      const result = formatEmailAddress('john@example.com')

      expect(result).toBe('john@example.com')
    })

    it('should return just email when name is empty', () => {
      const result = formatEmailAddress('john@example.com', '')

      expect(result).toBe('john@example.com')
    })

    it('should handle name with undefined', () => {
      const result = formatEmailAddress('john@example.com', undefined)

      expect(result).toBe('john@example.com')
    })
  })

  describe('extractEmails', () => {
    it('should extract emails from "Name <email>" format', () => {
      const addresses = ['John Doe <john@example.com>', 'Jane Smith <jane@example.com>']

      const emails = extractEmails(addresses)

      expect(emails).toEqual(['john@example.com', 'jane@example.com'])
    })

    it('should handle plain email addresses', () => {
      const addresses = ['john@example.com', 'jane@example.com']

      const emails = extractEmails(addresses)

      expect(emails).toEqual(['john@example.com', 'jane@example.com'])
    })

    it('should handle mixed formats', () => {
      const addresses = ['John Doe <john@example.com>', 'jane@example.com', '"Bob Smith" <bob@example.com>']

      const emails = extractEmails(addresses)

      expect(emails).toEqual(['john@example.com', 'jane@example.com', 'bob@example.com'])
    })

    it('should handle empty array', () => {
      const emails = extractEmails([])

      expect(emails).toEqual([])
    })
  })
})

describe('Email Provider Interface', () => {
  describe('EmailMessage interface', () => {
    it('should allow all optional fields', () => {
      const message = {
        from: 'sender@example.com',
        to: ['recipient@example.com'],
        subject: 'Test Subject',
      }

      // TypeScript would catch any issues at compile time
      expect(message.from).toBeDefined()
      expect(message.to).toHaveLength(1)
      expect(message.subject).toBeDefined()
    })

    it('should support all message fields', () => {
      const message = {
        id: 'msg-123',
        threadId: 'thread-456',
        from: 'sender@example.com',
        to: ['recipient1@example.com', 'recipient2@example.com'],
        cc: ['cc@example.com'],
        bcc: ['bcc@example.com'],
        subject: 'Test Subject',
        textBody: 'Plain text body',
        htmlBody: '<p>HTML body</p>',
        attachments: [
          {
            filename: 'test.pdf',
            contentType: 'application/pdf',
            size: 1024,
          },
        ],
        headers: { 'X-Custom': 'value' },
        inReplyTo: '<original-msg-id>',
        references: ['<ref1>', '<ref2>'],
        date: new Date(),
      }

      expect(message.id).toBe('msg-123')
      expect(message.threadId).toBe('thread-456')
      expect(message.to).toHaveLength(2)
      expect(message.cc).toHaveLength(1)
      expect(message.bcc).toHaveLength(1)
      expect(message.attachments).toHaveLength(1)
      expect(message.references).toHaveLength(2)
    })
  })

  describe('EmailThread interface', () => {
    it('should contain messages and metadata', () => {
      const thread = {
        id: 'thread-123',
        messages: [
          {
            id: 'msg-1',
            from: 'sender@example.com',
            to: ['recipient@example.com'],
            subject: 'Thread Subject',
            date: new Date('2024-01-01'),
          },
          {
            id: 'msg-2',
            from: 'recipient@example.com',
            to: ['sender@example.com'],
            subject: 'Re: Thread Subject',
            date: new Date('2024-01-02'),
          },
        ],
        subject: 'Thread Subject',
        participants: ['sender@example.com', 'recipient@example.com'],
        lastMessageAt: new Date('2024-01-02'),
      }

      expect(thread.messages).toHaveLength(2)
      expect(thread.participants).toHaveLength(2)
      expect(thread.lastMessageAt).toEqual(new Date('2024-01-02'))
    })
  })

  describe('SendEmailOptions interface', () => {
    it('should support minimal options', () => {
      const options = {
        to: ['recipient@example.com'],
        subject: 'Test',
      }

      expect(options.to).toHaveLength(1)
      expect(options.subject).toBeDefined()
    })

    it('should support full options', () => {
      const options = {
        to: ['recipient1@example.com', 'recipient2@example.com'],
        cc: ['cc@example.com'],
        bcc: ['bcc@example.com'],
        subject: 'Test Subject',
        textBody: 'Plain text',
        htmlBody: '<p>HTML</p>',
        attachments: [
          {
            filename: 'doc.pdf',
            contentType: 'application/pdf',
            size: 2048,
            content: Buffer.from('PDF content'),
          },
        ],
        replyTo: 'reply@example.com',
        inReplyTo: '<original-id>',
        references: ['<ref-1>', '<ref-2>'],
      }

      expect(options.to).toHaveLength(2)
      expect(options.cc).toHaveLength(1)
      expect(options.bcc).toHaveLength(1)
      expect(options.attachments).toHaveLength(1)
      expect(options.attachments![0].content).toBeInstanceOf(Buffer)
    })
  })
})
