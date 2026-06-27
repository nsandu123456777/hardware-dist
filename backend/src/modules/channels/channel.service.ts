/**
 * Channel Service
 *
 * Business logic for managing communication channels.
 * Channels are presented as native Zorah features while using Chatwoot under the hood.
 *
 * Security notes:
 * - API access tokens are stored encrypted and decrypted only when needed
 * - Twilio credentials are passed directly to Chatwoot (not stored locally)
 * - All database queries enforce tenant isolation
 */

import { prisma } from '../../config/index.js'
import { chatwootApiService } from '../chatwoot/chatwoot.api.service.js'
import { logger } from '../../utils/logger.js'
import { safeDecrypt } from '../../utils/encryption.js'
import type {
  ChannelInfo,
  ChannelType,
  TwilioSmsConfig,
  TwilioWhatsappConfig,
  WebChatConfig,
  WebChatResult,
  TelegramConfig,
  FacebookConfig,
  InstagramConfig,
} from './channel.types.js'
import { CHATWOOT_CHANNEL_TYPES } from './channel.types.js'
import type { ChatwootInboxType } from '../../generated/prisma/client.js'

// Map our channel types to Prisma enum values
const CHANNEL_TYPE_TO_PRISMA: Record<ChannelType, ChatwootInboxType> = {
  sms: 'sms',
  whatsapp: 'whatsapp',
  chat: 'web_widget',
  facebook: 'facebook',
  instagram: 'instagram',
  telegram: 'telegram',
  email: 'email',
}

// Map Prisma enum to our channel types
const PRISMA_TO_CHANNEL_TYPE: Record<ChatwootInboxType, ChannelType> = {
  sms: 'sms',
  whatsapp: 'whatsapp',
  web_widget: 'chat',
  api: 'chat',
  facebook: 'facebook',
  instagram: 'instagram',
  telegram: 'telegram',
  twitter: 'chat', // Map twitter to chat as fallback
  email: 'email',
  line: 'chat', // Map line to chat as fallback
}

class ChannelService {
  /**
   * List all connected channels for a tenant
   */
  async listChannels(tenantId: string): Promise<ChannelInfo[]> {
    const inboxes = await prisma.chatwootInbox.findMany({
      where: {
        connection: { tenantId },
      },
      orderBy: { createdAt: 'desc' },
    })

    return inboxes.map((inbox) => ({
      id: inbox.id,
      type: PRISMA_TO_CHANNEL_TYPE[inbox.channelType] || 'chat',
      name: inbox.name,
      identifier: inbox.channelIdentifier || '',
      status: (inbox.status as 'active' | 'inactive' | 'error') || 'active',
      createdAt: inbox.createdAt,
      config: inbox.config as Record<string, any> | undefined,
    }))
  }

  /**
   * Get a single channel by ID
   */
  async getChannel(tenantId: string, channelId: string): Promise<ChannelInfo | null> {
    const inbox = await prisma.chatwootInbox.findFirst({
      where: {
        id: channelId,
        connection: { tenantId },
      },
    })

    if (!inbox) return null

    return {
      id: inbox.id,
      type: PRISMA_TO_CHANNEL_TYPE[inbox.channelType] || 'chat',
      name: inbox.name,
      identifier: inbox.channelIdentifier || '',
      status: (inbox.status as 'active' | 'inactive' | 'error') || 'active',
      createdAt: inbox.createdAt,
      config: inbox.config as Record<string, any> | undefined,
    }
  }

  /**
   * Connect SMS channel via Twilio
   */
  async connectTwilioSms(tenantId: string, config: TwilioSmsConfig): Promise<ChannelInfo> {
    const connection = await this.getConnectionOrThrow(tenantId)

    logger.info({ tenantId, phoneNumber: config.phoneNumber }, 'Connecting SMS channel')

    // Create inbox in Chatwoot via per-account API
    const inboxResult = await chatwootApiService.createInbox(connection, {
      name: `SMS ${config.phoneNumber}`,
      channel: {
        type: 'sms',
        phone_number: config.phoneNumber,
        provider: 'twilio',
        provider_config: {
          account_sid: config.accountSid,
          auth_token: config.authToken,
        },
      },
    })

    if (!inboxResult.success || !inboxResult.data) {
      throw new Error(inboxResult.error || 'Failed to create SMS inbox in Chatwoot')
    }

    // Store inbox reference locally
    const chatwootInbox = await prisma.chatwootInbox.create({
      data: {
        connectionId: connection.id,
        externalInboxId: inboxResult.data.id,
        name: `SMS ${config.phoneNumber}`,
        channelType: 'sms',
        channelIdentifier: config.phoneNumber,
        status: 'active',
      },
    })

    // Ensure webhook is configured
    await this.ensureWebhookConfigured(connection)

    logger.info({ tenantId, channelId: chatwootInbox.id, inboxId: inboxResult.data.id }, 'SMS channel connected')

    return {
      id: chatwootInbox.id,
      type: 'sms',
      name: `SMS ${config.phoneNumber}`,
      identifier: config.phoneNumber,
      status: 'active',
      createdAt: chatwootInbox.createdAt,
    }
  }

  /**
   * Connect WhatsApp channel via Twilio
   */
  async connectTwilioWhatsapp(tenantId: string, config: TwilioWhatsappConfig): Promise<ChannelInfo> {
    const connection = await this.getConnectionOrThrow(tenantId)

    logger.info({ tenantId, phoneNumber: config.phoneNumber }, 'Connecting WhatsApp channel')

    // Chatwoot Cloud routes Twilio WhatsApp through the SMS channel type.
    // Twilio handles WhatsApp delivery via the same SMS infrastructure.
    const inboxResult = await chatwootApiService.createInbox(connection, {
      name: `WhatsApp ${config.phoneNumber}`,
      channel: {
        type: 'sms',
        phone_number: config.phoneNumber,
        provider: 'twilio',
        provider_config: {
          account_sid: config.accountSid,
          auth_token: config.authToken,
        },
      },
    })

    if (!inboxResult.success || !inboxResult.data) {
      throw new Error(inboxResult.error || 'Failed to create WhatsApp inbox in Chatwoot')
    }

    const chatwootInbox = await prisma.chatwootInbox.create({
      data: {
        connectionId: connection.id,
        externalInboxId: inboxResult.data.id,
        name: `WhatsApp ${config.phoneNumber}`,
        channelType: 'whatsapp',
        channelIdentifier: config.phoneNumber,
        status: 'active',
      },
    })

    await this.ensureWebhookConfigured(connection)

    logger.info({ tenantId, channelId: chatwootInbox.id }, 'WhatsApp channel connected')

    return {
      id: chatwootInbox.id,
      type: 'whatsapp',
      name: `WhatsApp ${config.phoneNumber}`,
      identifier: config.phoneNumber,
      status: 'active',
      createdAt: chatwootInbox.createdAt,
    }
  }

  /**
   * Connect Web Chat widget
   */
  async connectWebChat(tenantId: string, config: WebChatConfig): Promise<WebChatResult> {
    const connection = await this.getConnectionOrThrow(tenantId)

    logger.info({ tenantId, websiteUrl: config.websiteUrl }, 'Connecting Web Chat channel')

    const inboxResult = await chatwootApiService.createInbox(connection, {
      name: 'Website Chat',
      channel: {
        type: 'web_widget',
        website_url: config.websiteUrl,
        welcome_title: config.welcomeTitle || 'Hi there!',
        welcome_tagline: config.welcomeTagline || 'How can we help you today?',
      },
    })

    if (!inboxResult.success || !inboxResult.data) {
      throw new Error(inboxResult.error || 'Failed to create Web Chat inbox in Chatwoot')
    }

    const widgetToken = inboxResult.data.website_token || ''
    const widgetScript = this.generateWidgetScript(widgetToken, connection.baseUrl, config.primaryColor)

    const chatwootInbox = await prisma.chatwootInbox.create({
      data: {
        connectionId: connection.id,
        externalInboxId: inboxResult.data.id,
        name: 'Website Chat',
        channelType: 'web_widget',
        channelIdentifier: config.websiteUrl,
        status: 'active',
        config: {
          widgetToken,
          websiteUrl: config.websiteUrl,
          welcomeTitle: config.welcomeTitle,
          welcomeTagline: config.welcomeTagline,
          primaryColor: config.primaryColor,
        },
      },
    })

    await this.ensureWebhookConfigured(connection)

    logger.info({ tenantId, channelId: chatwootInbox.id }, 'Web Chat channel connected')

    return {
      id: chatwootInbox.id,
      type: 'chat',
      name: 'Website Chat',
      identifier: config.websiteUrl,
      status: 'active',
      createdAt: chatwootInbox.createdAt,
      widgetScript,
      widgetToken,
    }
  }

  /**
   * Connect Telegram bot
   */
  async connectTelegram(tenantId: string, config: TelegramConfig): Promise<ChannelInfo> {
    const connection = await this.getConnectionOrThrow(tenantId)

    logger.info({ tenantId }, 'Connecting Telegram channel')

    // Extract bot ID from token for display (first part before colon)
    const botId = config.botToken.split(':')[0]

    const inboxResult = await chatwootApiService.createInbox(connection, {
      name: 'Telegram',
      channel: {
        type: 'telegram',
        bot_token: config.botToken,
      },
    })

    if (!inboxResult.success || !inboxResult.data) {
      throw new Error(inboxResult.error || 'Failed to create Telegram inbox in Chatwoot')
    }

    const chatwootInbox = await prisma.chatwootInbox.create({
      data: {
        connectionId: connection.id,
        externalInboxId: inboxResult.data.id,
        name: 'Telegram',
        channelType: 'telegram',
        channelIdentifier: `Bot ${botId}`,
        status: 'active',
      },
    })

    await this.ensureWebhookConfigured(connection)

    logger.info({ tenantId, channelId: chatwootInbox.id }, 'Telegram channel connected')

    return {
      id: chatwootInbox.id,
      type: 'telegram',
      name: 'Telegram',
      identifier: `Bot ${botId}`,
      status: 'active',
      createdAt: chatwootInbox.createdAt,
    }
  }

  /**
   * Connect Facebook Messenger
   */
  async connectFacebook(tenantId: string, config: FacebookConfig): Promise<ChannelInfo> {
    const connection = await this.getConnectionOrThrow(tenantId)

    logger.info({ tenantId, pageId: config.pageId }, 'Connecting Facebook channel')

    const inboxResult = await chatwootApiService.createInbox(connection, {
      name: 'Facebook Messenger',
      channel: {
        type: 'facebook',
        page_id: config.pageId,
        page_access_token: config.pageAccessToken,
      },
    })

    if (!inboxResult.success || !inboxResult.data) {
      throw new Error(inboxResult.error || 'Failed to create Facebook inbox in Chatwoot')
    }

    const chatwootInbox = await prisma.chatwootInbox.create({
      data: {
        connectionId: connection.id,
        externalInboxId: inboxResult.data.id,
        name: 'Facebook Messenger',
        channelType: 'facebook',
        channelIdentifier: `Page ${config.pageId}`,
        status: 'active',
      },
    })

    await this.ensureWebhookConfigured(connection)

    logger.info({ tenantId, channelId: chatwootInbox.id }, 'Facebook channel connected')

    return {
      id: chatwootInbox.id,
      type: 'facebook',
      name: 'Facebook Messenger',
      identifier: `Page ${config.pageId}`,
      status: 'active',
      createdAt: chatwootInbox.createdAt,
    }
  }

  /**
   * Connect Instagram DM
   * Note: Requires Facebook Page connection first (Instagram Business accounts are linked to FB Pages)
   */
  async connectInstagram(tenantId: string, config: InstagramConfig): Promise<ChannelInfo> {
    const connection = await this.getConnectionOrThrow(tenantId)

    logger.info({ tenantId, pageId: config.pageId }, 'Connecting Instagram channel')

    const inboxResult = await chatwootApiService.createInbox(connection, {
      name: 'Instagram DM',
      channel: {
        type: 'instagram',
        page_id: config.pageId,
        page_access_token: config.pageAccessToken,
      },
    })

    if (!inboxResult.success || !inboxResult.data) {
      throw new Error(inboxResult.error || 'Failed to create Instagram inbox in Chatwoot')
    }

    const chatwootInbox = await prisma.chatwootInbox.create({
      data: {
        connectionId: connection.id,
        externalInboxId: inboxResult.data.id,
        name: 'Instagram DM',
        channelType: 'instagram',
        channelIdentifier: `Page ${config.pageId}`,
        status: 'active',
      },
    })

    await this.ensureWebhookConfigured(connection)

    logger.info({ tenantId, channelId: chatwootInbox.id }, 'Instagram channel connected')

    return {
      id: chatwootInbox.id,
      type: 'instagram',
      name: 'Instagram DM',
      identifier: `Page ${config.pageId}`,
      status: 'active',
      createdAt: chatwootInbox.createdAt,
    }
  }

  /**
   * Disconnect a channel
   */
  async disconnectChannel(tenantId: string, channelId: string): Promise<void> {
    const inbox = await prisma.chatwootInbox.findFirst({
      where: {
        id: channelId,
        connection: { tenantId },
      },
      include: { connection: true },
    })

    if (!inbox) {
      throw new Error('Channel not found')
    }

    logger.info({ tenantId, channelId, channelType: inbox.channelType }, 'Disconnecting channel')

    // Delete from Chatwoot
    try {
      const connectionWithToken = {
        ...inbox.connection,
        apiAccessToken: safeDecrypt(inbox.connection.apiAccessToken),
      }
      await chatwootApiService.deleteInbox(connectionWithToken, inbox.externalInboxId)
    } catch (error: any) {
      logger.warn({ channelId, error: error.message }, 'Failed to delete Chatwoot inbox, continuing with local cleanup')
    }

    // Delete local record
    await prisma.chatwootInbox.delete({
      where: { id: channelId },
    })

    logger.info({ tenantId, channelId }, 'Channel disconnected')
  }

  /**
   * Get widget script for an existing web chat channel
   */
  async getWidgetScript(tenantId: string, channelId: string): Promise<string | null> {
    const inbox = await prisma.chatwootInbox.findFirst({
      where: {
        id: channelId,
        channelType: 'web_widget',
        connection: { tenantId },
      },
      include: { connection: true },
    })

    if (!inbox) return null

    const config = inbox.config as Record<string, any> | null
    const widgetToken = config?.widgetToken

    if (!widgetToken) return null

    return this.generateWidgetScript(widgetToken, inbox.connection.baseUrl, config?.primaryColor)
  }

  /**
   * Sync channels from Chatwoot (refresh local state)
   */
  async syncChannels(tenantId: string): Promise<ChannelInfo[]> {
    const connection = await this.getConnectionOrThrow(tenantId)

    logger.info({ tenantId }, 'Syncing channels from Chatwoot')

    const inboxesResult = await chatwootApiService.listInboxes(connection)

    if (!inboxesResult.success || !inboxesResult.data) {
      throw new Error(inboxesResult.error || 'Failed to list inboxes from Chatwoot')
    }

    const chatwootInboxes = inboxesResult.data

    // Get existing local inboxes
    const localInboxes = await prisma.chatwootInbox.findMany({
      where: { connectionId: connection.id },
    })

    const localInboxMap = new Map(localInboxes.map((i) => [i.externalInboxId, i]))

    // Update or create local records
    for (const cwInbox of chatwootInboxes) {
      const channelType = CHATWOOT_CHANNEL_TYPES[cwInbox.channel_type] || 'chat'
      const prismaChannelType = CHANNEL_TYPE_TO_PRISMA[channelType]
      const existingLocal = localInboxMap.get(cwInbox.id)

      if (existingLocal) {
        // Update existing
        await prisma.chatwootInbox.update({
          where: { id: existingLocal.id },
          data: {
            name: cwInbox.name,
            status: 'active',
            updatedAt: new Date(),
          },
        })
      } else {
        // Create new
        await prisma.chatwootInbox.create({
          data: {
            connectionId: connection.id,
            externalInboxId: cwInbox.id,
            name: cwInbox.name,
            channelType: prismaChannelType,
            channelIdentifier: cwInbox.name,
            status: 'active',
          },
        })
      }
    }

    // Mark missing inboxes as inactive
    const chatwootInboxIds = new Set(chatwootInboxes.map((i) => i.id))
    for (const localInbox of localInboxes) {
      if (!chatwootInboxIds.has(localInbox.externalInboxId)) {
        await prisma.chatwootInbox.update({
          where: { id: localInbox.id },
          data: { status: 'inactive' },
        })
      }
    }

    return this.listChannels(tenantId)
  }

  // ============ Private Helpers ============

  /**
   * Get the Chatwoot connection for a tenant with decrypted credentials.
   * Throws if connection doesn't exist or is inactive.
   */
  private async getConnectionOrThrow(tenantId: string) {
    const connection = await prisma.chatwootConnection.findUnique({
      where: { tenantId },
    })

    if (!connection) {
      throw new Error('Multi-channel messaging is not configured. Please contact support.')
    }

    if (!connection.isActive) {
      throw new Error('Multi-channel messaging is currently disabled.')
    }

    // Return connection with decrypted API token for use with Chatwoot API
    return {
      ...connection,
      apiAccessToken: safeDecrypt(connection.apiAccessToken),
    }
  }

  private async ensureWebhookConfigured(connection: {
    id: string
    accountId: number
    apiAccessToken: string
    webhookConfigured?: boolean | null
  }): Promise<void> {
    // Check if webhook is already configured
    const conn = await prisma.chatwootConnection.findUnique({
      where: { id: connection.id },
    })

    if (!conn || conn.webhookConfigured) return

    try {
      const webhookUrl = chatwootApiService.getWebhookUrl(connection.id)
      // Use the full connection record but override with the decrypted token
      const connectionForApi = { ...conn, apiAccessToken: connection.apiAccessToken }
      await chatwootApiService.configureWebhook(connectionForApi, webhookUrl)

      await prisma.chatwootConnection.update({
        where: { id: connection.id },
        data: { webhookConfigured: true },
      })

      logger.info({ connectionId: connection.id }, 'Webhook configured for Chatwoot account')
    } catch (error: any) {
      logger.warn({ error: error.message }, 'Failed to configure webhook')
      // Non-fatal - don't throw
    }
  }

  /**
   * Generate the widget embed script for web chat.
   * Uses JSON.stringify for all user-provided values to prevent XSS attacks.
   *
   * @param widgetToken - The Chatwoot widget token
   * @param baseUrl - The Chatwoot instance base URL
   * @param primaryColor - Optional hex color for widget branding
   * @returns HTML script tag ready for embedding
   */
  private generateWidgetScript(widgetToken: string, baseUrl: string, primaryColor?: string): string {
    // Sanitize all values using JSON.stringify to prevent XSS
    // JSON.stringify escapes quotes, backslashes, and control characters
    const safeBaseUrl = JSON.stringify(baseUrl)
    const safeWidgetToken = JSON.stringify(widgetToken)

    // Only include color settings if provided and valid
    const colorScript = primaryColor
      ? `\n      window.chatwootSettings = { primaryColor: ${JSON.stringify(primaryColor)} };`
      : ''

    return `<!-- Zorah Chat Widget -->
<script>${colorScript}
  (function(d,t) {
    var BASE_URL=${safeBaseUrl};
    var g=d.createElement(t),s=d.getElementsByTagName(t)[0];
    g.src=BASE_URL+"/packs/js/sdk.js";
    g.defer = true;
    g.async = true;
    s.parentNode.insertBefore(g,s);
    g.onload=function(){
      window.chatwootSDK.run({
        websiteToken: ${safeWidgetToken},
        baseUrl: BASE_URL
      })
    }
  })(document,"script");
</script>`
  }
}

export const channelService = new ChannelService()
