import type { FIProductType, FIProductStatus, FICommissionStatus } from '../../../generated/prisma/client.js'

export interface FIPerformanceMetrics {
  // Core Metrics
  pvr: number // Profit Per Vehicle Retailed
  ppd: number // Products Per Deal
  penetrationRate: number // % of deals with F&I products

  // Volume
  totalDeals: number
  dealsWithFI: number
  totalProducts: number

  // Revenue
  totalSellPrice: number
  totalCostPrice: number
  totalGrossProfit: number
  averageProductValue: number

  // Commission
  totalCommission: number
  pendingCommission: number
  payableCommission: number
  paidCommission: number
  clawedBackCommission: number
}

export interface FIProductTypeMetrics {
  type: FIProductType
  count: number
  totalSellPrice: number
  totalGrossProfit: number
  penetrationRate: number // % of deals with this product type
}

export interface FICategoryMetrics {
  categoryId: string
  categoryName: string
  count: number
  totalSellPrice: number
  totalGrossProfit: number
  penetrationRate: number
}

export interface FIProviderMetrics {
  providerId: string
  providerName: string
  productCount: number
  totalSellPrice: number
  totalGrossProfit: number
  claimCount: number
  totalClaimAmount: number
}

export interface FIUserPerformance {
  userId: string
  userName: string
  dealCount: number
  productCount: number
  pvr: number
  ppd: number
  totalGrossProfit: number
  totalCommission: number
}

export interface FIBranchPerformance {
  branchId: string
  branchName: string
  branchCode: string
  dealCount: number
  productCount: number
  pvr: number
  ppd: number
  penetrationRate: number
  totalGrossProfit: number
  totalCommission: number
}

export interface FIStatusBreakdown {
  status: FIProductStatus
  count: number
  totalSellPrice: number
  totalGrossProfit: number
}

export interface FICommissionBreakdown {
  status: FICommissionStatus
  count: number
  totalAmount: number
}

export interface FIDashboardData {
  period: {
    from: string
    to: string
  }
  metrics: FIPerformanceMetrics
  byProductType: FIProductTypeMetrics[]
  byCategory: FICategoryMetrics[]
  byProvider: FIProviderMetrics[]
  byBranch: FIBranchPerformance[]
  topPerformers: FIUserPerformance[]
  statusBreakdown: FIStatusBreakdown[]
  commissionBreakdown: FICommissionBreakdown[]
  trends: {
    daily: Array<{
      date: string
      productCount: number
      grossProfit: number
      pvr: number
    }>
  }
}

export interface FIReportQuery {
  fromDate?: string
  toDate?: string
  branchId?: string
  userId?: string
  productType?: FIProductType
  categoryId?: string
  providerId?: string
}
