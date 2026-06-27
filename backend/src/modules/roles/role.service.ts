import { prisma } from '../../config/index.js'
import { NotFoundError, ConflictError, ForbiddenError } from '../../utils/errors.js'
import type { CreateRoleInput, UpdateRoleInput, RoleResponse, RoleDetailResponse } from './role.schema.js'

function toRoleResponse(role: {
  id: string
  name: string
  description: string | null
  permissions: unknown
  isSystem: boolean
  createdAt: Date
  updatedAt: Date
}): RoleResponse {
  return {
    id: role.id,
    name: role.name,
    description: role.description,
    permissions: role.permissions,
    isSystem: role.isSystem,
    createdAt: role.createdAt,
    updatedAt: role.updatedAt,
  }
}

export class RoleService {
  /**
   * List all roles for a tenant
   */
  async listRoles(tenantId: string): Promise<RoleResponse[]> {
    const roles = await prisma.role.findMany({
      where: { tenantId },
      orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
    })

    return roles.map(toRoleResponse)
  }

  /**
   * Get a specific role with member count
   */
  async getRole(tenantId: string, roleId: string): Promise<RoleDetailResponse> {
    const role = await prisma.role.findFirst({
      where: { id: roleId, tenantId },
    })

    if (!role) {
      throw new NotFoundError('Role', roleId)
    }

    // Get member count
    const memberCount = await prisma.tenantUser.count({
      where: { tenantId, roleId },
    })

    return {
      ...toRoleResponse(role),
      memberCount,
    }
  }

  /**
   * Create a custom role
   */
  async createRole(tenantId: string, input: CreateRoleInput): Promise<RoleResponse> {
    const { name, description, permissions } = input

    // Check if role name already exists in this tenant
    const existingRole = await prisma.role.findFirst({
      where: { tenantId, name },
    })

    if (existingRole) {
      throw new ConflictError(`Role "${name}" already exists`)
    }

    const role = await prisma.role.create({
      data: {
        tenantId,
        name,
        description: description ?? null,
        permissions,
        isSystem: false,
      },
    })

    return toRoleResponse(role)
  }

  /**
   * Update a custom role
   */
  async updateRole(tenantId: string, roleId: string, input: UpdateRoleInput): Promise<RoleResponse> {
    const role = await prisma.role.findFirst({
      where: { id: roleId, tenantId },
    })

    if (!role) {
      throw new NotFoundError('Role', roleId)
    }

    if (role.isSystem) {
      throw new ForbiddenError('Cannot modify system roles')
    }

    // Check if new name conflicts with existing role
    if (input.name && input.name !== role.name) {
      const existingRole = await prisma.role.findFirst({
        where: { tenantId, name: input.name },
      })

      if (existingRole) {
        throw new ConflictError(`Role "${input.name}" already exists`)
      }
    }

    const updated = await prisma.role.update({
      where: { id: roleId },
      data: {
        name: input.name ?? role.name,
        description: input.description !== undefined ? input.description : role.description,
        permissions: input.permissions ?? (role.permissions as object),
      },
    })

    return toRoleResponse(updated)
  }

  /**
   * Delete a custom role
   */
  async deleteRole(tenantId: string, roleId: string): Promise<void> {
    const role = await prisma.role.findFirst({
      where: { id: roleId, tenantId },
    })

    if (!role) {
      throw new NotFoundError('Role', roleId)
    }

    if (role.isSystem) {
      throw new ForbiddenError('Cannot delete system roles')
    }

    // Check if any users are assigned to this role
    const memberCount = await prisma.tenantUser.count({
      where: { tenantId, roleId },
    })

    if (memberCount > 0) {
      throw new ConflictError(`Cannot delete role "${role.name}" - ${memberCount} user(s) are assigned to it`)
    }

    await prisma.role.delete({
      where: { id: roleId },
    })
  }
}
