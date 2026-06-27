/**
 * Notification Event Types
 * Maps notification types to their payload structure
 */

export type NotificationEventType =
  // Deals
  | 'deal_won'
  | 'deal_lost'
  | 'deal_stage_changed'
  // Tasks
  | 'task_assigned'
  | 'task_due'
  | 'task_overdue'
  | 'task_completed'
  // Quotes
  | 'quote_viewed'
  | 'quote_accepted'
  | 'quote_rejected'
  | 'quote_expired'
  // Invoices
  | 'invoice_paid'
  | 'invoice_overdue'
  // Meetings
  | 'meeting_booked'
  | 'meeting_cancelled'
  | 'meeting_rescheduled'
  // Inbox
  | 'email_received'
  | 'conversation_assigned'
  | 'mention'
  // Sequences
  | 'sequence_completed'
  | 'sequence_error'
  | 'sequence_reply'
  // Contacts
  | 'contact_created'
  // Team
  | 'team_member_joined'
  | 'team_member_left'
  // Trade-Ins
  | 'trade_in_submitted'
  | 'trade_in_appraised'
  | 'trade_in_approval_requested'
  | 'trade_in_approved'
  | 'trade_in_rejected'
  | 'trade_in_converted'
  // Test Drives
  | 'test_drive_booked'
  | 'test_drive_reminder'
  | 'test_drive_cancelled'
  | 'test_drive_rescheduled'
  | 'test_drive_no_show'
  | 'test_drive_completed'
  | 'test_drive_assigned'
  // System
  | 'system'

/**
 * Base notification event structure
 */
export interface NotificationEvent {
  type: NotificationEventType
  tenantId: string
  userId: string // Recipient
  title: string
  message?: string
  link?: string
  metadata?: Record<string, unknown>
}

/**
 * Map event types to preference field names (camelCase)
 */
export const EVENT_TO_PREFERENCE_FIELD: Record<NotificationEventType, string> = {
  deal_won: 'dealWon',
  deal_lost: 'dealLost',
  deal_stage_changed: 'dealStageChanged',
  task_assigned: 'taskAssigned',
  task_due: 'taskDueSoon',
  task_overdue: 'taskOverdue',
  task_completed: 'taskCompleted',
  quote_viewed: 'quoteViewed',
  quote_accepted: 'quoteAccepted',
  quote_rejected: 'quoteRejected',
  quote_expired: 'quoteExpired',
  invoice_paid: 'invoicePaid',
  invoice_overdue: 'invoiceOverdue',
  meeting_booked: 'meetingBooked',
  meeting_cancelled: 'meetingCancelled',
  meeting_rescheduled: 'meetingRescheduled',
  email_received: 'emailReceived',
  conversation_assigned: 'conversationAssigned',
  mention: 'mention',
  sequence_completed: 'sequenceCompleted',
  sequence_error: 'sequenceError',
  sequence_reply: 'sequenceReply',
  contact_created: 'contactCreated',
  team_member_joined: 'teamMemberJoined',
  team_member_left: 'teamMemberLeft',
  trade_in_submitted: 'tradeInUpdates',
  trade_in_appraised: 'tradeInUpdates',
  trade_in_approval_requested: 'tradeInApprovals',
  trade_in_approved: 'tradeInUpdates',
  trade_in_rejected: 'tradeInUpdates',
  trade_in_converted: 'tradeInUpdates',
  // Test Drives - maps to user notification preferences
  test_drive_booked: 'testDriveBooked',
  test_drive_reminder: 'testDriveReminder',
  test_drive_cancelled: 'testDriveCancelled',
  test_drive_rescheduled: 'testDriveRescheduled',
  test_drive_no_show: 'testDriveNoShow',
  test_drive_completed: 'testDriveCompleted',
  test_drive_assigned: 'testDriveAssigned',
  system: 'system', // System notifications always sent
}
