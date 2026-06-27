/**
 * Group Automation Service
 *
 * Business logic for group-based automations. Handles CRUD operations,
 * trigger execution, and smart group membership tracking.
 */

import type { FastifyRequest } from 'fastify'
import type {
  Prisma,
  AutomationTrigger,
  AutomationAction,
  AutomationExecutionStatus,
} from '../../generated/prisma/client.js'
import { prisma } from '../../config/index.js'
import { logger } from '../../utils/logger.js'
import { NotFoundError, BadRequestError, ConflictError } from '../../utils/errors.js'
import { buildPaginationMeta } from '../../utils/pagination.js'
import { notificationsService } from '../notifications/notifications.service.js'
import { queueGroupAutomation } from '../../jobs/taskService.js'
import type { SmartGroupFilterCriteria } from '../contact-groups/contact-group.schema.js'
import type {
  CreateGroupAutomationInput,
  UpdateGroupAutomationInput,
  ListGroupAutomationsQuery,
  ListAutomationExecutionsQuery,
  GroupAutomationResponse,
  AutomationExecutionResponse,
  StartSequenceConfig,
  SendNotificationConfig,
  UpdateFieldConfig,
  WebhookConfig,
  ActionConfig,
} from './group-automation.schema.js'

export class GroupAutomationService {
  // ============================================================================
  // CRUD Operations
  // ============================================================================

  /**
   * List automations for a tenant with optional filters
   */
  async list(request: FastifyRequest, query: ListGroupAutomationsQuery) {
    const tenantId = request.tenant!.id
    const { groupId, isActive, triggerType, actionType, page, limit } = query

    const where: Prisma.GroupAutomationWhereInput = {
      tenantId,
      ...(groupId && { groupId }),
      ...(isActive !== undefined && { isActive }),
      ...(triggerType && { triggerType }),
      ...(actionType && { actionType }),
    }

    const [automations, total] = await Promise.all([
      prisma.groupAutomation.findMany({
        where,
        include: {
          group: {
            select: {
              id: true,
              name: true,
              color: true,
              type: true,
            },
          },
          _count: {
            select: { executions: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.groupAutomation.count({ where }),
    ])

    return {
      automations: automations.map(this.formatAutomation),
      pagination: buildPaginationMeta(total, { page, limit, sortOrder: 'desc' }),
    }
  }

  /**
   * Get automation by ID
   */
  async getById(request: FastifyRequest, automationId: string) {
    const tenantId = request.tenant!.id

    const automation = await prisma.groupAutomation.findFirst({
      where: { id: automationId, tenantId },
      include: {
        group: {
          select: {
            id: true,
            name: true,
            color: true,
            type: true,
          },
        },
        _count: {
          select: { executions: true },
        },
      },
    })

    if (!automation) {
      throw new NotFoundError('Group automation', automationId)
    }

    return this.formatAutomation(automation)
  }

  /**
   * Create a new automation
   */
  async create(request: FastifyRequest, data: CreateGroupAutomationInput) {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    // Verify group exists and belongs to tenant
    const group = await prisma.contactGroup.findFirst({
      where: { id: data.groupId, tenantId, deletedAt: null },
    })

    if (!group) {
      throw new NotFoundError('Contact group', data.groupId)
    }

    // For start_sequence action, verify sequence exists
    if (data.actionType === 'start_sequence') {
      const config = data.actionConfig as StartSequenceConfig
      const sequence = await prisma.sequence.findFirst({
        where: { id: config.sequenceId, tenantId },
      })
      if (!sequence) {
        throw new BadRequestError(`Sequence ${config.sequenceId} not found`)
      }
    }

    const automation = await prisma.groupAutomation.create({
      data: {
        tenantId,
        groupId: data.groupId,
        name: data.name,
        description: data.description,
        isActive: data.isActive ?? true,
        triggerType: data.triggerType,
        actionType: data.actionType,
        actionConfig: data.actionConfig as Prisma.InputJsonValue,
        createdBy: userId,
      },
      include: {
        group: {
          select: {
            id: true,
            name: true,
            color: true,
            type: true,
          },
        },
        _count: {
          select: { executions: true },
        },
      },
    })

    logger.info(
      { automationId: automation.id, groupId: data.groupId, triggerType: data.triggerType },
      'Group automation created'
    )

    return this.formatAutomation(automation)
  }

  /**
   * Update an existing automation
   */
  async update(request: FastifyRequest, automationId: string, data: UpdateGroupAutomationInput) {
    const tenantId = request.tenant!.id

    // Verify automation exists
    const existing = await prisma.groupAutomation.findFirst({
      where: { id: automationId, tenantId },
    })

    if (!existing) {
      throw new NotFoundError('Group automation', automationId)
    }

    // For start_sequence action, verify sequence exists if actionConfig is being updated
    if (data.actionType === 'start_sequence' && data.actionConfig) {
      const config = data.actionConfig as StartSequenceConfig
      const sequence = await prisma.sequence.findFirst({
        where: { id: config.sequenceId, tenantId },
      })
      if (!sequence) {
        throw new BadRequestError(`Sequence ${config.sequenceId} not found`)
      }
    }

    const automation = await prisma.groupAutomation.update({
      where: { id: automationId },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.isActive !== undefined && { isActive: data.isActive }),
        ...(data.triggerType !== undefined && { triggerType: data.triggerType }),
        ...(data.actionType !== undefined && { actionType: data.actionType }),
        ...(data.actionConfig !== undefined && {
          actionConfig: data.actionConfig as Prisma.InputJsonValue,
        }),
      },
      include: {
        group: {
          select: {
            id: true,
            name: true,
            color: true,
            type: true,
          },
        },
        _count: {
          select: { executions: true },
        },
      },
    })

    logger.info({ automationId }, 'Group automation updated')

    return this.formatAutomation(automation)
  }

  /**
   * Delete an automation
   */
  async delete(request: FastifyRequest, automationId: string) {
    const tenantId = request.tenant!.id

    const automation = await prisma.groupAutomation.findFirst({
      where: { id: automationId, tenantId },
    })

    if (!automation) {
      throw new NotFoundError('Group automation', automationId)
    }

    await prisma.groupAutomation.delete({
      where: { id: automationId },
    })

    logger.info({ automationId }, 'Group automation deleted')
  }

  // ============================================================================
  // Execution Log Operations
  // ============================================================================

  /**
   * List execution logs for an automation
   */
  async listExecutions(request: FastifyRequest, automationId: string, query: ListAutomationExecutionsQuery) {
    const tenantId = request.tenant!.id
    const { status, contactId, page, limit } = query

    // Verify automation exists and belongs to tenant
    const automation = await prisma.groupAutomation.findFirst({
      where: { id: automationId, tenantId },
    })

    if (!automation) {
      throw new NotFoundError('Group automation', automationId)
    }

    const where: Prisma.AutomationExecutionWhereInput = {
      automationId,
      ...(status && { status }),
      ...(contactId && { contactId }),
    }

    const [executions, total] = await Promise.all([
      prisma.automationExecution.findMany({
        where,
        orderBy: { executedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.automationExecution.count({ where }),
    ])

    // Fetch contact details
    const contactIds = [...new Set(executions.map((e) => e.contactId))]
    const contacts = await prisma.contact.findMany({
      where: { id: { in: contactIds } },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
      },
    })
    const contactMap = new Map(contacts.map((c) => [c.id, c]))

    return {
      executions: executions.map((e) => ({
        id: e.id,
        automationId: e.automationId,
        contactId: e.contactId,
        status: e.status as AutomationExecutionStatus,
        errorMessage: e.errorMessage,
        executedAt: e.executedAt,
        completedAt: e.completedAt,
        metadata: e.metadata as Record<string, unknown> | null,
        contact: contactMap.get(e.contactId),
      })),
      pagination: buildPaginationMeta(total, { page, limit, sortOrder: 'desc' }),
    }
  }

  /**
   * Get execution stats for an automation or group
   */
  async getStats(request: FastifyRequest, groupId?: string) {
    const tenantId = request.tenant!.id

    const where: Prisma.GroupAutomationWhereInput = {
      tenantId,
      ...(groupId && { groupId }),
    }

    const automations = await prisma.groupAutomation.findMany({
      where,
      select: {
        id: true,
        isActive: true,
        triggerType: true,
        actionType: true,
      },
    })

    const automationIds = automations.map((a) => a.id)

    const executionStats = await prisma.automationExecution.groupBy({
      by: ['status'],
      where: { automationId: { in: automationIds } },
      _count: true,
    })

    const stats = {
      total: automations.length,
      active: automations.filter((a) => a.isActive).length,
      inactive: automations.filter((a) => !a.isActive).length,
      byTrigger: {
        on_group_enter: automations.filter((a) => a.triggerType === 'on_group_enter').length,
        on_group_leave: automations.filter((a) => a.triggerType === 'on_group_leave').length,
      },
      byAction: {
        start_sequence: automations.filter((a) => a.actionType === 'start_sequence').length,
        send_notification: automations.filter((a) => a.actionType === 'send_notification').length,
        update_field: automations.filter((a) => a.actionType === 'update_field').length,
        webhook: automations.filter((a) => a.actionType === 'webhook').length,
      },
      executions: {
        total: executionStats.reduce((sum, e) => sum + e._count, 0),
        success: executionStats.find((e) => e.status === 'success')?._count ?? 0,
        failed: executionStats.find((e) => e.status === 'failed')?._count ?? 0,
        pending: executionStats.find((e) => e.status === 'pending')?._count ?? 0,
        skipped: executionStats.find((e) => e.status === 'skipped')?._count ?? 0,
      },
    }

    return stats
  }

  // ============================================================================
  // Trigger Handling (called from contact-group.service)
  // ============================================================================

  /**
   * Handle trigger event - queue automation executions for contacts
   * Called when contacts enter or leave a group
   */
  async handleTrigger(tenantId: string, groupId: string, contactIds: string[], triggerType: AutomationTrigger) {
    if (contactIds.length === 0) return

    // Find active automations for this group and trigger type
    const automations = await prisma.groupAutomation.findMany({
      where: {
        tenantId,
        groupId,
        triggerType,
        isActive: true,
      },
    })

    if (automations.length === 0) {
      logger.debug({ groupId, triggerType }, 'No active automations for trigger')
      return
    }

    logger.info(
      { groupId, triggerType, automationCount: automations.length, contactCount: contactIds.length },
      'Processing automation triggers'
    )

    // Queue execution for each automation and contact combination
    for (const automation of automations) {
      for (const contactId of contactIds) {
        try {
          // Create pending execution record
          const execution = await prisma.automationExecution.create({
            data: {
              automationId: automation.id,
              contactId,
              status: 'pending',
            },
          })

          // Queue for async execution via Cloud Tasks
          await queueGroupAutomation({
            executionId: execution.id,
            automationId: automation.id,
            contactId,
            tenantId,
            actionType: automation.actionType,
            actionConfig: automation.actionConfig as Record<string, unknown>,
          })

          logger.debug(
            { automationId: automation.id, contactId, executionId: execution.id },
            'Automation execution queued'
          )
        } catch (error) {
          logger.error({ automationId: automation.id, contactId, error }, 'Failed to queue automation execution')
        }
      }
    }
  }

  // ============================================================================
  // Action Execution (called from task handler)
  // ============================================================================

  /**
   * Execute an automation action
   * Called by the Cloud Tasks handler
   */
  async executeAction(
    executionId: string,
    automationId: string,
    contactId: string,
    tenantId: string,
    actionType: AutomationAction,
    actionConfig: Record<string, unknown>
  ): Promise<void> {
    // Update status to running
    await prisma.automationExecution.update({
      where: { id: executionId },
      data: { status: 'running' },
    })

    try {
      const metadata: Record<string, unknown> = {}

      switch (actionType) {
        case 'start_sequence':
          await this.executeStartSequence(tenantId, contactId, actionConfig as unknown as StartSequenceConfig, metadata)
          break

        case 'send_notification':
          await this.executeSendNotification(
            tenantId,
            contactId,
            actionConfig as unknown as SendNotificationConfig,
            metadata
          )
          break

        case 'update_field':
          await this.executeUpdateField(tenantId, contactId, actionConfig as unknown as UpdateFieldConfig, metadata)
          break

        case 'webhook':
          await this.executeWebhook(tenantId, contactId, actionConfig as unknown as WebhookConfig, metadata)
          break
      }

      // Mark as success
      await prisma.automationExecution.update({
        where: { id: executionId },
        data: {
          status: 'success',
          completedAt: new Date(),
          metadata: metadata as Prisma.InputJsonValue,
        },
      })

      logger.info({ executionId, actionType }, 'Automation action executed successfully')
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'

      // Mark as failed
      await prisma.automationExecution.update({
        where: { id: executionId },
        data: {
          status: 'failed',
          completedAt: new Date(),
          errorMessage,
        },
      })

      logger.error({ executionId, actionType, error: errorMessage }, 'Automation action failed')
      throw error
    }
  }

  // ============================================================================
  // Action Implementations
  // ============================================================================

  private async executeStartSequence(
    tenantId: string,
    contactId: string,
    config: StartSequenceConfig,
    metadata: Record<string, unknown>
  ) {
    const { sequenceId, skipIfEnrolled } = config

    // Check if contact is already enrolled
    if (skipIfEnrolled) {
      const existingEnrollment = await prisma.sequenceEnrollment.findFirst({
        where: {
          sequenceId,
          contactId,
          status: 'active',
        },
      })

      if (existingEnrollment) {
        metadata.skipped = true
        metadata.reason = 'Contact already enrolled in sequence'
        logger.debug({ contactId, sequenceId }, 'Skipping sequence enrollment - already enrolled')
        return
      }
    }

    // Verify contact has email
    const contact = await prisma.contact.findFirst({
      where: { id: contactId, tenantId },
      select: { email: true },
    })

    if (!contact?.email) {
      metadata.skipped = true
      metadata.reason = 'Contact has no email address'
      logger.debug({ contactId }, 'Skipping sequence enrollment - no email')
      return
    }

    // Get sequence with first step
    const sequence = await prisma.sequence.findFirst({
      where: { id: sequenceId, tenantId, status: 'active' },
      include: {
        steps: {
          orderBy: { order: 'asc' },
          take: 1,
        },
      },
    })

    if (!sequence || sequence.steps.length === 0) {
      throw new Error('Sequence not found or has no steps')
    }

    // Create enrollment
    const enrollment = await prisma.sequenceEnrollment.create({
      data: {
        sequenceId,
        contactId,
        status: 'active',
        currentStep: 0,
        nextStepAt: new Date(), // Immediate execution
      },
    })

    metadata.enrollmentId = enrollment.id
    metadata.sequenceId = sequenceId

    logger.info({ contactId, sequenceId, enrollmentId: enrollment.id }, 'Contact enrolled in sequence')
  }

  private async executeSendNotification(
    tenantId: string,
    contactId: string,
    config: SendNotificationConfig,
    metadata: Record<string, unknown>
  ) {
    const { userIds, message } = config

    // Get contact details for message interpolation
    const contact = await prisma.contact.findFirst({
      where: { id: contactId, tenantId },
      select: {
        firstName: true,
        lastName: true,
        email: true,
        ownerId: true,
      },
    })

    if (!contact) {
      throw new Error('Contact not found')
    }

    // Interpolate message with contact data
    const interpolatedMessage = message
      .replace(/\{\{contact\.firstName\}\}/g, contact.firstName || '')
      .replace(/\{\{contact\.lastName\}\}/g, contact.lastName || '')
      .replace(/\{\{contact\.email\}\}/g, contact.email || '')

    // Determine recipients
    let recipientIds = userIds
    if (recipientIds.length === 0 && contact.ownerId) {
      recipientIds = [contact.ownerId]
    }

    if (recipientIds.length === 0) {
      metadata.skipped = true
      metadata.reason = 'No notification recipients'
      return
    }

    // Send notification to each recipient
    const notificationIds: string[] = []
    for (const userId of recipientIds) {
      const notification = await notificationsService.create({
        tenantId,
        userId,
        type: 'system',
        title: 'Group Automation',
        message: interpolatedMessage,
        link: `/contacts/${contactId}`,
        metadata: { contactId, automationType: 'group_automation' },
      })
      notificationIds.push(notification.id)
    }

    metadata.notificationIds = notificationIds
    metadata.recipientCount = recipientIds.length

    logger.info({ contactId, recipientCount: recipientIds.length }, 'Notifications sent')
  }

  private async executeUpdateField(
    tenantId: string,
    contactId: string,
    config: UpdateFieldConfig,
    metadata: Record<string, unknown>
  ) {
    const { field, value } = config

    // Determine if it's a standard field or custom field
    const standardFields = [
      'lifecycleStage',
      'leadScore',
      'source',
      'jobTitle',
      'department',
      'phone',
      'mobile',
      'city',
      'state',
      'country',
    ]

    if (standardFields.includes(field)) {
      // Update standard field
      await prisma.contact.update({
        where: { id: contactId },
        data: { [field]: value },
      })
    } else {
      // Update custom field
      const contact = await prisma.contact.findFirst({
        where: { id: contactId, tenantId },
        select: { customFields: true },
      })

      const currentCustomFields = (contact?.customFields as Record<string, unknown>) || {}
      const updatedCustomFields = { ...currentCustomFields, [field]: value }

      await prisma.contact.update({
        where: { id: contactId },
        data: { customFields: updatedCustomFields as Prisma.InputJsonValue },
      })
    }

    metadata.field = field
    metadata.value = value

    logger.info({ contactId, field, value }, 'Contact field updated')
  }

  private async executeWebhook(
    tenantId: string,
    contactId: string,
    config: WebhookConfig,
    metadata: Record<string, unknown>
  ) {
    const { url, method, headers, includeContactData } = config

    const body: Record<string, unknown> = {
      event: 'group_automation',
      timestamp: new Date().toISOString(),
      contactId,
    }

    if (includeContactData) {
      const contact = await prisma.contact.findFirst({
        where: { id: contactId, tenantId },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          mobile: true,
          jobTitle: true,
          department: true,
          lifecycleStage: true,
          leadScore: true,
          source: true,
          tags: true,
          customFields: true,
        },
      })

      body.contact = contact
    }

    const response = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify(body),
    })

    metadata.webhookUrl = url
    metadata.responseStatus = response.status
    metadata.responseOk = response.ok

    if (!response.ok) {
      const responseText = await response.text().catch(() => 'Unable to read response')
      throw new Error(`Webhook failed with status ${response.status}: ${responseText}`)
    }

    logger.info({ contactId, url, status: response.status }, 'Webhook executed')
  }

  // ============================================================================
  // Smart Group Membership Cache
  // ============================================================================

  /**
   * Update the smart group membership cache for a contact
   * Called after contact updates to detect enter/leave events
   */
  async updateSmartGroupMembershipCache(tenantId: string, contactId: string) {
    // Get all smart groups for this tenant that have automations
    const smartGroups = await prisma.contactGroup.findMany({
      where: {
        tenantId,
        type: 'smart',
        deletedAt: null,
        automations: {
          some: {
            isActive: true,
          },
        },
      },
      select: {
        id: true,
        filterCriteria: true,
      },
    })

    if (smartGroups.length === 0) return

    // Get current cache for this contact
    const currentCache = await prisma.smartGroupMembershipCache.findMany({
      where: { contactId },
      select: { groupId: true },
    })
    const cachedGroupIds = new Set(currentCache.map((c) => c.groupId))

    // Get the contact to evaluate against smart group criteria
    const contact = await prisma.contact.findFirst({
      where: { id: contactId, tenantId },
    })

    if (!contact) return

    // Evaluate membership in each smart group
    const enteredGroups: string[] = []
    const leftGroups: string[] = []

    for (const group of smartGroups) {
      const isMember = await this.evaluateSmartGroupMembership(contact, group.filterCriteria)
      const wasCached = cachedGroupIds.has(group.id)

      if (isMember && !wasCached) {
        // Contact entered the group
        enteredGroups.push(group.id)
        await prisma.smartGroupMembershipCache.create({
          data: { groupId: group.id, contactId },
        })
      } else if (!isMember && wasCached) {
        // Contact left the group
        leftGroups.push(group.id)
        await prisma.smartGroupMembershipCache.deleteMany({
          where: { groupId: group.id, contactId },
        })
      }
    }

    // Trigger automations for enter events
    for (const groupId of enteredGroups) {
      await this.handleTrigger(tenantId, groupId, [contactId], 'on_group_enter')
    }

    // Trigger automations for leave events
    for (const groupId of leftGroups) {
      await this.handleTrigger(tenantId, groupId, [contactId], 'on_group_leave')
    }
  }

  /**
   * Initialize smart group membership cache for a new smart group
   * Call this when creating a smart group that has automations
   */
  async initializeSmartGroupCache(tenantId: string, groupId: string) {
    // Import the helper from contact-groups
    const { buildSmartGroupWhereClause } = await import('../contact-groups/contact-group.service.js')

    const group = await prisma.contactGroup.findFirst({
      where: { id: groupId, tenantId, type: 'smart' },
      select: { filterCriteria: true },
    })

    if (!group?.filterCriteria) return

    // Get all contacts that match the smart group criteria
    const criteria = group.filterCriteria as SmartGroupFilterCriteria
    const whereClause = buildSmartGroupWhereClause(criteria, tenantId)
    const matchingContacts = await prisma.contact.findMany({
      where: whereClause,
      select: { id: true },
    })

    // Bulk insert cache entries
    if (matchingContacts.length > 0) {
      await prisma.smartGroupMembershipCache.createMany({
        data: matchingContacts.map((c) => ({
          groupId,
          contactId: c.id,
        })),
        skipDuplicates: true,
      })
    }

    logger.info({ groupId, cachedCount: matchingContacts.length }, 'Smart group membership cache initialized')
  }

  /**
   * Evaluate if a contact matches smart group criteria
   */
  private async evaluateSmartGroupMembership(
    contact: Record<string, unknown>,
    filterCriteria: unknown
  ): Promise<boolean> {
    if (!filterCriteria) return false

    const criteria = filterCriteria as {
      logic: 'AND' | 'OR'
      conditions: Array<{
        field: string
        operator: string
        value?: unknown
      }>
    }

    const results = criteria.conditions.map((condition) => {
      const fieldValue = contact[condition.field]

      switch (condition.operator) {
        case 'equals':
          return fieldValue === condition.value
        case 'notEquals':
          return fieldValue !== condition.value
        case 'greaterThan':
          return Number(fieldValue) > Number(condition.value)
        case 'lessThan':
          return Number(fieldValue) < Number(condition.value)
        case 'greaterThanOrEqual':
          return Number(fieldValue) >= Number(condition.value)
        case 'lessThanOrEqual':
          return Number(fieldValue) <= Number(condition.value)
        case 'contains':
          return String(fieldValue).toLowerCase().includes(String(condition.value).toLowerCase())
        case 'notContains':
          return !String(fieldValue).toLowerCase().includes(String(condition.value).toLowerCase())
        case 'isEmpty':
          return fieldValue === null || fieldValue === undefined || fieldValue === ''
        case 'isNotEmpty':
          return fieldValue !== null && fieldValue !== undefined && fieldValue !== ''
        case 'hasSome':
          return (
            Array.isArray(fieldValue) &&
            Array.isArray(condition.value) &&
            condition.value.some((v: unknown) => fieldValue.includes(v))
          )
        case 'hasAll':
          return (
            Array.isArray(fieldValue) &&
            Array.isArray(condition.value) &&
            condition.value.every((v: unknown) => fieldValue.includes(v))
          )
        case 'hasNone':
          return (
            Array.isArray(fieldValue) &&
            Array.isArray(condition.value) &&
            !condition.value.some((v: unknown) => fieldValue.includes(v))
          )
        default:
          return false
      }
    })

    return criteria.logic === 'AND' ? results.every((r) => r) : results.some((r) => r)
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  private formatAutomation(automation: {
    id: string
    groupId: string
    name: string
    description: string | null
    isActive: boolean
    triggerType: AutomationTrigger
    actionType: AutomationAction
    actionConfig: unknown
    createdBy: string
    createdAt: Date
    updatedAt: Date
    group?: {
      id: string
      name: string
      color: string
      type: string
    }
    _count?: {
      executions: number
    }
  }): GroupAutomationResponse {
    return {
      id: automation.id,
      groupId: automation.groupId,
      name: automation.name,
      description: automation.description,
      isActive: automation.isActive,
      triggerType: automation.triggerType as AutomationTrigger,
      actionType: automation.actionType as AutomationAction,
      actionConfig: automation.actionConfig as ActionConfig,
      createdBy: automation.createdBy,
      createdAt: automation.createdAt,
      updatedAt: automation.updatedAt,
      group: automation.group
        ? {
            id: automation.group.id,
            name: automation.group.name,
            color: automation.group.color,
            type: automation.group.type as 'static' | 'smart',
          }
        : undefined,
      _count: automation._count,
    }
  }
}

export const groupAutomationService = new GroupAutomationService()
