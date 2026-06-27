import bcrypt from 'bcrypt'
import { prisma } from '../../config/index.js'
import { NotFoundError, ConflictError, ForbiddenError } from '../../utils/errors.js'
import type {
  UpdateTenantInput,
  InviteUserInput,
  TenantResponse,
  TenantMemberResponse,
  RoleResponse,
  AvailableTenantResponse,
} from './tenant.schema.js'

const BCRYPT_ROUNDS = 12

function toTenantResponse(tenant: {
  id: string
  name: string
  slug: string
  type: string
  customDomain: string | null
  isActive: boolean
  settings: unknown
  branding: unknown
  featureFlags: unknown
  companyName: string | null
  physicalAddress: string | null
  website: string | null
  industry: string | null
  companySize: string | null
  phone: string | null
  supportEmail: string | null
  billingEmail: string | null
  privacyPolicyUrl: string | null
  trackingDisclosure: string | null
  dataRetentionDays: number
  requireDoubleOptIn: boolean
  createdAt: Date
  updatedAt: Date
}): TenantResponse {
  return {
    id: tenant.id,
    name: tenant.name,
    slug: tenant.slug,
    type: tenant.type,
    customDomain: tenant.customDomain,
    isActive: tenant.isActive,
    settings: tenant.settings,
    branding: tenant.branding,
    featureFlags: tenant.featureFlags,
    companyName: tenant.companyName,
    physicalAddress: tenant.physicalAddress,
    website: tenant.website,
    industry: tenant.industry,
    companySize: tenant.companySize,
    phone: tenant.phone,
    supportEmail: tenant.supportEmail,
    billingEmail: tenant.billingEmail,
    privacyPolicyUrl: tenant.privacyPolicyUrl,
    trackingDisclosure: tenant.trackingDisclosure,
    dataRetentionDays: tenant.dataRetentionDays,
    requireDoubleOptIn: tenant.requireDoubleOptIn,
    createdAt: tenant.createdAt,
    updatedAt: tenant.updatedAt,
  }
}

export class TenantService {
  /**
   * Get current tenant details
   */
  async getCurrentTenant(tenantId: string): Promise<TenantResponse> {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
    })

    if (!tenant) {
      throw new NotFoundError('Tenant', tenantId)
    }

    return toTenantResponse(tenant)
  }

  /**
   * Update current tenant
   */
  async updateTenant(tenantId: string, input: UpdateTenantInput): Promise<TenantResponse> {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
    })

    if (!tenant) {
      throw new NotFoundError('Tenant', tenantId)
    }

    // Merge settings and branding with existing values
    const updatedSettings = input.settings ? { ...(tenant.settings as object), ...input.settings } : tenant.settings

    const updatedBranding = input.branding ? { ...(tenant.branding as object), ...input.branding } : tenant.branding

    const updatedFeatureFlags = input.featureFlags
      ? { ...(tenant.featureFlags as object), ...input.featureFlags }
      : tenant.featureFlags

    // Build update data, only including provided fields
    const updateData: Record<string, unknown> = {
      name: input.name ?? tenant.name,
      settings: updatedSettings as object,
      branding: updatedBranding as object,
      featureFlags: updatedFeatureFlags as object,
    }

    // Add organization details if provided
    if (input.companyName !== undefined) updateData.companyName = input.companyName
    if (input.physicalAddress !== undefined) updateData.physicalAddress = input.physicalAddress
    if (input.website !== undefined) updateData.website = input.website || null
    if (input.industry !== undefined) updateData.industry = input.industry
    if (input.companySize !== undefined) updateData.companySize = input.companySize

    // Add contact information if provided
    if (input.phone !== undefined) updateData.phone = input.phone
    if (input.supportEmail !== undefined) updateData.supportEmail = input.supportEmail || null
    if (input.billingEmail !== undefined) updateData.billingEmail = input.billingEmail || null

    // Add compliance fields if provided
    if (input.privacyPolicyUrl !== undefined) updateData.privacyPolicyUrl = input.privacyPolicyUrl || null
    if (input.trackingDisclosure !== undefined) updateData.trackingDisclosure = input.trackingDisclosure
    if (input.customDomain !== undefined) updateData.customDomain = input.customDomain

    const updated = await prisma.tenant.update({
      where: { id: tenantId },
      data: updateData,
    })

    return toTenantResponse(updated)
  }

  /**
   * Get all members of the current tenant
   */
  async getTenantMembers(tenantId: string): Promise<{
    members: TenantMemberResponse[]
    roles: RoleResponse[]
  }> {
    const tenantUsers = await prisma.tenantUser.findMany({
      where: { tenantId },
      include: {
        user: true,
        role: true,
      },
      orderBy: [{ isOwner: 'desc' }, { createdAt: 'asc' }],
    })

    const roles = await prisma.role.findMany({
      where: { tenantId },
      orderBy: { name: 'asc' },
    })

    const members: TenantMemberResponse[] = tenantUsers.map((tu) => ({
      id: tu.id,
      user: {
        id: tu.user.id,
        email: tu.user.email,
        firstName: tu.user.firstName,
        lastName: tu.user.lastName,
        avatar: tu.user.avatar,
        isActive: tu.user.isActive,
        lastLoginAt: tu.user.lastLoginAt,
      },
      role: {
        id: tu.role.id,
        name: tu.role.name,
      },
      isOwner: tu.isOwner,
      joinedAt: tu.createdAt,
    }))

    const roleResponses: RoleResponse[] = roles.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      isSystem: r.isSystem,
    }))

    return { members, roles: roleResponses }
  }

  /**
   * Invite a new user to the tenant
   */
  async inviteUser(tenantId: string, inviterId: string, input: InviteUserInput): Promise<TenantMemberResponse> {
    const { email, firstName, lastName, roleId } = input

    // Verify the role belongs to this tenant
    const role = await prisma.role.findFirst({
      where: {
        id: roleId,
        tenantId,
      },
    })

    if (!role) {
      throw new NotFoundError('Role', roleId)
    }

    // Check if user already exists
    let user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    })

    if (user) {
      // Check if user is already a member of this tenant
      const existingMembership = await prisma.tenantUser.findUnique({
        where: {
          tenantId_userId: {
            tenantId,
            userId: user.id,
          },
        },
      })

      if (existingMembership) {
        throw new ConflictError('User is already a member of this tenant')
      }
    } else {
      // Create new user with a temporary password (they'll need to reset it)
      const tempPassword = Math.random().toString(36).slice(-12)
      const passwordHash = await bcrypt.hash(tempPassword, BCRYPT_ROUNDS)

      user = await prisma.user.create({
        data: {
          email: email.toLowerCase(),
          passwordHash,
          firstName,
          lastName,
        },
      })

      // TODO: Send invitation email with password reset link
    }

    // Create tenant_user membership
    const tenantUser = await prisma.tenantUser.create({
      data: {
        tenantId,
        userId: user.id,
        roleId,
        isOwner: false,
        invitedBy: inviterId,
      },
      include: {
        user: true,
        role: true,
      },
    })

    return {
      id: tenantUser.id,
      user: {
        id: tenantUser.user.id,
        email: tenantUser.user.email,
        firstName: tenantUser.user.firstName,
        lastName: tenantUser.user.lastName,
        avatar: tenantUser.user.avatar,
        isActive: tenantUser.user.isActive,
        lastLoginAt: tenantUser.user.lastLoginAt,
      },
      role: {
        id: tenantUser.role.id,
        name: tenantUser.role.name,
      },
      isOwner: tenantUser.isOwner,
      joinedAt: tenantUser.createdAt,
    }
  }

  /**
   * Get all tenants available to the current user
   */
  async getAvailableTenants(userId: string): Promise<AvailableTenantResponse[]> {
    const tenantUsers = await prisma.tenantUser.findMany({
      where: { userId },
      include: {
        tenant: true,
        role: true,
      },
    })

    return tenantUsers.map((tu) => ({
      tenant: {
        id: tu.tenant.id,
        name: tu.tenant.name,
        slug: tu.tenant.slug,
        type: tu.tenant.type,
      },
      role: {
        id: tu.role.id,
        name: tu.role.name,
      },
      isOwner: tu.isOwner,
    }))
  }

  /**
   * Update a member's role
   */
  async updateMemberRole(
    tenantId: string,
    targetUserId: string,
    newRoleId: string,
    currentUserId: string,
    currentUserIsOwner: boolean
  ): Promise<TenantMemberResponse> {
    // Find the target user's membership
    const targetMembership = await prisma.tenantUser.findFirst({
      where: {
        tenantId,
        userId: targetUserId,
      },
      include: {
        user: true,
        role: true,
      },
    })

    if (!targetMembership) {
      throw new NotFoundError('Member', targetUserId)
    }

    // Cannot change an Owner's role unless you're also an Owner
    if (targetMembership.isOwner && !currentUserIsOwner) {
      throw new ForbiddenError("Only owners can change another owner's role")
    }

    // Verify the new role belongs to this tenant
    const newRole = await prisma.role.findFirst({
      where: {
        id: newRoleId,
        tenantId,
      },
    })

    if (!newRole) {
      throw new NotFoundError('Role', newRoleId)
    }

    // If demoting the last owner, prevent it
    if (targetMembership.isOwner) {
      const ownerCount = await prisma.tenantUser.count({
        where: { tenantId, isOwner: true },
      })

      if (ownerCount <= 1 && newRole.name !== 'Owner') {
        throw new ForbiddenError('Cannot demote the last owner')
      }
    }

    // Update the role
    const updated = await prisma.tenantUser.update({
      where: { id: targetMembership.id },
      data: {
        roleId: newRoleId,
        // If new role is Owner, set isOwner flag
        isOwner: newRole.name === 'Owner',
      },
      include: {
        user: true,
        role: true,
      },
    })

    return {
      id: updated.id,
      user: {
        id: updated.user.id,
        email: updated.user.email,
        firstName: updated.user.firstName,
        lastName: updated.user.lastName,
        avatar: updated.user.avatar,
        isActive: updated.user.isActive,
        lastLoginAt: updated.user.lastLoginAt,
      },
      role: {
        id: updated.role.id,
        name: updated.role.name,
      },
      isOwner: updated.isOwner,
      joinedAt: updated.createdAt,
    }
  }

  /**
   * Remove a member from the tenant
   */
  async removeMember(tenantId: string, targetUserId: string, currentUserId: string): Promise<void> {
    // Cannot remove yourself
    if (targetUserId === currentUserId) {
      throw new ForbiddenError('Cannot remove yourself from the tenant')
    }

    // Find the target user's membership
    const targetMembership = await prisma.tenantUser.findFirst({
      where: {
        tenantId,
        userId: targetUserId,
      },
    })

    if (!targetMembership) {
      throw new NotFoundError('Member', targetUserId)
    }

    // Cannot remove the last owner
    if (targetMembership.isOwner) {
      const ownerCount = await prisma.tenantUser.count({
        where: { tenantId, isOwner: true },
      })

      if (ownerCount <= 1) {
        throw new ForbiddenError('Cannot remove the last owner')
      }
    }

    // Remove the membership
    await prisma.tenantUser.delete({
      where: { id: targetMembership.id },
    })
  }
}
