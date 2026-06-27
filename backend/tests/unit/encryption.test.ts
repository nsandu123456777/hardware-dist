/**
 * Encryption Utility Tests
 *
 * Tests for AES-256-GCM encryption, secure password generation,
 * HMAC signatures, and timing-safe comparison.
 */

import { describe, it, expect, beforeEach } from 'vitest'
import {
  encrypt,
  decrypt,
  safeEncrypt,
  safeDecrypt,
  isEncrypted,
  encryptField,
  decryptField,
  generateSecureToken,
  generateSecurePassword,
  hashString,
  computeHmacSignature,
  timingSafeEqual,
  clearKeyCache,
} from '../../src/utils/encryption.js'

describe('Encryption Utilities', () => {
  beforeEach(() => {
    // Clear key cache to ensure fresh key derivation
    clearKeyCache()
  })

  describe('encrypt/decrypt', () => {
    it('should encrypt and decrypt a string correctly', () => {
      const plaintext = 'my-secret-api-token'
      const encrypted = encrypt(plaintext)
      const decrypted = decrypt(encrypted)

      expect(decrypted).toBe(plaintext)
    })

    it('should produce different ciphertext for same plaintext (random IV)', () => {
      const plaintext = 'same-input'
      const encrypted1 = encrypt(plaintext)
      const encrypted2 = encrypt(plaintext)

      expect(encrypted1).not.toBe(encrypted2)
    })

    it('should throw on empty string', () => {
      expect(() => encrypt('')).toThrow('Cannot encrypt empty or null value')
    })

    it('should throw on decrypt of empty string', () => {
      expect(() => decrypt('')).toThrow('Cannot decrypt empty or null value')
    })

    it('should handle special characters', () => {
      const plaintext = '!@#$%^&*()_+-=[]{}|;:,.<>?`~"\'\\'
      const encrypted = encrypt(plaintext)
      const decrypted = decrypt(encrypted)

      expect(decrypted).toBe(plaintext)
    })

    it('should handle unicode characters', () => {
      const plaintext = '你好世界 🔐 émojis êàü'
      const encrypted = encrypt(plaintext)
      const decrypted = decrypt(encrypted)

      expect(decrypted).toBe(plaintext)
    })

    it('should handle long strings', () => {
      const plaintext = 'a'.repeat(10000)
      const encrypted = encrypt(plaintext)
      const decrypted = decrypt(encrypted)

      expect(decrypted).toBe(plaintext)
    })

    it('should throw on tampered ciphertext', () => {
      const encrypted = encrypt('secret')
      // Tamper with the ciphertext portion
      const parts = encrypted.split(':')
      parts[2] = parts[2].slice(0, -4) + 'XXXX'
      const tampered = parts.join(':')

      expect(() => decrypt(tampered)).toThrow()
    })

    it('should throw on invalid format (missing parts)', () => {
      expect(() => decrypt('just-one-part')).toThrow('Invalid encrypted text format')
    })

    it('should throw on invalid IV length', () => {
      // Create an invalid encrypted string with short IV
      const shortIv = Buffer.from('short').toString('base64')
      const authTag = Buffer.alloc(16).toString('base64')
      const ciphertext = Buffer.from('test').toString('base64')

      expect(() => decrypt(`${shortIv}:${authTag}:${ciphertext}`)).toThrow('Invalid IV length')
    })
  })

  describe('safeEncrypt/safeDecrypt', () => {
    it('should not double-encrypt already encrypted values', () => {
      const plaintext = 'my-token'
      const encrypted = encrypt(plaintext)
      const doubleEncrypted = safeEncrypt(encrypted)

      // Should return the same value, not encrypt again
      expect(doubleEncrypted).toBe(encrypted)
    })

    it('should safely decrypt unencrypted values (migration scenario)', () => {
      const plaintext = 'not-encrypted-value'
      const result = safeDecrypt(plaintext)

      // Should return original if not in encrypted format
      expect(result).toBe(plaintext)
    })

    it('should encrypt plaintext values', () => {
      const plaintext = 'my-token'
      const encrypted = safeEncrypt(plaintext)

      expect(encrypted).not.toBe(plaintext)
      expect(isEncrypted(encrypted)).toBe(true)
    })

    it('should return empty string for null/undefined/empty', () => {
      expect(safeEncrypt(null)).toBe('')
      expect(safeEncrypt(undefined)).toBe('')
      expect(safeEncrypt('')).toBe('')
      expect(safeDecrypt(null)).toBe('')
      expect(safeDecrypt(undefined)).toBe('')
      expect(safeDecrypt('')).toBe('')
    })
  })

  describe('encryptField/decryptField', () => {
    it('should return null for null/undefined/empty values', () => {
      expect(encryptField(null)).toBeNull()
      expect(encryptField(undefined)).toBeNull()
      expect(encryptField('')).toBeNull()
      expect(decryptField(null)).toBeNull()
      expect(decryptField(undefined)).toBeNull()
      expect(decryptField('')).toBeNull()
    })

    it('should encrypt and decrypt valid values', () => {
      const value = 'test-field-value'
      const encrypted = encryptField(value)

      expect(encrypted).not.toBeNull()
      expect(encrypted).not.toBe(value)

      const decrypted = decryptField(encrypted)
      expect(decrypted).toBe(value)
    })

    it('should return null on decryption failure (graceful degradation)', () => {
      const invalidEncrypted = 'invalid:encrypted:value'
      const result = decryptField(invalidEncrypted)

      // Should return null instead of throwing
      expect(result).toBeNull()
    })
  })

  describe('isEncrypted', () => {
    it('should return true for encrypted values', () => {
      const encrypted = encrypt('test')
      expect(isEncrypted(encrypted)).toBe(true)
    })

    it('should return false for plaintext', () => {
      expect(isEncrypted('plaintext')).toBe(false)
      expect(isEncrypted('short')).toBe(false)
    })

    it('should return false for null/undefined/empty', () => {
      expect(isEncrypted(null)).toBe(false)
      expect(isEncrypted(undefined)).toBe(false)
      expect(isEncrypted('')).toBe(false)
    })

    it('should return false for invalid format', () => {
      expect(isEncrypted('not:valid:base64!!!')).toBe(false)
      expect(isEncrypted('only:two')).toBe(false)
    })
  })

  describe('generateSecureToken', () => {
    it('should generate token of correct length (hex = 2x bytes)', () => {
      const token = generateSecureToken(32)
      expect(token.length).toBe(64) // 32 bytes = 64 hex chars
    })

    it('should generate unique tokens', () => {
      const tokens = new Set<string>()
      for (let i = 0; i < 100; i++) {
        tokens.add(generateSecureToken())
      }
      expect(tokens.size).toBe(100)
    })

    it('should only contain hex characters', () => {
      const token = generateSecureToken()
      expect(/^[0-9a-f]+$/.test(token)).toBe(true)
    })
  })

  describe('generateSecurePassword', () => {
    it('should generate password of correct length', () => {
      const password = generateSecurePassword()
      expect(password.length).toBe(24)
    })

    it('should enforce minimum length of 12', () => {
      const password = generateSecurePassword(8)
      expect(password.length).toBe(12)
    })

    it('should include uppercase letters', () => {
      const password = generateSecurePassword()
      expect(/[A-Z]/.test(password)).toBe(true)
    })

    it('should include lowercase letters', () => {
      const password = generateSecurePassword()
      expect(/[a-z]/.test(password)).toBe(true)
    })

    it('should include numbers', () => {
      const password = generateSecurePassword()
      expect(/[0-9]/.test(password)).toBe(true)
    })

    it('should include special characters', () => {
      const password = generateSecurePassword()
      expect(/[!@#$%^&*()_+\-=]/.test(password)).toBe(true)
    })

    it('should generate unique passwords', () => {
      const passwords = new Set<string>()
      for (let i = 0; i < 100; i++) {
        passwords.add(generateSecurePassword())
      }
      expect(passwords.size).toBe(100)
    })

    it('should accept custom length', () => {
      const password = generateSecurePassword(32)
      expect(password.length).toBe(32)
    })
  })

  describe('hashString', () => {
    it('should produce consistent hashes', () => {
      const hash1 = hashString('test-value')
      const hash2 = hashString('test-value')
      expect(hash1).toBe(hash2)
    })

    it('should produce different hashes for different inputs', () => {
      const hash1 = hashString('value1')
      const hash2 = hashString('value2')
      expect(hash1).not.toBe(hash2)
    })

    it('should produce 64-char hex string (SHA-256)', () => {
      const hash = hashString('test')
      expect(hash.length).toBe(64)
      expect(/^[0-9a-f]+$/.test(hash)).toBe(true)
    })
  })

  describe('computeHmacSignature', () => {
    it('should produce consistent signatures', () => {
      const payload = '{"event":"test"}'
      const secret = 'my-secret-key'
      const sig1 = computeHmacSignature(payload, secret)
      const sig2 = computeHmacSignature(payload, secret)
      expect(sig1).toBe(sig2)
    })

    it('should produce different signatures for different payloads', () => {
      const secret = 'my-secret-key'
      const sig1 = computeHmacSignature('payload1', secret)
      const sig2 = computeHmacSignature('payload2', secret)
      expect(sig1).not.toBe(sig2)
    })

    it('should produce different signatures for different secrets', () => {
      const payload = 'same-payload'
      const sig1 = computeHmacSignature(payload, 'secret1')
      const sig2 = computeHmacSignature(payload, 'secret2')
      expect(sig1).not.toBe(sig2)
    })

    it('should produce 64-char hex string (SHA-256)', () => {
      const sig = computeHmacSignature('payload', 'secret')
      expect(sig.length).toBe(64)
      expect(/^[0-9a-f]+$/.test(sig)).toBe(true)
    })
  })

  describe('timingSafeEqual', () => {
    it('should return true for equal strings', () => {
      expect(timingSafeEqual('abc123', 'abc123')).toBe(true)
    })

    it('should return false for different strings', () => {
      expect(timingSafeEqual('abc123', 'abc124')).toBe(false)
    })

    it('should return false for different lengths', () => {
      expect(timingSafeEqual('short', 'longer')).toBe(false)
    })

    it('should handle empty strings', () => {
      expect(timingSafeEqual('', '')).toBe(true)
      expect(timingSafeEqual('', 'a')).toBe(false)
    })

    it('should handle special characters', () => {
      expect(timingSafeEqual('!@#$%', '!@#$%')).toBe(true)
      expect(timingSafeEqual('!@#$%', '!@#$&')).toBe(false)
    })
  })
})
