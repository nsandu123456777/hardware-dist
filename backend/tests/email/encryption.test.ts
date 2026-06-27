/**
 * Encryption Utility Tests
 *
 * Tests for the AES-256-GCM encryption/decryption functions.
 */

import { describe, it, expect } from 'vitest'
import {
  encrypt,
  decrypt,
  encryptField,
  decryptField,
  isEncrypted,
  generateSecureToken,
  hashString,
} from '../../src/utils/encryption.js'

describe('Encryption Utility', () => {
  describe('encrypt and decrypt', () => {
    it('should encrypt and decrypt a string correctly', () => {
      const plaintext = 'Hello, World!'
      const encrypted = encrypt(plaintext)
      const decrypted = decrypt(encrypted)

      expect(decrypted).toBe(plaintext)
    })

    it('should produce different ciphertext for same plaintext (due to random IV)', () => {
      const plaintext = 'Same text twice'
      const encrypted1 = encrypt(plaintext)
      const encrypted2 = encrypt(plaintext)

      expect(encrypted1).not.toBe(encrypted2)
    })

    it('should throw error for empty strings', () => {
      expect(() => encrypt('')).toThrow('Cannot encrypt empty or null value')
    })

    it('should handle unicode characters', () => {
      const plaintext = 'Hello 世界 🌍 مرحبا'
      const encrypted = encrypt(plaintext)
      const decrypted = decrypt(encrypted)

      expect(decrypted).toBe(plaintext)
    })

    it('should handle long strings', () => {
      const plaintext = 'x'.repeat(10000)
      const encrypted = encrypt(plaintext)
      const decrypted = decrypt(encrypted)

      expect(decrypted).toBe(plaintext)
    })

    it('should handle special characters', () => {
      const plaintext = '!@#$%^&*()_+{}|:"<>?`~[];\'\\,./'
      const encrypted = encrypt(plaintext)
      const decrypted = decrypt(encrypted)

      expect(decrypted).toBe(plaintext)
    })

    it('should handle newlines and whitespace', () => {
      const plaintext = 'Line 1\nLine 2\tTab\r\nWindows'
      const encrypted = encrypt(plaintext)
      const decrypted = decrypt(encrypted)

      expect(decrypted).toBe(plaintext)
    })

    it('should handle JSON strings', () => {
      const obj = { key: 'value', nested: { array: [1, 2, 3] } }
      const plaintext = JSON.stringify(obj)
      const encrypted = encrypt(plaintext)
      const decrypted = decrypt(encrypted)

      expect(JSON.parse(decrypted)).toEqual(obj)
    })
  })

  describe('decrypt edge cases', () => {
    it('should throw error for empty string', () => {
      expect(() => decrypt('')).toThrow('Cannot decrypt empty or null value')
    })

    it('should throw error for invalid format (missing parts)', () => {
      expect(() => decrypt('invalid-format')).toThrow('Invalid encrypted text format')
    })

    it('should throw error for corrupted ciphertext', () => {
      const encrypted = encrypt('test')
      const parts = encrypted.split(':')
      parts[2] = 'corrupted' + parts[2] // Corrupt the ciphertext
      const corrupted = parts.join(':')

      expect(() => decrypt(corrupted)).toThrow()
    })

    it('should throw error for wrong auth tag', () => {
      const encrypted = encrypt('test')
      const parts = encrypted.split(':')
      // Create a valid base64 string of wrong length for auth tag
      parts[1] = 'AAAAAAAAAAAAAAAAAAAAAA==' // 16 bytes as base64
      const corrupted = parts.join(':')

      expect(() => decrypt(corrupted)).toThrow()
    })
  })

  describe('encryptField and decryptField', () => {
    it('should encrypt a string value', () => {
      const encrypted = encryptField('secret')
      expect(encrypted).not.toBe('secret')
      expect(encrypted).toContain(':') // Has the format iv:authTag:ciphertext
    })

    it('should decrypt to original value', () => {
      const original = 'secret-value'
      const encrypted = encryptField(original)
      const decrypted = decryptField(encrypted)

      expect(decrypted).toBe(original)
    })

    it('should return null for null values', () => {
      const encrypted = encryptField(null)
      expect(encrypted).toBeNull()
    })

    it('should return null for undefined values', () => {
      const encrypted = encryptField(undefined)
      expect(encrypted).toBeNull()
    })

    it('should return null for empty string', () => {
      const encrypted = encryptField('')
      expect(encrypted).toBeNull()
    })

    it('should handle round-trip with null', () => {
      const encrypted = encryptField(null)
      const decrypted = decryptField(encrypted)
      expect(decrypted).toBeNull()
    })
  })

  describe('isEncrypted', () => {
    it('should return true for valid encrypted format', () => {
      // Create actual encrypted content
      const encrypted = encrypt('test')
      // isEncrypted checks for the colon-separated format
      expect(isEncrypted(encrypted)).toBe(true)
    })

    it('should return false for plain strings', () => {
      expect(isEncrypted('plain text')).toBe(false)
    })

    it('should return false for null', () => {
      expect(isEncrypted(null)).toBe(false)
    })

    it('should return false for undefined', () => {
      expect(isEncrypted(undefined)).toBe(false)
    })

    it('should return false for empty string', () => {
      expect(isEncrypted('')).toBe(false)
    })

    it('should return false for string with less than 3 colon-separated parts', () => {
      expect(isEncrypted('part1:part2')).toBe(false)
    })
  })

  describe('generateSecureToken', () => {
    it('should generate token of specified length', () => {
      const token16 = generateSecureToken(16)
      const token32 = generateSecureToken(32)
      const token64 = generateSecureToken(64)

      // Hex encoding doubles the length
      expect(token16).toHaveLength(32)
      expect(token32).toHaveLength(64)
      expect(token64).toHaveLength(128)
    })

    it('should generate unique tokens', () => {
      const tokens = new Set<string>()
      for (let i = 0; i < 100; i++) {
        tokens.add(generateSecureToken(32))
      }
      expect(tokens.size).toBe(100)
    })

    it('should generate only hex characters', () => {
      const token = generateSecureToken(32)
      expect(token).toMatch(/^[a-f0-9]+$/)
    })
  })

  describe('hashString', () => {
    it('should produce consistent hash for same input', () => {
      const hash1 = hashString('test')
      const hash2 = hashString('test')
      expect(hash1).toBe(hash2)
    })

    it('should produce different hashes for different inputs', () => {
      const hash1 = hashString('test1')
      const hash2 = hashString('test2')
      expect(hash1).not.toBe(hash2)
    })

    it('should produce 64-character hex hash (SHA-256)', () => {
      const hash = hashString('test')
      expect(hash).toHaveLength(64)
      expect(hash).toMatch(/^[a-f0-9]+$/)
    })

    it('should handle empty string', () => {
      const hash = hashString('')
      expect(hash).toHaveLength(64)
    })

    it('should handle unicode', () => {
      const hash = hashString('世界 🌍')
      expect(hash).toHaveLength(64)
    })
  })
})
