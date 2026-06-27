/**
 * Chatwoot Integration Constants
 *
 * Centralized configuration values for the Chatwoot integration.
 * This file eliminates magic numbers and strings throughout the codebase.
 */

// =============================================================================
// Webhook Security
// =============================================================================

/**
 * Maximum age of a webhook request before it's considered expired.
 * Prevents replay attacks using old captured requests.
 */
export const WEBHOOK_MAX_AGE_MS = 5 * 60 * 1000 // 5 minutes

/**
 * Clock skew tolerance for webhook timestamp validation.
 * Allows for minor time differences between servers.
 */
export const WEBHOOK_CLOCK_SKEW_MS = 60 * 1000 // 1 minute

// =============================================================================
// Rate Limiting
// =============================================================================

/**
 * Maximum webhook requests per time window per connection.
 */
export const WEBHOOK_RATE_LIMIT_MAX = 100

/**
 * Time window for webhook rate limiting.
 */
export const WEBHOOK_RATE_LIMIT_WINDOW = '1 minute'

/**
 * Maximum health check requests per time window.
 */
export const HEALTH_CHECK_RATE_LIMIT_MAX = 10

// =============================================================================
// API Timeouts & Retries
// =============================================================================

/**
 * Default timeout for Chatwoot API requests.
 */
export const CHATWOOT_API_TIMEOUT_MS = 30 * 1000 // 30 seconds

/**
 * Maximum retry attempts for failed API requests.
 */
export const CHATWOOT_RETRY_ATTEMPTS = 3

/**
 * Delay between retry attempts.
 */
export const CHATWOOT_RETRY_DELAY_MS = 1000 // 1 second

// =============================================================================
// Content Limits
// =============================================================================

/**
 * Maximum length for conversation subjects.
 */
export const SUBJECT_MAX_LENGTH = 50

/**
 * Maximum length for message previews.
 */
export const MESSAGE_PREVIEW_LENGTH = 100

// =============================================================================
// Password Generation
// =============================================================================

/**
 * Default length for generated passwords.
 */
export const GENERATED_PASSWORD_LENGTH = 24

/**
 * Minimum allowed password length.
 */
export const GENERATED_PASSWORD_MIN_LENGTH = 12

// =============================================================================
// Server Configuration
// =============================================================================

/**
 * Default API server port (used when BACKEND_URL is not set).
 */
export const DEFAULT_API_PORT = 4000

// =============================================================================
// Message Types (Chatwoot)
// =============================================================================

/**
 * Chatwoot message type constants for type-safe comparisons.
 */
export const CHATWOOT_MESSAGE_TYPES = {
  INCOMING: 0,
  OUTGOING: 1,
  ACTIVITY: 2,
  TEMPLATE: 3,
} as const

// =============================================================================
// Connection Status
// =============================================================================

/**
 * Maximum error count before marking a connection as failed.
 */
export const CONNECTION_MAX_ERROR_COUNT = 5

/**
 * Time to wait before retrying a failed connection.
 */
export const CONNECTION_RETRY_DELAY_MS = 5 * 60 * 1000 // 5 minutes
