/**
 * Background Jobs Module
 *
 * Exports all job-related functionality for use throughout the application.
 * Uses Google Cloud Tasks for serverless background job processing.
 *
 * In production:
 * - Tasks are queued to Cloud Tasks and executed via HTTP endpoints
 * - Cloud Scheduler triggers periodic jobs (email sync every 5 minutes)
 *
 * In development:
 * - Tasks execute synchronously via local HTTP calls
 * - No Cloud Tasks infrastructure required
 */

// Types
export type {
  EmailSyncJobData,
  SequenceStepJobData,
  BulkOperationJobData,
  NotificationEmailJobData,
  ScheduledMessagesJobData,
  ScheduledMessageSendJobData,
  TestDriveReminderJobData,
  JobNames,
  EmailSyncJobResult,
  SequenceStepJobResult,
  BulkOperationJobResult,
} from './types.js'

// Task Service - Cloud Tasks integration
export {
  queueEmailSync,
  queueEmailSyncAll,
  queueSequenceStep,
  queueBulkOperation,
  queueNotificationEmail,
  queueScheduledMessages,
  queueScheduledMessageSend,
  queueTestDriveReminder,
  scheduleTask,
  isTasksAvailable,
} from './taskService.js'

export type { TaskType } from './taskService.js'
