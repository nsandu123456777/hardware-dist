/**
 * Test Drive Notification Service
 *
 * Orchestrates all notifications related to test drive bookings:
 * - Email notifications to sales reps (booked, cancelled, reminder, no-show)
 * - Email confirmations to customers (booked, cancelled, reminder)
 * - SMS reminders to customers (optional, branch-configurable)
 * - Google Calendar event creation for sales reps
 *
 * Notification Flow:
 * 1. Test drive created → notify assigned rep + confirm to customer
 * 2. Test drive cancelled → notify rep + inform customer
 * 3. Reminder (24h/1h before) → remind rep + remind customer
 * 4. Test drive completed → notify managers (if configured)
 * 5. No-show → notify rep
 *
 * Design Decisions:
 * - All notifications respect user preferences (via NotificationDispatcher)
 * - Customer emails use SystemEmailService (transactional queue)
 * - Calendar events are created for the assigned rep if they have Google Calendar connected
 * - SMS is optional and configured per-branch in branch.settings.testDrive
 *
 * @module test-drive-notification.service
 * @see TEST-DRIVE-SCHEDULER-INTEGRATION.md - Phase 4: Notification System
 */

import { prisma } from '../../../config/index.js'
import { logger } from '../../../utils/logger.js'
import { notificationDispatcher } from '../../notifications/notification-dispatcher.service.js'
import type { EmailTemplateType } from '../../email/system-email.service.js';
import { systemEmailService } from '../../email/system-email.service.js'
import {
  googleCalendarService,
  createEventForBooking,
  deleteEventForBooking,
  updateEventForBooking,
} from '../../../services/google-calendar.service.js'
import { queueTestDriveReminder } from '../../../jobs/index.js'
import { env } from '../../../config/env.js'
import { format, formatInTimeZone } from 'date-fns-tz'

// ============================================================================
// Types
// ============================================================================

/**
 * Test drive data needed for notifications
 * Subset of full TestDrive model with required relations
 */
interface TestDriveForNotification {
  id: string
  tenantId: string
  branchId: string
  vehicleId: string
  status: string
  startTime: Date
  endTime: Date
  duration: number
  timezone: string
  guestName: string
  guestEmail: string
  guestPhone: string | null
  contactId: string | null
  salesRepId: string | null
  cancelToken: string | null
  rescheduleToken: string | null
  cancellationReason?: string | null
  outcome?: string | null
  dealId?: string | null
  branch: {
    id: string
    name: string
    code: string
    address: string | null
    city: string | null
    phone: string | null
    settings: unknown
  }
  vehicle: {
    id: string
    stockNumber: string
    make: string
    model: string
    year: number
    variant: string | null
  }
  salesRep?: {
    id: string
    firstName: string
    lastName: string
    email: string
  } | null
  contact?: {
    id: string
    firstName: string
    lastName: string
    email: string | null
    phone: string | null
  } | null
}

/**
 * Branch test drive notification settings
 * Extracted from branch.settings.testDrive
 */
interface TestDriveNotificationSettings {
  sendConfirmationEmail: boolean
  sendReminderSms: boolean
  reminderHoursBefore: number
  send1HourReminder: boolean
  sendCalendarInvite: boolean
  managerNotifyOnComplete: boolean
  managerNotifyOnNoShow: boolean
  managerUserId?: string | null
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Format vehicle info for display in notifications
 * @example "2024 BMW X5 xDrive40i (STK-12345)"
 */
function formatVehicleInfo(vehicle: TestDriveForNotification['vehicle']): string {
  const parts = [vehicle.year.toString(), vehicle.make, vehicle.model]
  if (vehicle.variant) {
    parts.push(vehicle.variant)
  }
  return `${parts.join(' ')} (${vehicle.stockNumber})`
}

/**
 * Format date/time for display in notifications
 * Uses the test drive's timezone for localized display
 * @example "Monday, January 27, 2026 at 2:30 PM SAST"
 */
function formatDateTime(date: Date, timezone: string): string {
  try {
    return formatInTimeZone(date, timezone, "EEEE, MMMM d, yyyy 'at' h:mm a zzz")
  } catch {
    // Fallback to UTC if timezone is invalid
    return format(date, "EEEE, MMMM d, yyyy 'at' h:mm a") + ' UTC'
  }
}

/**
 * Format short date/time for SMS (limited characters)
 * @example "Mon Jan 27 @ 2:30 PM"
 */
function formatDateTimeShort(date: Date, timezone: string): string {
  try {
    return formatInTimeZone(date, timezone, "EEE MMM d '@' h:mm a")
  } catch {
    return format(date, "EEE MMM d '@' h:mm a")
  }
}

/**
 * Get the frontend URL for a test drive detail page
 */
function getTestDriveUrl(testDriveId: string): string {
  return `${env.FRONTEND_URL}/automotive/test-drives/${testDriveId}`
}

/**
 * Get the public cancellation URL for a customer
 */
function getCancelUrl(tenantSlug: string, testDriveId: string, cancelToken: string): string {
  return `${env.FRONTEND_URL}/test-drive/cancel/${tenantSlug}/${testDriveId}?token=${cancelToken}`
}

/**
 * Get the public reschedule URL for a customer
 */
function getRescheduleUrl(tenantSlug: string, testDriveId: string, rescheduleToken: string): string {
  return `${env.FRONTEND_URL}/test-drive/reschedule/${tenantSlug}/${testDriveId}?token=${rescheduleToken}`
}

/**
 * Extract notification settings from branch settings object
 * Provides sensible defaults for all settings
 */
function getNotificationSettings(branchSettings: unknown): TestDriveNotificationSettings {
  const defaults: TestDriveNotificationSettings = {
    sendConfirmationEmail: true,
    sendReminderSms: false,
    reminderHoursBefore: 24,
    send1HourReminder: false,
    sendCalendarInvite: true,
    managerNotifyOnComplete: false,
    managerNotifyOnNoShow: false,
    managerUserId: null,
  }

  if (!branchSettings || typeof branchSettings !== 'object') {
    return defaults
  }

  const settings = branchSettings as Record<string, unknown>
  const testDriveSettings = settings.testDrive as Record<string, unknown> | undefined

  if (!testDriveSettings) {
    return defaults
  }

  return {
    sendConfirmationEmail: testDriveSettings.sendConfirmationEmail !== false,
    sendReminderSms: testDriveSettings.sendReminderSms === true,
    reminderHoursBefore:
      typeof testDriveSettings.reminderHoursBefore === 'number' ? testDriveSettings.reminderHoursBefore : 24,
    send1HourReminder: testDriveSettings.send1HourReminder === true,
    sendCalendarInvite: testDriveSettings.sendCalendarInvite !== false,
    managerNotifyOnComplete: testDriveSettings.managerNotifyOnComplete === true,
    managerNotifyOnNoShow: testDriveSettings.managerNotifyOnNoShow === true,
    managerUserId: typeof testDriveSettings.managerUserId === 'string' ? testDriveSettings.managerUserId : null,
  }
}

// ============================================================================
// Notification Service Class
// ============================================================================

export class TestDriveNotificationService {
  // ==========================================================================
  // Main Notification Methods - Called by TestDriveSchedulerService
  // ==========================================================================

  /**
   * Send notifications when a test drive is booked
   *
   * Actions:
   * 1. Send email notification to assigned sales rep (in-app + email)
   * 2. Send confirmation email to customer
   * 3. Create Google Calendar event for sales rep (if connected)
   * 4. Schedule reminder notifications
   *
   * @param testDrive - The newly created test drive with all relations
   */
  async onTestDriveBooked(testDrive: TestDriveForNotification): Promise<void> {
    const settings = getNotificationSettings(testDrive.branch.settings)
    const vehicleInfo = formatVehicleInfo(testDrive.vehicle)
    const dateTime = formatDateTime(testDrive.startTime, testDrive.timezone)

    logger.info(
      {
        testDriveId: testDrive.id,
        salesRepId: testDrive.salesRepId,
        settings,
      },
      'Processing test drive booked notifications'
    )

    // Run notifications in parallel where possible
    const tasks: Promise<void>[] = []

    // 1. Notify assigned sales rep (in-app + email via dispatcher)
    if (testDrive.salesRepId) {
      tasks.push(this.notifySalesRepBooked(testDrive, vehicleInfo, dateTime))
    }

    // 2. Send confirmation email to customer
    if (settings.sendConfirmationEmail && testDrive.guestEmail) {
      tasks.push(this.sendCustomerConfirmation(testDrive, vehicleInfo, dateTime))
    }

    // 3. Create Google Calendar event for sales rep
    if (settings.sendCalendarInvite && testDrive.salesRepId) {
      tasks.push(this.createCalendarEvent(testDrive, vehicleInfo))
    }

    // 4. Schedule reminder notifications
    tasks.push(this.scheduleReminders(testDrive, settings))

    // Wait for all notifications to complete (don't fail booking on notification errors)
    const results = await Promise.allSettled(tasks)

    // Log any failures
    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        logger.warn(
          {
            testDriveId: testDrive.id,
            taskIndex: index,
            error: result.reason instanceof Error ? result.reason.message : 'Unknown error',
          },
          'Notification task failed'
        )
      }
    })
  }

  /**
   * Send notifications when a test drive is cancelled
   *
   * Actions:
   * 1. Send cancellation notification to assigned sales rep
   * 2. Send cancellation email to customer (if requested)
   * 3. Delete Google Calendar event (if exists)
   * 4. Cancel scheduled reminders
   *
   * @param testDrive - The cancelled test drive
   * @param cancelledByGuest - Whether the customer cancelled (vs staff)
   */
  async onTestDriveCancelled(testDrive: TestDriveForNotification, cancelledByGuest: boolean = false): Promise<void> {
    const vehicleInfo = formatVehicleInfo(testDrive.vehicle)
    const dateTime = formatDateTime(testDrive.startTime, testDrive.timezone)

    logger.info(
      {
        testDriveId: testDrive.id,
        salesRepId: testDrive.salesRepId,
        cancelledByGuest,
      },
      'Processing test drive cancelled notifications'
    )

    const tasks: Promise<void>[] = []

    // 1. Notify assigned sales rep
    if (testDrive.salesRepId) {
      tasks.push(this.notifySalesRepCancelled(testDrive, vehicleInfo, dateTime))
    }

    // 2. Send cancellation email to customer (only if staff cancelled)
    if (!cancelledByGuest && testDrive.guestEmail) {
      tasks.push(this.sendCustomerCancellation(testDrive, vehicleInfo, dateTime))
    }

    // 3. Delete Google Calendar event
    if (testDrive.salesRepId) {
      tasks.push(this.deleteCalendarEvent(testDrive))
    }

    // 4. Cancel scheduled reminders (handled by status check in reminder job)

    await Promise.allSettled(tasks)
  }

  /**
   * Send notifications when a test drive is rescheduled
   *
   * @param testDrive - The rescheduled test drive with new time
   * @param oldStartTime - The previous start time
   */
  async onTestDriveRescheduled(testDrive: TestDriveForNotification, oldStartTime: Date): Promise<void> {
    const vehicleInfo = formatVehicleInfo(testDrive.vehicle)
    const newDateTime = formatDateTime(testDrive.startTime, testDrive.timezone)
    const oldDateTime = formatDateTime(oldStartTime, testDrive.timezone)
    const settings = getNotificationSettings(testDrive.branch.settings)

    logger.info(
      {
        testDriveId: testDrive.id,
        oldStartTime,
        newStartTime: testDrive.startTime,
      },
      'Processing test drive rescheduled notifications'
    )

    const tasks: Promise<void>[] = []

    // 1. Notify assigned sales rep
    if (testDrive.salesRepId) {
      tasks.push(this.notifySalesRepRescheduled(testDrive, vehicleInfo, newDateTime, oldDateTime))
    }

    // 2. Send update email to customer
    if (testDrive.guestEmail) {
      tasks.push(this.sendCustomerRescheduled(testDrive, vehicleInfo, newDateTime, oldDateTime))
    }

    // 3. Update Google Calendar event
    if (testDrive.salesRepId) {
      tasks.push(this.updateCalendarEvent(testDrive))
    }

    // 4. Reschedule reminders
    tasks.push(this.scheduleReminders(testDrive, settings))

    await Promise.allSettled(tasks)
  }

  /**
   * Send reminder notifications (called by scheduled job)
   *
   * @param testDriveId - The test drive ID
   * @param reminderType - Type of reminder (24h or 1h)
   */
  async onTestDriveReminder(testDriveId: string, reminderType: '24h' | '1h'): Promise<void> {
    // Fetch test drive with full data
    const testDrive = await this.fetchTestDriveForNotification(testDriveId)

    if (!testDrive) {
      logger.warn({ testDriveId }, 'Test drive not found for reminder')
      return
    }

    // Skip if test drive is no longer scheduled
    if (testDrive.status !== 'SCHEDULED') {
      logger.info(
        {
          testDriveId,
          status: testDrive.status,
        },
        'Skipping reminder for non-scheduled test drive'
      )
      return
    }

    const vehicleInfo = formatVehicleInfo(testDrive.vehicle)
    const dateTime = formatDateTime(testDrive.startTime, testDrive.timezone)
    const settings = getNotificationSettings(testDrive.branch.settings)

    const tasks: Promise<void>[] = []

    // 1. Remind sales rep
    if (testDrive.salesRepId) {
      tasks.push(this.notifySalesRepReminder(testDrive, vehicleInfo, dateTime, reminderType))
    }

    // 2. Remind customer via SMS (if enabled)
    if (settings.sendReminderSms && testDrive.guestPhone) {
      tasks.push(this.sendCustomerReminderSms(testDrive, vehicleInfo, reminderType))
    }

    await Promise.allSettled(tasks)
  }

  /**
   * Send notifications when a test drive is marked as no-show
   *
   * @param testDrive - The no-show test drive
   */
  async onTestDriveNoShow(testDrive: TestDriveForNotification): Promise<void> {
    const vehicleInfo = formatVehicleInfo(testDrive.vehicle)
    const dateTime = formatDateTime(testDrive.startTime, testDrive.timezone)
    const settings = getNotificationSettings(testDrive.branch.settings)

    logger.info(
      {
        testDriveId: testDrive.id,
        salesRepId: testDrive.salesRepId,
      },
      'Processing test drive no-show notifications'
    )

    const tasks: Promise<void>[] = []

    // 1. Notify assigned sales rep
    if (testDrive.salesRepId) {
      tasks.push(this.notifySalesRepNoShow(testDrive, vehicleInfo, dateTime))
    }

    // 2. Notify manager (if configured)
    if (settings.managerNotifyOnNoShow && settings.managerUserId) {
      tasks.push(this.notifyManagerNoShow(testDrive, settings.managerUserId, vehicleInfo, dateTime))
    }

    await Promise.allSettled(tasks)
  }

  /**
   * Send notifications when a test drive is completed
   *
   * @param testDrive - The completed test drive
   */
  async onTestDriveCompleted(testDrive: TestDriveForNotification): Promise<void> {
    const vehicleInfo = formatVehicleInfo(testDrive.vehicle)
    const settings = getNotificationSettings(testDrive.branch.settings)

    logger.info(
      {
        testDriveId: testDrive.id,
        outcome: testDrive.outcome,
        dealCreated: !!testDrive.dealId,
      },
      'Processing test drive completed notifications'
    )

    // Only notify manager if configured
    if (settings.managerNotifyOnComplete && settings.managerUserId) {
      await this.notifyManagerCompleted(testDrive, settings.managerUserId, vehicleInfo)
    }
  }

  // ==========================================================================
  // Private: Sales Rep Notifications (via NotificationDispatcher)
  // ==========================================================================

  private async notifySalesRepBooked(
    testDrive: TestDriveForNotification,
    vehicleInfo: string,
    dateTime: string
  ): Promise<void> {
    if (!testDrive.salesRepId) return

    await notificationDispatcher.dispatch({
      type: 'test_drive_booked',
      tenantId: testDrive.tenantId,
      userId: testDrive.salesRepId,
      title: `New Test Drive: ${vehicleInfo}`,
      message: `${testDrive.guestName} has booked a test drive for ${dateTime}`,
      link: getTestDriveUrl(testDrive.id),
      metadata: {
        testDriveId: testDrive.id,
        guestName: testDrive.guestName,
        guestEmail: testDrive.guestEmail,
        guestPhone: testDrive.guestPhone,
        vehicleInfo,
        dateTime,
        branchName: testDrive.branch.name,
      },
    })
  }

  private async notifySalesRepCancelled(
    testDrive: TestDriveForNotification,
    vehicleInfo: string,
    dateTime: string
  ): Promise<void> {
    if (!testDrive.salesRepId) return

    await notificationDispatcher.dispatch({
      type: 'test_drive_cancelled',
      tenantId: testDrive.tenantId,
      userId: testDrive.salesRepId,
      title: `Test Drive Cancelled: ${vehicleInfo}`,
      message: `Test drive with ${testDrive.guestName} scheduled for ${dateTime} has been cancelled`,
      link: getTestDriveUrl(testDrive.id),
      metadata: {
        testDriveId: testDrive.id,
        guestName: testDrive.guestName,
        vehicleInfo,
        dateTime,
        cancellationReason: testDrive.cancellationReason,
      },
    })
  }

  private async notifySalesRepRescheduled(
    testDrive: TestDriveForNotification,
    vehicleInfo: string,
    newDateTime: string,
    oldDateTime: string
  ): Promise<void> {
    if (!testDrive.salesRepId) return

    await notificationDispatcher.dispatch({
      type: 'test_drive_rescheduled',
      tenantId: testDrive.tenantId,
      userId: testDrive.salesRepId,
      title: `Test Drive Rescheduled: ${vehicleInfo}`,
      message: `Test drive with ${testDrive.guestName} moved from ${oldDateTime} to ${newDateTime}`,
      link: getTestDriveUrl(testDrive.id),
      metadata: {
        testDriveId: testDrive.id,
        guestName: testDrive.guestName,
        vehicleInfo,
        newDateTime,
        oldDateTime,
      },
    })
  }

  private async notifySalesRepReminder(
    testDrive: TestDriveForNotification,
    vehicleInfo: string,
    dateTime: string,
    reminderType: '24h' | '1h'
  ): Promise<void> {
    if (!testDrive.salesRepId) return

    const reminderText = reminderType === '1h' ? 'in 1 hour' : 'tomorrow'

    await notificationDispatcher.dispatch({
      type: 'test_drive_reminder',
      tenantId: testDrive.tenantId,
      userId: testDrive.salesRepId,
      title: `Test Drive ${reminderText}: ${vehicleInfo}`,
      message: `Reminder: Test drive with ${testDrive.guestName} is scheduled ${reminderText}`,
      link: getTestDriveUrl(testDrive.id),
      metadata: {
        testDriveId: testDrive.id,
        guestName: testDrive.guestName,
        vehicleInfo,
        dateTime,
        reminderType,
      },
    })
  }

  private async notifySalesRepNoShow(
    testDrive: TestDriveForNotification,
    vehicleInfo: string,
    dateTime: string
  ): Promise<void> {
    if (!testDrive.salesRepId) return

    await notificationDispatcher.dispatch({
      type: 'test_drive_no_show',
      tenantId: testDrive.tenantId,
      userId: testDrive.salesRepId,
      title: `No-Show: ${testDrive.guestName}`,
      message: `Customer did not show up for test drive of ${vehicleInfo} at ${dateTime}`,
      link: getTestDriveUrl(testDrive.id),
      metadata: {
        testDriveId: testDrive.id,
        guestName: testDrive.guestName,
        guestPhone: testDrive.guestPhone,
        vehicleInfo,
        dateTime,
      },
    })
  }

  // ==========================================================================
  // Private: Manager Notifications
  // ==========================================================================

  private async notifyManagerNoShow(
    testDrive: TestDriveForNotification,
    managerUserId: string,
    vehicleInfo: string,
    dateTime: string
  ): Promise<void> {
    await notificationDispatcher.dispatch({
      type: 'test_drive_no_show',
      tenantId: testDrive.tenantId,
      userId: managerUserId,
      title: `Test Drive No-Show: ${vehicleInfo}`,
      message: `${testDrive.guestName} did not show up for their test drive with ${testDrive.salesRep?.firstName || 'the sales rep'}`,
      link: getTestDriveUrl(testDrive.id),
      metadata: {
        testDriveId: testDrive.id,
        guestName: testDrive.guestName,
        vehicleInfo,
        dateTime,
        salesRepName: testDrive.salesRep ? `${testDrive.salesRep.firstName} ${testDrive.salesRep.lastName}` : null,
      },
    })
  }

  private async notifyManagerCompleted(
    testDrive: TestDriveForNotification,
    managerUserId: string,
    vehicleInfo: string
  ): Promise<void> {
    await notificationDispatcher.dispatch({
      type: 'test_drive_completed',
      tenantId: testDrive.tenantId,
      userId: managerUserId,
      title: `Test Drive Completed: ${vehicleInfo}`,
      message: `Test drive with ${testDrive.guestName} has been completed${testDrive.dealId ? ' - Deal created' : ''}`,
      link: getTestDriveUrl(testDrive.id),
      metadata: {
        testDriveId: testDrive.id,
        guestName: testDrive.guestName,
        vehicleInfo,
        outcome: testDrive.outcome,
        dealCreated: !!testDrive.dealId,
        salesRepName: testDrive.salesRep ? `${testDrive.salesRep.firstName} ${testDrive.salesRep.lastName}` : null,
      },
    })
  }

  // ==========================================================================
  // Private: Customer Emails (via SystemEmailService)
  // ==========================================================================

  private async sendCustomerConfirmation(
    testDrive: TestDriveForNotification,
    vehicleInfo: string,
    dateTime: string
  ): Promise<void> {
    // Get tenant slug for public URLs
    const tenant = await prisma.tenant.findUnique({
      where: { id: testDrive.tenantId },
      select: { slug: true, name: true },
    })

    if (!tenant) {
      logger.warn({ testDriveId: testDrive.id }, 'Tenant not found for customer email')
      return
    }

    const cancelUrl = testDrive.cancelToken ? getCancelUrl(tenant.slug, testDrive.id, testDrive.cancelToken) : null
    const rescheduleUrl = testDrive.rescheduleToken
      ? getRescheduleUrl(tenant.slug, testDrive.id, testDrive.rescheduleToken)
      : null

    // Use the system email service for transactional emails
    await systemEmailService.send({
      tenantId: testDrive.tenantId,
      to: testDrive.guestEmail,
      template: 'test_drive_booked' as EmailTemplateType,
      data: {
        guestName: testDrive.guestName,
        vehicleInfo,
        dateTime,
        branchName: testDrive.branch.name,
        branchAddress: [testDrive.branch.address, testDrive.branch.city].filter(Boolean).join(', '),
        branchPhone: testDrive.branch.phone,
        salesRepName: testDrive.salesRep ? `${testDrive.salesRep.firstName} ${testDrive.salesRep.lastName}` : null,
        salesRepEmail: testDrive.salesRep?.email,
        cancelUrl,
        rescheduleUrl,
        dealershipName: tenant.name,
      },
    })

    logger.info(
      {
        testDriveId: testDrive.id,
        guestEmail: testDrive.guestEmail,
      },
      'Sent test drive confirmation email to customer'
    )
  }

  private async sendCustomerCancellation(
    testDrive: TestDriveForNotification,
    vehicleInfo: string,
    dateTime: string
  ): Promise<void> {
    const tenant = await prisma.tenant.findUnique({
      where: { id: testDrive.tenantId },
      select: { name: true },
    })

    await systemEmailService.send({
      tenantId: testDrive.tenantId,
      to: testDrive.guestEmail,
      template: 'test_drive_cancelled' as EmailTemplateType,
      data: {
        guestName: testDrive.guestName,
        vehicleInfo,
        dateTime,
        branchName: testDrive.branch.name,
        dealershipName: tenant?.name || 'the dealership',
        cancellationReason: testDrive.cancellationReason,
      },
    })

    logger.info(
      {
        testDriveId: testDrive.id,
        guestEmail: testDrive.guestEmail,
      },
      'Sent test drive cancellation email to customer'
    )
  }

  private async sendCustomerRescheduled(
    testDrive: TestDriveForNotification,
    vehicleInfo: string,
    newDateTime: string,
    oldDateTime: string
  ): Promise<void> {
    const tenant = await prisma.tenant.findUnique({
      where: { id: testDrive.tenantId },
      select: { slug: true, name: true },
    })

    const cancelUrl =
      testDrive.cancelToken && tenant ? getCancelUrl(tenant.slug, testDrive.id, testDrive.cancelToken) : null
    const rescheduleUrl =
      testDrive.rescheduleToken && tenant
        ? getRescheduleUrl(tenant.slug, testDrive.id, testDrive.rescheduleToken)
        : null

    await systemEmailService.send({
      tenantId: testDrive.tenantId,
      to: testDrive.guestEmail,
      template: 'test_drive_rescheduled' as EmailTemplateType,
      data: {
        guestName: testDrive.guestName,
        vehicleInfo,
        newDateTime,
        oldDateTime,
        branchName: testDrive.branch.name,
        branchAddress: [testDrive.branch.address, testDrive.branch.city].filter(Boolean).join(', '),
        cancelUrl,
        rescheduleUrl,
        dealershipName: tenant?.name || 'the dealership',
      },
    })

    logger.info(
      {
        testDriveId: testDrive.id,
        guestEmail: testDrive.guestEmail,
        oldDateTime,
        newDateTime,
      },
      'Sent test drive rescheduled email to customer'
    )
  }

  // ==========================================================================
  // Private: Customer SMS (via Chatwoot/Twilio channel)
  // ==========================================================================

  private async sendCustomerReminderSms(
    testDrive: TestDriveForNotification,
    vehicleInfo: string,
    reminderType: '24h' | '1h'
  ): Promise<void> {
    if (!testDrive.guestPhone) return

    const dateTimeShort = formatDateTimeShort(testDrive.startTime, testDrive.timezone)
    const reminderText = reminderType === '1h' ? 'in 1 hour' : 'tomorrow'

    // SMS message (keep under 160 chars)
    const message = `Hi ${testDrive.guestName.split(' ')[0]}, reminder: Your test drive ${reminderText} at ${testDrive.branch.name} - ${dateTimeShort}. Reply STOP to opt out.`

    // TODO: Implement SMS sending via Chatwoot channel service
    // This will use the existing channel.service.ts Twilio SMS integration
    logger.info(
      {
        testDriveId: testDrive.id,
        guestPhone: testDrive.guestPhone,
        message,
      },
      'Would send SMS reminder (not yet implemented)'
    )
  }

  // ==========================================================================
  // Private: Google Calendar Integration
  // ==========================================================================

  private async createCalendarEvent(testDrive: TestDriveForNotification, vehicleInfo: string): Promise<void> {
    if (!testDrive.salesRepId) return

    try {
      const result = await createEventForBooking(testDrive.salesRepId, {
        summary: `Test Drive: ${vehicleInfo} with ${testDrive.guestName}`,
        description: `
Test Drive Booking

Customer: ${testDrive.guestName}
Email: ${testDrive.guestEmail}
Phone: ${testDrive.guestPhone || 'Not provided'}

Vehicle: ${vehicleInfo}
Branch: ${testDrive.branch.name}

View in Zorah CRM: ${getTestDriveUrl(testDrive.id)}
        `.trim(),
        start: testDrive.startTime,
        end: testDrive.endTime,
        attendees: [{ email: testDrive.guestEmail, displayName: testDrive.guestName }],
        location: [testDrive.branch.name, testDrive.branch.address, testDrive.branch.city].filter(Boolean).join(', '),
        generateMeetLink: false, // Test drives are in-person
      })

      if (result) {
        // Store the calendar event ID for later updates/deletion
        await prisma.testDrive.update({
          where: { id: testDrive.id },
          data: {
            googleCalendarEventId: result.eventId,
          },
        })

        logger.info(
          {
            testDriveId: testDrive.id,
            eventId: result.eventId,
          },
          'Created Google Calendar event for test drive'
        )
      }
    } catch (error) {
      // Log but don't fail - calendar is optional
      logger.warn(
        {
          testDriveId: testDrive.id,
          salesRepId: testDrive.salesRepId,
          error: error instanceof Error ? error.message : 'Unknown error',
        },
        'Failed to create Google Calendar event'
      )
    }
  }

  private async deleteCalendarEvent(testDrive: TestDriveForNotification): Promise<void> {
    if (!testDrive.salesRepId) return

    // Fetch the calendar event ID
    const td = await prisma.testDrive.findUnique({
      where: { id: testDrive.id },
      select: { googleCalendarEventId: true },
    })

    if (!td?.googleCalendarEventId) return

    await deleteEventForBooking(testDrive.salesRepId, td.googleCalendarEventId)
  }

  private async updateCalendarEvent(testDrive: TestDriveForNotification): Promise<void> {
    if (!testDrive.salesRepId) return

    // Fetch the calendar event ID
    const td = await prisma.testDrive.findUnique({
      where: { id: testDrive.id },
      select: { googleCalendarEventId: true },
    })

    if (!td?.googleCalendarEventId) return

    await updateEventForBooking(testDrive.salesRepId, td.googleCalendarEventId, testDrive.startTime, testDrive.endTime)
  }

  // ==========================================================================
  // Private: Scheduled Reminders (via Cloud Tasks)
  // ==========================================================================

  private async scheduleReminders(
    testDrive: TestDriveForNotification,
    settings: TestDriveNotificationSettings
  ): Promise<void> {
    const now = new Date()

    // Calculate reminder times
    const reminderTime24h = new Date(testDrive.startTime.getTime() - settings.reminderHoursBefore * 60 * 60 * 1000)
    const reminderTime1h = new Date(testDrive.startTime.getTime() - 1 * 60 * 60 * 1000)

    // Schedule 24h reminder (if in the future)
    if (reminderTime24h > now) {
      await queueTestDriveReminder(
        {
          testDriveId: testDrive.id,
          reminderType: '24h',
        },
        reminderTime24h
      )

      logger.info(
        {
          testDriveId: testDrive.id,
          scheduledFor: reminderTime24h.toISOString(),
        },
        'Scheduled 24h test drive reminder'
      )
    }

    // Schedule 1h reminder (if enabled and in the future)
    if (settings.send1HourReminder && reminderTime1h > now) {
      await queueTestDriveReminder(
        {
          testDriveId: testDrive.id,
          reminderType: '1h',
        },
        reminderTime1h
      )

      logger.info(
        {
          testDriveId: testDrive.id,
          scheduledFor: reminderTime1h.toISOString(),
        },
        'Scheduled 1h test drive reminder'
      )
    }
  }

  // ==========================================================================
  // Private: Data Fetching
  // ==========================================================================

  /**
   * Fetch a test drive with all relations needed for notifications
   */
  private async fetchTestDriveForNotification(testDriveId: string): Promise<TestDriveForNotification | null> {
    const testDrive = await prisma.testDrive.findUnique({
      where: { id: testDriveId },
      include: {
        branch: {
          select: {
            id: true,
            name: true,
            code: true,
            address: true,
            city: true,
            phone: true,
            settings: true,
          },
        },
        vehicle: {
          select: {
            id: true,
            stockNumber: true,
            make: true,
            model: true,
            year: true,
            variant: true,
          },
        },
        salesRep: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        contact: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
          },
        },
      },
    })

    if (!testDrive) return null

    return testDrive as TestDriveForNotification
  }
}

// Export singleton instance
export const testDriveNotificationService = new TestDriveNotificationService()
