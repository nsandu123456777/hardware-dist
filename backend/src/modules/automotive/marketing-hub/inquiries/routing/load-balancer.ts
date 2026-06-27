/**
 * Load Balancer
 * Distribute inquiries based on rep workload
 */

import { prisma } from '../../../../../config/database.js'
import { logger } from '../../../../../utils/logger.js'

export interface SalesRepMetrics {
  userId: string
  userName: string
  activeInquiries: number
  averageResponseTime: number // Minutes
  conversionRate: number // Percentage
  isOnline: boolean
  lastAssignedAt: Date | null
  workloadScore: number // Calculated composite score
}

export interface LoadBalancerOptions {
  /** Maximum active inquiries per rep */
  maxActivePerRep: number
  /** Weight for active inquiry count (0-1) */
  activeWeight: number
  /** Weight for response time (0-1) */
  responseTimeWeight: number
  /** Weight for conversion rate (0-1) */
  conversionWeight: number
  /** Prefer online reps */
  preferOnline: boolean
  /** Round robin tiebreaker */
  roundRobinTieBreaker: boolean
}

const DEFAULT_OPTIONS: LoadBalancerOptions = {
  maxActivePerRep: 20,
  activeWeight: 0.5,
  responseTimeWeight: 0.3,
  conversionWeight: 0.2,
  preferOnline: true,
  roundRobinTieBreaker: true,
}

/**
 * Load balancer for distributing inquiries
 */
export class LoadBalancer {
  private options: LoadBalancerOptions

  constructor(options: Partial<LoadBalancerOptions> = {}) {
    this.options = { ...DEFAULT_OPTIONS, ...options }
  }

  /**
   * Find best rep for assignment
   */
  async findBestRep(tenantId: string, branchId?: string, eligibleUserIds?: string[]): Promise<SalesRepMetrics | null> {
    // Get rep metrics
    const reps = await this.getRepMetrics(tenantId, branchId, eligibleUserIds)

    if (reps.length === 0) {
      logger.warn(
        {
          tenantId,
          branchId,
        },
        'No eligible reps for inquiry assignment'
      )
      return null
    }

    // Filter out overloaded reps
    const availableReps = reps.filter((rep) => rep.activeInquiries < this.options.maxActivePerRep)

    if (availableReps.length === 0) {
      logger.warn(
        {
          tenantId,
          branchId,
          totalReps: reps.length,
        },
        'All reps at max capacity'
      )

      // Return least loaded rep anyway
      return reps.sort((a, b) => a.activeInquiries - b.activeInquiries)[0]
    }

    // Prefer online reps if configured
    let candidates = availableReps
    if (this.options.preferOnline) {
      const onlineReps = availableReps.filter((rep) => rep.isOnline)
      if (onlineReps.length > 0) {
        candidates = onlineReps
      }
    }

    // Calculate workload scores
    const scoredReps = candidates.map((rep) => ({
      ...rep,
      workloadScore: this.calculateWorkloadScore(rep, candidates),
    }))

    // Sort by workload score (lower = better)
    scoredReps.sort((a, b) => a.workloadScore - b.workloadScore)

    // If tiebreaker enabled, use round robin for equal scores
    if (this.options.roundRobinTieBreaker) {
      const bestScore = scoredReps[0].workloadScore
      const tiedReps = scoredReps.filter((rep) => Math.abs(rep.workloadScore - bestScore) < 0.01)

      if (tiedReps.length > 1) {
        // Sort by last assigned (oldest first for round robin)
        tiedReps.sort((a, b) => {
          if (!a.lastAssignedAt) return -1
          if (!b.lastAssignedAt) return 1
          return a.lastAssignedAt.getTime() - b.lastAssignedAt.getTime()
        })
        return tiedReps[0]
      }
    }

    return scoredReps[0]
  }

  /**
   * Get metrics for all reps
   */
  private async getRepMetrics(
    tenantId: string,
    branchId?: string,
    eligibleUserIds?: string[]
  ): Promise<SalesRepMetrics[]> {
    // Get active users via TenantUser (permission check happens at API layer)
    const tenantUsers = await prisma.tenantUser.findMany({
      where: {
        tenantId,
        ...(eligibleUserIds ? { userId: { in: eligibleUserIds } } : {}),
        user: { isActive: true },
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            lastLoginAt: true,
          },
        },
      },
    })
    const users = tenantUsers.map((tu) => tu.user)

    // Get active inquiry counts
    const activeInquiryCounts = await prisma.marketingHubInquiry.groupBy({
      by: ['assignedTo'],
      where: {
        tenantId,
        assignedTo: { in: users.map((u) => u.id) },
        status: { in: ['assigned', 'in_progress'] },
      },
      _count: { id: true },
    })

    const countMap = new Map(activeInquiryCounts.map((c) => [c.assignedTo, c._count.id]))

    // Get response time metrics (last 30 days)
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    const responseMetrics = await this.getResponseMetrics(
      tenantId,
      users.map((u) => u.id),
      thirtyDaysAgo
    )

    // Get conversion metrics
    const conversionMetrics = await this.getConversionMetrics(
      tenantId,
      users.map((u) => u.id),
      thirtyDaysAgo
    )

    // Get last assignment times
    const lastAssignments = await this.getLastAssignments(
      tenantId,
      users.map((u) => u.id)
    )

    // Build metrics objects
    return users.map((user) => {
      const activeCount = countMap.get(user.id) || 0
      const responseTime = responseMetrics.get(user.id) || 60 // Default 60 min
      const conversion = conversionMetrics.get(user.id) || 0.1 // Default 10%
      const lastAssigned = lastAssignments.get(user.id) || null

      // Consider user online if logged in within last 15 minutes
      const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000)
      const isOnline = user.lastLoginAt ? user.lastLoginAt > fifteenMinutesAgo : false

      return {
        userId: user.id,
        userName: `${user.firstName} ${user.lastName}`,
        activeInquiries: activeCount,
        averageResponseTime: responseTime,
        conversionRate: conversion,
        isOnline,
        lastAssignedAt: lastAssigned,
        workloadScore: 0, // Calculated later
      }
    })
  }

  /**
   * Get average response times per user
   */
  private async getResponseMetrics(tenantId: string, userIds: string[], since: Date): Promise<Map<string, number>> {
    const metrics = await prisma.$queryRaw<
      Array<{
        assigned_to_id: string
        avg_response_minutes: number
      }>
    >`
      SELECT
        assigned_to_id,
        AVG(EXTRACT(EPOCH FROM (first_response_at - assigned_at)) / 60) as avg_response_minutes
      FROM marketing_hub_inquiries
      WHERE tenant_id = ${tenantId}
        AND assigned_to_id = ANY(${userIds})
        AND first_response_at IS NOT NULL
        AND assigned_at > ${since}
      GROUP BY assigned_to_id
    `

    return new Map(metrics.map((m) => [m.assigned_to_id, m.avg_response_minutes]))
  }

  /**
   * Get conversion rates per user
   */
  private async getConversionMetrics(tenantId: string, userIds: string[], since: Date): Promise<Map<string, number>> {
    const metrics = await prisma.$queryRaw<
      Array<{
        assigned_to_id: string
        conversion_rate: number
      }>
    >`
      SELECT
        assigned_to_id,
        (COUNT(CASE WHEN deal_id IS NOT NULL THEN 1 END)::float /
         NULLIF(COUNT(*)::float, 0)) as conversion_rate
      FROM marketing_hub_inquiries
      WHERE tenant_id = ${tenantId}
        AND assigned_to_id = ANY(${userIds})
        AND assigned_at > ${since}
        AND status IN ('converted', 'closed')
      GROUP BY assigned_to_id
    `

    return new Map(metrics.map((m) => [m.assigned_to_id, m.conversion_rate]))
  }

  /**
   * Get last assignment times per user
   */
  private async getLastAssignments(tenantId: string, userIds: string[]): Promise<Map<string, Date>> {
    const lastAssignments = await prisma.marketingHubInquiry.groupBy({
      by: ['assignedTo'],
      where: {
        tenantId,
        assignedTo: { in: userIds },
      },
      _max: { assignedAt: true },
    })

    return new Map(lastAssignments.filter((a) => a._max.assignedAt).map((a) => [a.assignedTo!, a._max.assignedAt!]))
  }

  /**
   * Calculate composite workload score
   * Lower score = better candidate
   */
  private calculateWorkloadScore(rep: SalesRepMetrics, allReps: SalesRepMetrics[]): number {
    // Normalize metrics to 0-1 scale
    const maxActive = Math.max(...allReps.map((r) => r.activeInquiries), 1)
    const maxResponseTime = Math.max(...allReps.map((r) => r.averageResponseTime), 1)
    const maxConversion = Math.max(...allReps.map((r) => r.conversionRate), 0.01)

    // Normalize (lower active and response time is better, higher conversion is better)
    const activeScore = rep.activeInquiries / maxActive
    const responseScore = rep.averageResponseTime / maxResponseTime
    const conversionScore = 1 - rep.conversionRate / maxConversion

    // Weighted sum
    return (
      this.options.activeWeight * activeScore +
      this.options.responseTimeWeight * responseScore +
      this.options.conversionWeight * conversionScore
    )
  }
}

// Export default instance
export const loadBalancer = new LoadBalancer()
