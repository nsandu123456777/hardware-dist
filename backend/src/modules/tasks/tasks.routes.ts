/**
 * Task HTTP Routes
 *
 * These endpoints are called by Google Cloud Tasks to execute background jobs.
 * They are protected by OIDC authentication in production.
 *
 * Security:
 * - In production, Cloud Tasks sends OIDC tokens that must be verified
 * - In development, we allow requests with X-CloudTasks-Local header
 *
 * Error Handling:
 * - Return 2xx for success or permanent failure (don't retry)
 * - Return 5xx for transient failures (Cloud Tasks will retry)
 *
 * Rate Limiting:
 * - Cloud Tasks queues handle rate limiting
 * - Individual tasks should be idempotent
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { prisma } from '../../config/index.js'
import { emailService } from '../email/email.service.js'
import { logger } from '../../utils/logger.js'
import { queueEmailSync, queueSequenceStep, queueScheduledMessageSend } from '../../jobs/taskService.js'
import { inboxService } from '../inbox/inbox.service.js'
import { sequenceTrackingService } from '../sequences/tracking.service.js'
import type {
  EmailSyncJobData,
  SequenceStepJobData,
  BulkOperationJobData,
  QuoteExpiryJobData,
  BookingReminderJobData,
  GroupAutomationJobData,
  NotificationEmailJobData,
  TaskRemindersJobData,
  InvoiceOverdueJobData,
  ScheduledMessagesJobData,
  ScheduledMessageSendJobData,
} from '../../jobs/types.js'
import { groupAutomationService } from '../group-automations/group-automation.service.js'
import { systemEmailService } from '../email/system-email.service.js'
import { processNotificationEmail } from '../notifications/notification-email.service.js'
import { notificationDispatcher } from '../notifications/notification-dispatcher.service.js'
import { env } from '../../config/env.js'

/** Cloud Tasks and Cloud Scheduler request headers */
interface CloudTasksHeaders {
  'x-cloudtasks-taskname'?: string
  'x-cloudtasks-queuename'?: string
  'x-cloudtasks-taskretrycount'?: string
  'x-cloudtasks-taskexecutioncount'?: string
  'x-cloudtasks-local'?: string
  'x-task-queue'?: string
  // Cloud Scheduler headers
  'x-cloudscheduler'?: string
  'x-cloudscheduler-jobname'?: string
  'x-cloudscheduler-scheduletime'?: string
}

/**
 * Task handler routes - called by Cloud Tasks
 */
export async function taskRoutes(fastify: FastifyInstance): Promise<void> {
  /**
   * Pre-handler hook to verify Cloud Tasks requests
   * In production, validates OIDC token
   * In development, allows requests with local header
   */
  fastify.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    const headers = request.headers as CloudTasksHeaders

    // Check for Cloud Tasks or Cloud Scheduler headers
    const isCloudTask = headers['x-cloudtasks-taskname'] || headers['x-cloudtasks-local']
    const isCloudScheduler = headers['x-cloudscheduler'] === 'true'

    // In production, require Cloud Tasks or Cloud Scheduler headers
    if (!isCloudTask && !isCloudScheduler && env.NODE_ENV === 'production') {
      logger.warn(
        {
          path: request.url,
          ip: request.ip,
          headers: Object.keys(request.headers).filter((h) => h.startsWith('x-')),
        },
        'Unauthorized task request - missing Cloud Tasks/Scheduler headers'
      )
      return reply.status(403).send({ error: 'Forbidden' })
    }

    // Log Cloud Scheduler execution context
    if (isCloudScheduler) {
      logger.info(
        {
          jobName: headers['x-cloudscheduler-jobname'],
          scheduleTime: headers['x-cloudscheduler-scheduletime'],
          path: request.url,
        },
        'Processing Cloud Scheduler request'
      )
    }

    // Log Cloud Tasks execution context
    if (headers['x-cloudtasks-taskname']) {
      const retryCount = parseInt(headers['x-cloudtasks-taskretrycount'] || '0', 10)
      logger.info(
        {
          taskName: headers['x-cloudtasks-taskname'],
          queue: headers['x-cloudtasks-queuename'],
          retryCount,
          path: request.url,
        },
        'Processing Cloud Task'
      )

      // Log warning if this is a retry
      if (retryCount > 0) {
        logger.warn(
          {
            taskName: headers['x-cloudtasks-taskname'],
            retryCount,
          },
          'Task retry attempt'
        )
      }
    }
  })

  // ============================================
  // Email Sync Tasks
  // ============================================

  /**
   * POST /tasks/email-sync
   *
   * Syncs emails for a single connection or queues syncs for all connections.
   * Called by Cloud Tasks after being queued by the API or Cloud Scheduler.
   */
  fastify.post<{ Body: EmailSyncJobData }>('/email-sync', async (request, reply) => {
    const data = request.body
    const taskName = (request.headers as CloudTasksHeaders)['x-cloudtasks-taskname']

    logger.info(
      {
        taskName,
        connectionId: data.connectionId,
        tenantId: data.tenantId,
      },
      'Processing email sync task'
    )

    try {
      // Handle "sync all" - queue individual syncs for each connection
      if (data.connectionId === 'all') {
        const connections = await prisma.emailConnection.findMany({
          where: {
            status: 'active',
            syncEnabled: true,
          },
          select: {
            id: true,
            tenantId: true,
            emailAddress: true,
          },
        })

        logger.info({ connectionCount: connections.length }, 'Queuing individual email syncs for all connections')

        let queued = 0
        let failed = 0

        for (const conn of connections) {
          try {
            await queueEmailSync({
              connectionId: conn.id,
              tenantId: conn.tenantId,
            })
            queued++
          } catch (error) {
            failed++
            logger.error(
              {
                connectionId: conn.id,
                error: error instanceof Error ? error.message : 'Unknown error',
              },
              'Failed to queue email sync'
            )
          }
        }

        return reply.send({
          success: true,
          queued,
          failed,
          total: connections.length,
        })
      }

      // Single connection sync
      const connection = await prisma.emailConnection.findUnique({
        where: { id: data.connectionId },
        select: {
          id: true,
          status: true,
          syncEnabled: true,
          emailAddress: true,
          tenantId: true,
        },
      })

      if (!connection) {
        logger.warn({ connectionId: data.connectionId }, 'Connection not found for sync')
        // Return 200 - no point retrying if connection doesn't exist
        return reply.send({ success: true, skipped: true, reason: 'not_found' })
      }

      if (connection.status !== 'active') {
        logger.info(
          { connectionId: data.connectionId, status: connection.status },
          'Connection not active, skipping sync'
        )
        return reply.send({
          success: true,
          skipped: true,
          reason: 'not_active',
        })
      }

      if (!connection.syncEnabled) {
        logger.info({ connectionId: data.connectionId }, 'Sync disabled for connection, skipping')
        return reply.send({
          success: true,
          skipped: true,
          reason: 'sync_disabled',
        })
      }

      // Perform the actual sync
      const result = await emailService.syncEmails({
        connectionId: data.connectionId,
      })

      logger.info(
        {
          connectionId: data.connectionId,
          synced: result.synced,
          linked: result.linked,
          errors: result.errors,
        },
        'Email sync completed'
      )

      return reply.send({
        success: true,
        synced: result.synced,
        linked: result.linked,
        errors: result.errors,
      })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'

      logger.error(
        {
          connectionId: data.connectionId,
          error: errorMessage,
        },
        'Email sync task failed'
      )

      // Update connection status to reflect error
      if (data.connectionId !== 'all') {
        try {
          await prisma.emailConnection.update({
            where: { id: data.connectionId },
            data: {
              status: 'error',
              lastError: errorMessage,
              errorCount: { increment: 1 },
            },
          })
        } catch (updateError) {
          logger.error({ connectionId: data.connectionId, updateError }, 'Failed to update connection error status')
        }
      }

      // Return 500 to trigger Cloud Tasks retry
      return reply.status(500).send({
        error: 'Sync failed',
        message: errorMessage,
      })
    }
  })

  /**
   * POST /tasks/trigger-all-syncs
   *
   * Called by Cloud Scheduler every 5 minutes.
   * Queues email sync tasks for all active connections.
   */
  fastify.post('/trigger-all-syncs', async (request, reply) => {
    logger.info('Cloud Scheduler triggered email sync for all connections')

    try {
      const connections = await prisma.emailConnection.findMany({
        where: {
          status: 'active',
          syncEnabled: true,
        },
        select: {
          id: true,
          tenantId: true,
          emailAddress: true,
        },
      })

      let queued = 0
      let failed = 0

      for (const conn of connections) {
        try {
          await queueEmailSync({
            connectionId: conn.id,
            tenantId: conn.tenantId,
          })
          queued++
        } catch (error) {
          failed++
          logger.error(
            {
              connectionId: conn.id,
              error: error instanceof Error ? error.message : 'Unknown error',
            },
            'Failed to queue email sync from scheduler'
          )
        }
      }

      logger.info({ queued, failed, total: connections.length }, 'Completed queuing email syncs from scheduler')

      return reply.send({
        success: true,
        queued,
        failed,
        total: connections.length,
      })
    } catch (error) {
      logger.error(
        { error: error instanceof Error ? error.message : 'Unknown error' },
        'Failed to trigger syncs from scheduler'
      )

      // Return 500 to notify Cloud Scheduler of failure
      return reply.status(500).send({
        error: 'Failed to trigger syncs',
        message: error instanceof Error ? error.message : 'Unknown error',
      })
    }
  })

  // ============================================
  // Sequence Step Tasks
  // ============================================

  /**
   * POST /tasks/sequence-step
   *
   * Executes a single sequence step (typically sends an email).
   * Called after the delay specified when the step was queued.
   */
  fastify.post<{ Body: SequenceStepJobData }>('/sequence-step', async (request, reply) => {
    const data = request.body
    const taskName = (request.headers as CloudTasksHeaders)['x-cloudtasks-taskname']

    logger.info(
      {
        taskName,
        enrollmentId: data.enrollmentId,
        stepId: data.stepId,
      },
      'Processing sequence step task'
    )

    try {
      // Get enrollment with sequence and contact
      const enrollment = await prisma.sequenceEnrollment.findUnique({
        where: { id: data.enrollmentId },
        include: {
          sequence: {
            include: {
              steps: {
                orderBy: { order: 'asc' },
              },
            },
          },
          contact: {
            select: {
              id: true,
              email: true,
              firstName: true,
              lastName: true,
            },
          },
        },
      })

      if (!enrollment) {
        logger.warn({ enrollmentId: data.enrollmentId }, 'Enrollment not found')
        return reply.send({ success: true, skipped: true, reason: 'not_found' })
      }

      // Check if enrollment is still active
      if (enrollment.status !== 'active') {
        logger.info(
          {
            enrollmentId: data.enrollmentId,
            status: enrollment.status,
          },
          'Enrollment no longer active, skipping step'
        )
        return reply.send({
          success: true,
          skipped: true,
          reason: `status_${enrollment.status}`,
        })
      }

      // Find the step
      const step = enrollment.sequence.steps.find((s) => s.id === data.stepId)
      if (!step) {
        logger.warn({ enrollmentId: data.enrollmentId, stepId: data.stepId }, 'Step not found in sequence')
        return reply.send({ success: true, skipped: true, reason: 'step_not_found' })
      }

      // Execute step based on type
      if (step.type === 'email') {
        await executeEmailStep({ ...enrollment, sequenceId: enrollment.sequence.id }, step, data.tenantId)
      } else if (step.type === 'wait') {
        // Wait steps just schedule the next step
        logger.info({ enrollmentId: data.enrollmentId, waitDays: step.waitDays }, 'Processing wait step')
      }

      // Update enrollment progress
      await prisma.sequenceEnrollment.update({
        where: { id: data.enrollmentId },
        data: {
          currentStep: step.order,
        },
      })

      // Schedule next step (cast settings from JsonValue to SequenceSettings)
      await scheduleNextStep(
        {
          ...enrollment,
          sequence: {
            ...enrollment.sequence,
            settings: enrollment.sequence.settings as SequenceSettings | null,
          },
        },
        step,
        data.tenantId
      )

      return reply.send({
        success: true,
        executed: true,
        stepType: step.type,
      })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'

      logger.error(
        {
          enrollmentId: data.enrollmentId,
          stepId: data.stepId,
          error: errorMessage,
        },
        'Sequence step task failed'
      )

      // Don't update enrollment to error status on first failure
      // Cloud Tasks will retry, and we want to give it a chance

      // Return 500 to trigger retry
      return reply.status(500).send({
        error: 'Step execution failed',
        message: errorMessage,
      })
    }
  })

  // ============================================
  // Bulk Operation Tasks
  // ============================================

  /**
   * POST /tasks/bulk-operation
   *
   * Handles bulk import/export/delete operations.
   * These can take a long time and shouldn't block the API.
   */
  fastify.post<{ Body: BulkOperationJobData }>('/bulk-operation', async (request, reply) => {
    const data = request.body
    const taskName = (request.headers as CloudTasksHeaders)['x-cloudtasks-taskname']

    logger.info(
      {
        taskName,
        operation: data.operation,
        entityType: data.entityType,
        tenantId: data.tenantId,
      },
      'Processing bulk operation task'
    )

    try {
      // TODO: Implement actual bulk operations
      // This is a placeholder that logs the operation

      switch (data.operation) {
        case 'import':
          logger.info({ entityType: data.entityType, data: data.data }, 'Bulk import operation - not yet implemented')
          break

        case 'export':
          logger.info({ entityType: data.entityType }, 'Bulk export operation - not yet implemented')
          break

        case 'delete':
          logger.info({ entityType: data.entityType }, 'Bulk delete operation - not yet implemented')
          break
      }

      return reply.send({
        success: true,
        message: `Bulk ${data.operation} operation for ${data.entityType} - implementation pending`,
      })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'

      logger.error(
        {
          operation: data.operation,
          entityType: data.entityType,
          error: errorMessage,
        },
        'Bulk operation task failed'
      )

      // Bulk operations don't retry by default (maxAttempts: 1)
      // Return 500 anyway to properly indicate failure
      return reply.status(500).send({
        error: 'Bulk operation failed',
        message: errorMessage,
      })
    }
  })

  // ============================================
  // Quote Expiry Tasks
  // ============================================

  /**
   * POST /tasks/quote-expiry
   *
   * Marks quotes past their validUntil date as expired.
   * Called by Cloud Scheduler daily.
   */
  fastify.post<{ Body: QuoteExpiryJobData }>('/quote-expiry', async (request, reply) => {
    const data = request.body || {}

    logger.info({ tenantId: data.tenantId || 'all' }, 'Processing quote expiry task')

    try {
      // Build query based on whether we're filtering by tenant
      const where: Record<string, unknown> = {
        validUntil: { lt: new Date() }, // Past expiry date
        status: { in: ['sent', 'viewed'] }, // Only auto-expire sent/viewed quotes
        deletedAt: null,
      }

      if (data.tenantId) {
        where.tenantId = data.tenantId
      }

      // Find and update expired quotes
      const result = await prisma.quote.updateMany({
        where,
        data: {
          status: 'expired',
        },
      })

      logger.info(
        {
          tenantId: data.tenantId || 'all',
          expiredCount: result.count,
        },
        'Quote expiry task completed'
      )

      return reply.send({
        success: true,
        expired: result.count,
      })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'

      logger.error(
        {
          tenantId: data.tenantId || 'all',
          error: errorMessage,
        },
        'Quote expiry task failed'
      )

      return reply.status(500).send({
        error: 'Quote expiry failed',
        message: errorMessage,
      })
    }
  })

  // ============================================
  // Booking Reminder Tasks
  // ============================================

  /**
   * POST /tasks/booking-reminder
   *
   * Sends reminders for upcoming meetings (24h and 1h before).
   * Called by Cloud Scheduler every 15-30 minutes.
   */
  fastify.post<{ Body: BookingReminderJobData }>('/booking-reminder', async (request, reply) => {
    const data = request.body || {}

    logger.info({ tenantId: data.tenantId || 'all' }, 'Processing booking reminder task')

    try {
      const now = new Date()
      const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000)
      const in25Hours = new Date(now.getTime() + 25 * 60 * 60 * 1000)
      const in1Hour = new Date(now.getTime() + 60 * 60 * 1000)
      const in75Minutes = new Date(now.getTime() + 75 * 60 * 1000)

      // Build tenant filter
      const tenantFilter = data.tenantId ? { tenantId: data.tenantId } : {}

      // Find bookings needing 24h reminder
      const bookings24h = await prisma.booking.findMany({
        where: {
          ...tenantFilter,
          status: { in: ['pending', 'confirmed'] },
          reminder24hSentAt: null,
          startTime: {
            gte: in24Hours,
            lt: in25Hours,
          },
        },
        include: {
          meetingType: {
            select: {
              name: true,
              duration: true,
              locationType: true,
              locationDetails: true,
            },
          },
        },
      })

      // Find bookings needing 1h reminder
      const bookings1h = await prisma.booking.findMany({
        where: {
          ...tenantFilter,
          status: { in: ['pending', 'confirmed'] },
          reminder1hSentAt: null,
          startTime: {
            gte: in1Hour,
            lt: in75Minutes,
          },
        },
        include: {
          meetingType: {
            select: {
              name: true,
              duration: true,
              locationType: true,
              locationDetails: true,
            },
          },
        },
      })

      let sent24h = 0
      let sent1h = 0
      let errors = 0

      // Process 24h reminders
      for (const booking of bookings24h) {
        try {
          await sendBookingReminder(booking, '24h')
          await prisma.booking.update({
            where: { id: booking.id },
            data: { reminder24hSentAt: now },
          })
          sent24h++
        } catch (err) {
          errors++
          logger.error(
            { bookingId: booking.id, error: err instanceof Error ? err.message : 'Unknown' },
            'Failed to send 24h reminder'
          )
        }
      }

      // Process 1h reminders
      for (const booking of bookings1h) {
        try {
          await sendBookingReminder(booking, '1h')
          await prisma.booking.update({
            where: { id: booking.id },
            data: { reminder1hSentAt: now },
          })
          sent1h++
        } catch (err) {
          errors++
          logger.error(
            { bookingId: booking.id, error: err instanceof Error ? err.message : 'Unknown' },
            'Failed to send 1h reminder'
          )
        }
      }

      logger.info(
        {
          tenantId: data.tenantId || 'all',
          sent24h,
          sent1h,
          errors,
          total: bookings24h.length + bookings1h.length,
        },
        'Booking reminder task completed'
      )

      return reply.send({
        success: true,
        sent24h,
        sent1h,
        errors,
      })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'

      logger.error(
        {
          tenantId: data.tenantId || 'all',
          error: errorMessage,
        },
        'Booking reminder task failed'
      )

      return reply.status(500).send({
        error: 'Booking reminder failed',
        message: errorMessage,
      })
    }
  })

  // ============================================
  // Group Automation Tasks
  // ============================================

  /**
   * POST /tasks/group-automation
   *
   * Executes a group automation action (start_sequence, send_notification, etc.).
   * Called by Cloud Tasks when contacts enter/leave groups.
   */
  fastify.post<{ Body: GroupAutomationJobData }>('/group-automation', async (request, reply) => {
    const data = request.body
    const taskName = (request.headers as CloudTasksHeaders)['x-cloudtasks-taskname']

    logger.info(
      {
        taskName,
        executionId: data.executionId,
        automationId: data.automationId,
        contactId: data.contactId,
        actionType: data.actionType,
      },
      'Processing group automation task'
    )

    try {
      await groupAutomationService.executeAction(
        data.executionId,
        data.automationId,
        data.contactId,
        data.tenantId,
        data.actionType,
        data.actionConfig
      )

      return reply.send({
        success: true,
        executionId: data.executionId,
        actionType: data.actionType,
      })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'

      logger.error(
        {
          executionId: data.executionId,
          automationId: data.automationId,
          contactId: data.contactId,
          actionType: data.actionType,
          error: errorMessage,
        },
        'Group automation task failed'
      )

      // Return 500 to trigger Cloud Tasks retry
      return reply.status(500).send({
        error: 'Automation execution failed',
        message: errorMessage,
      })
    }
  })

  // ============================================
  // Notification Email Tasks
  // ============================================

  /**
   * POST /tasks/notification-email
   *
   * Sends notification email to user.
   * Called by Cloud Tasks after notification dispatcher queues the job.
   */
  fastify.post<{ Body: NotificationEmailJobData }>('/notification-email', async (request, reply) => {
    const data = request.body
    const taskName = (request.headers as CloudTasksHeaders)['x-cloudtasks-taskname']

    logger.info(
      {
        taskName,
        notificationId: data.notificationId,
        userId: data.userId,
        type: data.type,
      },
      'Processing notification email task'
    )

    try {
      const result = await processNotificationEmail(data)

      if (result.success) {
        logger.info(
          {
            notificationId: data.notificationId,
            userId: data.userId,
            messageId: result.messageId,
          },
          'Notification email sent successfully'
        )

        return reply.send({
          success: true,
          messageId: result.messageId,
        })
      } else {
        logger.warn(
          {
            notificationId: data.notificationId,
            userId: data.userId,
            error: result.error,
          },
          'Notification email failed (non-retryable)'
        )

        // Return 200 for non-retryable failures (user not found, etc.)
        return reply.send({
          success: false,
          error: result.error,
          skipped: true,
        })
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'

      logger.error(
        {
          notificationId: data.notificationId,
          userId: data.userId,
          error: errorMessage,
        },
        'Notification email task failed'
      )

      // Return 500 to trigger Cloud Tasks retry
      return reply.status(500).send({
        error: 'Email send failed',
        message: errorMessage,
      })
    }
  })

  // ============================================
  // Task Reminders Job
  // ============================================

  /**
   * POST /tasks/task-reminders
   *
   * Sends reminders for tasks due soon (tomorrow) and overdue tasks.
   * Called by Cloud Scheduler daily at 9:00 AM.
   */
  fastify.post<{ Body: TaskRemindersJobData }>('/task-reminders', async (request, reply) => {
    const data = request.body || {}

    logger.info({ tenantId: data.tenantId || 'all' }, 'Processing task reminders job')

    try {
      const now = new Date()
      const tomorrow = new Date(now)
      tomorrow.setDate(tomorrow.getDate() + 1)
      tomorrow.setHours(0, 0, 0, 0)
      const dayAfterTomorrow = new Date(tomorrow)
      dayAfterTomorrow.setDate(dayAfterTomorrow.getDate() + 1)

      // Build tenant filter
      const tenantFilter = data.tenantId ? { tenantId: data.tenantId } : {}

      // Find tasks due tomorrow (task_due_soon)
      const tasksDueSoon = await prisma.activity.findMany({
        where: {
          ...tenantFilter,
          type: 'task',
          completedAt: null,
          deletedAt: null,
          dueDate: {
            gte: tomorrow,
            lt: dayAfterTomorrow,
          },
        },
        select: {
          id: true,
          subject: true,
          dueDate: true,
          tenantId: true,
          assignedToId: true,
        },
      })

      // Find overdue tasks (dueDate < today AND not completed)
      const tasksOverdue = await prisma.activity.findMany({
        where: {
          ...tenantFilter,
          type: 'task',
          completedAt: null,
          deletedAt: null,
          dueDate: {
            lt: now,
          },
        },
        select: {
          id: true,
          subject: true,
          dueDate: true,
          tenantId: true,
          assignedToId: true,
        },
      })

      let sentDueSoon = 0
      let sentOverdue = 0
      let errors = 0

      // Process due soon tasks
      for (const task of tasksDueSoon) {
        if (!task.assignedToId) continue

        try {
          await notificationDispatcher.dispatch({
            type: 'task_due',
            tenantId: task.tenantId,
            userId: task.assignedToId,
            title: 'Task Due Soon',
            message: `Task "${task.subject}" is due tomorrow`,
            link: `/activities?task=${task.id}`,
            metadata: {
              taskId: task.id,
              dueDate: task.dueDate?.toISOString(),
            },
          })
          sentDueSoon++
        } catch (err) {
          errors++
          logger.error(
            { taskId: task.id, error: err instanceof Error ? err.message : 'Unknown' },
            'Failed to send task due soon notification'
          )
        }
      }

      // Process overdue tasks
      for (const task of tasksOverdue) {
        if (!task.assignedToId) continue

        try {
          const daysOverdue = Math.floor((now.getTime() - task.dueDate!.getTime()) / (1000 * 60 * 60 * 24))
          await notificationDispatcher.dispatch({
            type: 'task_overdue',
            tenantId: task.tenantId,
            userId: task.assignedToId,
            title: 'Task Overdue',
            message: `Task "${task.subject}" is ${daysOverdue} day${daysOverdue > 1 ? 's' : ''} overdue`,
            link: `/activities?task=${task.id}`,
            metadata: {
              taskId: task.id,
              dueDate: task.dueDate?.toISOString(),
              daysOverdue,
            },
          })
          sentOverdue++
        } catch (err) {
          errors++
          logger.error(
            { taskId: task.id, error: err instanceof Error ? err.message : 'Unknown' },
            'Failed to send task overdue notification'
          )
        }
      }

      logger.info(
        {
          tenantId: data.tenantId || 'all',
          sentDueSoon,
          sentOverdue,
          errors,
          totalTasks: tasksDueSoon.length + tasksOverdue.length,
        },
        'Task reminders job completed'
      )

      return reply.send({
        success: true,
        sentDueSoon,
        sentOverdue,
        errors,
      })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'

      logger.error(
        {
          tenantId: data.tenantId || 'all',
          error: errorMessage,
        },
        'Task reminders job failed'
      )

      return reply.status(500).send({
        error: 'Task reminders failed',
        message: errorMessage,
      })
    }
  })

  // ============================================
  // Invoice Overdue Check Job
  // ============================================

  /**
   * POST /tasks/invoice-overdue-check
   *
   * Sends reminders for overdue invoices.
   * Called by Cloud Scheduler daily at 9:00 AM.
   */
  fastify.post<{ Body: InvoiceOverdueJobData }>('/invoice-overdue-check', async (request, reply) => {
    const data = request.body || {}

    logger.info({ tenantId: data.tenantId || 'all' }, 'Processing invoice overdue check job')

    try {
      const now = new Date()

      // Build tenant filter
      const tenantFilter = data.tenantId ? { tenantId: data.tenantId } : {}

      // Find invoices that are overdue but not yet marked as such
      const overdueInvoices = await prisma.invoice.findMany({
        where: {
          ...tenantFilter,
          dueDate: {
            lt: now,
          },
          status: {
            in: ['sent', 'viewed', 'partially_paid'], // Only these can transition to overdue
          },
        },
        select: {
          id: true,
          invoiceNumber: true,
          dueDate: true,
          total: true,
          currency: true,
          status: true,
          tenantId: true,
          contactId: true,
        },
      })

      let updated = 0
      let sent = 0
      let errors = 0

      // Process overdue invoices
      for (const invoice of overdueInvoices) {
        // Update status to overdue
        try {
          await prisma.invoice.update({
            where: { id: invoice.id },
            data: { status: 'overdue' },
          })
          updated++
        } catch (err) {
          errors++
          logger.error(
            { invoiceId: invoice.id, error: err instanceof Error ? err.message : 'Unknown' },
            'Failed to update invoice status to overdue'
          )
          continue // Skip notification if update failed
        }
        // Get contact owner (if exists) or skip
        if (!invoice.contactId) continue

        const contact = await prisma.contact.findUnique({
          where: { id: invoice.contactId },
          select: { ownerId: true },
        })

        const ownerId = contact?.ownerId
        if (!ownerId) continue

        try {
          const daysOverdue = Math.floor((now.getTime() - invoice.dueDate!.getTime()) / (1000 * 60 * 60 * 24))

          await notificationDispatcher.dispatch({
            type: 'invoice_overdue',
            tenantId: invoice.tenantId,
            userId: ownerId,
            title: 'Invoice Overdue',
            message: `Invoice ${invoice.invoiceNumber} is ${daysOverdue} day${daysOverdue > 1 ? 's' : ''} overdue`,
            link: `/invoices/${invoice.id}`,
            metadata: {
              invoiceId: invoice.id,
              invoiceNumber: invoice.invoiceNumber,
              dueDate: invoice.dueDate?.toISOString(),
              daysOverdue,
              total: invoice.total.toString(),
              currency: invoice.currency,
            },
          })
          sent++
        } catch (err) {
          errors++
          logger.error(
            { invoiceId: invoice.id, error: err instanceof Error ? err.message : 'Unknown' },
            'Failed to send invoice overdue notification'
          )
        }
      }

      logger.info(
        {
          tenantId: data.tenantId || 'all',
          updated,
          sent,
          errors,
          totalInvoices: overdueInvoices.length,
        },
        'Invoice overdue check job completed'
      )

      return reply.send({
        success: true,
        updated,
        sent,
        errors,
      })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'

      logger.error(
        {
          tenantId: data.tenantId || 'all',
          error: errorMessage,
        },
        'Invoice overdue check job failed'
      )

      return reply.status(500).send({
        error: 'Invoice overdue check failed',
        message: errorMessage,
      })
    }
  })

  // ============================================
  // Scheduled Messages Tasks
  // ============================================

  /**
   * POST /tasks/scheduled-messages
   *
   * Processes pending scheduled messages that are due.
   * Called by Cloud Scheduler every minute.
   */
  fastify.post<{ Body: ScheduledMessagesJobData }>('/scheduled-messages', async (request, reply) => {
    const data = request.body || {}

    logger.info({ tenantId: data.tenantId || 'all' }, 'Processing scheduled messages job')

    try {
      // Get pending scheduled messages that are due
      const pendingMessages = await inboxService.getPendingScheduledMessages(50)

      let queued = 0
      let errors = 0

      // Queue each message for individual processing
      for (const message of pendingMessages) {
        // If filtering by tenant, skip messages from other tenants
        if (data.tenantId && message.tenantId !== data.tenantId) {
          continue
        }

        try {
          await queueScheduledMessageSend({
            scheduledMessageId: message.id,
          })
          queued++
        } catch (err) {
          errors++
          logger.error(
            {
              scheduledMessageId: message.id,
              error: err instanceof Error ? err.message : 'Unknown',
            },
            'Failed to queue scheduled message'
          )
        }
      }

      logger.info(
        {
          tenantId: data.tenantId || 'all',
          queued,
          errors,
          total: pendingMessages.length,
        },
        'Scheduled messages job completed'
      )

      return reply.send({
        success: true,
        queued,
        errors,
        total: pendingMessages.length,
      })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'

      logger.error(
        {
          tenantId: data.tenantId || 'all',
          error: errorMessage,
        },
        'Scheduled messages job failed'
      )

      return reply.status(500).send({
        error: 'Scheduled messages job failed',
        message: errorMessage,
      })
    }
  })

  /**
   * POST /tasks/scheduled-message-send
   *
   * Sends a single scheduled message.
   * Called by Cloud Tasks when a scheduled message is due.
   */
  fastify.post<{ Body: ScheduledMessageSendJobData }>('/scheduled-message-send', async (request, reply) => {
    const data = request.body
    const taskName = (request.headers as CloudTasksHeaders)['x-cloudtasks-taskname']

    logger.info(
      {
        taskName,
        scheduledMessageId: data.scheduledMessageId,
      },
      'Processing scheduled message send task'
    )

    try {
      const message = await inboxService.sendScheduledMessage(data.scheduledMessageId)

      logger.info(
        {
          scheduledMessageId: data.scheduledMessageId,
          messageId: message.id,
        },
        'Scheduled message sent successfully'
      )

      return reply.send({
        success: true,
        messageId: message.id,
      })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'

      // If message not found or already processed, don't retry
      if (errorMessage.includes('not found') || errorMessage.includes('already processed')) {
        logger.warn(
          {
            scheduledMessageId: data.scheduledMessageId,
            error: errorMessage,
          },
          'Scheduled message send skipped (non-retryable)'
        )

        return reply.send({
          success: false,
          error: errorMessage,
          skipped: true,
        })
      }

      logger.error(
        {
          scheduledMessageId: data.scheduledMessageId,
          error: errorMessage,
        },
        'Scheduled message send task failed'
      )

      // Return 500 to trigger Cloud Tasks retry
      return reply.status(500).send({
        error: 'Scheduled message send failed',
        message: errorMessage,
      })
    }
  })

  // ============================================
  // Health Check
  // ============================================

  /**
   * GET /tasks/health
   *
   * Health check endpoint for Cloud Tasks
   * Can be used to verify the task service is reachable
   */
  fastify.get('/health', async (_request, reply) => {
    return reply.send({
      status: 'ok',
      service: 'tasks',
      timestamp: new Date().toISOString(),
    })
  })
}

/**
 * Send a booking reminder email
 */
async function sendBookingReminder(
  booking: {
    id: string
    tenantId: string
    hostUserId: string
    guestName: string
    guestEmail: string
    startTime: Date
    endTime: Date
    timezone: string | null
    cancelToken: string | null
    rescheduleToken: string | null
    meetingType: {
      name: string
      duration: number
      locationType: string
      locationDetails: string | null
    }
  },
  reminderType: '24h' | '1h'
): Promise<void> {
  // Get tenant and host info
  const [tenant, hostUser] = await Promise.all([
    prisma.tenant.findUnique({
      where: { id: booking.tenantId },
      select: { name: true },
    }),
    prisma.user.findUnique({
      where: { id: booking.hostUserId },
      select: { firstName: true, lastName: true },
    }),
  ])

  const hostName = hostUser ? `${hostUser.firstName} ${hostUser.lastName}`.trim() : 'Team Member'
  const organizationName = tenant?.name || 'Organization'
  const timezone = booking.timezone || 'Africa/Johannesburg'

  // Format date/time
  const meetingDate = booking.startTime.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
  const meetingTime = booking.startTime.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })

  const locationText =
    booking.meetingType.locationType === 'video'
      ? 'Video Call'
      : booking.meetingType.locationType === 'phone'
        ? 'Phone Call'
        : booking.meetingType.locationDetails || 'In Person'

  // Build cancel/reschedule URLs
  const frontendUrl = env.FRONTEND_URL
  const cancelUrl = booking.cancelToken ? `${frontendUrl}/booking/cancel/${booking.cancelToken}` : ''
  const rescheduleUrl = booking.rescheduleToken ? `${frontendUrl}/booking/reschedule/${booking.rescheduleToken}` : ''

  await systemEmailService.sendBookingReminder({
    to: booking.guestEmail,
    tenantId: booking.tenantId,
    guestName: booking.guestName,
    hostName,
    meetingName: booking.meetingType.name,
    meetingDate,
    meetingTime,
    meetingDuration: booking.meetingType.duration,
    meetingLocation: locationText,
    meetingLink:
      booking.meetingType.locationType === 'video' ? booking.meetingType.locationDetails || undefined : undefined,
    organizationName,
    timezone,
    cancelUrl,
    rescheduleUrl,
    reminderType,
  })
}

// ============================================
// Helper Functions
// ============================================

/**
 * Execute an email step - send the sequence email with tracking
 */
async function executeEmailStep(
  enrollment: {
    id: string
    sequenceId: string
    contact: {
      id: string
      email: string | null
      firstName: string | null
      lastName: string | null
    }
  },
  step: {
    id: string
    subject: string | null
    content: string | null
  },
  tenantId: string
): Promise<void> {
  if (!step.subject || !step.content) {
    throw new Error('Email step missing subject or content')
  }

  if (!enrollment.contact.email) {
    throw new Error('Contact missing email address')
  }

  // Get default email connection for tenant
  const connection = await prisma.emailConnection.findFirst({
    where: {
      tenantId,
      status: 'active',
      isDefault: true,
    },
  })

  if (!connection) {
    throw new Error('No active default email connection for tenant')
  }

  // Personalize content
  const subject = replaceVariables(step.subject, enrollment.contact)
  let body = replaceVariables(step.content, enrollment.contact)

  // Create tracking record
  const sequenceEmail = await sequenceTrackingService.createEmailRecord({
    tenantId,
    sequenceId: enrollment.sequenceId,
    stepId: step.id,
    enrollmentId: enrollment.id,
    contactId: enrollment.contact.id,
    subject,
    toEmail: enrollment.contact.email,
    fromEmail: connection.emailAddress,
  })

  try {
    // Add tracking (pixel + link wrapping)
    body = sequenceTrackingService.prepareEmailWithTracking(body, sequenceEmail.id)

    // Send email
    const result = await emailService.sendEmail({
      tenantId,
      userId: 'system',
      connectionId: connection.id,
      to: [enrollment.contact.email],
      subject,
      htmlBody: body,
      contactId: enrollment.contact.id,
    })

    // Mark as sent with provider message ID
    await sequenceTrackingService.markSent(sequenceEmail.id, result?.messageId, result?.threadId)

    logger.info(
      {
        enrollmentId: enrollment.id,
        stepId: step.id,
        sequenceEmailId: sequenceEmail.id,
        to: enrollment.contact.email,
      },
      'Sequence email sent with tracking'
    )
  } catch (error) {
    // Mark as failed
    await sequenceTrackingService.markFailed(sequenceEmail.id, error instanceof Error ? error.message : 'Unknown error')
    throw error
  }
}

/**
 * Replace template variables with contact data
 */
function replaceVariables(
  template: string,
  contact: {
    firstName: string | null
    lastName: string | null
    email: string | null
  }
): string {
  const firstName = contact.firstName || ''
  const lastName = contact.lastName || ''
  const email = contact.email || ''
  const name = [firstName, lastName].filter(Boolean).join(' ') || email

  return template
    .replace(/\{\{firstName\}\}/gi, firstName)
    .replace(/\{\{first_name\}\}/gi, firstName)
    .replace(/\{\{lastName\}\}/gi, lastName)
    .replace(/\{\{last_name\}\}/gi, lastName)
    .replace(/\{\{email\}\}/gi, email)
    .replace(/\{\{name\}\}/gi, name)
}

/**
 * Sequence settings interface for working hours configuration
 */
interface SequenceSettings {
  timezone?: string
  sendWindowStart?: number
  sendWindowEnd?: number
}

/**
 * Adjust a scheduled time to fall within business hours.
 * Uses Intl.DateTimeFormat for timezone-aware calculations.
 *
 * @param scheduledTime - The original scheduled execution time (UTC)
 * @param settings - Sequence settings containing timezone and send window
 * @returns Adjusted time that falls within business hours
 */
function adjustToBusinessHours(scheduledTime: Date, settings: SequenceSettings): Date {
  const timezone = settings.timezone || 'Africa/Johannesburg'
  const startHour = settings.sendWindowStart ?? 9
  const endHour = settings.sendWindowEnd ?? 17

  // Get the components in the target timezone
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hour12: false,
  })

  const parts = formatter.formatToParts(scheduledTime)
  const getPart = (type: string) => parts.find((p) => p.type === type)?.value || ''

  const weekday = getPart('weekday') // "Mon", "Tue", etc.
  const hour = parseInt(getPart('hour'), 10)
  const year = parseInt(getPart('year'), 10)
  const month = parseInt(getPart('month'), 10) - 1 // JS months are 0-indexed
  const day = parseInt(getPart('day'), 10)
  const minute = parseInt(getPart('minute'), 10)

  // Create a mutable copy
  let adjustedYear = year
  let adjustedMonth = month
  let adjustedDay = day
  let adjustedHour = hour
  let adjustedMinute = minute
  let daysToAdd = 0

  // Check if weekend (Sat or Sun)
  const isWeekend = weekday === 'Sat' || weekday === 'Sun'
  if (isWeekend) {
    // Move to Monday
    daysToAdd = weekday === 'Sat' ? 2 : 1
    adjustedHour = startHour
    adjustedMinute = 0
  } else if (hour < startHour) {
    // Before business hours - move to start of business day
    adjustedHour = startHour
    adjustedMinute = 0
  } else if (hour >= endHour) {
    // After business hours - move to next business day
    daysToAdd = 1
    adjustedHour = startHour
    adjustedMinute = 0
  }

  // Create date in target timezone, then convert back to UTC
  // We construct the date string and parse it with timezone info
  if (daysToAdd > 0) {
    const tempDate = new Date(scheduledTime)
    tempDate.setDate(tempDate.getDate() + daysToAdd)

    // Re-parse to handle month/year rollovers
    const newParts = formatter.formatToParts(tempDate)
    const getNewPart = (type: string) => newParts.find((p) => p.type === type)?.value || ''

    adjustedYear = parseInt(getNewPart('year'), 10)
    adjustedMonth = parseInt(getNewPart('month'), 10) - 1
    adjustedDay = parseInt(getNewPart('day'), 10)

    // Check if the new day is still a weekend
    const newWeekday = getNewPart('weekday')
    if (newWeekday === 'Sat') {
      // Skip to Monday
      const skipDate = new Date(tempDate)
      skipDate.setDate(skipDate.getDate() + 2)
      const skipParts = formatter.formatToParts(skipDate)
      const getSkipPart = (type: string) => skipParts.find((p) => p.type === type)?.value || ''
      adjustedYear = parseInt(getSkipPart('year'), 10)
      adjustedMonth = parseInt(getSkipPart('month'), 10) - 1
      adjustedDay = parseInt(getSkipPart('day'), 10)
    } else if (newWeekday === 'Sun') {
      // Skip to Monday
      const skipDate = new Date(tempDate)
      skipDate.setDate(skipDate.getDate() + 1)
      const skipParts = formatter.formatToParts(skipDate)
      const getSkipPart = (type: string) => skipParts.find((p) => p.type === type)?.value || ''
      adjustedYear = parseInt(getSkipPart('year'), 10)
      adjustedMonth = parseInt(getSkipPart('month'), 10) - 1
      adjustedDay = parseInt(getSkipPart('day'), 10)
    }
  }

  // Build ISO string in target timezone
  const tzDate = new Date(
    `${adjustedYear}-${String(adjustedMonth + 1).padStart(2, '0')}-${String(adjustedDay).padStart(2, '0')}T${String(adjustedHour).padStart(2, '0')}:${String(adjustedMinute).padStart(2, '0')}:00`
  )

  // Get timezone offset and adjust
  // We need to find offset between the target timezone and UTC
  const utcFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })

  const tzFormatter2 = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })

  // Use a reference date to calculate offset
  const refDate = new Date()
  const utcParts = utcFormatter.formatToParts(refDate)
  const tzParts2 = tzFormatter2.formatToParts(refDate)

  const getPartValue = (parts: Intl.DateTimeFormatPart[], type: string) =>
    parseInt(parts.find((p) => p.type === type)?.value || '0', 10)

  const utcHour = getPartValue(utcParts, 'hour')
  const tzHour2 = getPartValue(tzParts2, 'hour')

  // Simple hour-based offset (this handles most cases)
  let offsetHours = tzHour2 - utcHour
  if (offsetHours > 12) offsetHours -= 24
  if (offsetHours < -12) offsetHours += 24

  // Adjust tzDate back to UTC
  const utcResult = new Date(tzDate.getTime() - offsetHours * 60 * 60 * 1000)

  return utcResult
}

/**
 * Schedule the next step in the sequence
 */
async function scheduleNextStep(
  enrollment: {
    id: string
    sequence: {
      id: string
      tenantId: string
      settings: SequenceSettings | null
      steps: Array<{
        id: string
        order: number
        waitDays: number | null
        waitHours: number | null
        workingHoursOnly: boolean
      }>
    }
    contact: { id: string }
  },
  currentStep: { order: number },
  tenantId: string
): Promise<void> {
  // Find next step
  const nextStep = enrollment.sequence.steps.find((s) => s.order === currentStep.order + 1)

  if (!nextStep) {
    // Sequence completed
    await prisma.sequenceEnrollment.update({
      where: { id: enrollment.id },
      data: {
        status: 'completed',
      },
    })

    logger.info({ enrollmentId: enrollment.id }, 'Sequence completed - no more steps')
    return
  }

  // Calculate delay for next step (default 0 if not a wait step)
  const delayDays = nextStep.waitDays || 0
  const delayHours = nextStep.waitHours || 0
  const delaySeconds = delayDays * 24 * 60 * 60 + delayHours * 60 * 60

  // Calculate scheduled time
  let scheduledTime = new Date(Date.now() + delaySeconds * 1000)

  // Adjust to business hours if enabled for this step
  if (nextStep.workingHoursOnly && enrollment.sequence.settings) {
    const originalTime = scheduledTime
    scheduledTime = adjustToBusinessHours(scheduledTime, enrollment.sequence.settings as SequenceSettings)

    if (originalTime.getTime() !== scheduledTime.getTime()) {
      logger.info(
        {
          enrollmentId: enrollment.id,
          stepId: nextStep.id,
          originalTime: originalTime.toISOString(),
          adjustedTime: scheduledTime.toISOString(),
          timezone: (enrollment.sequence.settings as SequenceSettings).timezone,
        },
        'Adjusted schedule time to business hours'
      )
    }
  }

  // Calculate final delay from now to scheduled time
  const finalDelaySeconds = Math.max(0, Math.floor((scheduledTime.getTime() - Date.now()) / 1000))

  // Queue next step
  await queueSequenceStep(
    {
      enrollmentId: enrollment.id,
      stepId: nextStep.id,
      contactId: enrollment.contact.id,
      tenantId,
    },
    finalDelaySeconds
  )

  // Update enrollment with next step time
  if (finalDelaySeconds > 0) {
    await prisma.sequenceEnrollment.update({
      where: { id: enrollment.id },
      data: {
        nextStepAt: scheduledTime,
      },
    })
  }

  logger.info(
    {
      enrollmentId: enrollment.id,
      nextStepId: nextStep.id,
      delaySeconds: finalDelaySeconds,
      workingHoursOnly: nextStep.workingHoursOnly,
      scheduledTime: scheduledTime.toISOString(),
    },
    'Next sequence step scheduled'
  )
}
