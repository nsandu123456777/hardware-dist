/**
 * Email Routes
 *
 * API endpoints for email integration:
 * - Managing email connections
 * - Sending emails
 * - Viewing email logs
 * - OAuth callbacks
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { z } from 'zod'
import { emailService } from './email.service.js'
import type {
  OAuthProvider} from '../../config/oauth.js';
import {
  buildOAuthAuthorizationUrl,
  isOAuthProviderConfigured,
  getConfiguredOAuthProviders
} from '../../config/oauth.js'
import { logger } from '../../utils/logger.js'
import { generateSecureToken } from '../../utils/encryption.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { prisma } from '../../config/index.js'
import { EMAIL_CONSTANTS, getSafeOAuthErrorMessage, isAllowedRedirectOrigin } from './constants.js'
import { queueEmailSync } from '../../jobs/index.js'

// Request schemas
const createImapConnectionSchema = z.object({
  name: z.string().min(1).max(100),
  emailAddress: z.string().email(),
  imapHost: z.string().min(1),
  imapPort: z.number().int().min(1).max(65535).optional().default(993),
  smtpHost: z.string().min(1),
  smtpPort: z.number().int().min(1).max(65535).optional().default(587),
  username: z.string().min(1),
  password: z.string().min(1),
  useTls: z.boolean().optional().default(true),
  isDefault: z.boolean().optional().default(false),
  isPersonal: z.boolean().optional().default(false),
  syncEnabled: z.boolean().optional().default(true),
  syncFromDate: z.string().datetime().optional(),
})

const updateConnectionSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  isDefault: z.boolean().optional(),
  syncEnabled: z.boolean().optional(),
  syncFromDate: z.string().datetime().optional(),
})

const sendEmailSchema = z.object({
  connectionId: z.string().uuid().optional(),
  to: z.array(z.string().email()).min(1),
  cc: z.array(z.string().email()).optional(),
  bcc: z.array(z.string().email()).optional(),
  subject: z.string().min(1).max(998),
  textBody: z.string().optional(),
  htmlBody: z.string().optional(),
  replyTo: z.string().email().optional(),
  inReplyTo: z.string().optional(),
  references: z.array(z.string()).optional(),
  contactId: z.string().uuid().optional(),
  conversationId: z.string().uuid().optional(),
})

const getLogsQuerySchema = z.object({
  connectionId: z.string().uuid().optional(),
  contactId: z.string().uuid().optional(),
  conversationId: z.string().uuid().optional(),
  direction: z.enum(['inbound', 'outbound']).optional(),
  status: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional().default(50),
  offset: z.coerce.number().int().min(0).optional().default(0),
})

// Parameter schema for routes with :id
const idParamSchema = z.object({
  id: z.string().uuid(),
})

/**
 * Clean up expired OAuth states from database
 * Called on server startup and can be called periodically if needed
 */
async function cleanupExpiredOAuthStates(): Promise<void> {
  try {
    const result = await prisma.oAuthState.deleteMany({
      where: {
        expiresAt: { lt: new Date() },
      },
    })
    if (result.count > 0) {
      logger.info({ count: result.count }, 'Cleaned up expired OAuth states')
    }
  } catch (error) {
    logger.error({ error }, 'Failed to cleanup expired OAuth states')
  }
}

/**
 * Get the validated frontend URL for redirects
 * Returns null if the URL is not in the allowed list
 */
function getValidatedFrontendUrl(): string | null {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173'
  if (!isAllowedRedirectOrigin(frontendUrl)) {
    logger.error({ frontendUrl }, 'Frontend URL is not in allowed redirect origins')
    return null
  }
  return frontendUrl
}

export async function emailRoutes(fastify: FastifyInstance): Promise<void> {
  // Clean up expired OAuth states on startup
  await cleanupExpiredOAuthStates()
  // ============================================
  // Connection Management
  // ============================================

  /**
   * Get configured OAuth providers
   * Note: This endpoint doesn't require auth - it just lists available providers
   */
  fastify.get('/providers', {
    handler: async (_request: FastifyRequest, reply: FastifyReply) => {
      const providers = getConfiguredOAuthProviders()
      return reply.send({
        success: true,
        data: providers.map((p: OAuthProvider) => ({
          provider: p,
          name: p === 'gmail' ? 'Gmail' : 'Outlook',
          configured: true,
        })),
      })
    },
  })

  /**
   * Get all email connections for the tenant
   *
   * Returns personal connections (userId = current user) + shared connections (userId = null)
   *
   * Response is transformed to match frontend interface:
   * - emailAddress -> email
   * - status -> isActive (status === 'active')
   * - name -> displayName
   */
  fastify.get('/connections', {
    preHandler: [authenticate, requireTenant],
    handler: async (request: FastifyRequest, reply: FastifyReply) => {
      const { tenantId, userId } = request

      // Get personal + shared connections
      const connections = await prisma.emailConnection.findMany({
        where: {
          tenantId,
          status: 'active',
          OR: [
            { userId: null }, // Shared connections
            { userId: userId }, // User's personal connections
          ],
        },
        select: {
          id: true,
          name: true,
          emailAddress: true,
          provider: true,
          isDefault: true,
          userId: true,
          lastSyncAt: true,
          createdAt: true,
          status: true,
        },
        orderBy: [
          { userId: 'desc' }, // Personal first (non-null sorts before null in desc)
          { isDefault: 'desc' },
          { createdAt: 'asc' },
        ],
      })

      // Transform to frontend-expected shape
      const transformed = connections.map((conn) => ({
        id: conn.id,
        email: conn.emailAddress,
        displayName: conn.name,
        provider: conn.provider,
        isDefault: conn.isDefault,
        isActive: conn.status === 'active',
        isPersonal: conn.userId !== null,
        lastSyncAt: conn.lastSyncAt,
        createdAt: conn.createdAt,
        updatedAt: conn.createdAt, // EmailConnection doesn't have updatedAt, use createdAt
      }))

      return reply.send({
        success: true,
        data: transformed,
      })
    },
  })

  /**
   * Get a single email connection
   *
   * Response is transformed to match frontend interface
   */
  fastify.get('/connections/:id', {
    preHandler: [authenticate, requireTenant],
    handler: async (request: FastifyRequest, reply: FastifyReply) => {
      const paramValidation = idParamSchema.safeParse(request.params)
      if (!paramValidation.success) {
        return reply.status(400).send({ error: 'Invalid connection ID format' })
      }
      const { id } = paramValidation.data
      const connection = await emailService.getConnection(id, request.tenantId!)

      if (!connection) {
        return reply.status(404).send({ error: 'Connection not found' })
      }

      // Transform to frontend-expected shape
      const transformed = {
        id: connection.id,
        email: connection.emailAddress,
        displayName: connection.name,
        provider: connection.provider,
        isDefault: connection.isDefault,
        isActive: connection.status === 'active',
        lastSyncAt: connection.lastSyncAt,
        createdAt: connection.createdAt,
        updatedAt: connection.createdAt,
      }

      return reply.send({
        success: true,
        data: transformed,
      })
    },
  })

  /**
   * Create an IMAP/SMTP email connection
   */
  fastify.post('/connections/imap', {
    preHandler: [authenticate, requireTenant],
    handler: async (request: FastifyRequest, reply: FastifyReply) => {
      const validation = createImapConnectionSchema.safeParse(request.body)
      if (!validation.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: validation.error.issues,
        })
      }

      const { isPersonal, ...connectionData } = validation.data

      try {
        const result = await emailService.createConnection({
          tenantId: request.tenantId!,
          userId: isPersonal ? request.userId! : null,
          provider: 'imap',
          ...connectionData,
          syncFromDate: connectionData.syncFromDate ? new Date(connectionData.syncFromDate) : undefined,
        })

        return reply.status(201).send({
          success: true,
          data: result,
        })
      } catch (error) {
        logger.error({ error }, 'Failed to create IMAP connection')
        return reply.status(400).send({
          error: error instanceof Error ? error.message : 'Failed to create connection',
        })
      }
    },
  })

  /**
   * Get OAuth authorization URL (authenticated endpoint)
   *
   * This is the recommended way to start OAuth flow:
   * 1. Frontend calls this POST endpoint with auth token
   * 2. Backend returns the OAuth provider URL with CSRF state
   * 3. Frontend opens the URL in a popup window
   * 4. User authenticates with Google/Microsoft
   * 5. OAuth provider redirects to our callback endpoint
   */
  fastify.post('/oauth/:provider/authorize', {
    preHandler: [authenticate, requireTenant],
    handler: async (request: FastifyRequest, reply: FastifyReply) => {
      const { provider } = request.params as { provider: string }
      const { name, isDefault, isPersonal } = (request.body || {}) as {
        name?: string
        isDefault?: boolean
        isPersonal?: boolean
      }

      if (provider !== 'gmail' && provider !== 'outlook') {
        return reply.status(400).send({ error: 'Invalid provider. Use "gmail" or "outlook"' })
      }

      if (!isOAuthProviderConfigured(provider as OAuthProvider)) {
        return reply.status(400).send({
          error: `${provider} OAuth is not configured`,
          message: `Please configure ${provider === 'gmail' ? 'GOOGLE' : 'MICROSOFT'}_CLIENT_ID and ${provider === 'gmail' ? 'GOOGLE' : 'MICROSOFT'}_CLIENT_SECRET environment variables`,
        })
      }

      // Generate state for CSRF protection
      const state = generateSecureToken(32)

      // Store state in database (expires in 10 minutes)
      await prisma.oAuthState.create({
        data: {
          state,
          tenantId: request.tenantId!,
          userId: request.userId!,
          provider,
          name: name || `${provider === 'gmail' ? 'Gmail' : 'Outlook'} Account`,
          isDefault: isDefault === true,
          metadata: { isPersonal: isPersonal === true },
          expiresAt: new Date(Date.now() + EMAIL_CONSTANTS.OAUTH_STATE_EXPIRY_MS),
        },
      })

      const authUrl = buildOAuthAuthorizationUrl(provider as OAuthProvider, state)
      const expiresInSeconds = Math.floor(EMAIL_CONSTANTS.OAUTH_STATE_EXPIRY_MS / EMAIL_CONSTANTS.MS_PER_SECOND)

      return reply.send({
        success: true,
        data: {
          authUrl,
          expiresIn: expiresInSeconds,
        },
      })
    },
  })

  /**
   * OAuth callback handler for Gmail
   * Note: No auth middleware - this is called by Google's OAuth redirect
   */
  fastify.get('/oauth/gmail/callback', {
    handler: async (request: FastifyRequest, reply: FastifyReply) => {
      const { code, state, error } = request.query as {
        code?: string
        state?: string
        error?: string
      }

      const frontendUrl = getValidatedFrontendUrl()
      if (!frontendUrl) {
        return reply.status(500).send({ error: 'Server configuration error' })
      }

      if (error) {
        const safeError = getSafeOAuthErrorMessage(new Error(error))
        return reply.redirect(
          `${frontendUrl}/settings?tab=integrations&connected=gmail&error=${encodeURIComponent(safeError)}`
        )
      }

      if (!code || !state) {
        return reply.redirect(
          `${frontendUrl}/settings?tab=integrations&connected=gmail&error=${encodeURIComponent('Invalid request. Please try again.')}`
        )
      }

      // Retrieve state from database
      const stateData = await prisma.oAuthState.findUnique({
        where: { state },
      })

      if (!stateData || stateData.expiresAt < new Date()) {
        // Clean up expired state if it exists
        if (stateData) {
          await prisma.oAuthState.delete({ where: { state } }).catch(() => {})
        }
        return reply.redirect(
          `${frontendUrl}/settings?tab=integrations&connected=gmail&error=${encodeURIComponent('Authorization session expired. Please try again.')}`
        )
      }

      // Delete state immediately to prevent reuse
      await prisma.oAuthState.delete({ where: { state } })

      try {
        // Extract metadata (isPersonal flag)
        const metadata = (stateData.metadata as { isPersonal?: boolean }) || {}
        const isPersonal = metadata.isPersonal === true

        await emailService.createConnection({
          tenantId: stateData.tenantId,
          userId: isPersonal ? stateData.userId : null,
          name: stateData.name || 'Gmail Account',
          provider: 'gmail',
          authorizationCode: code,
          isDefault: stateData.isDefault,
        })

        return reply.redirect(`${frontendUrl}/settings?tab=integrations&connected=gmail&success=true`)
      } catch (err) {
        logger.error({ error: err }, 'Gmail OAuth callback failed')
        const safeError = getSafeOAuthErrorMessage(err)
        return reply.redirect(
          `${frontendUrl}/settings?tab=integrations&connected=gmail&error=${encodeURIComponent(safeError)}`
        )
      }
    },
  })

  /**
   * OAuth callback handler for Outlook
   * Note: No auth middleware - this is called by Microsoft's OAuth redirect
   */
  fastify.get('/oauth/outlook/callback', {
    handler: async (request: FastifyRequest, reply: FastifyReply) => {
      const { code, state, error } = request.query as {
        code?: string
        state?: string
        error?: string
      }

      const frontendUrl = getValidatedFrontendUrl()
      if (!frontendUrl) {
        return reply.status(500).send({ error: 'Server configuration error' })
      }

      if (error) {
        const safeError = getSafeOAuthErrorMessage(new Error(error))
        return reply.redirect(
          `${frontendUrl}/settings?tab=integrations&connected=outlook&error=${encodeURIComponent(safeError)}`
        )
      }

      if (!code || !state) {
        return reply.redirect(
          `${frontendUrl}/settings?tab=integrations&connected=outlook&error=${encodeURIComponent('Invalid request. Please try again.')}`
        )
      }

      // Retrieve state from database
      const stateData = await prisma.oAuthState.findUnique({
        where: { state },
      })

      if (!stateData || stateData.expiresAt < new Date()) {
        // Clean up expired state if it exists
        if (stateData) {
          await prisma.oAuthState.delete({ where: { state } }).catch(() => {})
        }
        return reply.redirect(
          `${frontendUrl}/settings?tab=integrations&connected=outlook&error=${encodeURIComponent('Authorization session expired. Please try again.')}`
        )
      }

      // Delete state immediately to prevent reuse
      await prisma.oAuthState.delete({ where: { state } })

      try {
        // Extract metadata (isPersonal flag)
        const metadata = (stateData.metadata as { isPersonal?: boolean }) || {}
        const isPersonal = metadata.isPersonal === true

        await emailService.createConnection({
          tenantId: stateData.tenantId,
          userId: isPersonal ? stateData.userId : null,
          name: stateData.name || 'Outlook Account',
          provider: 'outlook',
          authorizationCode: code,
          isDefault: stateData.isDefault,
        })

        return reply.redirect(`${frontendUrl}/settings?tab=integrations&connected=outlook&success=true`)
      } catch (err) {
        logger.error({ error: err }, 'Outlook OAuth callback failed')
        const safeError = getSafeOAuthErrorMessage(err)
        return reply.redirect(
          `${frontendUrl}/settings?tab=integrations&connected=outlook&error=${encodeURIComponent(safeError)}`
        )
      }
    },
  })

  /**
   * Update an email connection
   */
  fastify.patch('/connections/:id', {
    preHandler: [authenticate, requireTenant],
    handler: async (request: FastifyRequest, reply: FastifyReply) => {
      const paramValidation = idParamSchema.safeParse(request.params)
      if (!paramValidation.success) {
        return reply.status(400).send({ error: 'Invalid connection ID format' })
      }
      const { id } = paramValidation.data

      const validation = updateConnectionSchema.safeParse(request.body)
      if (!validation.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: validation.error.issues,
        })
      }

      try {
        const connection = await emailService.updateConnection(id, request.tenantId!, {
          ...validation.data,
          syncFromDate: validation.data.syncFromDate ? new Date(validation.data.syncFromDate) : undefined,
        })

        return reply.send({
          success: true,
          data: connection,
        })
      } catch (error) {
        if (error instanceof Error && error.message === 'Email connection not found') {
          return reply.status(404).send({ error: 'Connection not found' })
        }
        throw error
      }
    },
  })

  /**
   * Delete an email connection
   */
  fastify.delete('/connections/:id', {
    preHandler: [authenticate, requireTenant],
    handler: async (request: FastifyRequest, reply: FastifyReply) => {
      const paramValidation = idParamSchema.safeParse(request.params)
      if (!paramValidation.success) {
        return reply.status(400).send({ error: 'Invalid connection ID format' })
      }
      const { id } = paramValidation.data

      try {
        await emailService.deleteConnection(id, request.tenantId!)
        return reply.send({ success: true })
      } catch (error) {
        if (error instanceof Error && error.message === 'Email connection not found') {
          return reply.status(404).send({ error: 'Connection not found' })
        }
        throw error
      }
    },
  })

  /**
   * Test an email connection
   */
  fastify.post('/connections/:id/test', {
    preHandler: [authenticate, requireTenant],
    handler: async (request: FastifyRequest, reply: FastifyReply) => {
      const paramValidation = idParamSchema.safeParse(request.params)
      if (!paramValidation.success) {
        return reply.status(400).send({ error: 'Invalid connection ID format' })
      }
      const { id } = paramValidation.data

      try {
        const result = await emailService.testConnection(id, request.tenantId!)
        return reply.send({
          success: true,
          data: result,
        })
      } catch (error) {
        if (error instanceof Error && error.message === 'Email connection not found') {
          return reply.status(404).send({ error: 'Connection not found' })
        }
        throw error
      }
    },
  })

  /**
   * Sync emails for a connection
   * Now queues a background job instead of doing synchronous sync
   */
  fastify.post('/connections/:id/sync', {
    preHandler: [authenticate, requireTenant],
    handler: async (request: FastifyRequest, reply: FastifyReply) => {
      const paramValidation = idParamSchema.safeParse(request.params)
      if (!paramValidation.success) {
        return reply.status(400).send({ error: 'Invalid connection ID format' })
      }
      const { id } = paramValidation.data
      const { async: asyncSync } = (request.query as { async?: string }) || {}

      // Verify connection belongs to tenant
      const connection = await emailService.getConnection(id, request.tenantId!)
      if (!connection) {
        return reply.status(404).send({ error: 'Connection not found' })
      }

      // If async=true or not specified, queue a background job
      if (asyncSync !== 'false') {
        try {
          const taskName = await queueEmailSync({
            connectionId: id,
            tenantId: request.tenantId!,
            userId: request.userId,
          })
          return reply.status(202).send({
            success: true,
            data: {
              taskName,
              status: 'queued',
              message: 'Email sync job queued. Sync will run in the background.',
            },
          })
        } catch (error) {
          logger.error({ connectionId: id, error }, 'Failed to queue email sync')
          return reply.status(500).send({
            error: error instanceof Error ? error.message : 'Failed to queue sync',
          })
        }
      }

      // Synchronous sync (async=false) - for backwards compatibility
      try {
        const result = await emailService.syncEmails({ connectionId: id })
        return reply.send({
          success: true,
          data: result,
        })
      } catch (error) {
        logger.error({ connectionId: id, error }, 'Email sync failed')
        return reply.status(500).send({
          error: error instanceof Error ? error.message : 'Sync failed',
        })
      }
    },
  })

  // ============================================
  // Email Operations
  // ============================================

  /**
   * Send an email
   */
  fastify.post('/send', {
    preHandler: [authenticate, requireTenant],
    handler: async (request: FastifyRequest, reply: FastifyReply) => {
      const validation = sendEmailSchema.safeParse(request.body)
      if (!validation.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: validation.error.issues,
        })
      }

      if (!validation.data.textBody && !validation.data.htmlBody) {
        return reply.status(400).send({
          error: 'Either textBody or htmlBody is required',
        })
      }

      try {
        const result = await emailService.sendEmail({
          tenantId: request.tenantId!,
          userId: request.userId!,
          ...validation.data,
        })

        return reply.status(201).send({
          success: true,
          data: result,
        })
      } catch (error) {
        logger.error({ error }, 'Failed to send email')
        return reply.status(500).send({
          error: error instanceof Error ? error.message : 'Failed to send email',
        })
      }
    },
  })

  // ============================================
  // Email Logs
  // ============================================

  /**
   * Get email logs
   */
  fastify.get('/logs', {
    preHandler: [authenticate, requireTenant],
    handler: async (request: FastifyRequest, reply: FastifyReply) => {
      const validation = getLogsQuerySchema.safeParse(request.query)
      if (!validation.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: validation.error.issues,
        })
      }

      const result = await emailService.getEmailLogs(request.tenantId!, validation.data)
      return reply.send({
        success: true,
        data: result,
      })
    },
  })

  /**
   * Get a single email log
   */
  fastify.get('/logs/:id', {
    preHandler: [authenticate, requireTenant],
    handler: async (request: FastifyRequest, reply: FastifyReply) => {
      const paramValidation = idParamSchema.safeParse(request.params)
      if (!paramValidation.success) {
        return reply.status(400).send({ error: 'Invalid log ID format' })
      }
      const { id } = paramValidation.data

      const log = await emailService.getEmailLog(id, request.tenantId!)

      if (!log) {
        return reply.status(404).send({ error: 'Email log not found' })
      }

      return reply.send({
        success: true,
        data: log,
      })
    },
  })
}
