/**
 * Chatwoot API Service
 *
 * Handles outbound communication with Chatwoot API.
 * Provides methods for sending messages, managing conversations,
 * and syncing data with Chatwoot instances.
 *
 * Reference: https://www.chatwoot.com/developers/api/
 */

import { prisma } from '../../config/index.js'
import { logger } from '../../utils/logger.js'
import { CHATWOOT_RETRY_ATTEMPTS, CHATWOOT_RETRY_DELAY_MS } from './chatwoot.constants.js'
import type {
  ChatwootCreateMessageRequest,
  ChatwootMessageResponse,
  ChatwootConversationResponse,
  ChatwootInboxResponse,
  ChatwootListInboxesResponse,
  ChatwootApiError,
  ConnectionValidationResult,
} from './chatwoot.types.js'
import type { ChatwootConnection, ChatwootInbox } from '../../generated/prisma/client.js'

/**
 * Sleep for a specified number of milliseconds
 */
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Check if an error is retryable (network errors or 5xx server errors)
 */
const isRetryableError = (statusCode?: number): boolean => {
  if (!statusCode) return true // Network errors are retryable
  return statusCode >= 500 && statusCode < 600
}

/**
 * Chatwoot API client configuration
 */
interface ChatwootApiConfig {
  baseUrl: string
  accountId: number
  apiAccessToken: string
}

/**
 * API response wrapper
 */
interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: string
  statusCode?: number
}

export class ChatwootApiService {
  /**
   * Make an authenticated request to Chatwoot API with retry logic
   */
  private async request<T>(
    config: ChatwootApiConfig,
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    endpoint: string,
    body?: unknown
  ): Promise<ApiResponse<T>> {
    const url = `${config.baseUrl}/api/v1/accounts/${config.accountId}${endpoint}`

    let lastError: string = 'Unknown error'
    let lastStatusCode: number | undefined

    for (let attempt = 1; attempt <= CHATWOOT_RETRY_ATTEMPTS; attempt++) {
      try {
        const response = await fetch(url, {
          method,
          headers: {
            'Content-Type': 'application/json',
            api_access_token: config.apiAccessToken,
          },
          body: body ? JSON.stringify(body) : undefined,
        })

        const data = await response.json().catch(() => null)

        if (!response.ok) {
          const errorData = data as ChatwootApiError | null
          const errorMessage = errorData?.description || errorData?.errors?.[0]?.message || `HTTP ${response.status}`

          lastError = errorMessage
          lastStatusCode = response.status

          // Only retry on 5xx server errors
          if (isRetryableError(response.status) && attempt < CHATWOOT_RETRY_ATTEMPTS) {
            const delay = CHATWOOT_RETRY_DELAY_MS * Math.pow(2, attempt - 1)
            logger.warn(
              {
                url,
                method,
                statusCode: response.status,
                attempt,
                nextRetryIn: delay,
              },
              'Chatwoot API request failed, retrying'
            )
            await sleep(delay)
            continue
          }

          logger.error(
            {
              url,
              method,
              statusCode: response.status,
              error: errorMessage,
              attempt,
            },
            'Chatwoot API request failed'
          )

          return {
            success: false,
            error: errorMessage,
            statusCode: response.status,
          }
        }

        // Success - log if this was a retry
        if (attempt > 1) {
          logger.info(
            {
              url,
              method,
              attempt,
            },
            'Chatwoot API request succeeded after retry'
          )
        }

        return {
          success: true,
          data: data as T,
          statusCode: response.status,
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Network error'
        lastError = errorMessage
        lastStatusCode = undefined

        // Network errors are retryable
        if (isRetryableError(undefined) && attempt < CHATWOOT_RETRY_ATTEMPTS) {
          const delay = CHATWOOT_RETRY_DELAY_MS * Math.pow(2, attempt - 1)
          logger.warn(
            {
              url,
              method,
              error: errorMessage,
              attempt,
              nextRetryIn: delay,
            },
            'Chatwoot API network error, retrying'
          )
          await sleep(delay)
          continue
        }

        logger.error(
          {
            url,
            method,
            error: errorMessage,
            attempt,
          },
          'Chatwoot API request error'
        )

        return {
          success: false,
          error: errorMessage,
        }
      }
    }

    // Should not reach here, but handle gracefully
    return {
      success: false,
      error: lastError,
      statusCode: lastStatusCode,
    }
  }

  /**
   * Get API config from connection
   */
  private getConfig(connection: ChatwootConnection): ChatwootApiConfig {
    return {
      baseUrl: connection.baseUrl,
      accountId: connection.accountId,
      apiAccessToken: connection.apiAccessToken,
    }
  }

  /**
   * Validate a Chatwoot connection by testing the API
   */
  async validateConnection(
    baseUrl: string,
    accountId: number,
    apiAccessToken: string
  ): Promise<ConnectionValidationResult> {
    const config: ChatwootApiConfig = {
      baseUrl,
      accountId,
      apiAccessToken,
    }

    // Try to list inboxes to validate the connection
    const response = await this.request<ChatwootListInboxesResponse>(config, 'GET', '/inboxes')

    if (!response.success) {
      return {
        valid: false,
        error: response.error || 'Failed to connect to Chatwoot',
      }
    }

    // Get account info
    const accountResponse = await this.request<{ name: string }>(
      config,
      'GET',
      '' // Account endpoint is just the base
    )

    return {
      valid: true,
      accountName: accountResponse.data?.name,
      inboxCount: response.data?.payload?.length || 0,
    }
  }

  /**
   * List all inboxes for a connection
   */
  async listInboxes(connection: ChatwootConnection): Promise<ApiResponse<ChatwootInboxResponse[]>> {
    const config = this.getConfig(connection)
    const response = await this.request<ChatwootListInboxesResponse>(config, 'GET', '/inboxes')

    if (response.success && response.data) {
      return {
        success: true,
        data: response.data.payload,
      }
    }

    return {
      success: false,
      error: response.error,
    }
  }

  /**
   * Send a message to a Chatwoot conversation
   */
  async sendMessage(
    connection: ChatwootConnection,
    conversationId: number,
    message: ChatwootCreateMessageRequest
  ): Promise<ApiResponse<ChatwootMessageResponse>> {
    const config = this.getConfig(connection)

    const response = await this.request<ChatwootMessageResponse>(
      config,
      'POST',
      `/conversations/${conversationId}/messages`,
      message
    )

    if (response.success) {
      logger.info(
        {
          connectionId: connection.id,
          conversationId,
          messageId: response.data?.id,
        },
        'Message sent to Chatwoot'
      )
    }

    return response
  }

  /**
   * Get a conversation from Chatwoot
   */
  async getConversation(
    connection: ChatwootConnection,
    conversationId: number
  ): Promise<ApiResponse<ChatwootConversationResponse>> {
    const config = this.getConfig(connection)

    return this.request<ChatwootConversationResponse>(config, 'GET', `/conversations/${conversationId}`)
  }

  /**
   * Update conversation status in Chatwoot
   */
  async updateConversationStatus(
    connection: ChatwootConnection,
    conversationId: number,
    status: 'open' | 'resolved' | 'pending' | 'snoozed'
  ): Promise<ApiResponse<ChatwootConversationResponse>> {
    const config = this.getConfig(connection)

    return this.request<ChatwootConversationResponse>(
      config,
      'POST',
      `/conversations/${conversationId}/toggle_status`,
      { status }
    )
  }

  /**
   * Assign conversation to an agent
   */
  async assignConversation(
    connection: ChatwootConnection,
    conversationId: number,
    agentId: number
  ): Promise<ApiResponse<ChatwootConversationResponse>> {
    const config = this.getConfig(connection)

    return this.request<ChatwootConversationResponse>(config, 'POST', `/conversations/${conversationId}/assignments`, {
      assignee_id: agentId,
    })
  }

  /**
   * Sync inboxes from Chatwoot to local database
   */
  async syncInboxes(connectionId: string): Promise<{
    success: boolean
    synced: number
    error?: string
  }> {
    const connection = await prisma.chatwootConnection.findUnique({
      where: { id: connectionId },
    })

    if (!connection) {
      return { success: false, synced: 0, error: 'Connection not found' }
    }

    const inboxesResponse = await this.listInboxes(connection)

    if (!inboxesResponse.success || !inboxesResponse.data) {
      // Update connection with error
      await prisma.chatwootConnection.update({
        where: { id: connectionId },
        data: {
          lastError: inboxesResponse.error || 'Failed to fetch inboxes',
          errorCount: { increment: 1 },
        },
      })

      return {
        success: false,
        synced: 0,
        error: inboxesResponse.error,
      }
    }

    // Upsert each inbox
    let synced = 0
    for (const inbox of inboxesResponse.data) {
      // Map Chatwoot channel type to our enum
      const channelType = this.mapChannelType(inbox.channel_type)

      await prisma.chatwootInbox.upsert({
        where: {
          connectionId_externalInboxId: {
            connectionId,
            externalInboxId: inbox.id,
          },
        },
        create: {
          connectionId,
          externalInboxId: inbox.id,
          name: inbox.name,
          channelType,
          channelIdentifier: inbox.phone_number || null,
          isActive: true,
        },
        update: {
          name: inbox.name,
          channelType,
          channelIdentifier: inbox.phone_number || null,
        },
      })
      synced++
    }

    // Update connection status
    await prisma.chatwootConnection.update({
      where: { id: connectionId },
      data: {
        status: 'active',
        lastSyncAt: new Date(),
        lastError: null,
        errorCount: 0,
      },
    })

    logger.info(
      {
        connectionId,
        synced,
      },
      'Synced Chatwoot inboxes'
    )

    return {
      success: true,
      synced,
    }
  }

  /**
   * Map Chatwoot channel type string to our enum
   */
  private mapChannelType(
    channelType: string
  ): 'web_widget' | 'api' | 'email' | 'facebook' | 'twitter' | 'telegram' | 'whatsapp' | 'sms' | 'line' | 'instagram' {
    const mapping: Record<
      string,
      'web_widget' | 'api' | 'email' | 'facebook' | 'twitter' | 'telegram' | 'whatsapp' | 'sms' | 'line' | 'instagram'
    > = {
      'Channel::WebWidget': 'web_widget',
      'Channel::Api': 'api',
      'Channel::Email': 'email',
      'Channel::FacebookPage': 'facebook',
      'Channel::TwitterProfile': 'twitter',
      'Channel::TelegramChannel': 'telegram',
      'Channel::Whatsapp': 'whatsapp',
      'Channel::Sms': 'sms',
      'Channel::Line': 'line',
      'Channel::InstagramDirect': 'instagram',
    }

    return mapping[channelType] || 'api'
  }

  /**
   * Create an inbox (channel) in a Chatwoot account.
   * Uses the per-account API so it works with both self-hosted and Chatwoot Cloud.
   */
  async createInbox(
    connection: ChatwootConnection,
    config: {
      name: string
      channel: {
        type: string
        phone_number?: string
        provider?: string
        provider_config?: Record<string, string>
        account_sid?: string
        auth_token?: string
        page_id?: string
        page_access_token?: string
        website_url?: string
        welcome_title?: string
        welcome_tagline?: string
        bot_token?: string
      }
    }
  ): Promise<{
    success: boolean
    data?: { id: number; name: string; channel_type: string; website_token?: string; widget_color?: string }
    error?: string
  }> {
    const apiConfig = this.getConfig(connection)

    const response = await this.request<{
      id: number
      name: string
      channel_type: string
      website_token?: string
      widget_color?: string
    }>(apiConfig, 'POST', '/inboxes', config)

    if (response.success) {
      logger.info(
        {
          connectionId: connection.id,
          inboxId: response.data?.id,
          channelType: config.channel.type,
        },
        'Created Chatwoot inbox'
      )
    }

    return response
  }

  /**
   * Delete an inbox from a Chatwoot account.
   * Uses the per-account API so it works with both self-hosted and Chatwoot Cloud.
   */
  async deleteInbox(connection: ChatwootConnection, inboxId: number): Promise<ApiResponse<void>> {
    const apiConfig = this.getConfig(connection)

    const response = await this.request<void>(apiConfig, 'DELETE', `/inboxes/${inboxId}`)

    if (response.success) {
      logger.info(
        {
          connectionId: connection.id,
          inboxId,
        },
        'Deleted Chatwoot inbox'
      )
    }

    return response
  }

  /**
   * Configure a webhook for a Chatwoot account.
   * Uses the per-account API so it works with both self-hosted and Chatwoot Cloud.
   */
  async configureWebhook(connection: ChatwootConnection, webhookUrl: string): Promise<ApiResponse<unknown>> {
    const apiConfig = this.getConfig(connection)

    return this.request(apiConfig, 'POST', '/webhooks', {
      webhook: {
        url: webhookUrl,
        subscriptions: [
          'message_created',
          'message_updated',
          'conversation_created',
          'conversation_status_changed',
          'conversation_updated',
        ],
      },
    })
  }

  /**
   * Get the webhook URL that Chatwoot should send events to
   */
  getWebhookUrl(connectionId: string): string {
    const apiUrl = process.env.BACKEND_URL || 'http://localhost:4000'
    return `${apiUrl}/webhooks/chatwoot/${connectionId}`
  }

  /**
   * Send a reply from Zorah CRM to Chatwoot
   * This is called when a user sends a message in our inbox
   */
  async sendReply(
    tenantId: string,
    conversationId: string,
    content: string,
    attachments?: Array<{ content: string; filename: string }>
  ): Promise<{
    success: boolean
    externalMessageId?: number
    error?: string
  }> {
    // Find the conversation with its Chatwoot connection
    const conversation = await prisma.conversation.findFirst({
      where: {
        id: conversationId,
        tenantId,
        externalProvider: 'chatwoot',
      },
      include: {
        chatwootConnection: true,
      },
    })

    if (!conversation) {
      return {
        success: false,
        error: 'Conversation not found or not a Chatwoot conversation',
      }
    }

    if (!conversation.chatwootConnection) {
      return {
        success: false,
        error: 'Chatwoot connection not found',
      }
    }

    if (!conversation.externalConversationId) {
      return {
        success: false,
        error: 'External conversation ID not set',
      }
    }

    const externalConversationId = parseInt(conversation.externalConversationId, 10)

    // Build the message request
    const messageRequest: ChatwootCreateMessageRequest = {
      content,
      message_type: 'outgoing',
      private: false,
    }

    // Add attachments if present
    if (attachments && attachments.length > 0) {
      messageRequest.attachments = attachments.map((att) => ({
        content: att.content,
        encoding: 'base64' as const,
        filename: att.filename,
      }))
    }

    // Send the message
    const response = await this.sendMessage(conversation.chatwootConnection, externalConversationId, messageRequest)

    if (response.success && response.data) {
      return {
        success: true,
        externalMessageId: response.data.id,
      }
    }

    return {
      success: false,
      error: response.error || 'Failed to send message to Chatwoot',
    }
  }

  /**
   * Update conversation status in Chatwoot when it changes in Zorah CRM
   */
  async syncConversationStatus(
    conversationId: string,
    status: 'open' | 'closed' | 'archived'
  ): Promise<{ success: boolean; error?: string }> {
    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        chatwootConnection: true,
      },
    })

    if (!conversation?.chatwootConnection || !conversation.externalConversationId) {
      return { success: true } // Not a Chatwoot conversation, ignore
    }

    // Map internal status to Chatwoot status
    const chatwootStatus = status === 'closed' || status === 'archived' ? 'resolved' : 'open'

    const response = await this.updateConversationStatus(
      conversation.chatwootConnection,
      parseInt(conversation.externalConversationId, 10),
      chatwootStatus
    )

    if (response.success) {
      return { success: true }
    }

    return {
      success: false,
      error: response.error,
    }
  }
}

export const chatwootApiService = new ChatwootApiService()
