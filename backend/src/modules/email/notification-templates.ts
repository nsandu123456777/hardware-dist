/**
 * Notification Email Templates
 *
 * Registry of all email templates for notification types.
 * Each template has subject, HTML, and plain text versions.
 */

import type { NotificationEventType } from '../notifications/notification-events.js'

/**
 * Template data for rendering notification emails
 */
export interface NotificationTemplateData {
  userName: string
  title: string
  message?: string
  link?: string
  metadata?: Record<string, unknown>
  organizationName?: string
}

/**
 * Rendered email template
 */
export interface RenderedTemplate {
  subject: string
  htmlBody: string
  textBody: string
}

/**
 * Template renderer function
 */
type TemplateRenderer = (data: NotificationTemplateData) => RenderedTemplate

/**
 * Escape HTML special characters
 */
function escapeHtml(str: string): string {
  const htmlEscapes: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }
  return str.replace(/[&<>"']/g, (char) => htmlEscapes[char] || char)
}

/**
 * Common email wrapper with consistent branding
 */
function wrapEmailTemplate(title: string, bodyHtml: string, organizationName: string): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f4f4f5;">
  <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
    <tr>
      <td style="background-color: #ffffff; border-radius: 8px; padding: 40px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
        ${bodyHtml}
      </td>
    </tr>
    <tr>
      <td style="padding: 24px; text-align: center;">
        <p style="margin: 0; font-size: 12px; color: #71717a;">
          Sent by ${escapeHtml(organizationName)}
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`
}

/**
 * Default template for any notification type
 */
function renderDefaultTemplate(data: NotificationTemplateData): RenderedTemplate {
  const subject = data.title
  const message = data.message || data.title // Fallback to title if no message

  const bodyHtml = `
    <h1 style="margin: 0 0 24px; font-size: 24px; font-weight: 600; color: #18181b;">${escapeHtml(data.title)}</h1>
    <p style="margin: 0 0 16px; font-size: 16px; line-height: 24px; color: #3f3f46;">
      Hi ${escapeHtml(data.userName)},
    </p>
    <p style="margin: 0 0 24px; font-size: 16px; line-height: 24px; color: #3f3f46;">
      ${escapeHtml(message)}
    </p>
    ${
      data.link
        ? `
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 0 0 24px;">
      <tr>
        <td style="border-radius: 6px; background-color: #2563eb;">
          <a href="${escapeHtml(data.link)}" target="_blank" style="display: inline-block; padding: 12px 24px; font-size: 16px; font-weight: 500; color: #ffffff; text-decoration: none;">
            View Details
          </a>
        </td>
      </tr>
    </table>
    `
        : ''
    }
  `

  const htmlBody = wrapEmailTemplate(data.title, bodyHtml, data.organizationName || 'Zorah CRM')

  const textBody = `${data.title}

Hi ${data.userName},

${message}
${data.link ? `\nView details: ${data.link}` : ''}

---
Sent by ${data.organizationName || 'Zorah CRM'}`

  return { subject, htmlBody, textBody }
}

/**
 * Render test drive booked template (for assigned sales rep)
 */
function renderTestDriveBookedTemplate(data: NotificationTemplateData): RenderedTemplate {
  const { metadata = {} } = data
  const guestName = String(metadata.guestName || 'A customer')
  const vehicleInfo = String(metadata.vehicleInfo || 'a vehicle')
  const dateTime = String(metadata.dateTime || 'the scheduled time')
  const branchName = String(metadata.branchName || 'your location')
  const guestPhone = metadata.guestPhone ? String(metadata.guestPhone) : null
  const guestEmail = metadata.guestEmail ? String(metadata.guestEmail) : null

  const subject = `New Test Drive: ${vehicleInfo} with ${guestName}`

  const contactDetails = [
    guestEmail ? `<strong>Email:</strong> ${escapeHtml(guestEmail)}` : null,
    guestPhone ? `<strong>Phone:</strong> ${escapeHtml(guestPhone)}` : null,
  ]
    .filter(Boolean)
    .join('<br>')

  const bodyHtml = `
    <div style="text-align: center; margin-bottom: 24px;">
      <div style="display: inline-block; width: 48px; height: 48px; line-height: 48px; text-align: center; background-color: #dbeafe; border-radius: 50%;">
        <span style="font-size: 24px; line-height: 48px;">🚗</span>
      </div>
    </div>
    <h1 style="margin: 0 0 24px; font-size: 24px; font-weight: 600; color: #18181b; text-align: center;">New Test Drive Booking</h1>
    <p style="margin: 0 0 16px; font-size: 16px; line-height: 24px; color: #3f3f46;">
      Hi ${escapeHtml(data.userName)},
    </p>
    <p style="margin: 0 0 24px; font-size: 16px; line-height: 24px; color: #3f3f46;">
      A test drive has been scheduled and assigned to you.
    </p>
    <div style="background-color: #f4f4f5; border-radius: 8px; padding: 20px; margin-bottom: 24px;">
      <p style="margin: 0 0 12px; font-size: 14px; line-height: 20px; color: #3f3f46;">
        <strong>Vehicle:</strong> ${escapeHtml(vehicleInfo)}
      </p>
      <p style="margin: 0 0 12px; font-size: 14px; line-height: 20px; color: #3f3f46;">
        <strong>Date & Time:</strong> ${escapeHtml(dateTime)}
      </p>
      <p style="margin: 0 0 12px; font-size: 14px; line-height: 20px; color: #3f3f46;">
        <strong>Branch:</strong> ${escapeHtml(branchName)}
      </p>
      <p style="margin: 0 0 12px; font-size: 14px; line-height: 20px; color: #3f3f46;">
        <strong>Customer:</strong> ${escapeHtml(guestName)}
      </p>
      ${contactDetails ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: #3f3f46;">${contactDetails}</p>` : ''}
    </div>
    ${
      data.link
        ? `
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 0 auto 24px;">
      <tr>
        <td style="border-radius: 6px; background-color: #2563eb;">
          <a href="${escapeHtml(data.link)}" target="_blank" style="display: inline-block; padding: 12px 24px; font-size: 16px; font-weight: 500; color: #ffffff; text-decoration: none;">
            View Test Drive
          </a>
        </td>
      </tr>
    </table>
    `
        : ''
    }
  `

  const htmlBody = wrapEmailTemplate(subject, bodyHtml, data.organizationName || 'Zorah CRM')

  const textBody = `New Test Drive Booking

Hi ${data.userName},

A test drive has been scheduled and assigned to you.

Vehicle: ${vehicleInfo}
Date & Time: ${dateTime}
Branch: ${branchName}
Customer: ${guestName}
${guestEmail ? `Email: ${guestEmail}` : ''}
${guestPhone ? `Phone: ${guestPhone}` : ''}

${data.link ? `View details: ${data.link}` : ''}

---
Sent by ${data.organizationName || 'Zorah CRM'}`

  return { subject, htmlBody, textBody }
}

/**
 * Render test drive reminder template (for assigned sales rep)
 */
function renderTestDriveReminderTemplate(data: NotificationTemplateData): RenderedTemplate {
  const { metadata = {} } = data
  const guestName = String(metadata.guestName || 'A customer')
  const vehicleInfo = String(metadata.vehicleInfo || 'a vehicle')
  const dateTime = String(metadata.dateTime || 'the scheduled time')
  const reminderType = metadata.reminderType || '24h'
  const reminderText = reminderType === '1h' ? 'in 1 hour' : 'tomorrow'

  const subject = `Reminder: Test Drive ${reminderText} - ${vehicleInfo}`

  const bodyHtml = `
    <div style="text-align: center; margin-bottom: 24px;">
      <div style="display: inline-block; width: 48px; height: 48px; line-height: 48px; text-align: center; background-color: #fef3c7; border-radius: 50%;">
        <span style="font-size: 24px; line-height: 48px;">⏰</span>
      </div>
    </div>
    <h1 style="margin: 0 0 24px; font-size: 24px; font-weight: 600; color: #18181b; text-align: center;">Test Drive Reminder</h1>
    <p style="margin: 0 0 16px; font-size: 16px; line-height: 24px; color: #3f3f46;">
      Hi ${escapeHtml(data.userName)},
    </p>
    <p style="margin: 0 0 24px; font-size: 16px; line-height: 24px; color: #3f3f46;">
      You have a test drive scheduled <strong>${reminderText}</strong>.
    </p>
    <div style="background-color: #fef3c7; border-radius: 8px; padding: 20px; margin-bottom: 24px; border-left: 4px solid #f59e0b;">
      <p style="margin: 0 0 12px; font-size: 14px; line-height: 20px; color: #3f3f46;">
        <strong>Vehicle:</strong> ${escapeHtml(vehicleInfo)}
      </p>
      <p style="margin: 0 0 12px; font-size: 14px; line-height: 20px; color: #3f3f46;">
        <strong>Date & Time:</strong> ${escapeHtml(dateTime)}
      </p>
      <p style="margin: 0; font-size: 14px; line-height: 20px; color: #3f3f46;">
        <strong>Customer:</strong> ${escapeHtml(guestName)}
      </p>
    </div>
    ${
      data.link
        ? `
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 0 auto 24px;">
      <tr>
        <td style="border-radius: 6px; background-color: #2563eb;">
          <a href="${escapeHtml(data.link)}" target="_blank" style="display: inline-block; padding: 12px 24px; font-size: 16px; font-weight: 500; color: #ffffff; text-decoration: none;">
            View Details
          </a>
        </td>
      </tr>
    </table>
    `
        : ''
    }
  `

  const htmlBody = wrapEmailTemplate(subject, bodyHtml, data.organizationName || 'Zorah CRM')

  const textBody = `Test Drive Reminder

Hi ${data.userName},

You have a test drive scheduled ${reminderText}.

Vehicle: ${vehicleInfo}
Date & Time: ${dateTime}
Customer: ${guestName}

${data.link ? `View details: ${data.link}` : ''}

---
Sent by ${data.organizationName || 'Zorah CRM'}`

  return { subject, htmlBody, textBody }
}

/**
 * Render test drive cancelled template (for assigned sales rep)
 */
function renderTestDriveCancelledTemplate(data: NotificationTemplateData): RenderedTemplate {
  const { metadata = {} } = data
  const guestName = String(metadata.guestName || 'A customer')
  const vehicleInfo = String(metadata.vehicleInfo || 'a vehicle')
  const dateTime = String(metadata.dateTime || 'the scheduled time')
  const cancellationReason = metadata.cancellationReason ? String(metadata.cancellationReason) : null

  const subject = `Test Drive Cancelled: ${vehicleInfo}`

  const bodyHtml = `
    <div style="text-align: center; margin-bottom: 24px;">
      <div style="display: inline-block; width: 48px; height: 48px; line-height: 48px; text-align: center; background-color: #fee2e2; border-radius: 50%;">
        <span style="font-size: 24px; line-height: 48px;">✕</span>
      </div>
    </div>
    <h1 style="margin: 0 0 24px; font-size: 24px; font-weight: 600; color: #18181b; text-align: center;">Test Drive Cancelled</h1>
    <p style="margin: 0 0 16px; font-size: 16px; line-height: 24px; color: #3f3f46;">
      Hi ${escapeHtml(data.userName)},
    </p>
    <p style="margin: 0 0 24px; font-size: 16px; line-height: 24px; color: #3f3f46;">
      A test drive assigned to you has been cancelled.
    </p>
    <div style="background-color: #fef2f2; border-radius: 8px; padding: 20px; margin-bottom: 24px; border-left: 4px solid #ef4444;">
      <p style="margin: 0 0 12px; font-size: 14px; line-height: 20px; color: #3f3f46; text-decoration: line-through;">
        <strong>Vehicle:</strong> ${escapeHtml(vehicleInfo)}
      </p>
      <p style="margin: 0 0 12px; font-size: 14px; line-height: 20px; color: #71717a; text-decoration: line-through;">
        <strong>Date & Time:</strong> ${escapeHtml(dateTime)}
      </p>
      <p style="margin: 0; font-size: 14px; line-height: 20px; color: #71717a; text-decoration: line-through;">
        <strong>Customer:</strong> ${escapeHtml(guestName)}
      </p>
    </div>
    ${
      cancellationReason
        ? `
    <div style="background-color: #f4f4f5; border-radius: 8px; padding: 16px; margin-bottom: 24px;">
      <p style="margin: 0 0 8px; font-size: 14px; font-weight: 600; color: #3f3f46;">Reason:</p>
      <p style="margin: 0; font-size: 14px; line-height: 20px; color: #3f3f46; font-style: italic;">
        "${escapeHtml(cancellationReason)}"
      </p>
    </div>
    `
        : ''
    }
    <p style="margin: 0; font-size: 14px; line-height: 20px; color: #71717a; text-align: center;">
      This time slot is now available for other bookings.
    </p>
  `

  const htmlBody = wrapEmailTemplate(subject, bodyHtml, data.organizationName || 'Zorah CRM')

  const textBody = `Test Drive Cancelled

Hi ${data.userName},

A test drive assigned to you has been cancelled.

Vehicle: ${vehicleInfo} (CANCELLED)
Date & Time: ${dateTime}
Customer: ${guestName}
${cancellationReason ? `\nReason: "${cancellationReason}"\n` : ''}
This time slot is now available for other bookings.

---
Sent by ${data.organizationName || 'Zorah CRM'}`

  return { subject, htmlBody, textBody }
}

/**
 * Render test drive no-show template (for assigned sales rep)
 */
function renderTestDriveNoShowTemplate(data: NotificationTemplateData): RenderedTemplate {
  const { metadata = {} } = data
  const guestName = String(metadata.guestName || 'A customer')
  const vehicleInfo = String(metadata.vehicleInfo || 'a vehicle')
  const dateTime = String(metadata.dateTime || 'the scheduled time')
  const guestPhone = metadata.guestPhone ? String(metadata.guestPhone) : null

  const subject = `No-Show: Test Drive - ${guestName}`

  const bodyHtml = `
    <div style="text-align: center; margin-bottom: 24px;">
      <div style="display: inline-block; width: 48px; height: 48px; line-height: 48px; text-align: center; background-color: #fee2e2; border-radius: 50%;">
        <span style="font-size: 24px; line-height: 48px;">❌</span>
      </div>
    </div>
    <h1 style="margin: 0 0 24px; font-size: 24px; font-weight: 600; color: #18181b; text-align: center;">Test Drive No-Show</h1>
    <p style="margin: 0 0 16px; font-size: 16px; line-height: 24px; color: #3f3f46;">
      Hi ${escapeHtml(data.userName)},
    </p>
    <p style="margin: 0 0 24px; font-size: 16px; line-height: 24px; color: #3f3f46;">
      A customer did not show up for their scheduled test drive.
    </p>
    <div style="background-color: #fef2f2; border-radius: 8px; padding: 20px; margin-bottom: 24px; border-left: 4px solid #ef4444;">
      <p style="margin: 0 0 12px; font-size: 14px; line-height: 20px; color: #3f3f46;">
        <strong>Customer:</strong> ${escapeHtml(guestName)}
      </p>
      ${guestPhone ? `<p style="margin: 0 0 12px; font-size: 14px; line-height: 20px; color: #3f3f46;"><strong>Phone:</strong> ${escapeHtml(guestPhone)}</p>` : ''}
      <p style="margin: 0 0 12px; font-size: 14px; line-height: 20px; color: #3f3f46;">
        <strong>Vehicle:</strong> ${escapeHtml(vehicleInfo)}
      </p>
      <p style="margin: 0; font-size: 14px; line-height: 20px; color: #3f3f46;">
        <strong>Scheduled for:</strong> ${escapeHtml(dateTime)}
      </p>
    </div>
    <p style="margin: 0 0 24px; font-size: 14px; line-height: 20px; color: #71717a; text-align: center;">
      Consider following up with the customer to reschedule.
    </p>
    ${
      data.link
        ? `
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 0 auto 24px;">
      <tr>
        <td style="border-radius: 6px; background-color: #2563eb;">
          <a href="${escapeHtml(data.link)}" target="_blank" style="display: inline-block; padding: 12px 24px; font-size: 16px; font-weight: 500; color: #ffffff; text-decoration: none;">
            View Details
          </a>
        </td>
      </tr>
    </table>
    `
        : ''
    }
  `

  const htmlBody = wrapEmailTemplate(subject, bodyHtml, data.organizationName || 'Zorah CRM')

  const textBody = `Test Drive No-Show

Hi ${data.userName},

A customer did not show up for their scheduled test drive.

Customer: ${guestName}
${guestPhone ? `Phone: ${guestPhone}` : ''}
Vehicle: ${vehicleInfo}
Scheduled for: ${dateTime}

Consider following up with the customer to reschedule.

${data.link ? `View details: ${data.link}` : ''}

---
Sent by ${data.organizationName || 'Zorah CRM'}`

  return { subject, htmlBody, textBody }
}

/**
 * Render test drive completed template (for managers/reporting)
 */
function renderTestDriveCompletedTemplate(data: NotificationTemplateData): RenderedTemplate {
  const { metadata = {} } = data
  const guestName = String(metadata.guestName || 'A customer')
  const vehicleInfo = String(metadata.vehicleInfo || 'a vehicle')
  const outcome = metadata.outcome ? String(metadata.outcome) : null
  const dealCreated = metadata.dealCreated === true

  const subject = `Test Drive Completed: ${vehicleInfo}`

  const outcomeHtml = outcome
    ? `
    <div style="background-color: #dcfce7; border-radius: 8px; padding: 16px; margin-bottom: 24px; border-left: 4px solid #22c55e;">
      <p style="margin: 0 0 8px; font-size: 14px; font-weight: 600; color: #166534;">Outcome:</p>
      <p style="margin: 0; font-size: 14px; line-height: 20px; color: #3f3f46;">
        ${escapeHtml(outcome)}
      </p>
      ${dealCreated ? '<p style="margin: 8px 0 0; font-size: 14px; line-height: 20px; color: #166534;"><strong>✓ Deal created from this test drive</strong></p>' : ''}
    </div>
  `
    : ''

  const bodyHtml = `
    <div style="text-align: center; margin-bottom: 24px;">
      <div style="display: inline-block; width: 48px; height: 48px; line-height: 48px; text-align: center; background-color: #dcfce7; border-radius: 50%;">
        <span style="font-size: 24px; line-height: 48px;">✓</span>
      </div>
    </div>
    <h1 style="margin: 0 0 24px; font-size: 24px; font-weight: 600; color: #18181b; text-align: center;">Test Drive Completed</h1>
    <p style="margin: 0 0 16px; font-size: 16px; line-height: 24px; color: #3f3f46;">
      Hi ${escapeHtml(data.userName)},
    </p>
    <p style="margin: 0 0 24px; font-size: 16px; line-height: 24px; color: #3f3f46;">
      A test drive has been marked as completed.
    </p>
    <div style="background-color: #f4f4f5; border-radius: 8px; padding: 20px; margin-bottom: 24px;">
      <p style="margin: 0 0 12px; font-size: 14px; line-height: 20px; color: #3f3f46;">
        <strong>Vehicle:</strong> ${escapeHtml(vehicleInfo)}
      </p>
      <p style="margin: 0; font-size: 14px; line-height: 20px; color: #3f3f46;">
        <strong>Customer:</strong> ${escapeHtml(guestName)}
      </p>
    </div>
    ${outcomeHtml}
    ${
      data.link
        ? `
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 0 auto 24px;">
      <tr>
        <td style="border-radius: 6px; background-color: #2563eb;">
          <a href="${escapeHtml(data.link)}" target="_blank" style="display: inline-block; padding: 12px 24px; font-size: 16px; font-weight: 500; color: #ffffff; text-decoration: none;">
            View Details
          </a>
        </td>
      </tr>
    </table>
    `
        : ''
    }
  `

  const htmlBody = wrapEmailTemplate(subject, bodyHtml, data.organizationName || 'Zorah CRM')

  const textBody = `Test Drive Completed

Hi ${data.userName},

A test drive has been marked as completed.

Vehicle: ${vehicleInfo}
Customer: ${guestName}
${outcome ? `Outcome: ${outcome}` : ''}
${dealCreated ? '✓ Deal created from this test drive' : ''}

${data.link ? `View details: ${data.link}` : ''}

---
Sent by ${data.organizationName || 'Zorah CRM'}`

  return { subject, htmlBody, textBody }
}

/**
 * Template registry mapping notification types to renderer functions
 */
const TEMPLATE_REGISTRY: Partial<Record<NotificationEventType, TemplateRenderer>> = {
  // Test Drives
  test_drive_booked: renderTestDriveBookedTemplate,
  test_drive_reminder: renderTestDriveReminderTemplate,
  test_drive_cancelled: renderTestDriveCancelledTemplate,
  test_drive_no_show: renderTestDriveNoShowTemplate,
  test_drive_completed: renderTestDriveCompletedTemplate,
  test_drive_rescheduled: (data) => renderDefaultTemplate(data),
  test_drive_assigned: (data) => renderDefaultTemplate(data),

  // Deals
  deal_won: (data) => renderDefaultTemplate(data),
  deal_lost: (data) => renderDefaultTemplate(data),
  deal_stage_changed: (data) => renderDefaultTemplate(data),

  // Tasks
  task_assigned: (data) => renderDefaultTemplate(data),
  task_due: (data) => renderDefaultTemplate(data),
  task_overdue: (data) => renderDefaultTemplate(data),
  task_completed: (data) => renderDefaultTemplate(data),

  // Quotes
  quote_viewed: (data) => renderDefaultTemplate(data),
  quote_accepted: (data) => renderDefaultTemplate(data),
  quote_rejected: (data) => renderDefaultTemplate(data),
  quote_expired: (data) => renderDefaultTemplate(data),

  // Invoices
  invoice_paid: (data) => renderDefaultTemplate(data),
  invoice_overdue: (data) => renderDefaultTemplate(data),

  // Meetings
  meeting_booked: (data) => renderDefaultTemplate(data),
  meeting_cancelled: (data) => renderDefaultTemplate(data),
  meeting_rescheduled: (data) => renderDefaultTemplate(data),

  // Inbox
  email_received: (data) => renderDefaultTemplate(data),
  conversation_assigned: (data) => renderDefaultTemplate(data),
  mention: (data) => renderDefaultTemplate(data),

  // Sequences
  sequence_completed: (data) => renderDefaultTemplate(data),
  sequence_error: (data) => renderDefaultTemplate(data),
  sequence_reply: (data) => renderDefaultTemplate(data),

  // Contacts
  contact_created: (data) => renderDefaultTemplate(data),

  // Team
  team_member_joined: (data) => renderDefaultTemplate(data),
  team_member_left: (data) => renderDefaultTemplate(data),

  // System
  system: (data) => renderDefaultTemplate(data),
}

/**
 * Render email template for a notification type
 * Falls back to default template if specific template not found
 */
export function renderNotificationEmail(type: NotificationEventType, data: NotificationTemplateData): RenderedTemplate {
  const renderer = TEMPLATE_REGISTRY[type] || renderDefaultTemplate
  return renderer(data)
}

/**
 * Check if a specific template exists for a notification type
 */
export function hasTemplate(type: NotificationEventType): boolean {
  return type in TEMPLATE_REGISTRY
}
