import type { FastifyRequest } from 'fastify'
import { ForbiddenError } from './errors.js'

/**
 * Get tenant ID from request - throws if not present
 */
export function getTenantId(request: FastifyRequest): string {
  if (!request.tenant) {
    throw new ForbiddenError('Tenant context required')
  }
  return request.tenant.id
}

/**
 * Wrapper to add tenantId to all create operations
 */
export function withTenant<T extends object>(request: FastifyRequest, data: T): T & { tenantId: string } {
  return {
    ...data,
    tenantId: getTenantId(request),
  }
}

/**
 * Wrapper to add tenantId filter to all queries
 */
export function tenantFilter(request: FastifyRequest): { tenantId: string } {
  return {
    tenantId: getTenantId(request),
  }
}

/**
 * Combine tenant filter with additional where conditions
 */
export function tenantWhere<T extends object>(request: FastifyRequest, where: T): T & { tenantId: string } {
  return {
    ...where,
    tenantId: getTenantId(request),
  }
}
