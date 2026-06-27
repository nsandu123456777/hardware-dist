import type { FastifyRequest, FastifyReply } from 'fastify'
import type { TenantService } from './tenant.service.js'
import {
  updateTenantSchema,
  inviteUserSchema,
  updateMemberRoleSchema,
  type UpdateTenantInput,
  type InviteUserInput,
  type UpdateMemberRoleInput,
} from './tenant.schema.js'
import { success, badRequest } from '../../utils/response.js'
import { ForbiddenError } from '../../utils/errors.js'

export class TenantController {
  constructor(private tenantService: TenantService) {}

  /**
   * GET /tenants/current
   * Get current tenant details
   */
  async getCurrentTenant(request: FastifyRequest, reply: FastifyReply) {
    const tenant = await this.tenantService.getCurrentTenant(request.tenant!.id)
    return success(reply, { tenant })
  }

  /**
   * PATCH /tenants/current
   * Update current tenant (Owner/Admin only)
   */
  async updateTenant(request: FastifyRequest<{ Body: UpdateTenantInput }>, reply: FastifyReply) {
    // Check permissions - only owner or admin can update
    const role = request.tenantUser?.role.name
    if (!request.tenantUser?.isOwner && role !== 'Admin') {
      throw new ForbiddenError('Only owners and admins can update tenant settings')
    }

    // Validate input
    const parseResult = updateTenantSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenant = await this.tenantService.updateTenant(request.tenant!.id, parseResult.data)

    return success(reply, { tenant })
  }

  /**
   * GET /tenants/current/members
   * List all members of the current tenant
   */
  async getTenantMembers(request: FastifyRequest, reply: FastifyReply) {
    const result = await this.tenantService.getTenantMembers(request.tenant!.id)
    return success(reply, result)
  }

  /**
   * POST /tenants/current/invite
   * Invite a new user to the tenant (Admin only)
   */
  async inviteUser(request: FastifyRequest<{ Body: InviteUserInput }>, reply: FastifyReply) {
    // Check permissions - only owner or admin can invite
    const role = request.tenantUser?.role.name
    if (!request.tenantUser?.isOwner && role !== 'Admin') {
      throw new ForbiddenError('Only owners and admins can invite users')
    }

    // Validate input
    const parseResult = inviteUserSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const member = await this.tenantService.inviteUser(request.tenant!.id, request.user!.userId, parseResult.data)

    return success(reply, { member })
  }

  /**
   * GET /tenants/available
   * List all tenants available to the current user
   */
  async getAvailableTenants(request: FastifyRequest, reply: FastifyReply) {
    const tenants = await this.tenantService.getAvailableTenants(request.user!.userId)
    return success(reply, { tenants })
  }

  /**
   * PATCH /tenants/current/members/:userId
   * Change a member's role
   */
  async updateMemberRole(
    request: FastifyRequest<{ Params: { userId: string }; Body: UpdateMemberRoleInput }>,
    reply: FastifyReply
  ) {
    // Check permissions - only owner or admin can change roles
    const role = request.tenantUser?.role.name
    if (!request.tenantUser?.isOwner && role !== 'Admin') {
      throw new ForbiddenError('Only owners and admins can change member roles')
    }

    // Validate input
    const parseResult = updateMemberRoleSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const member = await this.tenantService.updateMemberRole(
      request.tenant!.id,
      request.params.userId,
      parseResult.data.roleId,
      request.user!.userId,
      request.tenantUser!.isOwner
    )

    return success(reply, { member })
  }

  /**
   * DELETE /tenants/current/members/:userId
   * Remove a member from the tenant
   */
  async removeMember(request: FastifyRequest<{ Params: { userId: string } }>, reply: FastifyReply) {
    // Check permissions - only owner or admin can remove members
    const role = request.tenantUser?.role.name
    if (!request.tenantUser?.isOwner && role !== 'Admin') {
      throw new ForbiddenError('Only owners and admins can remove members')
    }

    await this.tenantService.removeMember(request.tenant!.id, request.params.userId, request.user!.userId)

    return success(reply, { message: 'Member removed' })
  }
}
