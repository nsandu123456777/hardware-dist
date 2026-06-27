/**
 * Authentication Events Module
 *
 * Provides event-based communication for authentication state changes.
 * This module exists to avoid circular dependencies between api.ts and
 * the auth store, while enabling proper cleanup across multiple stores.
 *
 * Architecture:
 * - api.ts dispatches events when auth failures occur
 * - auth.ts (and future partner/workspace stores) listen and respond
 * - No direct imports between api.ts and stores
 *
 * This pattern scales for multi-tenant white-label systems where multiple
 * stores need to respond to authentication state changes.
 *
 * @module lib/auth-events
 */

/**
 * Authentication event names
 * Namespaced with 'zorah:' prefix to avoid conflicts with other events
 */
export const AUTH_EVENTS = {
  /** Fired when user should be logged out (401, refresh failure, etc.) */
  LOGOUT: 'zorah:auth:logout',
  /** Fired when session has expired and user needs to re-authenticate */
  SESSION_EXPIRED: 'zorah:auth:session-expired',
  /** Fired when token has been successfully refreshed */
  TOKEN_REFRESHED: 'zorah:auth:token-refreshed',
} as const

/**
 * Logout event detail payload
 */
export interface LogoutEventDetail {
  /** Reason for the logout (for debugging/analytics) */
  reason: 'no_refresh_token' | 'refresh_failed' | 'manual' | 'session_timeout'
  /** Timestamp when the event was dispatched */
  timestamp: number
}

/**
 * Session expired event detail payload
 */
export interface SessionExpiredEventDetail {
  /** Timestamp when the session expired */
  timestamp: number
}

/**
 * Token refreshed event detail payload
 */
export interface TokenRefreshedEventDetail {
  /** Timestamp when the token was refreshed */
  timestamp: number
}

/**
 * Dispatch a logout event
 *
 * Called by the API interceptor when authentication fails and the user
 * should be logged out. All stores listening for this event will clear
 * their state.
 *
 * @param reason - Why the logout is occurring (for debugging/analytics)
 *
 * @example
 * ```typescript
 * // In api.ts response interceptor
 * dispatchLogout('refresh_failed')
 * ```
 */
export function dispatchLogout(reason: LogoutEventDetail['reason']): void {
  window.dispatchEvent(
    new CustomEvent<LogoutEventDetail>(AUTH_EVENTS.LOGOUT, {
      detail: { reason, timestamp: Date.now() },
    })
  )
}

/**
 * Dispatch a session expired event
 *
 * Called when the session has timed out or expired. This is distinct from
 * logout as it may trigger different UI behavior (e.g., "Session expired"
 * message instead of silent redirect).
 *
 * @example
 * ```typescript
 * dispatchSessionExpired()
 * ```
 */
export function dispatchSessionExpired(): void {
  window.dispatchEvent(
    new CustomEvent<SessionExpiredEventDetail>(AUTH_EVENTS.SESSION_EXPIRED, {
      detail: { timestamp: Date.now() },
    })
  )
}

/**
 * Dispatch a token refreshed event
 *
 * Called when the access token has been successfully refreshed. Other
 * modules can listen to this to retry failed operations.
 *
 * @example
 * ```typescript
 * dispatchTokenRefreshed()
 * ```
 */
export function dispatchTokenRefreshed(): void {
  window.dispatchEvent(
    new CustomEvent<TokenRefreshedEventDetail>(AUTH_EVENTS.TOKEN_REFRESHED, {
      detail: { timestamp: Date.now() },
    })
  )
}

/**
 * Subscribe to logout events
 *
 * @param callback - Function to call when logout event is dispatched
 * @returns Cleanup function to remove the listener
 *
 * @example
 * ```typescript
 * const unsubscribe = onAuthLogout((event) => {
 *   console.log('Logged out:', event.detail.reason)
 *   clearStoreState()
 * })
 *
 * // Later, to clean up:
 * unsubscribe()
 * ```
 */
export function onAuthLogout(callback: (event: CustomEvent<LogoutEventDetail>) => void): () => void {
  const handler = callback as EventListener
  window.addEventListener(AUTH_EVENTS.LOGOUT, handler)
  return () => window.removeEventListener(AUTH_EVENTS.LOGOUT, handler)
}

/**
 * Subscribe to session expired events
 *
 * @param callback - Function to call when session expired event is dispatched
 * @returns Cleanup function to remove the listener
 */
export function onSessionExpired(callback: (event: CustomEvent<SessionExpiredEventDetail>) => void): () => void {
  const handler = callback as EventListener
  window.addEventListener(AUTH_EVENTS.SESSION_EXPIRED, handler)
  return () => window.removeEventListener(AUTH_EVENTS.SESSION_EXPIRED, handler)
}

/**
 * Subscribe to token refreshed events
 *
 * @param callback - Function to call when token is refreshed
 * @returns Cleanup function to remove the listener
 */
export function onTokenRefreshed(callback: (event: CustomEvent<TokenRefreshedEventDetail>) => void): () => void {
  const handler = callback as EventListener
  window.addEventListener(AUTH_EVENTS.TOKEN_REFRESHED, handler)
  return () => window.removeEventListener(AUTH_EVENTS.TOKEN_REFRESHED, handler)
}
