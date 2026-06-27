import bcrypt from 'bcrypt'
import crypto, { randomBytes } from 'crypto'
import type { FastifyInstance } from 'fastify'
import { prisma } from '../../config/index.js'
import { env } from '../../config/env.js'
import { logger } from '../../utils/logger.js'
import { ConflictError, UnauthorizedError, NotFoundError, BadRequestError } from '../../utils/errors.js'
import { systemEmailService } from '../email/system-email.service.js'
import { tenantProvisioningService } from '../tenants/tenant.provisioning.service.js'
import { resetEmailRateLimit } from './auth.ratelimit.js'
import {
  isStorageConfigured,
  getAvatarUploadUrl as storageGetAvatarUploadUrl,
  getAvatarPublicUrl,
  avatarExists,
  deleteAvatar,
  extractAvatarKey,
} from '../../services/storage.service.js'
import {
  recordLogin,
  createSession,
  revokeAllSessions,
  getTwoFactorStatus,
  verifyTwoFactorCode,
} from '../settings/security.service.js'
import type {
  RegisterInput,
  LoginInput,
  AuthTokens,
  UserResponse,
  UserPreferences,
  TenantResponse,
  TenantMembership,
  TenantUserSettings,
  UpdatePreferencesInput,
  UpdateTenantSettingsInput,
  BranchPositionResponse,
} from './auth.schema.js'
import { DIRECTOR_POSITION_LEVEL } from '../automotive/constants.js'

const BCRYPT_ROUNDS = 12

/** Branch info grouped by tenant for building TenantMembership */
interface TenantBranchInfo {
  branchIds: string[]
  primaryBranchId: string | null
  branchPositions: BranchPositionResponse[]
  maxPositionLevel: number | null
}

// Default pipeline stages
const defaultPipelineStages = [
  { name: 'Qualification', order: 0, probability: 10, color: '#6b7280', isWon: false, isLost: false },
  { name: 'Discovery', order: 1, probability: 25, color: '#3b82f6', isWon: false, isLost: false },
  { name: 'Proposal', order: 2, probability: 50, color: '#8b5cf6', isWon: false, isLost: false },
  { name: 'Negotiation', order: 3, probability: 75, color: '#f59e0b', isWon: false, isLost: false },
  { name: 'Closed Won', order: 4, probability: 100, color: '#10b981', isWon: true, isLost: false },
  { name: 'Closed Lost', order: 5, probability: 0, color: '#ef4444', isWon: false, isLost: true },
]

// Default roles to create for each tenant
const defaultRoles = [
  {
    name: 'Owner',
    description: 'Full access to everything',
    isSystem: true,
    permissions: { '*': ['*'] },
  },
  {
    name: 'Admin',
    description: 'Administrative access',
    isSystem: true,
    permissions: {
      contacts: ['read', 'create', 'update', 'delete', 'import', 'export'],
      companies: ['read', 'create', 'update', 'delete', 'import', 'export'],
      deals: ['read', 'create', 'update', 'delete'],
      pipelines: ['read', 'create', 'update', 'delete'],
      activities: ['read', 'create', 'update', 'delete'],
      users: ['read', 'create', 'update', 'delete', 'invite'],
      settings: ['read', 'update'],
      products: ['read', 'create', 'update', 'delete'],
      quotes: ['read', 'create', 'update', 'delete'],
      sequences: ['read', 'create', 'update', 'delete'],
      knowledge: ['read', 'create', 'update', 'delete'],
    },
  },
  {
    name: 'Manager',
    description: 'Team management access',
    isSystem: true,
    permissions: {
      contacts: ['read', 'create', 'update'],
      companies: ['read', 'create', 'update'],
      deals: ['read', 'create', 'update'],
      pipelines: ['read'],
      activities: ['read', 'create', 'update', 'delete'],
      users: ['read'],
      products: ['read'],
      quotes: ['read', 'create', 'update'],
    },
  },
  {
    name: 'User',
    description: 'Standard user access',
    isSystem: true,
    permissions: {
      contacts: ['read', 'create', 'update'],
      companies: ['read', 'create', 'update'],
      deals: ['read', 'create', 'update'],
      pipelines: ['read'],
      activities: ['read', 'create', 'update'],
      products: ['read'],
      quotes: ['read'],
    },
  },
]

// Generate slug from tenant name
function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

// Generate a secure refresh token
function generateRefreshToken(): string {
  return randomBytes(64).toString('hex')
}

// Calculate token expiration date from string like '7d', '15m'
function parseExpiration(expStr: string): Date {
  const value = parseInt(expStr)
  const unit = expStr.slice(-1)
  const now = new Date()

  switch (unit) {
    case 'm':
      return new Date(now.getTime() + value * 60 * 1000)
    case 'h':
      return new Date(now.getTime() + value * 60 * 60 * 1000)
    case 'd':
      return new Date(now.getTime() + value * 24 * 60 * 60 * 1000)
    default:
      return new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000) // default 7 days
  }
}

// Transform user to response format (no password)
function toUserResponse(user: {
  id: string
  email: string
  firstName: string
  lastName: string
  avatar: string | null
  isActive: boolean
  lastLoginAt: Date | null
  createdAt: Date
  preferences?: unknown
}): UserResponse {
  // Safely parse preferences from JSON field
  const rawPreferences = user.preferences as Record<string, unknown> | null
  const preferences: UserPreferences = {}

  if (rawPreferences && typeof rawPreferences === 'object') {
    if (rawPreferences.theme === 'light' || rawPreferences.theme === 'dark' || rawPreferences.theme === 'system') {
      preferences.theme = rawPreferences.theme
    }
  }

  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    avatar: user.avatar,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    preferences,
  }
}

// Transform tenant to response format
function toTenantResponse(tenant: {
  id: string
  name: string
  slug: string
  type: string
  isActive: boolean
  companyName?: string | null
  featureFlags?: unknown
}): TenantResponse {
  return {
    id: tenant.id,
    name: tenant.name,
    slug: tenant.slug,
    type: tenant.type,
    isActive: tenant.isActive,
    companyName: tenant.companyName ?? null,
    featureFlags: tenant.featureFlags ?? {},
  }
}

// Parse TenantUser settings from JSON field
function parseTenantUserSettings(settings: unknown): TenantUserSettings {
  const result: TenantUserSettings = {}
  if (settings && typeof settings === 'object') {
    const raw = settings as Record<string, unknown>
    if (typeof raw.defaultPipelineId === 'string' || raw.defaultPipelineId === null) {
      result.defaultPipelineId = raw.defaultPipelineId
    }
  }
  return result
}

/**
 * Load branch assignments with position info for a user and group by tenant.
 * Used by both login() and me() to build TenantMembership objects.
 */
async function loadBranchAssignmentsByTenant(userId: string): Promise<Map<string, TenantBranchInfo>> {
  const branchAssignments = await prisma.branchStaff.findMany({
    where: {
      userId,
      branch: { deletedAt: null },
    },
    select: {
      branchId: true,
      isPrimary: true,
      positionId: true,
      position: {
        select: {
          id: true,
          code: true,
          name: true,
          level: true,
          departmentId: true,
          department: {
            select: {
              id: true,
              code: true,
              name: true,
            },
          },
        },
      },
      branch: { select: { tenantId: true } },
    },
  })

  const branchByTenant = new Map<string, TenantBranchInfo>()
  for (const assignment of branchAssignments) {
    const tenantId = assignment.branch.tenantId
    if (!branchByTenant.has(tenantId)) {
      branchByTenant.set(tenantId, {
        branchIds: [],
        primaryBranchId: null,
        branchPositions: [],
        maxPositionLevel: null,
      })
    }
    const entry = branchByTenant.get(tenantId)!
    entry.branchIds.push(assignment.branchId)
    if (assignment.isPrimary) {
      entry.primaryBranchId = assignment.branchId
    }
    entry.branchPositions.push({
      branchId: assignment.branchId,
      positionId: assignment.position.id,
      positionCode: assignment.position.code,
      positionName: assignment.position.name,
      positionLevel: assignment.position.level,
      departmentId: assignment.position.department.id,
      departmentCode: assignment.position.department.code,
      departmentName: assignment.position.department.name,
      isPrimary: assignment.isPrimary,
    })
    if (entry.maxPositionLevel === null || assignment.position.level > entry.maxPositionLevel) {
      entry.maxPositionLevel = assignment.position.level
    }
  }

  return branchByTenant
}

/**
 * Build TenantMembership array from TenantUser records and branch info.
 */
function buildTenantMemberships(
  tenantUsers: Array<{
    tenantId: string
    isOwner: boolean
    isCorporate: boolean
    settings: unknown
    tenant: {
      id: string
      name: string
      slug: string
      type: string
      isActive: boolean
      companyName?: string | null
      featureFlags?: unknown
    }
    role: { id: string; name: string }
  }>,
  branchByTenant: Map<string, TenantBranchInfo>
): TenantMembership[] {
  const defaultBranchInfo: TenantBranchInfo = {
    branchIds: [],
    primaryBranchId: null,
    branchPositions: [],
    maxPositionLevel: null,
  }

  return tenantUsers.map((tu) => {
    const branchInfo = branchByTenant.get(tu.tenantId) || defaultBranchInfo
    const effectiveCorporate =
      tu.isOwner ||
      tu.isCorporate ||
      (branchInfo.maxPositionLevel !== null && branchInfo.maxPositionLevel >= DIRECTOR_POSITION_LEVEL)

    return {
      tenant: toTenantResponse(tu.tenant),
      role: { id: tu.role.id, name: tu.role.name },
      isOwner: tu.isOwner,
      isCorporate: tu.isCorporate,
      effectiveCorporate,
      primaryBranchId: branchInfo.primaryBranchId,
      branchIds: branchInfo.branchIds,
      maxPositionLevel: branchInfo.maxPositionLevel,
      branchPositions: branchInfo.branchPositions,
      settings: parseTenantUserSettings(tu.settings),
    }
  })
}

export class AuthService {
  constructor(private app: FastifyInstance) {}

  async register(
    input: RegisterInput,
    ipAddress?: string,
    userAgent?: string
  ): Promise<{
    user: UserResponse
    tenant: TenantResponse
    tokens: AuthTokens
  }> {
    const { email, password, firstName, lastName, tenantName, tenantSlug } = input

    // Check if email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    })

    if (existingUser) {
      throw new ConflictError('Email already registered')
    }

    // Generate or validate slug
    const slug = tenantSlug || generateSlug(tenantName)

    // Check if slug already exists
    const existingTenant = await prisma.tenant.findUnique({
      where: { slug },
    })

    if (existingTenant) {
      throw new ConflictError('Tenant slug already taken')
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS)

    // Create everything in a transaction with increased timeout
    const result = await prisma.$transaction(
      async (tx) => {
        // 1. Create tenant
        const tenant = await tx.tenant.create({
          data: {
            name: tenantName,
            slug,
            type: 'client',
          },
        })

        // 2. Create default roles for the tenant
        const roles = await Promise.all(
          defaultRoles.map((role) =>
            tx.role.create({
              data: {
                tenantId: tenant.id,
                name: role.name,
                description: role.description,
                isSystem: role.isSystem,
                permissions: role.permissions,
              },
            })
          )
        )

        // Find the Owner role
        const ownerRole = roles.find((r) => r.name === 'Owner')!

        // 3. Create user
        const user = await tx.user.create({
          data: {
            email: email.toLowerCase(),
            passwordHash,
            firstName,
            lastName,
          },
        })

        // 4. Create tenant_user linking user to tenant with Owner role
        await tx.tenantUser.create({
          data: {
            tenantId: tenant.id,
            userId: user.id,
            roleId: ownerRole.id,
            isOwner: true,
          },
        })

        // 5. Create default pipeline with stages
        await tx.pipeline.create({
          data: {
            tenantId: tenant.id,
            name: 'Sales Pipeline',
            description: 'Default sales pipeline',
            isDefault: true,
            createdBy: user.id,
            stages: {
              create: defaultPipelineStages,
            },
          },
        })

        return { user, tenant }
      },
      {
        timeout: 30000, // 30 second timeout for registration
      }
    )

    // Provision external services (Chatwoot, etc.) in the background
    // This runs async and won't block tenant creation or fail registration
    tenantProvisioningService
      .provisionTenant(
        result.tenant.id,
        result.tenant.name,
        result.user.email,
        `${result.user.firstName} ${result.user.lastName}`.trim()
      )
      .then((provisionResult) => {
        if (provisionResult.success) {
          logger.info(
            { tenantId: result.tenant.id, chatwootAccountId: provisionResult.chatwootAccountId },
            'Tenant provisioning completed successfully'
          )
        } else {
          logger.warn(
            { tenantId: result.tenant.id, error: provisionResult.error },
            'Tenant provisioning failed - can be retried later'
          )
        }
      })
      .catch((error) => {
        logger.error({ tenantId: result.tenant.id, error: error.message }, 'Background provisioning error')
      })

    // Record first login on registration (non-blocking per OWASP)
    recordLogin(result.user.id, result.tenant.id, {
      success: true,
      method: 'password',
      ipAddress,
      userAgent,
    }).catch((error) => {
      logger.error({ error, userId: result.user.id }, 'Failed to record registration login')
    })

    // Generate tokens
    const tokens = await this.generateTokens(result.user.id, result.user.email)

    return {
      user: toUserResponse(result.user),
      tenant: toTenantResponse(result.tenant),
      tokens,
    }
  }

  async login(
    input: LoginInput & { twoFactorCode?: string },
    ipAddress?: string,
    userAgent?: string
  ): Promise<{
    user: UserResponse
    tenants: TenantMembership[]
    tokens: AuthTokens
    requiresTwoFactor?: boolean
  }> {
    const { email, password, twoFactorCode } = input
    const normalizedEmail = email.toLowerCase().trim()

    // Find user by email
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    })

    if (!user) {
      logger.debug({ email: normalizedEmail }, 'Login failed: user not found')
      throw new UnauthorizedError('Invalid email or password')
    }

    if (!user.isActive) {
      logger.warn({ userId: user.id }, 'Login attempt on deactivated account')
      throw new UnauthorizedError('Account is deactivated')
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.passwordHash)

    if (!isValidPassword) {
      logger.debug({ userId: user.id }, 'Login failed: invalid password')

      // Record failed login attempt (non-blocking)
      const firstTenantId = await prisma.tenantUser.findFirst({
        where: { userId: user.id },
        select: { tenantId: true },
      })

      if (firstTenantId) {
        recordLogin(user.id, firstTenantId.tenantId, {
          success: false,
          method: 'password',
          failureReason: 'invalid_password',
          ipAddress,
          userAgent,
        }).catch((error) => {
          logger.error({ error, userId: user.id }, 'Failed to record failed login')
        })
      }

      throw new UnauthorizedError('Invalid email or password')
    }

    // Check if 2FA is enabled for this user
    const twoFactorStatus = await getTwoFactorStatus(user.id)

    if (twoFactorStatus.isEnabled) {
      // 2FA is required
      if (!twoFactorCode) {
        // Return partial response indicating 2FA required
        logger.debug({ userId: user.id }, 'Login requires 2FA code')
        return {
          user: toUserResponse(user),
          tenants: [],
          tokens: { accessToken: '', refreshToken: '' },
          requiresTwoFactor: true,
        }
      }

      // Verify the 2FA code
      const isValidCode = await verifyTwoFactorCode(user.id, twoFactorCode)
      if (!isValidCode) {
        logger.debug({ userId: user.id }, 'Login failed: invalid 2FA code')

        // Record failed 2FA attempt
        const firstTenantId = await prisma.tenantUser.findFirst({
          where: { userId: user.id },
          select: { tenantId: true },
        })

        if (firstTenantId) {
          recordLogin(user.id, firstTenantId.tenantId, {
            success: false,
            method: 'password',
            failureReason: 'invalid_2fa_code',
            ipAddress,
            userAgent,
          }).catch((error) => {
            logger.error({ error, userId: user.id }, 'Failed to record failed 2FA login')
          })
        }

        throw new UnauthorizedError('Invalid two-factor authentication code')
      }
    }

    // Get user's tenants with roles and branch assignments in parallel
    const [tenantUsers, branchByTenant] = await Promise.all([
      prisma.tenantUser.findMany({
        where: { userId: user.id },
        include: { tenant: true, role: true },
      }),
      loadBranchAssignmentsByTenant(user.id),
    ])

    // Update lastLoginAt
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    })

    // Generate tokens
    const tokens = await this.generateTokens(user.id, user.email)

    // Reset email rate limit on successful login
    await resetEmailRateLimit(normalizedEmail)

    // Record successful login (non-blocking per OWASP)
    const firstTenantId = tenantUsers[0]?.tenantId
    if (firstTenantId) {
      recordLogin(user.id, firstTenantId, {
        success: true,
        method: 'password',
        ipAddress,
        userAgent,
      }).catch((error) => {
        logger.error({ error, userId: user.id }, 'Failed to record login history')
      })
    }

    return {
      user: toUserResponse(user),
      tenants: buildTenantMemberships(tenantUsers, branchByTenant),
      tokens,
    }
  }

  async refresh(refreshToken: string): Promise<AuthTokens> {
    // Find the refresh token in database
    const storedToken = await prisma.refreshToken.findUnique({
      where: { token: refreshToken },
      include: { user: true },
    })

    if (!storedToken) {
      throw new UnauthorizedError('Invalid refresh token')
    }

    if (storedToken.revokedAt) {
      throw new UnauthorizedError('Refresh token has been revoked')
    }

    if (storedToken.expiresAt < new Date()) {
      throw new UnauthorizedError('Refresh token has expired')
    }

    if (!storedToken.user.isActive) {
      throw new UnauthorizedError('Account is deactivated')
    }

    // Revoke the old refresh token (token rotation)
    await prisma.refreshToken.update({
      where: { id: storedToken.id },
      data: { revokedAt: new Date() },
    })

    // Generate new tokens
    return this.generateTokens(storedToken.userId, storedToken.user.email)
  }

  async logout(refreshToken: string): Promise<void> {
    // Revoke the refresh token if it exists
    await prisma.refreshToken.updateMany({
      where: { token: refreshToken, revokedAt: null },
      data: { revokedAt: new Date() },
    })
  }

  async me(userId: string): Promise<{
    user: UserResponse
    tenants: TenantMembership[]
  }> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    })

    if (!user) {
      throw new NotFoundError('User', userId)
    }

    // Get user's tenants with roles and branch assignments in parallel
    const [tenantUsers, branchByTenant] = await Promise.all([
      prisma.tenantUser.findMany({
        where: { userId: user.id },
        include: { tenant: true, role: true },
      }),
      loadBranchAssignmentsByTenant(user.id),
    ])

    return {
      user: toUserResponse(user),
      tenants: buildTenantMemberships(tenantUsers, branchByTenant),
    }
  }

  async forgotPassword(email: string): Promise<{ message: string }> {
    const normalizedEmail = email.toLowerCase().trim()

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    })

    // Always return success (don't reveal if email exists)
    if (!user) {
      logger.debug({ email: normalizedEmail }, 'Password reset requested for non-existent email')
      return { message: 'If an account exists, a reset email will be sent' }
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString('hex')
    const resetTokenHash = crypto.createHash('sha256').update(resetToken).digest('hex')
    const resetTokenExpiry = new Date(Date.now() + 3600000) // 1 hour

    // Save to user
    await prisma.user.update({
      where: { id: user.id },
      data: {
        resetToken: resetTokenHash,
        resetTokenExpiry,
      },
    })

    // Get user's tenant for sending email via tenant's connection if available
    const tenantUser = await prisma.tenantUser.findFirst({
      where: { userId: user.id },
      include: { tenant: true },
    })

    // Send password reset email
    const emailResult = await systemEmailService.sendPasswordReset({
      to: user.email,
      tenantId: tenantUser?.tenantId,
      userName: user.firstName,
      resetToken,
      expirationHours: 1,
    })

    if (!emailResult.success) {
      // Log the error but don't expose it to the user
      logger.error({ userId: user.id, error: emailResult.error }, 'Failed to send password reset email')
    } else {
      logger.info({ userId: user.id, messageId: emailResult.messageId }, 'Password reset email sent')
    }

    return { message: 'If an account exists, a reset email will be sent' }
  }

  async resetPassword(token: string, newPassword: string): Promise<{ message: string }> {
    // Hash the token to compare
    const resetTokenHash = crypto.createHash('sha256').update(token).digest('hex')

    // Find user with valid token
    const user = await prisma.user.findFirst({
      where: {
        resetToken: resetTokenHash,
        resetTokenExpiry: { gt: new Date() },
      },
    })

    if (!user) {
      throw new BadRequestError('Invalid or expired reset token')
    }

    // Hash new password
    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS)

    // Update user
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        resetToken: null,
        resetTokenExpiry: null,
      },
    })

    logger.info({ userId: user.id }, 'Password reset completed successfully')

    return { message: 'Password reset successful' }
  }

  /**
   * Update user profile
   */
  async updateProfile(
    userId: string,
    data: { firstName?: string; lastName?: string; avatar?: string | null }
  ): Promise<UserResponse> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    })

    if (!user) {
      throw new NotFoundError('User', userId)
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(data.firstName !== undefined && { firstName: data.firstName }),
        ...(data.lastName !== undefined && { lastName: data.lastName }),
        ...(data.avatar !== undefined && { avatar: data.avatar }),
      },
    })

    logger.info({ userId }, 'User profile updated')

    return toUserResponse(updatedUser)
  }

  /**
   * Get presigned URL for avatar upload (public bucket)
   */
  async getAvatarUploadUrl(
    userId: string,
    filename: string,
    contentType: string
  ): Promise<{
    uploadUrl: string
    key: string
    expiresIn: number
  }> {
    if (!isStorageConfigured()) {
      throw new BadRequestError('File storage is not configured.')
    }

    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
    if (!allowedTypes.includes(contentType)) {
      throw new BadRequestError(`Invalid file type. Allowed: ${allowedTypes.join(', ')}`)
    }

    const user = await prisma.user.findUnique({ where: { id: userId } })
    if (!user) {
      throw new NotFoundError('User', userId)
    }

    try {
      const result = await storageGetAvatarUploadUrl(filename, contentType, userId)
      logger.info({ userId, key: result.key }, 'Avatar upload URL generated')
      return result
    } catch (error) {
      logger.error({ userId, error }, 'Failed to generate avatar upload URL')
      throw new BadRequestError('Failed to prepare avatar upload.')
    }
  }

  /**
   * Confirm avatar upload and save public URL (never expires)
   */
  async confirmAvatarUpload(userId: string, key: string): Promise<{ avatarUrl: string }> {
    const user = await prisma.user.findUnique({ where: { id: userId } })
    if (!user) {
      throw new NotFoundError('User', userId)
    }

    const exists = await avatarExists(key)
    if (!exists) {
      throw new BadRequestError('Avatar file not found. Please try uploading again.')
    }

    // Public URL - never expires
    const avatarUrl = getAvatarPublicUrl(key)

    // Delete old avatar
    if (user.avatar) {
      const oldKey = extractAvatarKey(user.avatar)
      if (oldKey) {
        try {
          await deleteAvatar(oldKey)
          logger.info({ userId, oldKey }, 'Old avatar deleted')
        } catch (error) {
          logger.warn({ userId, error }, 'Failed to delete old avatar')
        }
      }
    }

    await prisma.user.update({
      where: { id: userId },
      data: { avatar: avatarUrl },
    })

    logger.info({ userId, key }, 'Avatar confirmed with public URL')
    return { avatarUrl }
  }

  /**
   * Delete user avatar
   */
  async deleteUserAvatar(userId: string): Promise<void> {
    const user = await prisma.user.findUnique({ where: { id: userId } })
    if (!user) {
      throw new NotFoundError('User', userId)
    }

    if (user.avatar && isStorageConfigured()) {
      const key = extractAvatarKey(user.avatar)
      if (key) {
        try {
          await deleteAvatar(key)
          logger.info({ userId, key }, 'Avatar file deleted')
        } catch (error) {
          logger.warn({ userId, error }, 'Failed to delete avatar file')
        }
      }
    }

    await prisma.user.update({
      where: { id: userId },
      data: { avatar: null },
    })

    logger.info({ userId }, 'User avatar removed')
  }

  /**
   * Change user password
   */
  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<{ message: string }> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    })

    if (!user) {
      throw new NotFoundError('User', userId)
    }

    // Verify current password
    const isValidPassword = await bcrypt.compare(currentPassword, user.passwordHash)
    if (!isValidPassword) {
      throw new BadRequestError('Current password is incorrect')
    }

    // Hash new password
    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS)

    // Update password
    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    })

    // Revoke all sessions (security best practice)
    await revokeAllSessions(userId).catch((error) => {
      logger.error({ error, userId }, 'Failed to revoke sessions on password change')
    })

    // Revoke all refresh tokens (force re-login on other devices)
    await prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    })

    logger.info({ userId }, 'User password changed')

    return { message: 'Password changed successfully' }
  }

  /**
   * Update user preferences (theme, etc.)
   * Preferences are stored as a JSON field and merged with existing preferences.
   */
  async updatePreferences(userId: string, data: UpdatePreferencesInput): Promise<UserResponse> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    })

    if (!user) {
      throw new NotFoundError('User', userId)
    }

    // Merge new preferences with existing ones
    const currentPreferences = (user.preferences as Record<string, unknown>) || {}
    const updatedPreferences = {
      ...currentPreferences,
      ...(data.theme !== undefined && { theme: data.theme }),
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        preferences: updatedPreferences,
      },
    })

    logger.info({ userId }, 'User preferences updated')

    return toUserResponse(updatedUser)
  }

  /**
   * Update tenant-specific user settings (default pipeline, etc.)
   * These settings are per-user, per-tenant.
   */
  async updateTenantSettings(
    userId: string,
    tenantId: string,
    data: UpdateTenantSettingsInput
  ): Promise<TenantUserSettings> {
    // Find the tenant user record
    const tenantUser = await prisma.tenantUser.findUnique({
      where: {
        tenantId_userId: { tenantId, userId },
      },
    })

    if (!tenantUser) {
      throw new NotFoundError('TenantUser', `${tenantId}:${userId}`)
    }

    // If setting a default pipeline, verify it exists in the tenant
    if (data.defaultPipelineId) {
      const pipeline = await prisma.pipeline.findFirst({
        where: {
          id: data.defaultPipelineId,
          tenantId,
          deletedAt: null,
        },
      })
      if (!pipeline) {
        throw new NotFoundError('Pipeline', data.defaultPipelineId)
      }
    }

    // Merge new settings with existing ones
    const currentSettings = (tenantUser.settings as Record<string, unknown>) || {}
    const updatedSettings = {
      ...currentSettings,
      ...(data.defaultPipelineId !== undefined && { defaultPipelineId: data.defaultPipelineId }),
    }

    await prisma.tenantUser.update({
      where: { id: tenantUser.id },
      data: { settings: updatedSettings },
    })

    logger.info({ userId, tenantId }, 'Tenant user settings updated')

    return parseTenantUserSettings(updatedSettings)
  }

  private async generateTokens(userId: string, email: string): Promise<AuthTokens> {
    // Generate access token (JWT)
    const accessToken = this.app.jwt.sign({ userId, email }, { expiresIn: env.JWT_EXPIRES_IN })

    // Generate refresh token (random string stored in DB)
    const refreshToken = generateRefreshToken()
    const expiresAt = parseExpiration(env.REFRESH_TOKEN_EXPIRES_IN)

    // Store refresh token in database
    await prisma.refreshToken.create({
      data: {
        userId,
        token: refreshToken,
        expiresAt,
      },
    })

    return { accessToken, refreshToken }
  }
}
