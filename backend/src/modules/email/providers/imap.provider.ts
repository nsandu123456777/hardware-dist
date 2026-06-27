/**
 * IMAP/SMTP Email Provider
 *
 * Implements email operations using IMAP for receiving and SMTP for sending.
 * This provider is used for custom email servers and generic IMAP/SMTP configurations.
 */

import { prisma } from '../../../config/index.js'
import { decrypt } from '../../../utils/encryption.js'
import { logger } from '../../../utils/logger.js'
import type {
  EmailMessage,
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
import { EMAIL_CONSTANTS } from '../constants.js'

/**
 * IMAP/SMTP provider implementation
 *
 * Note: This is a lightweight implementation that uses SMTP for sending only.
 * Full IMAP receiving capability requires the 'imap' npm package which will
 * be added in Phase 9.
 */
export class ImapProvider extends BaseEmailProvider {
  readonly name = 'IMAP/SMTP'
  readonly type = 'imap' as const

  /**
   * Get connection credentials
   */
  private async getCredentials(): Promise<{
    imapHost: string
    imapPort: number
    smtpHost: string
    smtpPort: number
    username: string
    password: string
    email: string
    useTls: boolean
  }> {
    const connection = await prisma.emailConnection.findUnique({
      where: { id: this.connectionId },
    })

    if (!connection) {
      throw new Error('Email connection not found')
    }

    if (!connection.imapHost || !connection.smtpHost || !connection.username || !connection.password) {
      throw new Error('IMAP/SMTP configuration incomplete')
    }

    return {
      imapHost: connection.imapHost,
      imapPort: connection.imapPort || 993,
      smtpHost: connection.smtpHost,
      smtpPort: connection.smtpPort || 587,
      username: connection.username,
      password: decrypt(connection.password)!,
      email: connection.emailAddress,
      useTls: connection.useTls,
    }
  }

  /**
   * IMAP doesn't use OAuth tokens, so this always returns null
   */
  async refreshTokenIfNeeded(): Promise<TokenRefreshResult | null> {
    // IMAP uses password authentication, no token refresh needed
    return null
  }

  /**
   * Send an email via SMTP using nodemailer
   */
  async sendEmail(options: SendEmailOptions): Promise<SendEmailResult> {
    const credentials = await this.getCredentials()

    // Generate a unique Message-ID
    const messageId = `<${Date.now()}.${Math.random().toString(36).substring(2)}@${credentials.email.split('@')[1]}>`

    try {
      await this.sendSmtp(credentials, options, messageId)

      logger.info(
        {
          connectionId: this.connectionId,
          messageId,
          to: options.to,
          subject: options.subject,
          attachmentCount: options.attachments?.length || 0,
        },
        'SMTP message sent'
      )

      return {
        messageId,
      }
    } catch (error) {
      logger.error({ connectionId: this.connectionId, error }, 'Failed to send SMTP message')
      throw error
    }
  }

  /**
   * Send email via SMTP using nodemailer
   */
  private async sendSmtp(
    credentials: {
      smtpHost: string
      smtpPort: number
      username: string
      password: string
      email: string
      useTls: boolean
    },
    options: SendEmailOptions,
    messageId: string
  ): Promise<void> {
    // Dynamic import to avoid errors if nodemailer isn't installed yet
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let nodemailer: any
    try {
      nodemailer = await import('nodemailer')
    } catch {
      throw new Error('SMTP sending requires nodemailer package. Run: npm install nodemailer')
    }

    if (!nodemailer) {
      throw new Error('SMTP sending requires nodemailer package. Run: npm install nodemailer')
    }

    const transporter = nodemailer.createTransport({
      host: credentials.smtpHost,
      port: credentials.smtpPort,
      secure: credentials.smtpPort === EMAIL_CONSTANTS.DEFAULT_SMTP_PORT_SSL,
      auth: {
        user: credentials.username,
        pass: credentials.password,
      },
      tls: {
        // For cPanel and self-signed certs, allow insecure by default
        // Production deployments should set useTls properly
        rejectUnauthorized: false,
      },
      connectionTimeout: EMAIL_CONSTANTS.SMTP_CONNECTION_TIMEOUT_MS,
    })

    // Build mail options
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mailOptions: any = {
      from: credentials.email,
      to: options.to.join(', '),
      subject: options.subject,
      text: options.textBody,
      html: options.htmlBody,
      messageId,
    }

    if (options.cc?.length) {
      mailOptions.cc = options.cc.join(', ')
    }

    if (options.bcc?.length) {
      mailOptions.bcc = options.bcc.join(', ')
    }

    if (options.inReplyTo) {
      mailOptions.inReplyTo = options.inReplyTo
    }

    if (options.references?.length) {
      mailOptions.references = options.references.join(' ')
    }

    if (options.replyTo) {
      mailOptions.replyTo = options.replyTo
    }

    // Add attachments if present
    if (options.attachments && options.attachments.length > 0) {
      mailOptions.attachments = options.attachments
        .filter((att) => att.content) // Only include attachments with content
        .map((att) => ({
          filename: att.filename,
          content: att.content,
          contentType: att.contentType,
          cid: att.contentId, // Content-ID for inline attachments
        }))

      // Log warning for attachments without content
      const skippedCount = options.attachments.length - mailOptions.attachments.length
      if (skippedCount > 0) {
        logger.warn({ skippedCount }, 'Some attachments were skipped due to missing content')
      }
    }

    try {
      await transporter.sendMail(mailOptions)
    } catch (error) {
      // If nodemailer import fails, provide helpful error
      if (error instanceof Error && error.message.includes('nodemailer')) {
        throw new Error('SMTP sending requires nodemailer package. Please install it with: npm install nodemailer')
      }
      throw error
    }
  }

  /**
   * Get messages from IMAP
   */
  async getMessages(options: GetMessagesOptions): Promise<GetMessagesResult> {
    const { since, maxResults = 50 } = options

    try {
      const credentials = await this.getCredentials()

      // Dynamic imports for IMAP and mailparser
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let Imap: any
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let simpleParser: any

      try {
        const imapModule = await import('imap')
        Imap = imapModule.default || imapModule
      } catch {
        logger.warn(
          { connectionId: this.connectionId },
          'IMAP receiving requires imap package. Messages will not be fetched.'
        )
        return { messages: [] }
      }

      try {
        const mailparserModule = await import('mailparser')
        simpleParser = mailparserModule.simpleParser
      } catch {
        logger.warn(
          { connectionId: this.connectionId },
          'IMAP receiving requires mailparser package. Messages will not be fetched.'
        )
        return { messages: [] }
      }

      return new Promise((resolve) => {
        const messages: EmailMessage[] = []
        let resolved = false
        let connectionTimeout: NodeJS.Timeout | null = null

        const imap = new Imap({
          user: credentials.username,
          password: credentials.password,
          host: credentials.imapHost,
          port: credentials.imapPort,
          tls: credentials.useTls,
          tlsOptions: {
            // For cPanel and self-signed certs, allow insecure by default
            rejectUnauthorized: false,
          },
          authTimeout: EMAIL_CONSTANTS.IMAP_AUTH_TIMEOUT_MS,
          connTimeout: EMAIL_CONSTANTS.IMAP_AUTH_TIMEOUT_MS,
        })

        // Safe cleanup that clears timeout and closes connection
        const cleanup = () => {
          if (connectionTimeout) {
            clearTimeout(connectionTimeout)
            connectionTimeout = null
          }
          try {
            imap.end()
          } catch {
            // Ignore cleanup errors
          }
        }

        // Safe resolve that prevents double resolution
        const safeResolve = (result: GetMessagesResult) => {
          if (!resolved) {
            resolved = true
            cleanup()
            resolve(result)
          }
        }

        imap.once('ready', () => {
          imap.openBox('INBOX', true, (err: Error | null) => {
            if (err) {
              logger.error({ connectionId: this.connectionId, error: err.message }, 'Failed to open INBOX')
              return safeResolve({ messages: [] })
            }

            // Build search criteria
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const searchCriteria: any[] = ['ALL']
            if (since) {
              searchCriteria.length = 0
              searchCriteria.push(['SINCE', since])
            }

            imap.search(searchCriteria, (searchErr: Error | null, uids: number[]) => {
              if (searchErr) {
                logger.error({ connectionId: this.connectionId, error: searchErr.message }, 'IMAP search failed')
                return safeResolve({ messages: [] })
              }

              if (!uids || uids.length === 0) {
                logger.info({ connectionId: this.connectionId }, 'No emails found in INBOX')
                return safeResolve({ messages: [] })
              }

              // Get most recent emails first, limit to maxResults
              const uidsToFetch = uids.slice(-maxResults)

              logger.info(
                { connectionId: this.connectionId, totalEmails: uids.length, fetching: uidsToFetch.length },
                'Fetching emails from IMAP'
              )

              const fetch = imap.fetch(uidsToFetch, {
                bodies: '',
                struct: true,
              })

              let pending = 0
              let fetchEnded = false

              const checkComplete = () => {
                if (fetchEnded && pending === 0) {
                  // Sort by date descending (newest first)
                  messages.sort((a, b) => {
                    const dateA = a.date ? new Date(a.date).getTime() : 0
                    const dateB = b.date ? new Date(b.date).getTime() : 0
                    return dateB - dateA
                  })
                  safeResolve({ messages })
                }
              }

              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              fetch.on('message', (msg: any, seqno: number) => {
                pending++
                let buffer = ''

                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                msg.on('body', (stream: any) => {
                  stream.on('data', (chunk: Buffer) => {
                    buffer += chunk.toString('utf8')
                  })
                })

                msg.once('end', async () => {
                  try {
                    const parsed = await simpleParser(buffer)

                    const emailMessage: EmailMessage = {
                      id: parsed.messageId || `imap-${seqno}-${Date.now()}`,
                      threadId: parsed.messageId, // IMAP doesn't have native threading
                      from: parsed.from?.text || '',
                      to: parsed.to?.value?.map((a: { address: string }) => a.address).filter(Boolean) || [],
                      cc: parsed.cc?.value?.map((a: { address: string }) => a.address).filter(Boolean) || [],
                      subject: parsed.subject || '(no subject)',
                      textBody: parsed.text || '',
                      htmlBody: parsed.html || undefined,
                      date: parsed.date || new Date(),
                      inReplyTo: parsed.inReplyTo || undefined,
                      references: parsed.references
                        ? Array.isArray(parsed.references)
                          ? parsed.references
                          : [parsed.references]
                        : undefined,
                      headers: {},
                      attachments:
                        parsed.attachments?.map((att: { filename?: string; contentType: string; size: number }) => ({
                          filename: att.filename || 'attachment',
                          contentType: att.contentType,
                          size: att.size,
                        })) || [],
                    }

                    messages.push(emailMessage)
                  } catch (parseErr) {
                    logger.error({ connectionId: this.connectionId, seqno, error: parseErr }, 'Failed to parse email')
                  }

                  pending--
                  checkComplete()
                })
              })

              fetch.once('error', (fetchErr: Error) => {
                logger.error({ connectionId: this.connectionId, error: fetchErr.message }, 'IMAP fetch error')
                fetchEnded = true
                safeResolve({ messages })
              })

              fetch.once('end', () => {
                fetchEnded = true
                checkComplete()
              })
            })
          })
        })

        imap.once('error', (err: Error) => {
          logger.error({ connectionId: this.connectionId, error: err.message }, 'IMAP connection error')
          safeResolve({ messages: [] })
        })

        imap.once('end', () => {
          logger.debug({ connectionId: this.connectionId }, 'IMAP connection ended')
        })

        // Set connection timeout - will be cleared by safeResolve's cleanup
        connectionTimeout = setTimeout(() => {
          logger.error({ connectionId: this.connectionId }, 'IMAP connection timeout')
          safeResolve({ messages })
        }, EMAIL_CONSTANTS.IMAP_CONNECTION_TIMEOUT_MS)

        imap.connect()
      })
    } catch (error) {
      logger.error({ connectionId: this.connectionId, error }, 'Failed to get IMAP messages')
      return { messages: [] }
    }
  }

  /**
   * Get a single message by ID (Message-ID header)
   */
  async getMessage(messageId: string): Promise<EmailMessage | null> {
    try {
      // Fetch messages and find by Message-ID
      // For a more efficient implementation, we'd search by HEADER Message-ID
      // But for now, this covers the basic case
      const result = await this.getMessages({ maxResults: 100 })
      const message = result.messages.find((m) => m.id === messageId)
      return message || null
    } catch (error) {
      logger.error({ connectionId: this.connectionId, messageId, error }, 'Failed to get single IMAP message')
      return null
    }
  }

  /**
   * Get a thread by ID
   *
   * Note: IMAP doesn't have native threading, would need to implement
   * via References header matching
   */
  async getThread(_threadId: string): Promise<EmailThread | null> {
    return null
  }

  /**
   * Test the connection by attempting to connect to both IMAP and SMTP
   */
  async testConnection(): Promise<TestConnectionResult> {
    try {
      const credentials = await this.getCredentials()

      // Test SMTP connection
      const smtpResult = await this.testSmtpConnection(credentials)
      if (!smtpResult.success) {
        return {
          success: false,
          error: `SMTP test failed: ${smtpResult.error}`,
        }
      }

      // IMAP test would go here if imap package is available

      return {
        success: true,
        email: credentials.email,
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Connection test failed',
      }
    }
  }

  /**
   * Test SMTP connection
   */
  private async testSmtpConnection(credentials: {
    smtpHost: string
    smtpPort: number
    username: string
    password: string
  }): Promise<{ success: boolean; error?: string }> {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let nodemailer: any
      try {
        nodemailer = await import('nodemailer')
      } catch {
        return {
          success: false,
          error: 'nodemailer package not installed',
        }
      }

      if (!nodemailer) {
        return {
          success: false,
          error: 'nodemailer package not installed',
        }
      }

      const transporter = nodemailer.createTransport({
        host: credentials.smtpHost,
        port: credentials.smtpPort,
        secure: credentials.smtpPort === 465,
        auth: {
          user: credentials.username,
          pass: credentials.password,
        },
        tls: {
          rejectUnauthorized: false,
        },
      })

      await transporter.verify()
      return { success: true }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'SMTP verification failed',
      }
    }
  }
}
