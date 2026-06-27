import type { FastifyInstance, FastifyRequest, FastifyReply, RouteHandlerMethod } from 'fastify'
import rateLimit from '@fastify/rate-limit'
import { AuthService } from './auth.service.js'
import { AuthController } from './auth.controller.js'
import { authenticate } from '../../middleware/authenticate.js'
import { checkEmailRateLimit, EMAIL_RATE_LIMIT_CONFIG } from './auth.ratelimit.js'

/**
 * Auth Routes with Two-Layer Rate Limiting
 *
 * We implement two layers of rate limiting:
 * 1. IP-based rate limiting via @fastify/rate-limit plugin (runs before body parsing)
 * 2. Email-based rate limiting for login via custom preHandler (runs after body parsing)
 *
 * This provides defense in depth:
 * - IP limiting prevents distributed attacks from single source
 * - Email limiting prevents credential stuffing against specific accounts
 */

export default async function authRoutes(app: FastifyInstance) {
  const authService = new AuthService(app)
  const authController = new AuthController(authService)

  // Register IP-based rate limiting for auth routes
  // This is the first layer of defense (runs before body parsing)
  await app.register(rateLimit, {
    global: false,
    max: 100, // Default fallback for non-configured routes
    timeWindow: '1 minute',
  })

  // Rate limit configurations for IP-based limiting
  const ipRateLimits = {
    // IP-based limit for login (first layer)
    login: {
      max: 20, // Higher limit since we have email-based limiting too
      timeWindow: '15 minutes',
      keyGenerator: (request: FastifyRequest) => `login:ip:${request.ip}`,
      errorResponseBuilder: () => ({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests from this IP. Please try again later.',
        },
      }),
    },

    // Registration limit
    register: {
      max: 5,
      timeWindow: '1 hour',
      keyGenerator: (request: FastifyRequest) => `register:${request.ip}`,
      errorResponseBuilder: () => ({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many signup attempts. Please try again later.',
        },
      }),
    },

    // Forgot password limit
    forgotPassword: {
      max: 3,
      timeWindow: '1 hour',
      keyGenerator: (request: FastifyRequest) => `forgot-password:${request.ip}`,
      errorResponseBuilder: () => ({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many password reset requests. Please try again later.',
        },
      }),
    },

    // Reset password limit
    resetPassword: {
      max: 5,
      timeWindow: '15 minutes',
      keyGenerator: (request: FastifyRequest) => `reset-password:${request.ip}`,
      errorResponseBuilder: () => ({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many reset attempts. Please request a new reset link.',
        },
      }),
    },

    // Token refresh limit
    refresh: {
      max: 30,
      timeWindow: '1 minute',
      keyGenerator: (request: FastifyRequest) => `refresh:${request.ip}`,
      errorResponseBuilder: () => ({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many refresh attempts. Please try again later.',
        },
      }),
    },
  }

  /**
   * PreHandler to check email-based rate limit for login
   * This runs AFTER body parsing, so we have access to request.body
   */
  const emailRateLimitPreHandler = async (request: FastifyRequest, reply: FastifyReply) => {
    const body = request.body as { email?: string } | undefined
    const email = body?.email

    if (!email) {
      // No email provided, let validation handle it
      return
    }

    const result = await checkEmailRateLimit(email)

    // Add rate limit headers for email-based limiting
    reply.header('X-RateLimit-Limit-Email', EMAIL_RATE_LIMIT_CONFIG.login.maxAttempts)
    reply.header('X-RateLimit-Remaining-Email', result.remaining)
    reply.header('X-RateLimit-Reset-Email', Math.ceil(result.resetAt / 1000))

    if (!result.allowed) {
      const retryAfter = Math.ceil((result.resetAt - Date.now()) / 1000)
      reply.header('Retry-After', retryAfter)

      return reply.status(429).send({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many login attempts for this email. Please try again in 15 minutes.',
        },
      })
    }
  }

  // ============================================
  // Public Routes with Rate Limiting
  // ============================================

  // Register - IP-based rate limiting only
  app.post(
    '/register',
    {
      config: { rateLimit: ipRateLimits.register },
    },
    authController.register.bind(authController) as RouteHandlerMethod
  )

  // Login - Two-layer rate limiting (IP + Email)
  app.post(
    '/login',
    {
      config: { rateLimit: ipRateLimits.login },
      preHandler: emailRateLimitPreHandler,
    },
    authController.login.bind(authController) as RouteHandlerMethod
  )

  // Refresh - IP-based rate limiting
  app.post(
    '/refresh',
    {
      config: { rateLimit: ipRateLimits.refresh },
    },
    authController.refresh.bind(authController) as RouteHandlerMethod
  )

  // Logout - No rate limiting needed
  app.post('/logout', authController.logout.bind(authController))

  // Forgot password - IP-based rate limiting
  app.post(
    '/forgot-password',
    {
      config: { rateLimit: ipRateLimits.forgotPassword },
    },
    authController.forgotPassword.bind(authController) as RouteHandlerMethod
  )

  // Reset password - IP-based rate limiting
  app.post(
    '/reset-password',
    {
      config: { rateLimit: ipRateLimits.resetPassword },
    },
    authController.resetPassword.bind(authController) as RouteHandlerMethod
  )

  // ============================================
  // Protected Routes
  // ============================================

  app.get(
    '/me',
    {
      preHandler: [authenticate],
    },
    authController.me.bind(authController) as RouteHandlerMethod
  )

  // Update profile
  app.patch(
    '/me',
    {
      preHandler: [authenticate],
    },
    authController.updateProfile.bind(authController) as RouteHandlerMethod
  )

  // Change password
  app.post(
    '/change-password',
    {
      preHandler: [authenticate],
    },
    authController.changePassword.bind(authController) as RouteHandlerMethod
  )

  // Get avatar upload URL
  app.post(
    '/avatar/upload-url',
    {
      preHandler: [authenticate],
    },
    authController.getAvatarUploadUrl.bind(authController) as RouteHandlerMethod
  )

  // Confirm avatar upload (called after successful upload to signed URL)
  app.post(
    '/avatar/confirm',
    {
      preHandler: [authenticate],
      schema: {
        body: {
          type: 'object',
          required: ['key'],
          properties: {
            key: { type: 'string', minLength: 1 },
          },
        },
      },
    },
    authController.confirmAvatarUpload.bind(authController) as RouteHandlerMethod
  )

  // Delete avatar
  app.delete(
    '/avatar',
    {
      preHandler: [authenticate],
    },
    authController.deleteAvatar.bind(authController) as RouteHandlerMethod
  )

  // Update user preferences (theme, etc.)
  app.patch(
    '/me/preferences',
    {
      preHandler: [authenticate],
    },
    authController.updatePreferences.bind(authController) as RouteHandlerMethod
  )

  // Update tenant-specific user settings (default pipeline, etc.)
  app.patch(
    '/me/tenant-settings',
    {
      preHandler: [authenticate],
    },
    authController.updateTenantSettings.bind(authController) as RouteHandlerMethod
  )
}
