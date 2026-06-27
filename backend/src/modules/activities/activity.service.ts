import type { FastifyRequest } from 'fastify'
import { prisma } from '../../config/index.js'
import { buildPaginationMeta } from '../../utils/pagination.js'
import { NotFoundError } from '../../utils/errors.js'
import { notificationDispatcher } from '../notifications/notification-dispatcher.service.js'
import { contactScoringService } from '../contacts/contact-scoring.service.js'
import { logger } from '../../utils/logger.js'
import { getUploadUrl, getFileUrls, parseStoredAttachments, attachSignedUrls } from '../../services/storage.service.js'
import type { StoredAttachment } from '../../services/storage.service.js'
import type { CreateActivityInput, UpdateActivityInput, ListActivitiesQuery } from './activity.schema.js'
import type {
  Activity,
  ActivityType,
  Priority,
  CallDirection,
  MeetingStatus,
  QuoteEventType,
  CompletionType,
  RecurrenceFrequency,
} from '../../generated/prisma/client.js'
import { addDays, addWeeks, addMonths, setDay, setDate, startOfDay, isAfter } from 'date-fns'

interface AttachmentWithUrl {
  key: string
  name: string
  contentType: string
  size: number
  url: string
}

interface ActivityResponse {
  id: string
  type: ActivityType
  subject: string
  description: string | null
  dueDate: string | null
  priority: Priority | null
  completedAt: string | null
  callDirection: CallDirection | null
  callDuration: number | null
  callOutcome: string | null
  phoneNumber: string | null
  meetingStartTime: string | null
  meetingEndTime: string | null
  meetingLocation: string | null
  meetingLink: string | null
  meetingStatus: MeetingStatus | null
  contact: { id: string; firstName: string; lastName: string; email: string | null } | null
  company: { id: string; name: string } | null
  deal: { id: string; name: string } | null
  owner: { id: string; firstName: string; lastName: string; email: string }
  assignedTo: { id: string; firstName: string; lastName: string; email: string } | null
  // Completion criteria
  completionType: CompletionType
  requiredDocumentLabel: string | null
  completionEmailTo: string | null
  attachments: AttachmentWithUrl[]
  // Quote event fields
  quoteId: string | null
  quoteEventType: QuoteEventType | null
  quote: { id: string; quoteNumber: string; total: number } | null
  // Conversation reference
  conversationId: string | null
  // Recurrence fields
  recurrenceFrequency: RecurrenceFrequency
  recurrenceDayOfWeek: number | null
  recurrenceDayOfMonth: number | null
  recurrenceInterval: number | null
  recurrenceUnit: string | null
  recurrenceEndDate: string | null
  recurrenceParentId: string | null
  recurrenceIndex: number | null
  isRecurring: boolean
  createdAt: string
  updatedAt: string
}

type ActivityWithRelations = Activity & {
  contact?: { id: string; firstName: string; lastName: string; email: string | null } | null
  company?: { id: string; name: string } | null
  deal?: { id: string; name: string } | null
  owner: { id: string; firstName: string; lastName: string; email: string }
  assignedTo?: { id: string; firstName: string; lastName: string; email: string } | null
  quote?: { id: string; quoteNumber: string; total: any } | null
}

async function toActivityResponse(activity: ActivityWithRelations): Promise<ActivityResponse> {
  // Parse attachments from JSONB and resolve signed URLs
  const storedAttachments = parseStoredAttachments(activity.attachments)
  let attachmentsWithUrls: AttachmentWithUrl[] = []

  if (storedAttachments.length > 0) {
    const keys = storedAttachments.map((a) => a.key)
    const urlMap = await getFileUrls(keys)
    attachmentsWithUrls = storedAttachments.map((a) => ({
      key: a.key,
      name: a.name,
      contentType: a.contentType,
      size: a.size,
      url: urlMap.get(a.key) || '',
    }))
  }

  return {
    id: activity.id,
    type: activity.type,
    subject: activity.subject,
    description: activity.description,
    dueDate: activity.dueDate?.toISOString() ?? null,
    priority: activity.priority,
    completedAt: activity.completedAt?.toISOString() ?? null,
    callDirection: activity.callDirection,
    callDuration: activity.callDuration,
    callOutcome: activity.callOutcome,
    phoneNumber: activity.phoneNumber,
    meetingStartTime: activity.meetingStartTime?.toISOString() ?? null,
    meetingEndTime: activity.meetingEndTime?.toISOString() ?? null,
    meetingLocation: activity.meetingLocation,
    meetingLink: activity.meetingLink,
    meetingStatus: activity.meetingStatus,
    contact: activity.contact ?? null,
    company: activity.company ?? null,
    deal: activity.deal ?? null,
    owner: activity.owner,
    assignedTo: activity.assignedTo ?? null,
    completionType: activity.completionType,
    requiredDocumentLabel: activity.requiredDocumentLabel,
    completionEmailTo: activity.completionEmailTo,
    attachments: attachmentsWithUrls,
    quoteId: activity.quoteId,
    quoteEventType: activity.quoteEventType,
    quote: activity.quote
      ? {
          id: activity.quote.id,
          quoteNumber: activity.quote.quoteNumber,
          total: Number(activity.quote.total),
        }
      : null,
    conversationId: activity.conversationId,
    // Recurrence fields
    recurrenceFrequency: activity.recurrenceFrequency,
    recurrenceDayOfWeek: activity.recurrenceDayOfWeek,
    recurrenceDayOfMonth: activity.recurrenceDayOfMonth,
    recurrenceInterval: activity.recurrenceInterval,
    recurrenceUnit: activity.recurrenceUnit,
    recurrenceEndDate: activity.recurrenceEndDate?.toISOString() ?? null,
    recurrenceParentId: activity.recurrenceParentId,
    recurrenceIndex: activity.recurrenceIndex,
    isRecurring: activity.recurrenceFrequency !== 'none',
    createdAt: activity.createdAt.toISOString(),
    updatedAt: activity.updatedAt.toISOString(),
  }
}

const activityIncludes = {
  contact: { select: { id: true, firstName: true, lastName: true, email: true } },

  deal: { select: { id: true, name: true } },
  owner: { select: { id: true, firstName: true, lastName: true, email: true } },
  assignedTo: { select: { id: true, firstName: true, lastName: true, email: true } },
  quote: { select: { id: true, quoteNumber: true, total: true } },
}

/**
 * Calculate the next due date for a recurring activity
 */
function calculateNextDueDate(activity: Activity): Date | null {
  const baseDate = activity.dueDate || new Date()

  switch (activity.recurrenceFrequency) {
    case 'daily':
      return addDays(baseDate, 1)

    case 'weekly': {
      if (activity.recurrenceDayOfWeek === null || activity.recurrenceDayOfWeek === undefined) {
        return addWeeks(baseDate, 1)
      }
      // Get next occurrence of the specified day of week
      let nextWeekly = setDay(addWeeks(baseDate, 1), activity.recurrenceDayOfWeek, { weekStartsOn: 0 })
      // If it lands before or on the base date, go to next week
      if (nextWeekly <= baseDate) {
        nextWeekly = setDay(addWeeks(baseDate, 2), activity.recurrenceDayOfWeek, { weekStartsOn: 0 })
      }
      return startOfDay(nextWeekly)
    }

    case 'monthly': {
      if (activity.recurrenceDayOfMonth === null || activity.recurrenceDayOfMonth === undefined) {
        return addMonths(baseDate, 1)
      }
      // Get next month and set to the specified day
      const nextMonth = addMonths(baseDate, 1)
      // Handle edge case where day doesn't exist in month (e.g., 31st in February)
      const daysInMonth = new Date(nextMonth.getFullYear(), nextMonth.getMonth() + 1, 0).getDate()
      const targetDay = Math.min(activity.recurrenceDayOfMonth, daysInMonth)
      return startOfDay(setDate(nextMonth, targetDay))
    }

    case 'custom':
      if (!activity.recurrenceInterval || !activity.recurrenceUnit) {
        return null
      }
      switch (activity.recurrenceUnit) {
        case 'days':
          return addDays(baseDate, activity.recurrenceInterval)
        case 'weeks':
          return addWeeks(baseDate, activity.recurrenceInterval)
        case 'months':
          return addMonths(baseDate, activity.recurrenceInterval)
        default:
          return null
      }

    default:
      return null
  }
}

export class ActivityService {
  /**
   * List activities with filters and pagination
   */
  async list(request: FastifyRequest, query: ListActivitiesQuery) {
    const tenantId = request.tenant!.id
    const {
      page,
      limit,
      type,
      contactId,
      companyId,
      dealId,
      conversationId,
      ownerId,
      assignedToId,
      completed,
      overdue,
      dueBefore,
      dueAfter,
      dueToday,
      sortBy,
      sortOrder,
    } = query

    const where: any = {
      tenantId,
      deletedAt: null,
    }

    if (type) where.type = type
    if (contactId) where.contactId = contactId
    if (companyId) where.companyId = companyId
    if (dealId) where.dealId = dealId
    if (conversationId) where.conversationId = conversationId
    if (ownerId) where.ownerId = ownerId
    if (assignedToId) where.assignedToId = assignedToId

    if (completed === 'true') {
      where.completedAt = { not: null }
    } else if (completed === 'false') {
      where.completedAt = null
    }

    if (overdue === 'true') {
      where.type = 'task'
      where.dueDate = { lt: new Date() }
      where.completedAt = null
    }

    // Date range filtering for due dates
    if (dueToday === 'true') {
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      const tomorrow = new Date(today)
      tomorrow.setDate(tomorrow.getDate() + 1)
      where.dueDate = {
        gte: today,
        lt: tomorrow,
      }
    } else {
      // Apply individual date range filters
      if (dueBefore || dueAfter) {
        where.dueDate = {}
        if (dueBefore) {
          where.dueDate.lt = new Date(dueBefore)
        }
        if (dueAfter) {
          where.dueDate.gte = new Date(dueAfter)
        }
      }
    }

    const [activities, total] = await Promise.all([
      prisma.activity.findMany({
        where,
        include: activityIncludes,
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.activity.count({ where }),
    ])

    return {
      activities: await Promise.all(activities.map(toActivityResponse)),
      pagination: buildPaginationMeta(total, { page, limit, sortOrder }),
    }
  }

  /**
   * Get single activity by ID
   */
  async getById(request: FastifyRequest, id: string): Promise<ActivityResponse> {
    const tenantId = request.tenant!.id

    const activity = await prisma.activity.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: activityIncludes,
    })

    if (!activity) {
      throw new NotFoundError('Activity', id)
    }

    return await toActivityResponse(activity)
  }

  /**
   * Create a new activity
   */
  async create(request: FastifyRequest, data: CreateActivityInput): Promise<ActivityResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    const activity = await prisma.activity.create({
      data: {
        tenantId,
        type: data.type,
        subject: data.subject,
        description: data.description,
        dueDate: data.dueDate ? new Date(data.dueDate) : undefined,
        priority: data.priority,
        // Completion criteria
        completionType: data.completionType || 'manual',
        requiredDocumentLabel: data.requiredDocumentLabel || undefined,
        completionEmailTo: data.completionEmailTo || undefined,
        callDirection: data.callDirection,
        callDuration: data.callDuration,
        callOutcome: data.callOutcome,
        phoneNumber: data.phoneNumber,
        meetingStartTime: data.meetingStartTime ? new Date(data.meetingStartTime) : undefined,
        meetingEndTime: data.meetingEndTime ? new Date(data.meetingEndTime) : undefined,
        meetingLocation: data.meetingLocation,
        meetingLink: data.meetingLink || undefined,
        meetingStatus: data.meetingStatus,
        contactId: data.contactId,
        companyId: data.companyId,
        dealId: data.dealId,
        ownerId: userId,
        assignedToId: data.assignedToId,
        createdBy: userId,
        // Quote event fields
        quoteId: data.quoteId,
        quoteEventType: data.quoteEventType,
        // Conversation reference
        conversationId: data.conversationId,
        // Recurrence fields
        recurrenceFrequency: data.recurrenceFrequency || 'none',
        recurrenceDayOfWeek: data.recurrenceDayOfWeek,
        recurrenceDayOfMonth: data.recurrenceDayOfMonth,
        recurrenceInterval: data.recurrenceInterval,
        recurrenceUnit: data.recurrenceUnit,
        recurrenceEndDate: data.recurrenceEndDate ? new Date(data.recurrenceEndDate) : undefined,
        recurrenceIndex: data.recurrenceFrequency && data.recurrenceFrequency !== 'none' ? 1 : undefined,
      },
      include: activityIncludes,
    })

    // Notify assignee if task is assigned to someone else
    if (activity.type === 'task' && activity.assignedToId && activity.assignedToId !== userId) {
      notificationDispatcher
        .dispatch({
          type: 'task_assigned',
          tenantId,
          userId: activity.assignedToId,
          title: 'Task Assigned',
          message: `You've been assigned: ${activity.subject}`,
          link: `/activities?task=${activity.id}`,
          metadata: { taskId: activity.id, assignedBy: userId },
        })
        .catch((err) => {
          logger.error({ activityId: activity.id, error: err }, 'Failed to dispatch task assigned notification')
        })
    }

    // Queue lead score update (activities affect engagement score)
    if (activity.contactId) {
      contactScoringService.queueUpdate(activity.contactId, tenantId)
    }

    return await toActivityResponse(activity)
  }

  /**
   * Update an activity
   */
  async update(request: FastifyRequest, id: string, data: UpdateActivityInput): Promise<ActivityResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    const existing = await prisma.activity.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!existing) {
      throw new NotFoundError('Activity', id)
    }

    const activity = await prisma.activity.update({
      where: { id },
      data: {
        type: data.type,
        subject: data.subject,
        description: data.description,
        dueDate: data.dueDate ? new Date(data.dueDate) : undefined,
        priority: data.priority,
        completedAt: data.completedAt === null ? null : data.completedAt ? new Date(data.completedAt) : undefined,
        callDirection: data.callDirection,
        callDuration: data.callDuration,
        callOutcome: data.callOutcome,
        phoneNumber: data.phoneNumber,
        meetingStartTime: data.meetingStartTime ? new Date(data.meetingStartTime) : undefined,
        meetingEndTime: data.meetingEndTime ? new Date(data.meetingEndTime) : undefined,
        meetingLocation: data.meetingLocation,
        meetingLink: data.meetingLink || undefined,
        meetingStatus: data.meetingStatus,
        contactId: data.contactId,
        companyId: data.companyId,
        dealId: data.dealId,
        assignedToId: data.assignedToId,
      },
      include: activityIncludes,
    })

    // Notify if task reassigned to someone else
    if (
      activity.type === 'task' &&
      data.assignedToId &&
      data.assignedToId !== existing.assignedToId &&
      data.assignedToId !== userId
    ) {
      notificationDispatcher
        .dispatch({
          type: 'task_assigned',
          tenantId,
          userId: data.assignedToId,
          title: 'Task Assigned',
          message: `You've been assigned: ${activity.subject}`,
          link: `/activities?task=${activity.id}`,
          metadata: { taskId: activity.id, assignedBy: userId },
        })
        .catch((err) => {
          logger.error({ activityId: activity.id, error: err }, 'Failed to dispatch task assigned notification')
        })
    }

    // Notify if task was just completed (completedAt newly set)
    if (
      activity.type === 'task' &&
      activity.completedAt &&
      !existing.completedAt &&
      activity.assignedToId &&
      activity.assignedToId !== userId
    ) {
      notificationDispatcher
        .dispatch({
          type: 'task_completed',
          tenantId,
          userId: activity.assignedToId,
          title: 'Task Completed',
          message: `Task completed: ${activity.subject}`,
          link: `/activities?task=${activity.id}`,
          metadata: { taskId: activity.id, completedBy: userId },
        })
        .catch((err) => {
          logger.error({ activityId: activity.id, error: err }, 'Failed to dispatch task completed notification')
        })
    }

    return await toActivityResponse(activity)
  }

  /**
   * Delete an activity (soft delete)
   */
  async delete(request: FastifyRequest, id: string): Promise<void> {
    const tenantId = request.tenant!.id

    const existing = await prisma.activity.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!existing) {
      throw new NotFoundError('Activity', id)
    }

    await prisma.activity.update({
      where: { id },
      data: { deletedAt: new Date() },
    })
  }

  /**
   * Complete a task
   * If completionType is document_upload, verifies attachments exist first
   * If recurring, creates the next occurrence
   */
  async completeTask(request: FastifyRequest, id: string): Promise<ActivityResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    const existing = await prisma.activity.findFirst({
      where: { id, tenantId, deletedAt: null, type: 'task' },
    })

    if (!existing) {
      throw new NotFoundError('Task', id)
    }

    // Check completion criteria
    if (existing.completionType === 'document_upload') {
      const attachments = parseStoredAttachments(existing.attachments)
      if (attachments.length === 0) {
        throw new Error('This task requires a document upload before it can be completed')
      }
    }

    const activity = await prisma.activity.update({
      where: { id },
      data: { completedAt: new Date() },
      include: activityIncludes,
    })

    // Create next occurrence if this is a recurring task
    if (activity.recurrenceFrequency !== 'none') {
      await this.createNextOccurrence(request, activity)
    }

    // Notify owner that task is completed
    if (activity.ownerId !== userId) {
      notificationDispatcher
        .dispatch({
          type: 'task_completed',
          tenantId,
          userId: activity.ownerId,
          title: 'Task Completed',
          message: `Task completed: ${activity.subject}`,
          link: `/activities?task=${activity.id}`,
          metadata: { taskId: activity.id, completedBy: userId },
        })
        .catch((err) => {
          logger.error({ activityId: activity.id, error: err }, 'Failed to dispatch task completed notification')
        })
    }

    return await toActivityResponse(activity)
  }

  /**
   * Create the next occurrence of a recurring task
   */
  private async createNextOccurrence(
    request: FastifyRequest,
    completedTask: Activity & { owner: any; assignedTo?: any }
  ): Promise<void> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    // Calculate next due date
    const nextDueDate = calculateNextDueDate(completedTask)
    if (!nextDueDate) {
      logger.warn({ activityId: completedTask.id }, 'Could not calculate next due date for recurring task')
      return
    }

    // Check if recurrence has ended
    if (completedTask.recurrenceEndDate && isAfter(nextDueDate, completedTask.recurrenceEndDate)) {
      logger.info({ activityId: completedTask.id }, 'Recurrence end date reached, not creating next occurrence')
      return
    }

    // Determine the parent ID (original task in the recurrence chain)
    const parentId = completedTask.recurrenceParentId || completedTask.id
    const nextIndex = (completedTask.recurrenceIndex || 1) + 1

    // Create the next occurrence
    const nextTask = await prisma.activity.create({
      data: {
        tenantId,
        type: 'task',
        subject: completedTask.subject,
        description: completedTask.description,
        dueDate: nextDueDate,
        priority: completedTask.priority,
        completionType: completedTask.completionType,
        requiredDocumentLabel: completedTask.requiredDocumentLabel,
        completionEmailTo: completedTask.completionEmailTo,
        contactId: completedTask.contactId,
        companyId: completedTask.companyId,
        dealId: completedTask.dealId,
        ownerId: completedTask.ownerId,
        assignedToId: completedTask.assignedToId,
        createdBy: userId,
        // Copy recurrence config
        recurrenceFrequency: completedTask.recurrenceFrequency,
        recurrenceDayOfWeek: completedTask.recurrenceDayOfWeek,
        recurrenceDayOfMonth: completedTask.recurrenceDayOfMonth,
        recurrenceInterval: completedTask.recurrenceInterval,
        recurrenceUnit: completedTask.recurrenceUnit,
        recurrenceEndDate: completedTask.recurrenceEndDate,
        recurrenceParentId: parentId,
        recurrenceIndex: nextIndex,
      },
    })

    logger.info(
      { originalId: completedTask.id, newId: nextTask.id, nextDueDate },
      'Created next recurring task occurrence'
    )

    // Notify assignee about the new recurring task
    if (nextTask.assignedToId && nextTask.assignedToId !== userId) {
      notificationDispatcher
        .dispatch({
          type: 'task_assigned',
          tenantId,
          userId: nextTask.assignedToId,
          title: 'Recurring Task',
          message: `Next occurrence created: ${nextTask.subject}`,
          link: `/activities?task=${nextTask.id}`,
          metadata: { taskId: nextTask.id, parentId, occurrenceIndex: nextIndex },
        })
        .catch((err) => {
          logger.error({ activityId: nextTask.id, error: err }, 'Failed to dispatch recurring task notification')
        })
    }
  }

  /**
   * Uncomplete a task
   */
  async uncompleteTask(request: FastifyRequest, id: string): Promise<ActivityResponse> {
    const tenantId = request.tenant!.id

    const existing = await prisma.activity.findFirst({
      where: { id, tenantId, deletedAt: null, type: 'task' },
    })

    if (!existing) {
      throw new NotFoundError('Task', id)
    }

    const activity = await prisma.activity.update({
      where: { id },
      data: { completedAt: null },
      include: activityIncludes,
    })

    return await toActivityResponse(activity)
  }

  /**
   * Stop recurrence for a task (sets recurrenceFrequency to 'none')
   */
  async stopRecurrence(request: FastifyRequest, id: string): Promise<ActivityResponse> {
    const tenantId = request.tenant!.id

    const existing = await prisma.activity.findFirst({
      where: { id, tenantId, deletedAt: null, type: 'task' },
    })

    if (!existing) {
      throw new NotFoundError('Task', id)
    }

    if (existing.recurrenceFrequency === 'none') {
      throw new Error('This task is not recurring')
    }

    const activity = await prisma.activity.update({
      where: { id },
      data: { recurrenceFrequency: 'none' },
      include: activityIncludes,
    })

    logger.info({ activityId: id }, 'Stopped recurrence for task')

    return await toActivityResponse(activity)
  }

  /**
   * Get a signed upload URL for activity attachments
   */
  async getUploadUrl(
    request: FastifyRequest,
    id: string,
    input: { filename: string; contentType: string }
  ): Promise<{
    uploadUrl: string
    key: string
    expiresIn: number
  }> {
    const tenantId = request.tenant!.id

    const existing = await prisma.activity.findFirst({
      where: { id, tenantId, deletedAt: null },
    })

    if (!existing) {
      throw new NotFoundError('Activity', id)
    }

    const folder = `activities/${tenantId}/${id}`
    const result = await getUploadUrl(input.filename, input.contentType, folder, 'internal')

    return {
      uploadUrl: result.uploadUrl,
      key: result.key,
      expiresIn: result.expiresIn,
    }
  }

  /**
   * Confirm an attachment upload and auto-complete if criteria met
   */
  async confirmAttachment(
    request: FastifyRequest,
    id: string,
    input: {
      key: string
      filename: string
      contentType: string
      size: number
    }
  ): Promise<ActivityResponse> {
    const tenantId = request.tenant!.id

    const existing = await prisma.activity.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: activityIncludes,
    })

    if (!existing) {
      throw new NotFoundError('Activity', id)
    }

    // Parse existing attachments and add new one
    const currentAttachments = parseStoredAttachments(existing.attachments)
    const newAttachment: StoredAttachment = {
      key: input.key,
      name: input.filename,
      contentType: input.contentType,
      size: input.size,
    }
    const updatedAttachments = [...currentAttachments, newAttachment]

    // Build update data
    const updateData: any = {
      attachments: updatedAttachments,
    }

    // Auto-complete: if completionType is document_upload and task not yet completed
    if (existing.completionType === 'document_upload' && !existing.completedAt) {
      updateData.completedAt = new Date()
    }

    const activity = await prisma.activity.update({
      where: { id },
      data: updateData,
      include: activityIncludes,
    })

    // If auto-completed, notify the owner
    if (!existing.completedAt && activity.completedAt && activity.ownerId !== request.user!.userId) {
      notificationDispatcher
        .dispatch({
          type: 'task_completed',
          tenantId,
          userId: activity.ownerId,
          title: 'Task Auto-Completed',
          message: `Task auto-completed via document upload: ${activity.subject}`,
          link: `/activities?task=${activity.id}`,
          metadata: { taskId: activity.id, completedBy: request.user!.userId, autoCompleted: true },
        })
        .catch((err) => {
          logger.error({ activityId: activity.id, error: err }, 'Failed to dispatch auto-complete notification')
        })
    }

    return await toActivityResponse(activity)
  }

  /**
   * Remove an attachment from an activity
   */
  async removeAttachment(request: FastifyRequest, id: string, attachmentKey: string): Promise<ActivityResponse> {
    const tenantId = request.tenant!.id

    const existing = await prisma.activity.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: activityIncludes,
    })

    if (!existing) {
      throw new NotFoundError('Activity', id)
    }

    const currentAttachments = parseStoredAttachments(existing.attachments)
    const updatedAttachments = currentAttachments.filter((a) => a.key !== attachmentKey)

    const activity = await prisma.activity.update({
      where: { id },
      data: { attachments: updatedAttachments as any },
      include: activityIncludes,
    })

    return await toActivityResponse(activity)
  }
}
