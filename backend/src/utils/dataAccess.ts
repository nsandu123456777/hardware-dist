import type { FastifyRequest } from 'fastify'

export type DataAccessLevel = 'own' | 'team' | 'all'

/**
 * Determine data access level for a user
 * For now, base it on role:
 * - Owner/Admin: all
 * - Manager: team (future: based on workspace)
 * - User: own
 */
export function getDataAccessLevel(request: FastifyRequest): DataAccessLevel {
  if (!request.tenantUser) {
    return 'own'
  }

  const roleName = request.tenantUser.role.name

  if (roleName === 'Owner' || roleName === 'Admin') {
    return 'all'
  }

  if (roleName === 'Manager') {
    return 'team' // For now, treat as 'all' until we have teams
  }

  return 'own'
}

/**
 * Build a where clause that respects data access levels
 */
export function buildAccessFilter(request: FastifyRequest, ownerField: string = 'ownerId'): Record<string, unknown> {
  const accessLevel = getDataAccessLevel(request)
  const tenantId = request.tenant!.id

  const baseFilter = { tenantId }

  switch (accessLevel) {
    case 'all':
      return baseFilter

    case 'team':
      // TODO: When workspaces are implemented, filter by workspace
      // For now, same as 'all'
      return baseFilter

    case 'own':
      return {
        ...baseFilter,
        [ownerField]: request.user!.userId,
      }

    default:
      return {
        ...baseFilter,
        [ownerField]: request.user!.userId,
      }
  }
}

/**
 * Check if user can access a specific record
 */
export function canAccessRecord(request: FastifyRequest, recordOwnerId: string): boolean {
  const accessLevel = getDataAccessLevel(request)

  if (accessLevel === 'all' || accessLevel === 'team') {
    return true
  }

  // 'own' level - must be the owner
  return recordOwnerId === request.user!.userId
}

/**
 * Check if user can modify a specific record
 * More restrictive than access - Managers can read team data but may not be able to modify it
 */
export function canModifyRecord(request: FastifyRequest, recordOwnerId: string): boolean {
  const accessLevel = getDataAccessLevel(request)

  if (accessLevel === 'all') {
    return true
  }

  // For 'team' and 'own', must be the owner to modify
  return recordOwnerId === request.user!.userId
}
