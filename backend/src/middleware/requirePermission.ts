import type { FastifyRequest, FastifyReply } from 'fastify'
import { ForbiddenError } from '../utils/errors.js'
import { hasPermission, hasAnyPermission } from '../utils/permissions.js'

/**
 * Middleware factory to require a specific permission
 * Usage: { preHandler: [authenticate, requireTenant, requirePermission('contacts', 'create')] }
 */
export function requirePermission(resource: string, action: string) {
  return async function (request: FastifyRequest, _reply: FastifyReply): Promise<void> {
    if (!request.tenantUser) {
      throw new ForbiddenError('Authentication required')
    }

    const permissions = request.tenantUser.role.permissions as Record<string, string[]>

    if (!hasPermission(permissions, resource, action)) {
      throw new ForbiddenError(`You don't have permission to ${action} ${resource}`)
    }
  }
}

/**
 * Require any of the specified permissions (OR logic)
 */
export function requireAnyPermission(checks: Array<{ resource: string; action: string }>) {
  return async function (request: FastifyRequest, _reply: FastifyReply): Promise<void> {
    if (!request.tenantUser) {
      throw new ForbiddenError('Authentication required')
    }

    const permissions = request.tenantUser.role.permissions as Record<string, string[]>

    if (!hasAnyPermission(permissions, checks)) {
      throw new ForbiddenError("You don't have permission for this action")
    }
  }
}

/**
 * Require all of the specified permissions (AND logic)
 */
export function requireAllPermissions(checks: Array<{ resource: string; action: string }>) {
  return async function (request: FastifyRequest, _reply: FastifyReply): Promise<void> {
    if (!request.tenantUser) {
      throw new ForbiddenError('Authentication required')
    }

    const permissions = request.tenantUser.role.permissions as Record<string, string[]>

    for (const { resource, action } of checks) {
      if (!hasPermission(permissions, resource, action)) {
        throw new ForbiddenError(`You don't have permission to ${action} ${resource}`)
      }
    }
  }
}
