/**
 * Chatwoot Webhook Routes
 *
 * Handles incoming webhooks from Chatwoot instances.
 * These endpoints are called by Chatwoot when events occur.
 *
 * Endpoint: POST /webhooks/chatwoot/:connectionId
 *
 * Security:
 * - HMAC signature verification using webhook secret (with timing-safe comparison)
 * - Timestamp validation to prevent replay attacks
 * - Raw body used for signature verification (not re-serialized JSON)
 * - Connection ID validation
 * - Rate limiting per connection ID to prevent DoS
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import rateLimit from '@fastify/rate-limit'
import { prisma } from '../../config/index.js'
import { logger } from '../../utils/logger.js'
import { chatwootWebhookService } from './chatwoot.webhook.service.js'
import type { ChatwootWebhookPayload } from './chatwoot.types.js'
import { WEBHOOK_RATE_LIMIT_MAX, HEALTH_CHECK_RATE_LIMIT_MAX } from './chatwoot.constants.js'

interface WebhookParams {
  connectionId: string
}

export default async function chatwootWebhookRoutes(app: FastifyInstance) {
  // Register rate limiting for webhook routes
  await app.register(rateLimit, {
    max: WEBHOOK_RATE_LIMIT_MAX,
    timeWindow: '1 minute',
    keyGenerator: (request: FastifyRequest) => {
      // Rate limit per connection ID to prevent DoS on specific connections
      const params = request.params as WebhookParams | undefined
      return params?.connectionId || request.ip
    },
    errorResponseBuilder: (_request, context) => {
      logger.warn(
        {
          retryAfter: context.after,
          limit: context.max,
        },
        'Webhook rate limit exceeded'
      )
      return {
        success: false,
        error: 'Rate limit exceeded',
        retryAfter: context.after,
      }
    },
  })

  /**
   * POST /webhooks/chatwoot/:connectionId
   *
   * Receives webhooks from Chatwoot.
   * The connectionId in the URL identifies which tenant's Chatwoot this is from.
   */
  app.post<{
    Params: WebhookParams
    Body: ChatwootWebhookPayload
  }>(
    '/:connectionId',
    {
      config: {
        // Enable raw body capture for HMAC signature verification
        rawBody: true,
      },
    },
    async (request: FastifyRequest<{ Params: WebhookParams; Body: ChatwootWebhookPayload }>, reply: FastifyReply) => {
      const { connectionId } = request.params
      const signature = request.headers['x-chatwoot-signature'] as string | undefined
      const timestamp = request.headers['x-chatwoot-timestamp'] as string | undefined
      const payload = request.body as ChatwootWebhookPayload

      // Log incoming webhook (no sensitive data)
      logger.debug(
        {
          connectionId,
          event: payload?.event,
          hasSignature: !!signature,
          hasTimestamp: !!timestamp,
        },
        'Received Chatwoot webhook'
      )

      // Find the connection
      const connection = await prisma.chatwootConnection.findUnique({
        where: { id: connectionId },
        include: { inboxes: true },
      })

      if (!connection) {
        logger.warn({ connectionId }, 'Chatwoot webhook received for unknown connection')
        return reply.status(404).send({
          success: false,
          error: 'Invalid request',
        })
      }

      if (connection.status !== 'active') {
        logger.warn({ connectionId, status: connection.status }, 'Chatwoot webhook received for inactive connection')
        return reply.status(400).send({
          success: false,
          error: 'Invalid request',
        })
      }

      // Validate timestamp to prevent replay attacks (if timestamp header present)
      if (!chatwootWebhookService.validateTimestamp(timestamp)) {
        return reply.status(401).send({
          success: false,
          error: 'Invalid request',
        })
      }

      // Verify webhook signature if secret is configured
      if (connection.webhookSecret) {
        if (!signature) {
          logger.warn({ connectionId }, 'Missing Chatwoot webhook signature')
          return reply.status(401).send({
            success: false,
            error: 'Invalid request',
          })
        }

        // Use raw body for signature verification (not re-serialized JSON)
        const rawBodyValue = request.rawBody
        if (!rawBodyValue) {
          logger.warn({ connectionId }, 'Webhook received without raw body')
          return reply.status(400).send({
            success: false,
            error: 'Invalid request',
          })
        }

        // Convert Buffer to string if needed
        const rawBodyString = typeof rawBodyValue === 'string' ? rawBodyValue : rawBodyValue.toString('utf8')

        const isValid = chatwootWebhookService.verifySignature(rawBodyString, signature, connection.webhookSecret)

        if (!isValid) {
          logger.warn({ connectionId }, 'Invalid Chatwoot webhook signature')
          return reply.status(401).send({
            success: false,
            error: 'Invalid request',
          })
        }
      }

      // Process the webhook
      try {
        const result = await chatwootWebhookService.processWebhook(payload, connection)

        if (result.success) {
          return reply.status(200).send({
            success: true,
            event: result.eventType,
          })
        } else {
          // Log error internally but don't expose details to caller
          logger.error(
            {
              connectionId,
              event: result.eventType,
              error: result.error,
            },
            'Chatwoot webhook processing failed'
          )

          // Return 200 to prevent retries for permanent failures
          return reply.status(200).send({
            success: false,
            event: result.eventType,
          })
        }
      } catch (error) {
        logger.error(
          {
            connectionId,
            error: error instanceof Error ? error.message : 'Unknown error',
          },
          'Chatwoot webhook handler error'
        )

        // Return 500 for transient errors (Chatwoot may retry)
        return reply.status(500).send({
          success: false,
          error: 'Processing failed',
        })
      }
    }
  )

  /**
   * GET /webhooks/chatwoot/:connectionId/health
   *
   * Health check endpoint for Chatwoot webhook.
   * Can be used to verify the webhook URL is reachable.
   * Returns minimal information to avoid leaking internal state.
   */
  app.get<{
    Params: WebhookParams
  }>(
    '/:connectionId/health',
    {
      config: {
        rateLimit: {
          max: HEALTH_CHECK_RATE_LIMIT_MAX,
          timeWindow: '1 minute',
        },
      },
    },
    async (request: FastifyRequest<{ Params: WebhookParams }>, reply: FastifyReply) => {
      const { connectionId } = request.params

      // Only check if connection exists and is active
      // Don't expose any internal details
      const connection = await prisma.chatwootConnection.findUnique({
        where: { id: connectionId },
        select: {
          status: true,
        },
      })

      if (!connection) {
        return reply.status(404).send({
          success: false,
          error: 'Not found',
        })
      }

      if (connection.status !== 'active') {
        return reply.status(503).send({
          success: false,
          error: 'Service unavailable',
        })
      }

      // Return minimal success response
      return reply.status(200).send({
        success: true,
      })
    }
  )
}
