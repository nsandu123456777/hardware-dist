/**
 * Channel Routes
 *
 * REST API endpoints for channel management.
 * All routes require authentication and tenant context.
 *
 * Security notes:
 * - Error messages are sanitized to prevent information leakage
 * - All routes require authentication and tenant context
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { channelService } from './channel.service.js'
import {
  twilioSmsSchema,
  twilioWhatsappSchema,
  webChatSchema,
  telegramSchema,
  facebookSchema,
  instagramSchema,
  type TwilioSmsInput,
  type TwilioWhatsappInput,
  type WebChatInput,
  type TelegramInput,
  type FacebookInput,
  type InstagramInput,
} from './channel.schema.js'
import { logger } from '../../utils/logger.js'

/**
 * Sanitize error message for client response.
 * Only expose user-friendly messages, log internal details.
 */
function sanitizeError(error: unknown): string {
  if (error instanceof Error) {
    // User-friendly messages that are safe to expose
    const safeMessages = [
      'Multi-channel messaging is not configured',
      'Multi-channel messaging is currently disabled',
      'Channel not found',
    ]

    for (const msg of safeMessages) {
      if (error.message.includes(msg)) {
        return error.message
      }
    }
  }

  // Default to generic message
  return 'An error occurred. Please try again or contact support.'
}

export async function channelRoutes(fastify: FastifyInstance) {
  // Apply auth to all routes
  fastify.addHook('preHandler', authenticate)
  fastify.addHook('preHandler', requireTenant)

  // ============ List Channels ============
  // GET /api/channels
  fastify.get('/', async (request: FastifyRequest, reply: FastifyReply) => {
    const tenantId = request.tenant?.id

    if (!tenantId) {
      return reply.status(400).send({ error: 'Tenant context required' })
    }

    try {
      const channels = await channelService.listChannels(tenantId)
      return { channels }
    } catch (error) {
      logger.error(
        { error: error instanceof Error ? error.message : 'Unknown error', tenantId },
        'Failed to list channels'
      )
      return reply.status(500).send({ error: 'Failed to list channels' })
    }
  })

  // ============ Get Single Channel ============
  // GET /api/channels/:channelId
  fastify.get<{ Params: { channelId: string } }>('/:channelId', async (request, reply) => {
    const tenantId = request.tenant?.id
    const { channelId } = request.params

    if (!tenantId) {
      return reply.status(400).send({ error: 'Tenant context required' })
    }

    try {
      const channel = await channelService.getChannel(tenantId, channelId)

      if (!channel) {
        return reply.status(404).send({ error: 'Channel not found' })
      }

      return { channel }
    } catch (error) {
      logger.error(
        { error: error instanceof Error ? error.message : 'Unknown error', tenantId, channelId },
        'Failed to get channel'
      )
      return reply.status(500).send({ error: 'Failed to get channel' })
    }
  })

  // ============ Connect SMS ============
  // POST /api/channels/sms
  fastify.post<{ Body: TwilioSmsInput }>('/sms', async (request, reply) => {
    const tenantId = request.tenant?.id

    if (!tenantId) {
      return reply.status(400).send({ error: 'Tenant context required' })
    }

    // Validate input
    const parseResult = twilioSmsSchema.safeParse(request.body)
    if (!parseResult.success) {
      return reply.status(400).send({
        error: 'Validation failed',
        details: parseResult.error.flatten().fieldErrors,
      })
    }

    try {
      const channel = await channelService.connectTwilioSms(tenantId, parseResult.data)
      return { success: true, channel }
    } catch (error: unknown) {
      logger.error(
        { error: error instanceof Error ? error.message : 'Unknown error', tenantId },
        'Failed to connect SMS'
      )
      return reply.status(500).send({
        error: sanitizeError(error),
      })
    }
  })

  // ============ Connect WhatsApp ============
  // POST /api/channels/whatsapp
  fastify.post<{ Body: TwilioWhatsappInput }>('/whatsapp', async (request, reply) => {
    const tenantId = request.tenant?.id

    if (!tenantId) {
      return reply.status(400).send({ error: 'Tenant context required' })
    }

    const parseResult = twilioWhatsappSchema.safeParse(request.body)
    if (!parseResult.success) {
      return reply.status(400).send({
        error: 'Validation failed',
        details: parseResult.error.flatten().fieldErrors,
      })
    }

    try {
      const channel = await channelService.connectTwilioWhatsapp(tenantId, parseResult.data)
      return { success: true, channel }
    } catch (error: unknown) {
      logger.error(
        { error: error instanceof Error ? error.message : 'Unknown error', tenantId },
        'Failed to connect WhatsApp'
      )
      return reply.status(500).send({
        error: sanitizeError(error),
      })
    }
  })

  // ============ Connect Web Chat ============
  // POST /api/channels/chat
  fastify.post<{ Body: WebChatInput }>('/chat', async (request, reply) => {
    const tenantId = request.tenant?.id

    if (!tenantId) {
      return reply.status(400).send({ error: 'Tenant context required' })
    }

    const parseResult = webChatSchema.safeParse(request.body)
    if (!parseResult.success) {
      return reply.status(400).send({
        error: 'Validation failed',
        details: parseResult.error.flatten().fieldErrors,
      })
    }

    try {
      const result = await channelService.connectWebChat(tenantId, parseResult.data)
      return {
        success: true,
        channel: {
          id: result.id,
          type: result.type,
          name: result.name,
          identifier: result.identifier,
          status: result.status,
          createdAt: result.createdAt,
        },
        widgetScript: result.widgetScript,
        widgetToken: result.widgetToken,
      }
    } catch (error: unknown) {
      logger.error(
        { error: error instanceof Error ? error.message : 'Unknown error', tenantId },
        'Failed to connect Web Chat'
      )
      return reply.status(500).send({
        error: sanitizeError(error),
      })
    }
  })

  // ============ Get Widget Script ============
  // GET /api/channels/:channelId/widget
  fastify.get<{ Params: { channelId: string } }>('/:channelId/widget', async (request, reply) => {
    const tenantId = request.tenant?.id
    const { channelId } = request.params

    if (!tenantId) {
      return reply.status(400).send({ error: 'Tenant context required' })
    }

    try {
      const script = await channelService.getWidgetScript(tenantId, channelId)

      if (!script) {
        return reply.status(404).send({ error: 'Widget not found or channel is not a web chat' })
      }

      return { widgetScript: script }
    } catch (error) {
      logger.error(
        { error: error instanceof Error ? error.message : 'Unknown error', tenantId, channelId },
        'Failed to get widget script'
      )
      return reply.status(500).send({ error: 'Failed to get widget script' })
    }
  })

  // ============ Disconnect Channel ============
  // DELETE /api/channels/:channelId
  fastify.delete<{ Params: { channelId: string } }>('/:channelId', async (request, reply) => {
    const tenantId = request.tenant?.id
    const { channelId } = request.params

    if (!tenantId) {
      return reply.status(400).send({ error: 'Tenant context required' })
    }

    try {
      await channelService.disconnectChannel(tenantId, channelId)
      return { success: true }
    } catch (error: unknown) {
      logger.error(
        { error: error instanceof Error ? error.message : 'Unknown error', tenantId, channelId },
        'Failed to disconnect channel'
      )

      if (error instanceof Error && error.message === 'Channel not found') {
        return reply.status(404).send({ error: 'Channel not found' })
      }

      return reply.status(500).send({
        error: sanitizeError(error),
      })
    }
  })

  // ============ Connect Telegram ============
  // POST /api/channels/telegram
  fastify.post<{ Body: TelegramInput }>('/telegram', async (request, reply) => {
    const tenantId = request.tenant?.id

    if (!tenantId) {
      return reply.status(400).send({ error: 'Tenant context required' })
    }

    const parseResult = telegramSchema.safeParse(request.body)
    if (!parseResult.success) {
      return reply.status(400).send({
        error: 'Validation failed',
        details: parseResult.error.flatten().fieldErrors,
      })
    }

    try {
      const channel = await channelService.connectTelegram(tenantId, parseResult.data)
      return { success: true, channel }
    } catch (error: unknown) {
      logger.error(
        { error: error instanceof Error ? error.message : 'Unknown error', tenantId },
        'Failed to connect Telegram'
      )
      return reply.status(500).send({
        error: sanitizeError(error),
      })
    }
  })

  // ============ Connect Facebook ============
  // POST /api/channels/facebook
  fastify.post<{ Body: FacebookInput }>('/facebook', async (request, reply) => {
    const tenantId = request.tenant?.id

    if (!tenantId) {
      return reply.status(400).send({ error: 'Tenant context required' })
    }

    const parseResult = facebookSchema.safeParse(request.body)
    if (!parseResult.success) {
      return reply.status(400).send({
        error: 'Validation failed',
        details: parseResult.error.flatten().fieldErrors,
      })
    }

    try {
      const channel = await channelService.connectFacebook(tenantId, parseResult.data)
      return { success: true, channel }
    } catch (error: unknown) {
      logger.error(
        { error: error instanceof Error ? error.message : 'Unknown error', tenantId },
        'Failed to connect Facebook'
      )
      return reply.status(500).send({
        error: sanitizeError(error),
      })
    }
  })

  // ============ Connect Instagram ============
  // POST /api/channels/instagram
  fastify.post<{ Body: InstagramInput }>('/instagram', async (request, reply) => {
    const tenantId = request.tenant?.id

    if (!tenantId) {
      return reply.status(400).send({ error: 'Tenant context required' })
    }

    const parseResult = instagramSchema.safeParse(request.body)
    if (!parseResult.success) {
      return reply.status(400).send({
        error: 'Validation failed',
        details: parseResult.error.flatten().fieldErrors,
      })
    }

    try {
      const channel = await channelService.connectInstagram(tenantId, parseResult.data)
      return { success: true, channel }
    } catch (error: unknown) {
      logger.error(
        { error: error instanceof Error ? error.message : 'Unknown error', tenantId },
        'Failed to connect Instagram'
      )
      return reply.status(500).send({
        error: sanitizeError(error),
      })
    }
  })

  // ============ Sync Channels ============
  // POST /api/channels/sync
  fastify.post('/sync', async (request, reply) => {
    const tenantId = request.tenant?.id

    if (!tenantId) {
      return reply.status(400).send({ error: 'Tenant context required' })
    }

    try {
      const channels = await channelService.syncChannels(tenantId)
      return { success: true, channels }
    } catch (error: unknown) {
      logger.error(
        { error: error instanceof Error ? error.message : 'Unknown error', tenantId },
        'Failed to sync channels'
      )
      return reply.status(500).send({
        error: sanitizeError(error),
      })
    }
  })
}
