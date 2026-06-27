/**
 * Email Service
 *
 * Core service for email operations including:
 * - Sending emails through connected accounts
 * - Syncing emails from connected accounts
 * - Linking emails to contacts and conversations
 * - Managing email connections
 */

import { prisma } from '../../config/index.js'
import { encrypt } from '../../utils/encryption.js'
import { logger } from '../../utils/logger.js'
import type {
  IEmailProvider,
  SendEmailOptions,
  EmailMessage} from './providers/index.js';
import {
  getEmailProvider,
  getDefaultEmailProvider,
  validateConnection
} from './providers/index.js'
import type { OAuthProvider } from '../../config/oauth.js';
import { exchangeCodeForTokens, getUserEmail } from '../../config/oauth.js'
import { sequenceTrackingService } from '../sequences/tracking.service.js'

/**
 * Channel scope type for email connections
 */
export type EmailChannelScope = 'personal' | 'department' | 'branch' | 'workspace'

/**
 * Email connection creation options
 */
export interface CreateEmailConnectionOptions {
  tenantId: string
  userId: string | null
  name: string
  provider: 'gmail' | 'outlook' | 'imap'
  // OAuth fields (for gmail/outlook)
  authorizationCode?: string
  // IMAP/SMTP fields
  emailAddress?: string
  imapHost?: string
  imapPort?: number
  smtpHost?: string
  smtpPort?: number
  username?: string
  password?: string
  useTls?: boolean
  // Options
  isDefault?: boolean
  syncEnabled?: boolean
  syncFromDate?: Date
  // Scope options
  scope?: EmailChannelScope
  branchId?: string | null
  departmentId?: string | null
}

/**
 * Email sending options with connection
 */
export interface SendEmailWithConnectionOptions extends SendEmailOptions {
  connectionId?: string // If not provided, uses default connection
  tenantId: string
  userId: string
  contactId?: string // Optional: link to a contact
  conversationId?: string // Optional: link to a conversation
}

/**
 * Email sync options
 */
export interface SyncEmailsOptions {
  connectionId: string
  since?: Date
  maxResults?: number
}

/**
 * Result of email sync
 */
export interface SyncEmailsResult {
  synced: number
  linked: number
  errors: number
}

/**
 * Email Service class
 */
export class EmailService {
  /**
   * Create a new email connection
   */
  async createConnection(options: CreateEmailConnectionOptions): Promise<{
    connection: {
      id: string
      emailAddress: string
      provider: string
      status: string
    }
  }> {
    const {
      tenantId,
      userId,
      name,
      provider,
      isDefault = false,
      syncEnabled = true,
      syncFromDate,
      scope = 'workspace',
      branchId = null,
      departmentId = null,
    } = options

    // For OAuth providers, exchange code for tokens
    if (provider === 'gmail' || provider === 'outlook') {
      if (!options.authorizationCode) {
        throw new Error('Authorization code required for OAuth providers')
      }

      const tokens = await exchangeCodeForTokens(provider as OAuthProvider, options.authorizationCode)

      const email = await getUserEmail(provider as OAuthProvider, tokens.access_token)

      // Check if connection already exists
      const existing = await prisma.emailConnection.findUnique({
        where: {
          tenantId_emailAddress: {
            tenantId,
            emailAddress: email,
          },
        },
      })

      if (existing) {
        // Update existing connection with new tokens
        const updated = await prisma.emailConnection.update({
          where: { id: existing.id },
          data: {
            accessToken: encrypt(tokens.access_token),
            refreshToken: tokens.refresh_token ? encrypt(tokens.refresh_token) : null,
            tokenExpiresAt: new Date(Date.now() + tokens.expires_in * 1000),
            status: 'active',
            lastError: null,
            errorCount: 0,
          },
        })

        logger.info({ connectionId: updated.id, email }, 'Email connection updated with new tokens')

        return {
          connection: {
            id: updated.id,
            emailAddress: updated.emailAddress,
            provider: updated.provider,
            status: updated.status,
          },
        }
      }

      // Create connection in transaction to prevent race conditions with default setting
      const connection = await prisma.$transaction(async (tx) => {
        // If setting as default, unset other defaults atomically
        if (isDefault) {
          await tx.emailConnection.updateMany({
            where: { tenantId, isDefault: true },
            data: { isDefault: false },
          })
        }

        return tx.emailConnection.create({
          data: {
            tenantId,
            createdBy: userId,
            name,
            emailAddress: email,
            provider,
            accessToken: encrypt(tokens.access_token),
            refreshToken: tokens.refresh_token ? encrypt(tokens.refresh_token) : null,
            tokenExpiresAt: new Date(Date.now() + tokens.expires_in * 1000),
            status: 'active',
            isDefault,
            syncEnabled,
            syncFromDate,
            scope,
            branchId,
            departmentId,
          },
        })
      })

      logger.info({ connectionId: connection.id, email, provider }, 'Email connection created')

      return {
        connection: {
          id: connection.id,
          emailAddress: connection.emailAddress,
          provider: connection.provider,
          status: connection.status,
        },
      }
    }

    // For IMAP connections
    if (provider === 'imap') {
      if (!options.emailAddress || !options.imapHost || !options.smtpHost) {
        throw new Error('Email address, IMAP host, and SMTP host are required for IMAP connections')
      }

      if (!options.username || !options.password) {
        throw new Error('Username and password are required for IMAP connections')
      }

      // Check if connection already exists
      const existing = await prisma.emailConnection.findUnique({
        where: {
          tenantId_emailAddress: {
            tenantId,
            emailAddress: options.emailAddress,
          },
        },
      })

      if (existing) {
        throw new Error('Email connection already exists for this address')
      }

      // Create connection in transaction to prevent race conditions with default setting
      const connection = await prisma.$transaction(async (tx) => {
        // If setting as default, unset other defaults atomically
        if (isDefault) {
          await tx.emailConnection.updateMany({
            where: { tenantId, isDefault: true },
            data: { isDefault: false },
          })
        }

        return tx.emailConnection.create({
          data: {
            tenantId,
            createdBy: userId,
            name,
            emailAddress: options.emailAddress!,
            provider: 'imap',
            imapHost: options.imapHost!,
            imapPort: options.imapPort || 993,
            smtpHost: options.smtpHost!,
            smtpPort: options.smtpPort || 587,
            username: options.username!,
            password: encrypt(options.password!),
            useTls: options.useTls ?? true,
            status: 'pending', // Will be active after test
            isDefault,
            syncEnabled,
            syncFromDate,
            scope,
            branchId,
            departmentId,
          },
        })
      })

      // Test the connection
      const testResult = await validateConnection(connection.id)

      if (testResult.valid) {
        await prisma.emailConnection.update({
          where: { id: connection.id },
          data: { status: 'active' },
        })

        logger.info(
          { connectionId: connection.id, email: options.emailAddress },
          'IMAP connection created and verified'
        )

        return {
          connection: {
            id: connection.id,
            emailAddress: connection.emailAddress,
            provider: connection.provider,
            status: 'active',
          },
        }
      } else {
        await prisma.emailConnection.update({
          where: { id: connection.id },
          data: {
            status: 'error',
            lastError: testResult.error,
          },
        })

        throw new Error(`Connection test failed: ${testResult.error}`)
      }
    }

    throw new Error(`Unknown provider: ${provider}`)
  }

  /**
   * Get email connections for a tenant
   */
  async getConnections(tenantId: string): Promise<
    Array<{
      id: string
      name: string
      emailAddress: string
      provider: string
      status: string
      isDefault: boolean
      lastSyncAt: Date | null
      lastError: string | null
      createdAt: Date
    }>
  > {
    const connections = await prisma.emailConnection.findMany({
      where: { tenantId },
      select: {
        id: true,
        name: true,
        emailAddress: true,
        provider: true,
        status: true,
        isDefault: true,
        lastSyncAt: true,
        lastError: true,
        createdAt: true,
      },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    })

    return connections
  }

  /**
   * Get a single email connection
   */
  async getConnection(
    connectionId: string,
    tenantId: string
  ): Promise<{
    id: string
    name: string
    emailAddress: string
    provider: string
    status: string
    isDefault: boolean
    syncEnabled: boolean
    syncFromDate: Date | null
    lastSyncAt: Date | null
    lastError: string | null
    errorCount: number
    createdAt: Date
  } | null> {
    const connection = await prisma.emailConnection.findFirst({
      where: { id: connectionId, tenantId },
      select: {
        id: true,
        name: true,
        emailAddress: true,
        provider: true,
        status: true,
        isDefault: true,
        syncEnabled: true,
        syncFromDate: true,
        lastSyncAt: true,
        lastError: true,
        errorCount: true,
        createdAt: true,
      },
    })

    return connection
  }

  /**
   * Update email connection
   */
  async updateConnection(
    connectionId: string,
    tenantId: string,
    updates: {
      name?: string
      isDefault?: boolean
      syncEnabled?: boolean
      syncFromDate?: Date
    }
  ): Promise<void> {
    // Verify connection belongs to tenant
    const connection = await prisma.emailConnection.findFirst({
      where: { id: connectionId, tenantId },
    })

    if (!connection) {
      throw new Error('Email connection not found')
    }

    // Update in transaction to prevent race conditions with default setting
    await prisma.$transaction(async (tx) => {
      // If setting as default, unset other defaults atomically
      if (updates.isDefault) {
        await tx.emailConnection.updateMany({
          where: { tenantId, isDefault: true, id: { not: connectionId } },
          data: { isDefault: false },
        })
      }

      await tx.emailConnection.update({
        where: { id: connectionId },
        data: updates,
      })
    })

    logger.info({ connectionId, updates }, 'Email connection updated')
  }

  /**
   * Delete email connection
   */
  async deleteConnection(connectionId: string, tenantId: string): Promise<void> {
    // Verify connection belongs to tenant
    const connection = await prisma.emailConnection.findFirst({
      where: { id: connectionId, tenantId },
    })

    if (!connection) {
      throw new Error('Email connection not found')
    }

    // Delete associated email logs first
    await prisma.emailLog.deleteMany({
      where: { connectionId },
    })

    // Delete the connection
    await prisma.emailConnection.delete({
      where: { id: connectionId },
    })

    logger.info({ connectionId }, 'Email connection deleted')
  }

  /**
   * Test email connection
   */
  async testConnection(
    connectionId: string,
    tenantId: string
  ): Promise<{
    success: boolean
    email?: string
    error?: string
  }> {
    // Verify connection belongs to tenant
    const connection = await prisma.emailConnection.findFirst({
      where: { id: connectionId, tenantId },
    })

    if (!connection) {
      throw new Error('Email connection not found')
    }

    const provider = await getEmailProvider(connectionId)
    const result = await provider.testConnection()

    // Update connection status based on test result
    await prisma.emailConnection.update({
      where: { id: connectionId },
      data: {
        status: result.success ? 'active' : 'error',
        lastError: result.success ? null : result.error,
        errorCount: result.success ? 0 : { increment: 1 },
      },
    })

    return result
  }

  /**
   * Send an email
   */
  async sendEmail(options: SendEmailWithConnectionOptions): Promise<{
    messageId: string
    threadId?: string
    emailLogId: string
  }> {
    const { tenantId, userId, connectionId, contactId, conversationId, ...emailOptions } = options

    // Get provider
    let provider: IEmailProvider
    let actualConnectionId: string
    let senderEmail: string

    if (connectionId) {
      // Verify connection belongs to tenant
      const connection = await prisma.emailConnection.findFirst({
        where: { id: connectionId, tenantId },
      })

      if (!connection) {
        throw new Error('Email connection not found')
      }

      provider = await getEmailProvider(connectionId)
      actualConnectionId = connectionId
      senderEmail = connection.emailAddress
    } else {
      // Use default connection
      const defaultProvider = await getDefaultEmailProvider(tenantId)
      if (!defaultProvider) {
        throw new Error('No email connection configured for this tenant')
      }

      provider = defaultProvider

      // Get the actual connection ID from the default provider
      const defaultConnection = await prisma.emailConnection.findFirst({
        where: {
          tenantId,
          OR: [{ isDefault: true, status: 'active' }, { status: 'active' }],
        },
        orderBy: { isDefault: 'desc' },
      })

      if (!defaultConnection) {
        throw new Error('No active email connection found')
      }

      actualConnectionId = defaultConnection.id
      senderEmail = defaultConnection.emailAddress
    }

    // Create email log entry before sending
    const emailLog = await prisma.emailLog.create({
      data: {
        tenantId,
        connectionId: actualConnectionId,
        direction: 'outbound',
        fromAddress: senderEmail,
        toAddresses: emailOptions.to,
        ccAddresses: emailOptions.cc || [],
        bccAddresses: emailOptions.bcc || [],
        subject: emailOptions.subject,
        status: 'sending',
        contactId,
        conversationId,
      },
    })

    try {
      // Send the email
      const result = await provider.sendEmail(emailOptions)

      // Update email log with success
      await prisma.emailLog.update({
        where: { id: emailLog.id },
        data: {
          messageId: result.messageId,
          threadId: result.threadId,
          status: 'sent',
          sentAt: new Date(),
        },
      })

      logger.info(
        {
          connectionId: actualConnectionId,
          emailLogId: emailLog.id,
          messageId: result.messageId,
          to: emailOptions.to,
        },
        'Email sent successfully'
      )

      return {
        messageId: result.messageId,
        threadId: result.threadId,
        emailLogId: emailLog.id,
      }
    } catch (error) {
      // Update email log with failure
      await prisma.emailLog.update({
        where: { id: emailLog.id },
        data: {
          status: 'failed',
          errorMessage: error instanceof Error ? error.message : 'Unknown error',
        },
      })

      logger.error(
        {
          connectionId: actualConnectionId,
          emailLogId: emailLog.id,
          error,
        },
        'Failed to send email'
      )

      throw error
    }
  }

  /**
   * Sync emails from a connection
   */
  async syncEmails(options: SyncEmailsOptions): Promise<SyncEmailsResult> {
    const { connectionId, since, maxResults = 50 } = options

    const connection = await prisma.emailConnection.findUnique({
      where: { id: connectionId },
    })

    if (!connection) {
      throw new Error('Email connection not found')
    }

    if (!connection.syncEnabled) {
      return { synced: 0, linked: 0, errors: 0 }
    }

    const provider = await getEmailProvider(connectionId)
    const result: SyncEmailsResult = { synced: 0, linked: 0, errors: 0 }

    try {
      // Determine sync start date
      const syncSince =
        since || connection.lastSyncAt || connection.syncFromDate || new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)

      const { messages } = await provider.getMessages({
        since: syncSince,
        maxResults,
      })

      for (const message of messages) {
        try {
          await this.processInboundMessage(connectionId, connection.tenantId, message)
          result.synced++
        } catch (error) {
          logger.error({ connectionId, messageId: message.id, error }, 'Failed to process synced message')
          result.errors++
        }
      }

      // Update last sync time
      await prisma.emailConnection.update({
        where: { id: connectionId },
        data: {
          lastSyncAt: new Date(),
          status: 'active',
          lastError: null,
        },
      })

      logger.info({ connectionId, synced: result.synced, errors: result.errors }, 'Email sync completed')

      return result
    } catch (error) {
      // Update connection with error
      await prisma.emailConnection.update({
        where: { id: connectionId },
        data: {
          status: 'error',
          lastError: error instanceof Error ? error.message : 'Sync failed',
          errorCount: { increment: 1 },
        },
      })

      throw error
    }
  }

  /**
   * Process an inbound email message
   * Creates or updates Conversations and Messages for the Inbox module
   */
  private async processInboundMessage(connectionId: string, tenantId: string, message: EmailMessage): Promise<void> {
    // Check if message already exists
    const existing = await prisma.emailLog.findFirst({
      where: {
        connectionId,
        messageId: message.id,
      },
    })

    if (existing) {
      return // Already processed
    }

    // Get the connection to find the creator (for ownership assignment) and scope
    const connection = await prisma.emailConnection.findUnique({
      where: { id: connectionId },
      select: { createdBy: true, scope: true, branchId: true, departmentId: true },
    })

    if (!connection) {
      logger.error({ connectionId }, 'Connection not found during message processing')
      return
    }

    // Determine branchId and departmentId for new conversations based on connection scope
    // Import helper function inline to avoid circular dependency issues
    let conversationBranchId: string | null = null
    let conversationDepartmentId: string | null = null

    if (connection.scope === 'department') {
      conversationBranchId = connection.branchId
      conversationDepartmentId = connection.departmentId
    } else if (connection.scope === 'branch') {
      conversationBranchId = connection.branchId
    }

    // Get default owner - use connection creator or find first owner/user in tenant
    let defaultOwnerId = connection.createdBy
    if (!defaultOwnerId) {
      // Find tenant owner first
      const ownerTenantUser = await prisma.tenantUser.findFirst({
        where: { tenantId, isOwner: true },
        select: { userId: true },
      })
      defaultOwnerId = ownerTenantUser?.userId || null
    }

    if (!defaultOwnerId) {
      // Fallback to any user in tenant
      const anyTenantUser = await prisma.tenantUser.findFirst({
        where: { tenantId },
        select: { userId: true },
      })
      defaultOwnerId = anyTenantUser?.userId || null
    }

    if (!defaultOwnerId) {
      logger.error({ connectionId, tenantId }, 'No valid owner found for contact creation')
      return
    }

    // Try to find matching contact by email
    const senderEmail = this.extractEmail(message.from)
    const senderName = this.extractName(message.from)
    const contact = await prisma.contact.findFirst({
      where: {
        tenantId,
        email: senderEmail,
      },
    })

    // Note: We no longer auto-create contacts. Instead, we store senderEmail/senderName
    // on the conversation so users can manually create contacts via the Inbox UI.

    // Try to find existing conversation by:
    // 1. emailThreadId (most reliable)
    // 2. lastEmailId matching In-Reply-To header
    // 3. emailMessageId in any message
    let conversation: { id: string; unreadCount: number } | null = null

    if (message.threadId) {
      // First, look for conversation with this thread ID
      conversation = await prisma.conversation.findFirst({
        where: {
          tenantId,
          emailThreadId: message.threadId,
        },
        select: { id: true, unreadCount: true },
      })
    }

    if (!conversation && message.inReplyTo) {
      // Look for conversation where lastEmailId matches our In-Reply-To
      conversation = await prisma.conversation.findFirst({
        where: {
          tenantId,
          lastEmailId: message.inReplyTo,
        },
        select: { id: true, unreadCount: true },
      })

      // Also check Message.emailMessageId
      if (!conversation) {
        const existingMessage = await prisma.message.findFirst({
          where: {
            emailMessageId: message.inReplyTo,
            conversation: { tenantId },
          },
          select: { conversationId: true, conversation: { select: { unreadCount: true } } },
        })

        if (existingMessage) {
          conversation = {
            id: existingMessage.conversationId,
            unreadCount: existingMessage.conversation.unreadCount,
          }
        }
      }
    }

    // Also check EmailLog for thread continuity (backwards compatibility)
    if (!conversation && message.threadId) {
      const existingLog = await prisma.emailLog.findFirst({
        where: {
          threadId: message.threadId,
          conversationId: { not: null },
        },
        select: { conversationId: true },
      })

      if (existingLog?.conversationId) {
        const conv = await prisma.conversation.findUnique({
          where: { id: existingLog.conversationId },
          select: { id: true, unreadCount: true },
        })
        if (conv) {
          conversation = conv
        }
      }
    }

    // Build email content (prefer HTML, fall back to text)
    const emailContent = message.htmlBody || message.textBody || ''

    // Build email headers for storage
    const emailHeaders: Record<string, string> = {}
    if (message.inReplyTo) emailHeaders['In-Reply-To'] = message.inReplyTo
    if (message.references?.length) emailHeaders['References'] = message.references.join(' ')
    if (message.threadId) emailHeaders['X-Thread-Id'] = message.threadId

    // Use a transaction to ensure consistency
    await prisma.$transaction(async (tx) => {
      if (conversation) {
        // Add message to existing conversation
        await tx.message.create({
          data: {
            conversationId: conversation.id,
            direction: 'inbound',
            channel: 'email',
            content: emailContent,
            emailMessageId: message.id,
            emailHeaders,
            sentBy: null, // External sender
          },
        })

        // Update conversation
        await tx.conversation.update({
          where: { id: conversation.id },
          data: {
            lastMessageAt: message.date || new Date(),
            lastEmailId: message.id,
            unreadCount: { increment: 1 },
            status: 'open', // Reopen if closed
          },
        })

        logger.info(
          { conversationId: conversation.id, messageId: message.id },
          'Added inbound email to existing conversation'
        )
      } else {
        // Create new conversation with message
        // Inherit branchId/departmentId from scoped email connections
        const newConversation = await tx.conversation.create({
          data: {
            tenantId,
            channel: 'email',
            subject: message.subject || 'No Subject',
            contactId: contact?.id || null,
            senderEmail,
            senderName,
            emailConnectionId: connectionId,
            emailThreadId: message.threadId,
            lastEmailId: message.id,
            lastMessageAt: message.date || new Date(),
            unreadCount: 1,
            status: 'open',
            branchId: conversationBranchId,
            departmentId: conversationDepartmentId,
          },
        })

        await tx.message.create({
          data: {
            conversationId: newConversation.id,
            direction: 'inbound',
            channel: 'email',
            content: emailContent,
            emailMessageId: message.id,
            emailHeaders,
            sentBy: null,
          },
        })

        conversation = { id: newConversation.id, unreadCount: 1 }

        logger.info(
          { conversationId: newConversation.id, messageId: message.id, contactId: contact?.id, senderEmail },
          'Created new conversation from inbound email'
        )
      }

      // Create email log for tracking
      await tx.emailLog.create({
        data: {
          tenantId,
          connectionId,
          direction: 'inbound',
          messageId: message.id,
          threadId: message.threadId,
          fromAddress: message.from,
          toAddresses: message.to,
          ccAddresses: message.cc || [],
          subject: message.subject,
          status: 'received',
          contactId: contact?.id,
          conversationId: conversation!.id,
        },
      })
    })

    // Check if this email is a reply to a sequence email
    // senderEmail is already defined earlier in this function
    const recipientEmail = message.to[0] ? this.extractEmail(message.to[0]) : ''

    const replyCheck = await sequenceTrackingService.checkForReply({
      inReplyTo: message.inReplyTo,
      references: message.references,
      threadId: message.threadId,
      fromEmail: senderEmail,
      toEmail: recipientEmail,
    })

    if (replyCheck.isReply && replyCheck.sequenceEmail) {
      await sequenceTrackingService.recordReply(replyCheck.sequenceEmail.id)
      logger.info(
        {
          sequenceEmailId: replyCheck.sequenceEmail.id,
          enrollmentId: replyCheck.sequenceEmail.enrollmentId,
          fromEmail: senderEmail,
        },
        'Sequence reply detected from inbound email'
      )
    }
  }

  /**
   * Extract name from "Name <email@example.com>" format
   */
  private extractName(addressString: string): string {
    const match = addressString.match(/^([^<]+)\s*</)
    if (match) {
      return match[1].trim().replace(/["']/g, '')
    }
    // No name, return empty string
    return ''
  }

  /**
   * Extract email address from "Name <email@example.com>" format
   */
  private extractEmail(addressString: string): string {
    const match = addressString.match(/<([^>]+)>/)
    return match ? match[1] : addressString.trim()
  }

  /**
   * Get email logs for a tenant
   */
  async getEmailLogs(
    tenantId: string,
    options: {
      connectionId?: string
      contactId?: string
      conversationId?: string
      direction?: 'inbound' | 'outbound'
      status?: string
      limit?: number
      offset?: number
    } = {}
  ): Promise<{
    logs: Array<{
      id: string
      direction: string
      fromAddress: string
      toAddresses: string[]
      subject: string | null
      status: string
      sentAt: Date | null
      createdAt: Date
    }>
    total: number
  }> {
    const { connectionId, contactId, conversationId, direction, status, limit = 50, offset = 0 } = options

    // Build where clause
    const where: Record<string, unknown> = {
      tenantId,
    }

    if (connectionId) where.connectionId = connectionId
    if (contactId) where.contactId = contactId
    if (conversationId) where.conversationId = conversationId
    if (direction) where.direction = direction
    if (status) where.status = status

    const [logs, total] = await Promise.all([
      prisma.emailLog.findMany({
        where,
        select: {
          id: true,
          direction: true,
          fromAddress: true,
          toAddresses: true,
          subject: true,
          status: true,
          sentAt: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      prisma.emailLog.count({ where }),
    ])

    return { logs, total }
  }

  /**
   * Get a single email log with full details
   */
  async getEmailLog(
    emailLogId: string,
    tenantId: string
  ): Promise<{
    id: string
    direction: string
    fromAddress: string
    toAddresses: string[]
    ccAddresses: string[]
    subject: string | null
    status: string
    errorMessage: string | null
    sentAt: Date | null
    createdAt: Date
    connection: {
      id: string
      name: string
      emailAddress: string
    } | null
  } | null> {
    const log = await prisma.emailLog.findFirst({
      where: {
        id: emailLogId,
        tenantId,
      },
      select: {
        id: true,
        direction: true,
        fromAddress: true,
        toAddresses: true,
        ccAddresses: true,
        subject: true,
        status: true,
        errorMessage: true,
        sentAt: true,
        createdAt: true,
        connection: {
          select: {
            id: true,
            name: true,
            emailAddress: true,
          },
        },
      },
    })

    return log
  }
}

// Export singleton instance
export const emailService = new EmailService()
