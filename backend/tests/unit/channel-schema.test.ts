/**
 * Channel Schema Validation Tests
 *
 * Tests for Zod validation schemas for all channel types.
 */

import { describe, it, expect } from 'vitest'
import {
  twilioSmsSchema,
  twilioWhatsappSchema,
  telegramSchema,
  facebookSchema,
  instagramSchema,
  webChatSchema,
} from '../../src/modules/channels/channel.schema.js'

describe('Channel Schemas', () => {
  // =========================================================================
  // Whitespace Handling Tests (applies to all schemas)
  // =========================================================================
  describe('Whitespace Handling', () => {
    it('should trim whitespace from Twilio credentials', () => {
      const withWhitespace = {
        phoneNumber: '  +12025551234  ',
        accountSid: '  AC' + 'a'.repeat(32) + '  ',
        authToken: '  ' + 'a'.repeat(32) + '  ',
      }
      const result = twilioSmsSchema.safeParse(withWhitespace)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.phoneNumber).toBe('+12025551234')
        expect(result.data.accountSid).toBe('AC' + 'a'.repeat(32))
        expect(result.data.authToken).toBe('a'.repeat(32))
      }
    })

    it('should trim whitespace from Telegram bot token', () => {
      const withWhitespace = {
        botToken: '  123456789:ABCdefGHIjklMNOpqrsTUVwxyz1234567890  ',
      }
      const result = telegramSchema.safeParse(withWhitespace)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.botToken).toBe('123456789:ABCdefGHIjklMNOpqrsTUVwxyz1234567890')
      }
    })

    it('should trim whitespace from Facebook credentials', () => {
      const withWhitespace = {
        pageId: '  123456789012345  ',
        pageAccessToken: '  EAABsbCS1iHgBAexampletoken  ',
      }
      const result = facebookSchema.safeParse(withWhitespace)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.pageId).toBe('123456789012345')
        expect(result.data.pageAccessToken).toBe('EAABsbCS1iHgBAexampletoken')
      }
    })

    it('should trim whitespace from Instagram credentials', () => {
      const withWhitespace = {
        pageId: '  123456789012345  ',
        pageAccessToken: '  EAABsbCS1iHgBAexampletoken  ',
      }
      const result = instagramSchema.safeParse(withWhitespace)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.pageId).toBe('123456789012345')
      }
    })

    it('should trim whitespace from web chat config', () => {
      const withWhitespace = {
        websiteUrl: '  https://example.com  ',
        welcomeTitle: '  Hello!  ',
        welcomeTagline: '  How can we help?  ',
        primaryColor: '  #1F93FF  ',
      }
      const result = webChatSchema.safeParse(withWhitespace)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.websiteUrl).toBe('https://example.com')
        expect(result.data.welcomeTitle).toBe('Hello!')
        expect(result.data.welcomeTagline).toBe('How can we help?')
        expect(result.data.primaryColor).toBe('#1F93FF')
      }
    })

    it('should reject whitespace-only strings as empty', () => {
      const whitespaceOnly = {
        phoneNumber: '   ',
        accountSid: '   ',
        authToken: '   ',
      }
      const result = twilioSmsSchema.safeParse(whitespaceOnly)
      expect(result.success).toBe(false)
    })

    it('should handle newlines and tabs from copy-paste', () => {
      const withNewlines = {
        phoneNumber: '\n+12025551234\n',
        accountSid: '\tAC' + 'a'.repeat(32) + '\t',
        authToken: '\n\t' + 'a'.repeat(32) + '\t\n',
      }
      const result = twilioSmsSchema.safeParse(withNewlines)
      expect(result.success).toBe(true)
    })
  })

  // =========================================================================
  // Twilio SMS Schema Tests
  // =========================================================================
  describe('twilioSmsSchema', () => {
    const validTwilioCredentials = {
      phoneNumber: '+12025551234',
      accountSid: 'AC' + 'a'.repeat(32),
      authToken: 'a'.repeat(32),
    }

    it('should accept valid Twilio credentials', () => {
      const result = twilioSmsSchema.safeParse(validTwilioCredentials)
      expect(result.success).toBe(true)
    })

    it('should reject phone number without +', () => {
      const invalid = {
        ...validTwilioCredentials,
        phoneNumber: '12025551234',
      }
      const result = twilioSmsSchema.safeParse(invalid)
      expect(result.success).toBe(false)
    })

    it('should reject phone number with letters', () => {
      const invalid = {
        ...validTwilioCredentials,
        phoneNumber: '+1202ABC1234',
      }
      const result = twilioSmsSchema.safeParse(invalid)
      expect(result.success).toBe(false)
    })

    it('should reject account SID not starting with AC', () => {
      const invalid = {
        ...validTwilioCredentials,
        accountSid: 'XX' + 'a'.repeat(32),
      }
      const result = twilioSmsSchema.safeParse(invalid)
      expect(result.success).toBe(false)
    })

    it('should reject account SID with wrong length', () => {
      const invalid = {
        ...validTwilioCredentials,
        accountSid: 'AC' + 'a'.repeat(10),
      }
      const result = twilioSmsSchema.safeParse(invalid)
      expect(result.success).toBe(false)
    })

    it('should reject short auth token', () => {
      const invalid = {
        ...validTwilioCredentials,
        authToken: 'short',
      }
      const result = twilioSmsSchema.safeParse(invalid)
      expect(result.success).toBe(false)
    })

    it('should reject empty auth token', () => {
      const invalid = {
        ...validTwilioCredentials,
        authToken: '',
      }
      const result = twilioSmsSchema.safeParse(invalid)
      expect(result.success).toBe(false)
    })

    it('should accept international phone numbers', () => {
      const internationalNumbers = [
        '+442071234567', // UK
        '+33123456789', // France
        '+81312345678', // Japan
        '+27123456789', // South Africa
        '+8613812345678', // China
      ]

      for (const phoneNumber of internationalNumbers) {
        const valid = { ...validTwilioCredentials, phoneNumber }
        const result = twilioSmsSchema.safeParse(valid)
        expect(result.success, `Should accept ${phoneNumber}`).toBe(true)
      }
    })

    it('should reject too long phone numbers', () => {
      const invalid = {
        ...validTwilioCredentials,
        phoneNumber: '+1234567890123456789', // Too many digits
      }
      const result = twilioSmsSchema.safeParse(invalid)
      expect(result.success).toBe(false)
    })
  })

  describe('twilioWhatsappSchema', () => {
    it('should accept same format as SMS (shared schema)', () => {
      const valid = {
        phoneNumber: '+12025551234',
        accountSid: 'AC' + 'a'.repeat(32),
        authToken: 'a'.repeat(32),
      }
      const result = twilioWhatsappSchema.safeParse(valid)
      expect(result.success).toBe(true)
    })

    it('should reject invalid credentials like SMS schema', () => {
      const invalid = {
        phoneNumber: 'invalid',
        accountSid: 'invalid',
        authToken: 'short',
      }
      const result = twilioWhatsappSchema.safeParse(invalid)
      expect(result.success).toBe(false)
    })
  })

  describe('telegramSchema', () => {
    it('should accept valid bot token', () => {
      const valid = {
        botToken: '123456789:ABCdefGHIjklMNOpqrsTUVwxyz1234567890',
      }
      const result = telegramSchema.safeParse(valid)
      expect(result.success).toBe(true)
    })

    it('should accept bot token with hyphens and underscores', () => {
      const valid = {
        botToken: '123456789:ABC_def-GHI_jkl-MNO_pqr-STU_vwx-yz1',
      }
      const result = telegramSchema.safeParse(valid)
      expect(result.success).toBe(true)
    })

    it('should reject token without colon', () => {
      const invalid = {
        botToken: '123456789ABCdefGHIjklMNOpqrsTUVwxyz12345',
      }
      const result = telegramSchema.safeParse(invalid)
      expect(result.success).toBe(false)
    })

    it('should reject token without numeric prefix', () => {
      const invalid = {
        botToken: 'ABC:ABCdefGHIjklMNOpqrsTUVwxyz1234567890',
      }
      const result = telegramSchema.safeParse(invalid)
      expect(result.success).toBe(false)
    })

    it('should reject empty bot token', () => {
      const invalid = { botToken: '' }
      const result = telegramSchema.safeParse(invalid)
      expect(result.success).toBe(false)
    })

    it('should reject short token after colon', () => {
      const invalid = {
        botToken: '123456789:short',
      }
      const result = telegramSchema.safeParse(invalid)
      expect(result.success).toBe(false)
    })
  })

  describe('facebookSchema', () => {
    const validFacebookCredentials = {
      pageId: '123456789012345',
      pageAccessToken: 'EAABsbCS1iHgBAexampletoken',
    }

    it('should accept valid Facebook credentials', () => {
      const result = facebookSchema.safeParse(validFacebookCredentials)
      expect(result.success).toBe(true)
    })

    it('should reject non-numeric page ID', () => {
      const invalid = {
        ...validFacebookCredentials,
        pageId: 'my-page-name',
      }
      const result = facebookSchema.safeParse(invalid)
      expect(result.success).toBe(false)
    })

    it('should reject page ID with letters', () => {
      const invalid = {
        ...validFacebookCredentials,
        pageId: '12345abc67890',
      }
      const result = facebookSchema.safeParse(invalid)
      expect(result.success).toBe(false)
    })

    it('should reject empty page ID', () => {
      const invalid = {
        ...validFacebookCredentials,
        pageId: '',
      }
      const result = facebookSchema.safeParse(invalid)
      expect(result.success).toBe(false)
    })

    it('should reject empty page access token', () => {
      const invalid = {
        ...validFacebookCredentials,
        pageAccessToken: '',
      }
      const result = facebookSchema.safeParse(invalid)
      expect(result.success).toBe(false)
    })

    it('should accept long page IDs', () => {
      const valid = {
        ...validFacebookCredentials,
        pageId: '1234567890123456789',
      }
      const result = facebookSchema.safeParse(valid)
      expect(result.success).toBe(true)
    })
  })

  describe('instagramSchema', () => {
    it('should accept valid Instagram credentials (same as Facebook)', () => {
      const valid = {
        pageId: '123456789012345',
        pageAccessToken: 'EAABsbCS1iHgBAexampletoken',
      }
      const result = instagramSchema.safeParse(valid)
      expect(result.success).toBe(true)
    })

    it('should have specific error message for page ID', () => {
      const invalid = {
        pageId: '',
        pageAccessToken: 'token',
      }
      const result = instagramSchema.safeParse(invalid)
      expect(result.success).toBe(false)
      if (!result.success) {
        const pageIdError = result.error.issues.find((issue) => issue.path.includes('pageId'))
        expect(pageIdError?.message).toContain('Facebook Page ID')
      }
    })
  })

  describe('webChatSchema', () => {
    it('should accept valid web chat config', () => {
      const valid = {
        websiteUrl: 'https://example.com',
        welcomeTitle: 'Hi there!',
        welcomeTagline: 'How can we help?',
        primaryColor: '#1F93FF',
      }
      const result = webChatSchema.safeParse(valid)
      expect(result.success).toBe(true)
    })

    it('should accept minimal config (only URL)', () => {
      const valid = {
        websiteUrl: 'https://example.com',
      }
      const result = webChatSchema.safeParse(valid)
      expect(result.success).toBe(true)
    })

    it('should accept http URLs', () => {
      const valid = {
        websiteUrl: 'http://example.com',
      }
      const result = webChatSchema.safeParse(valid)
      expect(result.success).toBe(true)
    })

    it('should reject URL without protocol', () => {
      const invalid = {
        websiteUrl: 'example.com',
      }
      const result = webChatSchema.safeParse(invalid)
      expect(result.success).toBe(false)
    })

    it('should reject invalid URL format', () => {
      const invalid = {
        websiteUrl: 'not-a-valid-url',
      }
      const result = webChatSchema.safeParse(invalid)
      expect(result.success).toBe(false)
    })

    it('should reject invalid color format (named color)', () => {
      const invalid = {
        websiteUrl: 'https://example.com',
        primaryColor: 'red',
      }
      const result = webChatSchema.safeParse(invalid)
      expect(result.success).toBe(false)
    })

    it('should reject invalid color format (rgb)', () => {
      const invalid = {
        websiteUrl: 'https://example.com',
        primaryColor: 'rgb(255, 0, 0)',
      }
      const result = webChatSchema.safeParse(invalid)
      expect(result.success).toBe(false)
    })

    it('should reject short hex color', () => {
      const invalid = {
        websiteUrl: 'https://example.com',
        primaryColor: '#FFF',
      }
      const result = webChatSchema.safeParse(invalid)
      expect(result.success).toBe(false)
    })

    it('should accept valid hex colors', () => {
      const validColors = ['#000000', '#FFFFFF', '#1F93FF', '#abc123', '#AbC123']

      for (const primaryColor of validColors) {
        const valid = {
          websiteUrl: 'https://example.com',
          primaryColor,
        }
        const result = webChatSchema.safeParse(valid)
        expect(result.success, `Should accept ${primaryColor}`).toBe(true)
      }
    })

    it('should reject too long welcome title', () => {
      const invalid = {
        websiteUrl: 'https://example.com',
        welcomeTitle: 'a'.repeat(101),
      }
      const result = webChatSchema.safeParse(invalid)
      expect(result.success).toBe(false)
    })

    it('should accept welcome title at max length', () => {
      const valid = {
        websiteUrl: 'https://example.com',
        welcomeTitle: 'a'.repeat(100),
      }
      const result = webChatSchema.safeParse(valid)
      expect(result.success).toBe(true)
    })

    it('should reject too long welcome tagline', () => {
      const invalid = {
        websiteUrl: 'https://example.com',
        welcomeTagline: 'a'.repeat(201),
      }
      const result = webChatSchema.safeParse(invalid)
      expect(result.success).toBe(false)
    })

    it('should accept valid reply time values', () => {
      const validReplyTimes = ['few_minutes', 'few_hours', 'one_day']

      for (const replyTime of validReplyTimes) {
        const valid = {
          websiteUrl: 'https://example.com',
          replyTime: replyTime as 'few_minutes' | 'few_hours' | 'one_day',
        }
        const result = webChatSchema.safeParse(valid)
        expect(result.success, `Should accept ${replyTime}`).toBe(true)
      }
    })

    it('should reject invalid reply time value', () => {
      const invalid = {
        websiteUrl: 'https://example.com',
        replyTime: 'immediately',
      }
      const result = webChatSchema.safeParse(invalid)
      expect(result.success).toBe(false)
    })
  })
})
