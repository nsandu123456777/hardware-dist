import type { FastifyRequest, FastifyReply } from 'fastify'
import type { ApiKeyScope } from '../generated/prisma/client.js'
import { UnauthorizedError } from '../utils/errors.js'

/**
 * Middleware to require specific API key scope
 *
 * Usage in route:
 * app.get('/contacts', { preHandler: [apiKeyAuth, requireApiKeyScope('contacts_read')] }, ...)
 */
export function requireApiKeyScope(requiredScope: ApiKeyScope) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    // Skip if using JWT (not API key)
    if (!request.apiKey) {
      return // Let other auth middleware handle it
    }

    const scopes = request.apiKey.scopes || []

    // Check if API key has required scope or 'all' scope
    if (!scopes.includes('all') && !scopes.includes(requiredScope)) {
      throw new UnauthorizedError(
        `Insufficient permissions. Required scope: ${requiredScope}, granted: ${scopes.join(', ')}`
      )
    }
  }
}

/**
 * Check if API key has ANY of the required scopes
 */
export function requireAnyApiKeyScope(...requiredScopes: ApiKeyScope[]) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    if (!request.apiKey) {
      return
    }

    const scopes = request.apiKey.scopes || []

    if (scopes.includes('all')) {
      return // 'all' scope grants everything
    }

    const hasAnyScope = requiredScopes.some((scope) => scopes.includes(scope))
    if (!hasAnyScope) {
      throw new UnauthorizedError(
        `Insufficient permissions. Required one of: ${requiredScopes.join(', ')}, granted: ${scopes.join(', ')}`
      )
    }
  }
}
