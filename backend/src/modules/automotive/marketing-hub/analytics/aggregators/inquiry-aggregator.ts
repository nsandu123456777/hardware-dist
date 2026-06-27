/**
 * Inquiry Aggregator
 * Aggregate inquiry/lead metrics
 */

import { prisma } from '../../../../../config/database.js'
import type { TenantContext } from '../../services/base.service.js'
import type { DateRange, Granularity } from '../analytics.schema.js'
import {
  generateTimeBuckets,
  fillMissingBuckets,
  calculateTimeSeriesStats,
  truncateToGranularity,
  type TimeSeriesData,
} from './time-series.js'

export interface InquiryMetrics {
  total: number
  responded: number
  converted: number
  spam: number
  pending: number
  avgResponseMinutes: number
  responseRate: number
  conversionRate: number
}

export interface InquiryBySource {
  source: string
  count: number
  converted: number
  conversionRate: number
  avgResponseMinutes: number
}

export interface InquiryByIntent {
  intent: string
  count: number
  converted: number
  conversionRate: number
}

export interface InquiryByBranch {
  branchId: string
  branchName: string
  count: number
  converted: number
  conversionRate: number
  avgResponseMinutes: number
}

export interface SalesRepPerformance {
  userId: string
  userName: string
  assigned: number
  responded: number
  converted: number
  conversionRate: number
  avgResponseMinutes: number
}

export interface InquiryTimeSeriesPoint {
  period: string
  count: number
  converted: number
  conversionRate: number
}

/**
 * Inquiry metrics aggregator
 */
export class InquiryAggregator {
  /**
   * Get inquiry metrics summary
   */
  async getMetrics(dateRange: DateRange, ctx: TenantContext): Promise<InquiryMetrics> {
    const inquiries = await prisma.marketingHubInquiry.findMany({
      where: {
        tenantId: ctx.tenantId,
        ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
        createdAt: {
          gte: new Date(dateRange.start),
          lte: new Date(dateRange.end),
        },
        status: { not: 'spam' },
      },
      select: {
        id: true,
        status: true,
        createdAt: true,
        assignedAt: true,
        convertedAt: true,
      },
    })

    const total = inquiries.length
    const responded = inquiries.filter((i) => ['responded', 'resolved', 'converted'].includes(i.status)).length
    const converted = inquiries.filter((i) => i.convertedAt !== null).length
    const spam = await prisma.marketingHubInquiry.count({
      where: {
        tenantId: ctx.tenantId,
        ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
        createdAt: {
          gte: new Date(dateRange.start),
          lte: new Date(dateRange.end),
        },
        status: 'spam',
      },
    })
    const pending = inquiries.filter((i) => ['new', 'classified', 'assigned'].includes(i.status)).length

    // Calculate average response time
    const responseTimes = inquiries
      .filter((i) => i.assignedAt && i.createdAt)
      .map((i) => (i.assignedAt!.getTime() - i.createdAt.getTime()) / (1000 * 60)) // minutes

    const avgResponseMinutes =
      responseTimes.length > 0 ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length : 0

    return {
      total,
      responded,
      converted,
      spam,
      pending,
      avgResponseMinutes,
      responseRate: total > 0 ? (responded / total) * 100 : 0,
      conversionRate: total > 0 ? (converted / total) * 100 : 0,
    }
  }

  /**
   * Get inquiry metrics time series
   */
  async getTimeSeries(
    dateRange: DateRange,
    ctx: TenantContext,
    granularity: Granularity
  ): Promise<InquiryTimeSeriesPoint[]> {
    const buckets = generateTimeBuckets(dateRange, granularity)

    const inquiries = await prisma.marketingHubInquiry.findMany({
      where: {
        tenantId: ctx.tenantId,
        ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
        createdAt: {
          gte: new Date(dateRange.start),
          lte: new Date(dateRange.end),
        },
        status: { not: 'spam' },
      },
      select: {
        createdAt: true,
        convertedAt: true,
      },
    })

    // Group by time bucket
    const dataMap = new Map<string, { count: number; converted: number }>()

    for (const inquiry of inquiries) {
      const bucketKey = truncateToGranularity(inquiry.createdAt, granularity).toISOString()
      const existing = dataMap.get(bucketKey) || { count: 0, converted: 0 }
      existing.count++
      if (inquiry.convertedAt) existing.converted++
      dataMap.set(bucketKey, existing)
    }

    // Fill missing buckets and format
    return buckets.map((bucket) => {
      const key = bucket.toISOString()
      const data = dataMap.get(key) || { count: 0, converted: 0 }
      return {
        period: key,
        count: data.count,
        converted: data.converted,
        conversionRate: data.count > 0 ? (data.converted / data.count) * 100 : 0,
      }
    })
  }

  /**
   * Get inquiries grouped by source
   */
  async getBySource(dateRange: DateRange, ctx: TenantContext): Promise<InquiryBySource[]> {
    const results = await prisma.marketingHubInquiry.groupBy({
      by: ['source'],
      where: {
        tenantId: ctx.tenantId,
        ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
        createdAt: {
          gte: new Date(dateRange.start),
          lte: new Date(dateRange.end),
        },
        status: { not: 'spam' },
      },
      _count: { _all: true },
    })

    // Get converted counts per source
    const convertedBySource = await prisma.marketingHubInquiry.groupBy({
      by: ['source'],
      where: {
        tenantId: ctx.tenantId,
        ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
        createdAt: {
          gte: new Date(dateRange.start),
          lte: new Date(dateRange.end),
        },
        convertedAt: { not: null },
      },
      _count: { _all: true },
    })

    const convertedMap = new Map(convertedBySource.map((c) => [c.source, c._count._all || 0]))

    // Calculate average response times per source
    const sourceMetrics = await Promise.all(
      results.map(async (result) => {
        const inquiriesWithTimes = await prisma.marketingHubInquiry.findMany({
          where: {
            tenantId: ctx.tenantId,
            ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
            source: result.source,
            createdAt: {
              gte: new Date(dateRange.start),
              lte: new Date(dateRange.end),
            },
            assignedAt: { not: null },
          },
          select: { createdAt: true, assignedAt: true },
        })

        const responseTimes = inquiriesWithTimes
          .filter((i) => i.assignedAt)
          .map((i) => (i.assignedAt!.getTime() - i.createdAt.getTime()) / (1000 * 60))

        const avgResponseMinutes =
          responseTimes.length > 0 ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length : 0

        const count = result._count._all || 0
        const converted = convertedMap.get(result.source) || 0

        return {
          source: result.source,
          count,
          converted,
          conversionRate: count > 0 ? (converted / count) * 100 : 0,
          avgResponseMinutes,
        }
      })
    )

    return sourceMetrics.sort((a, b) => b.count - a.count)
  }

  /**
   * Get inquiries grouped by intent
   */
  async getByIntent(dateRange: DateRange, ctx: TenantContext): Promise<InquiryByIntent[]> {
    const results = await prisma.marketingHubInquiry.groupBy({
      by: ['intent'],
      where: {
        tenantId: ctx.tenantId,
        ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
        createdAt: {
          gte: new Date(dateRange.start),
          lte: new Date(dateRange.end),
        },
        status: { not: 'spam' },
        intent: { not: null },
      },
      _count: { _all: true },
    })

    // Get converted counts per intent
    const convertedByIntent = await prisma.marketingHubInquiry.groupBy({
      by: ['intent'],
      where: {
        tenantId: ctx.tenantId,
        ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
        createdAt: {
          gte: new Date(dateRange.start),
          lte: new Date(dateRange.end),
        },
        convertedAt: { not: null },
        intent: { not: null },
      },
      _count: { _all: true },
    })

    const convertedMap = new Map(convertedByIntent.map((c) => [c.intent, c._count._all || 0]))

    return results
      .map((result) => {
        const count = result._count._all || 0
        const converted = convertedMap.get(result.intent) || 0
        return {
          intent: result.intent || 'unknown',
          count,
          converted,
          conversionRate: count > 0 ? (converted / count) * 100 : 0,
        }
      })
      .sort((a, b) => b.count - a.count)
  }

  /**
   * Get inquiries grouped by branch
   */
  async getByBranch(dateRange: DateRange, ctx: TenantContext): Promise<InquiryByBranch[]> {
    const results = await prisma.marketingHubInquiry.groupBy({
      by: ['branchId'],
      where: {
        tenantId: ctx.tenantId,
        createdAt: {
          gte: new Date(dateRange.start),
          lte: new Date(dateRange.end),
        },
        status: { not: 'spam' },
        branchId: { not: null },
      },
      _count: { _all: true },
    })

    // Get branch names
    const branchIds = results.map((r) => r.branchId).filter((id): id is string => id !== null)
    const branches = await prisma.branch.findMany({
      where: { id: { in: branchIds } },
      select: { id: true, name: true },
    })
    const branchMap = new Map(branches.map((b) => [b.id, b.name]))

    // Get detailed metrics per branch
    const branchMetrics = await Promise.all(
      results.map(async (result) => {
        if (!result.branchId) return null

        const [converted, inquiriesWithTimes] = await Promise.all([
          prisma.marketingHubInquiry.count({
            where: {
              tenantId: ctx.tenantId,
              branchId: result.branchId,
              createdAt: {
                gte: new Date(dateRange.start),
                lte: new Date(dateRange.end),
              },
              convertedAt: { not: null },
            },
          }),
          prisma.marketingHubInquiry.findMany({
            where: {
              tenantId: ctx.tenantId,
              branchId: result.branchId,
              createdAt: {
                gte: new Date(dateRange.start),
                lte: new Date(dateRange.end),
              },
              assignedAt: { not: null },
            },
            select: { createdAt: true, assignedAt: true },
          }),
        ])

        const responseTimes = inquiriesWithTimes
          .filter((i) => i.assignedAt)
          .map((i) => (i.assignedAt!.getTime() - i.createdAt.getTime()) / (1000 * 60))

        const avgResponseMinutes =
          responseTimes.length > 0 ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length : 0

        const count = result._count._all || 0

        return {
          branchId: result.branchId,
          branchName: branchMap.get(result.branchId) || 'Unknown',
          count,
          converted,
          conversionRate: count > 0 ? (converted / count) * 100 : 0,
          avgResponseMinutes,
        }
      })
    )

    return branchMetrics.filter((b): b is InquiryByBranch => b !== null).sort((a, b) => b.count - a.count)
  }

  /**
   * Get sales rep performance metrics
   */
  async getSalesRepPerformance(dateRange: DateRange, ctx: TenantContext): Promise<SalesRepPerformance[]> {
    const results = await prisma.marketingHubInquiry.groupBy({
      by: ['assignedTo'],
      where: {
        tenantId: ctx.tenantId,
        ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
        createdAt: {
          gte: new Date(dateRange.start),
          lte: new Date(dateRange.end),
        },
        status: { not: 'spam' },
        assignedTo: { not: null },
      },
      _count: { _all: true },
    })

    // Get user names
    const userIds = results.map((r) => r.assignedTo).filter((id): id is string => id !== null)
    const users = await prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, firstName: true, lastName: true },
    })
    const userMap = new Map(users.map((u) => [u.id, `${u.firstName} ${u.lastName}`]))

    // Get detailed metrics per rep
    const repMetrics = await Promise.all(
      results.map(async (result) => {
        if (!result.assignedTo) return null

        const [responded, converted, inquiriesWithTimes] = await Promise.all([
          prisma.marketingHubInquiry.count({
            where: {
              tenantId: ctx.tenantId,
              assignedTo: result.assignedTo,
              createdAt: {
                gte: new Date(dateRange.start),
                lte: new Date(dateRange.end),
              },
              status: { in: ['responded', 'resolved', 'converted'] },
            },
          }),
          prisma.marketingHubInquiry.count({
            where: {
              tenantId: ctx.tenantId,
              assignedTo: result.assignedTo,
              createdAt: {
                gte: new Date(dateRange.start),
                lte: new Date(dateRange.end),
              },
              convertedAt: { not: null },
            },
          }),
          prisma.marketingHubInquiry.findMany({
            where: {
              tenantId: ctx.tenantId,
              assignedTo: result.assignedTo,
              createdAt: {
                gte: new Date(dateRange.start),
                lte: new Date(dateRange.end),
              },
              assignedAt: { not: null },
            },
            select: { createdAt: true, assignedAt: true },
          }),
        ])

        const responseTimes = inquiriesWithTimes
          .filter((i) => i.assignedAt)
          .map((i) => (i.assignedAt!.getTime() - i.createdAt.getTime()) / (1000 * 60))

        const avgResponseMinutes =
          responseTimes.length > 0 ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length : 0

        const assigned = result._count._all || 0

        return {
          userId: result.assignedTo,
          userName: userMap.get(result.assignedTo) || 'Unknown',
          assigned,
          responded,
          converted,
          conversionRate: assigned > 0 ? (converted / assigned) * 100 : 0,
          avgResponseMinutes,
        }
      })
    )

    return repMetrics
      .filter((r): r is SalesRepPerformance => r !== null)
      .sort((a, b) => b.conversionRate - a.conversionRate)
  }
}

// Export singleton
export const inquiryAggregator = new InquiryAggregator()
