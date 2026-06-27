/**
 * Job Types
 *
 * Type definitions for all background job payloads.
 */

/**
 * Email sync job data - syncs emails from an IMAP connection
 */
export interface EmailSyncJobData {
  /** Connection ID to sync, or 'all' for all connections */
  connectionId: string
  /** Tenant ID for the connection */
  tenantId: string
  /** User who triggered the sync (optional) */
  userId?: string
  /** Whether to do a full sync vs just recent emails */
  fullSync?: boolean
}

/**
 * Sequence step job data - executes a single step in an email sequence
 */
export interface SequenceStepJobData {
  /** Enrollment ID */
  enrollmentId: string
  /** Step ID to execute */
  stepId: string
  /** Contact ID receiving the sequence */
  contactId: string
  /** Tenant ID */
  tenantId: string
}

/**
 * Bulk operation job data - handles import/export/delete operations
 */
export interface BulkOperationJobData {
  /** Type of operation */
  operation: 'import' | 'export' | 'delete'
  /** Entity type being operated on */
  entityType: 'contacts' | 'companies' | 'deals'
  /** Tenant ID */
  tenantId: string
  /** User who initiated the operation */
  userId: string
  /** Operation-specific data */
  data: Record<string, unknown>
}

/**
 * Quote expiry job data - marks expired quotes
 */
export interface QuoteExpiryJobData {
  /** Run for all tenants or a specific tenant */
  tenantId?: string
}

/**
 * Booking reminder job data - sends meeting reminders
 */
export interface BookingReminderJobData {
  /** Run for all tenants or a specific tenant */
  tenantId?: string
}

/**
 * Group automation job data - executes automation actions
 */
export interface GroupAutomationJobData {
  /** Execution ID for tracking */
  executionId: string
  /** Automation ID */
  automationId: string
  /** Contact ID to process */
  contactId: string
  /** Tenant ID */
  tenantId: string
  /** Action type */
  actionType: 'start_sequence' | 'send_notification' | 'update_field' | 'webhook'
  /** Action configuration */
  actionConfig: Record<string, unknown>
}

/**
 * All job names in the system
 */
export type JobNames =
  | 'email-sync'
  | 'email-sync-all'
  | 'sequence-step'
  | 'bulk-operation'
  | 'quote-expiry'
  | 'booking-reminder'
  | 'group-automation'
  | 'notification-email'
  | 'scheduled-messages'
  | 'scheduled-message-send'
  | 'test-drive-reminder'

/**
 * Job result for email sync
 */
export interface EmailSyncJobResult {
  synced: number
  errors?: number
}

/**
 * Job result for sequence step
 */
export interface SequenceStepJobResult {
  sent: boolean
  error?: string
}

/**
 * Job result for bulk operations
 */
export interface BulkOperationJobResult {
  success: boolean
  processed: number
  errors: number
  details?: Record<string, unknown>
}

/**
 * Notification email job data - sends notification via email
 */
export interface NotificationEmailJobData {
  /** Notification ID to send */
  notificationId: string
  /** User ID receiving the email */
  userId: string
  /** Tenant ID */
  tenantId: string
  /** Notification type */
  type: string
}

/**
 * Task reminders job data - sends reminders for due/overdue tasks
 */
export interface TaskRemindersJobData {
  /** Run for all tenants or a specific tenant */
  tenantId?: string
}

/**
 * Invoice overdue check job data - sends reminders for overdue invoices
 */
export interface InvoiceOverdueJobData {
  /** Run for all tenants or a specific tenant */
  tenantId?: string
}

/**
 * Scheduled messages job data - processes pending scheduled messages
 */
export interface ScheduledMessagesJobData {
  /** Run for all tenants or a specific tenant */
  tenantId?: string
}

/**
 * Single scheduled message job data - sends one scheduled message
 */
export interface ScheduledMessageSendJobData {
  /** Scheduled message ID to send */
  scheduledMessageId: string
}

/**
 * Test drive reminder job data - sends reminder for an upcoming test drive
 */
export interface TestDriveReminderJobData {
  /** Test drive ID to send reminder for */
  testDriveId: string
  /** Reminder type: 24h or 1h before */
  reminderType: '24h' | '1h'
}
