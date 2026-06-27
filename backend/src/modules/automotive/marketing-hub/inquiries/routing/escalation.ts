/**
 * Escalation Handler
 * Manages inquiry escalation rules and execution
 */

import { prisma } from '../../../../../config/database.js'
import { logger } from '../../../../../utils/logger.js'
import type { Urgency } from '../inquiry.schema.js'

export interface EscalationRule {
  id: string
  name: string
  enabled: boolean
  trigger: {
    type: 'sla_breach' | 'urgency' | 'no_response' | 'manual'
    thresholdMinutes?: number
    urgencyLevel?: Urgency
  }
  action: {
    type: 'escalate_to_manager' | 'escalate_to_user' | 'notify' | 'reassign'
    targetUserId?: string
    targetRoleId?: string
    notificationChannels?: ('email' | 'sms' | 'in_app')[]
    message?: string
  }
}

export interface EscalationResult {
  escalated: boolean
  newAssigneeId?: string
  notificationsSent?: string[]
  reason?: string
}

/**
 * Default escalation rules
 */
export const DEFAULT_ESCALATION_RULES: EscalationRule[] = [
  {
    id: 'critical_immediate',
    name: 'Critical Urgency Immediate Escalation',
    enabled: true,
    trigger: {
      type: 'urgency',
      urgencyLevel: 'critical',
    },
    action: {
      type: 'notify',
      targetRoleId: 'sales_manager',
      notificationChannels: ['email', 'in_app'],
      message: 'Critical inquiry received - immediate attention required',
    },
  },
  {
    id: 'no_response_30min',
    name: '30 Minute No Response',
    enabled: true,
    trigger: {
      type: 'no_response',
      thresholdMinutes: 30,
    },
    action: {
      type: 'notify',
      targetRoleId: 'sales_manager',
      notificationChannels: ['in_app'],
      message: 'Inquiry has no response after 30 minutes',
    },
  },
  {
    id: 'no_response_60min',
    name: '60 Minute SLA Breach',
    enabled: true,
    trigger: {
      type: 'sla_breach',
      thresholdMinutes: 60,
    },
    action: {
      type: 'escalate_to_manager',
      notificationChannels: ['email', 'in_app'],
      message: 'SLA breach - inquiry unresponded for over 1 hour',
    },
  },
  {
    id: 'high_urgency_2hr',
    name: 'High Urgency 2 Hour Escalation',
    enabled: true,
    trigger: {
      type: 'no_response',
      thresholdMinutes: 120,
      urgencyLevel: 'high',
    },
    action: {
      type: 'reassign',
      targetRoleId: 'senior_sales',
      notificationChannels: ['email'],
      message: 'High urgency inquiry reassigned due to no response',
    },
  },
]

/**
 * Escalation handler service
 */
export class EscalationHandler {
  /**
   * Check if inquiry needs escalation
   */
  async checkEscalation(tenantId: string, inquiryId: string, rules?: EscalationRule[]): Promise<EscalationResult> {
    const inquiry = await prisma.marketingHubInquiry.findUnique({
      where: { id: inquiryId },
      include: {
        assignee: true,
      },
    })

    if (!inquiry) {
      return { escalated: false, reason: 'Inquiry not found' }
    }

    // Get applicable rules
    const applicableRules = rules || (await this.getRules(tenantId))
    const enabledRules = applicableRules.filter((r) => r.enabled)

    // Check each rule
    for (const rule of enabledRules) {
      const triggered = await this.evaluateRule(rule, inquiry)

      if (triggered) {
        logger.info(
          {
            tenantId,
            inquiryId,
            ruleId: rule.id,
          },
          'Escalation rule triggered'
        )

        return await this.executeAction(tenantId, inquiry, rule)
      }
    }

    return { escalated: false }
  }

  /**
   * Get escalation rules for tenant
   */
  private async getRules(tenantId: string): Promise<EscalationRule[]> {
    // Try to get custom rules from config
    const config = await prisma.marketingHubConfig.findFirst({
      where: {
        tenantId,
        branchId: null,
      },
    })

    if (config?.config) {
      const rules = (config.config as any)?.routing?.escalationRules
      if (rules) {
        return rules as EscalationRule[]
      }
    }

    return DEFAULT_ESCALATION_RULES
  }

  /**
   * Evaluate if a rule is triggered
   */
  private async evaluateRule(
    rule: EscalationRule,
    inquiry: {
      id: string
      urgency: string | null
      assignedAt: Date | null
      status: string
    }
  ): Promise<boolean> {
    const now = new Date()

    switch (rule.trigger.type) {
      case 'urgency':
        return inquiry.urgency === rule.trigger.urgencyLevel

      case 'no_response': {
        // Check if inquiry has been responded to (status progression)
        const hasResponse = ['responded', 'resolved'].includes(inquiry.status)
        if (hasResponse) return false
        if (!inquiry.assignedAt) return false

        // Check if urgency matches (if specified)
        if (rule.trigger.urgencyLevel && inquiry.urgency !== rule.trigger.urgencyLevel) {
          return false
        }

        const minutesSinceAssignment = (now.getTime() - inquiry.assignedAt.getTime()) / (1000 * 60)
        return minutesSinceAssignment >= (rule.trigger.thresholdMinutes || 30)
      }

      case 'sla_breach': {
        // Check if inquiry has been responded to (status progression)
        const hasResponseSLA = ['responded', 'resolved'].includes(inquiry.status)
        if (hasResponseSLA) return false
        if (!inquiry.assignedAt) return false

        const minutesElapsed = (now.getTime() - inquiry.assignedAt.getTime()) / (1000 * 60)
        return minutesElapsed >= (rule.trigger.thresholdMinutes || 60)
      }

      case 'manual':
        return false // Manual escalations handled separately

      default:
        return false
    }
  }

  /**
   * Execute escalation action
   */
  private async executeAction(
    tenantId: string,
    inquiry: {
      id: string
      branchId: string | null
      assignedTo: string | null
    },
    rule: EscalationRule
  ): Promise<EscalationResult> {
    const result: EscalationResult = {
      escalated: true,
      notificationsSent: [],
    }

    switch (rule.action.type) {
      case 'escalate_to_manager':
      case 'escalate_to_user': {
        const managerId = await this.findManager(
          tenantId,
          inquiry.branchId,
          rule.action.targetUserId,
          rule.action.targetRoleId
        )

        if (managerId) {
          await prisma.marketingHubInquiry.update({
            where: { id: inquiry.id },
            data: {
              assignedTo: managerId,
              assignedAt: new Date(),
            },
          })
          result.newAssigneeId = managerId
        }
        break
      }

      case 'reassign': {
        const newAssigneeId = await this.findReassignee(
          tenantId,
          inquiry.branchId,
          inquiry.assignedTo,
          rule.action.targetRoleId
        )

        if (newAssigneeId) {
          await prisma.marketingHubInquiry.update({
            where: { id: inquiry.id },
            data: {
              assignedTo: newAssigneeId,
              assignedAt: new Date(),
            },
          })
          result.newAssigneeId = newAssigneeId
        }
        break
      }

      case 'notify':
        // Send notifications (implementation depends on notification service)
        result.notificationsSent = await this.sendNotifications(tenantId, inquiry.id, rule.action)
        break
    }

    result.reason = rule.name
    return result
  }

  /**
   * Find manager for escalation
   */
  private async findManager(
    tenantId: string,
    branchId: string | null,
    targetUserId?: string,
    targetRoleId?: string
  ): Promise<string | null> {
    if (targetUserId) {
      return targetUserId
    }

    // Find by role via TenantUser
    const tenantUser = await prisma.tenantUser.findFirst({
      where: {
        tenantId,
        role: {
          name: targetRoleId || 'Sales Manager',
        },
        user: { isActive: true },
      },
      select: { userId: true },
    })

    return tenantUser?.userId || null
  }

  /**
   * Find new assignee for reassignment
   */
  private async findReassignee(
    tenantId: string,
    branchId: string | null,
    excludeUserId: string | null,
    targetRoleId?: string
  ): Promise<string | null> {
    const tenantUser = await prisma.tenantUser.findFirst({
      where: {
        tenantId,
        ...(excludeUserId ? { userId: { not: excludeUserId } } : {}),
        ...(targetRoleId
          ? {
              role: { name: targetRoleId },
            }
          : {}),
        user: { isActive: true },
      },
      include: {
        user: {
          select: { id: true, lastLoginAt: true },
        },
      },
      orderBy: {
        user: {
          lastLoginAt: 'desc', // Prefer recently active users
        },
      },
    })

    return tenantUser?.user.id || null
  }

  /**
   * Send escalation notifications
   */
  private async sendNotifications(
    tenantId: string,
    inquiryId: string,
    action: EscalationRule['action']
  ): Promise<string[]> {
    const sent: string[] = []

    // TODO: Integrate with notification service
    // For now, log the notification
    logger.info(
      {
        tenantId,
        inquiryId,
        channels: action.notificationChannels,
        message: action.message,
      },
      'Would send escalation notification'
    )

    if (action.notificationChannels) {
      sent.push(...action.notificationChannels)
    }

    return sent
  }
}

// Export singleton
export const escalationHandler = new EscalationHandler()
