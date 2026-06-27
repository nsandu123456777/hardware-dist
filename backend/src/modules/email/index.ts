/**
 * Email Module
 *
 * Exports all email-related services and types.
 */

// Core email service
export { emailService, EmailService } from './email.service.js'
export type {
  CreateEmailConnectionOptions,
  SendEmailWithConnectionOptions,
  SyncEmailsOptions,
  SyncEmailsResult,
} from './email.service.js'

// System email service
export { systemEmailService, SystemEmailService } from './system-email.service.js'
export type {
  EmailTemplateType,
  PasswordResetTemplateData,
  UserInvitationTemplateData,
  WelcomeTemplateData,
  EmailVerificationTemplateData,
  SendSystemEmailOptions,
} from './system-email.service.js'

// Email providers
export {
  getEmailProvider,
  getDefaultEmailProvider,
  getTenantEmailProviders,
  validateConnection,
  refreshExpiringTokens,
  GmailProvider,
  OutlookProvider,
  ImapProvider,
} from './providers/index.js'
export type {
  IEmailProvider,
  EmailMessage,
  EmailAttachment,
  EmailThread,
  SendEmailOptions,
  SendEmailResult,
  GetMessagesOptions,
  GetMessagesResult,
  TestConnectionResult,
  TokenRefreshResult,
} from './providers/index.js'
