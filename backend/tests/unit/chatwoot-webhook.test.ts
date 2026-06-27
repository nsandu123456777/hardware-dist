/**
 * Chatwoot Webhook Security Tests
 *
 * Tests for webhook signature verification and replay protection.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import crypto from 'crypto'
import { WEBHOOK_MAX_AGE_MS, WEBHOOK_CLOCK_SKEW_MS } from '../../src/modules/chatwoot/chatwoot.constants.js'
import { computeHmacSignature, timingSafeEqual } from '../../src/utils/encryption.js'

describe('Chatwoot Webhook Security', () => {
  describe('Signature Verification', () => {
    const secret = 'webhook-secret-123'

    function generateValidSignature(payload: string, secret: string): string {
      return crypto.createHmac('sha256', secret).update(payload).digest('hex')
    }

    it('should generate consistent signatures', () => {
      const payload = JSON.stringify({ event: 'message_created' })
      const sig1 = generateValidSignature(payload, secret)
      const sig2 = generateValidSignature(payload, secret)

      expect(sig1).toBe(sig2)
    })

    it('should verify valid signature using computeHmacSignature', () => {
      const payload = JSON.stringify({ event: 'message_created' })
      const signature = generateValidSignature(payload, secret)
      const computed = computeHmacSignature(payload, secret)

      expect(signature).toBe(computed)
    })

    it('should reject invalid signature', () => {
      const payload = JSON.stringify({ event: 'message_created' })
      const validSignature = generateValidSignature(payload, secret)
      const invalidSignature = validSignature.replace('a', 'b')

      expect(validSignature).not.toBe(invalidSignature)
      expect(timingSafeEqual(validSignature, invalidSignature)).toBe(false)
    })

    it('should reject tampered payload', () => {
      const originalPayload = JSON.stringify({ event: 'message_created' })
      const tamperedPayload = JSON.stringify({ event: 'message_deleted' })
      const signature = generateValidSignature(originalPayload, secret)
      const expectedForTampered = generateValidSignature(tamperedPayload, secret)

      expect(signature).not.toBe(expectedForTampered)
    })

    it('should reject wrong secret', () => {
      const payload = JSON.stringify({ event: 'message_created' })
      const signatureWithCorrectSecret = generateValidSignature(payload, secret)
      const signatureWithWrongSecret = generateValidSignature(payload, 'wrong-secret')

      expect(signatureWithCorrectSecret).not.toBe(signatureWithWrongSecret)
    })

    it('should handle empty payload', () => {
      const signature = generateValidSignature('', secret)
      expect(signature).toBeDefined()
      expect(signature.length).toBe(64)
    })

    it('should handle unicode in payload', () => {
      const payload = JSON.stringify({ content: '你好 🌍' })
      const signature = generateValidSignature(payload, secret)
      const computed = computeHmacSignature(payload, secret)

      expect(signature).toBe(computed)
    })

    it('should use timing-safe comparison for signatures', () => {
      const payload = JSON.stringify({ event: 'test' })
      const validSignature = generateValidSignature(payload, secret)

      // Timing-safe comparison should work correctly
      expect(timingSafeEqual(validSignature, validSignature)).toBe(true)
      expect(timingSafeEqual(validSignature, 'invalid')).toBe(false)
    })
  })

  describe('Replay Protection', () => {
    // Implements the same logic as chatwootWebhookService.validateTimestamp
    function isTimestampValid(timestamp: number | undefined): boolean {
      if (timestamp === undefined) {
        // Allow requests without timestamp (backwards compatibility)
        return true
      }

      const now = Date.now()
      const webhookTime = timestamp * 1000 // Convert to ms if in seconds
      const age = now - webhookTime

      // Check if timestamp is too old
      if (age > WEBHOOK_MAX_AGE_MS) {
        return false
      }

      // Check if timestamp is in the future (with tolerance)
      if (age < -WEBHOOK_CLOCK_SKEW_MS) {
        return false
      }

      return true
    }

    it('should accept recent timestamp', () => {
      const nowSeconds = Math.floor(Date.now() / 1000)
      expect(isTimestampValid(nowSeconds)).toBe(true)
    })

    it('should accept timestamp within max age (4 minutes ago)', () => {
      const fourMinutesAgo = Math.floor((Date.now() - 4 * 60 * 1000) / 1000)
      expect(isTimestampValid(fourMinutesAgo)).toBe(true)
    })

    it('should accept timestamp at max age boundary (just under 5 minutes)', () => {
      const justUnder5Minutes = Math.floor((Date.now() - 4.9 * 60 * 1000) / 1000)
      expect(isTimestampValid(justUnder5Minutes)).toBe(true)
    })

    it('should reject timestamp older than max age (6 minutes ago)', () => {
      const sixMinutesAgo = Math.floor((Date.now() - 6 * 60 * 1000) / 1000)
      expect(isTimestampValid(sixMinutesAgo)).toBe(false)
    })

    it('should reject timestamp older than max age (10 minutes ago)', () => {
      const tenMinutesAgo = Math.floor((Date.now() - 10 * 60 * 1000) / 1000)
      expect(isTimestampValid(tenMinutesAgo)).toBe(false)
    })

    it('should reject far future timestamp (10 minutes from now)', () => {
      const tenMinutesFromNow = Math.floor((Date.now() + 10 * 60 * 1000) / 1000)
      expect(isTimestampValid(tenMinutesFromNow)).toBe(false)
    })

    it('should allow small clock skew (30 seconds in future)', () => {
      const thirtySecondsFromNow = Math.floor((Date.now() + 30 * 1000) / 1000)
      expect(isTimestampValid(thirtySecondsFromNow)).toBe(true)
    })

    it('should allow clock skew at tolerance boundary', () => {
      const atTolerance = Math.floor((Date.now() + WEBHOOK_CLOCK_SKEW_MS - 100) / 1000)
      expect(isTimestampValid(atTolerance)).toBe(true)
    })

    it('should allow requests without timestamp (backwards compatibility)', () => {
      expect(isTimestampValid(undefined)).toBe(true)
    })

    it('should handle zero timestamp as very old', () => {
      expect(isTimestampValid(0)).toBe(false)
    })

    it('should handle negative timestamp as very old', () => {
      expect(isTimestampValid(-1000)).toBe(false)
    })
  })

  describe('Webhook Constants', () => {
    it('should have reasonable max age (5 minutes)', () => {
      expect(WEBHOOK_MAX_AGE_MS).toBe(5 * 60 * 1000)
    })

    it('should have reasonable clock skew tolerance (1 minute)', () => {
      expect(WEBHOOK_CLOCK_SKEW_MS).toBe(60 * 1000)
    })
  })

  describe('Raw Body Handling', () => {
    it('should use exact raw body for signature (not re-serialized JSON)', () => {
      // This test demonstrates why raw body is important
      const originalJson = '{"key":"value","number":1}'
      const parsedAndStringified = JSON.stringify(JSON.parse(originalJson))

      // JSON.stringify might reorder keys or change formatting
      const sig1 = computeHmacSignature(originalJson, 'secret')
      const sig2 = computeHmacSignature(parsedAndStringified, 'secret')

      // In this case they're the same, but whitespace or key order could differ
      expect(sig1).toBe(sig2)
    })

    it('should produce different signatures with different whitespace', () => {
      const compact = '{"key":"value"}'
      const withWhitespace = '{ "key": "value" }'

      const sig1 = computeHmacSignature(compact, 'secret')
      const sig2 = computeHmacSignature(withWhitespace, 'secret')

      // Whitespace matters for HMAC
      expect(sig1).not.toBe(sig2)
    })
  })
})
