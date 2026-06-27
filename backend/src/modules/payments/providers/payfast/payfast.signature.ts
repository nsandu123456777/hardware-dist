import crypto from 'crypto'

// Import logger for debugging
const DEBUG_SIGNATURE = process.env.DEBUG_PAYFAST_SIGNATURE === 'true'

/**
 * PayFast Signature Generation and Verification
 *
 * PayFast uses MD5 signatures to secure payment requests and webhooks.
 * The signature is generated from all non-empty parameters in alphabetical order.
 *
 * IMPORTANT PayFast requirements:
 * - Keys must NOT be URL-encoded
 * - Values must be URL-encoded with spaces as '+' (not '%20')
 * - Empty values must be excluded from signature calculation
 * - Passphrase (if used) must be included as a parameter in alphabetical order
 * - MD5 hash must be lowercase
 *
 * @see https://developers.payfast.co.za/docs#signature
 */

/**
 * URL-encode a value according to PayFast requirements
 *
 * PayFast requires spaces to be encoded as '+' instead of '%20'
 *
 * @param value - Value to encode
 * @returns URL-encoded string with spaces as '+'
 */
function payfastUrlEncode(value: string): string {
  return encodeURIComponent(value).replace(/%20/g, '+')
}

/**
 * Check if a value should be included in signature calculation
 *
 * PayFast requires empty values to be excluded
 *
 * @param value - Value to check
 * @returns True if value should be included
 */
function isNonEmpty(value: string | number | undefined | null): value is string | number {
  if (value === undefined || value === null) return false
  if (typeof value === 'string') return value.trim().length > 0
  return true
}

/**
 * Generate MD5 signature for PayFast request
 *
 * @param data - Key-value pairs to sign (will be sorted alphabetically, empty values excluded)
 * @param passphrase - PayFast passphrase (optional, will be included if non-empty)
 * @returns MD5 signature string (lowercase)
 */
export function generateSignature(
  data: Record<string, string | number | undefined | null>,
  passphrase?: string
): string {
  // Create a copy of data excluding the 'signature' field and empty values
  const cleanData: Record<string, string | number> = {}

  for (const [key, value] of Object.entries(data)) {
    // Skip signature field if present
    if (key === 'signature') continue

    // Only include non-empty values
    if (isNonEmpty(value)) {
      cleanData[key] = value
    }
  }

  // Add passphrase to data if provided and non-empty
  // This ensures it's included in alphabetical sorting
  if (passphrase && passphrase.trim().length > 0) {
    cleanData['passphrase'] = passphrase
  }

  // Sort keys alphabetically
  const sortedKeys = Object.keys(cleanData).sort()

  // Build parameter string: key1=value1&key2=value2
  // Keys are NOT URL-encoded, values ARE URL-encoded with '+' for spaces
  // IMPORTANT: Values must be trimmed before encoding (PayFast PHP uses trim())
  const paramString = sortedKeys
    .map((key) => {
      const value = cleanData[key]
      const trimmedValue = String(value).trim()
      return `${key}=${payfastUrlEncode(trimmedValue)}`
    })
    .join('&')

  // Debug: Log the exact string being hashed (enable with DEBUG_PAYFAST_SIGNATURE=true)
  if (DEBUG_SIGNATURE) {
    console.log('[PayFast DEBUG] Parameter string for signature:', paramString)
    console.log('[PayFast DEBUG] Sorted keys:', sortedKeys)
    console.log('[PayFast DEBUG] Clean data:', cleanData)
  }

  // Generate MD5 hash (must be lowercase)
  const signature = crypto.createHash('md5').update(paramString).digest('hex')

  if (DEBUG_SIGNATURE) {
    console.log('[PayFast DEBUG] Generated signature:', signature)
  }

  return signature
}

/**
 * Verify PayFast webhook signature
 *
 * Uses constant-time comparison to prevent timing attacks.
 *
 * @param payload - Webhook payload data
 * @param providedSignature - Signature from webhook
 * @param passphrase - PayFast passphrase
 * @returns True if signature is valid
 */
export function verifySignature(
  payload: Record<string, string | number | undefined | null>,
  providedSignature: string,
  passphrase?: string
): boolean {
  // Generate expected signature (generateSignature already excludes 'signature' field)
  const expectedSignature = generateSignature(payload, passphrase)

  // Quick length check before constant-time comparison
  // This is safe because signature length is not secret information
  if (expectedSignature.length !== providedSignature.length) {
    return false
  }

  // Use constant-time comparison to prevent timing attacks
  try {
    return crypto.timingSafeEqual(Buffer.from(expectedSignature, 'utf8'), Buffer.from(providedSignature, 'utf8'))
  } catch {
    // Handle any errors in comparison (e.g., encoding issues)
    return false
  }
}

/**
 * Build PayFast parameter string for redirect URL
 *
 * Used for generating the redirect URL query string.
 * Includes all non-empty values including the signature.
 *
 * @param data - Key-value pairs (including signature)
 * @returns URL-encoded parameter string
 */
export function buildParameterString(data: Record<string, string | number | undefined | null>): string {
  // Filter out empty values
  const cleanData: Record<string, string | number> = {}

  for (const [key, value] of Object.entries(data)) {
    if (isNonEmpty(value)) {
      cleanData[key] = value
    }
  }

  // Sort keys alphabetically
  const sortedKeys = Object.keys(cleanData).sort()

  // Build parameter string with URL-encoded values
  // IMPORTANT: Values must be trimmed before encoding (PayFast PHP uses trim())
  return sortedKeys
    .map((key) => {
      const value = cleanData[key]
      const trimmedValue = String(value).trim()
      return `${key}=${payfastUrlEncode(trimmedValue)}`
    })
    .join('&')
}
