/**
 * Email Provider Types
 *
 * Common interfaces and types used across all email providers.
 */

/**
 * Email message structure
 */
export interface EmailMessage {
  id?: string
  threadId?: string
  from: string
  to: string[]
  cc?: string[]
  bcc?: string[]
  subject: string
  textBody?: string
  htmlBody?: string
  attachments?: EmailAttachment[]
  headers?: Record<string, string>
  inReplyTo?: string
  references?: string[]
  date?: Date
}

/**
 * Email attachment
 */
export interface EmailAttachment {
  filename: string
  contentType: string
  size: number
  content?: Buffer
  contentId?: string
  url?: string
}

/**
 * Email thread (conversation)
 */
export interface EmailThread {
  id: string
  messages: EmailMessage[]
  subject: string
  participants: string[]
  lastMessageAt: Date
}

/**
 * Options for sending an email
 */
export interface SendEmailOptions {
  to: string[]
  cc?: string[]
  bcc?: string[]
  subject: string
  textBody?: string
  htmlBody?: string
  attachments?: EmailAttachment[]
  replyTo?: string
  inReplyTo?: string
  references?: string[]
}

/**
 * Result of sending an email
 */
export interface SendEmailResult {
  messageId: string
  threadId?: string
}

/**
 * Options for fetching messages
 */
export interface GetMessagesOptions {
  since?: Date
  maxResults?: number
  pageToken?: string
  folder?: string
}

/**
 * Result of fetching messages
 */
export interface GetMessagesResult {
  messages: EmailMessage[]
  nextPageToken?: string
}

/**
 * Result of testing a connection
 */
export interface TestConnectionResult {
  success: boolean
  email?: string
  error?: string
}

/**
 * Token refresh result
 */
export interface TokenRefreshResult {
  accessToken: string
  expiresAt: Date
  refreshToken?: string
}

/**
 * Email provider interface
 *
 * All email providers must implement this interface.
 */
export interface IEmailProvider {
  /**
   * Provider name
   */
  readonly name: string

  /**
   * Provider type
   */
  readonly type: 'gmail' | 'outlook' | 'imap'

  /**
   * Refresh OAuth token if needed
   * Returns null if token is still valid
   */
  refreshTokenIfNeeded(): Promise<TokenRefreshResult | null>

  /**
   * Send an email
   */
  sendEmail(options: SendEmailOptions): Promise<SendEmailResult>

  /**
   * Get messages from the mailbox
   */
  getMessages(options: GetMessagesOptions): Promise<GetMessagesResult>

  /**
   * Get a single message by ID
   */
  getMessage(messageId: string): Promise<EmailMessage | null>

  /**
   * Get a thread by ID
   */
  getThread(threadId: string): Promise<EmailThread | null>

  /**
   * Test the connection
   */
  testConnection(): Promise<TestConnectionResult>
}

/**
 * Base class for email providers
 */
export abstract class BaseEmailProvider implements IEmailProvider {
  abstract readonly name: string
  abstract readonly type: 'gmail' | 'outlook' | 'imap'

  constructor(
    protected readonly connectionId: string,
    protected readonly tenantId: string
  ) {}

  abstract refreshTokenIfNeeded(): Promise<TokenRefreshResult | null>
  abstract sendEmail(options: SendEmailOptions): Promise<SendEmailResult>
  abstract getMessages(options: GetMessagesOptions): Promise<GetMessagesResult>
  abstract getMessage(messageId: string): Promise<EmailMessage | null>
  abstract getThread(threadId: string): Promise<EmailThread | null>
  abstract testConnection(): Promise<TestConnectionResult>
}

/**
 * Parse email address from "Name <email@example.com>" format
 */
export function parseEmailAddress(addressString: string): { name?: string; email: string } {
  const trimmed = addressString.trim()
  const match = trimmed.match(/^(.+?)\s*<([^>]+)>$/)
  if (match) {
    return { name: match[1].trim(), email: match[2].trim() }
  }
  return { email: trimmed }
}

/**
 * Format email address to "Name <email@example.com>" format
 */
export function formatEmailAddress(email: string, name?: string): string {
  if (name) {
    return `${name} <${email}>`
  }
  return email
}

/**
 * Extract email addresses from an array of address strings
 */
export function extractEmails(addresses: string[]): string[] {
  return addresses.map((addr) => parseEmailAddress(addr).email)
}
