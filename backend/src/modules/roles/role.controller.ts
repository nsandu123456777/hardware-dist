import type { FastifyRequest, FastifyReply } from 'fastify'
import type { RoleService } from './role.service.js'
import { createRoleSchema, updateRoleSchema, type CreateRoleInput, type UpdateRoleInput } from './role.schema.js'
import { success, created, badRequest } from '../../utils/response.js'

export class RoleController {
  constructor(private roleService: RoleService) {}

  /**
   * GET /roles
   * List all roles for the current tenant
   */
  async listRoles(request: FastifyRequest, reply: FastifyReply) {
    const roles = await this.roleService.listRoles(request.tenant!.id)
    return success(reply, { roles })
  }

  /**
   * GET /roles/:id
   * Get a specific role
   */
  async getRole(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const role = await this.roleService.getRole(request.tenant!.id, request.params.id)
    return success(reply, { role })
  }

  /**
   * POST /roles
   * Create a custom role
   */
  async createRole(request: FastifyRequest<{ Body: CreateRoleInput }>, reply: FastifyReply) {
    // Validate input
    const parseResult = createRoleSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const role = await this.roleService.createRole(request.tenant!.id, parseResult.data)

    return created(reply, { role })
  }

  /**
   * PATCH /roles/:id
   * Update a custom role
   */
  async updateRole(request: FastifyRequest<{ Params: { id: string }; Body: UpdateRoleInput }>, reply: FastifyReply) {
    // Validate input
    const parseResult = updateRoleSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const role = await this.roleService.updateRole(request.tenant!.id, request.params.id, parseResult.data)

    return success(reply, { role })
  }

  /**
   * DELETE /roles/:id
   * Delete a custom role
   */
  async deleteRole(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    await this.roleService.deleteRole(request.tenant!.id, request.params.id)
    return success(reply, { message: 'Role deleted' })
  }
}
