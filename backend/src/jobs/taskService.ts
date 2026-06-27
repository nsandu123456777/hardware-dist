/**
 * Cloud Tasks Service
 *
 * Handles creation and management of Google Cloud Tasks for background job processing.
 * Provides a simple API for queueing jobs that will be executed by Cloud Tasks.
 *
 * Features:
 * - Automatic local fallback for development (no GCP needed)
 * - OIDC authentication for production security
 * - Task deduplication via task IDs
 * - Delayed/scheduled task execution
 * - Configurable retries per queue
 *
 * Usage:
 *   await queueEmailSync({ connectionId: 'uuid', tenantId: 'uuid' });
 *   await queueSequenceStep(data, delaySeconds);
 */

import type { protos } from '@google-cloud/tasks'
import { getCloudTasksClient, cloudTasksConfig, getQueuePath, isCloudTasksConfigured } from '../config/cloudTasks.js'
import { logger } from '../utils/logger.js'
import type {
  EmailSyncJobData,
  SequenceStepJobData,
  BulkOperationJobData,
  QuoteExpiryJobData,
  BookingReminderJobData,
  GroupAutomationJobData,
  NotificationEmailJobData,
  ScheduledMessagesJobData,
  ScheduledMessageSendJobData,
  TestDriveReminderJobData,
} from './types.js'

type ITask = protos.google.cloud.tasks.v2.ITask

/** Task endpoint paths - must match routes in tasks.routes.ts */
const TASK_ENDPOINTS = {
  EMAIL_SYNC: '/tasks/email-sync',
  SEQUENCE_STEP: '/tasks/sequence-step',
  BULK_OPERATION: '/tasks/bulk-operation',
  TRIGGER_ALL_SYNCS: '/tasks/trigger-all-syncs',
  QUOTE_EXPIRY: '/tasks/quote-expiry',
  BOOKING_REMINDER: '/tasks/booking-reminder',
  GROUP_AUTOMATION: '/tasks/group-automation',
  NOTIFICATION_EMAIL: '/tasks/notification-email',
  SCHEDULED_MESSAGES: '/tasks/scheduled-messages',
  SCHEDULED_MESSAGE_SEND: '/tasks/scheduled-message-send',
  TEST_DRIVE_REMINDER: '/tasks/test-drive-reminder',
} as const

/** Error codes from Cloud Tasks API */
const CLOUD_TASKS_ERROR_CODES = {
  ALREADY_EXISTS: 6,
  INVALID_ARGUMENT: 3,
  PERMISSION_DENIED: 7,
} as const

/** Generic task payload type */
type TaskPayload =
  | EmailSyncJobData
  | SequenceStepJobData
  | BulkOperationJobData
  | QuoteExpiryJobData
  | BookingReminderJobData
  | GroupAutomationJobData
  | NotificationEmailJobData
  | ScheduledMessagesJobData
  | ScheduledMessageSendJobData
  | TestDriveReminderJobData

/**
 * Options for creating a Cloud Task
 */
interface CreateTaskOptions {
  /** Queue name (from cloudTasksConfig.queues) */
  queue: string
  /** Unique task ID for deduplication (optional) */
  taskId?: string
  /** JSON payload to send to the endpoint */
  payload: TaskPayload
  /** HTTP endpoint path (e.g., /tasks/email-sync) */
  endpoint: string
  /** Delay in seconds before executing the task */
  delaySeconds?: number
  /** Specific time to execute the task */
  scheduleTime?: Date
}

/**
 * Result of creating a task
 */
interface CreateTaskResult {
  /** Task name (full path) if created, null if skipped */
  taskName: string | null
  /** Whether the task was created (false if duplicate or local) */
  created: boolean
  /** Execution mode: 'cloud' or 'local' */
  mode: 'cloud' | 'local'
}

/**
 * Create a Cloud Task or execute locally in development
 */
async function createTask(options: CreateTaskOptions): Promise<CreateTaskResult> {
  const { queue, taskId, payload, endpoint, delaySeconds, scheduleTime } = options

  // Local development fallback - execute immediately via HTTP
  if (!isCloudTasksConfigured()) {
    logger.debug({ queue, endpoint, taskId }, 'Cloud Tasks not configured, executing task locally')
    await executeLocalTask(endpoint, payload)
    return { taskName: null, created: true, mode: 'local' }
  }

  const client = getCloudTasksClient()
  const queuePath = getQueuePath(queue)

  // Build the task request
  const task: ITask = {
    httpRequest: {
      url: `${cloudTasksConfig.serviceUrl}${endpoint}`,
      httpMethod: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Task-Queue': queue,
      },
      body: Buffer.from(JSON.stringify(payload)).toString('base64'),
    },
  }

  // Add unique task name for deduplication if provided
  if (taskId) {
    // Sanitize task ID - only alphanumeric, hyphens, and underscores allowed
    const sanitizedId = taskId.replace(/[^a-zA-Z0-9_-]/g, '-')
    task.name = `${queuePath}/tasks/${sanitizedId}`
  }

  // Add delay/schedule if specified
  if (delaySeconds && delaySeconds > 0) {
    task.scheduleTime = {
      seconds: Math.floor(Date.now() / 1000) + delaySeconds,
    }
  } else if (scheduleTime) {
    task.scheduleTime = {
      seconds: Math.floor(scheduleTime.getTime() / 1000),
    }
  }

  // Add OIDC authentication for production security
  if (cloudTasksConfig.serviceAccountEmail) {
    task.httpRequest!.oidcToken = {
      serviceAccountEmail: cloudTasksConfig.serviceAccountEmail,
      audience: cloudTasksConfig.serviceUrl,
    }
  }

  try {
    const [response] = await client.createTask({
      parent: queuePath,
      task,
    })

    logger.info(
      {
        taskName: response.name,
        queue,
        endpoint,
        delaySeconds: delaySeconds || 0,
      },
      'Cloud Task created successfully'
    )

    return { taskName: response.name || null, created: true, mode: 'cloud' }
  } catch (error) {
    const errorCode = (error as { code?: number }).code

    // Handle duplicate task gracefully
    if (errorCode === CLOUD_TASKS_ERROR_CODES.ALREADY_EXISTS) {
      logger.debug({ taskId, queue }, 'Task already exists (deduplication), skipping')
      return { taskName: null, created: false, mode: 'cloud' }
    }

    // Log and rethrow other errors
    logger.error(
      {
        error: error instanceof Error ? error.message : 'Unknown error',
        errorCode,
        queue,
        endpoint,
        taskId,
      },
      'Failed to create Cloud Task'
    )
    throw error
  }
}

/**
 * Execute a task locally for development
 * Makes an HTTP POST to localhost with the task payload
 */
async function executeLocalTask(endpoint: string, payload: TaskPayload): Promise<void> {
  const localUrl = `http://localhost:${process.env.PORT || 4000}${endpoint}`

  try {
    const response = await fetch(localUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CloudTasks-Local': 'true',
        'X-Task-Queue': 'local-development',
      },
      body: JSON.stringify(payload),
    })

    if (!response.ok) {
      const errorText = await response.text().catch(() => 'Unknown error')
      throw new Error(`Local task failed: ${response.status} - ${errorText}`)
    }

    logger.debug({ endpoint }, 'Local task executed successfully')
  } catch (error) {
    // In local dev, if server isn't running, log warning but don't fail
    if (error instanceof Error && (error.message.includes('ECONNREFUSED') || error.message.includes('fetch failed'))) {
      logger.warn({ endpoint }, 'Could not execute local task - is the server running?')
      return
    }

    logger.error(
      {
        endpoint,
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      'Local task execution failed'
    )
    throw error
  }
}

// ============================================
// Public API - Queue-specific functions
// ============================================

/**
 * Queue an email sync job for a specific connection
 *
 * @param data - Email sync job data containing connectionId and tenantId
 * @returns Task name if created, null if skipped
 */
export async function queueEmailSync(data: EmailSyncJobData): Promise<string | null> {
  const taskId = data.connectionId === 'all' ? `sync-all-${Date.now()}` : `sync-${data.connectionId}-${Date.now()}`

  const result = await createTask({
    queue: cloudTasksConfig.queues.emailSync,
    taskId,
    payload: data,
    endpoint: TASK_ENDPOINTS.EMAIL_SYNC,
  })

  return result.taskName
}

/**
 * Queue email sync for all active connections
 * Typically called by Cloud Scheduler every 5 minutes
 *
 * @returns Task name if created, null if skipped
 */
export async function queueEmailSyncAll(): Promise<string | null> {
  const result = await createTask({
    queue: cloudTasksConfig.queues.emailSync,
    taskId: `sync-all-${Date.now()}`,
    payload: { connectionId: 'all', tenantId: 'all' } as EmailSyncJobData,
    endpoint: TASK_ENDPOINTS.EMAIL_SYNC,
  })

  return result.taskName
}

/**
 * Queue a sequence step for execution
 *
 * @param data - Sequence step job data
 * @param delaySeconds - Optional delay before executing the step (for wait steps)
 * @returns Task name if created, null if skipped
 */
export async function queueSequenceStep(data: SequenceStepJobData, delaySeconds?: number): Promise<string | null> {
  // Use a unique task ID that prevents duplicate execution
  const taskId = `seq-${data.enrollmentId}-${data.stepId}`

  const result = await createTask({
    queue: cloudTasksConfig.queues.sequenceSteps,
    taskId,
    payload: data,
    endpoint: TASK_ENDPOINTS.SEQUENCE_STEP,
    delaySeconds,
  })

  return result.taskName
}

/**
 * Queue a bulk operation (import/export/delete)
 *
 * @param data - Bulk operation job data
 * @returns Task name if created, null if skipped
 */
export async function queueBulkOperation(data: BulkOperationJobData): Promise<string | null> {
  const taskId = `bulk-${data.operation}-${data.tenantId}-${Date.now()}`

  const result = await createTask({
    queue: cloudTasksConfig.queues.bulkOperations,
    taskId,
    payload: data,
    endpoint: TASK_ENDPOINTS.BULK_OPERATION,
  })

  return result.taskName
}

/**
 * Check if Cloud Tasks is available and configured
 * Useful for health checks and conditional logic
 */
export function isTasksAvailable(): boolean {
  return isCloudTasksConfigured()
}

/**
 * Queue quote expiry check
 * Typically called by Cloud Scheduler daily to mark expired quotes
 *
 * @param data - Optional tenant filter
 * @returns Task name if created, null if skipped
 */
export async function queueQuoteExpiry(data?: QuoteExpiryJobData): Promise<string | null> {
  const taskId = `quote-expiry-${Date.now()}`

  const result = await createTask({
    queue: cloudTasksConfig.queues.emailSync, // Reuse existing queue
    taskId,
    payload: data || {},
    endpoint: TASK_ENDPOINTS.QUOTE_EXPIRY,
  })

  return result.taskName
}

/**
 * Queue booking reminder job
 * Typically called by Cloud Scheduler every 15-30 minutes
 * Sends 24h and 1h reminders for upcoming meetings
 *
 * @param data - Optional tenant filter
 * @returns Task name if created, null if skipped
 */
export async function queueBookingReminder(data?: BookingReminderJobData): Promise<string | null> {
  const taskId = `booking-reminder-${Date.now()}`

  const result = await createTask({
    queue: cloudTasksConfig.queues.emailSync, // Reuse existing queue
    taskId,
    payload: data || {},
    endpoint: TASK_ENDPOINTS.BOOKING_REMINDER,
  })

  return result.taskName
}

/**
 * Queue a group automation action for execution
 *
 * @param data - Group automation job data
 * @returns Task name if created, null if skipped
 */
export async function queueGroupAutomation(data: GroupAutomationJobData): Promise<string | null> {
  // Unique task ID to prevent duplicate executions
  const taskId = `auto-${data.executionId}`

  const result = await createTask({
    queue: cloudTasksConfig.queues.emailSync, // Reuse existing queue
    taskId,
    payload: data,
    endpoint: TASK_ENDPOINTS.GROUP_AUTOMATION,
  })

  return result.taskName
}

/**
 * Queue a notification email job
 * Sends notification via email after preference check
 *
 * @param data - Notification email job data
 * @returns Task name if created, null if skipped
 */
export async function queueNotificationEmail(data: NotificationEmailJobData): Promise<string | null> {
  // Unique task ID to prevent duplicate sends
  const taskId = `notif-email-${data.notificationId}`

  const result = await createTask({
    queue: cloudTasksConfig.queues.emailSync, // Reuse existing queue
    taskId,
    payload: data,
    endpoint: TASK_ENDPOINTS.NOTIFICATION_EMAIL,
  })

  return result.taskName
}

/**
 * Queue scheduled messages processing job
 * Typically called by Cloud Scheduler every minute to process due messages
 *
 * @param data - Optional tenant filter
 * @returns Task name if created, null if skipped
 */
export async function queueScheduledMessages(data?: ScheduledMessagesJobData): Promise<string | null> {
  const taskId = `scheduled-messages-${Date.now()}`

  const result = await createTask({
    queue: cloudTasksConfig.queues.emailSync, // Reuse existing queue
    taskId,
    payload: data || {},
    endpoint: TASK_ENDPOINTS.SCHEDULED_MESSAGES,
  })

  return result.taskName
}

/**
 * Queue a single scheduled message for sending
 *
 * @param data - Scheduled message send job data
 * @returns Task name if created, null if skipped
 */
export async function queueScheduledMessageSend(data: ScheduledMessageSendJobData): Promise<string | null> {
  // Unique task ID to prevent duplicate sends
  const taskId = `sched-msg-${data.scheduledMessageId}`

  const result = await createTask({
    queue: cloudTasksConfig.queues.emailSync, // Reuse existing queue
    taskId,
    payload: data,
    endpoint: TASK_ENDPOINTS.SCHEDULED_MESSAGE_SEND,
  })

  return result.taskName
}

/**
 * Queue a test drive reminder job
 * Sends reminder to sales rep and optionally customer before test drive
 *
 * @param data - Test drive reminder job data
 * @param scheduleTime - Optional scheduled time for the reminder
 * @returns Task name if created, null if skipped
 */
export async function queueTestDriveReminder(
  data: TestDriveReminderJobData,
  scheduleTime?: Date
): Promise<string | null> {
  // Unique task ID to prevent duplicate reminders
  const taskId = `td-reminder-${data.reminderType}-${data.testDriveId}`

  const result = await createTask({
    queue: cloudTasksConfig.queues.emailSync, // Reuse existing queue
    taskId,
    payload: data,
    endpoint: TASK_ENDPOINTS.TEST_DRIVE_REMINDER,
    scheduleTime,
  })

  return result.taskName
}

/** TaskType union for generic scheduling */
export type TaskType = keyof typeof TASK_ENDPOINTS

/**
 * Generic task scheduling function
 * Used by services that need flexible task scheduling
 *
 * @param type - Task type (endpoint key)
 * @param payload - Task payload
 * @param options - Scheduling options
 */
export async function scheduleTask(
  type: TaskType,
  payload: TaskPayload,
  options?: {
    scheduleTime?: Date
    deduplicationId?: string
  }
): Promise<string | null> {
  const endpoint = TASK_ENDPOINTS[type]
  const taskId = options?.deduplicationId || `${type}-${Date.now()}`

  const result = await createTask({
    queue: cloudTasksConfig.queues.emailSync,
    taskId,
    payload,
    endpoint,
    scheduleTime: options?.scheduleTime,
  })

  return result.taskName
}
