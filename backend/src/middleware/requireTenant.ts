import type { FastifyRequest, FastifyReply } from 'fastify'
import { ForbiddenError } from '../utils/errors.js'

/**
 * Require Tenant Middleware
 *
 * Throws an error if no tenant context exists or if tenant is inactive.
 * Use this middleware for routes that require a tenant context.
 */
export async function requireTenant(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  if (!request.tenant) {
    throw new ForbiddenError('Tenant context required. Use subdomain or X-Tenant-ID header.')
  }

  if (!request.tenant.isActive) {
    throw new ForbiddenError('This account has been deactivated.')
  }
}

/**
 * Require tenant user to be an owner
 */
export async function requireOwner(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  if (!request.tenantUser?.isOwner) {
    throw new ForbiddenError('Only tenant owners can perform this action.')
  }
}

/**
 * Require tenant user to be owner or admin
 */
export async function requireAdmin(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  const role = request.tenantUser?.role.name
  if (!request.tenantUser?.isOwner && role !== 'Admin') {
    throw new ForbiddenError('Only owners and admins can perform this action.')
  }
}
