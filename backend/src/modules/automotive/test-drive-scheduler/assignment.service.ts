/**
 * Test Drive Assignment Service
 *
 * Handles automatic sales rep assignment for test drives.
 * Extends/adapts LoadBalancer pattern from Marketing Hub.
 *
 * Strategies:
 * - round_robin: Rotate through available reps
 * - load_balanced: Assign to rep with lowest active test drives
 * - weighted: Factor in conversion rate, response time
 * - manual: No auto-assignment
 */

import { prisma } from '../../../config/index.js'
import { logger } from '../../../utils/logger.js'
import type { AssignmentStrategy, RepAssignmentPreview } from './test-drive-scheduler.schema.js'

export interface RepMetrics {
  userId: string
  firstName: string
  lastName: string
  email: string
  activeTestDrives: number
  completedTestDrives: number // Last 30 days
  conversionRate: number // Test drive -> Deal conversion
  isOnline: boolean
  lastAssignedAt: Date | null
  workloadScore: number
}

export interface AssignmentOptions {
  maxActivePerRep: number
  preferOnline: boolean
  roundRobinTieBreaker: boolean
}

const DEFAULT_OPTIONS: AssignmentOptions = {
  maxActivePerRep: 10,
  preferOnline: true,
  roundRobinTieBreaker: true,
}

export class AssignmentService {
  private options: AssignmentOptions

  constructor(options: Partial<AssignmentOptions> = {}) {
    this.options = { ...DEFAULT_OPTIONS, ...options }
  }

  /**
   * Find the best rep to assign a test drive to
   */
  async findBestRep(
    tenantId: string,
    branchId: string,
    strategy: AssignmentStrategy,
    excludeUserIds: string[] = []
  ): Promise<RepMetrics | null> {
    // Get rep metrics for the branch
    const reps = await this.getRepMetrics(tenantId, branchId, excludeUserIds)

    if (reps.length === 0) {
      logger.warn(
        {
          tenantId,
          branchId,
          strategy,
        },
        'No eligible reps for test drive assignment'
      )
      return null
    }

    // Filter out overloaded reps
    const availableReps = reps.filter((rep) => rep.activeTestDrives < this.options.maxActivePerRep)

    if (availableReps.length === 0) {
      logger.warn(
        {
          tenantId,
          branchId,
          totalReps: reps.length,
        },
        'All reps at max test drive capacity'
      )
      // Return least loaded rep anyway
      return reps.sort((a, b) => a.activeTestDrives - b.activeTestDrives)[0]
    }

    // Apply strategy
    let candidates = availableReps

    // Prefer online reps if configured
    if (this.options.preferOnline) {
      const onlineReps = candidates.filter((rep) => rep.isOnline)
      if (onlineReps.length > 0) {
        candidates = onlineReps
      }
    }

    switch (strategy) {
      case 'round_robin':
        return this.selectRoundRobin(candidates)

      case 'load_balanced':
        return this.selectLoadBalanced(candidates)

      case 'weighted':
        return this.selectWeighted(candidates)

      case 'manual':
      default:
        return null // Manual assignment, no auto-selection
    }
  }

  /**
   * Get a preview of which rep would be assigned
   */
  async getAssignmentPreview(
    tenantId: string,
    branchId: string,
    strategy: AssignmentStrategy
  ): Promise<RepAssignmentPreview | null> {
    const rep = await this.findBestRep(tenantId, branchId, strategy)

    if (!rep) {
      return null
    }

    return {
      rep: {
        id: rep.userId,
        firstName: rep.firstName,
        lastName: rep.lastName,
        email: rep.email,
      },
      workloadScore: rep.workloadScore,
      activeTestDrives: rep.activeTestDrives,
      strategy,
    }
  }

  /**
   * Get all available reps for a branch with their metrics
   */
  async getAvailableReps(tenantId: string, branchId: string): Promise<RepMetrics[]> {
    return this.getRepMetrics(tenantId, branchId)
  }

  /**
   * Check if a specific rep is available for a test drive at a given time
   */
  async isRepAvailable(repId: string, startTime: Date, duration: number): Promise<boolean> {
    const endTime = new Date(startTime.getTime() + duration * 60 * 1000)

    const conflict = await prisma.testDrive.findFirst({
      where: {
        salesRepId: repId,
        status: 'SCHEDULED',
        OR: [{ startTime: { lt: endTime }, endTime: { gt: startTime } }],
      },
    })

    return !conflict
  }

  // ============================================
  // Private Methods
  // ============================================

  private async getRepMetrics(
    tenantId: string,
    branchId: string,
    excludeUserIds: string[] = []
  ): Promise<RepMetrics[]> {
    // Get active staff at the branch (no endDate = active assignment)
    const branchStaff = await prisma.branchStaff.findMany({
      where: {
        branchId,
        endDate: null, // Currently active assignment
        ...(excludeUserIds.length > 0 ? { userId: { notIn: excludeUserIds } } : {}),
        user: {
          isActive: true,
          tenantUsers: {
            some: { tenantId },
          },
        },
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            lastLoginAt: true,
          },
        },
      },
    })

    if (branchStaff.length === 0) {
      return []
    }

    const userIds = branchStaff.map((s) => s.user!.id)

    // Get active test drive counts
    const activeCountsResult = await prisma.testDrive.groupBy({
      by: ['salesRepId'],
      where: {
        salesRepId: { in: userIds },
        status: 'SCHEDULED',
      },
      _count: { id: true },
    })

    const activeCounts = new Map(activeCountsResult.map((r) => [r.salesRepId, r._count.id]))

    // Get completed test drives (last 30 days)
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)

    const completedResult = await prisma.testDrive.groupBy({
      by: ['salesRepId'],
      where: {
        salesRepId: { in: userIds },
        status: 'COMPLETED',
        updatedAt: { gte: thirtyDaysAgo },
      },
      _count: { id: true },
    })

    const completedCounts = new Map(completedResult.map((r) => [r.salesRepId, r._count.id]))

    // Get conversion metrics (test drives with deals)
    const conversionResult = await prisma.testDrive.groupBy({
      by: ['salesRepId'],
      where: {
        salesRepId: { in: userIds },
        status: 'COMPLETED',
        dealId: { not: null },
        updatedAt: { gte: thirtyDaysAgo },
      },
      _count: { id: true },
    })

    const conversions = new Map(conversionResult.map((r) => [r.salesRepId, r._count.id]))

    // Get last assignment times
    const lastAssignmentsResult = await prisma.testDrive.groupBy({
      by: ['salesRepId'],
      where: {
        salesRepId: { in: userIds },
      },
      _max: { createdAt: true },
    })

    const lastAssignments = new Map(
      lastAssignmentsResult.filter((r) => r._max.createdAt).map((r) => [r.salesRepId!, r._max.createdAt!])
    )

    // Build metrics for each rep
    const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000)

    return branchStaff.map((staff) => {
      const user = staff.user!
      const completed = completedCounts.get(user.id) || 0
      const converted = conversions.get(user.id) || 0
      const conversionRate = completed > 0 ? converted / completed : 0
      const active = activeCounts.get(user.id) || 0

      return {
        userId: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        activeTestDrives: active,
        completedTestDrives: completed,
        conversionRate,
        isOnline: user.lastLoginAt ? user.lastLoginAt > fifteenMinutesAgo : false,
        lastAssignedAt: lastAssignments.get(user.id) || null,
        workloadScore: 0, // Calculated later based on strategy
      }
    })
  }

  private selectRoundRobin(reps: RepMetrics[]): RepMetrics {
    // Sort by last assigned time (oldest first) for round-robin
    const sorted = [...reps].sort((a, b) => {
      if (!a.lastAssignedAt) return -1
      if (!b.lastAssignedAt) return 1
      return a.lastAssignedAt.getTime() - b.lastAssignedAt.getTime()
    })

    return sorted[0]
  }

  private selectLoadBalanced(reps: RepMetrics[]): RepMetrics {
    // Sort by active test drives (lowest first)
    const sorted = [...reps].sort((a, b) => {
      const diff = a.activeTestDrives - b.activeTestDrives
      if (diff !== 0) return diff

      // Tie-breaker: round-robin
      if (this.options.roundRobinTieBreaker) {
        if (!a.lastAssignedAt) return -1
        if (!b.lastAssignedAt) return 1
        return a.lastAssignedAt.getTime() - b.lastAssignedAt.getTime()
      }

      return 0
    })

    // Calculate workload scores for reference
    sorted.forEach((rep, index) => {
      rep.workloadScore = (index / sorted.length) * 100
    })

    return sorted[0]
  }

  private selectWeighted(reps: RepMetrics[]): RepMetrics {
    // Weights for scoring
    const ACTIVE_WEIGHT = 0.5
    const CONVERSION_WEIGHT = 0.3
    const ONLINE_WEIGHT = 0.2

    // Normalize metrics
    const maxActive = Math.max(...reps.map((r) => r.activeTestDrives), 1)
    const maxConversion = Math.max(...reps.map((r) => r.conversionRate), 0.01)

    // Calculate scores (lower = better for assignment)
    const scored = reps.map((rep) => {
      const activeScore = rep.activeTestDrives / maxActive // 0-1, lower is better
      const conversionScore = 1 - rep.conversionRate / maxConversion // 0-1, lower for high converters
      const onlineScore = rep.isOnline ? 0 : 0.5 // Prefer online reps

      const totalScore = ACTIVE_WEIGHT * activeScore + CONVERSION_WEIGHT * conversionScore + ONLINE_WEIGHT * onlineScore

      return { ...rep, workloadScore: totalScore * 100 }
    })

    // Sort by score (lowest first)
    scored.sort((a, b) => a.workloadScore - b.workloadScore)

    // Round-robin tie-breaker for equal scores
    if (this.options.roundRobinTieBreaker) {
      const bestScore = scored[0].workloadScore
      const tied = scored.filter((rep) => Math.abs(rep.workloadScore - bestScore) < 1)

      if (tied.length > 1) {
        tied.sort((a, b) => {
          if (!a.lastAssignedAt) return -1
          if (!b.lastAssignedAt) return 1
          return a.lastAssignedAt.getTime() - b.lastAssignedAt.getTime()
        })
        return tied[0]
      }
    }

    return scored[0]
  }
}
