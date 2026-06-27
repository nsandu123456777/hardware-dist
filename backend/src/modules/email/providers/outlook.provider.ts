/**
 * Outlook/Microsoft 365 Email Provider
 *
 * Implements email operations using the Microsoft Graph API.
 * Handles OAuth token refresh and all email operations.
 */

import { prisma } from '../../../config/index.js'
import { refreshAccessToken } from '../../../config/oauth.js'
import { encrypt, decrypt } from '../../../utils/encryption.js'
import { logger } from '../../../utils/logger.js'
import type {
  EmailMessage,
  EmailAttachment,
  EmailThread,
  SendEmailOptions,
  SendEmailResult,
  GetMessagesOptions,
  GetMessagesResult,
  TestConnectionResult,
  TokenRefreshResult} from './types.js';
import {
  BaseEmailProvider,
  parseEmailAddress,
} from './types.js'

// Microsoft Graph API base URL
const GRAPH_API_BASE = 'https://graph.microsoft.com/v1.0'

/**
 * Outlook provider implementation
 */
export class OutlookProvider extends BaseEmailProvider {
  readonly name = 'Outlook'
  readonly type = 'outlook' as const

  private accessToken: string | null = null

  /**
   * Get the current access token, refreshing if needed
   */
  private async getAccessToken(): Promise<string> {
    if (this.accessToken) {
      return this.accessToken
    }

    const connection = await prisma.emailConnection.findUnique({
      where: { id: this.connectionId },
    })

    if (!connection) {
      throw new Error('Email connection not found')
    }

    if (!connection.accessToken) {
      throw new Error('No access token available')
    }

    // Check if token needs refresh
    const refreshResult = await this.refreshTokenIfNeeded()
    if (refreshResult) {
      this.accessToken = refreshResult.accessToken
    } else {
      this.accessToken = decrypt(connection.accessToken)!
    }

    return this.accessToken
  }

  /**
   * Make an authenticated request to the Microsoft Graph API
   */
  private async graphRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const accessToken = await this.getAccessToken()

    const response = await fetch(`${GRAPH_API_BASE}${endpoint}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`Graph API error: ${response.status} ${errorText}`)
    }

    // Handle empty responses (e.g., sendMail returns 202 with no body)
    const text = await response.text()
    if (!text) {
      return {} as T
    }

    return JSON.parse(text) as T
  }

  /**
   * Refresh the OAuth token if it's about to expire
   */
  async refreshTokenIfNeeded(): Promise<TokenRefreshResult | null> {
    const connection = await prisma.emailConnection.findUnique({
      where: { id: this.connectionId },
    })

    if (!connection || !connection.tokenExpiresAt || !connection.refreshToken) {
      return null
    }

    // Refresh if token expires in less than 5 minutes
    const fiveMinutesFromNow = new Date(Date.now() + 5 * 60 * 1000)
    if (connection.tokenExpiresAt > fiveMinutesFromNow) {
      return null // Token still valid
    }

    try {
      const refreshToken = decrypt(connection.refreshToken)!
      const tokens = await refreshAccessToken('outlook', refreshToken)

      const expiresAt = new Date(Date.now() + tokens.expires_in * 1000)

      // Update the connection with new tokens
      await prisma.emailConnection.update({
        where: { id: this.connectionId },
        data: {
          accessToken: encrypt(tokens.access_token),
          refreshToken: tokens.refresh_token ? encrypt(tokens.refresh_token) : undefined,
          tokenExpiresAt: expiresAt,
          status: 'active',
          lastError: null,
          errorCount: 0,
        },
      })

      // Reset cached token
      this.accessToken = null

      logger.info({ connectionId: this.connectionId }, 'Outlook token refreshed successfully')

      return {
        accessToken: tokens.access_token,
        expiresAt,
        refreshToken: tokens.refresh_token,
      }
    } catch (error) {
      logger.error({ connectionId: this.connectionId, error }, 'Outlook token refresh failed')

      // Update connection status
      await prisma.emailConnection.update({
        where: { id: this.connectionId },
        data: {
          status: 'error',
          lastError: error instanceof Error ? error.message : 'Token refresh failed',
          errorCount: { increment: 1 },
        },
      })

      throw error
    }
  }

  /**
   * Send an email via Outlook
   */
  async sendEmail(options: SendEmailOptions): Promise<SendEmailResult> {
    const message: OutlookSendMessage = {
      subject: options.subject,
      body: {
        contentType: options.htmlBody ? 'HTML' : 'Text',
        content: options.htmlBody || options.textBody || '',
      },
      toRecipients: options.to.map((email) => ({
        emailAddress: { address: email },
      })),
    }

    if (options.cc?.length) {
      message.ccRecipients = options.cc.map((email) => ({
        emailAddress: { address: email },
      }))
    }

    if (options.bcc?.length) {
      message.bccRecipients = options.bcc.map((email) => ({
        emailAddress: { address: email },
      }))
    }

    if (options.replyTo) {
      message.replyTo = [{ emailAddress: { address: options.replyTo } }]
    }

    // Add attachments if present
    if (options.attachments && options.attachments.length > 0) {
      const validAttachments = options.attachments.filter((att) => att.content)

      message.attachments = validAttachments.map((att) => ({
        '@odata.type': '#microsoft.graph.fileAttachment' as const,
        name: att.filename,
        contentType: att.contentType,
        contentBytes: att.content!.toString('base64'),
      }))

      // Log warning for attachments without content
      const skippedCount = options.attachments.length - validAttachments.length
      if (skippedCount > 0) {
        logger.warn({ skippedCount }, 'Some attachments were skipped due to missing content')
      }
    }

    // Send the email
    await this.graphRequest('/me/sendMail', {
      method: 'POST',
      body: JSON.stringify({
        message,
        saveToSentItems: true,
      }),
    })

    // Note: sendMail doesn't return the message ID directly
    // We generate a client-side ID for tracking
    const messageId = `outlook-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`

    logger.info(
      {
        connectionId: this.connectionId,
        messageId,
        to: options.to,
        subject: options.subject,
        attachmentCount: options.attachments?.length || 0,
      },
      'Outlook message sent'
    )

    return {
      messageId,
    }
  }

  /**
   * Get messages from Outlook
   */
  async getMessages(options: GetMessagesOptions): Promise<GetMessagesResult> {
    const params = new URLSearchParams({
      $top: String(options.maxResults || 50),
      $orderby: 'receivedDateTime desc',
      $select:
        'id,conversationId,from,toRecipients,ccRecipients,subject,body,receivedDateTime,hasAttachments,internetMessageHeaders',
    })

    if (options.since) {
      params.set('$filter', `receivedDateTime ge ${options.since.toISOString()}`)
    }

    let endpoint = `/me/mailFolders/inbox/messages?${params.toString()}`

    if (options.pageToken) {
      // pageToken is actually the full next link
      endpoint = options.pageToken
    }

    const response = await this.graphRequest<{
      value: OutlookMessage[]
      '@odata.nextLink'?: string
    }>(endpoint)

    const messages: EmailMessage[] = response.value.map((msg) => this.parseOutlookMessage(msg))

    return {
      messages,
      nextPageToken: response['@odata.nextLink'],
    }
  }

  /**
   * Get a single message by ID
   */
  async getMessage(messageId: string): Promise<EmailMessage | null> {
    try {
      const response = await this.graphRequest<OutlookMessage>(
        `/me/messages/${messageId}?$select=id,conversationId,from,toRecipients,ccRecipients,subject,body,receivedDateTime,hasAttachments,internetMessageHeaders,attachments`
      )

      return this.parseOutlookMessage(response)
    } catch (error) {
      logger.error({ messageId, error }, 'Failed to get Outlook message')
      return null
    }
  }

  /**
   * Get a thread by conversation ID
   */
  async getThread(threadId: string): Promise<EmailThread | null> {
    try {
      const response = await this.graphRequest<{
        value: OutlookMessage[]
      }>(
        `/me/messages?$filter=conversationId eq '${threadId}'&$orderby=receivedDateTime asc&$select=id,conversationId,from,toRecipients,subject,body,receivedDateTime`
      )

      const messages: EmailMessage[] = response.value.map((msg) => this.parseOutlookMessage(msg))

      if (messages.length === 0) {
        return null
      }

      const participants = new Set<string>()
      messages.forEach((m) => {
        participants.add(parseEmailAddress(m.from).email)
        m.to.forEach((t) => participants.add(parseEmailAddress(t).email))
      })

      return {
        id: threadId,
        messages,
        subject: messages[0].subject,
        participants: Array.from(participants),
        lastMessageAt: messages[messages.length - 1].date || new Date(),
      }
    } catch (error) {
      logger.error({ threadId, error }, 'Failed to get Outlook thread')
      return null
    }
  }

  /**
   * Test the connection
   */
  async testConnection(): Promise<TestConnectionResult> {
    try {
      const response = await this.graphRequest<{
        mail?: string
        userPrincipalName: string
      }>('/me?$select=mail,userPrincipalName')

      return {
        success: true,
        email: response.mail || response.userPrincipalName,
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Connection test failed',
      }
    }
  }

  /**
   * Parse an Outlook API message into our EmailMessage format
   */
  private parseOutlookMessage(msg: OutlookMessage): EmailMessage {
    const attachments: EmailAttachment[] = []

    if (msg.attachments) {
      for (const att of msg.attachments) {
        attachments.push({
          filename: att.name,
          contentType: att.contentType,
          size: att.size,
          contentId: att.contentId,
        })
      }
    } else if (msg.hasAttachments) {
      // Placeholder when attachments weren't fetched
      attachments.push({
        filename: 'attachments',
        contentType: 'application/octet-stream',
        size: 0,
      })
    }

    return {
      id: msg.id,
      threadId: msg.conversationId,
      from: msg.from?.emailAddress
        ? `${msg.from.emailAddress.name || ''} <${msg.from.emailAddress.address}>`.trim()
        : '',
      to: (msg.toRecipients || []).map((r) => r.emailAddress?.address).filter(Boolean) as string[],
      cc: (msg.ccRecipients || []).map((r) => r.emailAddress?.address).filter(Boolean) as string[],
      subject: msg.subject || '(no subject)',
      textBody: msg.body?.contentType === 'text' ? msg.body.content : '',
      htmlBody: msg.body?.contentType === 'html' ? msg.body.content : msg.body?.content,
      attachments,
      date: msg.receivedDateTime ? new Date(msg.receivedDateTime) : new Date(),
      headers: msg.internetMessageHeaders
        ? Object.fromEntries(msg.internetMessageHeaders.map((h) => [h.name, h.value]))
        : {},
    }
  }
}

// Outlook/Graph API types
interface OutlookEmailAddress {
  name?: string
  address: string
}

interface OutlookRecipient {
  emailAddress: OutlookEmailAddress
}

/**
 * Outlook message received from Graph API
 */
interface OutlookMessage {
  id?: string
  conversationId?: string
  subject?: string
  body?: {
    contentType: 'text' | 'html' | 'Text' | 'HTML'
    content: string
  }
  from?: {
    emailAddress: OutlookEmailAddress
  }
  toRecipients?: OutlookRecipient[]
  ccRecipients?: OutlookRecipient[]
  bccRecipients?: OutlookRecipient[]
  replyTo?: OutlookRecipient[]
  receivedDateTime?: string
  hasAttachments?: boolean
  attachments?: OutlookAttachment[]
  internetMessageHeaders?: Array<{ name: string; value: string }>
}

/**
 * Outlook message for sending via Graph API
 */
interface OutlookSendMessage {
  subject: string
  body: {
    contentType: 'Text' | 'HTML'
    content: string
  }
  toRecipients: OutlookRecipient[]
  ccRecipients?: OutlookRecipient[]
  bccRecipients?: OutlookRecipient[]
  replyTo?: OutlookRecipient[]
  attachments?: OutlookFileAttachment[]
}

/**
 * Attachment received from Graph API (reading emails)
 */
interface OutlookAttachment {
  id?: string
  name: string
  contentType: string
  size: number
  contentId?: string
  contentBytes?: string
}

/**
 * File attachment for sending via Graph API
 * @see https://learn.microsoft.com/en-us/graph/api/resources/fileattachment
 */
interface OutlookFileAttachment {
  '@odata.type': '#microsoft.graph.fileAttachment'
  name: string
  contentType: string
  contentBytes: string
}
