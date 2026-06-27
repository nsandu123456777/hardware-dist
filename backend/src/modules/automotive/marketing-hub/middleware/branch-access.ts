/**
 * Branch Access Middleware
 * Validates branch access for Marketing Hub resources
 */

import type { FastifyRequest, FastifyReply } from 'fastify'
import { ForbiddenError } from '../../../../utils/errors.js'

/**
 * Verify user has access to a specific branch
 * Used when resources are branch-scoped
 */
export function requireBranchAccess(branchIdParam: string = 'branchId') {
  return async function (request: FastifyRequest, _reply: FastifyReply): Promise<void> {
    if (!request.tenantUser) {
      throw new ForbiddenError('Authentication required')
    }

    // Extract branchId from params, query, or body
    const branchId =
      (request.params as any)[branchIdParam] ||
      (request.query as any)[branchIdParam] ||
      (request.body as any)?.[branchIdParam]

    if (!branchId) {
      // No branch specified - allow (might be tenant-wide resource)
      return
    }

    // Corporate users have access to all branches
    if (request.tenantUser.effectiveCorporate) {
      return
    }

    // Check if user is assigned to this branch
    const hasAccess = request.tenantUser.branchIds.includes(branchId)

    if (!hasAccess) {
      throw new ForbiddenError('You do not have access to this branch')
    }
  }
}

/**
 * Verify user can create resources for a branch
 * Corporate users can create for any branch
 * Branch users can only create for their assigned branches
 */
export function requireBranchCreateAccess() {
  return async function (request: FastifyRequest, _reply: FastifyReply): Promise<void> {
    if (!request.tenantUser) {
      throw new ForbiddenError('Authentication required')
    }

    const branchId = (request.body as any)?.branchId

    // No branch specified - allow (tenant-wide resource)
    if (!branchId) {
      return
    }

    // Corporate users can create for any branch
    if (request.tenantUser.effectiveCorporate) {
      return
    }

    // Branch users can only create for their assigned branches
    const hasAccess = request.tenantUser.branchIds.includes(branchId)

    if (!hasAccess) {
      throw new ForbiddenError('You cannot create resources for this branch')
    }
  }
}

/**
 * Extract branch context from request
 * Returns branchId if user is branch-scoped, null if corporate
 */
export function extractBranchContext(request: FastifyRequest): string | undefined {
  if (!request.tenantUser) {
    return undefined
  }

  // Corporate users have no branch filter
  if (request.tenantUser.effectiveCorporate) {
    return undefined
  }

  // Return primary branch for branch-scoped users
  return request.tenantUser.primaryBranchId || undefined
}

/**
 * Build branch filter for queries
 * Corporate: no filter (sees all)
 * Branch: filter by assigned branches + tenant-wide (branchId: null)
 */
export function buildBranchFilter(request: FastifyRequest):
  | {
      OR?: Array<{ branchId: string | null }>
    }
  | {} {
  if (!request.tenantUser) {
    return {}
  }

  // Corporate sees all
  if (request.tenantUser.effectiveCorporate) {
    return {}
  }

  // No branch assignments - only tenant-wide
  if (request.tenantUser.branchIds.length === 0) {
    return { OR: [{ branchId: null }] }
  }

  // Branch user sees own branches + tenant-wide
  return {
    OR: [...request.tenantUser.branchIds.map((id) => ({ branchId: id })), { branchId: null }],
  }
}
