/**
 * Channel Scope Access Utilities
 *
 * Provides functions for checking and filtering access to communication channels
 * (email connections, Chatwoot inboxes) based on their scope setting.
 *
 * Scope types (hierarchical):
 * - personal: Only the owner (userId) can access
 * - department: All staff in the specified department at the specified branch can access
 * - branch: All staff assigned to the specified branch can access
 * - workspace: All users in the tenant can access
 *
 * Department scope requires BOTH branchId and departmentId because departments
 * are contextual to branch assignments (via BranchStaff -> Position -> Department).
 */

import type { FastifyRequest } from 'fastify'
import type { ChannelScope, Prisma } from '../generated/prisma/client.js'

/**
 * Get unique department IDs from user's branch positions
 * Returns a map of departmentId -> array of branchIds where user has that department
 */
function getUserDepartmentBranches(request: FastifyRequest): Map<string, string[]> {
  const departmentBranches = new Map<string, string[]>()

  if (!request.tenantUser?.branchPositions) {
    return departmentBranches
  }

  for (const position of request.tenantUser.branchPositions) {
    const existing = departmentBranches.get(position.departmentId) || []
    existing.push(position.branchId)
    departmentBranches.set(position.departmentId, existing)
  }

  return departmentBranches
}

/**
 * Check if user can access a channel based on its scope
 */
export function canAccessChannel(
  request: FastifyRequest,
  scope: ChannelScope,
  userId: string | null,
  branchId: string | null,
  departmentId: string | null = null
): boolean {
  if (!request.tenantUser) return false

  const currentUserId = request.userId!
  const { effectiveCorporate, branchIds, branchPositions } = request.tenantUser

  // Corporate users can access all channels
  if (effectiveCorporate) return true

  switch (scope) {
    case 'personal':
      return userId === currentUserId

    case 'department':
      // Must have both branchId and departmentId for department scope
      if (!branchId || !departmentId) return false
      // Check if user has this department at this specific branch
      return branchPositions.some((p) => p.branchId === branchId && p.departmentId === departmentId)

    case 'branch':
      if (!branchId) return false
      return branchIds.includes(branchId)

    case 'workspace':
      return true

    default:
      return false
  }
}

/**
 * Build Prisma where clause for filtering email connections by user access
 *
 * Returns a filter that includes:
 * - All workspace-scoped channels
 * - Branch-scoped channels for user's assigned branches
 * - Department-scoped channels for user's departments at specific branches
 * - Personal channels owned by the user
 */
export function buildChannelAccessFilter(request: FastifyRequest): Prisma.EmailConnectionWhereInput {
  if (!request.tenantUser) {
    return { id: '__NONE__' }
  }

  const { effectiveCorporate, branchIds, branchPositions } = request.tenantUser
  const userId = request.userId!
  const tenantId = request.tenant!.id

  // Corporate users see all channels
  if (effectiveCorporate) {
    return { tenantId }
  }

  // Build OR conditions for accessible channels
  const orConditions: Prisma.EmailConnectionWhereInput[] = [{ scope: 'workspace' }, { scope: 'personal', userId }]

  // Branch-scoped channels
  if (branchIds.length > 0) {
    orConditions.push({
      scope: 'branch',
      branchId: branchIds.length === 1 ? branchIds[0] : { in: branchIds },
    })
  }

  // Department-scoped channels - need to match both branch AND department
  if (branchPositions.length > 0) {
    const departmentConditions: Prisma.EmailConnectionWhereInput[] = branchPositions.map((p) => ({
      scope: 'department' as const,
      branchId: p.branchId,
      departmentId: p.departmentId,
    }))
    orConditions.push(...departmentConditions)
  }

  return {
    tenantId,
    OR: orConditions,
  }
}

/**
 * Build Prisma where clause for filtering Chatwoot inboxes by user access
 */
export function buildInboxAccessFilter(request: FastifyRequest): Prisma.ChatwootInboxWhereInput {
  if (!request.tenantUser) {
    return { id: '__NONE__' }
  }

  const { effectiveCorporate, branchIds, branchPositions } = request.tenantUser
  const userId = request.userId!

  // Corporate users see all inboxes
  if (effectiveCorporate) {
    return {}
  }

  // Build OR conditions for accessible inboxes
  const orConditions: Prisma.ChatwootInboxWhereInput[] = [
    { scope: 'workspace' },
    { scope: 'personal', defaultAssigneeId: userId },
  ]

  // Branch-scoped inboxes
  if (branchIds.length > 0) {
    orConditions.push({
      scope: 'branch',
      branchId: branchIds.length === 1 ? branchIds[0] : { in: branchIds },
    })
  }

  // Department-scoped inboxes - need to match both branch AND department
  if (branchPositions.length > 0) {
    const departmentConditions: Prisma.ChatwootInboxWhereInput[] = branchPositions.map((p) => ({
      scope: 'department' as const,
      branchId: p.branchId,
      departmentId: p.departmentId,
    }))
    orConditions.push(...departmentConditions)
  }

  return { OR: orConditions }
}

/**
 * Build Prisma where clause for filtering conversations by user's channel access
 *
 * Filters based on conversation's branchId and departmentId which are
 * inherited from the source channel when conversations are created.
 */
export function buildConversationBranchFilter(request: FastifyRequest): Prisma.ConversationWhereInput {
  if (!request.tenantUser) {
    return { id: '__NONE__' }
  }

  const { effectiveCorporate, branchIds, branchPositions } = request.tenantUser
  const userId = request.userId!
  const tenantId = request.tenant!.id

  // Corporate users see all conversations
  if (effectiveCorporate) {
    return { tenantId }
  }

  // Build OR conditions for accessible conversations
  const orConditions: Prisma.ConversationWhereInput[] = [
    // Workspace-level conversations (no branch/department restriction)
    { branchId: null, departmentId: null },
    // Conversations assigned to the user
    { assignedTo: userId },
  ]

  // Branch-level conversations (branchId set, no department restriction)
  if (branchIds.length > 0) {
    orConditions.push({
      branchId: branchIds.length === 1 ? branchIds[0] : { in: branchIds },
      departmentId: null,
    })
  }

  // Department-level conversations - user can see if they have this department at this branch
  if (branchPositions.length > 0) {
    const departmentConditions: Prisma.ConversationWhereInput[] = branchPositions.map((p) => ({
      branchId: p.branchId,
      departmentId: p.departmentId,
    }))
    orConditions.push(...departmentConditions)
  }

  return {
    tenantId,
    OR: orConditions,
  }
}

/**
 * Determine the branchId and departmentId to assign to a new conversation
 * based on the source channel's scope
 */
export function getConversationScopeIds(
  channelScope: ChannelScope,
  channelBranchId: string | null,
  channelDepartmentId: string | null
): { branchId: string | null; departmentId: string | null } {
  switch (channelScope) {
    case 'department':
      // Department scope propagates both branchId and departmentId
      return {
        branchId: channelBranchId,
        departmentId: channelDepartmentId,
      }

    case 'branch':
      // Branch scope propagates only branchId
      return {
        branchId: channelBranchId,
        departmentId: null,
      }

    case 'personal':
    case 'workspace':
    default:
      // Personal and workspace don't propagate any scope
      return {
        branchId: null,
        departmentId: null,
      }
  }
}

/**
 * Legacy function for backward compatibility
 * @deprecated Use getConversationScopeIds instead
 */
export function getConversationBranchId(channelScope: ChannelScope, channelBranchId: string | null): string | null {
  if ((channelScope === 'branch' || channelScope === 'department') && channelBranchId) {
    return channelBranchId
  }
  return null
}

/**
 * Validate scope configuration when creating/updating a channel
 *
 * Rules:
 * - personal: userId must be set
 * - department: both branchId and departmentId must be set
 * - branch: branchId must be set
 * - workspace: no additional requirements
 */
export function validateScopeConfig(
  scope: ChannelScope,
  userId: string | null | undefined,
  branchId: string | null | undefined,
  departmentId: string | null | undefined = undefined
): { valid: boolean; error?: string } {
  switch (scope) {
    case 'personal':
      if (!userId) {
        return { valid: false, error: 'Personal scope requires a user ID' }
      }
      return { valid: true }

    case 'department':
      if (!branchId) {
        return { valid: false, error: 'Department scope requires a branch ID' }
      }
      if (!departmentId) {
        return { valid: false, error: 'Department scope requires a department ID' }
      }
      return { valid: true }

    case 'branch':
      if (!branchId) {
        return { valid: false, error: 'Branch scope requires a branch ID' }
      }
      return { valid: true }

    case 'workspace':
      return { valid: true }

    default:
      return { valid: false, error: `Invalid scope: ${scope}` }
  }
}
