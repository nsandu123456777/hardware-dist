import type { FastifyRequest, FastifyReply } from 'fastify'
import type { AuthService } from './auth.service.js'
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  updateProfileSchema,
  changePasswordSchema,
  avatarUploadUrlSchema,
  updatePreferencesSchema,
  updateTenantSettingsSchema,
  type RegisterInput,
  type LoginInput,
  type ForgotPasswordInput,
  type ResetPasswordInput,
  type UpdateProfileInput,
  type ChangePasswordInput,
  type AvatarUploadUrlInput,
  type UpdatePreferencesInput,
  type UpdateTenantSettingsInput,
} from './auth.schema.js'
import { success, created, badRequest } from '../../utils/response.js'
import { env } from '../../config/env.js'
import { createSession } from '../settings/security.service.js'

export class AuthController {
  constructor(private authService: AuthService) {}

  async register(request: FastifyRequest<{ Body: RegisterInput }>, reply: FastifyReply) {
    // Validate input
    const parseResult = registerSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const { user, tenant, tokens } = await this.authService.register(
      parseResult.data,
      request.ip,
      request.headers['user-agent']
    )

    // Create session tracking for security monitoring
    try {
      await createSession(user.id, tenant.id, {
        userAgent: request.headers['user-agent'],
        ipAddress: request.ip,
      })
    } catch (error) {
      // Log error but don't fail registration if session creation fails
      request.log.error({ error, userId: user.id }, 'Failed to create session on registration')
    }

    // Set refresh token as HTTP-only cookie
    reply.setCookie('refreshToken', tokens.refreshToken, {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/auth',
      maxAge: 7 * 24 * 60 * 60, // 7 days in seconds
    })

    return created(reply, {
      user,
      tenant,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    })
  }

  async login(request: FastifyRequest<{ Body: LoginInput }>, reply: FastifyReply) {
    // Validate input
    const parseResult = loginSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await this.authService.login(parseResult.data, request.ip, request.headers['user-agent'])

    // Check if 2FA is required
    if (result.requiresTwoFactor) {
      return success(reply, {
        requiresTwoFactor: true,
        message: 'Two-factor authentication required',
      })
    }

    const { user, tenants, tokens } = result

    // Create session tracking for security monitoring
    // Use first tenant for multi-tenant users (they'll switch tenant as needed)
    const tenantId = tenants[0]?.tenant?.id || ''
    if (tenantId) {
      try {
        await createSession(user.id, tenantId, {
          userAgent: request.headers['user-agent'],
          ipAddress: request.ip,
        })
      } catch (error) {
        // Log error but don't fail login if session creation fails
        request.log.error({ error, userId: user.id }, 'Failed to create session on login')
      }
    }

    // Set refresh token as HTTP-only cookie
    reply.setCookie('refreshToken', tokens.refreshToken, {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/auth',
      maxAge: 7 * 24 * 60 * 60, // 7 days in seconds
    })

    return success(reply, {
      user,
      tenants,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    })
  }

  async refresh(request: FastifyRequest, reply: FastifyReply) {
    // Get refresh token from cookie or body
    const refreshToken = request.cookies.refreshToken || (request.body as { refreshToken?: string })?.refreshToken

    if (!refreshToken) {
      return badRequest(reply, 'Refresh token is required')
    }

    const tokens = await this.authService.refresh(refreshToken)

    // Set new refresh token as HTTP-only cookie
    reply.setCookie('refreshToken', tokens.refreshToken, {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/auth',
      maxAge: 7 * 24 * 60 * 60, // 7 days in seconds
    })

    return success(reply, {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    })
  }

  async logout(request: FastifyRequest, reply: FastifyReply) {
    const refreshToken = request.cookies.refreshToken

    if (refreshToken) {
      await this.authService.logout(refreshToken)
    }

    // Clear the refresh token cookie
    reply.clearCookie('refreshToken', {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/auth',
    })

    return success(reply, { message: 'Logged out successfully' })
  }

  async me(request: FastifyRequest, reply: FastifyReply) {
    const userId = request.user?.userId

    if (!userId) {
      return badRequest(reply, 'User not authenticated')
    }

    const result = await this.authService.me(userId)

    return success(reply, result)
  }

  async forgotPassword(request: FastifyRequest<{ Body: ForgotPasswordInput }>, reply: FastifyReply) {
    // Validate input
    const parseResult = forgotPasswordSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await this.authService.forgotPassword(parseResult.data.email)

    return success(reply, result)
  }

  async resetPassword(request: FastifyRequest<{ Body: ResetPasswordInput }>, reply: FastifyReply) {
    // Validate input
    const parseResult = resetPasswordSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await this.authService.resetPassword(parseResult.data.token, parseResult.data.password)

    return success(reply, result)
  }

  async updateProfile(request: FastifyRequest<{ Body: UpdateProfileInput }>, reply: FastifyReply) {
    const userId = request.user?.userId

    if (!userId) {
      return badRequest(reply, 'User not authenticated')
    }

    // Validate input
    const parseResult = updateProfileSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const user = await this.authService.updateProfile(userId, parseResult.data)

    return success(reply, { user })
  }

  async changePassword(request: FastifyRequest<{ Body: ChangePasswordInput }>, reply: FastifyReply) {
    const userId = request.user?.userId

    if (!userId) {
      return badRequest(reply, 'User not authenticated')
    }

    // Validate input
    const parseResult = changePasswordSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await this.authService.changePassword(
      userId,
      parseResult.data.currentPassword,
      parseResult.data.newPassword
    )

    return success(reply, result)
  }

  async getAvatarUploadUrl(request: FastifyRequest<{ Body: AvatarUploadUrlInput }>, reply: FastifyReply) {
    const userId = request.user?.userId

    if (!userId) {
      return badRequest(reply, 'User not authenticated')
    }

    // Validate input
    const parseResult = avatarUploadUrlSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await this.authService.getAvatarUploadUrl(
      userId,
      parseResult.data.filename,
      parseResult.data.contentType
    )

    return success(reply, result)
  }

  /**
   * POST /auth/avatar/confirm
   * Confirm avatar upload after successful upload to signed URL
   */
  async confirmAvatarUpload(request: FastifyRequest<{ Body: { key: string } }>, reply: FastifyReply) {
    const userId = request.user?.userId

    if (!userId) {
      return badRequest(reply, 'User not authenticated')
    }

    const { key } = request.body

    if (!key) {
      return badRequest(reply, 'File key is required')
    }

    const result = await this.authService.confirmAvatarUpload(userId, key)

    return success(reply, result)
  }

  async deleteAvatar(request: FastifyRequest, reply: FastifyReply) {
    const userId = request.user?.userId

    if (!userId) {
      return badRequest(reply, 'User not authenticated')
    }

    await this.authService.deleteUserAvatar(userId)

    return success(reply, { message: 'Avatar deleted' })
  }

  async updatePreferences(request: FastifyRequest<{ Body: UpdatePreferencesInput }>, reply: FastifyReply) {
    const userId = request.user?.userId

    if (!userId) {
      return badRequest(reply, 'User not authenticated')
    }

    // Validate input
    const parseResult = updatePreferencesSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const user = await this.authService.updatePreferences(userId, parseResult.data)

    return success(reply, { user })
  }

  async updateTenantSettings(request: FastifyRequest<{ Body: UpdateTenantSettingsInput }>, reply: FastifyReply) {
    const userId = request.user?.userId
    const tenantId = request.tenant?.id

    if (!userId) {
      return badRequest(reply, 'User not authenticated')
    }

    if (!tenantId) {
      return badRequest(reply, 'Tenant context required')
    }

    // Validate input
    const parseResult = updateTenantSettingsSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const settings = await this.authService.updateTenantSettings(userId, tenantId, parseResult.data)

    return success(reply, { settings })
  }
}
