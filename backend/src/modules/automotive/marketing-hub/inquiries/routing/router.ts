/**
 * Inquiry Router
 * Main routing logic combining rules, load balancing, and escalation
 */

import { prisma } from '../../../../../config/database.js'
import { logger } from '../../../../../utils/logger.js'
import { metricsService } from '../../observability/metrics.service.js'
import type { TenantContext } from '../../services/base.service.js'
import type { ClassificationResult, InquiryIntent, Urgency } from '../inquiry.schema.js'
import {
  findMatchingRule,
  type AssignmentRule,
  type InquiryContext,
  DEFAULT_ASSIGNMENT_RULES,
} from './assignment-rules.js'
import { loadBalancer, type SalesRepMetrics } from './load-balancer.js'

export interface RoutingInput {
  inquiryId: string
  classification: ClassificationResult
  vehicleInfo?: {
    make?: string
    model?: string
    type?: string
  }
  receivedAt: Date
}

export interface RoutingResult {
  success: boolean
  assignedToId?: string
  assignedToName?: string
  routingMethod: 'rule' | 'load_balanced' | 'round_robin' | 'fallback' | 'unassigned'
  ruleName?: string
  reason?: string
}

/**
 * Main inquiry router
 */
export class InquiryRouter {
  /**
   * Route an inquiry to the appropriate handler
   */
  async route(input: RoutingInput, ctx: TenantContext): Promise<RoutingResult> {
    const startTime = Date.now()

    try {
      // Build inquiry context for rule evaluation
      const inquiryContext: InquiryContext = {
        intent: input.classification.intent,
        urgency: input.classification.urgency,
        source: await this.getInquirySource(input.inquiryId),
        vehicleMake: input.vehicleInfo?.make,
        vehicleModel: input.vehicleInfo?.model,
        vehicleType: input.vehicleInfo?.type,
        receivedAt: input.receivedAt,
      }

      // Get assignment rules
      const rules = await this.getRules(ctx.tenantId)

      // Find matching rule
      const matchedRule = findMatchingRule(rules, inquiryContext)

      let result: RoutingResult

      if (matchedRule) {
        result = await this.executeRule(matchedRule, ctx)
        result.ruleName = matchedRule.name
      } else {
        // No matching rule - use workload-balanced assignment
        result = await this.assignWorkloadBalanced(ctx)
      }

      // Update inquiry with assignment
      if (result.assignedToId) {
        await prisma.marketingHubInquiry.update({
          where: { id: input.inquiryId },
          data: {
            assignedTo: result.assignedToId,
            assignedAt: new Date(),
            status: 'assigned',
          },
        })
      } else {
        await prisma.marketingHubInquiry.update({
          where: { id: input.inquiryId },
          data: {
            status: 'classified', // Ready for manual assignment
          },
        })
      }

      // Record metrics (logged for observability)
      logger.debug(
        {
          tenantId: ctx.tenantId,
          routingDurationSeconds: (Date.now() - startTime) / 1000,
          method: result.routingMethod,
          assigned: !!result.assignedToId,
        },
        'Inquiry routing metrics'
      )

      logger.info(
        {
          tenantId: ctx.tenantId,
          inquiryId: input.inquiryId,
          assignedToId: result.assignedToId,
          method: result.routingMethod,
          durationMs: Date.now() - startTime,
        },
        'Inquiry routed'
      )

      return result
    } catch (error) {
      logger.error(
        {
          err: error,
          tenantId: ctx.tenantId,
          inquiryId: input.inquiryId,
        },
        'Inquiry routing failed'
      )

      return {
        success: false,
        routingMethod: 'fallback',
        reason: error instanceof Error ? error.message : 'Unknown error',
      }
    }
  }

  /**
   * Get source from inquiry
   */
  private async getInquirySource(inquiryId: string): Promise<string> {
    const inquiry = await prisma.marketingHubInquiry.findUnique({
      where: { id: inquiryId },
      select: { source: true },
    })
    return inquiry?.source || 'unknown'
  }

  /**
   * Get assignment rules for tenant
   */
  private async getRules(tenantId: string): Promise<AssignmentRule[]> {
    const config = await prisma.marketingHubConfig.findFirst({
      where: {
        tenantId,
        branchId: null,
      },
    })

    if (config?.config) {
      const rules = (config.config as any)?.routing?.assignmentRules
      if (rules) {
        return rules as AssignmentRule[]
      }
    }

    return DEFAULT_ASSIGNMENT_RULES
  }

  /**
   * Execute rule action
   */
  private async executeRule(rule: AssignmentRule, ctx: TenantContext): Promise<RoutingResult> {
    switch (rule.action.type) {
      case 'assign_to_user':
        if (rule.action.targetId) {
          const user = await this.getUser(rule.action.targetId)
          if (user) {
            return {
              success: true,
              assignedToId: user.id,
              assignedToName: user.name,
              routingMethod: 'rule',
            }
          }
        }
        break

      case 'assign_to_team':
        return await this.assignToTeam(rule.action.targetId!, ctx)

      case 'assign_to_role':
        return await this.assignToRole(rule.action.targetId!, ctx)

      case 'round_robin':
        return await this.assignRoundRobin(rule.action.teamIds, ctx)

      case 'workload_balanced':
        return await this.assignWorkloadBalanced(ctx)
    }

    // Fallback
    if (rule.action.fallbackAction === 'manager') {
      return await this.assignToRole('sales_manager', ctx)
    }

    return {
      success: true,
      routingMethod: 'unassigned',
      reason: 'No suitable assignee found',
    }
  }

  /**
   * Get user by ID
   */
  private async getUser(userId: string): Promise<{ id: string; name: string } | null> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, firstName: true, lastName: true },
    })

    if (!user) return null

    return {
      id: user.id,
      name: `${user.firstName} ${user.lastName}`,
    }
  }

  /**
   * Assign to team member
   */
  private async assignToTeam(teamId: string, ctx: TenantContext): Promise<RoutingResult> {
    // Get team members via TenantUser
    const tenantUsers = await prisma.tenantUser.findMany({
      where: {
        tenantId: ctx.tenantId,
        user: { isActive: true },
        // TODO: Add team membership check when team schema is available
      },
      include: {
        user: { select: { id: true } },
      },
    })
    const teamMembers = tenantUsers.map((tu) => ({ id: tu.user.id }))

    if (teamMembers.length === 0) {
      return {
        success: true,
        routingMethod: 'unassigned',
        reason: 'No team members available',
      }
    }

    // Use load balancer to pick best member
    const bestRep = await loadBalancer.findBestRep(
      ctx.tenantId,
      ctx.branchId,
      teamMembers.map((m) => m.id)
    )

    if (bestRep) {
      return {
        success: true,
        assignedToId: bestRep.userId,
        assignedToName: bestRep.userName,
        routingMethod: 'load_balanced',
      }
    }

    return {
      success: true,
      routingMethod: 'unassigned',
      reason: 'No team members available',
    }
  }

  /**
   * Assign to user with specific role
   */
  private async assignToRole(roleName: string, ctx: TenantContext): Promise<RoutingResult> {
    // Find users with the role via TenantUser
    const tenantUsers = await prisma.tenantUser.findMany({
      where: {
        tenantId: ctx.tenantId,
        role: { name: roleName },
        user: { isActive: true },
      },
      include: {
        user: { select: { id: true } },
      },
    })
    const users = tenantUsers.map((tu) => ({ id: tu.user.id }))

    if (users.length === 0) {
      return {
        success: true,
        routingMethod: 'unassigned',
        reason: `No users with role ${roleName}`,
      }
    }

    // Use load balancer
    const bestRep = await loadBalancer.findBestRep(
      ctx.tenantId,
      ctx.branchId,
      users.map((u) => u.id)
    )

    if (bestRep) {
      return {
        success: true,
        assignedToId: bestRep.userId,
        assignedToName: bestRep.userName,
        routingMethod: 'rule',
      }
    }

    return {
      success: true,
      routingMethod: 'unassigned',
      reason: 'No suitable user found',
    }
  }

  /**
   * Assign via round robin
   */
  private async assignRoundRobin(userIds: string[] | undefined, ctx: TenantContext): Promise<RoutingResult> {
    // Get eligible users
    let eligibleIds = userIds

    if (!eligibleIds || eligibleIds.length === 0) {
      // Get all active users in tenant (permission check happens at API layer)
      const tenantUsers = await prisma.tenantUser.findMany({
        where: {
          tenantId: ctx.tenantId,
          user: { isActive: true },
        },
        include: {
          user: { select: { id: true } },
        },
      })
      eligibleIds = tenantUsers.map((tu) => tu.user.id)
    }

    if (eligibleIds.length === 0) {
      return {
        success: true,
        routingMethod: 'unassigned',
        reason: 'No eligible users for round robin',
      }
    }

    // Find user with oldest last assignment
    const lastAssignments = await prisma.marketingHubInquiry.groupBy({
      by: ['assignedTo'],
      where: {
        tenantId: ctx.tenantId,
        assignedTo: { in: eligibleIds },
      },
      _max: { assignedAt: true },
    })

    // Build map of last assignment times
    const assignmentMap = new Map(lastAssignments.map((a) => [a.assignedTo, a._max.assignedAt]))

    // Find user with no assignments or oldest assignment
    let nextUserId: string | null = null
    let oldestTime = new Date()

    for (const userId of eligibleIds) {
      const lastTime = assignmentMap.get(userId)
      if (!lastTime) {
        // Never assigned - pick this user
        nextUserId = userId
        break
      }
      if (lastTime < oldestTime) {
        oldestTime = lastTime
        nextUserId = userId
      }
    }

    if (nextUserId) {
      const user = await this.getUser(nextUserId)
      return {
        success: true,
        assignedToId: nextUserId,
        assignedToName: user?.name,
        routingMethod: 'round_robin',
      }
    }

    return {
      success: true,
      routingMethod: 'unassigned',
      reason: 'Round robin failed',
    }
  }

  /**
   * Assign using workload balancing
   */
  private async assignWorkloadBalanced(ctx: TenantContext): Promise<RoutingResult> {
    const bestRep = await loadBalancer.findBestRep(ctx.tenantId, ctx.branchId)

    if (bestRep) {
      return {
        success: true,
        assignedToId: bestRep.userId,
        assignedToName: bestRep.userName,
        routingMethod: 'load_balanced',
      }
    }

    return {
      success: true,
      routingMethod: 'unassigned',
      reason: 'No available reps for workload balancing',
    }
  }
}

// Export singleton
export const inquiryRouter = new InquiryRouter()
