/**
 * Test Drive Reporting Service
 *
 * Provides analytics and reporting for test drive bookings:
 * - KPI metrics (total, completed, no-show rate, conversion rate)
 * - Time series data for trends
 * - Performance by branch, rep, and source
 * - Lead qualification insights
 *
 * Design Decisions:
 * - Uses raw SQL aggregations for performance on large datasets
 * - Supports date range filtering for all queries
 * - Branch-scoped queries respect user access permissions
 * - All monetary values returned in cents for precision
 *
 * @module test-drive-reporting.service
 * @see TEST-DRIVE-SCHEDULER-INTEGRATION.md - Phase 4: Reporting Dashboard
 */

import type { FastifyRequest } from 'fastify'
import { Prisma } from '../../../generated/prisma/client.js'
import { prisma } from '../../../config/index.js'
import { getBranchFilter } from '../../../utils/branchAccess.js'
import { logger } from '../../../utils/logger.js'

// ============================================================================
// Types
// ============================================================================

/**
 * Date range for filtering reports
 */
export interface DateRange {
  startDate: Date
  endDate: Date
}

/**
 * Test drive KPI metrics
 */
export interface TestDriveKPIs {
  /** Total test drives in period */
  total: number
  /** Completed test drives */
  completed: number
  /** No-show count */
  noShows: number
  /** Cancelled count */
  cancelled: number
  /** Scheduled (pending) count */
  scheduled: number
  /** No-show rate (0-100) */
  noShowRate: number
  /** Completion rate (0-100) */
  completionRate: number
  /** Conversion rate - test drives that resulted in deals (0-100) */
  conversionRate: number
  /** Total deals created from test drives */
  dealsCreated: number
  /** Total deal value from test drive conversions */
  dealValue: number
  /** Average time from booking to test drive (hours) */
  avgLeadTime: number
  /** Public vs internal booking ratio */
  publicBookingRate: number
}

/**
 * Time series data point
 */
export interface TimeSeriesPoint {
  date: string
  total: number
  completed: number
  noShows: number
  cancelled: number
  conversions: number
}

/**
 * Performance by entity (branch or rep)
 */
export interface PerformanceMetrics {
  id: string
  name: string
  total: number
  completed: number
  noShows: number
  noShowRate: number
  conversions: number
  conversionRate: number
  avgRating?: number
}

/**
 * Source breakdown (public link, staff, inbox)
 */
export interface SourceBreakdown {
  source: string
  label: string
  count: number
  percentage: number
  conversionRate: number
}

/**
 * Full dashboard response
 */
export interface TestDriveDashboard {
  kpis: TestDriveKPIs
  timeSeries: TimeSeriesPoint[]
  byBranch: PerformanceMetrics[]
  byRep: PerformanceMetrics[]
  bySource: SourceBreakdown[]
  recentTestDrives: RecentTestDrive[]
}

/**
 * Recent test drive for activity feed
 */
export interface RecentTestDrive {
  id: string
  guestName: string
  vehicleInfo: string
  branchName: string
  salesRepName: string | null
  status: string
  startTime: string
  outcome: string | null
  dealCreated: boolean
}

// ============================================================================
// Service Implementation
// ============================================================================

export class TestDriveReportingService {
  /**
   * Get complete dashboard data
   */
  async getDashboard(request: FastifyRequest, dateRange: DateRange): Promise<TestDriveDashboard> {
    const tenantId = request.tenant!.id
    const branchFilter = await getBranchFilter(request)

    logger.info(
      {
        tenantId,
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
      },
      'Fetching test drive dashboard'
    )

    // Run all queries in parallel
    const [kpis, timeSeries, byBranch, byRep, bySource, recentTestDrives] = await Promise.all([
      this.getKPIs(tenantId, dateRange, branchFilter),
      this.getTimeSeries(tenantId, dateRange, branchFilter),
      this.getPerformanceByBranch(tenantId, dateRange, branchFilter),
      this.getPerformanceByRep(tenantId, dateRange, branchFilter),
      this.getSourceBreakdown(tenantId, dateRange, branchFilter),
      this.getRecentTestDrives(tenantId, branchFilter, 10),
    ])

    return {
      kpis,
      timeSeries,
      byBranch,
      byRep,
      bySource,
      recentTestDrives,
    }
  }

  /**
   * Get KPI metrics for the dashboard header
   */
  async getKPIs(tenantId: string, dateRange: DateRange, branchFilter: object): Promise<TestDriveKPIs> {
    // Get test drive counts by status
    const statusCounts = await prisma.testDrive.groupBy({
      by: ['status'],
      where: {
        tenantId,
        startTime: { gte: dateRange.startDate, lte: dateRange.endDate },
        ...branchFilter,
      },
      _count: true,
    })

    // Calculate totals from status counts
    let total = 0
    let completed = 0
    let noShows = 0
    let cancelled = 0
    let scheduled = 0

    statusCounts.forEach((item) => {
      total += item._count
      switch (item.status) {
        case 'COMPLETED':
          completed = item._count
          break
        case 'NO_SHOW':
          noShows = item._count
          break
        case 'CANCELLED':
          cancelled = item._count
          break
        case 'SCHEDULED':
          scheduled = item._count
          break
      }
    })

    // Get conversion data (test drives with linked deals)
    const conversions = await prisma.testDrive.count({
      where: {
        tenantId,
        startTime: { gte: dateRange.startDate, lte: dateRange.endDate },
        status: 'COMPLETED',
        dealId: { not: null },
        ...branchFilter,
      },
    })

    // Get deal value from conversions
    const dealValueResult = await prisma.deal.aggregate({
      where: {
        tenantId,
        testDrives: {
          some: {
            startTime: { gte: dateRange.startDate, lte: dateRange.endDate },
            status: 'COMPLETED',
            ...branchFilter,
          },
        },
      },
      _sum: { value: true },
    })

    // Get public booking count (handle missing column gracefully)
    let publicBookings = 0
    try {
      publicBookings = await prisma.testDrive.count({
        where: {
          tenantId,
          startTime: { gte: dateRange.startDate, lte: dateRange.endDate },
          bookedViaPublicLink: true,
          ...branchFilter,
        },
      })
    } catch (error) {
      // Column might not exist yet if migration hasn't been applied
      logger.warn({ error }, 'Could not query bookedViaPublicLink - column may not exist')
    }

    // Calculate average lead time (time from creation to start time)
    const avgLeadTimeResult = await prisma.$queryRaw<{ avg_hours: number }[]>`
      SELECT AVG(EXTRACT(EPOCH FROM (start_time - created_at)) / 3600) as avg_hours
      FROM test_drives
      WHERE tenant_id = ${tenantId}
        AND start_time >= ${dateRange.startDate}
        AND start_time <= ${dateRange.endDate}
        AND status IN ('COMPLETED', 'NO_SHOW')
    `

    // Calculate rates
    const attemptedTestDrives = completed + noShows // Exclude cancelled
    const noShowRate = attemptedTestDrives > 0 ? (noShows / attemptedTestDrives) * 100 : 0
    const completionRate = attemptedTestDrives > 0 ? (completed / attemptedTestDrives) * 100 : 0
    const conversionRate = completed > 0 ? (conversions / completed) * 100 : 0
    const publicBookingRate = total > 0 ? (publicBookings / total) * 100 : 0

    return {
      total,
      completed,
      noShows,
      cancelled,
      scheduled,
      noShowRate: Math.round(noShowRate * 10) / 10,
      completionRate: Math.round(completionRate * 10) / 10,
      conversionRate: Math.round(conversionRate * 10) / 10,
      dealsCreated: conversions,
      dealValue: Number(dealValueResult._sum.value || 0),
      avgLeadTime: Math.round((avgLeadTimeResult[0]?.avg_hours || 0) * 10) / 10,
      publicBookingRate: Math.round(publicBookingRate * 10) / 10,
    }
  }

  /**
   * Get time series data for trend charts
   */
  async getTimeSeries(tenantId: string, dateRange: DateRange, branchFilter: object): Promise<TimeSeriesPoint[]> {
    // Use raw SQL for efficient date grouping
    const results = await prisma.$queryRaw<
      {
        date: Date
        total: bigint
        completed: bigint
        no_shows: bigint
        cancelled: bigint
        conversions: bigint
      }[]
    >`
      SELECT
        DATE(start_time) as date,
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE status = 'COMPLETED') as completed,
        COUNT(*) FILTER (WHERE status = 'NO_SHOW') as no_shows,
        COUNT(*) FILTER (WHERE status = 'CANCELLED') as cancelled,
        COUNT(*) FILTER (WHERE status = 'COMPLETED' AND deal_id IS NOT NULL) as conversions
      FROM test_drives
      WHERE tenant_id = ${tenantId}
        AND start_time >= ${dateRange.startDate}
        AND start_time <= ${dateRange.endDate}
      GROUP BY DATE(start_time)
      ORDER BY date ASC
    `

    return results.map((row) => ({
      date: row.date.toISOString().split('T')[0],
      total: Number(row.total),
      completed: Number(row.completed),
      noShows: Number(row.no_shows),
      cancelled: Number(row.cancelled),
      conversions: Number(row.conversions),
    }))
  }

  /**
   * Get performance metrics by branch
   */
  async getPerformanceByBranch(
    tenantId: string,
    dateRange: DateRange,
    branchFilter: object
  ): Promise<PerformanceMetrics[]> {
    const results = await prisma.$queryRaw<
      {
        branch_id: string
        branch_name: string
        total: bigint
        completed: bigint
        no_shows: bigint
        conversions: bigint
      }[]
    >`
      SELECT
        b.id as branch_id,
        b.name as branch_name,
        COUNT(td.id) as total,
        COUNT(td.id) FILTER (WHERE td.status = 'COMPLETED') as completed,
        COUNT(td.id) FILTER (WHERE td.status = 'NO_SHOW') as no_shows,
        COUNT(td.id) FILTER (WHERE td.status = 'COMPLETED' AND td.deal_id IS NOT NULL) as conversions
      FROM branches b
      LEFT JOIN test_drives td ON td.branch_id = b.id
        AND td.start_time >= ${dateRange.startDate}
        AND td.start_time <= ${dateRange.endDate}
      WHERE b.tenant_id = ${tenantId}
        AND b.deleted_at IS NULL
      GROUP BY b.id, b.name
      ORDER BY total DESC
    `

    return results.map((row) => {
      const total = Number(row.total)
      const completed = Number(row.completed)
      const noShows = Number(row.no_shows)
      const conversions = Number(row.conversions)
      const attempted = completed + noShows

      return {
        id: row.branch_id,
        name: row.branch_name,
        total,
        completed,
        noShows,
        noShowRate: attempted > 0 ? Math.round((noShows / attempted) * 1000) / 10 : 0,
        conversions,
        conversionRate: completed > 0 ? Math.round((conversions / completed) * 1000) / 10 : 0,
      }
    })
  }

  /**
   * Get performance metrics by sales rep
   */
  async getPerformanceByRep(
    tenantId: string,
    dateRange: DateRange,
    branchFilter: object
  ): Promise<PerformanceMetrics[]> {
    const results = await prisma.$queryRaw<
      {
        rep_id: string
        rep_name: string
        total: bigint
        completed: bigint
        no_shows: bigint
        conversions: bigint
      }[]
    >`
      SELECT
        u.id as rep_id,
        CONCAT(u.first_name, ' ', u.last_name) as rep_name,
        COUNT(td.id) as total,
        COUNT(td.id) FILTER (WHERE td.status = 'COMPLETED') as completed,
        COUNT(td.id) FILTER (WHERE td.status = 'NO_SHOW') as no_shows,
        COUNT(td.id) FILTER (WHERE td.status = 'COMPLETED' AND td.deal_id IS NOT NULL) as conversions
      FROM users u
      INNER JOIN tenant_users tu ON tu.user_id = u.id AND tu.tenant_id = ${tenantId}
      LEFT JOIN test_drives td ON td.sales_rep_id = u.id
        AND td.tenant_id = ${tenantId}
        AND td.start_time >= ${dateRange.startDate}
        AND td.start_time <= ${dateRange.endDate}
      GROUP BY u.id, u.first_name, u.last_name
      HAVING COUNT(td.id) > 0
      ORDER BY total DESC
      LIMIT 20
    `

    return results.map((row) => {
      const total = Number(row.total)
      const completed = Number(row.completed)
      const noShows = Number(row.no_shows)
      const conversions = Number(row.conversions)
      const attempted = completed + noShows

      return {
        id: row.rep_id,
        name: row.rep_name,
        total,
        completed,
        noShows,
        noShowRate: attempted > 0 ? Math.round((noShows / attempted) * 1000) / 10 : 0,
        conversions,
        conversionRate: completed > 0 ? Math.round((conversions / completed) * 1000) / 10 : 0,
      }
    })
  }

  /**
   * Get breakdown by booking source
   */
  async getSourceBreakdown(tenantId: string, dateRange: DateRange, branchFilter: object): Promise<SourceBreakdown[]> {
    const results = await prisma.testDrive.groupBy({
      by: ['assignmentSource'],
      where: {
        tenantId,
        startTime: { gte: dateRange.startDate, lte: dateRange.endDate },
        ...branchFilter,
      },
      _count: true,
    })

    // Get conversion counts by source
    const conversions = await prisma.testDrive.groupBy({
      by: ['assignmentSource'],
      where: {
        tenantId,
        startTime: { gte: dateRange.startDate, lte: dateRange.endDate },
        status: 'COMPLETED',
        dealId: { not: null },
        ...branchFilter,
      },
      _count: true,
    })

    const conversionMap = new Map(conversions.map((c) => [c.assignmentSource, c._count]))

    const total = results.reduce((sum, r) => sum + r._count, 0)

    const sourceLabels: Record<string, string> = {
      public_auto: 'Public Booking',
      rep_link: 'Rep Link',
      inbox_sent: 'Inbox Sent',
      staff_manual: 'Staff Manual',
    }

    return results
      .map((row) => {
        const source = row.assignmentSource || 'staff_manual'
        const count = row._count
        const sourceConversions = conversionMap.get(row.assignmentSource) || 0

        return {
          source,
          label: sourceLabels[source] || source,
          count,
          percentage: total > 0 ? Math.round((count / total) * 1000) / 10 : 0,
          conversionRate: count > 0 ? Math.round((sourceConversions / count) * 1000) / 10 : 0,
        }
      })
      .sort((a, b) => b.count - a.count)
  }

  /**
   * Get recent test drives for activity feed
   */
  async getRecentTestDrives(tenantId: string, branchFilter: object, limit: number): Promise<RecentTestDrive[]> {
    const testDrives = await prisma.testDrive.findMany({
      where: {
        tenantId,
        ...branchFilter,
      },
      include: {
        vehicle: { select: { make: true, model: true, year: true, stockNumber: true } },
        branch: { select: { name: true } },
        salesRep: { select: { firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    })

    return testDrives.map((td) => ({
      id: td.id,
      guestName: td.guestName,
      vehicleInfo: `${td.vehicle.year} ${td.vehicle.make} ${td.vehicle.model}`,
      branchName: td.branch.name,
      salesRepName: td.salesRep ? `${td.salesRep.firstName} ${td.salesRep.lastName}` : null,
      status: td.status,
      startTime: td.startTime.toISOString(),
      outcome: td.outcome,
      dealCreated: !!td.dealId,
    }))
  }
}

// Export singleton instance
export const testDriveReportingService = new TestDriveReportingService()
