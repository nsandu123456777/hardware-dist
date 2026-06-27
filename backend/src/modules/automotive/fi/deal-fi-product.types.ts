import type { FIProductType, FIProductStatus, FICommissionStatus } from '../../../generated/prisma/client.js'

export interface DealFIProductResponse {
  id: string
  tenantId: string
  dealId: string
  fiProductId: string
  branchId: string

  // Snapshot
  productName: string
  productCode: string | null
  productType: FIProductType
  categoryName: string | null
  providerName: string | null

  // Pricing
  sellPrice: number
  costPrice: number
  grossProfit: number
  vatAmount: number

  // Contract Details
  termMonths: number | null
  coverageKm: number | null
  contractNumber: string | null
  policyNumber: string | null
  contractStartDate: string | null
  contractEndDate: string | null

  // Status
  status: FIProductStatus
  quotedAt: string
  soldAt: string | null
  fundedAt: string | null
  activatedAt: string | null

  // Cancellation
  cancelledAt: string | null
  cancelReason: string | null
  cancelledBy: string | null
  refundAmount: number | null
  refundDate: string | null

  // Chargeback
  chargebackAt: string | null
  chargebackAmount: number | null
  chargebackReason: string | null

  // Claims
  claimCount: number
  totalClaimAmount: number
  lastClaimDate: string | null

  // Attribution
  soldByUserId: string

  // Commission
  commissionAmount: number
  commissionStatus: FICommissionStatus
  commissionPaidAt: string | null
  commissionClawedAt: string | null
  commissionClawedAmount: number | null

  // Notes
  notes: string | null

  // Audit
  createdBy: string
  createdAt: string
  updatedAt: string

  // Relations
  deal?: {
    id: string
    dealNumber: string
    contactName: string
  }
  branch?: {
    id: string
    name: string
    code: string
  }
  soldByUser?: {
    id: string
    name: string
  }
  cancelledByUser?: {
    id: string
    name: string
  }
}

export interface DealFISummary {
  totalProducts: number
  totalSellPrice: number
  totalCostPrice: number
  totalGrossProfit: number
  totalCommission: number
  productsByType: Record<FIProductType, number>
  productsByStatus: Record<FIProductStatus, number>
}

export interface FIMenuResponse {
  dealId: string
  products: DealFIProductResponse[]
  summary: DealFISummary
}
