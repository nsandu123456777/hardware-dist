import { randomBytes } from 'crypto'

/**
 * Generate a secure random token
 * @param length - Number of random bytes (default 32, resulting in 64 hex chars)
 * @returns Hex-encoded random string
 */
export function generateToken(length: number = 32): string {
  return randomBytes(length).toString('hex')
}

/**
 * Generate a URL-safe base64 token
 * @param length - Number of random bytes (default 32)
 * @returns URL-safe base64 encoded string
 */
export function generateUrlSafeToken(length: number = 32): string {
  return randomBytes(length).toString('base64url')
}
