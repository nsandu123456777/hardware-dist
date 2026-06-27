import type { FastifyRequest } from 'fastify'
import { prisma } from '../../../config/index.js'
import { ForbiddenError } from '../../../utils/errors.js'
import { getBranchFilter, canAccessBranch } from '../../../utils/branchAccess.js'
import type {
  FIPerformanceMetrics,
  FIProductTypeMetrics,
  FICategoryMetrics,
  FIProviderMetrics,
  FIUserPerformance,
  FIBranchPerformance,
  FIStatusBreakdown,
  FICommissionBreakdown,
  FIDashboardData,
  FIReportQuery,
} from './fi-reporting.types.js'
import {
  FIProductStatus,
  FICommissionStatus,
  type Prisma,
  type FIProductType,
} from '../../../generated/prisma/client.js'

const userSelect = {
  id: true,
  firstName: true,
  lastName: true,
}

function getUserName(user: { firstName: string; lastName: string } | null | undefined): string {
  if (!user) return 'Unknown'
  return `${user.firstName} ${user.lastName}`.trim()
}

export class FIReportingService {
  private getDateRange(fromDate?: string, toDate?: string) {
    const to = toDate ? new Date(toDate) : new Date()
    const from = fromDate ? new Date(fromDate) : new Date(to.getFullYear(), to.getMonth(), 1) // Default to start of current month

    return { from, to }
  }

  async getPerformanceMetrics(request: FastifyRequest, query: FIReportQuery): Promise<FIPerformanceMetrics> {
    const tenantId = (request as any).tenant!.id
    const { from, to } = this.getDateRange(query.fromDate, query.toDate)

    // Build filter
    const branchFilter = getBranchFilter(request)
    const where: Prisma.DealFIProductWhereInput = {
      tenantId,
      deletedAt: null,
      soldAt: { gte: from, lte: to },
      status: { notIn: [FIProductStatus.QUOTED] }, // Only count sold products
      ...branchFilter,
    }

    if (query.branchId) {
      if (!canAccessBranch(request, query.branchId)) {
        throw new ForbiddenError('You do not have access to this branch')
      }
      where.branchId = query.branchId
    }
    if (query.userId) where.soldByUserId = query.userId
    if (query.productType) where.productType = query.productType
    if (query.categoryId) {
      where.product = { categoryId: query.categoryId }
    }

    // Get F&I product aggregates
    const fiProducts = await prisma.dealFIProduct.findMany({
      where,
      select: {
        dealId: true,
        sellPrice: true,
        costPrice: true,
        grossProfit: true,
        commissionAmount: true,
        commissionStatus: true,
      },
    })

    // Get total deals in the period (to calculate penetration)
    const totalDeals = await prisma.deal.count({
      where: {
        tenantId,
        actualCloseDate: { gte: from, lte: to },
        isWon: true,
        ...(query.branchId ? { branchId: query.branchId } : {}),
      },
    })

    // Calculate metrics
    const uniqueDeals = new Set(fiProducts.map((p) => p.dealId))
    const dealsWithFI = uniqueDeals.size

    let totalSellPrice = 0
    let totalCostPrice = 0
    let totalGrossProfit = 0
    let totalCommission = 0
    let pendingCommission = 0
    let payableCommission = 0
    let paidCommission = 0
    let clawedBackCommission = 0

    for (const product of fiProducts) {
      totalSellPrice += Number(product.sellPrice)
      totalCostPrice += Number(product.costPrice)
      totalGrossProfit += Number(product.grossProfit)

      const commission = Number(product.commissionAmount)
      totalCommission += commission

      switch (product.commissionStatus) {
        case FICommissionStatus.PENDING:
          pendingCommission += commission
          break
        case FICommissionStatus.PAYABLE:
          payableCommission += commission
          break
        case FICommissionStatus.PAID:
          paidCommission += commission
          break
        case FICommissionStatus.CLAWED_BACK:
          clawedBackCommission += commission
          break
      }
    }

    const totalProducts = fiProducts.length

    return {
      pvr: dealsWithFI > 0 ? totalGrossProfit / dealsWithFI : 0,
      ppd: dealsWithFI > 0 ? totalProducts / dealsWithFI : 0,
      penetrationRate: totalDeals > 0 ? (dealsWithFI / totalDeals) * 100 : 0,
      totalDeals,
      dealsWithFI,
      totalProducts,
      totalSellPrice,
      totalCostPrice,
      totalGrossProfit,
      averageProductValue: totalProducts > 0 ? totalSellPrice / totalProducts : 0,
      totalCommission,
      pendingCommission,
      payableCommission,
      paidCommission,
      clawedBackCommission,
    }
  }

  async getMetricsByProductType(request: FastifyRequest, query: FIReportQuery): Promise<FIProductTypeMetrics[]> {
    const tenantId = (request as any).tenant!.id
    const { from, to } = this.getDateRange(query.fromDate, query.toDate)

    const branchFilter = getBranchFilter(request)
    const where: Prisma.DealFIProductWhereInput = {
      tenantId,
      deletedAt: null,
      soldAt: { gte: from, lte: to },
      status: { notIn: [FIProductStatus.QUOTED] },
      ...branchFilter,
    }

    if (query.branchId) {
      if (!canAccessBranch(request, query.branchId)) {
        throw new ForbiddenError('You do not have access to this branch')
      }
      where.branchId = query.branchId
    }

    // Get total deals for penetration calculation
    const totalDeals = await prisma.deal.count({
      where: {
        tenantId,
        actualCloseDate: { gte: from, lte: to },
        isWon: true,
        ...(query.branchId ? { branchId: query.branchId } : {}),
      },
    })

    const grouped = await prisma.dealFIProduct.groupBy({
      by: ['productType'],
      where,
      _count: true,
      _sum: {
        sellPrice: true,
        grossProfit: true,
      },
    })

    // Get deals per type for penetration
    const dealsPerType = await prisma.dealFIProduct.groupBy({
      by: ['productType', 'dealId'],
      where,
    })

    const dealCountByType: Record<string, Set<string>> = {}
    for (const item of dealsPerType) {
      if (!dealCountByType[item.productType]) {
        dealCountByType[item.productType] = new Set()
      }
      dealCountByType[item.productType].add(item.dealId)
    }

    return grouped.map((g) => ({
      type: g.productType,
      count: g._count,
      totalSellPrice: Number(g._sum.sellPrice) || 0,
      totalGrossProfit: Number(g._sum.grossProfit) || 0,
      penetrationRate: totalDeals > 0 ? ((dealCountByType[g.productType]?.size || 0) / totalDeals) * 100 : 0,
    }))
  }

  async getUserPerformance(request: FastifyRequest, query: FIReportQuery): Promise<FIUserPerformance[]> {
    const tenantId = (request as any).tenant!.id
    const { from, to } = this.getDateRange(query.fromDate, query.toDate)

    const branchFilter = getBranchFilter(request)
    const where: Prisma.DealFIProductWhereInput = {
      tenantId,
      deletedAt: null,
      soldAt: { gte: from, lte: to },
      status: { notIn: [FIProductStatus.QUOTED] },
      ...branchFilter,
    }

    if (query.branchId) {
      if (!canAccessBranch(request, query.branchId)) {
        throw new ForbiddenError('You do not have access to this branch')
      }
      where.branchId = query.branchId
    }

    // Get all products grouped by user
    const products = await prisma.dealFIProduct.findMany({
      where,
      select: {
        soldByUserId: true,
        dealId: true,
        grossProfit: true,
        commissionAmount: true,
        soldByUser: {
          select: userSelect,
        },
      },
    })

    // Aggregate by user
    const userMap: Record<
      string,
      {
        userId: string
        userName: string
        deals: Set<string>
        productCount: number
        totalGrossProfit: number
        totalCommission: number
      }
    > = {}

    for (const p of products) {
      if (!userMap[p.soldByUserId]) {
        userMap[p.soldByUserId] = {
          userId: p.soldByUserId,
          userName: getUserName(p.soldByUser),
          deals: new Set(),
          productCount: 0,
          totalGrossProfit: 0,
          totalCommission: 0,
        }
      }
      userMap[p.soldByUserId].deals.add(p.dealId)
      userMap[p.soldByUserId].productCount++
      userMap[p.soldByUserId].totalGrossProfit += Number(p.grossProfit)
      userMap[p.soldByUserId].totalCommission += Number(p.commissionAmount)
    }

    return Object.values(userMap)
      .map((u) => ({
        userId: u.userId,
        userName: u.userName,
        dealCount: u.deals.size,
        productCount: u.productCount,
        pvr: u.deals.size > 0 ? u.totalGrossProfit / u.deals.size : 0,
        ppd: u.deals.size > 0 ? u.productCount / u.deals.size : 0,
        totalGrossProfit: u.totalGrossProfit,
        totalCommission: u.totalCommission,
      }))
      .sort((a, b) => b.totalGrossProfit - a.totalGrossProfit)
  }

  async getBranchPerformance(request: FastifyRequest, query: FIReportQuery): Promise<FIBranchPerformance[]> {
    const tenantId = (request as any).tenant!.id
    const { from, to } = this.getDateRange(query.fromDate, query.toDate)

    const branchFilter = getBranchFilter(request)
    const where: Prisma.DealFIProductWhereInput = {
      tenantId,
      deletedAt: null,
      soldAt: { gte: from, lte: to },
      status: { notIn: [FIProductStatus.QUOTED] },
      ...branchFilter,
    }

    // Get products with branch info
    const products = await prisma.dealFIProduct.findMany({
      where,
      select: {
        branchId: true,
        dealId: true,
        grossProfit: true,
        commissionAmount: true,
        branch: {
          select: { id: true, name: true, code: true },
        },
      },
    })

    // Get total deals per branch
    const dealCounts = await prisma.deal.groupBy({
      by: ['branchId'],
      where: {
        tenantId,
        actualCloseDate: { gte: from, lte: to },
        isWon: true,
      },
      _count: true,
    })

    const dealCountMap: Record<string, number> = {}
    for (const d of dealCounts) {
      if (d.branchId) dealCountMap[d.branchId] = d._count
    }

    // Aggregate by branch
    const branchMap: Record<
      string,
      {
        branchId: string
        branchName: string
        branchCode: string
        deals: Set<string>
        productCount: number
        totalGrossProfit: number
        totalCommission: number
      }
    > = {}

    for (const p of products) {
      if (!branchMap[p.branchId]) {
        branchMap[p.branchId] = {
          branchId: p.branchId,
          branchName: p.branch?.name ?? 'Unknown',
          branchCode: p.branch?.code ?? '',
          deals: new Set(),
          productCount: 0,
          totalGrossProfit: 0,
          totalCommission: 0,
        }
      }
      branchMap[p.branchId].deals.add(p.dealId)
      branchMap[p.branchId].productCount++
      branchMap[p.branchId].totalGrossProfit += Number(p.grossProfit)
      branchMap[p.branchId].totalCommission += Number(p.commissionAmount)
    }

    return Object.values(branchMap)
      .map((b) => {
        const totalDeals = dealCountMap[b.branchId] || 0
        return {
          branchId: b.branchId,
          branchName: b.branchName,
          branchCode: b.branchCode,
          dealCount: b.deals.size,
          productCount: b.productCount,
          pvr: b.deals.size > 0 ? b.totalGrossProfit / b.deals.size : 0,
          ppd: b.deals.size > 0 ? b.productCount / b.deals.size : 0,
          penetrationRate: totalDeals > 0 ? (b.deals.size / totalDeals) * 100 : 0,
          totalGrossProfit: b.totalGrossProfit,
          totalCommission: b.totalCommission,
        }
      })
      .sort((a, b) => b.totalGrossProfit - a.totalGrossProfit)
  }

  async getStatusBreakdown(request: FastifyRequest, query: FIReportQuery): Promise<FIStatusBreakdown[]> {
    const tenantId = (request as any).tenant!.id
    const { from, to } = this.getDateRange(query.fromDate, query.toDate)

    const branchFilter = getBranchFilter(request)
    const where: Prisma.DealFIProductWhereInput = {
      tenantId,
      deletedAt: null,
      createdAt: { gte: from, lte: to },
      ...branchFilter,
    }

    if (query.branchId) {
      if (!canAccessBranch(request, query.branchId)) {
        throw new ForbiddenError('You do not have access to this branch')
      }
      where.branchId = query.branchId
    }

    const grouped = await prisma.dealFIProduct.groupBy({
      by: ['status'],
      where,
      _count: true,
      _sum: {
        sellPrice: true,
        grossProfit: true,
      },
    })

    return grouped.map((g) => ({
      status: g.status,
      count: g._count,
      totalSellPrice: Number(g._sum.sellPrice) || 0,
      totalGrossProfit: Number(g._sum.grossProfit) || 0,
    }))
  }

  async getCommissionBreakdown(request: FastifyRequest, query: FIReportQuery): Promise<FICommissionBreakdown[]> {
    const tenantId = (request as any).tenant!.id
    const { from, to } = this.getDateRange(query.fromDate, query.toDate)

    const branchFilter = getBranchFilter(request)
    const where: Prisma.DealFIProductWhereInput = {
      tenantId,
      deletedAt: null,
      soldAt: { gte: from, lte: to },
      status: { notIn: [FIProductStatus.QUOTED] },
      ...branchFilter,
    }

    if (query.branchId) {
      if (!canAccessBranch(request, query.branchId)) {
        throw new ForbiddenError('You do not have access to this branch')
      }
      where.branchId = query.branchId
    }

    const grouped = await prisma.dealFIProduct.groupBy({
      by: ['commissionStatus'],
      where,
      _count: true,
      _sum: {
        commissionAmount: true,
      },
    })

    return grouped.map((g) => ({
      status: g.commissionStatus,
      count: g._count,
      totalAmount: Number(g._sum.commissionAmount) || 0,
    }))
  }

  async getDashboard(request: FastifyRequest, query: FIReportQuery): Promise<FIDashboardData> {
    const { from, to } = this.getDateRange(query.fromDate, query.toDate)

    const [metrics, byProductType, byBranch, topPerformers, statusBreakdown, commissionBreakdown] = await Promise.all([
      this.getPerformanceMetrics(request, query),
      this.getMetricsByProductType(request, query),
      this.getBranchPerformance(request, query),
      this.getUserPerformance(request, query),
      this.getStatusBreakdown(request, query),
      this.getCommissionBreakdown(request, query),
    ])

    return {
      period: {
        from: from.toISOString(),
        to: to.toISOString(),
      },
      metrics,
      byProductType,
      byCategory: [], // TODO: Implement if needed
      byProvider: [], // TODO: Implement if needed
      byBranch,
      topPerformers: topPerformers.slice(0, 10), // Top 10 performers
      statusBreakdown,
      commissionBreakdown,
      trends: {
        daily: [], // TODO: Implement daily trends if needed
      },
    }
  }
}
