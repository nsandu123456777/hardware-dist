/**
 * Email Module Constants
 *
 * Centralized constants for the email integration module.
 * Eliminates magic numbers and strings throughout the codebase.
 */

export const EMAIL_CONSTANTS = {
  // ============================================
  // Timeouts (in milliseconds)
  // ============================================
  IMAP_CONNECTION_TIMEOUT_MS: 30000,
  IMAP_AUTH_TIMEOUT_MS: 10000,
  SMTP_CONNECTION_TIMEOUT_MS: 30000,
  OAUTH_STATE_EXPIRY_MS: 10 * 60 * 1000, // 10 minutes
  OAUTH_CLEANUP_INTERVAL_MS: 60 * 1000, // 1 minute

  // ============================================
  // Default Values
  // ============================================
  DEFAULT_SYNC_DAYS: 7,
  DEFAULT_EMAIL_PAGE_SIZE: 50,
  DEFAULT_MESSAGE_SEARCH_LIMIT: 100,

  // ============================================
  // Port Numbers
  // ============================================
  DEFAULT_IMAP_PORT: 993,
  DEFAULT_IMAP_PORT_STARTTLS: 143,
  DEFAULT_SMTP_PORT: 587,
  DEFAULT_SMTP_PORT_SSL: 465,

  // ============================================
  // Limits
  // ============================================
  MAX_EMAILS_PER_SYNC: 100,
  MAX_ATTACHMENT_SIZE_MB: 25,
  MAX_CONSECUTIVE_ERRORS: 5,

  // ============================================
  // Token Conversion
  // ============================================
  MS_PER_SECOND: 1000,

  // ============================================
  // Allowed Redirect Origins for OAuth
  // ============================================
  ALLOWED_REDIRECT_ORIGINS: [process.env.FRONTEND_URL, 'http://localhost:3000', 'http://localhost:5173'].filter(
    Boolean
  ) as string[],
} as const

/**
 * Safe error messages for OAuth flow
 * Maps internal error types to user-friendly messages
 */
export const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  invalid_grant: 'Authorization expired. Please try again.',
  access_denied: 'Access was denied. Please try again.',
  invalid_request: 'Invalid request. Please try again.',
  unauthorized_client: 'This application is not authorized.',
  unsupported_response_type: 'Configuration error. Please contact support.',
  invalid_scope: 'Invalid permissions requested.',
  server_error: 'Server error occurred. Please try again.',
  temporarily_unavailable: 'Service temporarily unavailable. Please try again later.',
  state_mismatch: 'Security validation failed. Please try again.',
  expired_state: 'Authorization session expired. Please try again.',
  connection_failed: 'Failed to connect email account.',
}

/**
 * Get a safe error message for OAuth errors
 * Never exposes internal error details to users
 */
export function getSafeOAuthErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    // Check if it's a known error type
    const knownMessage = OAUTH_ERROR_MESSAGES[error.message]
    if (knownMessage) {
      return knownMessage
    }

    // Check for partial matches in error message
    const errorLower = error.message.toLowerCase()
    if (errorLower.includes('expired')) {
      return OAUTH_ERROR_MESSAGES.expired_state
    }
    if (errorLower.includes('denied') || errorLower.includes('rejected')) {
      return OAUTH_ERROR_MESSAGES.access_denied
    }
    if (errorLower.includes('timeout')) {
      return OAUTH_ERROR_MESSAGES.temporarily_unavailable
    }
  }

  // Default safe message
  return 'An error occurred during authentication. Please try again.'
}

/**
 * Validates if a URL is an allowed redirect origin
 */
export function isAllowedRedirectOrigin(url: string): boolean {
  try {
    const parsed = new URL(url)
    return EMAIL_CONSTANTS.ALLOWED_REDIRECT_ORIGINS.some((origin) => {
      try {
        return parsed.origin === new URL(origin).origin
      } catch {
        return false
      }
    })
  } catch {
    return false
  }
}

export default EMAIL_CONSTANTS
