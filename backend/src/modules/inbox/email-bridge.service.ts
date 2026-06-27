/**
 * Email Bridge Service
 *
 * Bridges the Inbox module with the Email Integration module.
 * Handles:
 * - Sending emails when messages are created in Inbox
 * - Getting available email connections for the Inbox
 * - Maintaining email thread continuity
 */

import { prisma } from '../../config/index.js'
import { emailService } from '../email/email.service.js'
import { logger } from '../../utils/logger.js'
import { downloadFromStorage } from './inbox.utils.js'
import type { EmailAttachment } from '../email/providers/types.js'

/**
 * Inbox attachment info (from Supabase Storage)
 */
export interface InboxAttachment {
  key: string
  filename: string
  contentType: string
  size: number
}

/**
 * Parameters for sending an email from the Inbox
 */
export interface SendEmailFromInboxParams {
  tenantId: string
  userId: string
  conversationId: string
  messageId: string
  content: string
  htmlContent?: string
  subject?: string
  attachments?: InboxAttachment[]
}

/**
 * Result of sending an email from the Inbox
 */
export interface SendEmailFromInboxResult {
  success: boolean
  emailMessageId?: string
  threadId?: string
  error?: string
}

/**
 * Email connection info for Inbox
 */
export interface InboxEmailConnection {
  id: string
  emailAddress: string
  name: string
  provider: string
  isDefault: boolean
}

/**
 * Inbox Email Bridge Service
 */
class InboxEmailBridge {
  /**
   * Validate user can send from specified email connection
   */
  async validateSendPermission(
    tenantId: string,
    userId: string,
    connectionId: string
  ): Promise<{ allowed: boolean; error?: string }> {
    const connection = await prisma.emailConnection.findUnique({
      where: { id: connectionId },
      select: {
        tenantId: true,
        userId: true,
        status: true,
      },
    })

    if (!connection) {
      return { allowed: false, error: 'Email connection not found' }
    }

    if (connection.tenantId !== tenantId) {
      return { allowed: false, error: 'Connection does not belong to this tenant' }
    }

    if (connection.status !== 'active') {
      return { allowed: false, error: 'Email connection is not active' }
    }

    // Personal connection check: only owner can send
    if (connection.userId !== null && connection.userId !== userId) {
      return { allowed: false, error: "Cannot send from another user's personal email" }
    }

    return { allowed: true }
  }

  /**
   * Send an email for an Inbox message
   * Called after Message is created in Inbox
   */
  async sendEmail(params: SendEmailFromInboxParams): Promise<SendEmailFromInboxResult> {
    const { tenantId, userId, conversationId, messageId, content, htmlContent, subject, attachments } = params

    try {
      // Get conversation with contact and connection
      const conversation = await prisma.conversation.findUnique({
        where: { id: conversationId },
        include: {
          contact: {
            select: {
              id: true,
              email: true,
              firstName: true,
              lastName: true,
            },
          },
          emailConnection: {
            select: {
              id: true,
              emailAddress: true,
              status: true,
            },
          },
        },
      })

      if (!conversation) {
        return { success: false, error: 'Conversation not found' }
      }

      if (conversation.channel !== 'email') {
        // Not an email conversation, nothing to send - this is success (no-op)
        return { success: true }
      }

      if (!conversation.contact?.email) {
        return { success: false, error: 'Contact has no email address' }
      }

      // Determine which connection to use
      let connectionId = conversation.emailConnectionId
      let connectionEmail: string | null = conversation.emailConnection?.emailAddress || null

      // Validate user can send from this connection (if set)
      if (connectionId) {
        const validation = await this.validateSendPermission(tenantId, userId, connectionId)
        if (!validation.allowed) {
          return { success: false, error: validation.error }
        }
      }

      if (!connectionId || conversation.emailConnection?.status !== 'active') {
        // Find default connection for tenant (personal or shared)
        const defaultConnection = await prisma.emailConnection.findFirst({
          where: {
            tenantId,
            isDefault: true,
            status: 'active',
            OR: [
              { userId: null }, // Shared connections
              { userId: userId }, // User's personal connections
            ],
          },
          select: {
            id: true,
            emailAddress: true,
          },
        })

        if (defaultConnection) {
          connectionId = defaultConnection.id
          connectionEmail = defaultConnection.emailAddress
        } else {
          // Find any active connection user can use
          const anyConnection = await prisma.emailConnection.findFirst({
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
              emailAddress: true,
            },
          })

          if (!anyConnection) {
            return { success: false, error: 'No active email connection configured' }
          }

          connectionId = anyConnection.id
          connectionEmail = anyConnection.emailAddress
        }

        // Update conversation with the connection being used
        await prisma.conversation.update({
          where: { id: conversationId },
          data: { emailConnectionId: connectionId },
        })
      }

      // Build email subject
      const contactName = conversation.contact.firstName
        ? `${conversation.contact.firstName} ${conversation.contact.lastName || ''}`.trim()
        : conversation.contact.email

      const emailSubject = subject || conversation.subject || `Conversation with ${contactName}`

      // Build reply headers if this is a reply
      let inReplyTo: string | undefined
      let references: string[] | undefined

      if (conversation.lastEmailId) {
        inReplyTo = conversation.lastEmailId

        // Get previous message headers for References
        const lastMessage = await prisma.message.findFirst({
          where: {
            conversationId,
            emailMessageId: { not: null },
          },
          orderBy: { createdAt: 'desc' },
          select: {
            emailHeaders: true,
          },
        })

        if (lastMessage?.emailHeaders) {
          const headers = lastMessage.emailHeaders as Record<string, string>
          const existingRefs = headers['References'] || headers['references'] || ''
          references = existingRefs
            ? [...existingRefs.split(' ').filter(Boolean), conversation.lastEmailId]
            : [conversation.lastEmailId]
        } else {
          references = [conversation.lastEmailId]
        }
      }

      // Determine HTML body (prefer htmlContent if provided, fall back to content)
      const htmlBody = htmlContent || content
      const textBody = this.htmlToPlainText(htmlBody)

      // Download attachments from storage if present
      let emailAttachments: EmailAttachment[] | undefined
      if (attachments && attachments.length > 0) {
        try {
          emailAttachments = await Promise.all(
            attachments.map(async (att) => {
              const fileContent = await downloadFromStorage(att.key)
              return {
                filename: att.filename,
                contentType: att.contentType,
                size: att.size,
                content: fileContent,
              } as EmailAttachment
            })
          )
        } catch (error) {
          logger.error(
            { conversationId, messageId, error: error instanceof Error ? error.message : 'Unknown error' },
            'Failed to download attachments for email'
          )
          // Continue without attachments rather than failing the entire send
        }
      }

      // Send the email via email service
      const result = await emailService.sendEmail({
        tenantId,
        userId,
        connectionId,
        to: [conversation.contact.email],
        subject: emailSubject,
        htmlBody,
        textBody,
        attachments: emailAttachments,
        conversationId,
        contactId: conversation.contact.id,
        inReplyTo,
        references,
      })

      // Update message with email metadata
      await prisma.message.update({
        where: { id: messageId },
        data: {
          emailMessageId: result.messageId,
        },
      })

      // Update conversation with last email ID and thread ID
      await prisma.conversation.update({
        where: { id: conversationId },
        data: {
          lastEmailId: result.messageId,
          emailThreadId: result.threadId || conversation.emailThreadId,
        },
      })

      logger.info(
        {
          conversationId,
          messageId,
          emailMessageId: result.messageId,
          to: conversation.contact.email,
          from: connectionEmail,
        },
        'Email sent from inbox'
      )

      return {
        success: true,
        emailMessageId: result.messageId,
        threadId: result.threadId,
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to send email'

      logger.error(
        {
          conversationId,
          messageId,
          error: errorMessage,
        },
        'Error sending email from inbox'
      )

      return {
        success: false,
        error: errorMessage,
      }
    }
  }

  /**
   * Get available email connections for sending (personal + shared)
   */
  async getAvailableConnections(tenantId: string, userId?: string): Promise<InboxEmailConnection[]> {
    const connections = await prisma.emailConnection.findMany({
      where: {
        tenantId,
        status: 'active',
        ...(userId
          ? {
              OR: [
                { userId: null }, // Shared connections
                { userId: userId }, // User's personal connections
              ],
            }
          : {}),
      },
      select: {
        id: true,
        emailAddress: true,
        name: true,
        provider: true,
        isDefault: true,
        userId: true,
      },
      orderBy: [
        { userId: 'desc' }, // Personal first
        { isDefault: 'desc' },
        { createdAt: 'asc' },
      ],
    })

    return connections.map((conn) => ({
      id: conn.id,
      emailAddress: conn.emailAddress,
      name: conn.name,
      provider: conn.provider,
      isDefault: conn.isDefault,
    }))
  }

  /**
   * Get the default email connection for a tenant
   */
  async getDefaultConnection(tenantId: string): Promise<InboxEmailConnection | null> {
    const connection = await prisma.emailConnection.findFirst({
      where: {
        tenantId,
        status: 'active',
        isDefault: true,
      },
      select: {
        id: true,
        emailAddress: true,
        name: true,
        provider: true,
        isDefault: true,
      },
    })

    if (connection) {
      return connection
    }

    // Fallback to any active connection
    return prisma.emailConnection.findFirst({
      where: {
        tenantId,
        status: 'active',
      },
      select: {
        id: true,
        emailAddress: true,
        name: true,
        provider: true,
        isDefault: true,
      },
    })
  }

  /**
   * Convert HTML content to plain text
   */
  private htmlToPlainText(html: string): string {
    return html
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n\n')
      .replace(/<\/div>/gi, '\n')
      .replace(/<\/li>/gi, '\n')
      .replace(/<li>/gi, '• ')
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  }
}

export const inboxEmailBridge = new InboxEmailBridge()
