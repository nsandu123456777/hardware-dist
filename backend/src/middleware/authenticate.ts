import type { FastifyRequest, FastifyReply } from 'fastify'
import { UnauthorizedError, ForbiddenError } from '../utils/errors.js'
import { verifyTenantAccess } from './tenantContext.js'

export async function authenticate(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  try {
    // Extract token from Authorization header
    const authHeader = request.headers.authorization

    if (!authHeader) {
      throw new UnauthorizedError('Authorization header is required')
    }

    if (!authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('Invalid authorization format. Use: Bearer <token>')
    }

    const token = authHeader.slice(7) // Remove 'Bearer ' prefix

    if (!token) {
      throw new UnauthorizedError('Token is required')
    }

    // Verify the JWT token
    const decoded = await request.server.jwt.verify<{
      userId: string
      email: string
    }>(token)

    // Attach user info to request
    request.user = {
      userId: decoded.userId,
      email: decoded.email,
    }
    request.userId = decoded.userId

    // If there's a tenant context, verify user has access and load their role
    if (request.tenant) {
      const tenantUser = await verifyTenantAccess(decoded.userId, request.tenant.id)

      if (!tenantUser) {
        throw new ForbiddenError('You do not have access to this tenant')
      }

      request.tenantUser = tenantUser
    }
  } catch (error) {
    if (error instanceof UnauthorizedError || error instanceof ForbiddenError) {
      throw error
    }

    // Handle JWT verification errors
    const err = error as Error
    if (err.name === 'TokenExpiredError') {
      throw new UnauthorizedError('Token has expired')
    }
    if (err.name === 'JsonWebTokenError') {
      throw new UnauthorizedError('Invalid token')
    }

    throw new UnauthorizedError('Authentication failed')
  }
}

/**
 * Optional authentication - doesn't throw if no token provided
 * Still validates token if present
 */
export async function optionalAuthenticate(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const authHeader = request.headers.authorization

  if (!authHeader) {
    return // No auth header is OK for optional auth
  }

  // If auth header is present, validate it
  return authenticate(request, reply)
}
