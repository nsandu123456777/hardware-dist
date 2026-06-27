/**
 * Chatwoot Platform Service
 *
 * Manages Chatwoot accounts via the Platform API.
 * This is separate from the per-account API service - it uses the
 * platform-level credentials to create/manage tenant accounts.
 *
 * Users never see these credentials - Chatwoot is invisible infrastructure.
 *
 * Security notes:
 * - Platform API key is stored in environment variables (not in database)
 * - Per-account access tokens are encrypted before storage
 * - Passwords are generated using crypto.randomBytes for security
 */

import { logger } from '../../utils/logger.js'
import { generateSecurePassword } from '../../utils/encryption.js'

interface ChatwootAccount {
  id: number
  name: string
  locale: string
  support_email?: string
}

interface ChatwootAccountUser {
  id: number
  account_id: number
  user_id: number
  role: string
  access_token: string
}

interface ChatwootUser {
  id: number
  email: string
  name: string
  access_token?: string
}

interface CreateInboxConfig {
  name: string
  channel: {
    type: 'web_widget' | 'api' | 'twilio_sms' | 'whatsapp' | 'facebook' | 'instagram'
    account_sid?: string
    auth_token?: string
    phone_number?: string
    page_id?: string
    page_access_token?: string
    website_url?: string
    welcome_title?: string
    welcome_tagline?: string
  }
}

interface ChatwootInbox {
  id: number
  name: string
  channel_type: string
  website_token?: string
  widget_color?: string
}

class ChatwootPlatformService {
  private baseUrl: string
  private apiKey: string
  private initialized: boolean = false

  constructor() {
    this.baseUrl = process.env.CHATWOOT_BASE_URL || ''
    this.apiKey = process.env.CHATWOOT_PLATFORM_API_KEY || ''

    if (this.baseUrl && this.apiKey) {
      this.initialized = true
      logger.info('Chatwoot platform service initialized')
    } else {
      logger.warn('Chatwoot platform credentials not configured - multi-channel features disabled')
    }
  }

  isConfigured(): boolean {
    return this.initialized
  }

  private async platformRequest<T>(method: string, path: string, body?: Record<string, any>): Promise<T> {
    if (!this.initialized) {
      throw new Error('Chatwoot platform not configured')
    }

    const url = `${this.baseUrl}/platform/api/v1${path}`

    const response = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        api_access_token: this.apiKey,
      },
      body: body ? JSON.stringify(body) : undefined,
    })

    if (!response.ok) {
      const error = await response.text()
      logger.error({ status: response.status, error, path }, 'Chatwoot platform API error')
      throw new Error(`Chatwoot API error: ${response.status} - ${error}`)
    }

    return response.json() as Promise<T>
  }

  private async accountRequest<T>(
    accountId: number,
    accessToken: string,
    method: string,
    path: string,
    body?: Record<string, any>
  ): Promise<T> {
    if (!this.initialized) {
      throw new Error('Chatwoot platform not configured')
    }

    const url = `${this.baseUrl}/api/v1/accounts/${accountId}${path}`

    const response = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        api_access_token: accessToken,
      },
      body: body ? JSON.stringify(body) : undefined,
    })

    if (!response.ok) {
      const error = await response.text()
      logger.error({ status: response.status, error, path, accountId }, 'Chatwoot account API error')
      throw new Error(`Chatwoot API error: ${response.status} - ${error}`)
    }

    return response.json() as Promise<T>
  }

  // ============ Account Management ============

  /**
   * Create a Chatwoot account for a new Zorah tenant
   */
  async createAccount(tenantName: string, supportEmail?: string): Promise<ChatwootAccount> {
    logger.info({ tenantName }, 'Creating Chatwoot account')

    return this.platformRequest<ChatwootAccount>('POST', '/accounts', {
      name: tenantName,
      locale: 'en',
      support_email: supportEmail,
    })
  }

  /**
   * Get account details
   */
  async getAccount(accountId: number): Promise<ChatwootAccount> {
    return this.platformRequest<ChatwootAccount>('GET', `/accounts/${accountId}`)
  }

  /**
   * Delete a Chatwoot account (when tenant is deleted)
   */
  async deleteAccount(accountId: number): Promise<void> {
    logger.info({ accountId }, 'Deleting Chatwoot account')

    if (!this.initialized) {
      throw new Error('Chatwoot platform not configured')
    }

    const url = `${this.baseUrl}/platform/api/v1/accounts/${accountId}`

    const response = await fetch(url, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        api_access_token: this.apiKey,
      },
    })

    if (!response.ok) {
      const error = await response.text()
      logger.error({ status: response.status, error, accountId }, 'Chatwoot delete account error')
      throw new Error(`Chatwoot API error: ${response.status} - ${error}`)
    }
    // DELETE returns empty response, don't try to parse JSON
  }

  // ============ User Management ============

  /**
   * Create a user in Chatwoot and add to account
   * Returns the account user with access token for API calls
   *
   * Note: Chatwoot returns access_token only when creating a NEW user.
   * If user exists, we need to get their existing token or create a fresh user.
   */
  async createAccountUser(
    accountId: number,
    email: string,
    name: string,
    role: 'administrator' | 'agent' = 'administrator'
  ): Promise<ChatwootAccountUser> {
    logger.info({ accountId, email, role }, 'Creating Chatwoot account user')

    // First, create or find the user
    let user: ChatwootUser
    let accessToken: string | undefined

    try {
      // Creating a new user returns the access_token
      user = await this.platformRequest<ChatwootUser>('POST', '/users', {
        email,
        name,
        password: this.createSecurePassword(),
        custom_attributes: { source: 'zorah_crm' },
      })
      accessToken = user.access_token
      logger.info({ userId: user.id, hasToken: !!accessToken }, 'Created new Chatwoot user')
    } catch (error: any) {
      // User might already exist, try to find them
      if (error.message.includes('422') || error.message.includes('already')) {
        const users = await this.platformRequest<ChatwootUser[]>('GET', `/users?email=${encodeURIComponent(email)}`)
        if (users.length > 0) {
          user = users[0]
          accessToken = user.access_token // May or may not have token
          logger.info({ userId: user.id, hasToken: !!accessToken }, 'Found existing Chatwoot user')
        } else {
          throw error
        }
      } else {
        throw error
      }
    }

    // Check if user is already in account
    const existingAccountUsers = await this.platformRequest<ChatwootAccountUser[]>(
      'GET',
      `/accounts/${accountId}/account_users`
    )

    const existingAccountUser = existingAccountUsers.find((au) => au.user_id === user.id)

    // If user already has valid access_token, use it
    if (accessToken) {
      // Add to account if not already
      if (!existingAccountUser) {
        await this.platformRequest<ChatwootAccountUser>('POST', `/accounts/${accountId}/account_users`, {
          user_id: user.id,
          role,
        })
      }

      return {
        id: existingAccountUser?.id || 0,
        account_id: accountId,
        user_id: user.id,
        role,
        access_token: accessToken,
      }
    }

    // No token available - user exists but we don't have their token
    // We need to delete and recreate the user to get a fresh token
    logger.info({ userId: user.id }, 'No access token available, recreating user')

    // Remove from account if exists
    if (existingAccountUser) {
      try {
        await this.platformRequest('DELETE', `/accounts/${accountId}/account_users/${existingAccountUser.id}`)
      } catch (e) {
        // Ignore deletion errors
      }
    }

    // Delete the user entirely
    try {
      await this.platformRequest('DELETE', `/users/${user.id}`)
    } catch (e) {
      // Ignore if user can't be deleted
    }

    // Create a fresh user with new credentials
    const freshUser = await this.platformRequest<ChatwootUser>('POST', '/users', {
      email,
      name,
      password: this.createSecurePassword(),
      custom_attributes: { source: 'zorah_crm' },
    })

    // Add fresh user to account
    const accountUser = await this.platformRequest<ChatwootAccountUser>(
      'POST',
      `/accounts/${accountId}/account_users`,
      {
        user_id: freshUser.id,
        role,
      }
    )

    return {
      ...accountUser,
      access_token: freshUser.access_token || '',
    }
  }

  // ============ Inbox (Channel) Management ============

  /**
   * Create an inbox (channel) in a Chatwoot account
   */
  async createInbox(accountId: number, accessToken: string, config: CreateInboxConfig): Promise<ChatwootInbox> {
    logger.info({ accountId, inboxName: config.name, channelType: config.channel.type }, 'Creating Chatwoot inbox')

    return this.accountRequest<ChatwootInbox>(accountId, accessToken, 'POST', '/inboxes', config)
  }

  /**
   * List inboxes for an account
   */
  async listInboxes(accountId: number, accessToken: string): Promise<ChatwootInbox[]> {
    const response = await this.accountRequest<{ payload: ChatwootInbox[] }>(accountId, accessToken, 'GET', '/inboxes')
    return response.payload || []
  }

  /**
   * Delete an inbox
   */
  async deleteInbox(accountId: number, accessToken: string, inboxId: number): Promise<void> {
    logger.info({ accountId, inboxId }, 'Deleting Chatwoot inbox')

    await this.accountRequest(accountId, accessToken, 'DELETE', `/inboxes/${inboxId}`)
  }

  // ============ Webhook Management ============

  /**
   * Configure webhook for an account to send events to Zorah
   */
  async configureWebhook(accountId: number, accessToken: string, webhookUrl: string): Promise<void> {
    logger.info({ accountId, webhookUrl }, 'Configuring Chatwoot webhook')

    await this.accountRequest(accountId, accessToken, 'POST', '/webhooks', {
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
  getZorahWebhookUrl(accountId: string | number): string {
    const apiUrl = process.env.BACKEND_URL || 'http://localhost:4000'
    return `${apiUrl}/webhooks/chatwoot/${accountId}`
  }

  // ============ Utilities ============

  /**
   * Generate a cryptographically secure password for Chatwoot users.
   * Uses the centralized generateSecurePassword utility.
   */
  private createSecurePassword(): string {
    return generateSecurePassword(24)
  }

  /**
   * Test the connection to Chatwoot
   */
  async testConnection(): Promise<{ success: boolean; error?: string }> {
    if (!this.initialized) {
      return { success: false, error: 'Chatwoot not configured' }
    }

    try {
      // Try to list accounts - this validates the platform API key
      await this.platformRequest<ChatwootAccount[]>('GET', '/accounts')
      return { success: true }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  }
}

export const chatwootPlatformService = new ChatwootPlatformService()
