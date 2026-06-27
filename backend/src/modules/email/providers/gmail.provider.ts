/**
 * Gmail Email Provider
 *
 * Implements email operations using the Gmail API.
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
  TokenRefreshResult,
} from './types.js'
import { BaseEmailProvider, parseEmailAddress } from './types.js'

// Gmail API base URL
const GMAIL_API_BASE = 'https://gmail.googleapis.com/gmail/v1'

/**
 * Gmail provider implementation
 */
export class GmailProvider extends BaseEmailProvider {
  readonly name = 'Gmail'
  readonly type = 'gmail' as const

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
   * Make an authenticated request to the Gmail API
   */
  private async gmailRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const accessToken = await this.getAccessToken()

    const response = await fetch(`${GMAIL_API_BASE}${endpoint}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`Gmail API error: ${response.status} ${errorText}`)
    }

    return response.json() as Promise<T>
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
      const tokens = await refreshAccessToken('gmail', refreshToken)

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

      logger.info({ connectionId: this.connectionId }, 'Gmail token refreshed successfully')

      return {
        accessToken: tokens.access_token,
        expiresAt,
        refreshToken: tokens.refresh_token,
      }
    } catch (error) {
      logger.error({ connectionId: this.connectionId, error }, 'Gmail token refresh failed')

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
   * Generate a unique MIME boundary string
   */
  private generateBoundary(): string {
    return `----=_Part_${Date.now()}_${Math.random().toString(36).substring(2)}`
  }

  /**
   * Sanitize filename for MIME header safety
   * Removes characters that could break MIME formatting or enable header injection
   */
  private sanitizeFilename(filename: string): string {
    // Remove quotes, newlines, and control characters (ASCII 0-31)
    // Using character class range instead of escape sequences to satisfy ESLint
    // eslint-disable-next-line no-control-regex
    return filename.replace(/["\r\n\x00-\x1f]/g, '').substring(0, 255)
  }

  /**
   * Build RFC 2822 MIME message with optional attachments
   */
  private buildMimeMessage(fromAddress: string, options: SendEmailOptions): string {
    const hasAttachments = options.attachments && options.attachments.length > 0
    const hasMultipleBodyTypes = options.htmlBody && options.textBody

    // Build headers
    const headers: string[] = [`From: ${fromAddress}`, `To: ${options.to.join(', ')}`]

    if (options.cc?.length) {
      headers.push(`Cc: ${options.cc.join(', ')}`)
    }

    if (options.bcc?.length) {
      headers.push(`Bcc: ${options.bcc.join(', ')}`)
    }

    headers.push(`Subject: ${options.subject}`)

    if (options.replyTo) {
      headers.push(`Reply-To: ${options.replyTo}`)
    }

    if (options.inReplyTo) {
      headers.push(`In-Reply-To: ${options.inReplyTo}`)
    }

    if (options.references?.length) {
      headers.push(`References: ${options.references.join(' ')}`)
    }

    headers.push('MIME-Version: 1.0')

    // If no attachments, use simple or alternative format
    if (!hasAttachments) {
      if (hasMultipleBodyTypes) {
        const altBoundary = this.generateBoundary()
        headers.push(`Content-Type: multipart/alternative; boundary="${altBoundary}"`)

        const parts = [
          headers.join('\r\n'),
          '',
          `--${altBoundary}`,
          'Content-Type: text/plain; charset=utf-8',
          'Content-Transfer-Encoding: base64',
          '',
          Buffer.from(options.textBody || '').toString('base64'),
          '',
          `--${altBoundary}`,
          'Content-Type: text/html; charset=utf-8',
          'Content-Transfer-Encoding: base64',
          '',
          Buffer.from(options.htmlBody || '').toString('base64'),
          '',
          `--${altBoundary}--`,
        ]
        return parts.join('\r\n')
      } else {
        const contentType = options.htmlBody ? 'text/html' : 'text/plain'
        const content = options.htmlBody || options.textBody || ''
        headers.push(`Content-Type: ${contentType}; charset=utf-8`)
        headers.push('Content-Transfer-Encoding: base64')
        headers.push('')
        headers.push(Buffer.from(content).toString('base64'))
        return headers.join('\r\n')
      }
    }

    // With attachments, use multipart/mixed
    const mixedBoundary = this.generateBoundary()
    headers.push(`Content-Type: multipart/mixed; boundary="${mixedBoundary}"`)

    const parts: string[] = [headers.join('\r\n'), '']

    // Add body part
    parts.push(`--${mixedBoundary}`)

    if (hasMultipleBodyTypes) {
      // Nested multipart/alternative for text + html
      const altBoundary = this.generateBoundary()
      parts.push(`Content-Type: multipart/alternative; boundary="${altBoundary}"`)
      parts.push('')
      parts.push(`--${altBoundary}`)
      parts.push('Content-Type: text/plain; charset=utf-8')
      parts.push('Content-Transfer-Encoding: base64')
      parts.push('')
      parts.push(Buffer.from(options.textBody || '').toString('base64'))
      parts.push('')
      parts.push(`--${altBoundary}`)
      parts.push('Content-Type: text/html; charset=utf-8')
      parts.push('Content-Transfer-Encoding: base64')
      parts.push('')
      parts.push(Buffer.from(options.htmlBody || '').toString('base64'))
      parts.push('')
      parts.push(`--${altBoundary}--`)
    } else {
      const contentType = options.htmlBody ? 'text/html' : 'text/plain'
      const content = options.htmlBody || options.textBody || ''
      parts.push(`Content-Type: ${contentType}; charset=utf-8`)
      parts.push('Content-Transfer-Encoding: base64')
      parts.push('')
      parts.push(Buffer.from(content).toString('base64'))
    }

    // Add attachments
    for (const attachment of options.attachments!) {
      const safeFilename = this.sanitizeFilename(attachment.filename)

      parts.push('')
      parts.push(`--${mixedBoundary}`)
      parts.push(`Content-Type: ${attachment.contentType}; name="${safeFilename}"`)
      parts.push('Content-Transfer-Encoding: base64')
      parts.push(`Content-Disposition: attachment; filename="${safeFilename}"`)

      if (attachment.contentId) {
        parts.push(`Content-ID: <${attachment.contentId}>`)
      }

      parts.push('')

      // Encode attachment content
      if (attachment.content) {
        parts.push(attachment.content.toString('base64'))
      } else {
        logger.warn({ filename: attachment.filename }, 'Attachment has no content buffer, skipping')
      }
    }

    parts.push('')
    parts.push(`--${mixedBoundary}--`)

    return parts.join('\r\n')
  }

  /**
   * Send an email via Gmail
   */
  async sendEmail(options: SendEmailOptions): Promise<SendEmailResult> {
    const connection = await prisma.emailConnection.findUnique({
      where: { id: this.connectionId },
    })

    if (!connection) {
      throw new Error('Email connection not found')
    }

    // Build RFC 2822 MIME message with attachment support
    const rawMessage = this.buildMimeMessage(connection.emailAddress, options)

    // Base64url encode the message
    const encodedMessage = Buffer.from(rawMessage)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '')

    const response = await this.gmailRequest<{
      id: string
      threadId: string
      labelIds: string[]
    }>('/users/me/messages/send', {
      method: 'POST',
      body: JSON.stringify({ raw: encodedMessage }),
    })

    logger.info(
      {
        connectionId: this.connectionId,
        messageId: response.id,
        to: options.to,
        subject: options.subject,
        attachmentCount: options.attachments?.length || 0,
      },
      'Gmail message sent'
    )

    return {
      messageId: response.id,
      threadId: response.threadId,
    }
  }

  /**
   * Get messages from Gmail
   */
  async getMessages(options: GetMessagesOptions): Promise<GetMessagesResult> {
    let query = 'in:inbox'

    if (options.since) {
      const timestamp = Math.floor(options.since.getTime() / 1000)
      query += ` after:${timestamp}`
    }

    const params = new URLSearchParams({
      q: query,
      maxResults: String(options.maxResults || 50),
    })

    if (options.pageToken) {
      params.set('pageToken', options.pageToken)
    }

    const listResponse = await this.gmailRequest<{
      messages?: Array<{ id: string; threadId: string }>
      nextPageToken?: string
    }>(`/users/me/messages?${params.toString()}`)

    const messages: EmailMessage[] = []

    for (const msg of listResponse.messages || []) {
      const fullMessage = await this.getMessage(msg.id)
      if (fullMessage) {
        messages.push(fullMessage)
      }
    }

    return {
      messages,
      nextPageToken: listResponse.nextPageToken,
    }
  }

  /**
   * Get a single message by ID
   */
  async getMessage(messageId: string): Promise<EmailMessage | null> {
    try {
      const response = await this.gmailRequest<GmailMessage>(`/users/me/messages/${messageId}?format=full`)

      return this.parseGmailMessage(response)
    } catch (error) {
      logger.error({ messageId, error }, 'Failed to get Gmail message')
      return null
    }
  }

  /**
   * Get a thread by ID
   */
  async getThread(threadId: string): Promise<EmailThread | null> {
    try {
      const response = await this.gmailRequest<{
        id: string
        messages: GmailMessage[]
      }>(`/users/me/threads/${threadId}?format=full`)

      const messages: EmailMessage[] = []
      for (const msg of response.messages) {
        const parsed = this.parseGmailMessage(msg)
        if (parsed) {
          messages.push(parsed)
        }
      }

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
      logger.error({ threadId, error }, 'Failed to get Gmail thread')
      return null
    }
  }

  /**
   * Test the connection
   */
  async testConnection(): Promise<TestConnectionResult> {
    try {
      const response = await this.gmailRequest<{
        emailAddress: string
        messagesTotal: number
        threadsTotal: number
        historyId: string
      }>('/users/me/profile')

      return {
        success: true,
        email: response.emailAddress,
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Connection test failed',
      }
    }
  }

  /**
   * Parse a Gmail API message into our EmailMessage format
   */
  private parseGmailMessage(msg: GmailMessage): EmailMessage | null {
    const headers = msg.payload?.headers || []
    const getHeader = (name: string) => headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || ''

    // Extract body
    let textBody = ''
    let htmlBody = ''
    const attachments: EmailAttachment[] = []

    const extractParts = (part: GmailMessagePart) => {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        textBody = Buffer.from(part.body.data, 'base64').toString('utf-8')
      }
      if (part.mimeType === 'text/html' && part.body?.data) {
        htmlBody = Buffer.from(part.body.data, 'base64').toString('utf-8')
      }
      if (part.filename && part.body?.attachmentId) {
        attachments.push({
          filename: part.filename,
          contentType: part.mimeType || 'application/octet-stream',
          size: part.body.size || 0,
          contentId: part.headers?.find((h) => h.name === 'Content-ID')?.value,
        })
      }
      if (part.parts) {
        part.parts.forEach(extractParts)
      }
    }

    if (msg.payload) {
      extractParts(msg.payload)
    }

    const toHeader = getHeader('To')
    const ccHeader = getHeader('Cc')

    return {
      id: msg.id,
      threadId: msg.threadId,
      from: getHeader('From'),
      to: toHeader ? toHeader.split(',').map((e) => e.trim()) : [],
      cc: ccHeader
        ? ccHeader
            .split(',')
            .map((e) => e.trim())
            .filter(Boolean)
        : [],
      subject: getHeader('Subject') || '(no subject)',
      textBody,
      htmlBody,
      attachments,
      inReplyTo: getHeader('In-Reply-To') || undefined,
      references: getHeader('References')?.split(' ').filter(Boolean) || [],
      date: msg.internalDate ? new Date(parseInt(msg.internalDate)) : new Date(),
      headers: Object.fromEntries(headers.map((h) => [h.name, h.value])),
    }
  }
}

// Gmail API types
interface GmailMessage {
  id: string
  threadId: string
  labelIds?: string[]
  snippet?: string
  historyId?: string
  internalDate?: string
  payload?: GmailMessagePart
  sizeEstimate?: number
  raw?: string
}

interface GmailMessagePart {
  partId?: string
  mimeType: string
  filename?: string
  headers?: Array<{ name: string; value: string }>
  body?: {
    attachmentId?: string
    size: number
    data?: string
  }
  parts?: GmailMessagePart[]
}
