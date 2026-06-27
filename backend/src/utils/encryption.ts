/**
 * Encryption Utility for Zorah CRM
 *
 * Provides AES-256-GCM encryption for sensitive data like OAuth tokens
 * and IMAP passwords. All encrypted values are stored with their IV and
 * auth tag for proper decryption.
 *
 * Security considerations:
 * - Uses AES-256-GCM (authenticated encryption)
 * - Generates unique IV for each encryption operation
 * - Validates auth tag on decryption to prevent tampering
 * - Derives key from ENCRYPTION_SECRET using scrypt with deployment-specific salt
 * - Salt is unique per deployment to prevent rainbow table attacks
 */

import crypto from 'crypto'
import { env } from '../config/env.js'
import { logger } from './logger.js'

// Encryption constants
const ALGORITHM = 'aes-256-gcm' as const
const IV_LENGTH = 16 // 128 bits for GCM
const AUTH_TAG_LENGTH = 16 // 128 bits
const KEY_LENGTH = 32 // 256 bits for AES-256
const MIN_SALT_LENGTH = 16 // Minimum salt length for security

// Default salt for development only - production MUST set ENCRYPTION_SALT
const DEV_SALT = 'zorah-dev-salt-not-for-production'

// Cached key to avoid repeated derivation
let derivedKey: Buffer | null = null

/**
 * Gets the encryption salt from environment.
 * In production, ENCRYPTION_SALT must be set.
 * In development, a default is used with a warning.
 *
 * IMPORTANT: Once set, the salt should NEVER change or existing
 * encrypted data will become unreadable.
 */
function getEncryptionSalt(): string {
  const salt = env.ENCRYPTION_SALT

  if (!salt) {
    // In development, warn but use a default
    if (env.NODE_ENV === 'development' || env.NODE_ENV === 'test') {
      logger.warn(
        'ENCRYPTION_SALT not set. Using default for development only. ' + 'Set ENCRYPTION_SALT in production!'
      )
      return DEV_SALT
    }
    throw new Error(
      'ENCRYPTION_SALT environment variable is required in production. ' + 'Generate with: openssl rand -base64 24'
    )
  }

  // Validate salt length
  if (salt.length < MIN_SALT_LENGTH) {
    throw new Error(
      `ENCRYPTION_SALT must be at least ${MIN_SALT_LENGTH} characters. ` + 'Generate with: openssl rand -base64 24'
    )
  }

  return salt
}

/**
 * Derives a 256-bit key from the encryption secret using scrypt.
 * The key is cached after first derivation for performance.
 *
 * Key derivation uses:
 * - ENCRYPTION_SECRET: The main secret (at least 32 chars)
 * - ENCRYPTION_SALT: Deployment-unique salt (at least 16 chars)
 * - scrypt with secure parameters (N=16384, r=8, p=1)
 */
function getKey(): Buffer {
  if (derivedKey) {
    return derivedKey
  }

  const secret = env.ENCRYPTION_SECRET
  if (!secret) {
    throw new Error('ENCRYPTION_SECRET environment variable is not set')
  }

  if (secret.length < 32) {
    throw new Error('ENCRYPTION_SECRET must be at least 32 characters')
  }

  // Get deployment-specific salt
  const salt = getEncryptionSalt()

  // Use scrypt for key derivation (more secure than simple hashing)
  // Parameters: N=16384, r=8, p=1 (recommended secure defaults)
  derivedKey = crypto.scryptSync(secret, salt, KEY_LENGTH, {
    N: 16384,
    r: 8,
    p: 1,
  })

  return derivedKey
}

/**
 * Encrypts a string using AES-256-GCM.
 *
 * @param plaintext - The string to encrypt
 * @returns Base64-encoded string in format: iv:authTag:ciphertext
 * @throws Error if encryption fails
 */
export function encrypt(plaintext: string): string {
  if (!plaintext) {
    throw new Error('Cannot encrypt empty or null value')
  }

  try {
    const key = getKey()
    const iv = crypto.randomBytes(IV_LENGTH)
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv)

    let encrypted = cipher.update(plaintext, 'utf8', 'base64')
    encrypted += cipher.final('base64')

    const authTag = cipher.getAuthTag()

    // Format: base64(iv):base64(authTag):base64(ciphertext)
    return `${iv.toString('base64')}:${authTag.toString('base64')}:${encrypted}`
  } catch (error) {
    throw new Error(`Encryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

/**
 * Decrypts a string that was encrypted with encrypt().
 *
 * @param encryptedText - The encrypted string in format: iv:authTag:ciphertext
 * @returns The decrypted plaintext string
 * @throws Error if decryption fails or data is tampered
 */
export function decrypt(encryptedText: string): string {
  if (!encryptedText) {
    throw new Error('Cannot decrypt empty or null value')
  }

  try {
    const parts = encryptedText.split(':')
    if (parts.length !== 3) {
      throw new Error('Invalid encrypted text format')
    }

    const [ivBase64, authTagBase64, ciphertext] = parts

    const iv = Buffer.from(ivBase64, 'base64')
    const authTag = Buffer.from(authTagBase64, 'base64')
    const key = getKey()

    if (iv.length !== IV_LENGTH) {
      throw new Error('Invalid IV length')
    }

    if (authTag.length !== AUTH_TAG_LENGTH) {
      throw new Error('Invalid auth tag length')
    }

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv)
    decipher.setAuthTag(authTag)

    let decrypted = decipher.update(ciphertext, 'base64', 'utf8')
    decrypted += decipher.final('utf8')

    return decrypted
  } catch (error) {
    if (error instanceof Error && error.message.includes('Unsupported state or unable to authenticate data')) {
      throw new Error('Decryption failed: Data may have been tampered with or wrong key')
    }
    throw new Error(`Decryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

/**
 * Encrypts a value if it exists, returns null otherwise.
 * Safe for use with optional database fields.
 *
 * @param value - The value to encrypt (can be null/undefined)
 * @returns Encrypted string or null
 */
export function encryptField(value: string | null | undefined): string | null {
  if (value === null || value === undefined || value === '') {
    return null
  }
  return encrypt(value)
}

/**
 * Decrypts a value if it exists, returns null otherwise.
 * Safe for use with optional database fields.
 *
 * @param value - The encrypted value to decrypt (can be null/undefined)
 * @returns Decrypted string or null
 */
export function decryptField(value: string | null | undefined): string | null {
  if (value === null || value === undefined || value === '') {
    return null
  }

  try {
    return decrypt(value)
  } catch (error) {
    // Log the error but return null to prevent application crashes
    logger.error({ error: error instanceof Error ? error.message : 'Unknown error' }, 'Failed to decrypt field')
    return null
  }
}

/**
 * Checks if a string appears to be encrypted by this utility.
 * Useful for migrations or checking if data needs encryption.
 *
 * @param value - The string to check
 * @returns true if the string appears to be encrypted
 */
export function isEncrypted(value: string | null | undefined): boolean {
  if (!value) {
    return false
  }

  const parts = value.split(':')
  if (parts.length !== 3) {
    return false
  }

  try {
    const iv = Buffer.from(parts[0], 'base64')
    const authTag = Buffer.from(parts[1], 'base64')
    return iv.length === IV_LENGTH && authTag.length === AUTH_TAG_LENGTH
  } catch {
    return false
  }
}

/**
 * Generates a secure random string suitable for tokens, API keys, etc.
 *
 * @param length - Length of the random string (default: 32)
 * @returns Hex-encoded random string
 */
export function generateSecureToken(length: number = 32): string {
  return crypto.randomBytes(length).toString('hex')
}

/**
 * Hashes a string using SHA-256.
 * Useful for comparing tokens without storing the original.
 *
 * @param value - The value to hash
 * @returns Hex-encoded SHA-256 hash
 */
export function hashString(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex')
}

/**
 * Clears the cached encryption key.
 * Useful for testing or when ENCRYPTION_SECRET changes.
 */
export function clearKeyCache(): void {
  derivedKey = null
}

/**
 * Safely encrypts a value, handling edge cases gracefully.
 * Returns the original value if already encrypted.
 * Returns empty string if value is null/undefined/empty.
 *
 * @param value - The value to encrypt
 * @returns Encrypted string or empty string
 */
export function safeEncrypt(value: string | null | undefined): string {
  if (value === null || value === undefined || value === '') {
    return ''
  }

  // Already encrypted - return as-is
  if (isEncrypted(value)) {
    return value
  }

  return encrypt(value)
}

/**
 * Safely decrypts a value, handling edge cases gracefully.
 * Returns empty string if value is null/undefined/empty.
 * Returns original value if decryption fails (for migration scenarios).
 *
 * @param value - The value to decrypt
 * @returns Decrypted string or empty string
 */
export function safeDecrypt(value: string | null | undefined): string {
  if (value === null || value === undefined || value === '') {
    return ''
  }

  // Not encrypted - return as-is (migration scenario)
  if (!isEncrypted(value)) {
    return value
  }

  try {
    return decrypt(value)
  } catch {
    // If decryption fails, return original (shouldn't happen in normal operation)
    return value
  }
}

/**
 * Generates a cryptographically secure password meeting common complexity requirements.
 * Uses crypto.randomBytes for true randomness.
 *
 * @param length - Password length (default: 24, minimum: 12)
 * @returns Secure password with uppercase, lowercase, numbers, and special chars
 */
export function generateSecurePassword(length: number = 24): string {
  const minLength = 12
  const actualLength = Math.max(length, minLength)

  const charSets = {
    uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    lowercase: 'abcdefghijklmnopqrstuvwxyz',
    numbers: '0123456789',
    special: '!@#$%^&*()_+-=',
  }

  const allChars = Object.values(charSets).join('')

  // Generate random bytes
  const randomBytes = crypto.randomBytes(actualLength + 4) // Extra for guaranteed chars

  // Start with one guaranteed character from each set
  const password: string[] = [
    charSets.uppercase[randomBytes[0] % charSets.uppercase.length],
    charSets.lowercase[randomBytes[1] % charSets.lowercase.length],
    charSets.numbers[randomBytes[2] % charSets.numbers.length],
    charSets.special[randomBytes[3] % charSets.special.length],
  ]

  // Fill remaining length with random chars from all sets
  for (let i = 4; i < actualLength; i++) {
    password.push(allChars[randomBytes[i] % allChars.length])
  }

  // Shuffle using Fisher-Yates with crypto-random indices
  const shuffleBytes = crypto.randomBytes(actualLength)
  for (let i = password.length - 1; i > 0; i--) {
    const j = shuffleBytes[i] % (i + 1)
    ;[password[i], password[j]] = [password[j], password[i]]
  }

  return password.join('')
}

/**
 * Computes HMAC-SHA256 signature for webhook verification.
 *
 * @param payload - The payload string to sign
 * @param secret - The secret key
 * @returns Hex-encoded HMAC signature
 */
export function computeHmacSignature(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex')
}

/**
 * Timing-safe comparison of two strings.
 * Prevents timing attacks when comparing secrets.
 *
 * @param a - First string
 * @param b - Second string
 * @returns true if strings are equal
 */
export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    // Still do comparison to prevent length-based timing attacks
    crypto.timingSafeEqual(Buffer.from(a), Buffer.from(a))
    return false
  }

  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b))
}
