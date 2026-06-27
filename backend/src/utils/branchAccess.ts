import type { FastifyRequest, FastifyReply } from 'fastify'
import { ForbiddenError } from './errors.js'

/**
 * Branch Access Utilities
 *
 * Provides functions for checking and enforcing branch-level access control
 * in automotive tenants. Corporate users (isCorporate = true) see all branches,
 * while non-corporate users only see their assigned branches.
 */

/**
 * Check if user has corporate-level access (sees all branches)
 */
export function isCorporateUser(request: FastifyRequest): boolean {
  return request.tenantUser?.isCorporate === true
}

/**
 * Check if user can access a specific branch
 * Corporate users can access all branches
 * Non-corporate users can only access their assigned branches
 */
export function canAccessBranch(request: FastifyRequest, branchId: string | null): boolean {
  if (!branchId) return false
  if (!request.tenantUser) return false
  if (request.tenantUser.isCorporate) return true
  if (request.tenantUser.isOwner) return true
  return request.tenantUser.branchIds.includes(branchId)
}

/**
 * Get branchId filter for Prisma queries
 * - Corporate users: no filter (see all)
 * - Branch users: filter to their assigned branches
 * - Users with no assignments: return impossible filter
 */
export function getBranchFilter(request: FastifyRequest): { branchId?: string | { in: string[] } } {
  if (!request.tenantUser) return {}

  // Corporate users and owners see all branches
  if (request.tenantUser.isCorporate || request.tenantUser.isOwner) {
    return {}
  }

  const branchIds = request.tenantUser.branchIds

  // No branch assignments - return filter that matches nothing
  if (branchIds.length === 0) {
    return { branchId: '__NONE__' }
  }

  // Single branch - direct equality
  if (branchIds.length === 1) {
    return { branchId: branchIds[0] }
  }

  // Multiple branches - use IN clause
  return { branchId: { in: branchIds } }
}

/**
 * Build where clause with branch filtering for automotive entities
 * Combines tenant isolation with branch-level access control
 */
export function buildBranchAccessFilter(
  request: FastifyRequest,
  additionalFilters: Record<string, unknown> = {}
): Record<string, unknown> {
  const tenantId = request.tenant!.id
  const branchFilter = getBranchFilter(request)

  return {
    tenantId,
    ...branchFilter,
    ...additionalFilters,
  }
}

/**
 * Middleware: Require corporate access
 * Use this for operations that should only be performed by corporate users
 * (e.g., branch create/update/delete)
 */
export function requireCorporate() {
  return async function requireCorporateHandler(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
    if (!request.tenantUser) {
      throw new ForbiddenError('Authentication required')
    }

    // Owners always have corporate access
    if (request.tenantUser.isOwner) {
      return
    }

    if (!request.tenantUser.isCorporate) {
      throw new ForbiddenError('Corporate access required for this action')
    }
  }
}

/**
 * Middleware factory: Require access to a specific branch
 * Use this for operations on branch-specific resources
 */
export function requireBranchAccess(getBranchId: (request: FastifyRequest) => string | undefined) {
  return async function requireBranchAccessHandler(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
    const branchId = getBranchId(request)

    if (!branchId) {
      throw new ForbiddenError('Branch ID required')
    }

    if (!canAccessBranch(request, branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }
  }
}

/**
 * Check if user can manage branches (create/update/delete)
 * Only corporate users and owners can manage branches
 */
export function canManageBranches(request: FastifyRequest): boolean {
  if (!request.tenantUser) return false
  return request.tenantUser.isCorporate || request.tenantUser.isOwner
}
