/**
 * System Email Service
 *
 * Handles system-level emails such as:
 * - Password reset
 * - User invitations
 * - Notifications
 *
 * This service first attempts to use the tenant's configured email,
 * then falls back to the system SMTP configuration if no tenant email is available.
 */

import { prisma } from '../../config/index.js'
import { env, isSystemSmtpConfigured } from '../../config/env.js'
import { logger } from '../../utils/logger.js'
import { emailService } from './email.service.js'
import { getDefaultEmailProvider } from './providers/index.js'

/**
 * Email template types
 */
export type EmailTemplateType =
  | 'password_reset'
  | 'user_invitation'
  | 'welcome'
  | 'email_verification'
  | 'booking_confirmation'
  | 'booking_reminder'
  | 'booking_cancelled_guest'
  | 'booking_cancelled_host'
  | 'booking_rescheduled'
  | 'booking_reschedule_required'
  | 'test_drive_booked'
  | 'test_drive_cancelled'
  | 'test_drive_no_show'
  | 'test_drive_rescheduled'

/**
 * Template data types
 */
export interface PasswordResetTemplateData {
  userName: string
  resetLink: string
  expirationHours: number
}

export interface UserInvitationTemplateData {
  inviterName: string
  organizationName: string
  inviteLink: string
  roleName: string
  expirationDays: number
}

export interface WelcomeTemplateData {
  userName: string
  organizationName: string
  loginLink: string
}

export interface EmailVerificationTemplateData {
  userName: string
  verificationLink: string
  expirationHours: number
}

export interface BookingConfirmationTemplateData {
  guestName: string
  hostName: string
  meetingName: string
  meetingDate: string
  meetingTime: string
  meetingDuration: number
  meetingLocation: string
  meetingLink?: string
  organizationName: string
  timezone: string
  cancelUrl?: string
  rescheduleUrl?: string
}

export interface BookingReminderTemplateData {
  guestName: string
  hostName: string
  meetingName: string
  meetingDate: string
  meetingTime: string
  meetingDuration: number
  meetingLocation: string
  meetingLink?: string
  organizationName: string
  timezone: string
  cancelUrl: string
  rescheduleUrl: string
  reminderType: '24h' | '1h'
}

export interface BookingCancelledGuestTemplateData {
  guestName: string
  hostName: string
  meetingName: string
  meetingDate: string
  meetingTime: string
  organizationName: string
  timezone: string
}

export interface BookingCancelledHostTemplateData {
  hostName: string
  guestName: string
  guestEmail: string
  meetingName: string
  meetingDate: string
  meetingTime: string
  cancellationReason?: string
}

export interface BookingRescheduledTemplateData {
  guestName: string
  hostName: string
  meetingName: string
  oldMeetingDate: string
  oldMeetingTime: string
  newMeetingDate: string
  newMeetingTime: string
  meetingDuration: number
  meetingLocation: string
  meetingLink?: string
  organizationName: string
  timezone: string
  cancelUrl: string
  rescheduleUrl: string
}

export interface BookingRescheduleRequiredTemplateData {
  guestName: string
  hostName: string
  meetingName: string
  meetingDate: string
  meetingTime: string
  organizationName: string
  timezone: string
  rescheduleUrl: string
}

// Test Drive Templates
export interface TestDriveBookedTemplateData {
  guestName: string
  vehicleInfo: string
  dateTime: string
  branchName: string
  branchAddress: string
  branchPhone: string | null
  salesRepName: string | null
  salesRepEmail?: string
  cancelUrl: string | null
  rescheduleUrl: string | null
  dealershipName: string
}

export interface TestDriveCancelledTemplateData {
  guestName: string
  vehicleInfo: string
  dateTime: string
  branchName: string
  dealershipName: string
  cancellationReason?: string | null
  rebookUrl?: string
}

export interface TestDriveNoShowTemplateData {
  guestName: string
  vehicleInfo: string
  dateTime: string
  branchName: string
  dealershipName: string
  rebookUrl?: string
}

export interface TestDriveRescheduledTemplateData {
  guestName: string
  vehicleInfo: string
  newDateTime: string
  oldDateTime: string
  branchName: string
  branchAddress: string
  cancelUrl: string | null
  rescheduleUrl: string | null
  dealershipName: string
}

export type TemplateData =
  | PasswordResetTemplateData
  | UserInvitationTemplateData
  | WelcomeTemplateData
  | EmailVerificationTemplateData
  | BookingConfirmationTemplateData
  | BookingReminderTemplateData
  | BookingCancelledGuestTemplateData
  | BookingCancelledHostTemplateData
  | BookingRescheduledTemplateData
  | BookingRescheduleRequiredTemplateData
  | TestDriveBookedTemplateData
  | TestDriveCancelledTemplateData
  | TestDriveNoShowTemplateData
  | TestDriveRescheduledTemplateData

/**
 * System email sending options
 */
export interface SendSystemEmailOptions {
  to: string
  tenantId?: string
  template: EmailTemplateType
  data: TemplateData
}

/**
 * System Email Service
 */
export class SystemEmailService {
  private readonly frontendUrl: string

  constructor() {
    this.frontendUrl = env.FRONTEND_URL
  }

  /**
   * Send a system email
   *
   * Attempts to use tenant's email first, falls back to system SMTP
   */
  async send(options: SendSystemEmailOptions): Promise<{
    success: boolean
    messageId?: string
    provider: 'tenant' | 'system'
    error?: string
  }> {
    const { to, tenantId, template, data } = options

    // Generate email content from template
    const { subject, htmlBody, textBody } = this.renderTemplate(template, data)

    // Try tenant email first if tenantId provided
    if (tenantId) {
      try {
        const defaultProvider = await getDefaultEmailProvider(tenantId)

        if (defaultProvider) {
          // Get tenant user ID for logging (use system user ID placeholder)
          const result = await emailService.sendEmail({
            tenantId,
            userId: 'system',
            to: [to],
            subject,
            htmlBody,
            textBody,
          })

          logger.info(
            { template, to, tenantId, messageId: result.messageId },
            'System email sent via tenant connection'
          )

          return {
            success: true,
            messageId: result.messageId,
            provider: 'tenant',
          }
        }
      } catch (error) {
        logger.warn(
          { template, to, tenantId, error },
          'Failed to send system email via tenant, falling back to system SMTP'
        )
      }
    }

    // Fall back to system SMTP
    return this.sendViaSystemSmtp(to, subject, htmlBody, textBody, template)
  }

  /**
   * Send email via system SMTP configuration
   */
  private async sendViaSystemSmtp(
    to: string,
    subject: string,
    htmlBody: string,
    textBody: string,
    template: EmailTemplateType
  ): Promise<{
    success: boolean
    messageId?: string
    provider: 'tenant' | 'system'
    error?: string
  }> {
    // Check if system SMTP is configured
    if (!isSystemSmtpConfigured(env)) {
      logger.error({ template, to }, 'System SMTP not configured and no tenant email available')
      return {
        success: false,
        provider: 'system',
        error: 'Email service not configured. Please configure SMTP settings or contact administrator.',
      }
    }

    try {
      // Dynamic import nodemailer
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let nodemailer: any
      try {
        nodemailer = await import('nodemailer')
      } catch {
        logger.error('nodemailer package not installed')
        return {
          success: false,
          provider: 'system',
          error: 'Email service not available',
        }
      }

      const transporter = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT || 587,
        secure: env.SMTP_SECURE || false,
        auth: {
          user: env.SMTP_USER,
          pass: env.SMTP_PASS,
        },
      })

      const result = await transporter.sendMail({
        from: env.SMTP_FROM,
        to,
        subject,
        text: textBody,
        html: htmlBody,
      })

      logger.info({ template, to, messageId: result.messageId }, 'System email sent via system SMTP')

      return {
        success: true,
        messageId: result.messageId,
        provider: 'system',
      }
    } catch (error) {
      logger.error({ template, to, error }, 'Failed to send system email via SMTP')
      return {
        success: false,
        provider: 'system',
        error: error instanceof Error ? error.message : 'Failed to send email',
      }
    }
  }

  /**
   * Send password reset email
   */
  async sendPasswordReset(options: {
    to: string
    tenantId?: string
    userName: string
    resetToken: string
    expirationHours?: number
  }): Promise<{
    success: boolean
    messageId?: string
    error?: string
  }> {
    const resetLink = `${this.frontendUrl}/reset-password?token=${options.resetToken}`

    const result = await this.send({
      to: options.to,
      tenantId: options.tenantId,
      template: 'password_reset',
      data: {
        userName: options.userName,
        resetLink,
        expirationHours: options.expirationHours || 24,
      },
    })

    return {
      success: result.success,
      messageId: result.messageId,
      error: result.error,
    }
  }

  /**
   * Send user invitation email
   */
  async sendUserInvitation(options: {
    to: string
    tenantId: string
    inviterName: string
    organizationName: string
    inviteToken: string
    roleName: string
    expirationDays?: number
  }): Promise<{
    success: boolean
    messageId?: string
    error?: string
  }> {
    const inviteLink = `${this.frontendUrl}/accept-invite?token=${options.inviteToken}`

    const result = await this.send({
      to: options.to,
      tenantId: options.tenantId,
      template: 'user_invitation',
      data: {
        inviterName: options.inviterName,
        organizationName: options.organizationName,
        inviteLink,
        roleName: options.roleName,
        expirationDays: options.expirationDays || 7,
      },
    })

    return {
      success: result.success,
      messageId: result.messageId,
      error: result.error,
    }
  }

  /**
   * Send welcome email
   */
  async sendWelcome(options: { to: string; tenantId?: string; userName: string; organizationName: string }): Promise<{
    success: boolean
    messageId?: string
    error?: string
  }> {
    const loginLink = `${this.frontendUrl}/login`

    const result = await this.send({
      to: options.to,
      tenantId: options.tenantId,
      template: 'welcome',
      data: {
        userName: options.userName,
        organizationName: options.organizationName,
        loginLink,
      },
    })

    return {
      success: result.success,
      messageId: result.messageId,
      error: result.error,
    }
  }

  /**
   * Send email verification
   */
  async sendEmailVerification(options: {
    to: string
    tenantId?: string
    userName: string
    verificationToken: string
    expirationHours?: number
  }): Promise<{
    success: boolean
    messageId?: string
    error?: string
  }> {
    const verificationLink = `${this.frontendUrl}/verify-email?token=${options.verificationToken}`

    const result = await this.send({
      to: options.to,
      tenantId: options.tenantId,
      template: 'email_verification',
      data: {
        userName: options.userName,
        verificationLink,
        expirationHours: options.expirationHours || 24,
      },
    })

    return {
      success: result.success,
      messageId: result.messageId,
      error: result.error,
    }
  }

  /**
   * Render an email template
   */
  private renderTemplate(
    template: EmailTemplateType,
    data: TemplateData
  ): {
    subject: string
    htmlBody: string
    textBody: string
  } {
    switch (template) {
      case 'password_reset':
        return this.renderPasswordResetTemplate(data as PasswordResetTemplateData)
      case 'user_invitation':
        return this.renderUserInvitationTemplate(data as UserInvitationTemplateData)
      case 'welcome':
        return this.renderWelcomeTemplate(data as WelcomeTemplateData)
      case 'email_verification':
        return this.renderEmailVerificationTemplate(data as EmailVerificationTemplateData)
      case 'booking_confirmation':
        return this.renderBookingConfirmationTemplate(data as BookingConfirmationTemplateData)
      case 'booking_reminder':
        return this.renderBookingReminderTemplate(data as BookingReminderTemplateData)
      case 'booking_cancelled_guest':
        return this.renderBookingCancelledGuestTemplate(data as BookingCancelledGuestTemplateData)
      case 'booking_cancelled_host':
        return this.renderBookingCancelledHostTemplate(data as BookingCancelledHostTemplateData)
      case 'booking_rescheduled':
        return this.renderBookingRescheduledTemplate(data as BookingRescheduledTemplateData)
      case 'booking_reschedule_required':
        return this.renderRescheduleRequiredTemplate(data as BookingRescheduleRequiredTemplateData)
      case 'test_drive_booked':
        return this.renderTestDriveBookedTemplate(data as TestDriveBookedTemplateData)
      case 'test_drive_cancelled':
        return this.renderTestDriveCancelledTemplate(data as TestDriveCancelledTemplateData)
      case 'test_drive_no_show':
        return this.renderTestDriveNoShowTemplate(data as TestDriveNoShowTemplateData)
      case 'test_drive_rescheduled':
        return this.renderTestDriveRescheduledTemplate(data as TestDriveRescheduledTemplateData)
      default:
        throw new Error(`Unknown email template: ${template}`)
    }
  }

  /**
   * Render password reset template
   */
  private renderPasswordResetTemplate(data: PasswordResetTemplateData): {
    subject: string
    htmlBody: string
    textBody: string
  } {
    const subject = 'Reset Your Password'

    const htmlBody = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Reset Your Password</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f4f4f5;">
  <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
    <tr>
      <td style="background-color: #ffffff; border-radius: 8px; padding: 40px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
        <h1 style="margin: 0 0 24px; font-size: 24px; font-weight: 600; color: #18181b;">Reset Your Password</h1>
        <p style="margin: 0 0 16px; font-size: 16px; line-height: 24px; color: #3f3f46;">
          Hi ${this.escapeHtml(data.userName)},
        </p>
        <p style="margin: 0 0 24px; font-size: 16px; line-height: 24px; color: #3f3f46;">
          We received a request to reset your password. Click the button below to create a new password:
        </p>
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 0 0 24px;">
          <tr>
            <td style="border-radius: 6px; background-color: #2563eb;">
              <a href="${this.escapeHtml(data.resetLink)}" target="_blank" style="display: inline-block; padding: 12px 24px; font-size: 16px; font-weight: 500; color: #ffffff; text-decoration: none;">
                Reset Password
              </a>
            </td>
          </tr>
        </table>
        <p style="margin: 0 0 16px; font-size: 14px; line-height: 20px; color: #71717a;">
          This link will expire in ${data.expirationHours} hours. If you didn't request a password reset, you can safely ignore this email.
        </p>
        <p style="margin: 0; font-size: 14px; line-height: 20px; color: #71717a;">
          If the button doesn't work, copy and paste this link into your browser:<br>
          <a href="${this.escapeHtml(data.resetLink)}" style="color: #2563eb; word-break: break-all;">${this.escapeHtml(data.resetLink)}</a>
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`

    const textBody = `Hi ${data.userName},

We received a request to reset your password. Click the link below to create a new password:

${data.resetLink}

This link will expire in ${data.expirationHours} hours. If you didn't request a password reset, you can safely ignore this email.`

    return { subject, htmlBody, textBody }
  }

  /**
   * Render user invitation template
   */
  private renderUserInvitationTemplate(data: UserInvitationTemplateData): {
    subject: string
    htmlBody: string
    textBody: string
  } {
    const subject = `You've been invited to join ${data.organizationName}`

    const htmlBody = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>You've Been Invited</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f4f4f5;">
  <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
    <tr>
      <td style="background-color: #ffffff; border-radius: 8px; padding: 40px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
        <h1 style="margin: 0 0 24px; font-size: 24px; font-weight: 600; color: #18181b;">You've Been Invited!</h1>
        <p style="margin: 0 0 16px; font-size: 16px; line-height: 24px; color: #3f3f46;">
          ${this.escapeHtml(data.inviterName)} has invited you to join <strong>${this.escapeHtml(data.organizationName)}</strong> as a <strong>${this.escapeHtml(data.roleName)}</strong>.
        </p>
        <p style="margin: 0 0 24px; font-size: 16px; line-height: 24px; color: #3f3f46;">
          Click the button below to accept the invitation and set up your account:
        </p>
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 0 0 24px;">
          <tr>
            <td style="border-radius: 6px; background-color: #2563eb;">
              <a href="${this.escapeHtml(data.inviteLink)}" target="_blank" style="display: inline-block; padding: 12px 24px; font-size: 16px; font-weight: 500; color: #ffffff; text-decoration: none;">
                Accept Invitation
              </a>
            </td>
          </tr>
        </table>
        <p style="margin: 0 0 16px; font-size: 14px; line-height: 20px; color: #71717a;">
          This invitation will expire in ${data.expirationDays} days.
        </p>
        <p style="margin: 0; font-size: 14px; line-height: 20px; color: #71717a;">
          If the button doesn't work, copy and paste this link into your browser:<br>
          <a href="${this.escapeHtml(data.inviteLink)}" style="color: #2563eb; word-break: break-all;">${this.escapeHtml(data.inviteLink)}</a>
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`

    const textBody = `You've been invited to join ${data.organizationName}!

${data.inviterName} has invited you to join ${data.organizationName} as a ${data.roleName}.

Click the link below to accept the invitation and set up your account:

${data.inviteLink}

This invitation will expire in ${data.expirationDays} days.`

    return { subject, htmlBody, textBody }
  }

  /**
   * Render welcome template
   */
  private renderWelcomeTemplate(data: WelcomeTemplateData): {
    subject: string
    htmlBody: string
    textBody: string
  } {
    const subject = `Welcome to ${data.organizationName}!`

    const htmlBody = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Welcome!</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f4f4f5;">
  <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
    <tr>
      <td style="background-color: #ffffff; border-radius: 8px; padding: 40px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
        <h1 style="margin: 0 0 24px; font-size: 24px; font-weight: 600; color: #18181b;">Welcome to ${this.escapeHtml(data.organizationName)}!</h1>
        <p style="margin: 0 0 16px; font-size: 16px; line-height: 24px; color: #3f3f46;">
          Hi ${this.escapeHtml(data.userName)},
        </p>
        <p style="margin: 0 0 24px; font-size: 16px; line-height: 24px; color: #3f3f46;">
          Your account has been successfully created. You can now log in and start using the platform.
        </p>
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 0 0 24px;">
          <tr>
            <td style="border-radius: 6px; background-color: #2563eb;">
              <a href="${this.escapeHtml(data.loginLink)}" target="_blank" style="display: inline-block; padding: 12px 24px; font-size: 16px; font-weight: 500; color: #ffffff; text-decoration: none;">
                Log In Now
              </a>
            </td>
          </tr>
        </table>
        <p style="margin: 0; font-size: 14px; line-height: 20px; color: #71717a;">
          If you have any questions, please don't hesitate to reach out to our support team.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`

    const textBody = `Welcome to ${data.organizationName}!

Hi ${data.userName},

Your account has been successfully created. You can now log in and start using the platform.

Log in here: ${data.loginLink}

If you have any questions, please don't hesitate to reach out to our support team.`

    return { subject, htmlBody, textBody }
  }

  /**
   * Render email verification template
   */
  private renderEmailVerificationTemplate(data: EmailVerificationTemplateData): {
    subject: string
    htmlBody: string
    textBody: string
  } {
    const subject = 'Verify Your Email Address'

    const htmlBody = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Verify Your Email</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f4f4f5;">
  <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
    <tr>
      <td style="background-color: #ffffff; border-radius: 8px; padding: 40px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
        <h1 style="margin: 0 0 24px; font-size: 24px; font-weight: 600; color: #18181b;">Verify Your Email</h1>
        <p style="margin: 0 0 16px; font-size: 16px; line-height: 24px; color: #3f3f46;">
          Hi ${this.escapeHtml(data.userName)},
        </p>
        <p style="margin: 0 0 24px; font-size: 16px; line-height: 24px; color: #3f3f46;">
          Please verify your email address by clicking the button below:
        </p>
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 0 0 24px;">
          <tr>
            <td style="border-radius: 6px; background-color: #2563eb;">
              <a href="${this.escapeHtml(data.verificationLink)}" target="_blank" style="display: inline-block; padding: 12px 24px; font-size: 16px; font-weight: 500; color: #ffffff; text-decoration: none;">
                Verify Email
              </a>
            </td>
          </tr>
        </table>
        <p style="margin: 0 0 16px; font-size: 14px; line-height: 20px; color: #71717a;">
          This link will expire in ${data.expirationHours} hours.
        </p>
        <p style="margin: 0; font-size: 14px; line-height: 20px; color: #71717a;">
          If the button doesn't work, copy and paste this link into your browser:<br>
          <a href="${this.escapeHtml(data.verificationLink)}" style="color: #2563eb; word-break: break-all;">${this.escapeHtml(data.verificationLink)}</a>
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`

    const textBody = `Hi ${data.userName},

Please verify your email address by clicking the link below:

${data.verificationLink}

This link will expire in ${data.expirationHours} hours.`

    return { subject, htmlBody, textBody }
  }

  /**
   * Send booking confirmation email to guest
   */
  async sendBookingConfirmation(options: {
    to: string
    tenantId: string
    guestName: string
    hostName: string
    meetingName: string
    meetingDate: string
    meetingTime: string
    meetingDuration: number
    meetingLocation: string
    meetingLink?: string
    organizationName: string
    timezone: string
    cancelUrl?: string
    rescheduleUrl?: string
  }): Promise<{
    success: boolean
    messageId?: string
    error?: string
  }> {
    const result = await this.send({
      to: options.to,
      tenantId: options.tenantId,
      template: 'booking_confirmation',
      data: {
        guestName: options.guestName,
        hostName: options.hostName,
        meetingName: options.meetingName,
        meetingDate: options.meetingDate,
        meetingTime: options.meetingTime,
        meetingDuration: options.meetingDuration,
        meetingLocation: options.meetingLocation,
        meetingLink: options.meetingLink,
        organizationName: options.organizationName,
        timezone: options.timezone,
        cancelUrl: options.cancelUrl,
        rescheduleUrl: options.rescheduleUrl,
      },
    })

    return {
      success: result.success,
      messageId: result.messageId,
      error: result.error,
    }
  }

  /**
   * Render booking confirmation template
   */
  private renderBookingConfirmationTemplate(data: BookingConfirmationTemplateData): {
    subject: string
    htmlBody: string
    textBody: string
  } {
    const subject = `Meeting Confirmed: ${data.meetingName} with ${data.hostName}`

    const locationSection = data.meetingLink
      ? `
        <p style="margin: 0 0 8px; font-size: 14px; line-height: 20px; color: #3f3f46;">
          <strong>Location:</strong> ${this.escapeHtml(data.meetingLocation)}
        </p>
        <p style="margin: 0 0 16px; font-size: 14px; line-height: 20px; color: #3f3f46;">
          <strong>Meeting Link:</strong> <a href="${this.escapeHtml(data.meetingLink)}" style="color: #2563eb;">${this.escapeHtml(data.meetingLink)}</a>
        </p>`
      : `
        <p style="margin: 0 0 16px; font-size: 14px; line-height: 20px; color: #3f3f46;">
          <strong>Location:</strong> ${this.escapeHtml(data.meetingLocation)}
        </p>`

    const htmlBody = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Meeting Confirmed</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f4f4f5;">
  <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
    <tr>
      <td style="background-color: #ffffff; border-radius: 8px; padding: 40px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
        <div style="text-align: center; margin-bottom: 24px;">
          <div style="display: inline-block; width: 48px; height: 48px; line-height: 48px; text-align: center; background-color: #dcfce7; border-radius: 50%;">
            <span style="font-size: 24px; line-height: 48px;">✓</span>
          </div>
        </div>
        <h1 style="margin: 0 0 24px; font-size: 24px; font-weight: 600; color: #18181b; text-align: center;">Meeting Confirmed!</h1>
        <p style="margin: 0 0 16px; font-size: 16px; line-height: 24px; color: #3f3f46;">
          Hi ${this.escapeHtml(data.guestName)},
        </p>
        <p style="margin: 0 0 24px; font-size: 16px; line-height: 24px; color: #3f3f46;">
          Your meeting with <strong>${this.escapeHtml(data.hostName)}</strong> at <strong>${this.escapeHtml(data.organizationName)}</strong> has been confirmed.
        </p>

        <div style="background-color: #f4f4f5; border-radius: 8px; padding: 20px; margin-bottom: 24px;">
          <h2 style="margin: 0 0 16px; font-size: 18px; font-weight: 600; color: #18181b;">${this.escapeHtml(data.meetingName)}</h2>
          <p style="margin: 0 0 8px; font-size: 14px; line-height: 20px; color: #3f3f46;">
            <strong>Date:</strong> ${this.escapeHtml(data.meetingDate)}
          </p>
          <p style="margin: 0 0 8px; font-size: 14px; line-height: 20px; color: #3f3f46;">
            <strong>Time:</strong> ${this.escapeHtml(data.meetingTime)} (${this.escapeHtml(data.timezone)})
          </p>
          <p style="margin: 0 0 8px; font-size: 14px; line-height: 20px; color: #3f3f46;">
            <strong>Duration:</strong> ${data.meetingDuration} minutes
          </p>
          ${locationSection}
        </div>

        ${
          data.cancelUrl && data.rescheduleUrl
            ? `
        <div style="text-align: center; margin-top: 24px; padding-top: 24px; border-top: 1px solid #e4e4e7;">
          <p style="margin: 0 0 12px; font-size: 14px; line-height: 20px; color: #71717a;">
            Need to make changes?
          </p>
          <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 0 auto;">
            <tr>
              <td style="padding: 0 8px;">
                <a href="${this.escapeHtml(data.rescheduleUrl)}" style="display: inline-block; padding: 8px 16px; font-size: 14px; color: #2563eb; text-decoration: none; border: 1px solid #2563eb; border-radius: 6px;">
                  Reschedule
                </a>
              </td>
              <td style="padding: 0 8px;">
                <a href="${this.escapeHtml(data.cancelUrl)}" style="display: inline-block; padding: 8px 16px; font-size: 14px; color: #71717a; text-decoration: none; border: 1px solid #d4d4d8; border-radius: 6px;">
                  Cancel
                </a>
              </td>
            </tr>
          </table>
        </div>
        `
            : `
        <p style="margin: 0; font-size: 14px; line-height: 20px; color: #71717a; text-align: center;">
          If you need to reschedule or cancel, please contact ${this.escapeHtml(data.hostName)} directly.
        </p>
        `
        }
      </td>
    </tr>
    <tr>
      <td style="padding: 24px; text-align: center;">
        <p style="margin: 0; font-size: 12px; color: #71717a;">
          Sent by ${this.escapeHtml(data.organizationName)}
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`

    const locationText = data.meetingLink
      ? `Location: ${data.meetingLocation}\nMeeting Link: ${data.meetingLink}`
      : `Location: ${data.meetingLocation}`

    const changesText =
      data.cancelUrl && data.rescheduleUrl
        ? `Need to make changes?
Reschedule: ${data.rescheduleUrl}
Cancel: ${data.cancelUrl}`
        : `If you need to reschedule or cancel, please contact ${data.hostName} directly.`

    const textBody = `Meeting Confirmed!

Hi ${data.guestName},

Your meeting with ${data.hostName} at ${data.organizationName} has been confirmed.

${data.meetingName}
---
Date: ${data.meetingDate}
Time: ${data.meetingTime} (${data.timezone})
Duration: ${data.meetingDuration} minutes
${locationText}

${changesText}

---
Sent by ${data.organizationName}`

    return { subject, htmlBody, textBody }
  }

  /**
   * Send booking reminder email to guest
   */
  async sendBookingReminder(options: {
    to: string
    tenantId: string
    guestName: string
    hostName: string
    meetingName: string
    meetingDate: string
    meetingTime: string
    meetingDuration: number
    meetingLocation: string
    meetingLink?: string
    organizationName: string
    timezone: string
    cancelUrl: string
    rescheduleUrl: string
    reminderType: '24h' | '1h'
  }): Promise<{
    success: boolean
    messageId?: string
    error?: string
  }> {
    const result = await this.send({
      to: options.to,
      tenantId: options.tenantId,
      template: 'booking_reminder',
      data: {
        guestName: options.guestName,
        hostName: options.hostName,
        meetingName: options.meetingName,
        meetingDate: options.meetingDate,
        meetingTime: options.meetingTime,
        meetingDuration: options.meetingDuration,
        meetingLocation: options.meetingLocation,
        meetingLink: options.meetingLink,
        organizationName: options.organizationName,
        timezone: options.timezone,
        cancelUrl: options.cancelUrl,
        rescheduleUrl: options.rescheduleUrl,
        reminderType: options.reminderType,
      },
    })

    return {
      success: result.success,
      messageId: result.messageId,
      error: result.error,
    }
  }

  /**
   * Send booking cancellation email to guest (confirming their cancellation)
   */
  async sendBookingCancelledGuest(options: {
    to: string
    tenantId: string
    guestName: string
    hostName: string
    meetingName: string
    meetingDate: string
    meetingTime: string
    organizationName: string
    timezone: string
  }): Promise<{
    success: boolean
    messageId?: string
    error?: string
  }> {
    const result = await this.send({
      to: options.to,
      tenantId: options.tenantId,
      template: 'booking_cancelled_guest',
      data: {
        guestName: options.guestName,
        hostName: options.hostName,
        meetingName: options.meetingName,
        meetingDate: options.meetingDate,
        meetingTime: options.meetingTime,
        organizationName: options.organizationName,
        timezone: options.timezone,
      },
    })

    return {
      success: result.success,
      messageId: result.messageId,
      error: result.error,
    }
  }

  /**
   * Send booking cancellation notification to host
   */
  async sendBookingCancelledHost(options: {
    to: string
    tenantId: string
    hostName: string
    guestName: string
    guestEmail: string
    meetingName: string
    meetingDate: string
    meetingTime: string
    cancellationReason?: string
  }): Promise<{
    success: boolean
    messageId?: string
    error?: string
  }> {
    const result = await this.send({
      to: options.to,
      tenantId: options.tenantId,
      template: 'booking_cancelled_host',
      data: {
        hostName: options.hostName,
        guestName: options.guestName,
        guestEmail: options.guestEmail,
        meetingName: options.meetingName,
        meetingDate: options.meetingDate,
        meetingTime: options.meetingTime,
        cancellationReason: options.cancellationReason,
      },
    })

    return {
      success: result.success,
      messageId: result.messageId,
      error: result.error,
    }
  }

  /**
   * Send booking rescheduled email to guest
   */
  async sendBookingRescheduled(options: {
    to: string
    tenantId: string
    guestName: string
    hostName: string
    meetingName: string
    oldMeetingDate: string
    oldMeetingTime: string
    newMeetingDate: string
    newMeetingTime: string
    meetingDuration: number
    meetingLocation: string
    meetingLink?: string
    organizationName: string
    timezone: string
    cancelUrl: string
    rescheduleUrl: string
  }): Promise<{
    success: boolean
    messageId?: string
    error?: string
  }> {
    const result = await this.send({
      to: options.to,
      tenantId: options.tenantId,
      template: 'booking_rescheduled',
      data: {
        guestName: options.guestName,
        hostName: options.hostName,
        meetingName: options.meetingName,
        oldMeetingDate: options.oldMeetingDate,
        oldMeetingTime: options.oldMeetingTime,
        newMeetingDate: options.newMeetingDate,
        newMeetingTime: options.newMeetingTime,
        meetingDuration: options.meetingDuration,
        meetingLocation: options.meetingLocation,
        meetingLink: options.meetingLink,
        organizationName: options.organizationName,
        timezone: options.timezone,
        cancelUrl: options.cancelUrl,
        rescheduleUrl: options.rescheduleUrl,
      },
    })

    return {
      success: result.success,
      messageId: result.messageId,
      error: result.error,
    }
  }

  /**
   * Send reschedule required email to guest
   * Used when host changes availability and existing bookings need to be rescheduled
   */
  async sendRescheduleRequired(options: {
    to: string
    tenantId: string
    guestName: string
    hostName: string
    meetingName: string
    meetingDate: string
    meetingTime: string
    organizationName: string
    timezone: string
    rescheduleUrl: string
  }): Promise<{
    success: boolean
    messageId?: string
    error?: string
  }> {
    const result = await this.send({
      to: options.to,
      tenantId: options.tenantId,
      template: 'booking_reschedule_required',
      data: {
        guestName: options.guestName,
        hostName: options.hostName,
        meetingName: options.meetingName,
        meetingDate: options.meetingDate,
        meetingTime: options.meetingTime,
        organizationName: options.organizationName,
        timezone: options.timezone,
        rescheduleUrl: options.rescheduleUrl,
      },
    })

    return {
      success: result.success,
      messageId: result.messageId,
      error: result.error,
    }
  }

  /**
   * Render booking reminder template
   */
  private renderBookingReminderTemplate(data: BookingReminderTemplateData): {
    subject: string
    htmlBody: string
    textBody: string
  } {
    const reminderText = data.reminderType === '24h' ? 'tomorrow' : 'in 1 hour'
    const subject = `Reminder: ${data.meetingName} with ${data.hostName} ${reminderText}`

    const locationSection = data.meetingLink
      ? `
        <p style="margin: 0 0 8px; font-size: 14px; line-height: 20px; color: #3f3f46;">
          <strong>Location:</strong> ${this.escapeHtml(data.meetingLocation)}
        </p>
        <p style="margin: 0 0 16px; font-size: 14px; line-height: 20px; color: #3f3f46;">
          <strong>Meeting Link:</strong> <a href="${this.escapeHtml(data.meetingLink)}" style="color: #2563eb;">${this.escapeHtml(data.meetingLink)}</a>
        </p>`
      : `
        <p style="margin: 0 0 16px; font-size: 14px; line-height: 20px; color: #3f3f46;">
          <strong>Location:</strong> ${this.escapeHtml(data.meetingLocation)}
        </p>`

    const joinButtonSection = data.meetingLink
      ? `
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 0 auto 24px;">
          <tr>
            <td style="border-radius: 6px; background-color: #2563eb;">
              <a href="${this.escapeHtml(data.meetingLink)}" target="_blank" style="display: inline-block; padding: 12px 24px; font-size: 16px; font-weight: 500; color: #ffffff; text-decoration: none;">
                Join Meeting
              </a>
            </td>
          </tr>
        </table>`
      : ''

    const htmlBody = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Meeting Reminder</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f4f4f5;">
  <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
    <tr>
      <td style="background-color: #ffffff; border-radius: 8px; padding: 40px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
        <div style="text-align: center; margin-bottom: 24px;">
          <div style="display: inline-block; width: 48px; height: 48px; line-height: 48px; text-align: center; background-color: #fef3c7; border-radius: 50%;">
            <span style="font-size: 24px; line-height: 48px;">⏰</span>
          </div>
        </div>
        <h1 style="margin: 0 0 24px; font-size: 24px; font-weight: 600; color: #18181b; text-align: center;">Meeting Reminder</h1>
        <p style="margin: 0 0 16px; font-size: 16px; line-height: 24px; color: #3f3f46;">
          Hi ${this.escapeHtml(data.guestName)},
        </p>
        <p style="margin: 0 0 24px; font-size: 16px; line-height: 24px; color: #3f3f46;">
          This is a reminder that your meeting with <strong>${this.escapeHtml(data.hostName)}</strong> is coming up <strong>${reminderText}</strong>.
        </p>

        <div style="background-color: #f4f4f5; border-radius: 8px; padding: 20px; margin-bottom: 24px;">
          <h2 style="margin: 0 0 16px; font-size: 18px; font-weight: 600; color: #18181b;">${this.escapeHtml(data.meetingName)}</h2>
          <p style="margin: 0 0 8px; font-size: 14px; line-height: 20px; color: #3f3f46;">
            <strong>Date:</strong> ${this.escapeHtml(data.meetingDate)}
          </p>
          <p style="margin: 0 0 8px; font-size: 14px; line-height: 20px; color: #3f3f46;">
            <strong>Time:</strong> ${this.escapeHtml(data.meetingTime)} (${this.escapeHtml(data.timezone)})
          </p>
          <p style="margin: 0 0 8px; font-size: 14px; line-height: 20px; color: #3f3f46;">
            <strong>Duration:</strong> ${data.meetingDuration} minutes
          </p>
          ${locationSection}
        </div>

        ${joinButtonSection}

        <div style="text-align: center; padding-top: 24px; border-top: 1px solid #e4e4e7;">
          <p style="margin: 0 0 12px; font-size: 14px; line-height: 20px; color: #71717a;">
            Need to make changes?
          </p>
          <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 0 auto;">
            <tr>
              <td style="padding: 0 8px;">
                <a href="${this.escapeHtml(data.rescheduleUrl)}" style="display: inline-block; padding: 8px 16px; font-size: 14px; color: #2563eb; text-decoration: none; border: 1px solid #2563eb; border-radius: 6px;">
                  Reschedule
                </a>
              </td>
              <td style="padding: 0 8px;">
                <a href="${this.escapeHtml(data.cancelUrl)}" style="display: inline-block; padding: 8px 16px; font-size: 14px; color: #71717a; text-decoration: none; border: 1px solid #d4d4d8; border-radius: 6px;">
                  Cancel
                </a>
              </td>
            </tr>
          </table>
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding: 24px; text-align: center;">
        <p style="margin: 0; font-size: 12px; color: #71717a;">
          Sent by ${this.escapeHtml(data.organizationName)}
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`

    const locationText = data.meetingLink
      ? `Location: ${data.meetingLocation}\nMeeting Link: ${data.meetingLink}`
      : `Location: ${data.meetingLocation}`

    const textBody = `Meeting Reminder

Hi ${data.guestName},

This is a reminder that your meeting with ${data.hostName} is coming up ${reminderText}.

${data.meetingName}
---
Date: ${data.meetingDate}
Time: ${data.meetingTime} (${data.timezone})
Duration: ${data.meetingDuration} minutes
${locationText}

Need to make changes?
Reschedule: ${data.rescheduleUrl}
Cancel: ${data.cancelUrl}

---
Sent by ${data.organizationName}`

    return { subject, htmlBody, textBody }
  }

  /**
   * Render booking cancelled (guest confirmation) template
   */
  private renderBookingCancelledGuestTemplate(data: BookingCancelledGuestTemplateData): {
    subject: string
    htmlBody: string
    textBody: string
  } {
    const subject = `Meeting Cancelled: ${data.meetingName}`

    const htmlBody = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Meeting Cancelled</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f4f4f5;">
  <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
    <tr>
      <td style="background-color: #ffffff; border-radius: 8px; padding: 40px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
        <div style="text-align: center; margin-bottom: 24px;">
          <div style="display: inline-block; width: 48px; height: 48px; line-height: 48px; text-align: center; background-color: #fee2e2; border-radius: 50%;">
            <span style="font-size: 24px; line-height: 48px;">✕</span>
          </div>
        </div>
        <h1 style="margin: 0 0 24px; font-size: 24px; font-weight: 600; color: #18181b; text-align: center;">Meeting Cancelled</h1>
        <p style="margin: 0 0 16px; font-size: 16px; line-height: 24px; color: #3f3f46;">
          Hi ${this.escapeHtml(data.guestName)},
        </p>
        <p style="margin: 0 0 24px; font-size: 16px; line-height: 24px; color: #3f3f46;">
          Your meeting with <strong>${this.escapeHtml(data.hostName)}</strong> has been cancelled.
        </p>

        <div style="background-color: #fef2f2; border-radius: 8px; padding: 20px; margin-bottom: 24px; border-left: 4px solid #ef4444;">
          <h2 style="margin: 0 0 16px; font-size: 18px; font-weight: 600; color: #18181b; text-decoration: line-through;">${this.escapeHtml(data.meetingName)}</h2>
          <p style="margin: 0 0 8px; font-size: 14px; line-height: 20px; color: #71717a;">
            <strong>Was scheduled for:</strong> ${this.escapeHtml(data.meetingDate)}
          </p>
          <p style="margin: 0; font-size: 14px; line-height: 20px; color: #71717a;">
            <strong>Time:</strong> ${this.escapeHtml(data.meetingTime)} (${this.escapeHtml(data.timezone)})
          </p>
        </div>

        <p style="margin: 0; font-size: 14px; line-height: 20px; color: #71717a; text-align: center;">
          If you'd like to reschedule, please contact ${this.escapeHtml(data.hostName)} or book a new meeting.
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding: 24px; text-align: center;">
        <p style="margin: 0; font-size: 12px; color: #71717a;">
          Sent by ${this.escapeHtml(data.organizationName)}
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`

    const textBody = `Meeting Cancelled

Hi ${data.guestName},

Your meeting with ${data.hostName} has been cancelled.

${data.meetingName} (CANCELLED)
---
Was scheduled for: ${data.meetingDate}
Time: ${data.meetingTime} (${data.timezone})

If you'd like to reschedule, please contact ${data.hostName} or book a new meeting.

---
Sent by ${data.organizationName}`

    return { subject, htmlBody, textBody }
  }

  /**
   * Render booking cancelled (host notification) template
   */
  private renderBookingCancelledHostTemplate(data: BookingCancelledHostTemplateData): {
    subject: string
    htmlBody: string
    textBody: string
  } {
    const subject = `Meeting Cancelled by ${data.guestName}: ${data.meetingName}`

    const reasonSection = data.cancellationReason
      ? `
        <div style="background-color: #f4f4f5; border-radius: 8px; padding: 16px; margin-bottom: 24px;">
          <p style="margin: 0 0 8px; font-size: 14px; font-weight: 600; color: #3f3f46;">Reason provided:</p>
          <p style="margin: 0; font-size: 14px; line-height: 20px; color: #3f3f46; font-style: italic;">
            "${this.escapeHtml(data.cancellationReason)}"
          </p>
        </div>`
      : ''

    const htmlBody = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Meeting Cancelled</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f4f4f5;">
  <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
    <tr>
      <td style="background-color: #ffffff; border-radius: 8px; padding: 40px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
        <div style="text-align: center; margin-bottom: 24px;">
          <div style="display: inline-block; width: 48px; height: 48px; line-height: 48px; text-align: center; background-color: #fee2e2; border-radius: 50%;">
            <span style="font-size: 24px; line-height: 48px;">✕</span>
          </div>
        </div>
        <h1 style="margin: 0 0 24px; font-size: 24px; font-weight: 600; color: #18181b; text-align: center;">Meeting Cancelled</h1>
        <p style="margin: 0 0 16px; font-size: 16px; line-height: 24px; color: #3f3f46;">
          Hi ${this.escapeHtml(data.hostName)},
        </p>
        <p style="margin: 0 0 24px; font-size: 16px; line-height: 24px; color: #3f3f46;">
          <strong>${this.escapeHtml(data.guestName)}</strong> (${this.escapeHtml(data.guestEmail)}) has cancelled their meeting with you.
        </p>

        <div style="background-color: #fef2f2; border-radius: 8px; padding: 20px; margin-bottom: 24px; border-left: 4px solid #ef4444;">
          <h2 style="margin: 0 0 16px; font-size: 18px; font-weight: 600; color: #18181b; text-decoration: line-through;">${this.escapeHtml(data.meetingName)}</h2>
          <p style="margin: 0 0 8px; font-size: 14px; line-height: 20px; color: #71717a;">
            <strong>Was scheduled for:</strong> ${this.escapeHtml(data.meetingDate)}
          </p>
          <p style="margin: 0; font-size: 14px; line-height: 20px; color: #71717a;">
            <strong>Time:</strong> ${this.escapeHtml(data.meetingTime)}
          </p>
        </div>

        ${reasonSection}

        <p style="margin: 0; font-size: 14px; line-height: 20px; color: #71717a; text-align: center;">
          This time slot is now available for other bookings.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`

    const reasonText = data.cancellationReason ? `\nReason provided: "${data.cancellationReason}"\n` : ''

    const textBody = `Meeting Cancelled

Hi ${data.hostName},

${data.guestName} (${data.guestEmail}) has cancelled their meeting with you.

${data.meetingName} (CANCELLED)
---
Was scheduled for: ${data.meetingDate}
Time: ${data.meetingTime}
${reasonText}
This time slot is now available for other bookings.`

    return { subject, htmlBody, textBody }
  }

  /**
   * Render booking rescheduled template
   */
  private renderBookingRescheduledTemplate(data: BookingRescheduledTemplateData): {
    subject: string
    htmlBody: string
    textBody: string
  } {
    const subject = `Meeting Rescheduled: ${data.meetingName} with ${data.hostName}`

    const locationSection = data.meetingLink
      ? `
        <p style="margin: 0 0 8px; font-size: 14px; line-height: 20px; color: #3f3f46;">
          <strong>Location:</strong> ${this.escapeHtml(data.meetingLocation)}
        </p>
        <p style="margin: 0 0 16px; font-size: 14px; line-height: 20px; color: #3f3f46;">
          <strong>Meeting Link:</strong> <a href="${this.escapeHtml(data.meetingLink)}" style="color: #2563eb;">${this.escapeHtml(data.meetingLink)}</a>
        </p>`
      : `
        <p style="margin: 0 0 16px; font-size: 14px; line-height: 20px; color: #3f3f46;">
          <strong>Location:</strong> ${this.escapeHtml(data.meetingLocation)}
        </p>`

    const htmlBody = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Meeting Rescheduled</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f4f4f5;">
  <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
    <tr>
      <td style="background-color: #ffffff; border-radius: 8px; padding: 40px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
        <div style="text-align: center; margin-bottom: 24px;">
          <div style="display: inline-block; width: 48px; height: 48px; line-height: 48px; text-align: center; background-color: #dbeafe; border-radius: 50%;">
            <span style="font-size: 24px; line-height: 48px;">📅</span>
          </div>
        </div>
        <h1 style="margin: 0 0 24px; font-size: 24px; font-weight: 600; color: #18181b; text-align: center;">Meeting Rescheduled</h1>
        <p style="margin: 0 0 16px; font-size: 16px; line-height: 24px; color: #3f3f46;">
          Hi ${this.escapeHtml(data.guestName)},
        </p>
        <p style="margin: 0 0 24px; font-size: 16px; line-height: 24px; color: #3f3f46;">
          Your meeting with <strong>${this.escapeHtml(data.hostName)}</strong> has been rescheduled.
        </p>

        <!-- Old time (struck through) -->
        <div style="background-color: #fef2f2; border-radius: 8px; padding: 16px; margin-bottom: 16px; border-left: 4px solid #ef4444;">
          <p style="margin: 0 0 4px; font-size: 12px; font-weight: 600; color: #71717a; text-transform: uppercase;">Previous Time</p>
          <p style="margin: 0; font-size: 14px; line-height: 20px; color: #71717a; text-decoration: line-through;">
            ${this.escapeHtml(data.oldMeetingDate)} at ${this.escapeHtml(data.oldMeetingTime)}
          </p>
        </div>

        <!-- New time -->
        <div style="background-color: #dcfce7; border-radius: 8px; padding: 20px; margin-bottom: 24px; border-left: 4px solid #22c55e;">
          <p style="margin: 0 0 4px; font-size: 12px; font-weight: 600; color: #16a34a; text-transform: uppercase;">New Time</p>
          <h2 style="margin: 0 0 16px; font-size: 18px; font-weight: 600; color: #18181b;">${this.escapeHtml(data.meetingName)}</h2>
          <p style="margin: 0 0 8px; font-size: 14px; line-height: 20px; color: #3f3f46;">
            <strong>Date:</strong> ${this.escapeHtml(data.newMeetingDate)}
          </p>
          <p style="margin: 0 0 8px; font-size: 14px; line-height: 20px; color: #3f3f46;">
            <strong>Time:</strong> ${this.escapeHtml(data.newMeetingTime)} (${this.escapeHtml(data.timezone)})
          </p>
          <p style="margin: 0 0 8px; font-size: 14px; line-height: 20px; color: #3f3f46;">
            <strong>Duration:</strong> ${data.meetingDuration} minutes
          </p>
          ${locationSection}
        </div>

        <div style="text-align: center; padding-top: 24px; border-top: 1px solid #e4e4e7;">
          <p style="margin: 0 0 12px; font-size: 14px; line-height: 20px; color: #71717a;">
            Need to make more changes?
          </p>
          <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 0 auto;">
            <tr>
              <td style="padding: 0 8px;">
                <a href="${this.escapeHtml(data.rescheduleUrl)}" style="display: inline-block; padding: 8px 16px; font-size: 14px; color: #2563eb; text-decoration: none; border: 1px solid #2563eb; border-radius: 6px;">
                  Reschedule Again
                </a>
              </td>
              <td style="padding: 0 8px;">
                <a href="${this.escapeHtml(data.cancelUrl)}" style="display: inline-block; padding: 8px 16px; font-size: 14px; color: #71717a; text-decoration: none; border: 1px solid #d4d4d8; border-radius: 6px;">
                  Cancel
                </a>
              </td>
            </tr>
          </table>
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding: 24px; text-align: center;">
        <p style="margin: 0; font-size: 12px; color: #71717a;">
          Sent by ${this.escapeHtml(data.organizationName)}
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`

    const locationText = data.meetingLink
      ? `Location: ${data.meetingLocation}\nMeeting Link: ${data.meetingLink}`
      : `Location: ${data.meetingLocation}`

    const textBody = `Meeting Rescheduled

Hi ${data.guestName},

Your meeting with ${data.hostName} has been rescheduled.

PREVIOUS TIME (CANCELLED):
${data.oldMeetingDate} at ${data.oldMeetingTime}

NEW TIME:
${data.meetingName}
---
Date: ${data.newMeetingDate}
Time: ${data.newMeetingTime} (${data.timezone})
Duration: ${data.meetingDuration} minutes
${locationText}

Need to make more changes?
Reschedule Again: ${data.rescheduleUrl}
Cancel: ${data.cancelUrl}

---
Sent by ${data.organizationName}`

    return { subject, htmlBody, textBody }
  }

  /**
   * Render reschedule required template
   * Sent when host changes availability and guest needs to pick a new time
   */
  private renderRescheduleRequiredTemplate(data: BookingRescheduleRequiredTemplateData): {
    subject: string
    htmlBody: string
    textBody: string
  } {
    const subject = `Action Required: Please Reschedule Your Meeting with ${data.hostName}`

    const htmlBody = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Reschedule Required</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f4f4f5;">
  <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
    <tr>
      <td style="background-color: #ffffff; border-radius: 8px; padding: 40px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
        <div style="text-align: center; margin-bottom: 24px;">
          <div style="display: inline-block; width: 48px; height: 48px; line-height: 48px; text-align: center; background-color: #fef3c7; border-radius: 50%;">
            <span style="font-size: 24px; line-height: 48px;">📅</span>
          </div>
        </div>
        <h1 style="margin: 0 0 24px; font-size: 24px; font-weight: 600; color: #18181b; text-align: center;">Reschedule Required</h1>
        <p style="margin: 0 0 16px; font-size: 16px; line-height: 24px; color: #3f3f46;">
          Hi ${this.escapeHtml(data.guestName)},
        </p>
        <p style="margin: 0 0 24px; font-size: 16px; line-height: 24px; color: #3f3f46;">
          <strong>${this.escapeHtml(data.hostName)}</strong> at <strong>${this.escapeHtml(data.organizationName)}</strong> has updated their availability and your scheduled meeting needs to be rescheduled.
        </p>

        <!-- Original booking details -->
        <div style="background-color: #fef3c7; border-radius: 8px; padding: 20px; margin-bottom: 24px; border-left: 4px solid #f59e0b;">
          <p style="margin: 0 0 4px; font-size: 12px; font-weight: 600; color: #92400e; text-transform: uppercase;">Original Booking</p>
          <h2 style="margin: 0 0 12px; font-size: 18px; font-weight: 600; color: #18181b;">${this.escapeHtml(data.meetingName)}</h2>
          <p style="margin: 0 0 4px; font-size: 14px; line-height: 20px; color: #3f3f46;">
            <strong>Date:</strong> ${this.escapeHtml(data.meetingDate)}
          </p>
          <p style="margin: 0; font-size: 14px; line-height: 20px; color: #3f3f46;">
            <strong>Time:</strong> ${this.escapeHtml(data.meetingTime)} (${this.escapeHtml(data.timezone)})
          </p>
        </div>

        <p style="margin: 0 0 24px; font-size: 16px; line-height: 24px; color: #3f3f46; text-align: center;">
          Please click the button below to choose a new time that works for you.
        </p>

        <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 0 auto 24px;">
          <tr>
            <td style="border-radius: 6px; background-color: #2563eb;">
              <a href="${this.escapeHtml(data.rescheduleUrl)}" target="_blank" style="display: inline-block; padding: 14px 28px; font-size: 16px; font-weight: 500; color: #ffffff; text-decoration: none;">
                Choose a New Time
              </a>
            </td>
          </tr>
        </table>

        <p style="margin: 0; font-size: 14px; line-height: 20px; color: #71717a; text-align: center;">
          If the button doesn't work, copy and paste this link into your browser:<br>
          <a href="${this.escapeHtml(data.rescheduleUrl)}" style="color: #2563eb; word-break: break-all;">${this.escapeHtml(data.rescheduleUrl)}</a>
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding: 24px; text-align: center;">
        <p style="margin: 0; font-size: 12px; color: #71717a;">
          Sent by ${this.escapeHtml(data.organizationName)}
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`

    const textBody = `Action Required: Please Reschedule Your Meeting

Hi ${data.guestName},

${data.hostName} at ${data.organizationName} has updated their availability and your scheduled meeting needs to be rescheduled.

ORIGINAL BOOKING:
${data.meetingName}
---
Date: ${data.meetingDate}
Time: ${data.meetingTime} (${data.timezone})

Please click the link below to choose a new time:
${data.rescheduleUrl}

---
Sent by ${data.organizationName}`

    return { subject, htmlBody, textBody }
  }

  /**
   * Escape HTML special characters
   */
  private escapeHtml(str: string): string {
    const htmlEscapes: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }
    return str.replace(/[&<>"']/g, (char) => htmlEscapes[char] || char)
  }

  // ============================================
  // Test Drive Email Templates
  // ============================================

  /**
   * Render test drive booked confirmation template
   */
  private renderTestDriveBookedTemplate(data: TestDriveBookedTemplateData): {
    subject: string
    htmlBody: string
    textBody: string
  } {
    const subject = `Test Drive Confirmed - ${data.vehicleInfo}`

    const salesRepSection = data.salesRepName
      ? `<p style="margin: 0 0 8px; font-size: 14px; line-height: 20px; color: #3f3f46;">
          <strong>Your Sales Representative:</strong> ${this.escapeHtml(data.salesRepName)}${data.salesRepEmail ? ` (${this.escapeHtml(data.salesRepEmail)})` : ''}
        </p>`
      : ''

    const actionButtons = []
    if (data.rescheduleUrl) {
      actionButtons.push(
        `<a href="${this.escapeHtml(data.rescheduleUrl)}" style="display: inline-block; padding: 12px 24px; background: #2563eb; color: white; text-decoration: none; border-radius: 6px; font-weight: 500; margin-right: 8px;">Reschedule</a>`
      )
    }
    if (data.cancelUrl) {
      actionButtons.push(
        `<a href="${this.escapeHtml(data.cancelUrl)}" style="display: inline-block; padding: 12px 24px; background: #dc2626; color: white; text-decoration: none; border-radius: 6px; font-weight: 500;">Cancel</a>`
      )
    }

    const htmlBody = `
      <!DOCTYPE html>
      <html>
      <head><meta charset="utf-8"></head>
      <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
        <div style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
          <h1 style="margin: 0 0 24px; font-size: 24px; font-weight: 600; color: #18181b;">Test Drive Confirmed!</h1>
          <p style="margin: 0 0 24px; font-size: 16px; line-height: 24px; color: #3f3f46;">
            Hi ${this.escapeHtml(data.guestName)}, your test drive has been scheduled.
          </p>
          <div style="background: #f4f4f5; border-radius: 8px; padding: 24px; margin-bottom: 24px;">
            <p style="margin: 0 0 8px; font-size: 14px; line-height: 20px; color: #3f3f46;">
              <strong>Vehicle:</strong> ${this.escapeHtml(data.vehicleInfo)}
            </p>
            <p style="margin: 0 0 8px; font-size: 14px; line-height: 20px; color: #3f3f46;">
              <strong>Date & Time:</strong> ${this.escapeHtml(data.dateTime)}
            </p>
            <p style="margin: 0 0 8px; font-size: 14px; line-height: 20px; color: #3f3f46;">
              <strong>Location:</strong> ${this.escapeHtml(data.branchName)}<br>
              ${this.escapeHtml(data.branchAddress)}
            </p>
            ${data.branchPhone ? `<p style="margin: 0 0 8px; font-size: 14px; line-height: 20px; color: #3f3f46;"><strong>Phone:</strong> ${this.escapeHtml(data.branchPhone)}</p>` : ''}
            ${salesRepSection}
          </div>
          ${actionButtons.length > 0 ? `<div style="margin-bottom: 24px;">${actionButtons.join('')}</div>` : ''}
          <p style="margin: 0; font-size: 12px; color: #71717a;">
            ${this.escapeHtml(data.dealershipName)}
          </p>
        </div>
      </body>
      </html>
    `

    const textBody = `Test Drive Confirmed!

Hi ${data.guestName}, your test drive has been scheduled.

Vehicle: ${data.vehicleInfo}
Date & Time: ${data.dateTime}
Location: ${data.branchName}, ${data.branchAddress}
${data.branchPhone ? `Phone: ${data.branchPhone}` : ''}
${data.salesRepName ? `Your Sales Representative: ${data.salesRepName}${data.salesRepEmail ? ` (${data.salesRepEmail})` : ''}` : ''}

${data.rescheduleUrl ? `Reschedule: ${data.rescheduleUrl}` : ''}
${data.cancelUrl ? `Cancel: ${data.cancelUrl}` : ''}

${data.dealershipName}`

    return { subject, htmlBody, textBody }
  }

  /**
   * Render test drive cancelled template
   */
  private renderTestDriveCancelledTemplate(data: TestDriveCancelledTemplateData): {
    subject: string
    htmlBody: string
    textBody: string
  } {
    const subject = `Test Drive Cancelled - ${data.vehicleInfo}`

    const htmlBody = `
      <!DOCTYPE html>
      <html>
      <head><meta charset="utf-8"></head>
      <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
        <div style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
          <h1 style="margin: 0 0 24px; font-size: 24px; font-weight: 600; color: #18181b;">Test Drive Cancelled</h1>
          <p style="margin: 0 0 24px; font-size: 16px; line-height: 24px; color: #3f3f46;">
            Hi ${this.escapeHtml(data.guestName)}, your test drive has been cancelled.
          </p>
          <div style="background: #f4f4f5; border-radius: 8px; padding: 24px; margin-bottom: 24px;">
            <p style="margin: 0 0 8px; font-size: 14px; line-height: 20px; color: #3f3f46;">
              <strong>Vehicle:</strong> ${this.escapeHtml(data.vehicleInfo)}
            </p>
            <p style="margin: 0 0 8px; font-size: 14px; line-height: 20px; color: #3f3f46;">
              <strong>Originally scheduled:</strong> ${this.escapeHtml(data.dateTime)}
            </p>
            ${data.cancellationReason ? `<p style="margin: 0 0 8px; font-size: 14px; line-height: 20px; color: #3f3f46;"><strong>Reason:</strong> ${this.escapeHtml(data.cancellationReason)}</p>` : ''}
          </div>
          ${data.rebookUrl ? `<p style="margin-bottom: 24px;"><a href="${this.escapeHtml(data.rebookUrl)}" style="display: inline-block; padding: 12px 24px; background: #2563eb; color: white; text-decoration: none; border-radius: 6px; font-weight: 500;">Book Another Test Drive</a></p>` : ''}
          <p style="margin: 0; font-size: 12px; color: #71717a;">
            ${this.escapeHtml(data.dealershipName)}
          </p>
        </div>
      </body>
      </html>
    `

    const textBody = `Test Drive Cancelled

Hi ${data.guestName}, your test drive has been cancelled.

Vehicle: ${data.vehicleInfo}
Originally scheduled: ${data.dateTime}
${data.cancellationReason ? `Reason: ${data.cancellationReason}` : ''}

${data.rebookUrl ? `Book another test drive: ${data.rebookUrl}` : ''}

${data.dealershipName}`

    return { subject, htmlBody, textBody }
  }

  /**
   * Render test drive rescheduled template
   */
  private renderTestDriveRescheduledTemplate(data: TestDriveRescheduledTemplateData): {
    subject: string
    htmlBody: string
    textBody: string
  } {
    const subject = `Test Drive Rescheduled - ${data.vehicleInfo}`

    const actionButtons = []
    if (data.rescheduleUrl) {
      actionButtons.push(
        `<a href="${this.escapeHtml(data.rescheduleUrl)}" style="display: inline-block; padding: 12px 24px; background: #2563eb; color: white; text-decoration: none; border-radius: 6px; font-weight: 500; margin-right: 8px;">Reschedule Again</a>`
      )
    }
    if (data.cancelUrl) {
      actionButtons.push(
        `<a href="${this.escapeHtml(data.cancelUrl)}" style="display: inline-block; padding: 12px 24px; background: #dc2626; color: white; text-decoration: none; border-radius: 6px; font-weight: 500;">Cancel</a>`
      )
    }

    const htmlBody = `
      <!DOCTYPE html>
      <html>
      <head><meta charset="utf-8"></head>
      <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
        <div style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
          <h1 style="margin: 0 0 24px; font-size: 24px; font-weight: 600; color: #18181b;">Test Drive Rescheduled</h1>
          <p style="margin: 0 0 24px; font-size: 16px; line-height: 24px; color: #3f3f46;">
            Hi ${this.escapeHtml(data.guestName)}, your test drive has been rescheduled.
          </p>
          <div style="background: #fef3c7; border-radius: 8px; padding: 16px; margin-bottom: 16px;">
            <p style="margin: 0; font-size: 14px; color: #92400e;">
              <strong>Previously:</strong> ${this.escapeHtml(data.oldDateTime)}
            </p>
          </div>
          <div style="background: #dcfce7; border-radius: 8px; padding: 24px; margin-bottom: 24px;">
            <p style="margin: 0 0 8px; font-size: 14px; line-height: 20px; color: #166534;">
              <strong>New Date & Time:</strong> ${this.escapeHtml(data.newDateTime)}
            </p>
            <p style="margin: 0 0 8px; font-size: 14px; line-height: 20px; color: #166534;">
              <strong>Vehicle:</strong> ${this.escapeHtml(data.vehicleInfo)}
            </p>
            <p style="margin: 0; font-size: 14px; line-height: 20px; color: #166534;">
              <strong>Location:</strong> ${this.escapeHtml(data.branchName)}<br>${this.escapeHtml(data.branchAddress)}
            </p>
          </div>
          ${actionButtons.length > 0 ? `<div style="margin-bottom: 24px;">${actionButtons.join('')}</div>` : ''}
          <p style="margin: 0; font-size: 12px; color: #71717a;">
            ${this.escapeHtml(data.dealershipName)}
          </p>
        </div>
      </body>
      </html>
    `

    const textBody = `Test Drive Rescheduled

Hi ${data.guestName}, your test drive has been rescheduled.

Previously: ${data.oldDateTime}

NEW DATE & TIME: ${data.newDateTime}
Vehicle: ${data.vehicleInfo}
Location: ${data.branchName}, ${data.branchAddress}

${data.rescheduleUrl ? `Reschedule again: ${data.rescheduleUrl}` : ''}
${data.cancelUrl ? `Cancel: ${data.cancelUrl}` : ''}

${data.dealershipName}`

    return { subject, htmlBody, textBody }
  }

  /**
   * Render test drive no-show template
   */
  private renderTestDriveNoShowTemplate(data: TestDriveNoShowTemplateData): {
    subject: string
    htmlBody: string
    textBody: string
  } {
    const subject = `We missed you! - ${data.vehicleInfo} Test Drive`

    const htmlBody = `
      <!DOCTYPE html>
      <html>
      <head><meta charset="utf-8"></head>
      <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
        <div style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
          <h1 style="margin: 0 0 24px; font-size: 24px; font-weight: 600; color: #18181b;">We Missed You!</h1>
          <p style="margin: 0 0 24px; font-size: 16px; line-height: 24px; color: #3f3f46;">
            Hi ${this.escapeHtml(data.guestName)}, we noticed you weren't able to make your test drive appointment.
          </p>
          <div style="background: #f4f4f5; border-radius: 8px; padding: 24px; margin-bottom: 24px;">
            <p style="margin: 0 0 8px; font-size: 14px; line-height: 20px; color: #3f3f46;">
              <strong>Vehicle:</strong> ${this.escapeHtml(data.vehicleInfo)}
            </p>
            <p style="margin: 0 0 8px; font-size: 14px; line-height: 20px; color: #3f3f46;">
              <strong>Scheduled for:</strong> ${this.escapeHtml(data.dateTime)}
            </p>
          </div>
          <p style="margin: 0 0 24px; font-size: 14px; line-height: 20px; color: #3f3f46;">
            Still interested in the ${this.escapeHtml(data.vehicleInfo)}? We'd love to reschedule at a time that works better for you.
          </p>
          ${data.rebookUrl ? `<p style="margin-bottom: 24px;"><a href="${this.escapeHtml(data.rebookUrl)}" style="display: inline-block; padding: 12px 24px; background: #2563eb; color: white; text-decoration: none; border-radius: 6px; font-weight: 500;">Reschedule Test Drive</a></p>` : ''}
          <p style="margin: 0; font-size: 12px; color: #71717a;">
            ${this.escapeHtml(data.dealershipName)}
          </p>
        </div>
      </body>
      </html>
    `

    const textBody = `We Missed You!

Hi ${data.guestName}, we noticed you weren't able to make your test drive appointment.

Vehicle: ${data.vehicleInfo}
Scheduled for: ${data.dateTime}

Still interested? We'd love to reschedule at a time that works better for you.

${data.rebookUrl ? `Reschedule: ${data.rebookUrl}` : ''}

${data.dealershipName}`

    return { subject, htmlBody, textBody }
  }
}

// Export singleton instance
export const systemEmailService = new SystemEmailService()
